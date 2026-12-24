#!/usr/bin/env python3
"""Start the local camera stack or one supervised Pi service (Linux, Python 3.11+)."""
import argparse
import configparser
import ipaddress
import logging
from logging.handlers import RotatingFileHandler
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import threading

BIN = Path(__file__).resolve().parent
INSTALLED = BIN.name == "bin" and (BIN.parent / "config").is_dir()
ROOT = BIN.parent if INSTALLED else BIN
DEFAULT_CONFIG = ROOT / ("config/camera.ini" if INSTALLED else "camera.ini")
SERVICES = ("media", "publisher", "web")


def configuration(path):
    with path.open() as file:
        return parse_config(file)


def parse_config(file, default_directory=None):
    cfg = configparser.ConfigParser(interpolation=None)
    cfg.read_file(file)
    # Reject misspellings instead of quietly enabling the wrong source or log policy.
    keys = {"media": {"media_ip", "log_to_file"},
            "publisher": {"source", "fps", "log_to_file"},
            "web": {"port", "log_to_file"}, "logging": {"directory", "max_mib", "backups"}}
    if cfg.defaults() or set(cfg.sections()) != set(keys):
        raise ValueError("Expected sections: " + ", ".join(keys))
    # Older INIs did not contain a directory setting.
    cfg["logging"].setdefault("directory", default_directory or ("log" if INSTALLED else "logs"))
    if not cfg["logging"]["directory"].strip():
        raise ValueError("logging directory cannot be empty")
    for section, expected in keys.items():
        if set(cfg[section]) != expected:
            raise ValueError(f"[{section}] expected keys: {', '.join(sorted(expected))}")
    for name in SERVICES:
        cfg[name].getboolean("log_to_file")
    ip = ipaddress.IPv4Address(cfg["media"]["media_ip"])
    if str(ip) != "127.0.0.1" and ip not in ipaddress.IPv4Network("100.64.0.0/10"):
        raise ValueError("media_ip must be 127.0.0.1 or a Tailscale IPv4 address")
    if cfg["publisher"]["source"] not in ("simulation", "camera"):
        raise ValueError("source must be simulation or camera")
    for section, key, low, high in [
        ("publisher", "fps", 1, 60), ("web", "port", 1024, 65535),
        ("logging", "max_mib", 1, 100), ("logging", "backups", 1, 20)
    ]:
        if not low <= cfg[section].getint(key) <= high:
            raise ValueError(f"{key} must be between {low} and {high}")
    if cfg["web"].getint("port") in (8554, 8889, 9997):
        raise ValueError("web port conflicts with MediaMTX")
    return cfg


def commands(cfg):
    # Translate one INI into native service settings. Keep internal ports private.
    env = {k: v for k, v in os.environ.items() if not k.startswith("MTX_")}
    env["CAMERA_SOURCE"] = cfg["publisher"]["source"]
    env["CAMERA_FPS"] = str(cfg["publisher"].getint("fps"))
    ip = cfg["media"]["media_ip"]
    media = BIN / "mediamtx"
    python = ROOT / ("venv/bin/python" if INSTALLED else ".venv/bin/python")
    return {
        "media": ([str(media) if media.exists() else "mediamtx", str(ROOT / ("config/mediamtx.yml" if INSTALLED else "deploy/mediamtx.yml"))],
                  dict(env, MTX_WEBRTCLOCALUDPADDRESS=f"{ip}:8189", MTX_WEBRTCADDITIONALHOSTS=ip)),
        "publisher": (["bash", str(BIN / ("publish.sh" if INSTALLED else "deploy/publish.sh"))], env),
        "web": ([str(python) if python.exists() else sys.executable, "-m", "uvicorn",
                 "backend.app:app", "--host", "127.0.0.1", "--port", str(cfg["web"].getint("port"))], env),
    }


def logger(name, cfg, directory):
    log = logging.Logger(name)
    log.addHandler(logging.StreamHandler())
    if cfg[name].getboolean("log_to_file"):
        directory.mkdir(mode=0o750, parents=True, exist_ok=True)
        limits = cfg["logging"]
        log.addHandler(RotatingFileHandler(directory / f"{name}.log",
            maxBytes=limits.getint("max_mib") * 1024**2,
            backupCount=limits.getint("backups"), encoding="utf-8"))
    for handler in log.handlers:
        handler.setFormatter(logging.Formatter("%(asctime)s [%(name)s] %(message)s"))
    return log


def relay(pipe, log):
    with pipe:
        for line in pipe:
            log.info(line.rstrip())


def run(cfg, service, directory):
    stopping = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stopping.set())
    children = {}
    readers = []
    try:
        for name, (args, env) in commands(cfg).items():
            if service and service != name:
                continue
            if stopping.is_set():
                return
            log = logger(name, cfg, directory)
            log.info("Starting %s", name)
            # Separate process groups let us also stop both halves of the camera pipeline.
            child = subprocess.Popen(args, cwd=BIN, env=env, start_new_session=True,
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
            children[name] = child
            reader = threading.Thread(target=relay, args=(child.stdout, log), daemon=True)
            reader.start()
            readers.append(reader)
            if name == "media" and not service:
                # The publisher exits immediately if the RTSP server is not listening yet.
                for _ in range(100):
                    if stopping.wait(.1):
                        return
                    if child.poll() is not None:
                        raise RuntimeError("MediaMTX stopped during startup")
                    try:
                        with socket.create_connection(("127.0.0.1", 8554), timeout=.2):
                            break
                    except OSError:
                        continue
                else:
                    raise RuntimeError("Timed out waiting for MediaMTX")
        if not service:
            print(f"Viewer: http://127.0.0.1:{cfg['web']['port']}/  (Ctrl+C to stop)", flush=True)
        while not stopping.wait(.25):
            for name, child in children.items():
                if child.poll() is not None:
                    raise RuntimeError(f"{name} exited with code {child.returncode}")
    finally:
        for sig in (signal.SIGTERM, signal.SIGKILL):
            for child in reversed(children.values()):
                try:
                    os.killpg(child.pid, sig)
                except ProcessLookupError:
                    pass
            for child in children.values():
                try:
                    child.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    pass
            if all(not reader.is_alive() for reader in readers):
                break
        for reader in readers:
            reader.join(timeout=2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--check", action="store_true", help="validate settings and exit")
    parser.add_argument("--service", choices=SERVICES, help="start only this systemd component")
    args = parser.parse_args()
    os.umask(0o027)
    cfg = configuration(args.config)
    if args.check:
        print(f"Configuration valid: {args.config}")
        return
    if args.service in (None, "web") and not (ROOT / "frontend/dist/index.html").is_file():
        raise ValueError("Build the viewer first: (cd frontend && npm ci && npm run build)")
    run(cfg, args.service, ROOT / cfg["logging"]["directory"])


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError, configparser.Error) as exc:
        sys.exit(f"Camera startup failed: {exc}")

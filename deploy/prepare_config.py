"""Create the Pi INI once, preserving supported settings from the previous installer."""
from io import StringIO
from pathlib import Path
import sys

from launch import parse_config


def prepare(template, legacy, destination, upgrade_ini=False):
    text = template.read_text()
    cfg = parse_config(StringIO(text), default_directory="log" if upgrade_ini else None)
    migrate_legacy = not upgrade_ini and legacy.exists()
    if migrate_legacy:
        values = {}
        for raw in legacy.read_text().splitlines():
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            key, _, value = line.partition("=")
            if key not in {"CAMERA_SOURCE", "MTX_WEBRTCLOCALUDPADDRESS", "MTX_WEBRTCADDITIONALHOSTS"}:
                raise ValueError(f"Unknown legacy key {key}. Create {destination} manually.")
            values[key] = value.strip().strip("'\"")
        ip = values.get("MTX_WEBRTCADDITIONALHOSTS", "127.0.0.1")
        if values.get("MTX_WEBRTCLOCALUDPADDRESS", "127.0.0.1:8189") != f"{ip}:8189":
            raise ValueError(f"Custom media addresses. Create {destination} manually.")
        cfg["media"]["media_ip"] = ip
        cfg["publisher"]["source"] = values.get("CAMERA_SOURCE", "simulation")

    if upgrade_ini or migrate_legacy:
        output = StringIO()
        cfg.write(output)
        text = output.getvalue()

        # Validate the migrated values before creating the persistent file.
        parse_config(StringIO(text))
    with destination.open("x") as target:
        target.write(text)


if __name__ == "__main__":
    prepare(*(Path(arg) for arg in sys.argv[1:4]), upgrade_ini="--upgrade-ini" in sys.argv[4:])

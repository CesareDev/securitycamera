import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from launch import configuration, commands, logger



class LauncherTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "camera.ini"
        self.template = """[media]
media_ip = 127.0.0.1
log_to_file = false
[publisher]
source = simulation
fps = 15
log_to_file = false
[web]
port = 8080
log_to_file = false
[logging]
max_mib = 5
backups = 3
"""

    def load(self, **updates):
        text = self.template
        for key, value in updates.items():
            text = "\n".join(f"{key} = {value}" if line.startswith(key + " =") else line
                             for line in text.splitlines())
        self.path.write_text(text)
        return configuration(self.path)

    @patch.dict(os.environ, {"CAMERA_SOURCE": "camera", "MTX_APIADDRESS": ":9997"})
    def test_isolated_defaults(self):
        services = commands(self.load())
        self.assertEqual(services["web"][1]["CAMERA_SOURCE"], "simulation")
        self.assertNotIn("MTX_APIADDRESS", services["media"][1])
        self.assertEqual(services["media"][1]["MTX_WEBRTCLOCALUDPADDRESS"], "127.0.0.1:8189")

    def test_custom_values(self):
        services = commands(self.load(source="camera", media_ip="100.100.10.12",
                                      port="8081", fps="20"))
        self.assertEqual(services["web"][0][-1], "8081")
        self.assertEqual(services["web"][1]["CAMERA_SOURCE"], "camera")
        self.assertEqual(services["publisher"][1]["CAMERA_FPS"], "20")
        self.assertEqual(services["media"][1]["MTX_WEBRTCADDITIONALHOSTS"], "100.100.10.12")

    def test_bad_values(self):
        for key, value in [('port','8554'),('source','real'),('fps','0'),
                           ('media_ip','0.0.0.0'),('log_to_file','sometimes')]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.load(**{key:value})

    def test_only_selected_log_is_created_and_rotated(self):
        cfg = self.load()
        cfg['publisher']['log_to_file'] = 'yes'
        for name in ('media', 'web', 'publisher'):
            log = logger(name, cfg, self.path.parent)
            for handler in log.handlers:
                self.addCleanup(handler.close)
            log.info("started")
            if name == 'publisher':
                log.handlers[-1].maxBytes = 25
                log.info("another line")
        self.assertEqual(sorted(p.name for p in self.path.parent.glob("*.log*")),
                         ["publisher.log", "publisher.log.1"])

    def test_existing_pi_settings_survive_migration(self):
        from deploy.prepare_config import prepare
        template = self.path.with_name("template.ini")
        template.write_text(self.template)
        old = self.path.with_suffix(".env")
        old.write_text("CAMERA_SOURCE=camera\nMTX_WEBRTCLOCALUDPADDRESS=100.80.1.2:8189\n"
                       "MTX_WEBRTCADDITIONALHOSTS=100.80.1.2\n")
        prepare(template, old, self.path)
        cfg = configuration(self.path)
        self.assertEqual(cfg["publisher"]["source"], "camera")
        self.assertEqual(cfg["media"]["media_ip"], "100.80.1.2")
        with self.assertRaises(FileExistsError):
            prepare(template, old, self.path)

    def test_upgrade_ini_uses_installed_log_default(self):
        from deploy.prepare_config import prepare
        old = self.path.with_name("old.ini")
        for extra, expected in [("", "log"), ("directory = /srv/cam\n", "/srv/cam")]:
            old.write_text(self.template.replace("[logging]\n", "[logging]\n" + extra))
            destination = self.path.with_name("custom.ini" if extra else "default.ini")
            prepare(old, old, destination, upgrade_ini=True)
            self.assertEqual(configuration(destination)["logging"]["directory"], expected)

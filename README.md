# securitycamera

Private Raspberry Pi camera with web and Android viewers.

## Quick start

- **Local simulator.** Follow the [local setup](docs/index.html#test), run
  `./launch.py`, and open <http://127.0.0.1:8080/>.
- **Raspberry Pi.** Run `./deploy/transfer.sh user@PI_IP`, then follow the
  [installation guide](docs/index.html#install).
- **Android.** With Docker running, run `./mobile/build-apk.sh` and install
  `mobile/dist/security-camera.apk`. See [Android setup](docs/index.html#android).

The [setup guide](docs/index.html) also covers Tailscale and troubleshooting.

## Development

[Design guidelines](design-system/MASTER.md) · [UI preview](design-system/preview.html) ·
[AGENTS.md](AGENTS.md) · [Third-party notices](docs/agent-skill-licenses/)

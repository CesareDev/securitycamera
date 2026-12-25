# securitycamera

Private Raspberry Pi camera with browser and [Android viewers](mobile/).
The [setup guide](docs/index.html) works offline and covers the
[video pipeline](docs/index.html#architecture), Pi deployment, Android setup,
Tailscale access, and troubleshooting.

## Start locally

After the [one-time setup](docs/index.html#test), run `./launch.py` from the
repository root. Open http://127.0.0.1:8080/ to see the moving test pattern.
Press Ctrl+C to stop the stack. Edit [camera.ini](camera.ini) for local settings
and validate it with `./launch.py --check`.

## Deploy on Raspberry Pi

Run `./deploy/transfer.sh user@192.168.1.50` to build the web viewer and copy the
deployment files to `~/securitycamera/` on the Pi. Follow the
[Pi setup guide](docs/index.html#install) to install or upgrade `securitycamera.service`. Set the source in the Pi’s
`/opt/securitycamera/config/camera.ini` and restart the service to apply it.

## Android app

Run `./mobile/build-apk.sh` with Docker running. Gradle and the Android SDK compile
the React Native app inside the container. Install `mobile/dist/security-camera.apk`
on your phone. See the [Android setup guide](docs/index.html#android).
Connect Tailscale, enter the camera’s HTTPS address, and choose **Save and connect**.
The app remembers the address until you change it in Settings or clear the app’s data.

## Design system

Open [the standalone preview](design-system/preview.html) in a browser to explore
both themes offline. The [visual guidelines](design-system/MASTER.md) and
[design tokens](design-system/tokens.json) apply to web and mobile.

### Optional Codex setup

The repository ignores `.agents/`, so a fresh clone omits
[UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).
To install it for this project, open the repository in Codex and send this prompt:

```text
Use $skill-installer to install .claude/skills/ui-ux-pro-max from
https://github.com/nextlevelbuilder/ui-ux-pro-max-skill into this
repository's .agents/skills/ directory.
```

On the next turn, invoke `$ui-ux-pro-max` for additional design guidance.
The design system works independently of the skill.

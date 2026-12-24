# Expo mobile implementation plan

**Goal** — Install a standalone Android APK from EAS and enter the Tailscale HTTPS address once.

**Architecture** — An Expo app in `mobile/` uses the existing FastAPI status and WHEP endpoints and receives WebRTC video directly from MediaMTX. The app stores the address and theme on the phone. EAS builds the APK from the repository without camera access.

- [x] Verify HTTPS origin validation, fixed session paths, and persisted settings with Node tests.
- [x] Implement receive-only playback, foreground lifecycle, frame watchdog, reconnect, and device-local snapshots.
- [x] Port the viewer and settings to React Native with the shared tokens, Cascadia Code, Lucide, and both themes.
- [x] Configure EAS preview and development builds. Update the offline guide, README, and ignore rules.
- [x] Verify the mobile bundle and Android configuration before removing the old Compose project. Record any hardware and cloud checks that need an authenticated account or phone.

Local verification covered the mobile tests, Expo prebuild, native module autolinking, Android bundle export, and the launcher and API tests. EAS APK compilation and the physical phone checks for playback, snapshots, and layout remain pending.

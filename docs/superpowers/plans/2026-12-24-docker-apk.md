# Local Android APK build

Docker is the build entry point for the React Native app. The Android Gradle project is versioned under `mobile/android/`. The app uses the existing Android package ID and camera API.

1. Install Node, Java, and the Android SDK in the Docker builder. Install npm dependencies from the lockfile, run the mobile checks, and use Gradle to compile an unsigned release APK.
2. Keep the camera address and theme in app-private Android preferences. Use Android code for HTTPS requests and snapshot saving.
3. Sign and verify the APK in an offline container. Keep the signing identity in an ignored host directory so each APK can update the previous install.

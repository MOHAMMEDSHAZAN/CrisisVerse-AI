# CrisisVerse AI — Final Android Release Guide

**Application ID:** `com.crisisverse.ai` (Debug: `com.crisisverse.ai.debug`)  
**SDK Compatibility:** `minSdk = 26` (Android 8.0 Oreo) | `targetSdk = 35` (Android 15) | `compileSdk = 35`  
**Release Version:** `1.0.0` (`versionCode = 1000`)

## 1. Architecture

The Android application packages the compiled Vite + Three.js production bundle inside `android/app/src/main/assets/public/` and serves it securely via `androidx.webkit.WebViewAssetLoader` (`https://appassets.androidplatform.net/assets/index.html`) with:
- Local file/content URL access disabled (`allowFileAccess = false`, `allowContentAccess = false`)
- Hardware-accelerated WebGL rendering
- Android back-navigation bridge and offline fallback support

## 2. Build & Verification (CI-Verified)

Because the development laptop has limited disk space, Android builds, `lintDebug`, `testDebugUnitTest`, `assembleDebug`, `bundleRelease`, and SHA-256 checksums are compiled and verified in GitHub Actions [`.github/workflows/android-ci.yml`](../.github/workflows/android-ci.yml).

Download the signed/debug APK directly from the **v1.0.0 GitHub Release** (`app-debug.apk` + `app-debug.apk.sha256`).

## 3. Sideloading on Realme 6 (Android 11) / Physical Android Devices

> **Note:** Physical Realme 6 hardware testing was not executed automatically by CI; follow these manual steps to install and verify on a physical device:

1. Verify the downloaded APK checksum:
   ```powershell
   Get-FileHash .\app-debug.apk -Algorithm SHA256
   ```
   Confirm it matches `app-debug.apk.sha256` from the GitHub Release.
2. Transfer `app-debug.apk` to your Android device (USB or ADB: `adb install -r app-debug.apk`).
3. On Realme 6 (Realme UI 2.0 / Android 11):
   - Open **Settings -> Privacy -> Install unknown apps** (or tap the APK in **Files** and grant permission when prompted).
   - Install **CrisisVerse AI**.
4. Launch the app:
   - Offline guest gameplay, all 5 campaign missions, and the Bengaluru Digital Twin run immediately without a backend server.
   - To connect to a local backend over USB debugging: `adb reverse tcp:8080 tcp:8080`.

# CrisisVerse AI — Android Build & Installation Guide

## Build Outputs (GitHub Actions `android-ci.yml`)
- **Debug APK:** `android/app/build/outputs/apk/debug/app-debug.apk` (+ `.sha256`) — debug-signed for testing on Android 8.0+ (including Android 11 / Realme 6).
- **Release AAB:** `android/app/build/outputs/bundle/release/app-release.aab` (+ `.sha256`) — unsigned release bundle (production keystore signing is intentionally withheld until release authorization).

## Installing `app-debug.apk` on Android 11 (e.g., Realme 6)
1. Download `app-debug.apk` and `app-debug.apk.sha256` from the GitHub Actions `crisisverse-android-artifacts` artifact or `v0.11.0` GitHub Release.
2. Verify SHA-256 checksum on your computer (`certutil -hashfile app-debug.apk SHA256`).
3. Transfer `app-debug.apk` to the device or install via ADB: `adb install -r app-debug.apk`.
4. Note: Physical Realme 6 testing is pending user device installation; CI verifies `lintDebug`, `testDebugUnitTest`, `assembleDebug`, and `bundleRelease`.

# CrisisVerse AI — Android Application Architecture (Phase 11A–11E)

## Overview
CrisisVerse AI runs on Android (`minSdk = 26`, `targetSdk = 35`, `compileSdk = 35`, `applicationId = "com.crisisverse.ai"`) by hosting the shared React/TypeScript/Three.js bundle inside a hardened `WebView` backed by `WebViewAssetLoader` (`https://appassets.androidplatform.net/assets/public/index.html`) and native Kotlin bridges.

## Native Kotlin Components (`android/app/src/main/java/com/crisisverse/ai/`)
- **`MainActivity.kt`:** Configures `WebViewAssetLoader`, disables `allowFileAccess`, `allowContentAccess`, and `mixedContentMode`, restricts top-level navigation to `appassets.androidplatform.net`, handles system back navigation, and pauses/resumes WebView timers on lifecycle transitions (`onPause` / `onResume` / `onDestroy`).
- **`CrisisVerseBridge.kt`:** Validated `@JavascriptInterface` bridge (`getPlatformManifestJson`, `triggerHaptic` allowlisted to `TAP`/`DISPATCH`/`ALERT`, `setSessionActive`, network connectivity, battery percentage).
- **`SecureTokenStore.kt`:** Uses AndroidX `Security-Crypto` `EncryptedSharedPreferences` + Android Keystore (`AES256_GCM` / `AES256_SIV`).
- **`network_security_config.xml`:** Enforces HTTPS/WSS in release builds (`cleartextTrafficPermitted="false"`) and permits local `10.0.2.2` / `localhost` debug testing only.

## Mobile Gameplay & Offline Sync (`frontend/src/features/mobile/`)
- `mobilePlatform.ts`: `ClientPlatformManifest`, `MobileGameSettings`, native bridge adapter with web fallback.
- `offlineSyncQueue.ts`: Idempotent `PendingSyncOperation` queue and ETag conflict resolution (`KEEP_LOCAL`, `USE_SERVER`, `KEEP_BOTH`). Offline results are marked `verifiedForRanked: false` and cannot mutate verified leaderboards.

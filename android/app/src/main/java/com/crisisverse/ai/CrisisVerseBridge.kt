package com.crisisverse.ai

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * Bounded, input-validated Kotlin bridge exposed to the local CrisisVerse WebView origin.
 */
class CrisisVerseBridge(
    private val context: Context,
    private val tokenStore: SecureTokenStore
) {
    @JavascriptInterface
    fun getPlatformManifestJson(): String {
        val obj = JSONObject()
        obj.put("platform", "ANDROID")
        obj.put("applicationId", BuildConfig.APPLICATION_ID)
        obj.put("versionName", BuildConfig.VERSION_NAME)
        obj.put("versionCode", BuildConfig.VERSION_CODE)
        obj.put("sdkInt", Build.VERSION.SDK_INT)
        obj.put("apiBaseUrl", BuildConfig.API_BASE_URL)
        obj.put("online", isNetworkConnected())
        obj.put("batteryLevelPct", getBatteryPercent())
        obj.put("hasStoredSession", tokenStore.hasActiveSession())
        return obj.toString()
    }

    @JavascriptInterface
    fun triggerHaptic(kind: String): Boolean {
        if (!isValidHapticKind(kind)) return false
        val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return false
        val durationMs = when (kind) {
            "DISPATCH" -> 30L
            "ALERT" -> 75L
            else -> 18L
        }
        vibrator.vibrate(VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE))
        return true
    }

    @JavascriptInterface
    fun setSessionActive(active: Boolean) {
        tokenStore.saveRefreshMarker(active)
    }

    fun isNetworkConnected(): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun getBatteryPercent(): Int {
        val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager ?: return 100
        val pct = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        return if (pct in 0..100) pct else 100
    }

    companion object {
        private val ALLOWED_HAPTICS = setOf("TAP", "DISPATCH", "ALERT")

        fun isValidHapticKind(kind: String?): Boolean = kind != null && kind in ALLOWED_HAPTICS

        fun isAllowedNavigationHost(host: String?): Boolean =
            host == "appassets.androidplatform.net"
    }
}

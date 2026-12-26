package com.crisisverse.ai

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Android Keystore-backed encrypted credential store.
 */
class SecureTokenStore(context: Context) {
    private val prefs: SharedPreferences by lazy {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "crisisverse_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    fun saveRefreshMarker(hasSession: Boolean) {
        prefs.edit().putBoolean("has_active_session", hasSession).apply()
    }

    fun hasActiveSession(): Boolean = prefs.getBoolean("has_active_session", false)

    fun clear() {
        prefs.edit().clear().apply()
    }
}

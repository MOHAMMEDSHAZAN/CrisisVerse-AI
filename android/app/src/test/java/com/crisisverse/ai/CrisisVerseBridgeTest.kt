package com.crisisverse.ai

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CrisisVerseBridgeTest {
    @Test
    fun validatesHapticKindsAndAllowedHosts() {
        assertTrue(CrisisVerseBridge.isValidHapticKind("TAP"))
        assertTrue(CrisisVerseBridge.isValidHapticKind("DISPATCH"))
        assertTrue(CrisisVerseBridge.isValidHapticKind("ALERT"))
        assertFalse(CrisisVerseBridge.isValidHapticKind("SHELL_EXEC"))
        assertFalse(CrisisVerseBridge.isValidHapticKind(null))

        assertTrue(CrisisVerseBridge.isAllowedNavigationHost("appassets.androidplatform.net"))
        assertFalse(CrisisVerseBridge.isAllowedNavigationHost("evil.example.com"))
        assertFalse(CrisisVerseBridge.isAllowedNavigationHost(null))
    }
}

package com.reelguard.clock

import android.os.SystemClock
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.TimeZone

class ReelGuardClockModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ReelGuardClock")

        Function("getClockSnapshot") {
            val context = appContext.reactContext
            val contentResolver = context?.contentResolver
            
            val bootCount = if (contentResolver != null) {
                try {
                    Settings.Global.getInt(contentResolver, Settings.Global.BOOT_COUNT, -1)
                } catch (e: Exception) {
                    -1
                }
            } else {
                -1
            }

            mapOf(
                "wallUtcMs" to System.currentTimeMillis().toDouble(),
                "elapsedRealtimeMs" to SystemClock.elapsedRealtime().toDouble(),
                "bootCount" to bootCount,
                "timeZoneId" to TimeZone.getDefault().id
            )
        }
    }
}


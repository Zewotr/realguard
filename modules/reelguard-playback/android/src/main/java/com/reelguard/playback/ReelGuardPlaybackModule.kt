package com.reelguard.playback

import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ReelGuardPlaybackModule : Module() {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var isArmed: Boolean = false
    private var deadlineRealtimeMs: Long = 0L
    private var armStartRealtimeMs: Long = 0L
    private var activeSessionId: String? = null
    private var isEnforcementLocked: Boolean = false
    private var nativePauseCallback: (() -> Unit)? = null

    // Watchdog check runnable running on Android Looper
    private val watchdogRunnable = object : Runnable {
        override fun run() {
            if (!isArmed) return

            val nowRealtime = SystemClock.elapsedRealtime()
            if (nowRealtime >= deadlineRealtimeMs) {
                // Hard deadline reached! Execute native pause immediately
                executeNativePause("allowance_exhausted")
            } else {
                // Schedule next check within 100ms
                val nextDelay = (deadlineRealtimeMs - nowRealtime).coerceIn(10L, 100L)
                mainHandler.postDelayed(this, nextDelay)
            }
        }
    }

    private fun executeNativePause(reason: String) {
        isArmed = false
        isEnforcementLocked = true
        mainHandler.removeCallbacks(watchdogRunnable)

        // 1. Invoke native player pause directly
        nativePauseCallback?.invoke()

        // 2. Dispatch event to JavaScript for UI transition
        sendEvent("onEnforcementPaused", mapOf(
            "reason" to reason,
            "sessionId" to (activeSessionId ?: ""),
            "stoppedAtElapsedRealtimeMs" to SystemClock.elapsedRealtime().toDouble()
        ))
    }

    fun setNativePauseCallback(callback: () -> Unit) {
        this.nativePauseCallback = callback
    }

    override fun definition() = ModuleDefinition {
        Name("ReelGuardPlayback")

        Events("onEnforcementPaused", "onWatchdogTick")

        Function("armWatchdog") { remainingAllowanceMs: Double, sessionId: String ->
            val nowRealtime = SystemClock.elapsedRealtime()
            armStartRealtimeMs = nowRealtime
            deadlineRealtimeMs = nowRealtime + remainingAllowanceMs.toLong()
            activeSessionId = sessionId
            isArmed = true
            isEnforcementLocked = false

            mainHandler.removeCallbacks(watchdogRunnable)
            val initialDelay = remainingAllowanceMs.toLong().coerceIn(10L, 100L)
            mainHandler.postDelayed(watchdogRunnable, initialDelay)

            mapOf(
                "armed" to true,
                "deadlineRealtimeMs" to deadlineRealtimeMs.toDouble(),
                "sessionId" to sessionId
            )
        }

        Function("disarmWatchdog") {
            mainHandler.removeCallbacks(watchdogRunnable)
            val elapsedActiveMs = if (isArmed) {
                (SystemClock.elapsedRealtime() - armStartRealtimeMs).coerceAtLeast(0L)
            } else {
                0L
            }
            isArmed = false
            activeSessionId = null

            mapOf(
                "disarmed" to true,
                "elapsedActiveMs" to elapsedActiveMs.toDouble()
            )
        }

        Function("isWatchdogArmed") {
            isArmed
        }

        Function("isEnforcementLocked") {
            isEnforcementLocked
        }

        Function("getRemainingWatchdogMs") {
            if (!isArmed) {
                0.0
            } else {
                val remaining = deadlineRealtimeMs - SystemClock.elapsedRealtime()
                remaining.coerceAtLeast(0L).toDouble()
            }
        }

        Function("resetEnforcementLock") {
            isEnforcementLocked = false
            true
        }

        Function("simulateWatchdogTrigger") {
            executeNativePause("simulation_trigger")
            true
        }

        View(GuardedPlayerView::class) {
            Prop("videoUri") { view: GuardedPlayerView, uri: String ->
                view.setVideoUri(uri)
            }
            Prop("remainingAllowanceMs") { view: GuardedPlayerView, ms: Double ->
                view.armWatchdog(ms.toLong(), activeSessionId ?: "session")
            }
            Prop("playbackPositionMs") { view: GuardedPlayerView, pos: Double ->
                view.setPlaybackPosition(pos.toLong())
            }
            Prop("isPaused") { view: GuardedPlayerView, paused: Boolean ->
                view.setPaused(paused)
            }
            Events("onEnforcementPaused", "onPlaybackProgress", "onPlaybackEnded")
        }
    }
}


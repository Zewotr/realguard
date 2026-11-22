package com.reelguard.playback

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.widget.FrameLayout
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class GuardedPlayerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    private val playerView: PlayerView = PlayerView(context)
    private var player: ExoPlayer? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private var isWatchdogArmed = false
    private var deadlineRealtimeMs = 0L
    private var armStartRealtimeMs = 0L
    private var currentSessionId: String = ""

    val onEnforcementPaused by EventDispatcher<Map<String, Any>>()
    val onPlaybackProgress by EventDispatcher<Map<String, Any>>()
    val onPlaybackEnded by EventDispatcher<Map<String, Any>>()

    private val watchdogRunnable = object : Runnable {
        override fun run() {
            if (!isWatchdogArmed) return

            val nowRealtime = SystemClock.elapsedRealtime()
            if (nowRealtime >= deadlineRealtimeMs) {
                // Hard deadline reached! Execute native pause immediately
                executeNativeHardStop("allowance_exhausted")
            } else {
                val nextDelay = (deadlineRealtimeMs - nowRealtime).coerceIn(10L, 100L)
                mainHandler.postDelayed(this, nextDelay)
            }
        }
    }

    private val progressRunnable = object : Runnable {
        override fun run() {
            player?.let { p ->
                if (p.isPlaying) {
                    onPlaybackProgress(mapOf(
                        "positionMs" to p.currentPosition.toDouble(),
                        "durationMs" to p.duration.toDouble(),
                        "elapsedActiveMs" to (SystemClock.elapsedRealtime() - armStartRealtimeMs).coerceAtLeast(0L).toDouble()
                    ))
                    mainHandler.postDelayed(this, 500L)
                }
            }
        }
    }

    init {
        addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        initializePlayer()
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        playerView.layout(0, 0, right - left, bottom - top)
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        super.onMeasure(widthMeasureSpec, heightMeasureSpec)
        playerView.measure(widthMeasureSpec, heightMeasureSpec)
    }

    private fun initializePlayer() {
        val exoPlayer = ExoPlayer.Builder(context).build()
        player = exoPlayer
        playerView.player = exoPlayer
        playerView.useController = false

        exoPlayer.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) {
                    mainHandler.post(progressRunnable)
                } else {
                    mainHandler.removeCallbacks(progressRunnable)
                }
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED) {
                    onPlaybackEnded(emptyMap<String, Any>())
                }
            }
        })
    }

    fun setVideoUri(uriString: String) {
        player?.let { p ->
            val uri = Uri.parse(uriString)
            val mediaItem = MediaItem.fromUri(uri)
            p.setMediaItem(mediaItem)
            p.playWhenReady = true
            p.prepare()
        }
    }

    fun setPlaybackPosition(positionMs: Long) {
        player?.seekTo(positionMs)
    }

    fun armWatchdog(remainingAllowanceMs: Long, sessionId: String) {
        val nowRealtime = SystemClock.elapsedRealtime()
        armStartRealtimeMs = nowRealtime
        deadlineRealtimeMs = nowRealtime + remainingAllowanceMs
        currentSessionId = sessionId
        isWatchdogArmed = true

        mainHandler.removeCallbacks(watchdogRunnable)
        val initialDelay = remainingAllowanceMs.coerceIn(10L, 100L)
        mainHandler.postDelayed(watchdogRunnable, initialDelay)
    }

    fun disarmWatchdog() {
        isWatchdogArmed = false
        mainHandler.removeCallbacks(watchdogRunnable)
        mainHandler.removeCallbacks(progressRunnable)
    }

    fun setPaused(paused: Boolean) {
        player?.let { p ->
            if (paused) {
                p.pause()
                disarmWatchdog()
            } else {
                p.play()
            }
        }
    }

    fun setPlaybackSpeed(speed: Float) {
        player?.setPlaybackSpeed(speed)
    }

    fun setCaptionsEnabled(enabled: Boolean) {
        player?.let { p ->
            val builder = p.trackSelectionParameters.buildUpon()
            builder.setTrackTypeDisabled(androidx.media3.common.C.TRACK_TYPE_TEXT, !enabled)
            p.trackSelectionParameters = builder.build()
        }
    }

    private fun executeNativeHardStop(reason: String) {
        isWatchdogArmed = false
        mainHandler.removeCallbacks(watchdogRunnable)
        mainHandler.removeCallbacks(progressRunnable)

        // Native pause executed directly on ExoPlayer
        player?.pause()

        onEnforcementPaused(mapOf(
            "reason" to reason,
            "sessionId" to currentSessionId,
            "stoppedAtElapsedRealtimeMs" to SystemClock.elapsedRealtime().toDouble()
        ))
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        disarmWatchdog()
        player?.release()
        player = null
    }
}


import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal, PlaybackLockView, LockReason } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { PolicyEngine, DAILY_BUDGET_CAP_MS } from '../../src/features/allowance/policyEngine';
import { PlaybackSessionService } from '../../src/features/player/playbackSessionService';
import { fetchClockSnapshot } from '../../src/native/clock';
import { ClockSnapshot } from '../../src/native/clock/types';
import { GuardedPlayerView, PlaybackWatchdog } from '../../src/native/playback';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { MediaItem } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function PlayerScreen() {
  const { mediaId } = useLocalSearchParams<{ mediaId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [isLoading, setIsLoading] = useState(true);
  const [mediaItem, setMediaItem] = useState<MediaItem | null>(null);
  const [videoUri, setVideoUri] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPausedByUser, setIsPausedByUser] = useState(false);

  // Playback session state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [segmentId, setSegmentId] = useState<string | null>(null);
  const [playbackMode, setPlaybackMode] = useState<'standard' | 'flex'>('standard');
  const [remainingBudgetMs, setRemainingBudgetMs] = useState<number>(DAILY_BUDGET_CAP_MS);
  const [mediaPositionMs, setMediaPositionMs] = useState<number>(0);
  const [mediaDurationMs, setMediaDurationMs] = useState<number>(0);

  // Advanced player controls
  const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5, 2.0];
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(true);
  const [isLandscape, setIsLandscape] = useState<boolean>(false);
  const [showCompletionModal, setShowCompletionModal] = useState<boolean>(false);

  // Locked state
  const [lockReason, setLockReason] = useState<LockReason | null>(null);
  const [consumedTitle, setConsumedTitle] = useState<string | null>(null);
  const [consumedMediaId, setConsumedMediaId] = useState<string | null>(null);

  // Controls overlay auto-hide
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<NodeJS.Timeout | null>(null);

  const sessionIdRef = useRef<string | null>(null);
  const segmentIdRef = useRef<string | null>(null);
  const isPlayingRef = useRef(false);
  const mediaPositionRef = useRef(0);

  sessionIdRef.current = sessionId;
  segmentIdRef.current = segmentId;
  isPlayingRef.current = isPlaying;
  mediaPositionRef.current = mediaPositionMs;

  const resetHideTimer = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setShowControls(true);
    hideTimerRef.current = setTimeout(() => {
      if (isPlayingRef.current) {
        setShowControls(false);
      }
    }, 4000);
  };

  // Initialize and authorize playback
  useEffect(() => {
    let isMounted = true;

    async function initPlayback() {
      if (!mediaId) return;

      try {
        const db = await getDatabase();
        const mediaRepo = new MediaRepository(db);
        const policyEngine = new PolicyEngine(db);
        const item = await mediaRepo.getMediaItemById(mediaId);

        if (!item || !isMounted) {
          setIsLoading(false);
          return;
        }

        setMediaItem(item);
        setMediaPositionMs(item.playback_position_ms || 0);

        const clockSnapshot = fetchClockSnapshot();
        const decision = await policyEngine.requestPlayback(mediaId, clockSnapshot);

        if (!decision.allowed) {
          if (!isMounted) return;
          setIsLoading(false);

          if (decision.reason === 'CLOCK_REVIEW_REQUIRED') {
            setLockReason('CLOCK_REVIEW_REQUIRED');
          } else if (decision.reason === 'DAILY_TIME_EXHAUSTED') {
            setLockReason('DAILY_TIME_EXHAUSTED');
          } else if (decision.reason === 'DIFFERENT_ITEM_ALREADY_CONSUMED') {
            setLockReason('DIFFERENT_ITEM_ALREADY_CONSUMED');
            setConsumedMediaId(decision.consumedMediaId || null);
            if (decision.consumedMediaId) {
              const consumed = await mediaRepo.getMediaItemById(decision.consumedMediaId);
              setConsumedTitle(consumed?.title || null);
            }
          } else if (decision.reason === 'DIFFERENT_ITEM_PENDING') {
            setLockReason('DIFFERENT_ITEM_PENDING');
          }
          return;
        }

        // Playback authorized! Commit active playback session
        const activeResult = await policyEngine.onPlaybackBecameActive(
          mediaId,
          decision.mode,
          clockSnapshot
        );

        if (!isMounted) return;

        setSessionId(activeResult.sessionId);
        setSegmentId(activeResult.segmentId);
        setPlaybackMode(decision.mode);
        setRemainingBudgetMs(activeResult.remainingBudgetMs);

        // Resolve original storage pointer (like VLC / MX Player: zero-copy pointer)
        let uri = item.storage_key;
        if (uri.startsWith('content://') || uri.startsWith('file://')) {
          // Direct content or file URI pointer
        } else if (uri.startsWith('/')) {
          // Absolute Android filesystem pointer (e.g. /storage/emulated/0/...)
          uri = `file://${uri}`;
        } else {
          // Relative path in app files (if any legacy file)
          try {
            const { Paths } = require('expo-file-system');
            const base = Paths?.document?.uri
              ? (Paths.document.uri.endsWith('/') ? Paths.document.uri : `${Paths.document.uri}/`)
              : '';
            uri = `${base}${item.storage_key}`;
          } catch {
            try {
              const FileSystem = require('expo-file-system/legacy');
              uri = `${FileSystem?.documentDirectory || ''}${item.storage_key}`;
            } catch {
              uri = `file://${item.storage_key}`;
            }
          }
        }
        setVideoUri(uri);
        setIsLoading(false);
        setIsPlaying(true);
        resetHideTimer();
      } catch (err) {
        console.error('Failed to initialize playback:', err);
        if (isMounted) setIsLoading(false);
      }
    }

    initPlayback();

    return () => {
      isMounted = false;
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      PlaybackWatchdog.setScreenOrientation(false); // Restore portrait orientation on exit

      // Cleanly close active session on unmount
      if (sessionIdRef.current) {
        getDatabase().then((db) => {
          const service = new PlaybackSessionService(db);
          service.closeSession(
            sessionIdRef.current!,
            'user_exit',
            fetchClockSnapshot(),
            mediaPositionRef.current
          );
        });
      }
    };
  }, [mediaId]);

  // Handle AppState backgrounding / screen-off (SRS FR-010 & AT-018)
  useEffect(() => {
    const handleAppStateChange = async (nextState: AppStateStatus) => {
      if (nextState !== 'active' && isPlayingRef.current && segmentIdRef.current) {
        // App lost foreground: immediately pause playback and close segment
        setIsPlaying(false);
        setIsPausedByUser(true);

        try {
          const db = await getDatabase();
          const service = new PlaybackSessionService(db);
          await service.closeSegment(
            segmentIdRef.current,
            'background',
            fetchClockSnapshot()
          );
        } catch (err) {
          console.error('Failed to pause on background:', err);
        }
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      sub.remove();
    };
  }, []);

  // Handle Play / Pause toggle
  const handleTogglePlay = async () => {
    if (!sessionId) return;

    try {
      const db = await getDatabase();
      const service = new PlaybackSessionService(db);
      const clock = fetchClockSnapshot();

      if (isPlaying) {
        // User pauses
        setIsPlaying(false);
        setIsPausedByUser(true);
        if (segmentId) {
          await service.closeSegment(segmentId, 'pause', clock);
        }
      } else {
        // User resumes: check eligibility first
        const policyEngine = new PolicyEngine(db);
        const decision = await policyEngine.requestPlayback(mediaId, clock);
        if (!decision.allowed) {
          setLockReason(decision.reason as LockReason);
          return;
        }

        // Start new active segment
        const newSegment = await service.startNewSegment(sessionId, clock);
        setSegmentId(newSegment);
        setIsPlaying(true);
        setIsPausedByUser(false);
        resetHideTimer();
      }
    } catch (err) {
      console.error('Failed to toggle play/pause:', err);
    }
  };

  // Handle seeking by offset (+10s or -10s)
  const handleSeekDelta = async (deltaMs: number) => {
    const newPos = Math.max(0, Math.min(mediaDurationMs, mediaPositionMs + deltaMs));
    setMediaPositionMs(newPos);
    resetHideTimer();

    if (sessionId && segmentId) {
      try {
        const db = await getDatabase();
        const service = new PlaybackSessionService(db);
        await service.recordPlaybackProgress(
          sessionId,
          segmentId,
          fetchClockSnapshot(),
          newPos
        );
      } catch (err) {
        console.error('Failed to update seek position:', err);
      }
    }
  };

  // Native progress handler
  const handleProgress = async (event: any) => {
    const pos = Math.round(event.nativeEvent.positionMs || 0);
    const dur = Math.round(event.nativeEvent.durationMs || 0);
    setMediaPositionMs(pos);
    if (dur > 0 && dur !== mediaDurationMs) setMediaDurationMs(dur);

    if (sessionId && segmentId && isPlaying) {
      try {
        const db = await getDatabase();
        const service = new PlaybackSessionService(db);
        const clock = fetchClockSnapshot();
        const result = await service.recordPlaybackProgress(
          sessionId,
          segmentId,
          clock,
          pos
        );

        setRemainingBudgetMs(result.remainingDailyBudgetMs);

        if (result.isCapExhausted || result.remainingDailyBudgetMs <= 0) {
          // Hard 80-minute limit reached in the middle of video!
          // 1. Halt playback at that exact position
          setIsPlaying(false);
          setIsPausedByUser(true);

          // 2. Save current playback position and close segment
          await service.closeSegment(segmentId, 'time_exhausted', clock);
          const mediaRepo = new MediaRepository(db);
          await mediaRepo.updatePlaybackPosition(mediaId, pos);

          // 3. Redirect user to HomeScreen which shows daily limit hits
          router.replace({
            pathname: '/(tabs)',
            params: {
              limitHit: 'true',
              title: mediaItem?.title || 'Video',
              pausedAtMs: String(pos),
            },
          });
          return;
        }
      } catch (err) {
        console.error('Failed to record progress:', err);
      }
    }
  };

  // Watchdog native enforcement paused
  const handleEnforcementPaused = async () => {
    setIsPlaying(false);
    setIsPausedByUser(true);
    if (sessionId && segmentId) {
      try {
        const db = await getDatabase();
        const service = new PlaybackSessionService(db);
        const mediaRepo = new MediaRepository(db);
        await service.closeSegment(segmentId, 'time_exhausted', fetchClockSnapshot());
        if (mediaItem) {
          await mediaRepo.updatePlaybackPosition(mediaItem.id, mediaPositionMs);
        }
      } catch (err) {
        console.error('Failed to close segment after enforcement:', err);
      }
    }
    // Redirect user to HomeScreen which shows daily limit hits
    router.replace({
      pathname: '/(tabs)',
      params: {
        limitHit: 'true',
        title: mediaItem?.title || 'Video',
        pausedAtMs: String(mediaPositionMs),
      },
    });
  };

  // Speed cycle handler
  const handleCycleSpeed = () => {
    const currentIndex = SPEED_OPTIONS.indexOf(playbackSpeed);
    const nextIndex = (currentIndex + 1) % SPEED_OPTIONS.length;
    setPlaybackSpeed(SPEED_OPTIONS[nextIndex]);
    resetHideTimer();
  };

  // Captions toggle handler
  const handleToggleCaptions = () => {
    setCaptionsEnabled((prev) => !prev);
    resetHideTimer();
  };

  // Screen rotation handler
  const handleToggleRotate = () => {
    const nextIsLandscape = PlaybackWatchdog.toggleScreenOrientation();
    setIsLandscape(nextIsLandscape);
    resetHideTimer();
  };

  // Playback completion handler
  const handlePlaybackEnded = async () => {
    setIsPlaying(false);
    if (sessionId && segmentId) {
      try {
        const db = await getDatabase();
        const service = new PlaybackSessionService(db);
        await service.closeSession(
          sessionId,
          'completed',
          fetchClockSnapshot(),
          mediaPositionMs
        );
      } catch (err) {
        console.error('Failed to close completed session:', err);
      }
    }
    setShowCompletionModal(true);
  };

  // Completion modal choices
  const handleConfirmDelete = async () => {
    setShowCompletionModal(false);
    try {
      if (mediaItem) {
        const db = await getDatabase();
        const mediaRepo = new MediaRepository(db);
        await mediaRepo.softDeleteMediaItem(mediaItem.id);

        if (videoUri) {
          try {
            const { File } = require('expo-file-system');
            if (File) {
              new File(videoUri).delete();
            } else {
              const FileSystem = require('expo-file-system/legacy');
              await FileSystem.deleteAsync(videoUri, { idempotent: true });
            }
          } catch (fsErr) {
            try {
              const FileSystem = require('expo-file-system/legacy');
              await FileSystem.deleteAsync(videoUri, { idempotent: true });
            } catch {
              console.warn('Physical file deletion notice:', fsErr);
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to delete media item on completion:', err);
    } finally {
      router.back();
    }
  };

  const handleKeepInLibrary = () => {
    setShowCompletionModal(false);
    router.back();
  };

  // Format time (ms -> mm:ss or hh:mm:ss)
  const formatTime = (ms: number) => {
    const totalSecs = Math.max(0, Math.floor(ms / 1000));
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const hours = Math.floor(mins / 60);
    const pad = (n: number) => n.toString().padStart(2, '0');

    if (hours > 0) {
      return `${hours}:${pad(mins % 60)}:${pad(secs)}`;
    }
    return `${mins}:${pad(secs)}`;
  };

  // Screen 15: Playback Locked View
  if (lockReason) {
    return (
      <SafeAreaView style={styles.darkContainer}>
        <StatusBar style="light" />
        <PlaybackLockView
          reason={lockReason}
          consumedTitle={consumedTitle}
          consumedMediaId={consumedMediaId}
          onResumeConsumed={(id) => {
            router.replace({ pathname: '/player/[mediaId]', params: { mediaId: id } });
          }}
          onViewFlexPass={() => router.push('/pass')}
          onReturnToLibrary={() => router.back()}
          onResolveClockReview={async () => {
            const db = await getDatabase();
            const policy = new PolicyEngine(db);
            policy.getClockGuard().resolveClockReview();
            setLockReason(null);
          }}
        />
      </SafeAreaView>
    );
  }

  if (isLoading || !mediaItem || !videoUri) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.mint} />
        <Text style={styles.loadingText}>Initializing Safe Guard Player...</Text>
      </View>
    );
  }

  const remainingMins = Math.floor(remainingBudgetMs / 60000);
  const show5MinWarning = playbackMode === 'standard' && remainingMins <= 5 && remainingMins > 1;
  const show1MinWarning = playbackMode === 'standard' && remainingMins <= 1;

  return (
    <View style={styles.playerContainer}>
      <StatusBar style="light" hidden={!showControls} />

      {/* Video Surface */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          if (!showControls) {
            resetHideTimer();
          } else {
            handleTogglePlay();
          }
        }}
      >
        <GuardedPlayerView
          videoUri={videoUri}
          remainingAllowanceMs={remainingBudgetMs}
          playbackPositionMs={mediaItem.playback_position_ms}
          playbackSpeed={playbackSpeed}
          captionsEnabled={captionsEnabled}
          isPaused={isPausedByUser || !isPlaying}
          onPlaybackProgress={handleProgress}
          onEnforcementPaused={handleEnforcementPaused}
          onPlaybackEnded={handlePlaybackEnded}
          style={StyleSheet.absoluteFill}
        />
      </Pressable>

      {/* Warning Banners */}
      {show5MinWarning && (
        <View style={[styles.warningBanner, { top: Math.max(insets.top, 16) + 54 }]}>
          <Text style={styles.warningText}>
            ⏱ 5 minutes remaining in today’s allowance
          </Text>
        </View>
      )}

      {show1MinWarning && (
        <View style={[styles.criticalBanner, { top: Math.max(insets.top, 16) + 54 }]}>
          <Text style={styles.criticalText}>
            ⚠️ 1 minute remaining — playback will pause at the 80-minute mark
          </Text>
        </View>
      )}

      {/* Controls Overlay */}
      {showControls && (
        <View style={styles.overlayContainer} pointerEvents="box-none">
          {/* Top Bar */}
          <SafeAreaView edges={['top', 'left', 'right']} style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
              accessibilityLabel="Exit player"
            >
              <Text style={styles.backIcon}>←</Text>
            </Pressable>

            <View style={styles.titleBox}>
              <Text style={styles.playerTitle} numberOfLines={1}>
                {mediaItem.title}
              </Text>
            </View>

            <View style={styles.topRightControls}>
              <Pressable
                onPress={handleToggleRotate}
                style={[styles.controlPill, isLandscape && styles.controlPillActive]}
                accessibilityLabel={`Rotate screen: currently ${isLandscape ? 'landscape' : 'portrait'}`}
                hitSlop={6}
              >
                <Text
                  style={[
                    styles.controlPillText,
                    isLandscape && styles.controlPillTextActive,
                  ]}
                >
                  {isLandscape ? '⛶ 90°' : '🔄'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleToggleCaptions}
                style={[styles.controlPill, captionsEnabled && styles.controlPillActive]}
                accessibilityLabel={`Toggle captions: currently ${captionsEnabled ? 'on' : 'off'}`}
                hitSlop={6}
              >
                <Text
                  style={[
                    styles.controlPillText,
                    captionsEnabled && styles.controlPillTextActive,
                  ]}
                >
                  CC
                </Text>
              </Pressable>

              <Pressable
                onPress={handleCycleSpeed}
                style={styles.controlPill}
                accessibilityLabel={`Playback speed: ${playbackSpeed}x. Tap to change`}
                hitSlop={6}
              >
                <Text style={styles.controlPillText}>{playbackSpeed}x</Text>
              </Pressable>

              <View style={styles.budgetBadge}>
                <Text style={styles.budgetText}>
                  {playbackMode === 'flex'
                    ? 'Flex Pass'
                    : `${formatTime(remainingBudgetMs)} left`}
                </Text>
              </View>
            </View>
          </SafeAreaView>

          {/* Center Playback Controls */}
          <View style={styles.centerControls} pointerEvents="box-none">
            <Pressable
              onPress={() => handleSeekDelta(-10_000)}
              style={styles.seekBtn}
              accessibilityLabel="Rewind 10 seconds"
            >
              <Text style={styles.seekIcon}>↺ 10</Text>
            </Pressable>

            <Pressable
              onPress={handleTogglePlay}
              style={styles.playPauseBtn}
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              <Text style={styles.playPauseIcon}>{isPlaying ? '❚❚' : '▶'}</Text>
            </Pressable>

            <Pressable
              onPress={() => handleSeekDelta(10_000)}
              style={styles.seekBtn}
              accessibilityLabel="Fast forward 10 seconds"
            >
              <Text style={styles.seekIcon}>10 ↻</Text>
            </Pressable>
          </View>

          {/* Bottom Bar: Timeline & Scrubbing */}
          <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.bottomBar}>
            <View style={styles.timelineRow}>
              <Text style={styles.timeText}>{formatTime(mediaPositionMs)}</Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${
                        mediaDurationMs > 0
                          ? Math.min(100, (mediaPositionMs / mediaDurationMs) * 100)
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.timeText}>{formatTime(mediaDurationMs)}</Text>
              <Pressable
                onPress={handleToggleRotate}
                style={styles.timelineRotateBtn}
                accessibilityLabel="Rotate screen"
                hitSlop={8}
              >
                <Text style={styles.timelineRotateText}>{isLandscape ? '📱' : '⛶'}</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      )}

      {/* Completion Modal: Prompt to delete or keep file */}
      <ConfirmModal
        visible={showCompletionModal}
        title="Video Completed!"
        message="You've finished watching today's video! Would you like to delete this local file to free up storage space and unlock the next episode for tomorrow?"
        confirmText="Delete File & Free Storage"
        cancelText="Keep in Library"
        isDestructive
        onConfirm={handleConfirmDelete}
        onCancel={handleKeepInLibrary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  playerContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  darkContainer: {
    flex: 1,
    backgroundColor: '#0c1612',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: colors.mutedLight,
    marginTop: spacing.md,
    fontSize: typography.sizes.body,
  },
  overlayContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: typography.weights.bold,
  },
  titleBox: {
    flex: 1,
    marginHorizontal: spacing.md,
  },
  playerTitle: {
    color: '#ffffff',
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
  },
  budgetBadge: {
    backgroundColor: 'rgba(30, 168, 110, 0.25)',
    borderWidth: 1,
    borderColor: colors.mint,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  topRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  controlPill: {
    height: 36,
    minWidth: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlPillActive: {
    backgroundColor: 'rgba(30, 168, 110, 0.35)',
    borderColor: colors.mint,
  },
  controlPillText: {
    color: '#ffffff',
    fontSize: typography.sizes.small - 1,
    fontWeight: typography.weights.bold,
  },
  controlPillTextActive: {
    color: colors.mint,
  },
  budgetText: {
    color: colors.mint,
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    letterSpacing: 0.5,
  },
  centerControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xl,
  },
  seekBtn: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  seekIcon: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: typography.weights.bold,
  },
  playPauseBtn: {
    width: 76,
    height: 76,
    borderRadius: radius.full,
    backgroundColor: colors.mint,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
  },
  playPauseIcon: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: typography.weights.black,
    marginLeft: Platform.OS === 'android' ? 2 : 0,
  },
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.mint,
    borderRadius: radius.full,
  },
  timeText: {
    color: '#ffffff',
    fontSize: typography.sizes.small - 1,
    fontVariant: ['tabular-nums'],
  },
  timelineRotateBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  timelineRotateText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: typography.weights.bold,
  },
  warningBanner: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.amberBg,
    borderRadius: radius.md,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    zIndex: 10,
    elevation: 4,
  },
  warningText: {
    color: colors.amberDark,
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
  },
  criticalBanner: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.redBg,
    borderWidth: 1,
    borderColor: colors.redBorder,
    borderRadius: radius.md,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    zIndex: 10,
    elevation: 4,
  },
  criticalText: {
    color: colors.redDark,
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
  },
});

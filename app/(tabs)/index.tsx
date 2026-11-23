import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AllowanceCard,
  AllowanceStatus,
  Button,
  Card,
  EmptyState,
  Header,
  MediaRow,
  StatBox,
} from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { DisciplineService } from '../../src/features/discipline/disciplineService';
import { formatMinuteOfDay12h } from '../../src/features/settings/settingsService';
import { DailyWindowRepository } from '../../src/repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../src/repositories/flexPassRepository';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { PointsLedgerRepository } from '../../src/repositories/pointsLedgerRepository';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { DailyWindow, MediaItem } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function HomeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ limitHit?: string; title?: string; pausedAtMs?: string }>();

  const [resetTimeFormatted, setResetTimeFormatted] = useState('12:00 AM');
  const [allowanceStatus, setAllowanceStatus] = useState<AllowanceStatus>('available');
  const [usedMs, setUsedMs] = useState(0);
  const [isFlexActive, setIsFlexActive] = useState(false);
  const [totalXp, setTotalXp] = useState(0);
  const [consumedItem, setConsumedItem] = useState<MediaItem | null>(null);
  const [suggestedItem, setSuggestedItem] = useState<MediaItem | null>(null);
  const [rankTitle, setRankTitle] = useState('Beginner');
  const [streakDays, setStreakDays] = useState(0);
  const [libraryCount, setLibraryCount] = useState({ movies: 0, series: 0, total: 0 });

  useEffect(() => {
    if (params.limitHit === 'true') {
      const pausedSec = Math.floor((parseInt(params.pausedAtMs || '0', 10)) / 1000);
      const mins = Math.floor(pausedSec / 60);
      const secs = (pausedSec % 60).toString().padStart(2, '0');
      Alert.alert(
        'Daily Limit Reached (80 min)',
        `Your 80-minute daily playback allowance has been used up! Playback of "${params.title || 'your video'}" was halted at ${mins}:${secs}. Your viewing allowance resets at ${resetTimeFormatted}.`
      );
    }
  }, [params.limitHit, params.title, params.pausedAtMs, resetTimeFormatted]);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      async function loadHomeData() {
        try {
          const db = await getDatabase();
          const settingsRepo = new SettingsRepository(db);
          const windowRepo = new DailyWindowRepository(db);
          const passRepo = new FlexPassRepository(db);
          const pointsRepo = new PointsLedgerRepository(db);
          const mediaRepo = new MediaRepository(db);

          const settings = await settingsRepo.getSettings();
          if (settings && isMounted) {
            setResetTimeFormatted(formatMinuteOfDay12h(settings.reset_minute_of_day));
          }

          const now = Date.now();
          const activePass = await passRepo.getActivePass(now);
          if (activePass && isMounted) {
            setIsFlexActive(true);
          }

          const latestWindow: DailyWindow | null = await windowRepo.getLatestWindow();
          if (latestWindow && isMounted) {
            setUsedMs(latestWindow.used_playback_ms);
            if (latestWindow.status === 'clock_review') {
              setAllowanceStatus('clock_review');
            } else if (latestWindow.used_playback_ms >= 4800000) {
              setAllowanceStatus('time_exhausted');
            } else if (latestWindow.consumed_media_id) {
              setAllowanceStatus('in_progress');
              const item = await mediaRepo.getMediaItemById(latestWindow.consumed_media_id);
              if (isMounted) setConsumedItem(item);
            }
          }

          const xp = await pointsRepo.getTotalXp();
          if (isMounted) setTotalXp(xp);

          const discipline = new DisciplineService(db);
          const rank = DisciplineService.calculateRank(xp);
          const streak = await discipline.calculateCurrentStreak();
          if (isMounted) {
            setRankTitle(rank.rank);
            setStreakDays(streak);
          }

          const completed = await db.getAllAsync<{ media_item_id: string }>(
            'SELECT DISTINCT media_item_id FROM playback_sessions WHERE end_reason = "completed";'
          );
          const completedSet = new Set(completed.map((c) => c.media_item_id));

          const allMedia = await mediaRepo.getMediaItems();
          const allSeries = await mediaRepo.getSeries();
          const firstUnwatched =
            allMedia.find(
              (m) =>
                !completedSet.has(m.id) &&
                (!m.duration_ms || m.playback_position_ms < m.duration_ms * 0.9)
            ) || null;

          if (isMounted) {
            setSuggestedItem(firstUnwatched);
            const movies = allMedia.filter((m) => m.kind === 'movie').length;
            setLibraryCount({
              movies,
              series: allSeries.length,
              total: allMedia.length,
            });
          }
        } catch (err) {
          console.error('Failed to load home data:', err);
        }
      }

      loadHomeData();

      return () => {
        isMounted = false;
      };
    }, [])
  );

  const todayStr = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="RealGuard Movies"
        rightActionLabel={isFlexActive ? 'Pass Active' : 'Flex Pass'}
        onRightActionPress={() => router.push('/pass')}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.dateLabel}>{todayStr.toUpperCase()}</Text>
            <Text style={styles.greetingTitle}>Make today count.</Text>
          </View>
          <View style={styles.sunBadge}>
            <Text style={styles.sunIcon}>☀</Text>
          </View>
        </View>

        {/* 80-minute Daily Limit Hit Alert Banner */}
        {(usedMs >= 4800000 || params.limitHit === 'true') && !isFlexActive && (
          <View style={styles.limitHitBanner}>
            <Text style={styles.limitHitBannerIcon}>🛑</Text>
            <View style={styles.limitHitBannerContent}>
              <Text style={styles.limitHitBannerTitle}>Daily 80-Minute Limit Reached</Text>
              <Text style={styles.limitHitBannerSub}>
                Playback paused. All videos locked until reset at {resetTimeFormatted}.
              </Text>
            </View>
          </View>
        )}

        {/* Primary Allowance Card */}
        <AllowanceCard
          status={allowanceStatus}
          usedMs={usedMs}
          nextResetFormatted={resetTimeFormatted}
          isFlexPassActive={isFlexActive}
          style={styles.allowanceCard}
        />

        {/* Selected Watch / Next Title */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {consumedItem
                ? 'Your selected title'
                : suggestedItem
                ? 'Up next to watch'
                : 'Your next watch'}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              accessibilityRole="button"
              accessibilityLabel="View Library"
            >
              <Text style={styles.linkText}>Library →</Text>
            </Pressable>
          </View>

          {consumedItem ? (
            <MediaRow
              id={consumedItem.id}
              title={consumedItem.title}
              kind={consumedItem.kind}
              subtitle={consumedItem.episode_number ? `Episode ${consumedItem.episode_number}` : undefined}
              durationMinutes={
                consumedItem.duration_ms
                  ? Math.round(consumedItem.duration_ms / 60000)
                  : undefined
              }
              isTodaySelected
              tag="next"
              actionLabel="Resume"
              onPressAction={() =>
                router.push({
                  pathname: '/player/[mediaId]',
                  params: { mediaId: consumedItem.id },
                })
              }
              onPressRow={() =>
                router.push({
                  pathname: '/player/[mediaId]',
                  params: { mediaId: consumedItem.id },
                })
              }
            />
          ) : suggestedItem ? (
            <MediaRow
              id={suggestedItem.id}
              title={suggestedItem.title}
              kind={suggestedItem.kind}
              subtitle={suggestedItem.episode_number ? `Episode ${suggestedItem.episode_number}` : undefined}
              durationMinutes={
                suggestedItem.duration_ms
                  ? Math.round(suggestedItem.duration_ms / 60000)
                  : undefined
              }
              tag="next"
              actionLabel="Play"
              onPressAction={() =>
                router.push({
                  pathname: '/player/[mediaId]',
                  params: { mediaId: suggestedItem.id },
                })
              }
              onPressRow={() =>
                router.push({
                  pathname: '/player/[mediaId]',
                  params: { mediaId: suggestedItem.id },
                })
              }
            />
          ) : libraryCount.total === 0 ? (
            <Card variant="paper" style={styles.emptyPromptCard}>
              <Text style={styles.promptTitle}>Your library is ready</Text>
              <Text style={styles.promptSub}>
                Import a folder or video files from your device to begin watching intentionally.
              </Text>
              <Button
                title="Import Media  →"
                onPress={() => router.push('/import')}
                variant="primary"
                size="medium"
                style={styles.promptButton}
              />
            </Card>
          ) : (
            <Card variant="paper" style={styles.emptyPromptCard}>
              <Text style={styles.promptTitle}>All caught up for now</Text>
              <Text style={styles.promptSub}>
                You have completed all titles in your library. Add more videos anytime!
              </Text>
            </Card>
          )}
        </View>

        {/* Discipline & Stats Summary */}
        <View style={styles.grid2}>
          <StatBox
            icon="♛"
            iconColor={colors.green}
            label="Current rank"
            value={rankTitle}
            subValue={`${totalXp} discipline XP`}
            onPress={() => router.push('/(tabs)/rank')}
          />
          <StatBox
            icon="✦"
            iconColor={colors.amberDark}
            label="Consistency"
            value={`${streakDays}d`}
            subValue={streakDays === 1 ? '1 day streak' : `${streakDays} days streak`}
            onPress={() => router.push('/(tabs)/stats')}
          />
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <View style={styles.grid2}>
            <Pressable
              onPress={() => router.push('/import')}
              style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Import media"
            >
              <View style={styles.actionIconBox}>
                <Text style={styles.actionIcon}>＋</Text>
              </View>
              <Text style={styles.actionTitle}>Import media</Text>
              <Text style={styles.actionSub}>Add a movie or episode</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/pass')}
              style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Flex Pass"
            >
              <View style={[styles.actionIconBox, styles.flexIconBox]}>
                <Text style={[styles.actionIcon, styles.flexIcon]}>✦</Text>
              </View>
              <Text style={styles.actionTitle}>Flex Pass</Text>
              <Text style={styles.actionSub}>Your monthly exception</Text>
            </Pressable>
          </View>
        </View>

        {/* Library Counters */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Your library</Text>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              accessibilityRole="button"
              accessibilityLabel="View all library"
            >
              <Text style={styles.linkText}>View all →</Text>
            </Pressable>
          </View>

          <View style={styles.grid3}>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatNum}>{libraryCount.movies}</Text>
              <Text style={styles.miniStatLabel}>Movies</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatNum}>{libraryCount.series}</Text>
              <Text style={styles.miniStatLabel}>Series</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatNum}>{libraryCount.total}</Text>
              <Text style={styles.miniStatLabel}>Titles</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 110,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  dateLabel: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  greetingTitle: {
    fontSize: 24,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.6,
    marginTop: 2,
  },
  sunBadge: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunIcon: {
    fontSize: 18,
    color: colors.amberDark,
  },
  allowanceCard: {
    marginBottom: spacing.xl,
  },
  limitHitBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff1f0',
    borderWidth: 1.5,
    borderColor: '#ffccc7',
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  limitHitBannerIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  limitHitBannerContent: {
    flex: 1,
  },
  limitHitBannerTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: '#cf1322',
  },
  limitHitBannerSub: {
    fontSize: typography.sizes.small,
    color: '#820014',
    marginTop: 2,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm + 2,
  },
  sectionTitle: {
    fontSize: typography.sizes.h3,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  linkText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.green,
  },
  emptyPromptCard: {
    padding: spacing.lg,
  },
  promptTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  promptSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 4,
    lineHeight: 18,
  },
  promptButton: {
    marginTop: spacing.md,
  },
  grid2: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  actionCard: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  pressed: {
    opacity: 0.75,
  },
  actionIconBox: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  actionIcon: {
    fontSize: 16,
    color: colors.green,
    fontWeight: typography.weights.bold,
  },
  flexIconBox: {
    backgroundColor: colors.amberBg,
  },
  flexIcon: {
    color: colors.amberDark,
  },
  actionTitle: {
    fontSize: typography.sizes.body - 1,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  actionSub: {
    fontSize: typography.sizes.micro + 1,
    color: colors.muted,
    marginTop: 2,
  },
  grid3: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  miniStat: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
    alignItems: 'center',
  },
  miniStatNum: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  miniStatLabel: {
    fontSize: typography.sizes.micro + 1,
    color: colors.muted,
    marginTop: 2,
  },
});


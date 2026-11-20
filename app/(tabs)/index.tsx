import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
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
  Card,
  EmptyState,
  MediaRow,
  StatBox,
} from '../../src/components';
import { getDatabase } from '../../src/db/database';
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

  const [resetTimeFormatted, setResetTimeFormatted] = useState('12:00 AM');
  const [allowanceStatus, setAllowanceStatus] = useState<AllowanceStatus>('available');
  const [usedMs, setUsedMs] = useState(0);
  const [isFlexActive, setIsFlexActive] = useState(false);
  const [totalXp, setTotalXp] = useState(0);
  const [consumedItem, setConsumedItem] = useState<MediaItem | null>(null);
  const [libraryCount, setLibraryCount] = useState({ movies: 0, series: 0, total: 0 });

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

          const allMedia = await mediaRepo.getMediaItems();
          const allSeries = await mediaRepo.getSeries();
          if (isMounted) {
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
              {consumedItem ? 'Your selected title' : 'Your next watch'}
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
              durationMinutes={
                consumedItem.duration_ms
                  ? Math.round(consumedItem.duration_ms / 60000)
                  : undefined
              }
              isTodaySelected
              actionLabel="Resume"
              onPressAction={() =>
                router.push({
                  pathname: '/player/[mediaId]',
                  params: { mediaId: consumedItem.id },
                })
              }
            />
          ) : (
            <Card variant="paper" style={styles.emptyPromptCard}>
              <Text style={styles.promptTitle}>No active title selected today</Text>
              <Text style={styles.promptSub}>
                Your daily allowance begins when you press play on a movie or
                episode.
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
            value="Focused"
            subValue={`${totalXp} discipline XP`}
          />
          <StatBox
            icon="✦"
            iconColor={colors.amberDark}
            label="Consistency"
            value="Day 1"
            subValue="Current streak"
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
    paddingTop: spacing.lg,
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


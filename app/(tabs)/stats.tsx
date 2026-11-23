import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header, StatBox } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { DisciplineService } from '../../src/features/discipline/disciplineService';
import { BlockedAttemptsRepository } from '../../src/repositories/blockedAttemptsRepository';
import { DailyWindowRepository } from '../../src/repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../src/repositories/flexPassRepository';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function StatsScreen() {
  const router = useRouter();
  const [blockedCount, setBlockedCount] = useState(0);
  const [passCount, setPassCount] = useState(0);
  const [usedMinutes, setUsedMinutes] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [compliantDays, setCompliantDays] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      async function loadStats() {
        try {
          const db = await getDatabase();
          const blockedRepo = new BlockedAttemptsRepository(db);
          const passRepo = new FlexPassRepository(db);
          const windowRepo = new DailyWindowRepository(db);
          const disciplineService = new DisciplineService(db);

          const count = await blockedRepo.getBlockedAttemptsCount();
          const passes = await passRepo.getAllPasses();
          const latestWindow = await windowRepo.getLatestWindow();
          const discipline = await disciplineService.getDisciplineSummary();

          if (isMounted) {
            setBlockedCount(count);
            setPassCount(passes.length);
            setStreakDays(discipline.currentStreakDays);
            setCompliantDays(discipline.totalCompliantDays);
            if (latestWindow) {
              setUsedMinutes(Math.floor(latestWindow.used_playback_ms / 60000));
            }
          }
        } catch (err) {
          console.error('Failed to load stats:', err);
        }
      }
      loadStats();
      return () => {
        isMounted = false;
      };
    }, [])
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header title="Stats & Insights" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>VIEWING HABITS</Text>
        <Text style={styles.heroTitle}>Mindful Metrics</Text>
        <Text style={styles.tagline}>
          Neutral behavioral reflection without shaming or guilt.
        </Text>

        <View style={styles.statsGrid}>
          <StatBox
            icon="⏱"
            iconColor={colors.green}
            label="Today's Playback"
            value={`${usedMinutes}m`}
            subValue="of 80m allowed"
          />
          <StatBox
            icon="✓"
            iconColor={colors.greenDark}
            label="Consistency"
            value={`${streakDays}d`}
            subValue="Current streak"
          />
        </View>

        <View style={styles.statsGrid}>
          <StatBox
            icon="✦"
            iconColor={colors.amberDark}
            label="Flex Passes"
            value={passCount}
            subValue="Total activated"
          />
          <StatBox
            icon="📅"
            iconColor={colors.blue}
            label="Compliant Days"
            value={compliantDays}
            subValue="Completed windows"
          />
        </View>

        {/* Blocked Attempts Card */}
        <Card variant="paper" style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>In-app blocked attempts</Text>
              <Text style={styles.cardSub}>
                Taps on restricted titles or past the 80m limit
              </Text>
            </View>
            <View style={styles.blockedBadge}>
              <Text style={styles.blockedBadgeText}>{blockedCount}</Text>
            </View>
          </View>

          <Text style={styles.reflectionText}>
            Blocked attempts are neutral reflection moments. They are recorded to
            help you understand impulse triggers. They do not decrease your rank.
          </Text>

          <View style={styles.historyActionRow}>
            <Pressable
              onPress={() => router.push('/history')}
              style={({ pressed }) => [
                styles.reviewButton,
                styles.historyButton,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="View full viewing sessions and XP history"
            >
              <Text style={styles.historyButtonText}>Viewing & XP History ↗</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/history/blocked')}
              style={({ pressed }) => [
                styles.reviewButton,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="View blocked attempts log"
            >
              <Text style={styles.reviewButtonText}>Blocked Attempts Log →</Text>
            </Pressable>
          </View>
        </Card>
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
  eyebrow: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  tagline: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  card: {
    padding: spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  cardSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
  blockedBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.lineDark,
  },
  blockedBadgeText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  reflectionText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
    marginVertical: spacing.md,
  },
  historyActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  historyButton: {
    flex: 1,
  },
  historyButtonText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  reviewButton: {
    paddingVertical: spacing.sm,
    minHeight: 48,
    justifyContent: 'center',
  },
  reviewButtonText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.green,
  },
  pressed: {
    opacity: 0.7,
  },
});


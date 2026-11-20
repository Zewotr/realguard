import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header, ProgressBar, StatBox } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { DisciplineService, DisciplineSummary, RankInfo } from '../../src/features/discipline/disciplineService';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function RankScreen() {
  const [summary, setSummary] = useState<DisciplineSummary>({
    rankInfo: DisciplineService.calculateRank(0),
    currentStreakDays: 0,
    totalCompliantDays: 0,
    recentXpEvents: [],
  });

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      async function loadDiscipline() {
        try {
          const db = await getDatabase();
          const service = new DisciplineService(db);
          const data = await service.getDisciplineSummary();
          if (isMounted) setSummary(data);
        } catch (err) {
          console.error('Failed to load discipline summary:', err);
        }
      }
      loadDiscipline();
      return () => {
        isMounted = false;
      };
    }, [])
  );

  const { rankInfo, currentStreakDays, totalCompliantDays } = summary;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header title="Discipline & Rank" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Rank Hero Card */}
        <Card variant="dark" style={styles.rankCard}>
          <View style={styles.badgeRow}>
            <Text style={styles.eyebrow}>CURRENT DISCIPLINE RANK</Text>
            <View style={styles.crownBox}>
              <Text style={styles.crownIcon}>♛</Text>
            </View>
          </View>

          <Text style={styles.rankTitle}>{rankInfo.rank}</Text>
          <Text style={styles.rankDescription}>{rankInfo.description}</Text>

          <View style={styles.progressSection}>
            <View style={styles.progressTextRow}>
              <Text style={styles.xpText}>{rankInfo.currentXp} XP</Text>
              <Text style={styles.nextThresholdText}>
                {rankInfo.nextRankTitle
                  ? `${rankInfo.nextThresholdXp} XP (${rankInfo.nextRankTitle})`
                  : 'Master (Max Tier)'}
              </Text>
            </View>
            <ProgressBar
              progress={rankInfo.progressRatio}
              color={colors.mint}
              trackColor="rgba(255, 255, 255, 0.15)"
              height={8}
            />
          </View>
        </Card>

        {/* Stats Row */}
        <View style={styles.statsGrid}>
          <StatBox
            icon="✦"
            iconColor={colors.amberDark}
            label="Consistency"
            value={`${currentStreakDays} Day${currentStreakDays === 1 ? '' : 's'}`}
            subValue="Current streak"
          />
          <StatBox
            icon="✓"
            iconColor={colors.green}
            label="Compliant Windows"
            value={String(totalCompliantDays)}
            subValue="Completed within limit"
          />
        </View>

        {/* How XP Works */}
        <Card variant="paper" style={styles.infoCard}>
          <Text style={styles.infoTitle}>How discipline XP works</Text>
          <Text style={styles.infoSub}>
            ReelGuard rewards deliberate choices and consistency. You earn points
            by staying within your daily 80-minute window and respecting honest limits.
          </Text>

          <View style={styles.bulletRow}>
            <Text style={styles.bulletIcon}>+10 XP</Text>
            <Text style={styles.bulletText}>Compliant daily viewing window</Text>
          </View>
          <View style={styles.bulletRow}>
            <Text style={styles.bulletIcon}>+5 XP</Text>
            <Text style={styles.bulletText}>3-day intentional viewing streak</Text>
          </View>
          <View style={styles.bulletRow}>
            <Text style={styles.bulletIcon}>+15 XP</Text>
            <Text style={styles.bulletText}>7-day intentional viewing streak</Text>
          </View>
          <View style={styles.bulletRow}>
            <Text style={styles.bulletIcon}>+50 XP</Text>
            <Text style={styles.bulletText}>30-day intentional viewing streak</Text>
          </View>
          <View style={styles.bulletRow}>
            <Text style={styles.bulletIcon}>0 XP</Text>
            <Text style={styles.bulletText}>
              Blocked attempts never penalize your points or rank.
            </Text>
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
  rankCard: {
    marginBottom: spacing.lg,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: typography.sizes.micro,
    color: colors.darkCardSubtle,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.2,
  },
  crownBox: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crownIcon: {
    fontSize: 14,
    color: colors.mint,
  },
  rankTitle: {
    fontSize: 32,
    fontWeight: typography.weights.black,
    color: colors.darkCardText,
    letterSpacing: -0.5,
    marginTop: spacing.sm,
  },
  rankDescription: {
    fontSize: typography.sizes.small,
    color: colors.darkCardMuted,
    marginTop: 4,
    lineHeight: 18,
  },
  progressSection: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  xpText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.darkCardText,
  },
  nextThresholdText: {
    fontSize: typography.sizes.small - 1,
    color: colors.darkCardMuted,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  infoCard: {
    padding: spacing.lg,
  },
  infoTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  infoSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  bulletIcon: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.green,
    width: 60,
  },
  bulletText: {
    flex: 1,
    fontSize: typography.sizes.small,
    color: colors.ink,
  },
});


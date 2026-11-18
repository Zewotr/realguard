import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header, ProgressBar, StatBox } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { PointsLedgerRepository } from '../../src/repositories/pointsLedgerRepository';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function RankScreen() {
  const [totalXp, setTotalXp] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadXp() {
      try {
        const db = await getDatabase();
        const repo = new PointsLedgerRepository(db);
        const xp = await repo.getTotalXp();
        if (isMounted) setTotalXp(xp);
      } catch (err) {
        console.error('Failed to load XP:', err);
      }
    }
    loadXp();
    return () => {
      isMounted = false;
    };
  }, []);

  const nextThreshold = 250;
  const progressRatio = Math.min(1.0, totalXp / nextThreshold);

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

          <Text style={styles.rankTitle}>Focused</Text>
          <Text style={styles.rankDescription}>
            Building intentional media habits with calm, reliable boundaries.
          </Text>

          <View style={styles.progressSection}>
            <View style={styles.progressTextRow}>
              <Text style={styles.xpText}>{totalXp} XP</Text>
              <Text style={styles.nextThresholdText}>{nextThreshold} XP (Guardian)</Text>
            </View>
            <ProgressBar
              progress={progressRatio}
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
            value="Day 1"
            subValue="Current streak"
          />
          <StatBox
            icon="✓"
            iconColor={colors.green}
            label="Compliant Windows"
            value="1"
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
            <Text style={styles.bulletIcon}>+25 XP</Text>
            <Text style={styles.bulletText}>Compliant daily viewing window</Text>
          </View>
          <View style={styles.bulletRow}>
            <Text style={styles.bulletIcon}>+50 XP</Text>
            <Text style={styles.bulletText}>7-day intentional viewing streak</Text>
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


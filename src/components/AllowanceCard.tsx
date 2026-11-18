import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { ProgressBar } from './ProgressBar';
import { StatusChip, StatusChipVariant } from './StatusChip';

export type AllowanceStatus =
  | 'available'
  | 'in_progress'
  | 'time_exhausted'
  | 'flex_active'
  | 'clock_review';

export interface AllowanceCardProps {
  status: AllowanceStatus;
  usedMs: number;
  totalBudgetMs?: number; // default 4,800,000 (80 mins)
  nextResetFormatted: string;
  isFlexPassActive?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const AllowanceCard: React.FC<AllowanceCardProps> = ({
  status,
  usedMs,
  totalBudgetMs = 4800000,
  nextResetFormatted,
  isFlexPassActive = false,
  style,
}) => {
  const remainingMs = Math.max(0, totalBudgetMs - usedMs);
  const remainingMinutes = Math.ceil(remainingMs / 60000);
  const usedMinutes = Math.floor(usedMs / 60000);
  const totalMinutes = Math.floor(totalBudgetMs / 60000);
  const progressRatio = isFlexPassActive ? 1.0 : Math.min(1.0, usedMs / totalBudgetMs);

  let statusLabel = 'AVAILABLE';
  let chipVariant: StatusChipVariant = 'green';

  if (isFlexPassActive) {
    statusLabel = 'FLEX PASS ACTIVE';
    chipVariant = 'amber';
  } else if (status === 'clock_review') {
    statusLabel = 'CLOCK REVIEW';
    chipVariant = 'red';
  } else if (usedMs >= totalBudgetMs) {
    statusLabel = 'TIME USED';
    chipVariant = 'amber';
  } else if (status === 'in_progress') {
    statusLabel = 'IN PROGRESS';
    chipVariant = 'green';
  }

  return (
    <View style={[styles.card, style]}>
      {/* Top Header */}
      <View style={styles.headerRow}>
        <Text style={styles.eyebrow}>TODAY’S VIEWING WINDOW</Text>
        <StatusChip label={statusLabel} variant={chipVariant} />
      </View>

      {/* Hero Display */}
      <View style={styles.valueRow}>
        <Text style={styles.mainValue}>
          {isFlexPassActive ? '∞' : `${remainingMinutes}m`}
        </Text>
        <Text style={styles.subValue}>
          {isFlexPassActive ? 'unlimited for this pass' : 'remaining today'}
        </Text>
      </View>

      {/* Progress Bar */}
      <ProgressBar
        progress={progressRatio}
        color={isFlexPassActive ? colors.amber : '#9ed7b7'}
        trackColor="rgba(255, 255, 255, 0.14)"
        height={6}
        style={styles.progressBar}
        accessibilityLabel={
          isFlexPassActive
            ? 'Flex Pass active, unlimited playback'
            : `${usedMinutes} of ${totalMinutes} minutes used`
        }
      />

      {/* Secondary Meta */}
      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          {isFlexPassActive
            ? 'Both daily limits are temporarily paused'
            : `${usedMinutes} of ${totalMinutes} minutes used`}
        </Text>
        <Text style={styles.metaText}>1 title / day</Text>
      </View>

      {/* Bottom Reset Row */}
      <View style={styles.footerRow}>
        <Text style={styles.footerLabel}>Next reset</Text>
        <Text style={styles.footerValue}>{nextResetFormatted}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.darkCardBg,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.darkCardBorder,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontSize: typography.sizes.micro,
    color: colors.darkCardSubtle,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  mainValue: {
    fontSize: 38,
    fontWeight: typography.weights.black,
    color: colors.darkCardText,
    letterSpacing: -1,
  },
  subValue: {
    fontSize: typography.sizes.small,
    color: colors.darkCardMuted,
    marginLeft: spacing.sm,
  },
  progressBar: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: {
    fontSize: typography.sizes.micro + 1,
    color: colors.darkCardMuted,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  footerLabel: {
    fontSize: typography.sizes.micro + 1,
    color: colors.darkCardSubtle,
  },
  footerValue: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.darkCardText,
  },
});


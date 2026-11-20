import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { Button } from './Button';
import { Card } from './Card';

export type LockReason =
  | 'DAILY_TIME_EXHAUSTED'
  | 'DIFFERENT_ITEM_ALREADY_CONSUMED'
  | 'DIFFERENT_ITEM_PENDING'
  | 'CLOCK_REVIEW_REQUIRED'
  | 'RESET_BOUNDARY_REACHED';

export interface PlaybackLockViewProps {
  reason: LockReason;
  consumedTitle?: string | null;
  consumedMediaId?: string | null;
  resetTimeFormatted?: string;
  onResumeConsumed?: (mediaId: string) => void;
  onViewFlexPass?: () => void;
  onReturnToLibrary: () => void;
  onResolveClockReview?: () => void;
}

export const PlaybackLockView: React.FC<PlaybackLockViewProps> = ({
  reason,
  consumedTitle,
  consumedMediaId,
  resetTimeFormatted = '12:00 AM',
  onResumeConsumed,
  onViewFlexPass,
  onReturnToLibrary,
  onResolveClockReview,
}) => {
  let icon = '🔒';
  let title = 'Viewing Locked';
  let description = 'Playback is restricted according to your intentional viewing rules.';

  switch (reason) {
    case 'DAILY_TIME_EXHAUSTED':
      icon = '⏱';
      title = 'Daily Limit Reached';
      description = `You have watched your 80 minutes for today. Your daily viewing allowance refreshes at ${resetTimeFormatted}.`;
      break;

    case 'DIFFERENT_ITEM_ALREADY_CONSUMED':
      icon = '🎬';
      title = 'One Title Per Day';
      description = consumedTitle
        ? `You have already started "${consumedTitle}" today. Under your intentional viewing rules, you can resume that title anytime today, or start this title after ${resetTimeFormatted}.`
        : `Another title has already been started in today's window. You can resume that title anytime today, or start this title after ${resetTimeFormatted}.`;
      break;

    case 'DIFFERENT_ITEM_PENDING':
      icon = '⏳';
      title = 'Item Pending Start';
      description = 'Another title is currently loading. Wait a moment for it to complete or exit.';
      break;

    case 'CLOCK_REVIEW_REQUIRED':
      icon = '⚠️';
      title = 'Clock Review Required';
      description = 'A device clock shift was detected. To protect your habit integrity, playback is paused until you confirm your device time.';
      break;

    case 'RESET_BOUNDARY_REACHED':
      icon = '🌅';
      title = 'Daily Reset Reached';
      description = `The daily reset boundary has been reached! A fresh daily window is now available.`;
      break;
  }

  return (
    <View style={styles.container}>
      <Card variant="paper" style={styles.card}>
        <View style={styles.iconBox}>
          <Text style={styles.icon}>{icon}</Text>
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>

        <View style={styles.buttonStack}>
          {reason === 'DIFFERENT_ITEM_ALREADY_CONSUMED' && consumedMediaId && onResumeConsumed && (
            <Button
              title={consumedTitle ? `Resume "${consumedTitle}"` : 'Resume Today’s Title'}
              variant="primary"
              size="large"
              fullWidth
              onPress={() => onResumeConsumed(consumedMediaId)}
              style={styles.actionBtn}
            />
          )}

          {reason === 'CLOCK_REVIEW_REQUIRED' && onResolveClockReview && (
            <Button
              title="Confirm Device Time"
              variant="primary"
              size="large"
              fullWidth
              onPress={onResolveClockReview}
              style={styles.actionBtn}
            />
          )}

          {onViewFlexPass && (
            <Button
              title="Use Monthly Flex Pass (24h)"
              variant="secondary"
              size="large"
              fullWidth
              onPress={onViewFlexPass}
              style={styles.actionBtn}
            />
          )}

          <Button
            title="Return to Library"
            variant="outline"
            size="large"
            fullWidth
            onPress={onReturnToLibrary}
            style={styles.actionBtn}
          />
        </View>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c1612',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    padding: spacing.xl,
    alignItems: 'center',
    borderRadius: radius.lg,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.greenSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  icon: {
    fontSize: 32,
  },
  title: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
    textAlign: 'center',
    marginBottom: spacing.sm,
    letterSpacing: -0.4,
  },
  description: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  buttonStack: {
    width: '100%',
    gap: spacing.sm,
  },
  actionBtn: {
    marginBottom: spacing.xs,
  },
});


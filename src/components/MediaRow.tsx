import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { Button } from './Button';
import { MediaPoster } from './MediaPoster';
import { StatusChip } from './StatusChip';

export interface MediaRowProps {
  id: string;
  title: string;
  kind: 'movie' | 'episode';
  subtitle?: string;
  durationMinutes?: number;
  isTodaySelected?: boolean;
  artworkUri?: string;
  actionLabel?: string;
  tag?: 'next' | 'watched' | 'waiting' | string;
  isLocked?: boolean;
  onPressAction?: () => void;
  onPressRow?: () => void;
  onPressRemove?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const MediaRow: React.FC<MediaRowProps> = ({
  id: _id,
  title,
  kind,
  subtitle,
  durationMinutes,
  isTodaySelected = false,
  artworkUri,
  actionLabel = 'Open',
  tag,
  isLocked = false,
  onPressAction,
  onPressRow,
  onPressRemove,
  style,
}) => {
  const metaText = [
    kind === 'movie' ? 'Movie' : subtitle || 'Episode',
    durationMinutes ? `${durationMinutes}m` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Determine tag chip details
  let tagLabel = isTodaySelected ? 'Today’s selected title' : 'In your library';
  let tagVariant: 'green' | 'amber' | 'blue' | 'neutral' = isTodaySelected ? 'amber' : 'green';

  if (tag === 'watched') {
    tagLabel = 'WATCHED';
    tagVariant = 'neutral';
  } else if (tag === 'next') {
    tagLabel = 'NEXT';
    tagVariant = 'green';
  } else if (tag === 'waiting') {
    tagLabel = 'WAITING';
    tagVariant = 'amber';
  } else if (tag) {
    tagLabel = tag.toUpperCase();
  }

  return (
    <Pressable
      onPress={onPressRow}
      style={({ pressed }) => [
        styles.container,
        pressed && styles.pressed,
        isTodaySelected && styles.selectedContainer,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${kind}${isLocked ? ', locked' : ''}`}
    >
      <MediaPoster
        title={title}
        kind={kind}
        artworkUri={artworkUri}
        width={48}
        height={64}
      />
      <View style={styles.metaContainer}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.metaText} numberOfLines={1}>
          {metaText}
        </Text>
        <View style={styles.statusRow}>
          <StatusChip label={tagLabel} variant={tagVariant} />
        </View>
      </View>

      <View style={styles.actionContainer}>
        {isLocked ? (
          <View style={styles.lockBox} accessibilityLabel="Episode locked for today">
            <Text style={styles.lockIcon}>🔒</Text>
          </View>
        ) : onPressAction ? (
          <Button
            title={actionLabel}
            onPress={onPressAction}
            variant="secondary"
            size="small"
          />
        ) : null}

        {onPressRemove && (
          <Pressable
            onPress={onPressRemove}
            style={({ pressed }) => [
              styles.removeButton,
              pressed && styles.removeButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${title} from library`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.removeIcon}>✕</Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.sm + 2,
    marginBottom: spacing.sm,
  },
  selectedContainer: {
    borderColor: colors.amberBorder,
    backgroundColor: '#fffdf8',
  },
  pressed: {
    backgroundColor: colors.paperHover,
  },
  metaContainer: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.sm,
    justifyContent: 'center',
  },
  title: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  metaText: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
  statusRow: {
    marginTop: spacing.xs,
  },
  actionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  removeButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: '#fff0ee',
    borderWidth: 1,
    borderColor: '#f9c8c5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeButtonPressed: {
    backgroundColor: '#fcdcd9',
  },
  removeIcon: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.redDark,
  },
  lockBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: '#f1f5f2',
    borderWidth: 1.5,
    borderColor: '#c2d1c6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockIcon: {
    fontSize: 20,
  },
});


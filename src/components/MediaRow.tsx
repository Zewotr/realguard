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
  onPressAction?: () => void;
  onPressRow?: () => void;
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
  onPressAction,
  onPressRow,
  style,
}) => {
  const metaText = [
    kind === 'movie' ? 'Movie' : subtitle || 'Episode',
    durationMinutes ? `${durationMinutes}m` : null,
  ]
    .filter(Boolean)
    .join(' · ');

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
      accessibilityLabel={`${title}, ${kind}`}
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
          <StatusChip
            label={isTodaySelected ? 'Today’s selected title' : 'In your library'}
            variant={isTodaySelected ? 'amber' : 'green'}
          />
        </View>
      </View>
      {onPressAction ? (
        <Button
          title={actionLabel}
          onPress={onPressAction}
          variant="secondary"
          size="small"
        />
      ) : null}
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
});


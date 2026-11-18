import React from 'react';
import {
  Image,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export interface MediaPosterProps {
  title: string;
  kind?: 'movie' | 'episode';
  subtitle?: string;
  artworkUri?: string;
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const MediaPoster: React.FC<MediaPosterProps> = ({
  title,
  kind = 'movie',
  subtitle,
  artworkUri,
  width = 64,
  height = 86,
  style,
}) => {
  return (
    <View style={[styles.container, { width, height }, style]}>
      {artworkUri ? (
        <Image
          source={{ uri: artworkUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <View style={styles.fallbackContent}>
          <Text style={styles.badgeText}>{kind === 'movie' ? 'MOVIE' : 'EPISODE'}</Text>
          <Text style={styles.titleText} numberOfLines={2} ellipsizeMode="tail">
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitleText} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.md,
    backgroundColor: '#23382f',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(23, 40, 33, 0.1)',
  },
  fallbackContent: {
    flex: 1,
    padding: spacing.xs + 2,
    justifyContent: 'space-between',
    backgroundColor: '#1b2d25',
  },
  badgeText: {
    fontSize: typography.sizes.micro - 1,
    fontWeight: typography.weights.bold,
    color: colors.mint,
    letterSpacing: 0.8,
  },
  titleText: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.paper,
    lineHeight: 12,
  },
  subtitleText: {
    fontSize: typography.sizes.micro - 1,
    color: colors.darkCardMuted,
  },
});

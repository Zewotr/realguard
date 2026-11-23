import React from 'react';
import {
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export interface HeaderProps {
  title: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  rightActionLabel?: string;
  onRightActionPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  onBack,
  rightAction,
  rightActionLabel,
  onRightActionPress,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.leftContainer}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>
        ) : (
          <View style={styles.brandMark}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.brandLogoImage}
              resizeMode="cover"
            />
          </View>
        )}
        <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
          {title}
        </Text>
      </View>

      {rightAction ? (
        <View>{rightAction}</View>
      ) : onRightActionPress && rightActionLabel ? (
        <Pressable
          onPress={onRightActionPress}
          accessibilityRole="button"
          accessibilityLabel={rightActionLabel}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>{rightActionLabel}</Text>
        </Pressable>
      ) : (
        <View style={styles.placeholderRight} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.md,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  backIcon: {
    fontSize: 22,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginTop: -2,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: radius.sm + 2,
    overflow: 'hidden',
    backgroundColor: '#0d1a15',
    marginRight: spacing.md,
  },
  brandLogoImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: typography.sizes.h3 + 1,
    fontWeight: typography.weights.extraBold,
    color: colors.ink,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  actionButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  actionText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.green,
  },
  placeholderRight: {
    width: 32,
  },
  pressed: {
    opacity: 0.7,
  },
});


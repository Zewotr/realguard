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

export interface StatBoxProps {
  icon?: string;
  iconColor?: string;
  label: string;
  value: string | number;
  subValue?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const StatBox: React.FC<StatBoxProps> = ({
  icon,
  iconColor = colors.green,
  label,
  value,
  subValue,
  onPress,
  style,
}) => {
  const content = (
    <View style={[styles.container, style]}>
      <View style={styles.topRow}>
        {icon ? <Text style={[styles.icon, { color: iconColor }]}>{icon}</Text> : null}
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.value}>{value}</Text>
      {subValue ? <Text style={styles.subValue}>{subValue}</Text> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={styles.pressableWrapper}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
      >
        {content}
      </Pressable>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  pressableWrapper: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  icon: {
    fontSize: 14,
    marginRight: spacing.xs,
  },
  label: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  value: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  subValue: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
});


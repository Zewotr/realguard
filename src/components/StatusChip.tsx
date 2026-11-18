import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export type StatusChipVariant = 'green' | 'amber' | 'red' | 'blue' | 'neutral';

export interface StatusChipProps {
  label: string;
  variant?: StatusChipVariant;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export const StatusChip: React.FC<StatusChipProps> = ({
  label,
  variant = 'green',
  style,
  textStyle,
  accessibilityLabel,
}) => {
  return (
    <View
      style={[styles.base, styles[variant], style]}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel || label}
    >
      <Text style={[styles.text, styles[`text_${variant}`], textStyle]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  green: {
    backgroundColor: colors.greenSoft,
  },
  amber: {
    backgroundColor: colors.amberBg,
    borderColor: colors.amberBorder,
    borderWidth: 1,
  },
  red: {
    backgroundColor: colors.redBg,
    borderColor: colors.redBorder,
    borderWidth: 1,
  },
  blue: {
    backgroundColor: colors.blueBg,
  },
  neutral: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
  },

  text: {
    fontSize: typography.sizes.micro,
    lineHeight: typography.lineHeights.micro + 2,
    fontWeight: typography.weights.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  text_green: {
    color: colors.green,
  },
  text_amber: {
    color: colors.amberDark,
  },
  text_red: {
    color: colors.red,
  },
  text_blue: {
    color: colors.blueDark,
  },
  text_neutral: {
    color: colors.muted,
  },
});


import React from 'react';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { colors, radius, shadows, spacing } from '../theme';

export type CardVariant = 'paper' | 'soft' | 'dark' | 'outline';

export interface CardProps extends ViewProps {
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  variant = 'paper',
  style,
  children,
  ...rest
}) => {
  return (
    <View style={[styles.base, styles[variant], style]} {...rest}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  paper: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadows.card,
  },
  soft: {
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: '#d7ece0',
  },
  dark: {
    backgroundColor: colors.darkCardBg,
    borderWidth: 1,
    borderColor: colors.darkCardBorder,
    ...shadows.elevated,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.line,
  },
});


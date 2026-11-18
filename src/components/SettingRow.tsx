import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors, spacing, typography } from '../theme';

export interface SettingRowProps {
  title: string;
  subtitle?: string;
  valueText?: string;
  isSwitch?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (val: boolean) => void;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  isLast?: boolean;
}

export const SettingRow: React.FC<SettingRowProps> = ({
  title,
  subtitle,
  valueText,
  isSwitch = false,
  switchValue = false,
  onSwitchChange,
  onPress,
  style,
  isLast = false,
}) => {
  const content = (
    <View style={[styles.container, !isLast && styles.borderBottom, style]}>
      <View style={styles.copyContainer}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      {isSwitch ? (
        <Switch
          value={switchValue}
          onValueChange={onSwitchChange}
          trackColor={{ false: '#dce4dd', true: colors.green }}
          thumbColor={colors.paper}
          accessibilityRole="switch"
          accessibilityLabel={title}
          accessibilityState={{ checked: switchValue }}
        />
      ) : (
        <View style={styles.rightContainer}>
          {valueText ? <Text style={styles.valueText}>{valueText}</Text> : null}
          {onPress ? <Text style={styles.chevron}>›</Text> : null}
        </View>
      )}
    </View>
  );

  if (onPress && !isSwitch) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {content}
      </Pressable>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  copyContainer: {
    flex: 1,
    marginRight: spacing.md,
  },
  title: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  subtitle: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 3,
    lineHeight: typography.lineHeights.small,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  valueText: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    marginRight: spacing.xs,
  },
  chevron: {
    fontSize: 20,
    color: colors.mutedLight,
    fontWeight: typography.weights.bold,
  },
  pressed: {
    opacity: 0.7,
  },
});


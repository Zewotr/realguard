import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, StatusChip } from '../../src/components';
import {
  formatMinuteOfDay12h,
} from '../../src/features/settings/settingsService';
import { colors, radius, spacing, typography } from '../../src/theme';

const RESET_OPTIONS = [
  { minute: 0, label: '00:00 (Midnight)' },
  { minute: 240, label: '04:00 AM' },
  { minute: 360, label: '06:00 AM' },
  { minute: 480, label: '08:00 AM' },
];

export default function RulesSetupScreen() {
  const router = useRouter();
  const [selectedResetMinute, setSelectedResetMinute] = useState(0);

  const handleContinue = () => {
    router.push({
      pathname: '/(onboarding)/timezone',
      params: { resetMinute: selectedResetMinute.toString() },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>STEP 1 OF 2</Text>

        <Text style={styles.heroTitle}>
          A little structure.{'\n'}A lot more freedom.
        </Text>

        <Text style={styles.tagline}>
          These limits are designed to make viewing intentional, not stressful.
        </Text>

        {/* Daily Limit Dark Card */}
        <Card variant="dark" style={styles.darkCard}>
          <Text style={styles.cardEyebrow}>DAILY LIMIT</Text>
          <View style={styles.limitValueRow}>
            <Text style={styles.limitBigNumber}>80</Text>
            <Text style={styles.limitUnit}>minutes max</Text>
          </View>

          <View style={styles.darkDivider} />

          <View style={styles.ruleDetailRow}>
            <View style={styles.ruleNumberCircle}>
              <Text style={styles.ruleNumber}>1</Text>
            </View>
            <View style={styles.ruleTextContainer}>
              <Text style={styles.ruleTitle}>One movie OR one episode</Text>
              <Text style={styles.ruleSub}>
                You can pause and resume the same title within the daily window.
              </Text>
            </View>
          </View>
        </Card>

        {/* Reset Time Card */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionTitle}>Daily reset time</Text>
          <Text style={styles.sectionSub}>
            A fixed time when a fresh allowance begins.
          </Text>

          <View style={styles.optionsGrid}>
            {RESET_OPTIONS.map((opt) => {
              const isSelected = selectedResetMinute === opt.minute;
              return (
                <Pressable
                  key={opt.minute}
                  onPress={() => setSelectedResetMinute(opt.minute)}
                  style={[
                    styles.optionChip,
                    isSelected && styles.optionChipSelected,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={opt.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.optionChipText,
                      isSelected && styles.optionChipTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.divider} />

          <View style={styles.flexPassRow}>
            <View style={styles.iconBox}>
              <Text style={styles.icon}>✦</Text>
            </View>
            <View style={styles.flexPassText}>
              <Text style={styles.flexPassTitle}>One Flex Pass each month</Text>
              <Text style={styles.flexPassSub}>
                Unlock both limits for 24 hours.
              </Text>
            </View>
            <StatusChip label="Optional" variant="amber" />
          </View>
        </Card>

        {/* Philosophy Card */}
        <Card variant="soft" style={styles.softCard}>
          <Text style={styles.softTitle}>A fair rule, not a punishment</Text>
          <Text style={styles.softSub}>
            Blocked attempts are recorded to help you understand your habits.
            They do not reduce your rank or earn extra points.
          </Text>
        </Card>

        {/* CTA */}
        <View style={styles.ctaContainer}>
          <Button
            title={`Continue with ${formatMinuteOfDay12h(selectedResetMinute)}  →`}
            onPress={handleContinue}
            size="large"
            fullWidth
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  eyebrow: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: typography.weights.black,
    color: colors.ink,
    lineHeight: 34,
    letterSpacing: -0.8,
    marginTop: spacing.sm,
  },
  tagline: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    lineHeight: typography.lineHeights.body,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  darkCard: {
    marginBottom: spacing.lg,
  },
  cardEyebrow: {
    fontSize: typography.sizes.micro,
    color: colors.darkCardSubtle,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.2,
  },
  limitValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: spacing.xs,
  },
  limitBigNumber: {
    fontSize: 48,
    fontWeight: typography.weights.black,
    color: colors.darkCardText,
    letterSpacing: -1,
  },
  limitUnit: {
    fontSize: typography.sizes.body,
    color: colors.darkCardMuted,
    marginLeft: spacing.sm,
  },
  darkDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginVertical: spacing.md,
  },
  ruleDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruleNumberCircle: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  ruleNumber: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.mint,
  },
  ruleTextContainer: {
    flex: 1,
  },
  ruleTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.darkCardText,
  },
  ruleSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.darkCardMuted,
    marginTop: 2,
  },
  card: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  sectionSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  optionChip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.lineDark,
  },
  optionChipSelected: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  optionChipText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.medium,
    color: colors.ink,
  },
  optionChipTextSelected: {
    color: colors.greenDark,
    fontWeight: typography.weights.bold,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing.md,
  },
  flexPassRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.amberBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  icon: {
    fontSize: 16,
    color: colors.amberDark,
  },
  flexPassText: {
    flex: 1,
    marginRight: spacing.sm,
  },
  flexPassTitle: {
    fontSize: typography.sizes.body - 1,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  flexPassSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 1,
  },
  softCard: {
    marginBottom: spacing.xxl,
  },
  softTitle: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
  },
  softSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 4,
    lineHeight: 16,
  },
  ctaContainer: {
    marginTop: spacing.xs,
  },
});


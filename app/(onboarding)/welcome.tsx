import { useRouter } from 'expo-router';
import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card } from '../../src/components';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>YOUR TIME. YOUR CHOICE.</Text>

        <View style={styles.markContainer}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </View>

        <Text style={styles.heroTitle}>
          Watch intentionally.{'\n'}
          <Text style={styles.heroAccent}>Live beyond the screen.</Text>
        </Text>

        <Text style={styles.tagline}>
          A private media library that helps you enjoy movies and series without
          losing control of your day.
        </Text>

        {/* Highlight Stats */}
        <View style={styles.statsRow}>
          <View style={styles.softStat}>
            <Text style={styles.statValue}>
              80<Text style={styles.statUnit}> min</Text>
            </Text>
            <Text style={styles.statLabel}>Daily viewing allowance</Text>
          </View>
          <View style={styles.softStat}>
            <Text style={styles.statValue}>01</Text>
            <Text style={styles.statLabel}>Movie or episode per day</Text>
          </View>
        </View>

        {/* Guiding Principles Card */}
        <Card variant="paper" style={styles.card}>
          <View style={styles.principleRow}>
            <View style={styles.iconBox}>
              <Text style={styles.icon}>◉</Text>
            </View>
            <View style={styles.principleText}>
              <Text style={styles.principleTitle}>Private by design</Text>
              <Text style={styles.principleSub}>
                Your videos stay entirely on your device.
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.principleRow}>
            <View style={styles.iconBox}>
              <Text style={styles.icon}>↗</Text>
            </View>
            <View style={styles.principleText}>
              <Text style={styles.principleTitle}>Honest boundaries</Text>
              <Text style={styles.principleSub}>
                ReelGuard controls playback inside this app, not other apps.
              </Text>
            </View>
          </View>
        </Card>

        {/* CTA */}
        <View style={styles.ctaContainer}>
          <Button
            title="See what you can do with app  →"
            onPress={() => router.push('/(onboarding)/guide' as any)}
            size="large"
            fullWidth
          />
          <Pressable
            onPress={() => router.push('/(onboarding)/rules')}
            style={styles.secondarySetupButton}
            accessibilityRole="button"
            accessibilityLabel="Skip to viewing rules setup"
          >
            <Text style={styles.secondarySetupText}>
              Skip tour & set viewing rules  →
            </Text>
          </Pressable>
          <Text style={styles.subtext}>No account · No ads · Works offline</Text>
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
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  eyebrow: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  markContainer: {
    marginVertical: spacing.lg,
    alignItems: 'center',
  },
  logoImage: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: typography.weights.black,
    color: colors.ink,
    lineHeight: 38,
    letterSpacing: -1,
  },
  heroAccent: {
    color: colors.green,
  },
  tagline: {
    fontSize: typography.sizes.body + 1,
    color: colors.muted,
    lineHeight: typography.lineHeights.h2,
    marginTop: spacing.md,
    marginBottom: spacing.xxl,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  softStat: {
    flex: 1,
    backgroundColor: colors.greenSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#d7ece0',
  },
  statValue: {
    fontSize: 26,
    fontWeight: typography.weights.black,
    color: colors.greenDark,
  },
  statUnit: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
  },
  statLabel: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: spacing.xs,
  },
  card: {
    marginBottom: spacing.xxl,
  },
  principleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  icon: {
    fontSize: 16,
    color: colors.green,
  },
  principleText: {
    flex: 1,
  },
  principleTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  principleSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing.md,
  },
  ctaContainer: {
    marginTop: spacing.md,
  },
  secondarySetupButton: {
    marginTop: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineDark,
    backgroundColor: colors.paperSoft,
    minHeight: 48,
  },
  secondarySetupText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  subtext: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});


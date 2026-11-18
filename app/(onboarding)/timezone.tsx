import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { OnboardingService } from '../../src/features/onboarding/onboardingService';
import { formatMinuteOfDay12h } from '../../src/features/settings/settingsService';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function TimezoneConfirmationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resetMinute?: string }>();
  const resetMinute = params.resetMinute ? parseInt(params.resetMinute, 10) : 0;

  const [timeZoneId, setTimeZoneId] = useState('UTC');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function detectZone() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const onboarding = new OnboardingService(repo);
        const zone = await onboarding.detectDeviceTimeZone();
        if (isMounted) {
          setTimeZoneId(zone);
        }
      } catch (e) {
        console.error('Timezone detection error:', e);
      }
    }
    detectZone();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleFinish = async () => {
    setLoading(true);
    try {
      const db = await getDatabase();
      const repo = new SettingsRepository(db);
      const onboarding = new OnboardingService(repo);

      await onboarding.completeOnboarding({
        resetMinuteOfDay: resetMinute,
        timeZoneId,
      });

      router.replace('/(tabs)');
    } catch (e) {
      console.error('Failed to complete onboarding:', e);
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>STEP 2 OF 2</Text>

        <Text style={styles.heroTitle}>Keep your reset predictable.</Text>

        <Text style={styles.tagline}>
          ReelGuard uses one saved time zone for calculating your daily viewing
          windows.
        </Text>

        {/* Timezone Card */}
        <Card variant="paper" style={styles.card}>
          <View style={styles.clockIconBox}>
            <Text style={styles.clockIcon}>◷</Text>
          </View>

          <Text style={styles.cardEyebrow}>DETECTED DEVICE TIME ZONE</Text>
          <Text style={styles.zoneName}>{timeZoneId}</Text>
          <Text style={styles.zoneExplanation}>
            Your rule zone stays the same when you travel. You can deliberately
            change it in Viewing Rules.
          </Text>

          <View style={styles.divider} />

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Daily reset</Text>
            <Text style={styles.metaValue}>
              {formatMinuteOfDay12h(resetMinute)}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Daily allowance</Text>
            <Text style={styles.metaValue}>80 minutes · 1 title</Text>
          </View>
        </Card>

        {/* Explanation Soft Card */}
        <Card variant="soft" style={styles.softCard}>
          <Text style={styles.softTitle}>Why save a time zone?</Text>
          <Text style={styles.softSub}>
            It prevents travel or device time settings from unexpectedly granting an
            extra allowance or shifting your intentional boundary.
          </Text>
        </Card>

        {/* CTA */}
        <View style={styles.ctaContainer}>
          <Button
            title="Confirm and open ReelGuard  →"
            onPress={handleFinish}
            loading={loading}
            size="large"
            fullWidth
          />
          <Text style={styles.subtext}>
            You can adjust your reset settings later in Viewing Rules.
          </Text>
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
  card: {
    marginBottom: spacing.lg,
  },
  clockIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  clockIcon: {
    fontSize: 22,
    color: colors.green,
  },
  cardEyebrow: {
    fontSize: typography.sizes.micro,
    color: colors.muted,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.1,
  },
  zoneName: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginVertical: spacing.xs,
  },
  zoneExplanation: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  metaLabel: {
    fontSize: typography.sizes.small,
    color: colors.muted,
  },
  metaValue: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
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
  subtext: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});


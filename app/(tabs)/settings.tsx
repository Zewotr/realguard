import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header, SettingRow } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { formatMinuteOfDay12h } from '../../src/features/settings/settingsService';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { AppSettings } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadSettings() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const current = await repo.getSettings();
        if (isMounted) setSettings(current);
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    loadSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const resetFormatted = settings
    ? formatMinuteOfDay12h(settings.reset_minute_of_day)
    : '12:00 AM';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header title="Settings" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Rules & Preferences Card */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionHeader}>PREFERENCES & LIMITS</Text>

          <SettingRow
            title="Viewing Rules"
            subtitle="Fixed 80m limit, 1 title allowance, reset time"
            valueText={resetFormatted}
            onPress={() => router.push('/settings/rules')}
          />

          <SettingRow
            title="Storage & Private Media"
            subtitle="Private app storage usage and file management"
            onPress={() => router.push('/settings/storage')}
          />

          <SettingRow
            title="Notifications"
            subtitle="Optional next-window and pass reminders"
            valueText={settings?.notifications_enabled ? 'On' : 'Off'}
            onPress={() => router.push('/settings/notifications')}
          />

          <SettingRow
            title="Privacy & App Lock"
            subtitle="PIN lock, local storage guarantee, reset data"
            valueText={settings?.app_lock_enabled ? 'Locked' : 'Off'}
            onPress={() => router.push('/settings/privacy')}
            isLast
          />
        </Card>

        {/* Developer & Support Card */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionHeader}>DEVELOPER & COMMUNITY</Text>

          <SettingRow
            title="Developer"
            subtitle="Zewotr Lamesginew (@Zewotr) · Portfolio & GitHub"
            valueText="Profile ↗"
            onPress={() => router.push('/settings/developer' as any)}
          />

          <SettingRow
            title="Buy Me a Coffee"
            subtitle="Telebirr, CBE, Abyssinia, Bybit, BuyMeCoffee & Crypto"
            valueText="☕ Donate"
            onPress={() => router.push('/settings/donate' as any)}
            isLast
          />
        </Card>

        {/* Support & About Card */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionHeader}>SUPPORT & TRANSPARENCY</Text>

          <SettingRow
            title="What You Can Do (App Guide)"
            subtitle="Features, pointer library, locks & 80m daily limit"
            onPress={() => router.push('/(onboarding)/guide' as any)}
          />

          <SettingRow
            title="Help & About"
            subtitle="Supported codecs, FAQ, legal boundaries, v1.0.0"
            onPress={() => router.push('/settings/about' as any)}
            isLast
          />
        </Card>

        {/* Offline & Privacy Assurance */}
        <Card variant="soft" style={styles.softCard}>
          <View style={styles.privacyRow}>
            <View style={styles.privacyIconBox}>
              <Text style={styles.privacyIcon}>🔒</Text>
            </View>
            <View style={styles.privacyText}>
              <Text style={styles.privacyTitle}>100% Offline & Private</Text>
              <Text style={styles.privacySub}>
                ReelGuard requires no account, makes no external network requests,
                and collects no telemetry.
              </Text>
            </View>
          </View>
        </Card>

        <Text style={styles.footerNote}>ReelGuard v1.0.0 (Build 1)</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 110,
  },
  card: {
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sectionHeader: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
    marginBottom: spacing.xs,
  },
  softCard: {
    marginBottom: spacing.lg,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  privacyIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  privacyIcon: {
    fontSize: 18,
  },
  privacyText: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
  },
  privacySub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  footerNote: {
    fontSize: typography.sizes.micro + 1,
    color: colors.mutedLight,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});


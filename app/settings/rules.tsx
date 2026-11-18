import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Header } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import {
  formatMinuteOfDay12h,
  SettingsService,
} from '../../src/features/settings/settingsService';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { AppSettings } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

const RESET_OPTIONS = [
  { minute: 0, label: '00:00 (Midnight)' },
  { minute: 240, label: '04:00 AM' },
  { minute: 360, label: '06:00 AM' },
  { minute: 480, label: '08:00 AM' },
];

export default function ViewingRulesScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [selectedMinute, setSelectedMinute] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const current = await repo.getSettings();
        if (isMounted && current) {
          setSettings(current);
          setSelectedMinute(
            current.pending_reset_minute_of_day ?? current.reset_minute_of_day
          );
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSavePending = async (minute: number) => {
    setSaving(true);
    setSelectedMinute(minute);
    try {
      const db = await getDatabase();
      const repo = new SettingsRepository(db);
      const service = new SettingsService(repo);
      await service.requestResetTimeChange(minute);
      const updated = await repo.getSettings();
      setSettings(updated);
    } catch (err) {
      console.error('Failed to save reset time change:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Viewing Rules" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Policy Summary Card */}
        <Card variant="dark" style={styles.card}>
          <Text style={styles.eyebrow}>NON-NEGOTIABLE CORE POLICY</Text>
          <Text style={styles.heroTitle}>80m · 1 Title / Day</Text>
          <Text style={styles.heroSub}>
            These boundaries are locked to ensure ReelGuard remains an intentional,
            honest viewing sanctuary.
          </Text>

          <View style={styles.divider} />

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Current Reset Time</Text>
            <Text style={styles.metaValue}>
              {settings ? formatMinuteOfDay12h(settings.reset_minute_of_day) : '12:00 AM'}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Rule Time Zone</Text>
            <Text style={styles.metaValue}>
              {settings?.time_zone_id || 'UTC'}
            </Text>
          </View>
        </Card>

        {/* Pending Change Notice */}
        {settings?.pending_reset_minute_of_day !== null &&
          settings?.pending_reset_minute_of_day !== undefined && (
            <Card variant="soft" style={styles.pendingCard}>
              <Text style={styles.pendingTitle}>Pending Reset Change</Text>
              <Text style={styles.pendingText}>
                Your new reset time of{' '}
                <Text style={styles.boldText}>
                  {formatMinuteOfDay12h(settings.pending_reset_minute_of_day)}
                </Text>{' '}
                will take effect at the conclusion of the current daily window.
              </Text>
            </Card>
          )}

        {/* Change Reset Time */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionTitle}>Change Daily Reset Time</Text>
          <Text style={styles.sectionSub}>
            Changes take effect safely when your next daily window begins to
            prevent mid-day allowance manipulation.
          </Text>

          <View style={styles.optionsList}>
            {RESET_OPTIONS.map((opt) => {
              const isSelected = selectedMinute === opt.minute;
              return (
                <Pressable
                  key={opt.minute}
                  onPress={() => handleSavePending(opt.minute)}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  accessibilityRole="button"
                  accessibilityLabel={opt.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      isSelected && styles.optionTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {isSelected && <Text style={styles.checkIcon}>✓</Text>}
                </Pressable>
              );
            })}
          </View>
        </Card>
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
    paddingBottom: spacing.xxxl,
  },
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  eyebrow: {
    fontSize: typography.sizes.micro,
    color: colors.darkCardSubtle,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: typography.weights.black,
    color: colors.darkCardText,
    letterSpacing: -0.5,
    marginTop: spacing.xs,
  },
  heroSub: {
    fontSize: typography.sizes.small,
    color: colors.darkCardMuted,
    marginTop: 4,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginVertical: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  metaLabel: {
    fontSize: typography.sizes.small,
    color: colors.darkCardSubtle,
  },
  metaValue: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.darkCardText,
  },
  pendingCard: {
    marginBottom: spacing.lg,
    padding: spacing.md,
  },
  pendingTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: 2,
  },
  pendingText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  boldText: {
    fontWeight: typography.weights.bold,
    color: colors.ink,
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
  optionsList: {
    gap: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
  },
  optionRowSelected: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  optionText: {
    fontSize: typography.sizes.body,
    color: colors.ink,
  },
  optionTextSelected: {
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
  },
  checkIcon: {
    fontSize: 16,
    color: colors.green,
    fontWeight: typography.weights.bold,
  },
});


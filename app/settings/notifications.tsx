import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header, SettingRow } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { SettingsService } from '../../src/features/settings/settingsService';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { colors, spacing, typography } from '../../src/theme';

export default function NotificationsScreen() {
  const router = useRouter();
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const settings = await repo.getSettings();
        if (isMounted && settings) {
          setNotificationsEnabled(Boolean(settings.notifications_enabled));
        }
      } catch (err) {
        console.error('Failed to load notification settings:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggle = async (val: boolean) => {
    setNotificationsEnabled(val);
    try {
      const db = await getDatabase();
      const repo = new SettingsRepository(db);
      const service = new SettingsService(repo);
      await service.setNotificationsEnabled(val);
    } catch (err) {
      console.error('Failed to save notification toggle:', err);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Notifications" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionTitle}>Optional Habit Reminders</Text>
          <Text style={styles.sectionSub}>
            Notifications are off by default. ReelGuard never sends push promotions,
            streak warnings, or nagging prompts.
          </Text>

          <SettingRow
            title="Enable Local Reminders"
            subtitle="Notify when a fresh daily window opens or a monthly Flex Pass becomes available"
            isSwitch
            switchValue={notificationsEnabled}
            onSwitchChange={handleToggle}
            isLast
          />
        </Card>

        <Card variant="soft" style={styles.softCard}>
          <Text style={styles.softTitle}>Calm By Design</Text>
          <Text style={styles.softSub}>
            Local reminders respect Android Do Not Disturb and do not display
            video titles on the lock screen if privacy mode is enabled.
          </Text>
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
  sectionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  sectionSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  softCard: {
    padding: spacing.lg,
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
});


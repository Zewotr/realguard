import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, ConfirmModal, Header, SettingRow } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { SettingsService } from '../../src/features/settings/settingsService';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { colors, spacing, typography } from '../../src/theme';

export default function PrivacyScreen() {
  const router = useRouter();
  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const settings = await repo.getSettings();
        if (isMounted && settings) {
          setAppLockEnabled(Boolean(settings.app_lock_enabled));
        }
      } catch (err) {
        console.error('Failed to load privacy settings:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleLock = async (val: boolean) => {
    setAppLockEnabled(val);
    try {
      const db = await getDatabase();
      const repo = new SettingsRepository(db);
      const service = new SettingsService(repo);
      await service.setAppLockEnabled(val);
    } catch (err) {
      console.error('Failed to toggle app lock:', err);
    }
  };

  const handleDeleteAllData = async () => {
    setShowDeleteModal(false);
    try {
      const db = await getDatabase();
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      await db.execAsync(`
        DELETE FROM playback_segments;
        DELETE FROM playback_sessions;
        DELETE FROM blocked_attempts;
        DELETE FROM points_ledger;
        DELETE FROM user_achievements;
        DELETE FROM achievement_definitions;
        DELETE FROM daily_windows;
        DELETE FROM media_items;
        DELETE FROM media_seasons;
        DELETE FROM media_series;
        DELETE FROM media_folders;
        DELETE FROM flex_passes;
        DELETE FROM clock_audit_events;
        DELETE FROM import_jobs;
        DELETE FROM app_settings;
      `);
      await db.execAsync('PRAGMA foreign_keys = ON;');
      router.replace('/(onboarding)/welcome');
    } catch (err) {
      console.error('Failed to clear app data:', err);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Privacy & Security" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionTitle}>Local Security</Text>
          <Text style={styles.sectionSub}>
            Add a layer of privacy for when others handle your phone.
          </Text>

          <SettingRow
            title="Convenience App Lock"
            subtitle="Require device unlock (biometric / PIN) when reopening ReelGuard"
            isSwitch
            switchValue={appLockEnabled}
            onSwitchChange={handleToggleLock}
            isLast
          />
        </Card>

        <Card variant="soft" style={styles.card}>
          <Text style={styles.privacyTitle}>Zero Telemetry Guarantee</Text>
          <Text style={styles.privacySub}>
            • No analytics SDKs or behavioral tracking.{'\n'}
            • No accounts, cloud logins, or backend servers.{'\n'}
            • Video playback is rendered and enforced entirely on your phone.
          </Text>
        </Card>

        {/* Destructive Action */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionTitle}>Reset & Delete Data</Text>
          <Text style={styles.sectionSub}>
            Wipe all local viewing history, private media, XP records, and settings.
          </Text>
          <Button
            title="Erase All App Data"
            variant="danger"
            size="medium"
            onPress={() => setShowDeleteModal(true)}
          />
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={showDeleteModal}
        title="Erase All Data?"
        message="This action is irreversible. All viewing records, private media copies, rank points, and app settings will be permanently erased. (Original source files outside ReelGuard will remain untouched)."
        confirmText="Yes, Erase Everything"
        cancelText="Cancel"
        isDestructive
        onConfirm={handleDeleteAllData}
        onCancel={() => setShowDeleteModal(false)}
      />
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
  privacyTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: spacing.xs,
  },
  privacySub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 20,
  },
});


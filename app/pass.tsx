import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, ConfirmModal, Header, StatusChip } from '../src/components';
import { getDatabase } from '../src/db/database';
import { FlexPassRepository } from '../src/repositories/flexPassRepository';
import { SettingsRepository } from '../src/repositories/settingsRepository';
import { FlexPass } from '../src/repositories/types';
import { colors, radius, spacing, typography } from '../src/theme';

export default function FlexPassScreen() {
  const router = useRouter();
  const [activePass, setActivePass] = useState<FlexPass | null>(null);
  const [currentMonthPass, setCurrentMonthPass] = useState<FlexPass | null>(null);
  const [timeZoneId, setTimeZoneId] = useState('UTC');
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  useEffect(() => {
    let isMounted = true;
    async function loadPass() {
      try {
        const db = await getDatabase();
        const settingsRepo = new SettingsRepository(db);
        const passRepo = new FlexPassRepository(db);

        const settings = await settingsRepo.getSettings();
        if (settings && isMounted) {
          setTimeZoneId(settings.time_zone_id);
        }

        const nowMs = Date.now();
        const active = await passRepo.getActivePass(nowMs);
        const monthPass = await passRepo.getPassByMonthKey(currentMonthKey);

        if (isMounted) {
          setActivePass(active);
          setCurrentMonthPass(monthPass);
        }
      } catch (err) {
        console.error('Failed to load Flex Pass:', err);
      }
    }
    loadPass();
    return () => {
      isMounted = false;
    };
  }, [currentMonthKey]);

  const handleActivate = async () => {
    setShowConfirm(false);
    setLoading(true);
    try {
      const db = await getDatabase();
      const passRepo = new FlexPassRepository(db);
      const nowMs = Date.now();
      const expiresMs = nowMs + 24 * 60 * 60 * 1000;

      const created = await passRepo.createPass({
        id: `pass_${currentMonthKey}`,
        month_key: currentMonthKey,
        time_zone_id: timeZoneId,
        activated_at_utc_ms: nowMs,
        expires_at_utc_ms: expiresMs,
        status: 'active',
      });

      setActivePass(created);
      setCurrentMonthPass(created);
    } catch (err) {
      console.error('Failed to activate pass:', err);
    } finally {
      setLoading(false);
    }
  };

  const isAvailable = !currentMonthPass;
  const isActive = activePass && activePass.status === 'active';

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Flex Pass" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Pass Hero Card */}
        <Card variant={isActive ? 'dark' : 'paper'} style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <Text
              style={[
                styles.eyebrow,
                isActive ? styles.eyebrowDark : styles.eyebrowLight,
              ]}
            >
              MONTHLY EXCEPTION
            </Text>
            <StatusChip
              label={
                isActive
                  ? 'ACTIVE'
                  : isAvailable
                  ? 'AVAILABLE'
                  : 'USED THIS MONTH'
              }
              variant={isActive ? 'amber' : isAvailable ? 'green' : 'neutral'}
            />
          </View>

          <View style={styles.heroTitleRow}>
            <Text style={styles.starIcon}>✦</Text>
            <Text
              style={[
                styles.heroTitle,
                isActive ? styles.heroTitleDark : styles.heroTitleLight,
              ]}
            >
              24-Hour Pass
            </Text>
          </View>

          <Text
            style={[
              styles.heroBody,
              isActive ? styles.heroBodyDark : styles.heroBodyLight,
            ]}
          >
            {isActive
              ? `Your Flex Pass is currently active until ${new Date(
                  activePass.expires_at_utc_ms
                ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
              : isAvailable
              ? `You have 1 Flex Pass available for ${new Date().toLocaleString('default', { month: 'long' })}. It temporarily removes the 80m and 1-title limits for 24 hours.`
              : `You have already used your Flex Pass for ${new Date().toLocaleString('default', { month: 'long' })}. A fresh pass will be available on the 1st of next month.`}
          </Text>

          {isAvailable && (
            <View style={styles.ctaBox}>
              <Button
                title="Activate 24-Hour Flex Pass"
                onPress={() => setShowConfirm(true)}
                loading={loading}
                variant="primary"
                size="large"
                fullWidth
              />
            </View>
          )}
        </Card>

        {/* Rules Information */}
        <Card variant="soft" style={styles.rulesCard}>
          <Text style={styles.rulesTitle}>How Flex Pass works</Text>
          <Text style={styles.rulesSub}>
            • Exactly one activation per calendar month in your rule time zone ({timeZoneId}).{'\n'}
            • Runs for precisely 24 consecutive hours from moment of activation.{'\n'}
            • Does not alter standard daily viewing counters or streak records.{'\n'}
            • Activation is irreversible once started.
          </Text>
        </Card>
      </ScrollView>

      {/* Confirmation Modal */}
      <ConfirmModal
        visible={showConfirm}
        title="Activate Flex Pass?"
        message="This will immediately pause both the 80-minute and 1-title daily restrictions for the next 24 hours. You only get one Flex Pass per calendar month."
        confirmText="Activate Now"
        cancelText="Not Now"
        onConfirm={handleActivate}
        onCancel={() => setShowConfirm(false)}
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
  heroCard: {
    marginBottom: spacing.lg,
    padding: spacing.xl,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  eyebrow: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.2,
  },
  eyebrowLight: {
    color: colors.muted,
  },
  eyebrowDark: {
    color: colors.darkCardSubtle,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  starIcon: {
    fontSize: 24,
    color: colors.amberDark,
    marginRight: spacing.sm,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: typography.weights.black,
    letterSpacing: -0.5,
  },
  heroTitleLight: {
    color: colors.ink,
  },
  heroTitleDark: {
    color: colors.darkCardText,
  },
  heroBody: {
    fontSize: typography.sizes.body,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  heroBodyLight: {
    color: colors.muted,
  },
  heroBodyDark: {
    color: colors.darkCardMuted,
  },
  ctaBox: {
    marginTop: spacing.xl,
  },
  rulesCard: {
    padding: spacing.lg,
  },
  rulesTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: spacing.xs,
  },
  rulesSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 20,
  },
});


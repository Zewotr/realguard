import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, Header, StatusChip } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { BlockedAttemptsRepository } from '../../src/repositories/blockedAttemptsRepository';
import { BlockedAttempt } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function BlockedAttemptsScreen() {
  const router = useRouter();
  const [attempts, setAttempts] = useState<BlockedAttempt[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const repo = new BlockedAttemptsRepository(db);
        const list = await repo.getBlockedAttempts();
        if (isMounted) setAttempts(list);
      } catch (err) {
        console.error('Failed to load blocked attempts:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Blocked Attempts" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card variant="soft" style={styles.reflectionCard}>
          <Text style={styles.reflectionTitle}>A Tool for Self-Awareness</Text>
          <Text style={styles.reflectionText}>
            This log tracks moments when you tapped a second video or attempted
            playback after reaching the 80m daily boundary. Use it to notice
            viewing habits without guilt or judgment.
          </Text>
        </Card>

        {attempts.length === 0 ? (
          <EmptyState
            icon="🛡️"
            title="No blocked attempts"
            description="You have watched strictly within your boundaries, or have not tried to start restricted titles."
          />
        ) : (
          <Card variant="paper" style={styles.card}>
            <Text style={styles.sectionTitle}>Recorded Events</Text>
            {attempts.map((attempt) => (
              <View key={attempt.id} style={styles.attemptRow}>
                <View style={styles.attemptInfo}>
                  <Text style={styles.reasonText}>
                    {attempt.reason_code.replace(/_/g, ' ')}
                  </Text>
                  <Text style={styles.metaText}>
                    {new Date(attempt.attempted_at_utc_ms).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · Type: {attempt.attempt_type}
                  </Text>
                </View>
                <StatusChip label="BLOCKED" variant="amber" />
              </View>
            ))}
          </Card>
        )}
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
  reflectionCard: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  reflectionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: spacing.xs,
  },
  reflectionText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  card: {
    padding: spacing.lg,
  },
  sectionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  attemptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  attemptInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  reasonText: {
    fontSize: typography.sizes.body - 1,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    textTransform: 'capitalize',
  },
  metaText: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
});


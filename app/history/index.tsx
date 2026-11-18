import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, Header } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { PointsLedgerRepository } from '../../src/repositories/pointsLedgerRepository';
import { PointsLedgerEntry } from '../../src/repositories/types';
import { colors, spacing, typography } from '../../src/theme';

export default function HistoryScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState<PointsLedgerEntry[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const repo = new PointsLedgerRepository(db);
        const list = await repo.getPointsHistory();
        if (isMounted) setEntries(list);
      } catch (err) {
        console.error('Failed to load history:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Viewing History" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {entries.length === 0 ? (
          <EmptyState
            icon="📅"
            title="No past viewing sessions yet"
            description="Your daily completed viewing windows and XP milestones will appear here."
          />
        ) : (
          <Card variant="paper" style={styles.card}>
            <Text style={styles.sectionTitle}>Milestone & Session Log</Text>
            {entries.map((item) => (
              <View key={item.id} style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{item.event_type}</Text>
                  <Text style={styles.rowDate}>
                    {new Date(item.created_at_utc_ms).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <Text style={styles.xpBadge}>+{item.points_delta} XP</Text>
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
  card: {
    padding: spacing.lg,
  },
  sectionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: typography.sizes.body - 1,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  rowDate: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
  xpBadge: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.green,
  },
});


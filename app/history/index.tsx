import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, Header, StatusChip } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { DailyWindowRepository } from '../../src/repositories/dailyWindowRepository';
import { PointsLedgerRepository } from '../../src/repositories/pointsLedgerRepository';
import { DailyWindow, PointsLedgerEntry } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function HistoryScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState<PointsLedgerEntry[]>([]);
  const [windows, setWindows] = useState<DailyWindow[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const pointsRepo = new PointsLedgerRepository(db);
        const windowRepo = new DailyWindowRepository(db);

        const list = await pointsRepo.getPointsHistory();
        const wins = await windowRepo.getAllWindows(30);

        if (isMounted) {
          setEntries(list);
          setWindows(wins);
        }
      } catch (err) {
        console.error('Failed to load history:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const hasHistory = entries.length > 0 || windows.length > 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Viewing History" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!hasHistory ? (
          <EmptyState
            icon="📅"
            title="No past viewing sessions yet"
            description="Your daily completed viewing windows and XP milestones will appear here."
          />
        ) : (
          <>
            {/* Daily Windows Card */}
            {windows.length > 0 && (
              <Card variant="paper" style={styles.card}>
                <Text style={styles.sectionTitle}>Daily Windows</Text>
                {windows.map((win) => {
                  const usedMin = Math.round(win.used_playback_ms / 60000);
                  const isCompliant = win.status === 'closed' && win.used_playback_ms <= 4800000;
                  const chipLabel =
                    win.status === 'planned_exception'
                      ? 'FLEX PASS'
                      : win.status === 'active'
                      ? 'IN PROGRESS'
                      : isCompliant
                      ? 'COMPLIANT'
                      : 'OVER LIMIT';
                  const chipVariant =
                    win.status === 'planned_exception'
                      ? 'amber'
                      : win.status === 'active'
                      ? 'blue'
                      : isCompliant
                      ? 'green'
                      : 'red';

                  return (
                    <View key={win.id} style={styles.row}>
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>{win.local_date_key}</Text>
                        <Text style={styles.rowDate}>
                          {usedMin} min watched · Reset {win.reset_minute_of_day === 0 ? '12:00 AM' : `${Math.floor(win.reset_minute_of_day / 60)}:${String(win.reset_minute_of_day % 60).padStart(2, '0')}`}
                        </Text>
                      </View>
                      <StatusChip label={chipLabel} variant={chipVariant} />
                    </View>
                  );
                })}
              </Card>
            )}

            {/* Milestone & XP Log */}
            {entries.length > 0 && (
              <Card variant="paper" style={styles.card}>
                <Text style={styles.sectionTitle}>Discipline Milestones & XP</Text>
                {entries.map((item) => (
                  <View key={item.id} style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>
                        {item.event_type.replace(/_/g, ' ')}
                      </Text>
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
          </>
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


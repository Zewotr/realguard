import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, Header, StatBox } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { MediaItem } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function StorageScreen() {
  const router = useRouter();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [totalBytes, setTotalBytes] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const db = await getDatabase();
        const repo = new MediaRepository(db);
        const all = await repo.getMediaItems();
        if (isMounted) {
          setItems(all);
          const bytes = all.reduce((acc, m) => acc + (m.file_size_bytes || 0), 0);
          setTotalBytes(bytes);
        }
      } catch (err) {
        console.error('Failed to load storage items:', err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Storage" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsRow}>
          <StatBox
            icon="💾"
            iconColor={colors.green}
            label="Private Media"
            value={`${totalMb} MB`}
            subValue={`${items.length} titles stored`}
          />
        </View>

        {/* Warning / Explanation Card */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.warningTitle}>App-Private Storage Notice</Text>
          <Text style={styles.warningText}>
            Videos imported into ReelGuard are streamed safely into isolated,
            app-private storage. Your original downloads in your external folders
            are never automatically altered or deleted.{'\n\n'}
            <Text style={styles.boldText}>
              Note on Uninstalling:
            </Text>{' '}
            Android removes private app files if ReelGuard is uninstalled. Ensure you
            retain backups of videos you wish to preserve.
          </Text>
        </Card>

        {items.length === 0 ? (
          <EmptyState
            icon="📁"
            title="No private media files"
            description="Your private storage directory is currently empty."
            actionTitle="Import Media"
            onActionPress={() => router.push('/import')}
          />
        ) : (
          <Card variant="paper" style={styles.card}>
            <Text style={styles.listHeader}>Stored Media Files</Text>
            {items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemSub}>
                    {(item.file_size_bytes / (1024 * 1024)).toFixed(1)} MB · {item.mime_type}
                  </Text>
                </View>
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
  statsRow: {
    marginBottom: spacing.lg,
  },
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  warningTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  warningText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  boldText: {
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  listHeader: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    fontSize: typography.sizes.body - 1,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  itemSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
});


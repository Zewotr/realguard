import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, Header, MediaRow } from '../../../src/components';
import { getDatabase } from '../../../src/db/database';
import { MediaRepository } from '../../../src/repositories/mediaRepository';
import { MediaFolder, MediaItem } from '../../../src/repositories/types';
import { colors, spacing, typography } from '../../../src/theme';

export default function FolderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [folder, setFolder] = useState<MediaFolder | null>(null);
  const [items, setItems] = useState<MediaItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function loadFolder() {
      if (!id) return;
      try {
        const db = await getDatabase();
        const repo = new MediaRepository(db);

        const folders = await repo.getFolders();
        const found = folders.find((f) => f.id === id) || null;
        const folderItems = await repo.getMediaItems({ folderId: id });

        if (isMounted) {
          setFolder(found);
          setItems(folderItems);
        }
      } catch (err) {
        console.error('Failed to load folder:', err);
      }
    }
    loadFolder();
    return () => {
      isMounted = false;
    };
  }, [id]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title={folder?.name || 'Folder Collection'}
        onBack={() => router.back()}
      />
      <View style={styles.container}>
        <View style={styles.headerInfo}>
          <Text style={styles.kicker}>COLLECTION</Text>
          <Text style={styles.title}>{folder?.name || 'Collection'}</Text>
          <Text style={styles.subMeta}>
            {items.length} item{items.length === 1 ? '' : 's'}
          </Text>
        </View>

        {items.length === 0 ? (
          <EmptyState
            icon="📁"
            title="Empty Collection"
            description="No media files currently assigned to this folder."
          />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <MediaRow
                id={item.id}
                title={item.title}
                kind={item.kind}
                durationMinutes={
                  item.duration_ms
                    ? Math.round(item.duration_ms / 60000)
                    : undefined
                }
                actionLabel="Open"
                onPressRow={() => {
                  if (item.kind === 'movie') {
                    router.push({
                      pathname: '/library/movie/[id]',
                      params: { id: item.id },
                    });
                  }
                }}
                onPressAction={() => {
                  if (item.kind === 'movie') {
                    router.push({
                      pathname: '/library/movie/[id]',
                      params: { id: item.id },
                    });
                  }
                }}
              />
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  headerInfo: {
    marginBottom: spacing.lg,
  },
  kicker: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  title: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  subMeta: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
});

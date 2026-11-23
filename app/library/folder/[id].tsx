import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, Header, MediaRow } from '../../../src/components';
import { getDatabase } from '../../../src/db/database';
import { DailyWindowRepository } from '../../../src/repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../../src/repositories/flexPassRepository';
import { MediaRepository } from '../../../src/repositories/mediaRepository';
import { DailyWindow, MediaFolder, MediaItem } from '../../../src/repositories/types';
import { colors, spacing, typography } from '../../../src/theme';

export default function FolderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [folder, setFolder] = useState<MediaFolder | null>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [completedItemIds, setCompletedItemIds] = useState<Set<string>>(new Set());
  const [currentWindow, setCurrentWindow] = useState<DailyWindow | null>(null);
  const [isFlexActive, setIsFlexActive] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadFolder() {
      if (!id) return;
      try {
        const db = await getDatabase();
        const repo = new MediaRepository(db);
        const winRepo = new DailyWindowRepository(db);
        const passRepo = new FlexPassRepository(db);

        const folders = await repo.getFolders();
        const found = folders.find((f) => f.id === id) || null;
        const folderItems = await repo.getMediaItems({ folderId: id });
        const win = await winRepo.getLatestWindow();
        const activePass = await passRepo.getActivePass(Date.now());

        // Query completed playback sessions
        const completedSessions = await db.getAllAsync<{ media_item_id: string }>(
          'SELECT DISTINCT media_item_id FROM playback_sessions WHERE end_reason = "completed";'
        );
        const completedSet = new Set(completedSessions.map((s) => s.media_item_id));

        if (isMounted) {
          setFolder(found);
          // Sort items alphabetically or by episode number
          setItems(
            folderItems.sort((a, b) => {
              if (a.episode_number != null && b.episode_number != null) {
                return a.episode_number - b.episode_number;
              }
              return a.title.localeCompare(b.title);
            })
          );
          setCompletedItemIds(completedSet);
          setCurrentWindow(win);
          setIsFlexActive(activePass !== null);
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

  const isItemWatched = (item: MediaItem) => {
    if (item.deleted_at_utc_ms) return false;
    if (completedItemIds.has(item.id)) return true;
    if (item.duration_ms && item.duration_ms > 0 && item.playback_position_ms >= item.duration_ms * 0.9) {
      return true;
    }
    return false;
  };

  // Determine "that day's item" in this folder
  const consumedInFolder = items.find((i) => i.id === currentWindow?.consumed_media_id);
  let nextEpisodeId: string | null = null;
  if (consumedInFolder && !isItemWatched(consumedInFolder)) {
    nextEpisodeId = consumedInFolder.id;
  } else {
    const firstUnwatched = items.find((i) => !isItemWatched(i));
    nextEpisodeId = firstUnwatched ? firstUnwatched.id : null;
  }

  const isAnotherTitleConsumed =
    currentWindow?.consumed_media_id != null &&
    !items.some((i) => i.id === currentWindow?.consumed_media_id);
  const isCapExhausted = (currentWindow?.used_playback_ms || 0) >= 4800000;

  const handleRemoveFolder = () => {
    if (!folder) return;
    Alert.alert(
      'Remove Folder',
      `Remove folder "${folder.name}" and its ${items.length} ${
        items.length === 1 ? 'video' : 'videos'
      } from library?\n\n(Your original files on device storage will remain intact).`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = await getDatabase();
              const repo = new MediaRepository(db);
              await repo.removeFolder(folder.id);
              router.replace('/(tabs)/library');
            } catch (err) {
              console.error('Failed to remove folder:', err);
            }
          },
        },
      ]
    );
  };

  const handleRemoveItem = (item: MediaItem) => {
    Alert.alert(
      'Remove Video',
      `Remove "${item.title}" from library?\n\n(Your original file on device storage will remain intact).`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = await getDatabase();
              const repo = new MediaRepository(db);
              await repo.softDeleteMediaItem(item.id);
              setItems((prev) => prev.filter((i) => i.id !== item.id));
            } catch (err) {
              console.error('Failed to remove item:', err);
            }
          },
        },
      ]
    );
  };

  const handlePlayItem = (item: MediaItem) => {
    router.push({
      pathname: '/player/[mediaId]',
      params: { mediaId: item.id },
    });
  };

  const handlePressItem = (item: MediaItem, isLocked: boolean, tag: string) => {
    if (isLocked) {
      if (isCapExhausted) {
        Alert.alert(
          'Allowance Exhausted',
          'Today’s 80-minute playback allowance has been used up. It resets at midnight, or you can activate a Flex Pass.'
        );
      } else if (isAnotherTitleConsumed) {
        Alert.alert(
          'Daily Limit Reached',
          'Another title is already locked in for today. Under ReelGuard rules, you get 1 movie or 1 episode per day. Unlock with a Flex Pass or wait until tomorrow!'
        );
      } else if (tag === 'watched') {
        Alert.alert(
          'Already Watched',
          'You already completed this video. Today’s allowance is reserved for your next watch, or you can rewatch using a Flex Pass.'
        );
      } else {
        Alert.alert(
          'Video Locked',
          'This video is waiting for tomorrow’s daily window. Complete today’s video in sequence!'
        );
      }
      return;
    }
    handlePlayItem(item);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title={folder?.name || 'Folder Collection'}
        onBack={() => router.back()}
        rightActionLabel="Remove"
        onRightActionPress={handleRemoveFolder}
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
            renderItem={({ item }) => {
              const isTodayConsumed = currentWindow?.consumed_media_id === item.id;
              const isWatched = isItemWatched(item);
              const isNext = item.id === nextEpisodeId;

              let tag: 'next' | 'watched' | 'waiting' = 'waiting';
              if (isWatched) {
                tag = 'watched';
              } else if (isNext) {
                tag = 'next';
              } else {
                tag = 'waiting';
              }

              let isLocked = false;
              if (!isFlexActive) {
                if (isCapExhausted) {
                  // 80 min daily limit reached
                  isLocked = true;
                } else if (isNext || isTodayConsumed) {
                  // For that day's item or next in queue, automatically delete that lock symbol
                  isLocked = false;
                } else if (isWatched) {
                  isLocked = false;
                } else {
                  isLocked = true;
                }
              }

              const actionLabel =
                isTodayConsumed && item.playback_position_ms > 0 ? 'Resume' : 'Play';

              return (
                <MediaRow
                  id={item.id}
                  title={item.title}
                  kind={item.kind}
                  subtitle={item.episode_number ? `Episode ${item.episode_number}` : 'Video'}
                  durationMinutes={
                    item.duration_ms
                      ? Math.round(item.duration_ms / 60000)
                      : undefined
                  }
                  isTodaySelected={isTodayConsumed}
                  tag={tag}
                  isLocked={isLocked}
                  actionLabel={actionLabel}
                  onPressRow={() => handlePressItem(item, isLocked, tag)}
                  onPressAction={() => handlePressItem(item, isLocked, tag)}
                  onPressRemove={() => handleRemoveItem(item)}
                />
              );
            }}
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

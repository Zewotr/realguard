import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, Header, MediaRow } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { DailyWindowRepository } from '../../src/repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../src/repositories/flexPassRepository';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { DailyWindow, MediaFolder, MediaItem } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

type FilterType = 'all' | 'movie' | 'episode' | 'favorite';

export default function LibraryScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [currentWindow, setCurrentWindow] = useState<DailyWindow | null>(null);
  const [isFlexActive, setIsFlexActive] = useState(false);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      async function loadLibrary() {
        try {
          const db = await getDatabase();
          const repo = new MediaRepository(db);
          const winRepo = new DailyWindowRepository(db);
          const passRepo = new FlexPassRepository(db);

          const allItems = await repo.getMediaItems();
          const allFolders = await repo.getFolders();
          const win = await winRepo.getLatestWindow();
          const pass = await passRepo.getActivePass(Date.now());
          const completed = await db.getAllAsync<{ media_item_id: string }>(
            'SELECT DISTINCT media_item_id FROM playback_sessions WHERE end_reason = "completed";'
          );

          if (isMounted) {
            setItems(allItems);
            setFolders(allFolders);
            setCurrentWindow(win);
            setIsFlexActive(pass !== null);
            setCompletedIds(new Set(completed.map((c) => c.media_item_id)));
            setLoading(false);
          }
        } catch (err) {
          console.error('Failed to load library:', err);
          if (isMounted) setLoading(false);
        }
      }

      loadLibrary();
      return () => {
        isMounted = false;
      };
    }, [])
  );

  const filteredItems = items.filter((item) => {
    if (activeFilter === 'movie' && item.kind !== 'movie') return false;
    if (activeFilter === 'episode' && item.kind !== 'episode') return false;
    if (activeFilter === 'favorite' && !item.is_favorite) return false;

    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.source_filename.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleRemoveItem = (item: MediaItem) => {
    Alert.alert(
      'Remove Video',
      `Remove "${item.title}" from your library?\n\n(Your original video file on device storage will remain intact).`,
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

  const handleRemoveFolder = (folder: MediaFolder) => {
    const count = items.filter((i) => i.folder_id === folder.id).length;
    Alert.alert(
      'Remove Folder',
      `Remove folder "${folder.name}" and its ${count} ${
        count === 1 ? 'video' : 'videos'
      } from your library?\n\n(Your original files on device storage will remain intact).`,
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
              setFolders((prev) => prev.filter((f) => f.id !== folder.id));
              setItems((prev) => prev.filter((i) => i.folder_id !== folder.id));
            } catch (err) {
              console.error('Failed to remove folder:', err);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="Library"
        rightActionLabel="Import"
        onRightActionPress={() => router.push('/import')}
      />

      <View style={styles.container}>
        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            placeholder="Search movies, series, episodes..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
            accessibilityLabel="Search media"
          />
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'episode', label: 'Series' },
              { id: 'favorite', label: 'Favorites' },
            ] as const
          ).map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveFilter(tab.id)}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                accessibilityRole="button"
                accessibilityLabel={`Filter ${tab.label}`}
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isActive && styles.filterChipTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Quick Folder Import Banner */}
        <Pressable
          onPress={() => router.push('/import')}
          style={({ pressed }) => [styles.folderBanner, pressed && styles.folderBannerPressed]}
          accessibilityRole="button"
          accessibilityLabel="Choose storage folder"
        >
          <Text style={styles.folderBannerIcon}>📂</Text>
          <View style={styles.folderBannerText}>
            <Text style={styles.folderBannerTitle}>Choose Storage Folder</Text>
            <Text style={styles.folderBannerSub}>
              Grant permission to a folder to fetch & view all episodes inside
            </Text>
          </View>
          <Text style={styles.folderBannerChevron}>›</Text>
        </Pressable>

        {/* Content */}
        {filteredItems.length === 0 ? (
          <EmptyState
            icon="🎬"
            title="Your library is ready"
            description="Add your downloaded movies or series from your phone's storage to watch intentionally."
            actionTitle="Import Media"
            onActionPress={() => router.push('/import')}
            style={styles.emptyState}
          />
        ) : (
          <FlatList
            data={filteredItems}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const isWatched =
                completedIds.has(item.id) ||
                (Boolean(item.duration_ms) &&
                  item.duration_ms! > 0 &&
                  item.playback_position_ms >= item.duration_ms! * 0.9);
              const isTodayConsumed = currentWindow?.consumed_media_id === item.id;
              const isCapExhausted = (currentWindow?.used_playback_ms || 0) >= 4800000;

              // Determine next video to watch
              const firstUnwatched = filteredItems.find(
                (i) =>
                  !completedIds.has(i.id) &&
                  (!i.duration_ms || i.playback_position_ms < i.duration_ms * 0.9)
              );
              const isNext =
                !isWatched &&
                (isTodayConsumed || (firstUnwatched && firstUnwatched.id === item.id));

              let tag: 'next' | 'watched' | 'waiting' = 'waiting';
              if (isWatched) {
                tag = 'watched';
              } else if (isNext) {
                tag = 'next';
              } else {
                tag = 'waiting';
              }

              // Lock determination: till video duration hits 80 min, allow user to unlock
              let isLocked = false;
              if (!isFlexActive) {
                if (isCapExhausted) {
                  // 80 min reached: lock all videos!
                  isLocked = true;
                } else if (isNext || isTodayConsumed) {
                  // Today's active/next video: automatically delete lock symbol
                  isLocked = false;
                } else if (isWatched) {
                  isLocked = false;
                } else {
                  // Upcoming video in sequence waiting for its turn
                  isLocked = true;
                }
              }

              const handlePress = () => {
                if (isLocked) {
                  if (isCapExhausted) {
                    Alert.alert(
                      'Daily Limit Reached (80 min)',
                      'Today’s 80-minute playback allowance has been used up. It resets at midnight, or you can activate a Flex Pass.'
                    );
                  } else {
                    Alert.alert(
                      'Video Locked',
                      'This video is waiting for its turn in sequence. Complete today’s video first or activate a Flex Pass!'
                    );
                  }
                  return;
                }

                // Unlocked: directly open player!
                router.push({
                  pathname: '/player/[mediaId]',
                  params: { mediaId: item.id },
                });
              };

              const actionLabel =
                isTodayConsumed && item.playback_position_ms > 0 ? 'Resume' : 'Play';

              return (
                <MediaRow
                  id={item.id}
                  title={item.title}
                  kind={item.kind}
                  subtitle={item.episode_number ? `Episode ${item.episode_number}` : undefined}
                  durationMinutes={
                    item.duration_ms
                      ? Math.round(item.duration_ms / 60000)
                      : undefined
                  }
                  isTodaySelected={isTodayConsumed}
                  tag={tag}
                  isLocked={isLocked}
                  actionLabel={actionLabel}
                  onPressRow={handlePress}
                  onPressAction={handlePress}
                  onPressRemove={() => handleRemoveItem(item)}
                />
              );
            }}
            ListHeaderComponent={
              folders.length > 0 ? (
                <View style={styles.foldersSection}>
                  <Text style={styles.sectionHeading}>IMPORTED STORAGE FOLDERS</Text>
                  {folders.map((folder) => {
                    const folderItemsCount = items.filter(
                      (i) => i.folder_id === folder.id
                    ).length;
                    return (
                      <View key={folder.id} style={styles.folderCard}>
                        <Pressable
                          style={styles.folderCardMain}
                          onPress={() =>
                            router.push({
                              pathname: '/library/folder/[id]',
                              params: { id: folder.id },
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Open folder ${folder.name}`}
                        >
                          <View style={styles.folderIconBox}>
                            <Text style={styles.folderIconText}>📁</Text>
                          </View>
                          <View style={styles.folderInfo}>
                            <Text style={styles.folderName} numberOfLines={1}>
                              {folder.name}
                            </Text>
                            <Text style={styles.folderCount}>
                              {folderItemsCount} {folderItemsCount === 1 ? 'video' : 'videos'}
                            </Text>
                          </View>
                          <Text style={styles.folderOpenChevron}>›</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleRemoveFolder(folder)}
                          style={({ pressed }) => [
                            styles.removeFolderButton,
                            pressed && styles.removeFolderButtonPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove folder ${folder.name}`}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={styles.removeFolderText}>✕ Remove</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                  <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                    ALL MEDIA FILES
                  </Text>
                </View>
              ) : undefined
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
    marginBottom: spacing.md,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.sizes.body,
    color: colors.ink,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    marginBottom: spacing.md,
  },
  filterChip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterChipActive: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  filterChipText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.medium,
    color: colors.muted,
  },
  filterChipTextActive: {
    color: colors.greenDark,
    fontWeight: typography.weights.bold,
  },
  folderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5faf7',
    borderWidth: 1,
    borderColor: colors.mint,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  folderBannerPressed: {
    backgroundColor: '#eaf4ee',
  },
  folderBannerIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  folderBannerText: {
    flex: 1,
  },
  folderBannerTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  folderBannerSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
  folderBannerChevron: {
    fontSize: 20,
    color: colors.muted,
    fontWeight: typography.weights.bold,
  },
  emptyState: {
    marginTop: spacing.xl,
  },
  foldersSection: {
    marginBottom: spacing.md,
  },
  sectionHeading: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
    marginBottom: spacing.xs + 2,
  },
  folderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  folderCardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  folderIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  folderIconText: {
    fontSize: 20,
  },
  folderInfo: {
    flex: 1,
  },
  folderName: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  folderCount: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
  folderOpenChevron: {
    fontSize: 20,
    color: colors.muted,
    marginRight: spacing.sm,
  },
  removeFolderButton: {
    backgroundColor: '#fff0ee',
    borderWidth: 1,
    borderColor: '#f9c8c5',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 36,
  },
  removeFolderButtonPressed: {
    backgroundColor: '#fcdcd9',
  },
  removeFolderText: {
    fontSize: typography.sizes.small - 1,
    fontWeight: typography.weights.bold,
    color: colors.redDark,
  },
  listContent: {
    paddingBottom: 110,
  },
});


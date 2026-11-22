import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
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
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { MediaItem } from '../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../src/theme';

type FilterType = 'all' | 'movie' | 'episode' | 'favorite';

export default function LibraryScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      async function loadLibrary() {
        try {
          const db = await getDatabase();
          const repo = new MediaRepository(db);
          const allItems = await repo.getMediaItems();
          if (isMounted) {
            setItems(allItems);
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
              const handleOpen = () => {
                if (item.kind === 'movie') {
                  router.push({
                    pathname: '/library/movie/[id]',
                    params: { id: item.id },
                  });
                } else if (item.series_id) {
                  router.push({
                    pathname: '/library/series/[id]',
                    params: { id: item.series_id },
                  });
                }
              };

              return (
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
                  onPressRow={handleOpen}
                  onPressAction={handleOpen}
                />
              );
            }}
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
  listContent: {
    paddingBottom: 110,
  },
});


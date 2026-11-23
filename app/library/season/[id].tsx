import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header, MediaRow, StatusChip } from '../../../src/components';
import { getDatabase } from '../../../src/db/database';
import { DailyWindowRepository } from '../../../src/repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../../src/repositories/flexPassRepository';
import { MediaRepository } from '../../../src/repositories/mediaRepository';
import { DailyWindow, MediaItem, MediaSeason, MediaSeries } from '../../../src/repositories/types';
import { colors, spacing, typography } from '../../../src/theme';

export default function SeasonDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [season, setSeason] = useState<MediaSeason | null>(null);
  const [series, setSeries] = useState<MediaSeries | null>(null);
  const [episodes, setEpisodes] = useState<MediaItem[]>([]);
  const [completedEpisodeIds, setCompletedEpisodeIds] = useState<Set<string>>(new Set());
  const [currentWindow, setCurrentWindow] = useState<DailyWindow | null>(null);
  const [isFlexActive, setIsFlexActive] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadSeason() {
      if (!id) return;
      try {
        const db = await getDatabase();
        const repo = new MediaRepository(db);
        const winRepo = new DailyWindowRepository(db);
        const passRepo = new FlexPassRepository(db);

        const seriesList = await repo.getSeries();
        let foundSeason: MediaSeason | null = null;
        let foundSeries: MediaSeries | null = null;

        for (const s of seriesList) {
          const seasons = await repo.getSeasons(s.id);
          const match = seasons.find((sn) => sn.id === id);
          if (match) {
            foundSeason = match;
            foundSeries = s;
            break;
          }
        }

        const episodeList = await repo.getMediaItems({ seasonId: id });
        const win = await winRepo.getLatestWindow();
        const activePass = await passRepo.getActivePass(Date.now());

        // Check for completed playback sessions
        const completedSessions = await db.getAllAsync<{ media_item_id: string }>(
          'SELECT DISTINCT media_item_id FROM playback_sessions WHERE end_reason = "completed";'
        );
        const completedSet = new Set(completedSessions.map((s) => s.media_item_id));

        if (isMounted) {
          setSeason(foundSeason);
          setSeries(foundSeries);
          // Sort episodes by episode_number ascending
          setEpisodes(
            episodeList.sort((a, b) => (a.episode_number || 0) - (b.episode_number || 0))
          );
          setCompletedEpisodeIds(completedSet);
          setCurrentWindow(win);
          setIsFlexActive(activePass !== null);
        }
      } catch (err) {
        console.error('Failed to load season:', err);
      }
    }
    loadSeason();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const isEpisodeWatched = (ep: MediaItem) => {
    if (ep.deleted_at_utc_ms) return false;
    if (completedEpisodeIds.has(ep.id)) return true;
    if (ep.duration_ms && ep.duration_ms > 0 && ep.playback_position_ms >= ep.duration_ms * 0.9) {
      return true;
    }
    return false;
  };

  // Determine which episode is "that day's episode"
  const consumedInSeason = episodes.find((e) => e.id === currentWindow?.consumed_media_id);
  let nextEpisodeId: string | null = null;
  if (consumedInSeason && !isEpisodeWatched(consumedInSeason)) {
    nextEpisodeId = consumedInSeason.id;
  } else {
    const firstUnwatched = episodes.find((e) => !isEpisodeWatched(e));
    nextEpisodeId = firstUnwatched ? firstUnwatched.id : null;
  }

  const isAnotherTitleConsumed =
    currentWindow?.consumed_media_id != null &&
    !episodes.some((e) => e.id === currentWindow?.consumed_media_id);
  const isCapExhausted = (currentWindow?.used_playback_ms || 0) >= 4800000;

  const handlePlayEpisode = (episode: MediaItem) => {
    router.push({
      pathname: '/player/[mediaId]',
      params: { mediaId: episode.id },
    });
  };

  const handleRemoveEpisode = (item: MediaItem) => {
    Alert.alert(
      'Remove Episode',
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
              setEpisodes((prev) => prev.filter((e) => e.id !== item.id));
            } catch (err) {
              console.error('Failed to remove episode:', err);
            }
          },
        },
      ]
    );
  };

  const handlePressEpisode = (item: MediaItem, isLocked: boolean, tag: string) => {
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
          'You already completed this episode. Today’s allowance is reserved for your next episode, or you can rewatch using a Flex Pass.'
        );
      } else {
        Alert.alert(
          'Episode Locked',
          'This episode is waiting for tomorrow’s daily window. Complete today’s episode in sequence!'
        );
      }
      return;
    }
    handlePlayEpisode(item);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title={season?.title || 'Season Episodes'}
        onBack={() => router.back()}
      />
      <View style={styles.container}>
        {series && (
          <View style={styles.headerInfo}>
            <Text style={styles.seriesKicker}>{series.title.toUpperCase()}</Text>
            <Text style={styles.seasonTitle}>
              {season?.title || `Season ${season?.season_number}`}
            </Text>
            <Text style={styles.episodeCount}>
              {episodes.length} Episode{episodes.length === 1 ? '' : 's'}
            </Text>
          </View>
        )}

        <FlatList
          data={episodes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isTodayConsumed = currentWindow?.consumed_media_id === item.id;
            const isWatched = isEpisodeWatched(item);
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
                // "for that days episode automatically delete that lock symbol"
                isLocked = false;
              } else if (isWatched) {
                isLocked = false;
              } else {
                // Upcoming episodes in sequence
                isLocked = true;
              }
            }

            const actionLabel =
              isTodayConsumed && item.playback_position_ms > 0 ? 'Resume' : 'Play';

            return (
              <MediaRow
                id={item.id}
                title={item.title}
                kind="episode"
                subtitle={`Episode ${item.episode_number || '-'}`}
                isTodaySelected={isTodayConsumed}
                tag={tag}
                isLocked={isLocked}
                actionLabel={actionLabel}
                onPressAction={() => handlePressEpisode(item, isLocked, tag)}
                onPressRow={() => handlePressEpisode(item, isLocked, tag)}
                onPressRemove={() => handleRemoveEpisode(item)}
              />
            );
          }}
        />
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
  seriesKicker: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  seasonTitle: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  episodeCount: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
});


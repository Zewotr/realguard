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

        if (isMounted) {
          setSeason(foundSeason);
          setSeries(foundSeries);
          // Sort episodes by episode_number ascending
          setEpisodes(
            episodeList.sort((a, b) => (a.episode_number || 0) - (b.episode_number || 0))
          );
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

  const handlePlayEpisode = (episode: MediaItem) => {
    const isTimeExhausted = currentWindow && currentWindow.used_playback_ms >= 4800000;
    const isDifferentItemConsumed =
      currentWindow &&
      currentWindow.consumed_media_id !== null &&
      currentWindow.consumed_media_id !== episode.id;

    const isEligible =
      isFlexActive ||
      (!isTimeExhausted && (!isDifferentItemConsumed || !currentWindow?.consumed_media_id));

    if (isEligible) {
      Alert.alert(
        'Guarded Player',
        `Starting playback for "${episode.title}". Safe Guard View is armed with remaining daily allowance.`
      );
    } else {
      Alert.alert(
        'Daily Limit Active',
        isDifferentItemConsumed
          ? 'You have already watched a different title in today’s daily window. Resume that title or wait until next reset.'
          : 'Your 80-minute daily allowance is exhausted.'
      );
    }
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
            return (
              <MediaRow
                id={item.id}
                title={item.title}
                kind="episode"
                subtitle={`Episode ${item.episode_number || '-'}`}
                isTodaySelected={isTodayConsumed}
                actionLabel={isTodayConsumed ? 'Resume' : 'Play'}
                onPressAction={() => handlePlayEpisode(item)}
                onPressRow={() => handlePlayEpisode(item)}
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


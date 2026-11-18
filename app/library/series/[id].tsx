import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header, MediaPoster, StatusChip } from '../../../src/components';
import { getDatabase } from '../../../src/db/database';
import { MediaRepository } from '../../../src/repositories/mediaRepository';
import { MediaItem, MediaSeason, MediaSeries } from '../../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../../src/theme';

export default function SeriesDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [series, setSeries] = useState<MediaSeries | null>(null);
  const [seasons, setSeasons] = useState<MediaSeason[]>([]);
  const [episodes, setEpisodes] = useState<MediaItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function loadSeries() {
      if (!id) return;
      try {
        const db = await getDatabase();
        const repo = new MediaRepository(db);

        const seriesList = await repo.getSeries();
        const foundSeries = seriesList.find((s) => s.id === id) || null;
        const seasonList = await repo.getSeasons(id);
        const episodeList = await repo.getMediaItems({ seriesId: id });

        if (isMounted) {
          setSeries(foundSeries);
          setSeasons(seasonList);
          setEpisodes(episodeList);
        }
      } catch (err) {
        console.error('Failed to load series details:', err);
      }
    }
    loadSeries();
    return () => {
      isMounted = false;
    };
  }, [id]);

  if (!series) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header title="Series Details" onBack={() => router.back()} />
        <View style={styles.centered}>
          <Text style={styles.errorText}>Series not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title={series.title} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Series Header */}
        <View style={styles.heroRow}>
          <MediaPoster
            title={series.title}
            kind="episode"
            width={100}
            height={140}
          />
          <View style={styles.heroMeta}>
            <StatusChip label="SERIES" variant="green" />
            <Text style={styles.title} numberOfLines={3}>
              {series.title}
            </Text>
            <Text style={styles.subMeta}>
              {seasons.length} Season{seasons.length === 1 ? '' : 's'} · {episodes.length} Episode{episodes.length === 1 ? '' : 's'}
            </Text>
          </View>
        </View>

        {/* Season List */}
        <Text style={styles.sectionHeader}>Seasons</Text>
        <View style={styles.seasonList}>
          {seasons.map((season) => {
            const seasonEps = episodes.filter((e) => e.season_id === season.id);
            return (
              <Pressable
                key={season.id}
                onPress={() =>
                  router.push({
                    pathname: '/library/season/[id]',
                    params: { id: season.id },
                  })
                }
                style={({ pressed }) => [styles.seasonCard, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`${season.title || `Season ${season.season_number}`}, ${seasonEps.length} episodes`}
              >
                <View style={styles.seasonInfo}>
                  <Text style={styles.seasonTitle}>
                    {season.title || `Season ${season.season_number}`}
                  </Text>
                  <Text style={styles.seasonSub}>
                    {seasonEps.length} Episode{seasonEps.length === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })}
        </View>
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: typography.sizes.body,
    color: colors.muted,
  },
  heroRow: {
    flexDirection: 'row',
    marginBottom: spacing.xl,
  },
  heroMeta: {
    flex: 1,
    marginLeft: spacing.lg,
    justifyContent: 'center',
  },
  title: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.5,
    marginVertical: spacing.xs,
  },
  subMeta: {
    fontSize: typography.sizes.small,
    color: colors.muted,
  },
  sectionHeader: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.md,
  },
  seasonList: {
    gap: spacing.sm,
  },
  seasonCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pressed: {
    backgroundColor: colors.paperHover,
  },
  seasonInfo: {
    flex: 1,
  },
  seasonTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  seasonSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    color: colors.mutedLight,
    fontWeight: typography.weights.bold,
  },
});

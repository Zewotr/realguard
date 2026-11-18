import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Card,
  ConfirmModal,
  Header,
  MediaPoster,
  StatusChip,
} from '../../../src/components';
import { getDatabase } from '../../../src/db/database';
import { DailyWindowRepository } from '../../../src/repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../../src/repositories/flexPassRepository';
import { MediaRepository } from '../../../src/repositories/mediaRepository';
import { DailyWindow, MediaItem } from '../../../src/repositories/types';
import { colors, radius, spacing, typography } from '../../../src/theme';

export default function MovieDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [movie, setMovie] = useState<MediaItem | null>(null);
  const [currentWindow, setCurrentWindow] = useState<DailyWindow | null>(null);
  const [isFlexActive, setIsFlexActive] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadMovie() {
      if (!id) return;
      try {
        const db = await getDatabase();
        const mediaRepo = new MediaRepository(db);
        const windowRepo = new DailyWindowRepository(db);
        const passRepo = new FlexPassRepository(db);

        const item = await mediaRepo.getMediaItemById(id);
        const win = await windowRepo.getLatestWindow();
        const activePass = await passRepo.getActivePass(Date.now());

        if (isMounted) {
          setMovie(item);
          setCurrentWindow(win);
          setIsFlexActive(activePass !== null);
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to load movie details:', err);
        if (isMounted) setLoading(false);
      }
    }
    loadMovie();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleToggleFavorite = async () => {
    if (!movie) return;
    try {
      const db = await getDatabase();
      const mediaRepo = new MediaRepository(db);
      await mediaRepo.toggleFavorite(movie.id);
      setMovie({ ...movie, is_favorite: movie.is_favorite ? 0 : 1 });
    } catch (err) {
      console.error('Failed to toggle favorite:', err);
    }
  };

  const handleDelete = async () => {
    if (!movie) return;
    setShowDeleteModal(false);
    try {
      const db = await getDatabase();
      const mediaRepo = new MediaRepository(db);
      await mediaRepo.softDeleteMediaItem(movie.id);
      router.back();
    } catch (err) {
      console.error('Failed to delete movie:', err);
    }
  };

  if (!movie) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header title="Movie Details" onBack={() => router.back()} />
        <View style={styles.centered}>
          <Text style={styles.errorText}>Movie not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Calculate eligibility
  const isTimeExhausted = currentWindow && currentWindow.used_playback_ms >= 4800000;
  const isDifferentItemConsumed =
    currentWindow &&
    currentWindow.consumed_media_id !== null &&
    currentWindow.consumed_media_id !== movie.id;

  const isEligibleToPlay =
    isFlexActive ||
    (!isTimeExhausted && (!isDifferentItemConsumed || !currentWindow?.consumed_media_id));

  const sizeMb = (movie.file_size_bytes / (1024 * 1024)).toFixed(1);
  const positionMins = Math.floor(movie.playback_position_ms / 60000);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title={movie.title}
        onBack={() => router.back()}
        rightActionLabel={movie.is_favorite ? '★ Favorited' : '☆ Favorite'}
        onRightActionPress={handleToggleFavorite}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Poster & Header Hero */}
        <View style={styles.heroRow}>
          <MediaPoster
            title={movie.title}
            kind="movie"
            artworkUri={movie.artwork_storage_key || undefined}
            width={100}
            height={140}
          />
          <View style={styles.heroMeta}>
            <StatusChip label="MOVIE" variant="blue" />
            <Text style={styles.title} numberOfLines={3}>
              {movie.title}
            </Text>
            <Text style={styles.subMeta}>
              {sizeMb} MB · {movie.file_extension?.toUpperCase() || 'MP4'}
            </Text>

            <View style={styles.eligibilityRow}>
              {isFlexActive ? (
                <StatusChip label="FLEX PASS ACTIVE" variant="amber" />
              ) : isEligibleToPlay ? (
                <StatusChip label="AVAILABLE TODAY" variant="green" />
              ) : (
                <StatusChip label="RESTRICTED TODAY" variant="red" />
              )}
            </View>
          </View>
        </View>

        {/* Play Action */}
        <View style={styles.actionSection}>
          <Button
            title={
              positionMins > 0
                ? `Resume (${positionMins}m in)`
                : 'Start Today’s Watch'
            }
            onPress={() => {
              if (isEligibleToPlay) {
                Alert.alert(
                  'Guarded Player',
                  `Starting playback for "${movie.title}". Watchdog enforcement is armed.`
                );
              } else {
                Alert.alert(
                  'Daily Limit Reached',
                  isDifferentItemConsumed
                    ? 'Another title has already been started for today’s window.'
                    : 'Your 80-minute daily allowance is exhausted.'
                );
              }
            }}
            variant="primary"
            size="large"
            fullWidth
          />
        </View>

        {/* File Information Card */}
        <Card variant="paper" style={styles.infoCard}>
          <Text style={styles.cardHeader}>File Information</Text>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Source Filename</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {movie.source_filename}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Private Key</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {movie.storage_key}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>File Size</Text>
            <Text style={styles.metaValue}>{sizeMb} MB</Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>SHA-256 Checksum</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {movie.sha256}
            </Text>
          </View>
        </Card>

        {/* Danger Zone */}
        <Card variant="paper" style={styles.dangerCard}>
          <Text style={styles.cardHeader}>Management</Text>
          <Button
            title="Remove From Library"
            variant="danger"
            size="medium"
            onPress={() => setShowDeleteModal(true)}
          />
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={showDeleteModal}
        title="Remove Video?"
        message={`Remove "${movie.title}" from ReelGuard? The private copy will be deleted from app storage.`}
        confirmText="Remove Video"
        cancelText="Keep"
        isDestructive
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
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
  eligibilityRow: {
    marginTop: spacing.sm,
  },
  actionSection: {
    marginBottom: spacing.xl,
  },
  infoCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  cardHeader: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  metaLabel: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    width: 120,
  },
  metaValue: {
    flex: 1,
    fontSize: typography.sizes.small,
    color: colors.ink,
    textAlign: 'right',
  },
  dangerCard: {
    padding: spacing.lg,
  },
});


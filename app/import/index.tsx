import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Header } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { ImporterService } from '../../src/features/importer/importerService';
import { useImportStore } from '../../src/features/importer/importStore';
import { parseFilenameMetadata } from '../../src/features/importer/metadataParser';
import { getVideoDurationMs } from '../../src/native/importer';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { colors, radius, shadows, spacing, typography } from '../../src/theme';

export default function ImportHubScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderAddress, setFolderAddress] = useState('');
  const setPendingReviewItems = useImportStore((s) => s.setPendingReviewItems);
  const setTargetFolderName = useImportStore((s) => s.setTargetFolderName);

  // Directly pick a storage folder via Android Storage Access Framework
  const handlePickStorageFolder = async () => {
    setLoading(true);
    try {
      let directoryUri: string | null = null;

      try {
        const { StorageAccessFramework } = require('expo-file-system/legacy');
        if (StorageAccessFramework?.requestDirectoryPermissionsAsync) {
          const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync();
          if (!permissions.granted) {
            setLoading(false);
            return;
          }
          directoryUri = permissions.directoryUri;
        }
      } catch (safErr) {
        console.warn('StorageAccessFramework error, fallback to manual path:', safErr);
      }

      if (!directoryUri) {
        // Fallback: open manual folder address dialog
        setLoading(false);
        setShowFolderModal(true);
        return;
      }

      const { StorageAccessFramework } = require('expo-file-system/legacy');
      const fileUris: string[] = await StorageAccessFramework.readDirectoryAsync(directoryUri);

      const videoExtensions = ['.mp4', '.mkv', '.avi', '.mov', '.webm', '.m4v', '.ts', '.3gp', '.flv'];
      const videoFiles: { uri: string; name: string }[] = [];

      for (const fUri of fileUris) {
        const decoded = decodeURIComponent(fUri);
        const fname = decoded.split('/').pop()?.split('%2F').pop() || '';
        if (videoExtensions.some((ext) => fname.toLowerCase().endsWith(ext))) {
          videoFiles.push({ uri: fUri, name: fname });
        }
      }

      const decodedDir = decodeURIComponent(directoryUri);
      const folderParts = decodedDir.replace(/\/+$/, '').split(/[:/]/);
      const folderName = folderParts[folderParts.length - 1] || 'Storage Folder';

      if (videoFiles.length === 0) {
        setLoading(false);
        Alert.alert(
          'No Videos Found',
          'No video files were found in the selected folder. Please choose a folder containing video files.'
        );
        return;
      }

      const db = await getDatabase();
      const mediaRepo = new MediaRepository(db);

      // Create or locate folder in SQLite
      const existingFolders = await mediaRepo.getFolders();
      let folder = existingFolders.find(
        (f) => f.name.toLowerCase() === folderName.toLowerCase()
      );
      if (!folder) {
        folder = await mediaRepo.createFolder({
          id: `folder_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: folderName,
          parent_folder_id: null,
          origin: 'imported',
          sort_order: 0,
        });
      }

      // Check existing items in folder
      const existingItems = await mediaRepo.getMediaItems({
        folderId: folder.id,
        includeDeleted: true,
      });
      const existingByUri = new Set(existingItems.map((i) => i.storage_key));

      let skippedUnder20Min = 0;

      // Import each video file directly by path reference (zero copy pointer!)
      for (let i = 0; i < videoFiles.length; i++) {
        const { uri, name } = videoFiles[i];
        if (existingByUri.has(uri)) continue;

        // Check video duration (Item 3: If video duration is less than 20 min, don't import that video)
        const durationMs = getVideoDurationMs(uri);
        if (durationMs > 0 && durationMs < 20 * 60 * 1000) {
          skippedUnder20Min++;
          continue; // Skip videos under 20 minutes!
        }

        const metadata = parseFilenameMetadata(name);
        const ext = name.split('.').pop() || 'mp4';

        let seriesId: string | null = null;
        let seasonId: string | null = null;

        if (metadata.kind === 'episode' && metadata.seriesTitle) {
          const seriesList = await mediaRepo.getSeries();
          let series = seriesList.find(
            (s) => s.title.toLowerCase() === metadata.seriesTitle!.toLowerCase()
          );
          if (!series) {
            series = await mediaRepo.createSeries({
              id: `series_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              title: metadata.seriesTitle,
              description: null,
              artwork_storage_key: null,
              release_year: metadata.releaseYear || null,
            });
          }
          seriesId = series.id;

          const seasonNum = metadata.seasonNumber || 1;
          const seasons = await mediaRepo.getSeasons(seriesId);
          let sn = seasons.find((s) => s.season_number === seasonNum);
          if (!sn) {
            sn = await mediaRepo.createSeason({
              id: `season_${seriesId}_${seasonNum}`,
              series_id: seriesId,
              season_number: seasonNum,
              title: `Season ${seasonNum}`,
            });
          }
          seasonId = sn.id;
        }

        const itemId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        await mediaRepo.createMediaItem({
          id: itemId,
          kind: metadata.kind,
          title: metadata.title,
          series_id: seriesId,
          season_id: seasonId,
          episode_number: metadata.episodeNumber || null,
          folder_id: folder.id,
          storage_key: uri,
          source_filename: name,
          mime_type: `video/${ext}`,
          file_extension: ext,
          file_size_bytes: 0,
          sha256: `sha_${name}_${uri}`,
          duration_ms: durationMs > 0 ? durationMs : 45 * 60 * 1000,
          artwork_storage_key: null,
          playback_position_ms: 0,
          is_favorite: 0,
          import_status: 'ready',
          last_played_at_utc_ms: null,
          deleted_at_utc_ms: null,
        });
      }

      setLoading(false);

      if (skippedUnder20Min > 0) {
        Alert.alert(
          'Short Videos Excluded',
          `Skipped ${skippedUnder20Min} video(s) under 20 minutes. ReelGuard only imports full-length content (>= 20 minutes).`
        );
      }

      // Directly open the folder so the user sees all episodes in that folder!
      router.push({
        pathname: '/library/folder/[id]',
        params: { id: folder.id },
      });
    } catch (err) {
      console.error('Storage folder fetch error:', err);
      setLoading(false);
      Alert.alert(
        'Error',
        'Failed to fetch storage folder. You can enter the folder path manually.'
      );
    }
  };

  const handleChooseFiles = async () => {
    setLoading(true);
    setTargetFolderName(null);
    try {
      const db = await getDatabase();
      const mediaRepo = new MediaRepository(db);
      const importer = new ImporterService(mediaRepo);

      const files = await importer.pickVideoFiles();
      if (files.length === 0) {
        setLoading(false);
        return;
      }

      const preflight = await importer.preflightSelectedFiles(files);
      setPendingReviewItems(preflight.items);
      router.push('/import/review');
    } catch (err) {
      console.error('File pick error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImportFolderAddress = async () => {
    const trimmed = folderAddress.trim();
    if (!trimmed) {
      Alert.alert('Empty Path', 'Please enter a folder path or address to scan.');
      return;
    }

    setLoading(true);
    try {
      const db = await getDatabase();
      const mediaRepo = new MediaRepository(db);
      const importer = new ImporterService(mediaRepo);

      const files = await importer.scanFolder(trimmed);
      if (files.length === 0) {
        setLoading(false);
        Alert.alert(
          'No Videos Found',
          'No video files (.mp4, .mkv, .avi, etc.) were found at this folder address. Please verify the folder path.'
        );
        return;
      }

      const folderName =
        trimmed.replace(/\\/g, '/').split('/').filter(Boolean).pop() ||
        'Imported Folder';

      setTargetFolderName(folderName);
      const preflight = await importer.preflightSelectedFiles(files);
      setPendingReviewItems(preflight.items);
      setShowFolderModal(false);
      router.push('/import/review');
    } catch (err) {
      console.error('Folder scan error:', err);
      Alert.alert('Scan Failed', 'Could not access the specified folder address.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Import Media" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>ADD TO PRIVATE LIBRARY</Text>
        <Text style={styles.heroTitle}>Select Your Media</Text>
        <Text style={styles.heroSub}>
          ReelGuard imports media directly by file path to optimize phone storage
          without duplicating megabytes. Original files remain untouched.
        </Text>

        {/* Import Method Options */}
        <View style={styles.optionsList}>
          <Pressable
            onPress={handlePickStorageFolder}
            disabled={loading}
            style={({ pressed }) => [styles.optionCard, styles.primaryOptionCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Choose storage folder"
          >
            <View style={[styles.optionIconBox, styles.primaryIconBox]}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.mint} />
              ) : (
                <Text style={styles.optionIcon}>📂</Text>
              )}
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Choose Storage Folder</Text>
              <Text style={styles.optionSub}>
                Grant folder permission to fetch & see all episodes inside directly
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <Pressable
            onPress={handleChooseFiles}
            disabled={loading}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Choose files from device"
          >
            <View style={styles.optionIconBox}>
              <Text style={styles.optionIcon}>📄</Text>
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Choose Video Files</Text>
              <Text style={styles.optionSub}>
                Select one or multiple video files via Android System Picker
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <Pressable
            onPress={() => setShowFolderModal(true)}
            disabled={loading}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Enter folder path manually"
          >
            <View style={styles.optionIconBox}>
              <Text style={styles.optionIcon}>⌨️</Text>
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Enter Folder Address / Path</Text>
              <Text style={styles.optionSub}>
                Manually enter a folder path to scan videos inside it
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={[styles.optionCard, { opacity: 0.85 }]}>
            <View style={styles.optionIconBox}>
              <Text style={styles.optionIcon}>↗</Text>
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Share From Other Apps</Text>
              <Text style={styles.optionSub}>
                Use Android system share sheet from Telegram, browsers, or file managers
              </Text>
            </View>
          </View>
        </View>

        {/* Telegram / VidMate Note */}
        <Card variant="soft" style={styles.infoCard}>
          <Text style={styles.infoTitle}>Importing from Telegram or VidMate</Text>
          <Text style={styles.infoText}>
            Videos downloaded from external apps can be imported if they have been
            saved to public device storage or shared into ReelGuard via the Android
            system share sheet.
          </Text>
        </Card>
      </ScrollView>

      {/* Folder Address Input Modal */}
      <Modal
        visible={showFolderModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFolderModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowFolderModal(false)}
          />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Import Folder</Text>
            <Text style={styles.modalSubtitle}>
              Enter or paste a folder address on your device to import all video files inside:
            </Text>

            <TextInput
              style={styles.folderInput}
              placeholder="/storage/emulated/0/Download/Series"
              placeholderTextColor={colors.muted}
              value={folderAddress}
              onChangeText={setFolderAddress}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="medium"
                onPress={() => setShowFolderModal(false)}
                style={styles.modalBtn}
              />
              <Button
                title={loading ? 'Scanning...' : 'Scan & Import'}
                variant="primary"
                size="medium"
                disabled={loading}
                onPress={handleImportFolderAddress}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  eyebrow: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: typography.weights.black,
    color: colors.ink,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  heroSub: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  optionsList: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  primaryOptionCard: {
    borderColor: colors.mint,
    backgroundColor: '#f5faf7',
  },
  pressed: {
    backgroundColor: colors.paperHover,
  },
  optionIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  primaryIconBox: {
    backgroundColor: 'rgba(30, 168, 110, 0.15)',
  },
  optionIcon: {
    fontSize: 20,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  optionSub: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  chevron: {
    fontSize: 22,
    color: colors.mutedLight,
    fontWeight: typography.weights.bold,
  },
  infoCard: {
    padding: spacing.lg,
  },
  infoTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: spacing.xs,
  },
  infoText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 26, 20, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.paper,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    ...shadows.modal,
  },
  modalTitle: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  modalSubtitle: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    lineHeight: typography.lineHeights.body,
    marginBottom: spacing.md,
  },
  folderInput: {
    borderWidth: 1,
    borderColor: colors.lineDark,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.sizes.body,
    color: colors.ink,
    backgroundColor: colors.canvas,
    marginBottom: spacing.lg,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
  modalBtn: {
    flex: 1,
  },
});

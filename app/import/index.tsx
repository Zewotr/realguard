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
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { colors, radius, shadows, spacing, typography } from '../../src/theme';

export default function ImportHubScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderAddress, setFolderAddress] = useState('');
  const setPendingReviewItems = useImportStore((s) => s.setPendingReviewItems);
  const setTargetFolderName = useImportStore((s) => s.setTargetFolderName);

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
            onPress={handleChooseFiles}
            disabled={loading}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Choose files from device"
          >
            <View style={styles.optionIconBox}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.green} />
              ) : (
                <Text style={styles.optionIcon}>📄</Text>
              )}
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Choose Files</Text>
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
            accessibilityLabel="Import folder address"
          >
            <View style={styles.optionIconBox}>
              <Text style={styles.optionIcon}>📁</Text>
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Import Folder Address</Text>
              <Text style={styles.optionSub}>
                Enter folder path to automatically import all videos inside it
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

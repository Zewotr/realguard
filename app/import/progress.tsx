import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Header, ProgressBar } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import {
  ImporterService,
  ImportProgress,
} from '../../src/features/importer/importerService';
import { useImportStore } from '../../src/features/importer/importStore';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function ImportProgressScreen() {
  const router = useRouter();
  const { pendingReviewItems, clearPendingItems, targetFolderName } = useImportStore();

  const [progress, setProgress] = useState<ImportProgress>({
    currentFileIndex: 1,
    totalFiles: pendingReviewItems.filter((i) => i.included).length,
    currentFileName: '',
    copiedBytes: 0,
    totalBytes: 0,
    overallRatio: 0,
  });

  const [isCompleted, setIsCompleted] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const isCancelledRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function runImport() {
      try {
        const db = await getDatabase();
        const repo = new MediaRepository(db);
        const service = new ImporterService(repo);

        let folderId: string | null = null;
        if (targetFolderName) {
          const existingFolders = await repo.getFolders();
          let folder = existingFolders.find(
            (f) => f.name.toLowerCase() === targetFolderName.toLowerCase()
          );
          if (!folder) {
            folder = await repo.createFolder({
              id: `folder_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              name: targetFolderName,
              parent_folder_id: null,
              origin: 'imported',
              sort_order: 0,
            });
          }
          folderId = folder.id;
        }

        const result = await service.executeImport(
          pendingReviewItems,
          (p) => {
            if (isMounted) setProgress(p);
          },
          () => isCancelledRef.current,
          { folderId }
        );

        if (isMounted) {
          setImportedCount(result.importedCount);
          setFailedCount(result.failedCount);
          setIsCompleted(true);
        }
      } catch (err) {
        console.error('Import execution error:', err);
        if (isMounted) setIsCompleted(true);
      }
    }

    runImport();

    return () => {
      isMounted = false;
    };
  }, [pendingReviewItems]);

  const handleDone = () => {
    clearPendingItems();
    router.replace('/(tabs)/library');
  };

  const handleCancel = () => {
    isCancelledRef.current = true;
    clearPendingItems();
    router.back();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title={isCompleted ? 'Import Completed' : 'Importing Media'}
        onBack={isCompleted ? handleDone : handleCancel}
      />

      <View style={styles.container}>
        {isCompleted ? (
          <Card variant="paper" style={styles.completedCard}>
            <View style={styles.checkIconBox}>
              <Text style={styles.checkIcon}>✓</Text>
            </View>
            <Text style={styles.completedTitle}>Import Finished</Text>
            <Text style={styles.completedSub}>
              {importedCount} video{importedCount === 1 ? '' : 's'} added to your
              private library.
              {failedCount > 0 ? ` (${failedCount} skipped as duplicate or error)` : ''}
            </Text>

            <Button
              title="Open In Library  →"
              onPress={handleDone}
              size="large"
              style={styles.doneBtn}
              fullWidth
            />
          </Card>
        ) : (
          <Card variant="paper" style={styles.progressCard}>
            <View style={styles.spinnerRow}>
              <ActivityIndicator size="small" color={colors.green} />
              <Text style={styles.streamingText}>
                Streaming to private storage (64 KB native buffer)
              </Text>
            </View>

            <Text style={styles.progressCount}>
              File {progress.currentFileIndex} of {progress.totalFiles}
            </Text>

            <Text style={styles.currentFilename} numberOfLines={1}>
              {progress.currentFileName || 'Preparing media stream...'}
            </Text>

            <ProgressBar
              progress={progress.overallRatio}
              color={colors.green}
              trackColor={colors.line}
              height={8}
              style={styles.progressBar}
            />

            <View style={styles.metaRow}>
              <Text style={styles.percentageText}>
                {Math.round(progress.overallRatio * 100)}%
              </Text>
              <Text style={styles.bytesText}>
                {(progress.copiedBytes / (1024 * 1024)).toFixed(1)} MB /{' '}
                {(progress.totalBytes / (1024 * 1024)).toFixed(1)} MB
              </Text>
            </View>

            <Button
              title="Cancel Import"
              onPress={handleCancel}
              variant="outline"
              size="medium"
              style={styles.cancelBtn}
            />
          </Card>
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
    padding: spacing.xl,
    justifyContent: 'center',
  },
  progressCard: {
    padding: spacing.xl,
  },
  spinnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  streamingText: {
    fontSize: typography.sizes.micro + 1,
    fontWeight: typography.weights.bold,
    color: colors.green,
    marginLeft: spacing.sm,
    letterSpacing: 0.5,
  },
  progressCount: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  currentFilename: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  progressBar: {
    marginVertical: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  percentageText: {
    fontSize: typography.sizes.h3,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  bytesText: {
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
  },
  cancelBtn: {
    marginTop: spacing.xl,
  },
  completedCard: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  checkIconBox: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  checkIcon: {
    fontSize: 28,
    color: colors.green,
    fontWeight: typography.weights.bold,
  },
  completedTitle: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  completedSub: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  doneBtn: {
    marginTop: spacing.sm,
  },
});


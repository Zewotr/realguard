import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { ImporterService } from '../../src/features/importer/importerService';
import { useImportStore } from '../../src/features/importer/importStore';
import { MediaRepository } from '../../src/repositories/mediaRepository';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function ImportHubScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const setPendingReviewItems = useImportStore((s) => s.setPendingReviewItems);

  const handleChooseFiles = async () => {
    setLoading(true);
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
          ReelGuard copies videos into isolated app storage. Original files are
          never modified or deleted.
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
            onPress={handleChooseFiles}
            disabled={loading}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Select folder"
          >
            <View style={styles.optionIconBox}>
              <Text style={styles.optionIcon}>📁</Text>
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Select Folder / Multiple Files</Text>
              <Text style={styles.optionSub}>
                Import a collection of episodes or movies at once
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
});

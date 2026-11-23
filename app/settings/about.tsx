import { useRouter } from 'expo-router';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header } from '../../src/components';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function AboutScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Help & About" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Hero */}
        <Card variant="paper" style={styles.card}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.brandLogo}
              resizeMode="cover"
            />
            <View style={styles.brandTitleBox}>
              <Text style={styles.appName}>RealGuard Movies</Text>
              <Text style={styles.appVersion}>Version 1.0.0 · Developed by Zewotr</Text>
            </View>
          </View>
          <Text style={styles.appDescription}>
            An intentional-viewing offline media player for Android. Designed to
            help you enjoy cinema and television deliberately without screen fatigue.
          </Text>
        </Card>

        {/* Supported Formats */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionTitle}>Supported Formats</Text>
          <Text style={styles.sectionBody}>
            • Containers: MP4, MKV, WebM, 3GP{'\n'}
            • Video Codecs: H.264 (AVC), H.265 (HEVC), VP8, VP9, AV1{'\n'}
            • Audio: AAC, MP3, Opus, FLAC
          </Text>
        </Card>

        {/* Transparent Boundaries & Limitations */}
        <Card variant="soft" style={styles.card}>
          <Text style={styles.boundaryTitle}>Honest Technical Boundaries</Text>
          <Text style={styles.boundaryBody}>
            1. ReelGuard controls video playback inside this application. It does
            not block other installed video apps or claim device-wide parental control.{'\n\n'}
            2. ReelGuard is not a YouTube downloader, torrent scraper, or DRM bypass tool.
            You supply your own legally downloaded or captured media files.{'\n\n'}
            3. All media is copied safely into private app storage and stays on your device.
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
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  brandLogo: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineDark,
    marginRight: spacing.md,
  },
  brandTitleBox: {
    flex: 1,
  },
  appName: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  appVersion: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
  },
  appDescription: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  sectionBody: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 20,
  },
  boundaryTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: spacing.xs,
  },
  boundaryBody: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 20,
  },
});


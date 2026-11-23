import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card } from '../../src/components';
import { getDatabase } from '../../src/db/database';
import { SettingsRepository } from '../../src/repositories/settingsRepository';
import { colors, radius, spacing, typography } from '../../src/theme';

interface GuideStep {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  highlights: string[];
  previewTag: string;
  previewTitle: string;
  previewDetail: string;
  previewColor: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'pointer-import',
    badge: '📂',
    title: 'Zero-Storage Pointer Library',
    subtitle: 'Point to your video folders without duplicating storage.',
    highlights: [
      'Select any folder or video files on your phone storage.',
      'Streams directly using pointers—0 MB duplicate storage used (like VLC/MX Player).',
      'Automatically skips short clips (< 20 mins) to keep your movie list clean.',
      'Auto-detects movie names, series titles, seasons, and episodes.',
    ],
    previewTag: 'POINTER IMPORT',
    previewTitle: 'Storage Saved: 100%',
    previewDetail: 'Folder: /storage/emulated/0/Movies (12 episodes fetched, 0 MB copied)',
    previewColor: colors.greenSoft,
  },
  {
    id: 'daily-budget',
    badge: '⏱️',
    title: '80-Minute Daily Allowance',
    subtitle: 'Intentional viewing boundaries to protect your time and sleep.',
    highlights: [
      'Watch 1 unique movie or 1 episode per daily window.',
      'Up to 80 minutes of active foreground viewing per day.',
      'If you reach 80 minutes mid-movie, playback halts and saves your exact second in SQLite.',
      'Redirects to Home with a clear banner showing when your next allowance resets.',
    ],
    previewTag: 'DAILY BUDGET',
    previewTitle: 'Active Watch Time: 80m Max',
    previewDetail: 'Mid-video halt: saved at 01:14:22 · Allowance resets at midnight',
    previewColor: colors.mint,
  },
  {
    id: 'sequential-locks',
    badge: '🔒',
    title: 'Sequence Locks & Unlocking',
    subtitle: 'Build discipline with sequential episode unlocking.',
    highlights: [
      'Series episodes are locked in order with high-visibility 🔒 badges.',
      'Today’s unlocked episode displays a green Play / Resume button with NEXT tag.',
      'After finishing today’s video, delete the file to unlock the next episode for tomorrow.',
      'Clear status badges: NEXT, WATCHED, WAITING, and LOCKED.',
    ],
    previewTag: 'DISCIPLINE LOCK',
    previewTitle: 'Next Episode Unlocks Tomorrow',
    previewDetail: 'Episode 1: [WATCHED] · Episode 2: [🔒 LOCKED until tomorrow / delete]',
    previewColor: '#eef4ff',
  },
  {
    id: 'flex-pass',
    badge: '🎟️',
    title: 'Monthly Flex Pass & Streaks',
    subtitle: 'Flexibility for movie nights and discipline rankings.',
    highlights: [
      'Get one 24-hour Flex Pass each calendar month.',
      'Bypasses the daily 80-minute and single-title limits for full movie marathons.',
      'Does not reset or disrupt your standard daily allowance.',
      'Earn XP for every intentional session and climb ranks from Novice to Master.',
    ],
    previewTag: 'FLEX PASS',
    previewTitle: '1 Pass Available This Month',
    previewDetail: '24-hour unlimited pass active · Unlocks full library playback',
    previewColor: colors.amberBg,
  },
  {
    id: 'media-player',
    badge: '🎬',
    title: 'Full-Featured Video Player',
    subtitle: 'All the player controls you expect with complete privacy.',
    highlights: [
      'Speed controls: 0.75x, 1.0x, 1.25x, 1.5x, and 2.0x.',
      'Screen rotation lock / toggle button for widescreen viewing.',
      'Subtitles, closed captions, and multiple audio track selector.',
      '100% offline: no accounts, no ads, no trackers, no internet required.',
    ],
    previewTag: 'INTEGRATED PLAYER',
    previewTitle: 'Private Local Decoding',
    previewDetail: 'Hardware video decoding · Audio tracks · Subtitles · Gesture controls',
    previewColor: colors.greenSoft,
  },
];

export default function GuideScreen() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [isAlreadyOnboarded, setIsAlreadyOnboarded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function checkStatus() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const done = await repo.isOnboardingCompleted();
        if (isMounted) setIsAlreadyOnboarded(done);
      } catch (e) {
        // fallback to false
      }
    }
    checkStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  const step = GUIDE_STEPS[currentStep];
  const isLastStep = currentStep === GUIDE_STEPS.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      if (isAlreadyOnboarded) {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)');
        }
      } else {
        router.push('/(onboarding)/rules');
      }
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    } else {
      if (router.canGoBack()) {
        router.back();
      } else if (isAlreadyOnboarded) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(onboarding)/welcome');
      }
    }
  };

  const handleSkipOrClose = () => {
    if (isAlreadyOnboarded) {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } else {
      router.push('/(onboarding)/rules');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.navButtonText}>← Back</Text>
        </Pressable>
        <Text style={styles.stepIndicator}>
          {currentStep + 1} of {GUIDE_STEPS.length}
        </Text>
        <Pressable
          onPress={handleSkipOrClose}
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel={isAlreadyOnboarded ? 'Close guide' : 'Skip guide'}
        >
          <Text style={styles.navButtonTextMuted}>
            {isAlreadyOnboarded ? 'Close' : 'Skip'}
          </Text>
        </Pressable>
      </View>

      {/* Progress Bars */}
      <View style={styles.progressContainer}>
        {GUIDE_STEPS.map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.progressBar,
              idx === currentStep && styles.progressBarActive,
              idx < currentStep && styles.progressBarCompleted,
            ]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Step Icon Badge */}
        <View style={styles.badgeContainer}>
          <Text style={styles.badgeText}>{step.badge}</Text>
        </View>

        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.subtitle}>{step.subtitle}</Text>

        {/* Feature Highlights Card */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.cardHeader}>WHAT YOU CAN DO</Text>
          {step.highlights.map((highlight, index) => (
            <View key={index} style={styles.highlightRow}>
              <View style={styles.bulletCircle}>
                <Text style={styles.bulletText}>✓</Text>
              </View>
              <Text style={styles.highlightText}>{highlight}</Text>
            </View>
          ))}
        </Card>

        {/* Realistic Feature Preview Box */}
        <View style={[styles.previewBox, { backgroundColor: step.previewColor }]}>
          <View style={styles.previewTagPill}>
            <Text style={styles.previewTagText}>{step.previewTag}</Text>
          </View>
          <Text style={styles.previewTitleText}>{step.previewTitle}</Text>
          <Text style={styles.previewDetailText}>{step.previewDetail}</Text>
        </View>

        {/* Step Selector Dots */}
        <View style={styles.dotsRow}>
          {GUIDE_STEPS.map((_, idx) => (
            <Pressable
              key={idx}
              onPress={() => setCurrentStep(idx)}
              style={[
                styles.dot,
                idx === currentStep && styles.dotActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Go to step ${idx + 1}`}
            />
          ))}
        </View>

        {/* Actions */}
        <View style={styles.ctaContainer}>
          <Button
            title={
              isLastStep
                ? isAlreadyOnboarded
                  ? 'Done (Back to Settings) ✓'
                  : 'Set up my viewing rules →'
                : 'Next feature →'
            }
            onPress={handleNext}
            size="large"
            fullWidth
          />
          {!isLastStep && !isAlreadyOnboarded && (
            <Pressable
              onPress={handleSkipOrClose}
              style={styles.skipLink}
              accessibilityRole="button"
            >
              <Text style={styles.skipLinkText}>
                I already know the rules, skip to setup
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  navButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
  },
  navButtonText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.green,
  },
  navButtonTextMuted: {
    fontSize: typography.sizes.body,
    color: colors.muted,
  },
  stepIndicator: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    letterSpacing: 0.5,
  },
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: colors.line,
    borderRadius: radius.full,
  },
  progressBarActive: {
    backgroundColor: colors.green,
  },
  progressBarCompleted: {
    backgroundColor: colors.greenDark,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    alignItems: 'center',
  },
  badgeContainer: {
    width: 68,
    height: 68,
    borderRadius: radius.xl,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.lg,
    borderWidth: 1,
    borderColor: '#cce6d6',
  },
  badgeText: {
    fontSize: 34,
  },
  title: {
    fontSize: 24,
    fontWeight: typography.weights.black,
    color: colors.ink,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  card: {
    width: '100%',
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  cardHeader: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
    marginBottom: spacing.md,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  bulletCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  bulletText: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: typography.weights.bold,
  },
  highlightText: {
    flex: 1,
    fontSize: typography.sizes.body,
    color: colors.ink,
    lineHeight: 20,
  },
  previewBox: {
    width: '100%',
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.line,
  },
  previewTagPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
    marginBottom: spacing.xs,
  },
  previewTagText: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    letterSpacing: 0.8,
  },
  previewTitleText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: 2,
  },
  previewDetailText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.line,
    minHeight: 24,
    minWidth: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.green,
  },
  ctaContainer: {
    width: '100%',
    marginTop: spacing.sm,
  },
  skipLink: {
    marginTop: spacing.md,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  skipLinkText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    textDecorationLine: 'underline',
  },
});


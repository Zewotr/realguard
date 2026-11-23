import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getDatabase } from '../src/db/database';
import { SettingsRepository } from '../src/repositories/settingsRepository';
import { colors, radius, spacing, typography } from '../src/theme';

export default function Index() {
  const [target, setTarget] = useState<string | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    let isMounted = true;

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    const minSplashDuration = 800; // ensures user sees logo smoothly
    const startTime = Date.now();

    async function checkInitialRoute() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const onboarded = await repo.isOnboardingCompleted();
        const nextRoute = onboarded ? '/(tabs)' : '/(onboarding)/welcome';

        const elapsed = Date.now() - startTime;
        const delay = Math.max(0, minSplashDuration - elapsed);

        setTimeout(() => {
          if (isMounted) {
            setTarget(nextRoute);
          }
        }, delay);
      } catch (e) {
        setTimeout(() => {
          if (isMounted) {
            setTarget('/(onboarding)/welcome');
          }
        }, minSplashDuration);
      }
    }

    checkInitialRoute();

    return () => {
      isMounted = false;
    };
  }, [fadeAnim]);

  if (!target) {
    return (
      <View style={styles.splashContainer}>
        <Animated.View style={[styles.contentBox, { opacity: fadeAnim }]}>
          <View style={styles.logoWrapper}>
            <Image
              source={require('../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.appTitle}>RealGuard Movies</Text>
          <Text style={styles.tagline}>
            Intentional Cinema · Focus Shield
          </Text>

          <View style={styles.loadingBarContainer}>
            <View style={styles.loadingBarGlow} />
          </View>
          <ActivityIndicator size="small" color="#167A59" style={styles.spinner} />
        </Animated.View>
      </View>
    );
  }

  return <Redirect href={target as any} />;
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#0a1410',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  contentBox: {
    alignItems: 'center',
    width: '100%',
  },
  logoWrapper: {
    width: 140,
    height: 140,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#1e382b',
    backgroundColor: '#12231b',
    shadowColor: '#167A59',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: spacing.lg,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  appTitle: {
    fontSize: 24,
    fontWeight: typography.weights.black,
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: typography.sizes.small,
    color: '#7f9c8f',
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
    textAlign: 'center',
  },
  loadingBarContainer: {
    width: 160,
    height: 4,
    backgroundColor: '#162820',
    borderRadius: radius.full,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  loadingBarGlow: {
    width: '70%',
    height: '100%',
    backgroundColor: '#167A59',
    borderRadius: radius.full,
  },
  spinner: {
    marginTop: spacing.md,
  },
});


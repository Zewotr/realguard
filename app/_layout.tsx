import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDatabase } from '../src/db/database';
import { SettingsRepository } from '../src/repositories/settingsRepository';
import { colors } from '../src/theme';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [isOnboarded, setIsOnboarded] = useState(false);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    async function checkAuthRouting() {
      try {
        const db = await getDatabase();
        const settingsRepo = new SettingsRepository(db);
        const onboarded = await settingsRepo.isOnboardingCompleted();

        if (!isMounted) return;

        setIsOnboarded(onboarded);
        setIsReady(true);

        const inOnboardingGroup = segments[0] === '(onboarding)';

        if (!onboarded && !inOnboardingGroup) {
          router.replace('/(onboarding)/welcome');
        } else if (onboarded && inOnboardingGroup) {
          router.replace('/(tabs)');
        }
      } catch (error) {
        console.error('Initialization error:', error);
        if (isMounted) {
          setIsReady(true);
        }
      }
    }

    checkAuthRouting();

    return () => {
      isMounted = false;
    };
  }, [segments, router]);

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.green} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          presentation: 'card',
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="pass"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="import/index"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="import/review"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="import/progress"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="library/movie/[id]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="library/series/[id]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="library/season/[id]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="library/folder/[id]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="history/index"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="history/blocked"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings/rules"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings/storage"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings/notifications"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings/privacy"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings/about"
          options={{ headerShown: false }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

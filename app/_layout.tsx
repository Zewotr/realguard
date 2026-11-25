import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '../src/theme';

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <SafeAreaView style={styles.errorContainer}>
      <Text style={styles.errorTitle}>Something went wrong</Text>
      <Text style={styles.errorMessage}>
        {error?.message || 'An unexpected error occurred during rendering.'}
      </Text>
      <Pressable onPress={retry} style={styles.retryButton}>
        <Text style={styles.retryText}>Reload ReelGuard</Text>
      </Pressable>
    </SafeAreaView>
  );
}

export default function RootLayout() {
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
          name="player/[mediaId]"
          options={{ headerShown: false, orientation: 'all' }}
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
        <Stack.Screen
          name="settings/developer"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings/donate"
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
  errorContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    padding: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: typography.sizes.h2,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    marginBottom: spacing.xl,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: colors.green,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryText: {
    color: '#ffffff',
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
  },
});

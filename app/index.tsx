import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { getDatabase } from '../src/db/database';
import { SettingsRepository } from '../src/repositories/settingsRepository';
import { colors } from '../src/theme';

export default function Index() {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function checkInitialRoute() {
      try {
        const db = await getDatabase();
        const repo = new SettingsRepository(db);
        const onboarded = await repo.isOnboardingCompleted();
        if (isMounted) {
          setTarget(onboarded ? '/(tabs)' : '/(onboarding)/welcome');
        }
      } catch (e) {
        if (isMounted) {
          setTarget('/(onboarding)/welcome');
        }
      }
    }

    checkInitialRoute();

    return () => {
      isMounted = false;
    };
  }, []);

  if (!target) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.green} />
      </View>
    );
  }

  return <Redirect href={target as any} />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
});


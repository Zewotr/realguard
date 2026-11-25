import { Stack } from 'expo-router';
import React from 'react';
import { colors } from '../../src/theme';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="rules" />
      <Stack.Screen name="timezone" />
      <Stack.Screen name="guide" />
    </Stack>
  );
}


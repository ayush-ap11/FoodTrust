import { Stack } from 'expo-router';
import React from 'react';
import { Colors } from '@/constants/tokens';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.white },
        animation: 'slide_from_right',
      }}
    />
  );
}

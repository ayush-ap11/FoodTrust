import { Tabs } from 'expo-router';
import React from 'react';
import { FloatingGlassTabBar } from '@/components/navigation/FloatingGlassTabBar';
import { useFoodTrust } from '@/hooks/useFoodTrust';

export default function MainTabsLayout() {
  const { t } = useFoodTrust();

  return (
    <Tabs
      tabBar={(props) => <FloatingGlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t.assessment.dashboard.tabs.home,
        }}
      />
      <Tabs.Screen
        name="assessment"
        options={{
          title: t.assessment.dashboard.tabs.assessment,
        }}
      />
      <Tabs.Screen
        name="documents"
        options={{
          title: t.assessment.dashboard.tabs.documents,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.assessment.dashboard.tabs.profile,
        }}
      />
    </Tabs>
  );
}

import { Tabs } from 'expo-router';
import { ClipboardCheck, FileText, Home, User } from 'lucide-react-native';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontFamily } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';

export default function MainTabsLayout() {
  const { t } = useFoodTrust();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.emerald,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarLabelStyle: {
          fontFamily: FontFamily.medium,
          fontSize: 11,
          marginBottom: 2,
        },
        tabBarStyle: {
          backgroundColor: Colors.white,
          borderTopWidth: 1,
          borderTopColor: Colors.border,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(6, insets.bottom),
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t.assessment.dashboard.tabs.home,
          tabBarIcon: ({ color, size }) => (
            <Home size={size - 2} color={color} strokeWidth={2.2} />
          ),
        }}
      />
      <Tabs.Screen
        name="assessment"
        options={{
          title: t.assessment.dashboard.tabs.assessment,
          tabBarIcon: ({ color, size }) => (
            <ClipboardCheck size={size - 2} color={color} strokeWidth={2.2} />
          ),
        }}
      />
      <Tabs.Screen
        name="documents"
        options={{
          title: t.assessment.dashboard.tabs.documents,
          tabBarIcon: ({ color, size }) => (
            <FileText size={size - 2} color={color} strokeWidth={2.2} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.assessment.dashboard.tabs.profile,
          tabBarIcon: ({ color, size }) => (
            <User size={size - 2} color={color} strokeWidth={2.2} />
          ),
        }}
      />
    </Tabs>
  );
}

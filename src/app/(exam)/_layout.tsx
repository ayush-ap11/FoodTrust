import { Stack } from 'expo-router';
import React from 'react';
import { Colors } from '@/constants/tokens';
import { ExamMonitoringProvider } from '@/hooks/useExamMonitoring';

export default function ExamLayout() {
  return (
    <ExamMonitoringProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.white },
          animation: 'slide_from_right',
        }}
      />
    </ExamMonitoringProvider>
  );
}

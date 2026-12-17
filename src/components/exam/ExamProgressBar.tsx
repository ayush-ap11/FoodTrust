import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface ExamProgressBarProps {
  answeredCount: number;
  totalQuestions: number;
  answeredLabel: string;
  syncStatusLabel?: string;
}

export function ExamProgressBar({
  answeredCount,
  totalQuestions,
  answeredLabel,
  syncStatusLabel,
}: ExamProgressBarProps) {
  const pct =
    totalQuestions > 0
      ? Math.min(100, Math.max(0, (answeredCount / totalQuestions) * 100))
      : 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <View style={styles.metaRow}>
        <AppText variant="caption" color={Colors.textSecondary} style={styles.metaText}>
          {answeredLabel}
        </AppText>
        {syncStatusLabel ? (
          <AppText variant="caption" color={Colors.textSecondary} style={styles.syncText}>
            {syncStatusLabel}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 5,
  },
  track: {
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  syncText: {
    fontSize: 11.5,
  },
});

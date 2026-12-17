import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { formatMessage } from '@/i18n';

export interface ExamPrepProgressProps {
  step: 1 | 2 | 3 | 4;
  total?: number;
  labelTemplate: string;
}

export function ExamPrepProgress({
  step,
  total = 4,
  labelTemplate,
}: ExamPrepProgressProps) {
  const pct = Math.min(100, Math.max(0, (step / total) * 100));

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <AppText variant="caption" color={Colors.textSecondary} style={styles.label}>
        {formatMessage(labelTemplate, { step, total })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
});

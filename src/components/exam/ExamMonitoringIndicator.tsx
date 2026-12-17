import { Mic, ShieldCheck, ShieldOff } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { isMicrophoneOperational } from '@/features/exam/monitoring/examMonitoringState';
import type { ExamMonitoringSnapshot } from '@/types/exam';

export interface ExamMonitoringIndicatorProps {
  snapshot: ExamMonitoringSnapshot;
  monitoredLabel: string;
  unmonitoredLabel: string;
  micActiveLabel: string;
  protectedLabel: string;
  onPressDevViewer?: () => void;
}

export function ExamMonitoringIndicator({
  snapshot,
  monitoredLabel,
  unmonitoredLabel,
  micActiveLabel,
  protectedLabel,
  onPressDevViewer,
}: ExamMonitoringIndicatorProps) {
  const isUnmonitored = snapshot.monitoringMode === 'UNMONITORED_PRACTICE';
  const micOk = isMicrophoneOperational(snapshot.microphoneStatus);
  const screenOk = snapshot.screenProtectionStatus === 'active';

  const content = (
    <View style={[styles.pill, isUnmonitored && styles.pillPractice]}>
      {isUnmonitored ? (
        <ShieldOff size={13} color={Colors.textSecondary} strokeWidth={2.2} />
      ) : (
        <ShieldCheck
          size={13}
          color={snapshot.state === 'ACTIVE' ? BrandPalette.emerald : Colors.warningText}
          strokeWidth={2.2}
        />
      )}
      <AppText
        variant="caption"
        color={isUnmonitored ? Colors.textSecondary : BrandPalette.primaryText}
        style={styles.text}
        numberOfLines={1}
      >
        {isUnmonitored ? unmonitoredLabel : monitoredLabel}
      </AppText>

      {!isUnmonitored && micOk ? (
        <View style={styles.chip}>
          <Mic size={11} color={BrandPalette.emerald} strokeWidth={2.2} />
          <AppText variant="caption" color={BrandPalette.emerald} style={styles.chipText}>
            {micActiveLabel}
          </AppText>
        </View>
      ) : null}

      {!isUnmonitored && screenOk ? (
        <View style={styles.chip}>
          <AppText variant="caption" color={BrandPalette.emerald} style={styles.chipText}>
            {protectedLabel}
          </AppText>
        </View>
      ) : null}
    </View>
  );

  if (__DEV__ && onPressDevViewer) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open monitoring event viewer"
        onPress={onPressDevViewer}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.18)',
  },
  pillPractice: {
    borderColor: 'rgba(20, 35, 30, 0.12)',
  },
  text: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  chipText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
  },
});

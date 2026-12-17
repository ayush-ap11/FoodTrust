import { Globe, LayoutGrid } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { ExamCountdownTimer } from './ExamCountdownTimer';
import { QuestionTimerBadge } from './QuestionTimerBadge';

export interface ExamPlayerHeaderProps {
  questionPositionLabel: string;
  examTimeLabel?: string;
  questionTimeLabel?: string;
  questionRemainingSeconds?: number;
  questionTotalSeconds?: number;
  questionWarningSeconds?: number;
  questionLocked?: boolean;
  expiresAtIso: string | null;
  serverOffsetMs: number;
  durationSeconds: number;
  frozen?: boolean;
  languageCodeLabel: string;
  onPressLanguage: () => void;
  onPressNavigator: () => void;
  onThirtySecondsRemaining?: () => void;
  onExpire?: () => void;
  navigatorAccessibilityLabel: string;
  languageAccessibilityLabel: string;
  reserveCameraSlot?: boolean;
}

export function ExamPlayerHeader({
  questionPositionLabel,
  examTimeLabel,
  questionTimeLabel,
  questionRemainingSeconds,
  questionTotalSeconds,
  questionWarningSeconds = 10,
  questionLocked = false,
  expiresAtIso,
  serverOffsetMs,
  durationSeconds,
  frozen = false,
  languageCodeLabel,
  onPressLanguage,
  onPressNavigator,
  onThirtySecondsRemaining,
  onExpire,
  navigatorAccessibilityLabel,
  languageAccessibilityLabel,
  reserveCameraSlot = false,
}: ExamPlayerHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={[styles.row, reserveCameraSlot && styles.rowWithCameraSlot]}>
        <AppText
          variant="label"
          color={BrandPalette.primaryText}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.qPos}
        >
          {questionPositionLabel}
        </AppText>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={languageAccessibilityLabel}
            onPress={onPressLanguage}
            style={styles.iconBtn}
          >
            <Globe size={15} color={BrandPalette.emerald} strokeWidth={2.2} />
            <AppText variant="caption" color={BrandPalette.primaryText} style={styles.langText}>
              {languageCodeLabel}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={navigatorAccessibilityLabel}
            onPress={onPressNavigator}
            style={styles.gridBtn}
          >
            <LayoutGrid size={16} color={BrandPalette.primaryText} strokeWidth={2.1} />
          </Pressable>

          {!reserveCameraSlot ? (
            <View style={styles.examTimerWrap}>
              {examTimeLabel ? (
                <AppText variant="caption" color={Colors.textSecondary} style={styles.examTimeLabel}>
                  {examTimeLabel}
                </AppText>
              ) : null}
              <ExamCountdownTimer
                expiresAtIso={expiresAtIso}
                serverOffsetMs={serverOffsetMs}
                durationSeconds={durationSeconds}
                frozen={frozen}
                onThirtySecondsRemaining={onThirtySecondsRemaining}
                onExpire={onExpire}
              />
            </View>
          ) : null}
        </View>
      </View>

      {reserveCameraSlot ? (
        <View style={[styles.timerRowMonitored, styles.rowWithCameraSlot]}>
          <View style={styles.examTimerWrap}>
            {examTimeLabel ? (
              <AppText variant="caption" color={Colors.textSecondary} style={styles.examTimeLabel}>
                {examTimeLabel}
              </AppText>
            ) : null}
            <ExamCountdownTimer
              expiresAtIso={expiresAtIso}
              serverOffsetMs={serverOffsetMs}
              durationSeconds={durationSeconds}
              frozen={frozen}
              onThirtySecondsRemaining={onThirtySecondsRemaining}
              onExpire={onExpire}
            />
          </View>

          {questionTimeLabel &&
          typeof questionRemainingSeconds === 'number' &&
          typeof questionTotalSeconds === 'number' ? (
            <QuestionTimerBadge
              label={questionTimeLabel}
              remainingSeconds={questionRemainingSeconds}
              totalSeconds={questionTotalSeconds}
              warningSeconds={questionWarningSeconds}
              locked={questionLocked || frozen}
            />
          ) : null}
        </View>
      ) : questionTimeLabel &&
      typeof questionRemainingSeconds === 'number' &&
      typeof questionTotalSeconds === 'number' ? (
        <View style={styles.subRow}>
          <QuestionTimerBadge
            label={questionTimeLabel}
            remainingSeconds={questionRemainingSeconds}
            totalSeconds={questionTotalSeconds}
            warningSeconds={questionWarningSeconds}
            locked={questionLocked || frozen}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
  },
  rowWithCameraSlot: {
    paddingRight: 86,
  },
  timerRowMonitored: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  examTimerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  examTimeLabel: {
    fontSize: 10.5,
    fontFamily: FontFamily.medium,
  },
  qPos: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    flexShrink: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.05)',
    minHeight: 34,
  },
  langText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
  gridBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 35, 30, 0.05)',
  },
});

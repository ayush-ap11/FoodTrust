import { Clock, Lock } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { getQuestionTimerUrgency } from '@/features/exam/examTimer';

export interface QuestionTimerBadgeProps {
  label: string;
  remainingSeconds: number;
  totalSeconds: number;
  warningSeconds?: number;
  locked?: boolean;
}

export function QuestionTimerBadge({
  label,
  remainingSeconds,
  totalSeconds,
  warningSeconds = 10,
  locked = false,
}: QuestionTimerBadgeProps) {
  const urgency = locked ? 'expired' : getQuestionTimerUrgency(remainingSeconds, warningSeconds);
  const ratio =
    totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;

  const size = 22;
  const stroke = 2.4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const ringColor =
    urgency === 'expired'
      ? Colors.disabledText
      : urgency === 'warning'
      ? Colors.error
      : BrandPalette.emerald;

  const bgStyle =
    urgency === 'expired'
      ? styles.bgExpired
      : urgency === 'warning'
      ? styles.bgWarning
      : styles.bgNormal;

  const textColor =
    urgency === 'expired'
      ? Colors.disabledText
      : urgency === 'warning'
      ? Colors.error
      : BrandPalette.primaryText;

  return (
    <View
      style={[styles.pill, bgStyle]}
      accessibilityLabel={`${label}: ${remainingSeconds}s`}
    >
      {locked ? (
        <Lock size={13} color={Colors.disabledText} strokeWidth={2.2} />
      ) : (
        <View style={styles.ringWrap}>
          <Svg width={size} height={size}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="rgba(20, 35, 30, 0.12)"
              strokeWidth={stroke}
              fill="none"
            />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={ringColor}
              strokeWidth={stroke}
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="none"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Clock size={9} color={ringColor} strokeWidth={2.3} />
          </View>
        </View>
      )}

      <View style={styles.textCol}>
        <AppText variant="caption" color={Colors.textSecondary} style={styles.caption}>
          {label}
        </AppText>
        <AppText variant="caption" color={textColor} style={styles.seconds}>
          {locked ? '00s' : `${String(Math.max(0, remainingSeconds)).padStart(2, '0')}s`}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  bgNormal: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderColor: 'rgba(20, 35, 30, 0.08)',
  },
  bgWarning: {
    backgroundColor: 'rgba(217, 119, 6, 0.08)',
    borderColor: 'rgba(220, 38, 38, 0.25)',
  },
  bgExpired: {
    backgroundColor: Colors.disabledSurface,
    borderColor: 'rgba(20, 35, 30, 0.08)',
  },
  ringWrap: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  caption: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
  },
  seconds: {
    fontSize: 12,
    fontFamily: FontFamily.semiBold,
    fontVariant: ['tabular-nums'],
  },
});

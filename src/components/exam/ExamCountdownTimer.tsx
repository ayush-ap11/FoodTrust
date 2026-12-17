import { Clock } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import {
  computeRemainingSeconds,
  formatCountdownMmSs,
  getTimerUrgencyLevel,
} from '@/features/exam/examTimer';

export interface ExamCountdownTimerProps {
  expiresAtIso: string | null;
  serverOffsetMs: number;
  durationSeconds: number;
  frozen?: boolean;
  onThirtySecondsRemaining?: () => void;
  onExpire?: () => void;
}

/**
 * Isolated countdown timer component so 1-second ticks do not re-render
 * the entire examination player screen.
 */
export function ExamCountdownTimer({
  expiresAtIso,
  serverOffsetMs,
  durationSeconds,
  frozen = false,
  onThirtySecondsRemaining,
  onExpire,
}: ExamCountdownTimerProps) {
  const startMonotonicRef = useRef<number | null>(null);
  const fired30Ref = useRef(false);
  const firedExpireRef = useRef(false);

  const [remaining, setRemaining] = useState<number>(() =>
    computeRemainingSeconds({
      expiresAtIso,
      serverOffsetMs,
      durationSeconds,
    })
  );

  useEffect(() => {
    if (frozen || !expiresAtIso) return;
    if (startMonotonicRef.current === null) {
      startMonotonicRef.current = Date.now();
    }

    const tick = () => {
      const startMs = startMonotonicRef.current ?? Date.now();
      const elapsedSec = Math.max(0, (Date.now() - startMs) / 1000);
      const next = computeRemainingSeconds({
        expiresAtIso,
        serverOffsetMs,
        durationSeconds,
        monotonicElapsedSeconds: elapsedSec,
      });
      setRemaining(next);

      if (next <= 30 && next > 0 && !fired30Ref.current) {
        fired30Ref.current = true;
        onThirtySecondsRemaining?.();
      }
      if (next <= 0 && !firedExpireRef.current) {
        firedExpireRef.current = true;
        onExpire?.();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [
    durationSeconds,
    expiresAtIso,
    frozen,
    onExpire,
    onThirtySecondsRemaining,
    serverOffsetMs,
  ]);

  const urgency = getTimerUrgencyLevel(remaining);
  const color =
    urgency === 'red' || urgency === 'critical'
      ? Colors.error
      : urgency === 'amber'
        ? Colors.warningText
        : BrandPalette.primaryText;

  const bgColor =
    urgency === 'red' || urgency === 'critical'
      ? Colors.errorSurface
      : urgency === 'amber'
        ? Colors.warningSurface
        : 'rgba(20, 35, 30, 0.05)';

  return (
    <View
      style={[styles.pill, { backgroundColor: bgColor }]}
      accessible
      accessibilityLabel={formatCountdownMmSs(remaining)}
    >
      <Clock size={14} color={color} strokeWidth={2.2} />
      <AppText variant="caption" style={[styles.timeText, { color }]}>
        {formatCountdownMmSs(remaining)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  timeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});

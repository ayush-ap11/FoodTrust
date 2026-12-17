import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { AppText } from './AppText';

export interface ProgressIndicatorProps {
  currentStep: number;
  totalSteps: number;
  label: string;
}

export function ProgressIndicator({
  currentStep,
  totalSteps,
  label,
}: ProgressIndicatorProps) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);

  const safeTotal = Math.max(1, totalSteps);
  const clampedStep = Math.max(0, Math.min(safeTotal, currentStep));
  const progress = Math.max(0, Math.min(1, clampedStep / safeTotal));
  const percent = Math.round(progress * 100);
  const animatedWidth = useSharedValue(0);

  useEffect(() => {
    if (trackWidth <= 0) return;
    const target = trackWidth * progress;
    if (reducedMotion) {
      animatedWidth.value = target;
    } else {
      animatedWidth.value = withTiming(target, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [animatedWidth, progress, reducedMotion, trackWidth]);

  const fillStyle = useAnimatedStyle(() => ({
    width: animatedWidth.value,
  }));

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: safeTotal, now: clampedStep }}
    >
      <View style={styles.labelRow}>
        <AppText
          variant="caption"
          color={Colors.textSecondary}
          style={styles.labelText}
        >
          {label}
        </AppText>
        <AppText
          variant="caption"
          color={BrandPalette.deepForest}
          style={styles.percentText}
        >
          {percent}%
        </AppText>
      </View>

      <View
        style={styles.track}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  labelText: {
    flex: 1,
    fontFamily: FontFamily.medium,
  },
  percentText: {
    fontFamily: FontFamily.semiBold,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
});

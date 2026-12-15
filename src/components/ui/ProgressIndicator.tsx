import { Check } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors, Motion, Radii, Spacing } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { AppText } from './AppText';

export interface ProgressIndicatorProps {
  currentStep: number; // 1-based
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
  const progress = Math.max(0, Math.min(1, currentStep / safeTotal));
  const animatedWidth = useSharedValue(0);

  useEffect(() => {
    if (trackWidth <= 0) return;
    const target = trackWidth * progress;
    if (reducedMotion) {
      animatedWidth.value = target;
    } else {
      animatedWidth.value = withTiming(target, {
        duration: Motion.progress,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [animatedWidth, progress, reducedMotion, trackWidth]);

  const fillStyle = useAnimatedStyle(() => ({
    width: animatedWidth.value,
  }));

  return (
    <View style={styles.container} accessible accessibilityLabel={label}>
      <View style={styles.labelRow}>
        <AppText variant="caption" color={Colors.textSecondary}>
          {label}
        </AppText>
        <View style={styles.dotsRow}>
          {Array.from({ length: safeTotal }, (_, i) => {
            const stepNum = i + 1;
            const isCompleted = stepNum < currentStep;
            const isCurrent = stepNum === currentStep;
            return (
              <View
                key={stepNum}
                style={[
                  styles.stepDot,
                  isCompleted && styles.stepDotDone,
                  isCurrent && styles.stepDotCurrent,
                ]}
              >
                {isCompleted ? (
                  <Check size={9} color={Colors.white} strokeWidth={3} />
                ) : null}
              </View>
            );
          })}
        </View>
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
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  stepDotCurrent: {
    borderColor: Colors.forestGreen,
    borderWidth: 2.5,
  },
  track: {
    height: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radii.pill,
    backgroundColor: Colors.emerald,
  },
});

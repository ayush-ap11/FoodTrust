import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BrandPalette, FontFamily } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { ONBOARDING_STEPS, getOnboardingStepIndex } from '@/utils/navigation';
import type { OnboardingStepKey } from '@/types/profile';

export interface OnboardingProgressBarProps {
  step: OnboardingStepKey;
  /** Fraction 0..1 within the current step (e.g. 0.5 for View A, 1.0 for View B) */
  subProgress?: number;
  label: string;
}

const MARKER_SIZE = 22;

/**
 * Single compact onboarding progress indicator:
 * Displays step label (e.g. "Step 1 of 6"), an animated emerald progress line,
 * and a mathematically aligned serving-cloche marker.
 */
export function OnboardingProgressBar({
  step,
  subProgress = 1,
  label,
}: OnboardingProgressBarProps) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);

  const totalSteps = ONBOARDING_STEPS.length;
  const stepIndex = getOnboardingStepIndex(step);
  const clampedSub = Math.max(0.15, Math.min(1, subProgress));
  const targetRatio = Math.max(
    0,
    Math.min(1, (stepIndex + clampedSub) / totalSteps)
  );

  const progressAnim = useSharedValue(targetRatio);

  useEffect(() => {
    if (reducedMotion) {
      progressAnim.value = targetRatio;
      return;
    }
    progressAnim.value = withTiming(targetRatio, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [progressAnim, reducedMotion, targetRatio]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== trackWidth) {
      setTrackWidth(w);
    }
  };

  const fillStyle = useAnimatedStyle(() => ({
    width: Math.max(0, trackWidth * progressAnim.value),
  }));

  const markerStyle = useAnimatedStyle(() => {
    const usable = Math.max(0, trackWidth - MARKER_SIZE);
    const x = Math.min(usable, Math.max(0, trackWidth * progressAnim.value - MARKER_SIZE / 2));
    return {
      transform: [{ translateX: x }],
    };
  });

  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{
        min: 0,
        max: totalSteps,
        now: Math.round((stepIndex + clampedSub) * 10) / 10,
      }}
    >
      <View style={styles.labelRow}>
        <Text style={styles.labelText}>{label}</Text>
      </View>

      <View style={styles.trackWrap} onLayout={handleLayout}>
        <View style={styles.trackBg} />
        {trackWidth > 0 ? (
          <>
            <Animated.View style={[styles.trackFill, fillStyle]} />
            <Animated.View style={[styles.markerWrap, markerStyle]}>
              <Svg width={MARKER_SIZE} height={MARKER_SIZE} viewBox="0 0 24 24" accessible={false}>
                <Circle cx="12" cy="12" r="11" fill={BrandPalette.emerald} />
                <Circle cx="12" cy="6.4" r="1.4" fill={BrandPalette.warmOrange} />
                <Path
                  d="M6.5 14.5C6.5 11.2 8.9 8.8 12 8.8C15.1 8.8 17.5 11.2 17.5 14.5H6.5Z"
                  fill={BrandPalette.white}
                />
                <Rect x="6" y="15.8" width="12" height="1.6" rx="0.8" fill={BrandPalette.white} />
              </Svg>
            </Animated.View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0.2,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  trackWrap: {
    width: '100%',
    height: MARKER_SIZE,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    width: '100%',
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 135, 95, 0.14)',
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    height: 5,
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  markerWrap: {
    position: 'absolute',
    left: 0,
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

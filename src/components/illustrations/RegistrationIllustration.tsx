import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors, Motion } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export type RegistrationIllustrationVariant =
  | 'registration'
  | 'fssai'
  | 'street_vendor'
  | 'training'
  | 'complete';

export function RegistrationIllustration({
  variant = 'registration',
}: {
  variant?: RegistrationIllustrationVariant;
}) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(variant === 'complete' && !reducedMotion ? 0.8 : 1);
  const opacity = useSharedValue(variant === 'complete' && !reducedMotion ? 0 : 1);

  useEffect(() => {
    if (variant !== 'complete' || reducedMotion) {
      scale.value = 1;
      opacity.value = 1;
      return;
    }
    opacity.value = withTiming(1, {
      duration: Motion.entrance,
      easing: Easing.out(Easing.cubic),
    });
    scale.value = withDelay(
      100,
      withSpring(1, { damping: 14, stiffness: 180 })
    );
  }, [opacity, reducedMotion, scale, variant]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.wrap, animStyle]}>
      <Svg width={96} height={76} viewBox="0 0 96 76" accessible={false}>
        <Rect
          x="4"
          y="6"
          width="88"
          height="64"
          rx="16"
          fill={Colors.softMint}
          stroke={Colors.border}
          strokeWidth="1.5"
        />

        {variant === 'registration' && (
          <>
            <Rect x="24" y="14" width="48" height="48" rx="7" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
            <Rect x="32" y="24" width="32" height="5" rx="2.5" fill={Colors.emerald} />
            <Rect x="32" y="34" width="24" height="4" rx="2" fill={Colors.borderStrong} />
            <Rect x="32" y="42" width="18" height="4" rx="2" fill={Colors.borderStrong} />
            <Circle cx="64" cy="48" r="10" fill={IllustrationColors.warmOrange} stroke={Colors.white} strokeWidth="2" />
            <Path d="M60 48.5L63 51.5L68.5 45.5" fill="none" stroke={Colors.white} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {variant === 'fssai' && (
          <>
            <Rect x="18" y="16" width="60" height="44" rx="7" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
            <Rect x="25" y="24" width="22" height="14" rx="4" fill={Colors.emerald} />
            <Path d="M31 31C33 27 38 27 40 31" fill="none" stroke={Colors.white} strokeWidth="2" strokeLinecap="round" />
            <Rect x="52" y="25" width="18" height="4" rx="2" fill={Colors.deepGreen} />
            <Rect x="52" y="32" width="14" height="3.5" rx="1.75" fill={Colors.borderStrong} />
            <Rect x="25" y="45" width="45" height="4.5" rx="2.25" fill={IllustrationColors.turmericYellow} />
          </>
        )}

        {variant === 'street_vendor' && (
          <>
            <Path d="M22 24H74L70 32H26L22 24Z" fill={Colors.emerald} stroke={Colors.deepGreen} strokeWidth="1.8" />
            <Rect x="26" y="32" width="44" height="20" rx="4" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="1.8" />
            <Circle cx="36" cy="56" r="5" fill={Colors.deepGreen} />
            <Circle cx="60" cy="56" r="5" fill={Colors.deepGreen} />
            <Circle cx="48" cy="42" r="5" fill={IllustrationColors.warmOrange} />
          </>
        )}

        {variant === 'training' && (
          <>
            <Rect x="20" y="18" width="56" height="38" rx="6" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
            <Rect x="28" y="26" width="28" height="4.5" rx="2" fill={Colors.deepGreen} />
            <Rect x="28" y="34" width="22" height="3.5" rx="1.75" fill={Colors.borderStrong} />
            <Circle cx="64" cy="40" r="8" fill={IllustrationColors.turmericYellow} stroke={Colors.deepGreen} strokeWidth="1.6" />
            <Path d="M60 47L58 59L64 55L70 59L68 47" fill={Colors.emerald} stroke={Colors.deepGreen} strokeWidth="1.4" strokeLinejoin="round" />
          </>
        )}

        {variant === 'complete' && (
          <>
            <Rect x="24" y="14" width="42" height="48" rx="7" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
            <Rect x="31" y="24" width="28" height="4.5" rx="2" fill={Colors.borderStrong} />
            <Rect x="31" y="33" width="22" height="4" rx="2" fill={Colors.borderStrong} />
            <Circle cx="64" cy="48" r="13" fill={Colors.emerald} stroke={Colors.white} strokeWidth="2.5" />
            <Path d="M58.5 48.5L62.5 52.5L70 44" fill="none" stroke={Colors.white} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

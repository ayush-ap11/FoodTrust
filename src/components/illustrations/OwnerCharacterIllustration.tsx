import React, { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedG = Animated.createAnimatedComponent(G);

export interface OwnerCharacterIllustrationProps {
  mode: 'about' | 'experience';
  size?: number;
  active?: boolean;
}

/**
 * Illustrated Indian food business owner character:
 * - 'about' mode: welcoming Indian shop owner in emerald apron with chai/stall prop
 *   and a short 450ms entrance + welcoming hand gesture that settles cleanly.
 * - 'experience' mode: compact professional owner with chef cap & clipboard.
 */
export const OwnerCharacterIllustration = memo(function OwnerCharacterIllustration({
  mode,
  size = 108,
  active = true,
}: OwnerCharacterIllustrationProps) {
  const reducedMotion = useReducedMotion();
  const shouldAnimate = !reducedMotion && active;

  const translateY = useSharedValue(shouldAnimate ? 10 : 0);
  const opacity = useSharedValue(shouldAnimate ? 0 : 1);
  const handRotate = useSharedValue(0);
  const accentScale = useSharedValue(shouldAnimate ? 0.7 : 1);

  useEffect(() => {
    if (!shouldAnimate) {
      translateY.value = 0;
      opacity.value = 1;
      handRotate.value = 0;
      accentScale.value = 1;
      return;
    }

    opacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    translateY.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });

    if (mode === 'about') {
      handRotate.value = withDelay(
        180,
        withSequence(
          withTiming(-12, { duration: 140, easing: Easing.out(Easing.quad) }),
          withTiming(6, { duration: 140, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 140, easing: Easing.out(Easing.cubic) })
        )
      );
    }

    accentScale.value = withDelay(
      200,
      withTiming(1, { duration: 240, easing: Easing.out(Easing.back(1.25)) })
    );

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(opacity);
      cancelAnimation(handRotate);
      cancelAnimation(accentScale);
    };
  }, [accentScale, handRotate, mode, opacity, shouldAnimate, translateY]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const handProps = useAnimatedProps(() => ({
    transform: [{ rotate: `${handRotate.value}deg` }],
  }));

  const accentProps = useAnimatedProps(() => ({
    transform: [{ scale: accentScale.value }],
  }));

  if (mode === 'experience') {
    return (
      <Animated.View style={[styles.wrap, { width: size, height: size }, containerStyle]}>
        <Svg width={size} height={size} viewBox="0 0 112 112" accessible={false}>
          <Circle cx="56" cy="56" r="50" fill="#EDF6F1" />
          <Ellipse cx="56" cy="98" rx="34" ry="4" fill="rgba(4, 61, 46, 0.08)" />

          {/* Shirt shoulders */}
          <Path
            d="M28 92C28 75 40 67 56 67C72 67 84 75 84 92H28Z"
            fill={BrandPalette.coconutWhite}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.8"
          />
          {/* Emerald apron */}
          <Path
            d="M39 70H73L76 92H36L39 70Z"
            fill={BrandPalette.emerald}
          />
          <Rect x="48" y="75" width="16" height="10" rx="2" fill="rgba(255,255,255,0.22)" />

          {/* Neck & Head */}
          <Rect x="50" y="57" width="12" height="12" rx="5" fill="#D5956B" />
          <Circle cx="56" cy="45" r="16" fill="#DDA076" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          {/* Facial features */}
          <Circle cx="50.5" cy="44" r="1.7" fill={BrandPalette.deepForest} />
          <Circle cx="61.5" cy="44" r="1.7" fill={BrandPalette.deepForest} />
          <Path d="M51 50.5C53 53 59 53 61 50.5" fill="none" stroke={BrandPalette.deepForest} strokeWidth="1.7" strokeLinecap="round" />

          {/* Chef / Hygiene cap */}
          <Path
            d="M40 37C37 37 35 34.5 35.5 31.5C36 29 38 27 40.5 26.8C42 23 48.5 20.5 56 20.5C63.5 20.5 70 23 71.5 26.8C74 27 76 29 76.5 31.5C77 34.5 75 37 72 37H40Z"
            fill={BrandPalette.white}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.6"
          />
          <Rect x="40" y="34" width="32" height="5" rx="2" fill={BrandPalette.emerald} />

          {/* Clipboard badge */}
          <AnimatedG animatedProps={accentProps} origin="82, 74">
            <Rect x="72" y="62" width="22" height="28" rx="4" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="1.5" />
            <Rect x="78" y="59" width="10" height="4.5" rx="2" fill={BrandPalette.warmOrange} />
            <Path d="M77 74L80 77L86 71" fill="none" stroke={BrandPalette.emerald} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </AnimatedG>
        </Svg>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.wrap, { width: size, height: size }, containerStyle]}>
      <Svg width={size} height={size} viewBox="0 0 112 112" accessible={false}>
        <Circle cx="56" cy="56" r="50" fill="#EDF6F1" />
        {/* Subtle awning stripe hint at top */}
        <Path
          d="M22 26C32 14 44 9 56 9C68 9 80 14 90 26H22Z"
          fill="rgba(0, 135, 95, 0.14)"
        />
        <Ellipse cx="56" cy="98" rx="35" ry="4" fill="rgba(4, 61, 46, 0.08)" />

        {/* Welcoming waving hand */}
        <AnimatedG animatedProps={handProps} origin="29, 76">
          <Path
            d="M32 76L21 63"
            stroke={BrandPalette.coconutWhite}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <Circle cx="19.5" cy="60.5" r="5.5" fill="#DDA076" stroke={BrandPalette.deepForest} strokeWidth="1.4" />
        </AnimatedG>

        {/* Clean shirt & shoulders */}
        <Path
          d="M28 92C28 75 40 67 56 67C72 67 84 75 84 92H28Z"
          fill={BrandPalette.coconutWhite}
          stroke={BrandPalette.deepForest}
          strokeWidth="1.8"
        />
        {/* Emerald apron */}
        <Path d="M39 70H73L76 92H36L39 70Z" fill={BrandPalette.emerald} />
        <Path d="M44 70V67M68 70V67" stroke={BrandPalette.emerald} strokeWidth="3" strokeLinecap="round" />

        {/* Neck & Head */}
        <Rect x="50" y="57" width="12" height="12" rx="5" fill="#D5956B" />
        <Circle cx="56" cy="45" r="16" fill="#DDA076" stroke={BrandPalette.deepForest} strokeWidth="1.6" />

        {/* Hair */}
        <Path
          d="M40 42C40 31.5 47 26.5 56 26.5C65 26.5 72 31.5 72 42C68 37.5 62 36 56 36C50 36 44 37.5 40 42Z"
          fill={BrandPalette.deepForest}
        />

        {/* Friendly eyes, brows & warm smile */}
        <Path d="M47.5 40.5H52M60 40.5H64.5" stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinecap="round" />
        <Circle cx="50" cy="44.5" r="1.7" fill={BrandPalette.deepForest} />
        <Circle cx="62" cy="44.5" r="1.7" fill={BrandPalette.deepForest} />
        <Path
          d="M50.5 50.5C52.8 53.2 59.2 53.2 61.5 50.5"
          fill="none"
          stroke={BrandPalette.deepForest}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Food prop: warm chai cup / serving accent */}
        <AnimatedG animatedProps={accentProps} origin="84, 78">
          <Path
            d="M75 74H91L89 87H77L75 74Z"
            fill={BrandPalette.warmOrange}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <Path
            d="M79 68C78 65 81 63 80 60M86 68C85 65 88 63 87 60"
            fill="none"
            stroke={BrandPalette.emerald}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </AnimatedG>
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

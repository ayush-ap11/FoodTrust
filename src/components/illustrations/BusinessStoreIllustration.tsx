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
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedG = Animated.createAnimatedComponent(G);

export interface BusinessStoreIllustrationProps {
  mode: 'store' | 'schedule';
  size?: number;
  active?: boolean;
}

/**
 * Custom SVG illustration for Business Details:
 * - 'store': Indian food storefront with awning, stainless-steel counter,
 *   food containers, greenery, and hanging shop sign (settles after 480ms).
 * - 'schedule': Calendar, analog clock, and small storefront reference.
 */
export const BusinessStoreIllustration = memo(function BusinessStoreIllustration({
  mode,
  size = 104,
  active = true,
}: BusinessStoreIllustrationProps) {
  const reducedMotion = useReducedMotion();
  const shouldAnimate = !reducedMotion && active;

  const containerOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const containerY = useSharedValue(shouldAnimate ? 8 : 0);
  const awningY = useSharedValue(shouldAnimate ? -4 : 0);
  const signRotate = useSharedValue(0);
  const sparkleScale = useSharedValue(shouldAnimate ? 0.5 : 1);

  useEffect(() => {
    if (!shouldAnimate) {
      containerOpacity.value = 1;
      containerY.value = 0;
      awningY.value = 0;
      signRotate.value = 0;
      sparkleScale.value = 1;
      return;
    }

    containerOpacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    containerY.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });
    awningY.value = withDelay(
      80,
      withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) })
    );
    signRotate.value = withDelay(
      180,
      withSequence(
        withTiming(-8, { duration: 130, easing: Easing.out(Easing.quad) }),
        withTiming(5, { duration: 130, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 120, easing: Easing.out(Easing.cubic) })
      )
    );
    sparkleScale.value = withDelay(
      220,
      withTiming(1, { duration: 220, easing: Easing.out(Easing.back(1.3)) })
    );

    return () => {
      cancelAnimation(containerOpacity);
      cancelAnimation(containerY);
      cancelAnimation(awningY);
      cancelAnimation(signRotate);
      cancelAnimation(sparkleScale);
    };
  }, [awningY, containerOpacity, containerY, mode, shouldAnimate, signRotate, sparkleScale]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ translateY: containerY.value }],
  }));

  const awningProps = useAnimatedProps(() => ({
    transform: [{ translateY: awningY.value }],
  }));

  const signProps = useAnimatedProps(() => ({
    transform: [{ rotate: `${signRotate.value}deg` }],
  }));

  const sparkleProps = useAnimatedProps(() => ({
    transform: [{ scale: sparkleScale.value }],
  }));

  if (mode === 'schedule') {
    return (
      <Animated.View style={[styles.wrap, { width: size, height: size }, containerStyle]}>
        <Svg width={size} height={size} viewBox="0 0 112 112" accessible={false}>
          <Circle cx="56" cy="56" r="50" fill="#F2F7F4" />
          <Ellipse cx="56" cy="96" rx="34" ry="4" fill="rgba(16, 39, 31, 0.08)" />

          {/* Calendar body */}
          <Rect
            x="22"
            y="28"
            width="52"
            height="54"
            rx="9"
            fill={BrandPalette.white}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.8"
          />
          <Path
            d="M22 37C22 32 26 28 31 28H65C70 28 74 32 74 37V43H22V37Z"
            fill={BrandPalette.emerald}
          />
          {/* Calendar rings */}
          <Rect x="34" y="23" width="4.5" height="9" rx="2.2" fill={BrandPalette.deepForest} />
          <Rect x="57.5" y="23" width="4.5" height="9" rx="2.2" fill={BrandPalette.deepForest} />
          {/* Calendar grid dots */}
          <Rect x="30" y="51" width="8" height="7" rx="2" fill="#E3ECE7" />
          <Rect x="44" y="51" width="8" height="7" rx="2" fill={BrandPalette.freshGreen} />
          <Rect x="58" y="51" width="8" height="7" rx="2" fill="#E3ECE7" />
          <Rect x="30" y="64" width="8" height="7" rx="2" fill="#E3ECE7" />
          <Rect x="44" y="64" width="8" height="7" rx="2" fill="#E3ECE7" />

          {/* Analog Clock overlapping bottom-right */}
          <AnimatedG animatedProps={sparkleProps} origin="74, 70">
            <Circle
              cx="74"
              cy="70"
              r="19"
              fill={BrandPalette.coconutWhite}
              stroke={BrandPalette.deepForest}
              strokeWidth="2"
            />
            <Circle cx="74" cy="70" r="15" fill={BrandPalette.white} />
            <Line
              x1="74"
              y1="70"
              x2="74"
              y2="60"
              stroke={BrandPalette.emerald}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <Line
              x1="74"
              y1="70"
              x2="81"
              y2="73"
              stroke={BrandPalette.warmOrange}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <Circle cx="74" cy="70" r="2.2" fill={BrandPalette.deepForest} />
          </AnimatedG>
        </Svg>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.wrap, { width: size, height: size }, containerStyle]}>
      <Svg width={size} height={size} viewBox="0 0 112 112" accessible={false}>
        <Circle cx="56" cy="56" r="50" fill="#F2F7F4" />
        <Ellipse cx="56" cy="97" rx="37" ry="4" fill="rgba(16, 39, 31, 0.08)" />

        {/* Storefront body */}
        <Rect
          x="22"
          y="38"
          width="68"
          height="54"
          rx="6"
          fill={BrandPalette.white}
          stroke={BrandPalette.deepForest}
          strokeWidth="1.8"
        />

        {/* Stainless-steel serving counter */}
        <Rect
          x="18"
          y="64"
          width="76"
          height="8"
          rx="3"
          fill="#E3EAE6"
          stroke={BrandPalette.deepForest}
          strokeWidth="1.6"
        />

        {/* Warm wood lower counter */}
        <Rect x="24" y="72" width="64" height="19" fill={BrandPalette.emerald} />
        <Rect x="32" y="77" width="48" height="9" rx="2.5" fill={BrandPalette.deepForest} opacity={0.35} />

        {/* Small food containers on counter */}
        <Rect x="31" y="55" width="14" height="9" rx="2.5" fill={BrandPalette.warmOrange} />
        <Circle cx="58" cy="59" r="5" fill={BrandPalette.tomatoRed} />
        <Circle cx="67" cy="60" r="4.5" fill={BrandPalette.turmericYellow} />

        {/* Subtle greenery pot */}
        <Path d="M77 64L79 56H86L88 64H77Z" fill={BrandPalette.naturalWood} />
        <Circle cx="82.5" cy="53" r="4.5" fill={BrandPalette.freshGreen} />

        {/* Hanging shop sign */}
        <AnimatedG animatedProps={signProps} origin="44, 42">
          <Line x1="44" y1="40" x2="44" y2="46" stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Rect x="34" y="45" width="20" height="8" rx="2.5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
        </AnimatedG>

        {/* Striped shop awning */}
        <AnimatedG animatedProps={awningProps}>
          <Path
            d="M18 38L23 23H89L94 38H18Z"
            fill={BrandPalette.emerald}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <Path d="M34 23L31 38H41L43 23H34Z" fill={BrandPalette.white} />
          <Path d="M52 23L51 38H61L60 23H52Z" fill={BrandPalette.white} />
          <Path d="M70 23L71 38H81L78 23H70Z" fill={BrandPalette.white} />
          <Rect x="17" y="36" width="78" height="4.5" rx="2.2" fill={BrandPalette.deepForest} />
        </AnimatedG>

        {/* Subtle sparkle */}
        <AnimatedG animatedProps={sparkleProps} origin="90, 22">
          <Path
            d="M90 15L91.6 20.4L97 22L91.6 23.6L90 29L88.4 23.6L83 22L88.4 20.4L90 15Z"
            fill={BrandPalette.warmOrange}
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

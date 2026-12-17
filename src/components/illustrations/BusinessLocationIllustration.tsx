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
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface BusinessLocationIllustrationProps {
  size?: number;
  active?: boolean;
  completed?: boolean;
}

/**
 * Compact Indian storefront + curved road + dropping location pin illustration.
 * Settles into a static state after ~550ms.
 */
export const BusinessLocationIllustration = memo(function BusinessLocationIllustration({
  size = 104,
  active = true,
  completed = false,
}: BusinessLocationIllustrationProps) {
  const reducedMotion = useReducedMotion();
  const shouldAnimate = !reducedMotion && active;

  const storeOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const storeY = useSharedValue(shouldAnimate ? 6 : 0);
  const pinY = useSharedValue(shouldAnimate ? -12 : 0);
  const pinOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      storeOpacity.value = 1;
      storeY.value = 0;
      pinY.value = 0;
      pinOpacity.value = 1;
      pulseScale.value = 1;
      pulseOpacity.value = 0;
      return;
    }

    storeOpacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    storeY.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });

    pinOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) })
    );
    pinY.value = withDelay(
      140,
      withTiming(0, { duration: 280, easing: Easing.out(Easing.back(1.2)) })
    );

    pulseOpacity.value = withDelay(
      360,
      withSequence(
        withTiming(0.45, { duration: 140 }),
        withTiming(0, { duration: 220 })
      )
    );
    pulseScale.value = withDelay(
      360,
      withTiming(1.55, { duration: 360, easing: Easing.out(Easing.cubic) })
    );

    return () => {
      cancelAnimation(storeOpacity);
      cancelAnimation(storeY);
      cancelAnimation(pinY);
      cancelAnimation(pinOpacity);
      cancelAnimation(pulseScale);
      cancelAnimation(pulseOpacity);
    };
  }, [
    pinOpacity,
    pinY,
    pulseOpacity,
    pulseScale,
    shouldAnimate,
    storeOpacity,
    storeY,
  ]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: storeOpacity.value,
    transform: [{ translateY: storeY.value }],
  }));

  const pinProps = useAnimatedProps(() => ({
    opacity: pinOpacity.value,
    transform: [{ translateY: pinY.value }],
  }));

  const pulseProps = useAnimatedProps(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scale: pulseScale.value }],
  }));

  return (
    <Animated.View style={[styles.wrap, { width: size, height: size }, containerStyle]}>
      <Svg width={size} height={size} viewBox="0 0 112 112" accessible={false}>
        <Circle cx="56" cy="56" r="50" fill="#F2F7F4" />

        {/* Curved road */}
        <Path
          d="M16 84C36 74 72 74 96 86"
          fill="none"
          stroke="#DCE5E0"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <Path
          d="M22 84C40 76 70 76 90 85"
          fill="none"
          stroke={BrandPalette.white}
          strokeWidth="1.6"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />

        {/* Minimal background building */}
        <Rect x="22" y="34" width="22" height="40" rx="4" fill="#E3ECE7" />
        <Rect x="27" y="41" width="5" height="5" rx="1" fill={BrandPalette.white} />
        <Rect x="34" y="41" width="5" height="5" rx="1" fill={BrandPalette.white} />

        {/* Small tree */}
        <Rect x="81" y="59" width="3.5" height="14" rx="1.5" fill={BrandPalette.naturalWood} />
        <Circle cx="82.8" cy="54" r="8.5" fill={BrandPalette.freshGreen} />

        {/* Miniature Indian storefront */}
        <Rect
          x="36"
          y="45"
          width="38"
          height="29"
          rx="4"
          fill={BrandPalette.white}
          stroke={BrandPalette.deepForest}
          strokeWidth="1.6"
        />
        <Path
          d="M33 45L37 35H73L77 45H33Z"
          fill={BrandPalette.emerald}
          stroke={BrandPalette.deepForest}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <Path d="M44 35L42 45H49L50 35H44ZM59 35L60 45H67L65 35H59Z" fill={BrandPalette.white} />
        <Rect x="44" y="56" width="10" height="18" rx="2" fill={BrandPalette.emerald} />
        <Rect x="58" y="54" width="10" height="8" rx="2" fill={BrandPalette.warmOrange} />

        {/* Single subtle pulse ring */}
        <AnimatedCircle
          cx="72"
          cy="38"
          r="10"
          fill="none"
          stroke={BrandPalette.emerald}
          strokeWidth="2"
          origin="72, 38"
          animatedProps={pulseProps}
        />

        {/* Dropping Location Pin */}
        <AnimatedG animatedProps={pinProps}>
          <Ellipse cx="72" cy="40" rx="6" ry="2.2" fill="rgba(16,39,31,0.14)" />
          <Path
            d="M72 14C65.4 14 60 19.4 60 26C60 34.4 72 40 72 40C72 40 84 34.4 84 26C84 19.4 78.6 14 72 14Z"
            fill={completed ? BrandPalette.freshGreen : BrandPalette.tomatoRed}
            stroke={BrandPalette.white}
            strokeWidth="2"
          />
          {completed ? (
            <Path
              d="M67.5 25.5L70.5 28.5L76.5 22.5"
              fill="none"
              stroke={BrandPalette.white}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <Circle cx="72" cy="25.5" r="4" fill={BrandPalette.white} />
          )}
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

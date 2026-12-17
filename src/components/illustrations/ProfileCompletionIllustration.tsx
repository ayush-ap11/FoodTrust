import React, { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);

export interface ProfileCompletionIllustrationProps {
  size?: number;
}

/**
 * Pure-white background profile completion illustration:
 * Storefront + completed profile card + drawing emerald checkmark + subtle accents.
 * Settles after ~750ms without looping.
 */
export const ProfileCompletionIllustration = memo(
  function ProfileCompletionIllustration({ size = 148 }: ProfileCompletionIllustrationProps) {
    const reducedMotion = useReducedMotion();

    const storeOpacity = useSharedValue(reducedMotion ? 1 : 0);
    const cardY = useSharedValue(reducedMotion ? 0 : 10);
    const cardOpacity = useSharedValue(reducedMotion ? 1 : 0);
    const checkProgress = useSharedValue(reducedMotion ? 1 : 0);
    const accentScale = useSharedValue(reducedMotion ? 1 : 0.4);
    const accentOpacity = useSharedValue(reducedMotion ? 1 : 0);

    useEffect(() => {
      if (reducedMotion) {
        storeOpacity.value = 1;
        cardY.value = 0;
        cardOpacity.value = 1;
        checkProgress.value = 1;
        accentScale.value = 1;
        accentOpacity.value = 1;
        return;
      }

      storeOpacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
      cardOpacity.value = withDelay(
        140,
        withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) })
      );
      cardY.value = withDelay(
        140,
        withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) })
      );
      checkProgress.value = withDelay(
        340,
        withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) })
      );
      accentOpacity.value = withDelay(
        520,
        withTiming(1, { duration: 200 })
      );
      accentScale.value = withDelay(
        520,
        withTiming(1, { duration: 240, easing: Easing.out(Easing.back(1.3)) })
      );

      return () => {
        cancelAnimation(storeOpacity);
        cancelAnimation(cardY);
        cancelAnimation(cardOpacity);
        cancelAnimation(checkProgress);
        cancelAnimation(accentScale);
        cancelAnimation(accentOpacity);
      };
    }, [
      accentOpacity,
      accentScale,
      cardOpacity,
      cardY,
      checkProgress,
      reducedMotion,
      storeOpacity,
    ]);

    const wrapStyle = useAnimatedStyle(() => ({
      opacity: storeOpacity.value,
    }));

    const cardProps = useAnimatedProps(() => ({
      opacity: cardOpacity.value,
      transform: [{ translateY: cardY.value }],
    }));

    const checkProps = useAnimatedProps(() => ({
      strokeDashoffset: 36 * (1 - checkProgress.value),
    }));

    const accentProps = useAnimatedProps(() => ({
      opacity: accentOpacity.value,
      transform: [{ scale: accentScale.value }],
    }));

    return (
      <Animated.View style={[styles.wrap, { width: size, height: size }, wrapStyle]}>
        <Svg width={size} height={size} viewBox="0 0 148 148" accessible={false}>
          <Circle cx="74" cy="74" r="62" fill="#F4F9F6" />
          <Ellipse cx="74" cy="126" rx="44" ry="5" fill="rgba(16,39,31,0.08)" />

          {/* Small Indian storefront in background */}
          <Rect x="28" y="60" width="52" height="44" rx="5" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Path d="M24 60L30 46H78L84 60H24Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinejoin="round" />
          <Path d="M39 46L37 60H47L48 46H39ZM59 46L60 60H70L68 46H59Z" fill={BrandPalette.white} />
          <Rect x="38" y="76" width="14" height="28" rx="2.5" fill={BrandPalette.emerald} />

          {/* Completed profile card */}
          <AnimatedG animatedProps={cardProps}>
            <Rect
              x="66"
              y="48"
              width="54"
              height="68"
              rx="10"
              fill={BrandPalette.white}
              stroke={BrandPalette.deepForest}
              strokeWidth="1.8"
            />
            <Rect x="76" y="60" width="34" height="6" rx="3" fill="#D5E5DC" />
            <Rect x="76" y="72" width="26" height="5" rx="2.5" fill="#E5EFE9" />
            <Rect x="76" y="83" width="30" height="5" rx="2.5" fill="#E5EFE9" />

            {/* Emerald checkmark badge */}
            <Circle cx="110" cy="104" r="18" fill={BrandPalette.emerald} stroke={BrandPalette.white} strokeWidth="3" />
            <AnimatedPath
              d="M101.5 104.5L107.2 110.2L119 98"
              fill="none"
              stroke={BrandPalette.white}
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="36"
              animatedProps={checkProps}
            />
          </AnimatedG>

          {/* Subtle celebratory accents */}
          <AnimatedG animatedProps={accentProps} origin="74, 34">
            <Path
              d="M108 28L110 34L116 36L110 38L108 44L106 38L100 36L106 34L108 28Z"
              fill={BrandPalette.warmOrange}
            />
            <Circle cx="34" cy="34" r="4" fill={BrandPalette.freshGreen} />
            <Path
              d="M126 62C131 62 134 65 134 70C129 70 126 67 126 62Z"
              fill={BrandPalette.freshGreen}
            />
          </AnimatedG>
        </Svg>
      </Animated.View>
    );
  }
);

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

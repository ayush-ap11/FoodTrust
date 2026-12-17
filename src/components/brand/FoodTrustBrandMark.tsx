import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { BrandPalette, FontFamily, RefinedMotion } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);

export interface FoodTrustBrandMarkProps {
  size?: number;
  variant?: 'onLight' | 'onDark';
  showWordmark?: boolean;
  wordmarkSize?: number;
  animated?: boolean;
  horizontal?: boolean;
}

/**
 * Original FoodTrust vector brand mark:
 * Combines a serving cloche dome, a protective checkmark, and a fresh leaf accent.
 * Designed to stay crisp from 24px to 128px.
 */
export function FoodTrustBrandMark({
  size = 64,
  variant = 'onLight',
  showWordmark = false,
  wordmarkSize = 28,
  animated = false,
  horizontal = false,
}: FoodTrustBrandMarkProps) {
  const reducedMotion = useReducedMotion();
  const shouldAnimate = animated && !reducedMotion;

  // Stage 1: Container scale & fade
  const containerScale = useSharedValue(shouldAnimate ? 0.88 : 1);
  const containerOpacity = useSharedValue(shouldAnimate ? 0 : 1);

  // Stage 2: Cloche settles into position
  const clocheTranslateY = useSharedValue(shouldAnimate ? 6 : 0);

  // Stage 3: Protective checkmark draws naturally
  const checkProgress = useSharedValue(shouldAnimate ? 0 : 1);

  // Stage 4: Wordmark appears
  const wordmarkOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const wordmarkTranslateY = useSharedValue(shouldAnimate ? 6 : 0);

  useEffect(() => {
    if (!shouldAnimate) {
      containerScale.value = 1;
      containerOpacity.value = 1;
      clocheTranslateY.value = 0;
      checkProgress.value = 1;
      wordmarkOpacity.value = 1;
      wordmarkTranslateY.value = 0;
      return;
    }

    // Stage 1 (0–280ms)
    containerOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    containerScale.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.back(1.2)) });

    // Stage 2 (120–420ms)
    clocheTranslateY.value = withDelay(
      120,
      withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) })
    );

    // Stage 3 (340–660ms)
    checkProgress.value = withDelay(
      340,
      withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) })
    );

    // Stage 4 (580–880ms)
    wordmarkOpacity.value = withDelay(
      560,
      withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) })
    );
    wordmarkTranslateY.value = withDelay(
      560,
      withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) })
    );

    return () => {
      cancelAnimation(containerScale);
      cancelAnimation(containerOpacity);
      cancelAnimation(clocheTranslateY);
      cancelAnimation(checkProgress);
      cancelAnimation(wordmarkOpacity);
      cancelAnimation(wordmarkTranslateY);
    };
  }, [
    checkProgress,
    clocheTranslateY,
    containerOpacity,
    containerScale,
    shouldAnimate,
    wordmarkOpacity,
    wordmarkTranslateY,
  ]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const clocheProps = useAnimatedProps(() => ({
    transform: [{ translateY: clocheTranslateY.value }],
  }));

  const checkProps = useAnimatedProps(() => ({
    strokeDashoffset: 30 * (1 - checkProgress.value),
    opacity: checkProgress.value,
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOpacity.value,
    transform: [{ translateY: wordmarkTranslateY.value }],
  }));

  const isDark = variant === 'onDark';
  const badgeFill = isDark ? 'rgba(255, 255, 255, 0.14)' : BrandPalette.emerald;
  const badgeStroke = isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.25)';
  const clocheFill = BrandPalette.white;
  const checkColor = isDark ? BrandPalette.deepForest : BrandPalette.emerald;
  const wordmarkColor = isDark ? BrandPalette.white : BrandPalette.primaryText;
  const wordmarkAccent = isDark ? BrandPalette.freshGreen : BrandPalette.emerald;

  return (
    <View style={[styles.root, horizontal && styles.horizontal]}>
      <Animated.View style={containerStyle}>
        <Svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          accessibilityLabel="FoodTrust"
          accessible={!showWordmark}
        >
          {/* Rounded squircle brand container */}
          <Rect
            x="2"
            y="2"
            width="60"
            height="60"
            rx="18"
            fill={badgeFill}
            stroke={badgeStroke}
            strokeWidth="1.5"
          />

          <AnimatedG animatedProps={clocheProps}>
            {/* Warm orange cloche finial */}
            <Circle cx="32" cy="14.5" r="3.6" fill={BrandPalette.warmOrange} />

            {/* Serving cloche dome */}
            <Path
              d="M12 40.5C12 28.6 20.9 19.5 32 19.5C43.1 19.5 52 28.6 52 40.5H12Z"
              fill={clocheFill}
            />

            {/* Serving plate base */}
            <Rect x="10" y="44" width="44" height="4" rx="2" fill={clocheFill} />

            {/* Fresh leaf accent nestled at upper right of dome */}
            <Path
              d="M44.5 14C48.5 14 51.5 16.5 51.5 20.5C47.5 20.5 44.5 18 44.5 14Z"
              fill={BrandPalette.freshGreen}
            />
          </AnimatedG>

          {/* Protective checkmark inside the cloche */}
          <AnimatedPath
            d="M23.5 31.5L29.5 37L41 25.5"
            fill="none"
            stroke={checkColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="30"
            animatedProps={checkProps}
          />
        </Svg>
      </Animated.View>

      {showWordmark ? (
        <Animated.View style={wordmarkStyle}>
          <Text
            style={[
              styles.wordmark,
              {
                fontSize: wordmarkSize,
                lineHeight: Math.round(wordmarkSize * 1.24),
                color: wordmarkColor,
              },
            ]}
          >
            Food<Text style={{ color: wordmarkAccent }}>Trust</Text>
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  horizontal: {
    flexDirection: 'row',
    gap: 10,
  },
  wordmark: {
    fontFamily: FontFamily.bold,
    letterSpacing: -0.65,
    includeFontPadding: false,
  },
});

export const SPLASH_ANIMATION_DURATION_MS = RefinedMotion.splashTotal;

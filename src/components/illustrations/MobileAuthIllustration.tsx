import React, { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { FloatingFoodElement } from '@/components/motion/MotionPrimitives';
import { BrandPalette } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MintLeafSvg, SparkleSvg } from './FoodDecorations';

export interface MobileAuthIllustrationProps {
  height?: number;
  active?: boolean;
}

/**
 * Custom vector illustration for Mobile Login:
 * Modern smartphone, floating message bubble, emerald verification shield,
 * and subtle FoodTrust mint leaf accent.
 */
export const MobileAuthIllustration = memo(function MobileAuthIllustration({
  height = 148,
  active = true,
}: MobileAuthIllustrationProps) {
  const reducedMotion = useReducedMotion();

  const phoneScale = useSharedValue(reducedMotion ? 1 : 0.92);
  const phoneOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const bubbleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const bubbleY = useSharedValue(reducedMotion ? 0 : 8);
  const shieldScale = useSharedValue(reducedMotion ? 1 : 0.7);
  const shieldOpacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      phoneScale.value = 1;
      phoneOpacity.value = 1;
      bubbleOpacity.value = 1;
      bubbleY.value = 0;
      shieldScale.value = 1;
      shieldOpacity.value = 1;
      return;
    }

    phoneOpacity.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
    phoneScale.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });

    bubbleOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })
    );
    bubbleY.value = withDelay(
      140,
      withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) })
    );

    shieldOpacity.value = withDelay(
      240,
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) })
    );
    shieldScale.value = withDelay(
      240,
      withTiming(1, { duration: 300, easing: Easing.out(Easing.back(1.3)) })
    );

    return () => {
      cancelAnimation(phoneScale);
      cancelAnimation(phoneOpacity);
      cancelAnimation(bubbleOpacity);
      cancelAnimation(bubbleY);
      cancelAnimation(shieldScale);
      cancelAnimation(shieldOpacity);
    };
  }, [
    bubbleOpacity,
    bubbleY,
    phoneOpacity,
    phoneScale,
    reducedMotion,
    shieldOpacity,
    shieldScale,
  ]);

  const phoneStyle = useAnimatedStyle(() => ({
    opacity: phoneOpacity.value,
    transform: [{ scale: phoneScale.value }],
  }));

  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: bubbleOpacity.value,
    transform: [{ translateY: bubbleY.value }],
  }));

  const shieldStyle = useAnimatedStyle(() => ({
    opacity: shieldOpacity.value,
    transform: [{ scale: shieldScale.value }],
  }));

  const scale = height / 148;
  const svgW = Math.round(196 * scale);
  const svgH = Math.round(148 * scale);

  return (
    <View style={[styles.root, { height: svgH }]}>
      <View style={[styles.stage, { width: svgW, height: svgH }]}>
        {/* Subtle decorative food elements */}
        <FloatingFoodElement
          active={active}
          amplitude={3}
          rotateDeg={4}
          duration={2800}
          style={styles.leafPos}
        >
          <MintLeafSvg size={Math.round(22 * scale)} />
        </FloatingFoodElement>

        <FloatingFoodElement
          active={active}
          amplitude={2.5}
          rotateDeg={6}
          duration={2500}
          delay={350}
          style={styles.sparklePos}
        >
          <SparkleSvg size={Math.round(15 * scale)} />
        </FloatingFoodElement>

        {/* Primary Smartphone SVG */}
        <Animated.View style={[styles.layer, phoneStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 148" accessible={false}>
            <Defs>
              <SvgLinearGradient id="screenGrad" x1="0" y1="0" x2="0.2" y2="1">
                <Stop offset="0" stopColor="#F5FBF8" />
                <Stop offset="1" stopColor="#DCF0E6" />
              </SvgLinearGradient>
            </Defs>

            {/* Soft ground shadow */}
            <Ellipse cx="96" cy="138" rx="54" ry="5.5" fill="rgba(4, 61, 46, 0.10)" />

            {/* Phone outer chassis */}
            <Rect
              x="56"
              y="10"
              width="76"
              height="124"
              rx="17"
              fill={BrandPalette.deepForest}
            />
            {/* Inner subtle rim */}
            <Rect
              x="58.5"
              y="12.5"
              width="71"
              height="119"
              rx="15"
              fill="none"
              stroke="rgba(255, 255, 255, 0.14)"
              strokeWidth="1"
            />
            {/* Screen */}
            <Rect x="62" y="16" width="64" height="112" rx="12.5" fill="url(#screenGrad)" />

            {/* Dynamic speaker pill */}
            <Rect x="83" y="20.5" width="22" height="4.5" rx="2.25" fill={BrandPalette.deepForest} />

            {/* Mini FoodTrust stall icon on screen */}
            <Rect x="72" y="42" width="44" height="28" rx="6" fill={BrandPalette.white} />
            <Path
              d="M70 42H118L114 33H74L70 42Z"
              fill={BrandPalette.warmOrange}
            />
            <Path
              d="M70 42H118V45.5C118 47.5 114.5 49 110 49C105.5 49 102 47.5 102 45.5C102 47.5 98.5 49 94 49C89.5 49 86 47.5 86 45.5C86 47.5 82.5 49 78 49C73.5 49 70 47.5 70 45.5V42Z"
              fill={BrandPalette.carrotOrange}
            />
            <Rect x="79" y="55" width="12" height="15" rx="2" fill={BrandPalette.emerald} />
            <Rect x="96" y="55" width="13" height="9" rx="2" fill={BrandPalette.freshGreen} />

            {/* Clean UI lines on phone screen */}
            <Rect x="73" y="81" width="42" height="6" rx="3" fill="rgba(0, 135, 95, 0.25)" />
            <Rect x="79" y="93" width="30" height="5" rx="2.5" fill="rgba(0, 135, 95, 0.16)" />
            <Rect x="74" y="106" width="40" height="12" rx="6" fill={BrandPalette.emerald} />
          </Svg>
        </Animated.View>

        {/* Floating Message Bubble */}
        <Animated.View style={[styles.layer, bubbleStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 148" accessible={false}>
            <Path
              d="M122 24H158C164.6 24 170 29.4 170 36V48C170 54.6 164.6 60 158 60H136L124 68V60H122C115.4 60 110 54.6 110 48V36C110 29.4 115.4 24 122 24Z"
              fill={BrandPalette.emerald}
            />
            <Circle cx="129" cy="42" r="2.8" fill={BrandPalette.white} />
            <Circle cx="140" cy="42" r="2.8" fill={BrandPalette.white} />
            <Circle cx="151" cy="42" r="2.8" fill={BrandPalette.white} />
          </Svg>
        </Animated.View>

        {/* Verification Shield */}
        <Animated.View style={[styles.layer, shieldStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 148" accessible={false}>
            <Path
              d="M144 82L160 88.5V102C160 113.5 152.2 122.5 144 126C135.8 122.5 128 113.5 128 102V88.5L144 82Z"
              fill={BrandPalette.freshGreen}
              stroke={BrandPalette.white}
              strokeWidth="2.5"
            />
            <Path
              d="M137.5 103.5L142 108L151 98.5"
              fill="none"
              stroke={BrandPalette.white}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    position: 'relative',
  },
  layer: {
    ...StyleSheet.absoluteFill,
  },
  leafPos: {
    position: 'absolute',
    left: 16,
    top: 32,
    zIndex: 2,
  },
  sparklePos: {
    position: 'absolute',
    left: 26,
    bottom: 24,
    zIndex: 2,
  },
});

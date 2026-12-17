import React, { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { FloatingFoodElement } from '@/components/motion/MotionPrimitives';
import { BrandPalette } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MintLeafSvg } from './FoodDecorations';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface OtpEnvelopeIllustrationProps {
  height?: number;
  success?: boolean;
  active?: boolean;
}

/**
 * Custom vector illustration for OTP Verification:
 * Open envelope with rising 6-dot code card, emerald security shield + lock,
 * and smooth transition into a verified checkmark state on OTP success.
 */
export const OtpEnvelopeIllustration = memo(function OtpEnvelopeIllustration({
  height = 142,
  success = false,
  active = true,
}: OtpEnvelopeIllustrationProps) {
  const reducedMotion = useReducedMotion();

  const envOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const envScale = useSharedValue(reducedMotion ? 1 : 0.92);
  const cardY = useSharedValue(reducedMotion ? 0 : 18);
  const cardOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const shieldScale = useSharedValue(reducedMotion ? 1 : 0.72);
  const shieldOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const successProgress = useSharedValue(success ? 1 : 0);
  const successCheckProgress = useSharedValue(success ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      envOpacity.value = 1;
      envScale.value = 1;
      cardY.value = 0;
      cardOpacity.value = 1;
      shieldScale.value = 1;
      shieldOpacity.value = 1;
      return;
    }

    // 1. Envelope appears
    envOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    envScale.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });

    // 2 & 3. Code card rises from open envelope
    cardOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })
    );
    cardY.value = withDelay(
      140,
      withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) })
    );

    // 4. Security shield settles beside it
    shieldOpacity.value = withDelay(
      260,
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) })
    );
    shieldScale.value = withDelay(
      260,
      withTiming(1, { duration: 280, easing: Easing.out(Easing.back(1.25)) })
    );

    return () => {
      cancelAnimation(envOpacity);
      cancelAnimation(envScale);
      cancelAnimation(cardY);
      cancelAnimation(cardOpacity);
      cancelAnimation(shieldScale);
      cancelAnimation(shieldOpacity);
    };
  }, [
    cardOpacity,
    cardY,
    envOpacity,
    envScale,
    reducedMotion,
    shieldOpacity,
    shieldScale,
  ]);

  useEffect(() => {
    if (reducedMotion) {
      successProgress.value = success ? 1 : 0;
      successCheckProgress.value = success ? 1 : 0;
      return;
    }
    if (success) {
      successProgress.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
      successCheckProgress.value = withDelay(
        110,
        withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })
      );
    } else {
      successProgress.value = 0;
      successCheckProgress.value = 0;
    }
  }, [reducedMotion, success, successCheckProgress, successProgress]);

  const envStyle = useAnimatedStyle(() => ({
    opacity: envOpacity.value * (1 - successProgress.value * 0.75),
    transform: [{ scale: envScale.value }],
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value * (1 - successProgress.value),
    transform: [{ translateY: cardY.value }],
  }));

  const shieldStyle = useAnimatedStyle(() => ({
    opacity: shieldOpacity.value * (1 - successProgress.value),
    transform: [{ scale: shieldScale.value }],
  }));

  const successBadgeStyle = useAnimatedStyle(() => ({
    opacity: successProgress.value,
    transform: [{ scale: 0.78 + successProgress.value * 0.22 }],
  }));

  const checkAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: 36 * (1 - successCheckProgress.value),
  }));

  const scale = height / 142;
  const svgW = Math.round(196 * scale);
  const svgH = Math.round(142 * scale);

  return (
    <View style={[styles.root, { height: svgH }]}>
      <View style={[styles.stage, { width: svgW, height: svgH }]}>
        {/* Subtle food-related mint leaf accent */}
        <FloatingFoodElement
          active={active && !success}
          amplitude={3}
          rotateDeg={4}
          duration={2900}
          style={styles.leafPos}
        >
          <MintLeafSvg size={Math.round(21 * scale)} />
        </FloatingFoodElement>

        {/* Envelope back + open flap */}
        <Animated.View style={[styles.layer, envStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 142" accessible={false}>
            <Ellipse cx="96" cy="132" rx="58" ry="5.5" fill="rgba(4, 61, 46, 0.10)" />
            {/* Open top flap */}
            <Path
              d="M40 52L94 16L148 52V62H40V52Z"
              fill="#065A42"
            />
            {/* Inner envelope dark pocket */}
            <Rect x="40" y="50" width="108" height="72" rx="12" fill={BrandPalette.deepForest} />
          </Svg>
        </Animated.View>

        {/* Rising 6-dot code card (never shows actual dummy OTP) */}
        <Animated.View style={[styles.layer, cardStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 142" accessible={false}>
            <Rect
              x="54"
              y="30"
              width="80"
              height="62"
              rx="9"
              fill={BrandPalette.coconutWhite}
              stroke="rgba(4, 61, 46, 0.10)"
              strokeWidth="1.2"
            />
            {/* Card header bar */}
            <Rect x="68" y="40" width="52" height="5" rx="2.5" fill="rgba(0, 135, 95, 0.25)" />
            {/* 6-digit code representation (6 crisp dots) */}
            <Circle cx="66" cy="57" r="3.2" fill={BrandPalette.emerald} />
            <Circle cx="77" cy="57" r="3.2" fill={BrandPalette.emerald} />
            <Circle cx="88" cy="57" r="3.2" fill={BrandPalette.emerald} />
            <Circle cx="99" cy="57" r="3.2" fill={BrandPalette.warmOrange} />
            <Circle cx="110" cy="57" r="3.2" fill={BrandPalette.warmOrange} />
            <Circle cx="121" cy="57" r="3.2" fill={BrandPalette.warmOrange} />
          </Svg>
        </Animated.View>

        {/* Envelope front fold */}
        <Animated.View style={[styles.layer, envStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 142" accessible={false}>
            <Path
              d="M40 54L94 88L148 54V110C148 116.6 142.6 122 136 122H52C45.4 122 40 116.6 40 110V54Z"
              fill={BrandPalette.emerald}
            />
            <Path
              d="M42 118L88 86C91.5 83.5 96.5 83.5 100 86L146 118C144 120.5 140.2 122 136 122H52C47.8 122 44 120.5 42 118Z"
              fill="#056A4B"
            />
          </Svg>
        </Animated.View>

        {/* Security shield + subtle lock beside envelope */}
        <Animated.View style={[styles.layer, shieldStyle]}>
          <Svg width={svgW} height={svgH} viewBox="0 0 196 142" accessible={false}>
            <Path
              d="M150 66L168 73V88C168 100.5 159.5 110.5 150 114C140.5 110.5 132 100.5 132 88V73L150 66Z"
              fill={BrandPalette.freshGreen}
              stroke={BrandPalette.white}
              strokeWidth="2.6"
            />
            {/* Subtle lock inside shield */}
            <Path
              d="M145.5 87V84.5C145.5 82 147.5 80 150 80C152.5 80 154.5 82 154.5 84.5V87"
              fill="none"
              stroke={BrandPalette.white}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <Rect x="143.5" y="87" width="13" height="10" rx="2.5" fill={BrandPalette.white} />
            <Circle cx="150" cy="92" r="1.5" fill={BrandPalette.emerald} />
          </Svg>
        </Animated.View>

        {/* Success Checkmark Overlay (revealed on OTP verification success) */}
        {success ? (
          <Animated.View style={[styles.layer, styles.center, successBadgeStyle]}>
            <Svg
              width={Math.round(76 * scale)}
              height={Math.round(76 * scale)}
              viewBox="0 0 76 76"
              accessible={false}
            >
              <Circle cx="38" cy="38" r="34" fill={BrandPalette.emerald} />
              <Circle
                cx="38"
                cy="38"
                r="34"
                fill="none"
                stroke={BrandPalette.freshGreen}
                strokeWidth="3"
              />
              <AnimatedPath
                d="M23 39L33 49L53 28"
                fill="none"
                stroke={BrandPalette.white}
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="36"
                animatedProps={checkAnimatedProps}
              />
            </Svg>
          </Animated.View>
        ) : null}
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
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  leafPos: {
    position: 'absolute',
    left: 16,
    top: 28,
    zIndex: 2,
  },
});

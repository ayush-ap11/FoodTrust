import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  type AppStateStatus,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { BrandPalette, RefinedMotion } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

function useIsAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  return active;
}

export interface AnimatedEntranceProps {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Subtle fade + upward entrance (250–350ms). Respects reduced motion.
 */
export function AnimatedEntrance({
  children,
  delay = 0,
  offsetY = 12,
  duration = RefinedMotion.entrance,
  style,
}: AnimatedEntranceProps) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : offsetY);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }

    const timingConfig = {
      duration,
      easing: Easing.out(Easing.cubic),
    };

    opacity.value = withDelay(delay, withTiming(1, timingConfig));
    translateY.value = withDelay(delay, withTiming(0, timingConfig));

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
    };
  }, [delay, duration, opacity, reducedMotion, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}

export interface AnimatedSelectionProps {
  selected: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth scale/opacity emphasis for selectable cards and chips (160–220ms).
 */
export function AnimatedSelection({ selected, children, style }: AnimatedSelectionProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      return;
    }
    if (selected) {
      scale.value = withSequence(
        withTiming(0.98, { duration: 70, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: RefinedMotion.selection, easing: Easing.out(Easing.cubic) })
      );
    } else {
      scale.value = withTiming(1, { duration: RefinedMotion.selection });
    }
    return () => cancelAnimation(scale);
  }, [reducedMotion, scale, selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}

export interface AnimatedCheckmarkProps {
  visible: boolean;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/**
 * Crisp SVG checkmark that draws in naturally (180–250ms).
 */
export function AnimatedCheckmark({
  visible,
  size = 14,
  color = BrandPalette.white,
  strokeWidth = 2.4,
}: AnimatedCheckmarkProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = visible ? 1 : 0;
      return;
    }
    progress.value = withTiming(visible ? 1 : 0, {
      duration: RefinedMotion.checkmark,
      easing: Easing.out(Easing.cubic),
    });
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion, visible]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: 24 * (1 - progress.value),
    opacity: progress.value,
  }));

  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" accessible={false}>
      <AnimatedPath
        d="M3.5 9.5L7.2 13.2L14.5 5.2"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="24"
        animatedProps={animatedProps}
      />
    </Svg>
  );
}

export interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
}

/**
 * Tactile pressable with 90–140ms scale reduction and optional light haptic feedback.
 */
export function AnimatedPressable({
  children,
  style,
  scaleTo = 0.98,
  haptic = true,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: AnimatedPressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const triggerHaptic = useCallback(() => {
    if (!haptic || Platform.OS === 'web') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [haptic]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressIn']>>[0]) => {
      if (!reducedMotion && !disabled) {
        scale.set(
          withTiming(scaleTo, {
            duration: RefinedMotion.press,
            easing: Easing.out(Easing.quad),
          })
        );
      }
      onPressIn?.(e);
    },
    [disabled, onPressIn, reducedMotion, scale, scaleTo]
  );

  const handlePressOut = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressOut']>>[0]) => {
      if (!reducedMotion) {
        scale.set(
          withTiming(1, {
            duration: RefinedMotion.press + 30,
            easing: Easing.out(Easing.quad),
          })
        );
      }
      onPressOut?.(e);
    },
    [onPressOut, reducedMotion, scale]
  );

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        disabled={disabled}
        onPress={(e) => {
          triggerHaptic();
          onPress?.(e);
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={style}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export interface FloatingFoodElementProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  amplitude?: number;
  rotateDeg?: number;
  duration?: number;
  delay?: number;
  active?: boolean;
}

/**
 * Gentle, low-amplitude floating motion for decorative food SVG elements.
 * Automatically pauses when the app is backgrounded, `active` is false, or reduced motion is enabled.
 */
export function FloatingFoodElement({
  children,
  style,
  amplitude = 4,
  rotateDeg = 3,
  duration = 2600,
  delay = 0,
  active = true,
}: FloatingFoodElementProps) {
  const reducedMotion = useReducedMotion();
  const isAppActive = useIsAppActive();
  const shouldAnimate = !reducedMotion && isAppActive && active;

  const translateY = useSharedValue(0);
  const rotate = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(translateY);
      cancelAnimation(rotate);
      translateY.value = 0;
      rotate.value = 0;
      return;
    }

    translateY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-amplitude, { duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );

    rotate.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(rotateDeg, { duration: duration * 1.15, easing: Easing.inOut(Easing.sin) }),
          withTiming(-rotateDeg, { duration: duration * 1.15, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(rotate);
    };
  }, [amplitude, delay, duration, rotate, rotateDeg, shouldAnimate, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { rotate: `${rotate.value}deg` }],
  }));

  return (
    <Animated.View style={[animatedStyle, style]} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

export interface SteamAnimationProps {
  width?: number;
  height?: number;
  active?: boolean;
  color?: string;
}

/**
 * Delicate rising SVG steam wisps anchored above a chai cup.
 */
export function SteamAnimation({
  width = 34,
  height = 28,
  active = true,
  color = 'rgba(255, 255, 255, 0.85)',
}: SteamAnimationProps) {
  const reducedMotion = useReducedMotion();
  const isAppActive = useIsAppActive();
  const shouldAnimate = !reducedMotion && isAppActive && active;

  const wisp1Y = useSharedValue(0);
  const wisp1Opacity = useSharedValue(0.65);
  const wisp2Y = useSharedValue(0);
  const wisp2Opacity = useSharedValue(0.45);

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(wisp1Y);
      cancelAnimation(wisp1Opacity);
      cancelAnimation(wisp2Y);
      cancelAnimation(wisp2Opacity);
      wisp1Y.value = 0;
      wisp1Opacity.value = 0.55;
      wisp2Y.value = 0;
      wisp2Opacity.value = 0.4;
      return;
    }

    wisp1Y.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
    wisp1Opacity.value = withRepeat(
      withSequence(
        withTiming(0.25, { duration: 1500 }),
        withTiming(0.75, { duration: 1500 })
      ),
      -1,
      true
    );

    wisp2Y.value = withDelay(
      500,
      withRepeat(
        withSequence(
          withTiming(-6, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1700, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
    wisp2Opacity.value = withDelay(
      500,
      withRepeat(
        withSequence(
          withTiming(0.7, { duration: 1700 }),
          withTiming(0.2, { duration: 1700 })
        ),
        -1,
        true
      )
    );

    return () => {
      cancelAnimation(wisp1Y);
      cancelAnimation(wisp1Opacity);
      cancelAnimation(wisp2Y);
      cancelAnimation(wisp2Opacity);
    };
  }, [shouldAnimate, wisp1Opacity, wisp1Y, wisp2Opacity, wisp2Y]);

  const wisp1Style = useAnimatedStyle(() => ({
    transform: [{ translateY: wisp1Y.value }],
    opacity: wisp1Opacity.value,
  }));

  const wisp2Style = useAnimatedStyle(() => ({
    position: 'absolute',
    left: 0,
    top: 0,
    transform: [{ translateY: wisp2Y.value }],
    opacity: wisp2Opacity.value,
  }));

  if (reducedMotion) {
    return null;
  }

  return (
    <Animated.View style={{ width, height }} pointerEvents="none">
      <Animated.View style={wisp1Style}>
        <Svg width={width} height={height} viewBox="0 0 34 28" accessible={false}>
          <Path
            d="M11 24C8.5 18.5 13.5 13.5 10.5 7.5"
            fill="none"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <Path
            d="M23 25C20.5 20 24.5 15 22 9.5"
            fill="none"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
      <Animated.View style={wisp2Style}>
        <Svg width={width} height={height} viewBox="0 0 34 28" accessible={false}>
          <Path
            d="M17 22C15 16.5 19.5 11.5 16.8 5"
            fill="none"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

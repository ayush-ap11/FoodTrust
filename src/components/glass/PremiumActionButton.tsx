import * as Haptics from 'expo-haptics';
import { ArrowRight } from 'lucide-react-native';
import React, { useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { BrandPalette, FontFamily, RefinedMotion } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface PremiumActionButtonProps {
  label: string;
  onPress: () => void | Promise<void>;
  loading?: boolean;
  disabled?: boolean;
  showArrow?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Refined primary CTA button:
 * Solid emerald green (#00875F), subtle top-edge highlight,
 * Poppins SemiBold label, ArrowRight icon, 0.98 press scale,
 * light haptics, and double-tap protection.
 */
export function PremiumActionButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  showArrow = true,
  accessibilityLabel,
  testID,
  style,
}: PremiumActionButtonProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const arrowX = useSharedValue(0);
  const inFlightRef = useRef(false);

  const isDisabled = disabled || loading;

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animatedArrowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: arrowX.value }],
  }));

  const handlePress = async () => {
    if (isDisabled || inFlightRef.current) return;
    inFlightRef.current = true;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    try {
      await onPress();
    } finally {
      inFlightRef.current = false;
    }
  };

  const handlePressIn = useCallback(() => {
    if (reducedMotion || isDisabled) return;
    scale.set(
      withTiming(0.98, {
        duration: RefinedMotion.press,
        easing: Easing.out(Easing.quad),
      })
    );
    arrowX.set(
      withTiming(3, {
        duration: RefinedMotion.press,
        easing: Easing.out(Easing.quad),
      })
    );
  }, [arrowX, isDisabled, reducedMotion, scale]);

  const handlePressOut = useCallback(() => {
    if (reducedMotion) return;
    scale.set(
      withTiming(1, {
        duration: RefinedMotion.press + 30,
        easing: Easing.out(Easing.quad),
      })
    );
    arrowX.set(
      withTiming(0, {
        duration: RefinedMotion.press + 30,
        easing: Easing.out(Easing.quad),
      })
    );
  }, [arrowX, reducedMotion, scale]);

  return (
    <Animated.View style={[styles.shadowWrap, animatedContainerStyle, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={() => {
          void handlePress();
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.button, isDisabled && styles.buttonDisabled]}
      >
        {/* Subtle upper-edge highlight */}
        <View pointerEvents="none" style={styles.topHighlight} />

        {loading ? (
          <ActivityIndicator size="small" color={BrandPalette.white} />
        ) : (
          <View style={styles.contentRow}>
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
            {showArrow ? (
              <Animated.View style={animatedArrowStyle}>
                <ArrowRight size={20} color={BrandPalette.white} strokeWidth={2.3} />
              </Animated.View>
            ) : null}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    width: '100%',
    ...Platform.select({
      ios: {
        shadowColor: '#043D2E',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 16,
      },
      android: {
        elevation: 5,
      },
      default: {
        shadowColor: '#043D2E',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 16,
      },
    }),
  },
  button: {
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: BrandPalette.emerald,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  buttonDisabled: {
    backgroundColor: '#8CA89E',
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.1,
    color: BrandPalette.white,
    includeFontPadding: false,
  },
});

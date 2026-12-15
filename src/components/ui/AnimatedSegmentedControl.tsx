import React, { useEffect, useState } from 'react';
import {
  PixelRatio,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors, DimensionsToken, Motion, Radii, Spacing } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { AppText } from './AppText';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface AnimatedSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T | '';
  onChange: (value: T) => void;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function shouldUseWrappedSegmentedLayout(
  containerWidth: number,
  optionCount: number,
  fontScale: number
): boolean {
  if (fontScale > 1.25 && optionCount >= 3) return true;
  if (containerWidth > 0 && containerWidth / Math.max(1, optionCount) < 92) {
    return true;
  }
  return false;
}

export function AnimatedSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  style,
  accessibilityLabel,
}: AnimatedSegmentedControlProps<T>) {
  const reducedMotion = useReducedMotion();
  const [containerWidth, setContainerWidth] = useState(0);
  const fontScale = PixelRatio.getFontScale();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const isWrapped = shouldUseWrappedSegmentedLayout(
    containerWidth,
    options.length,
    fontScale
  );

  const padding = 4;
  const innerWidth = Math.max(0, containerWidth - padding * 2);
  const segmentWidth = options.length > 0 ? innerWidth / options.length : 0;

  const translateX = useSharedValue(0);
  const indicatorOpacity = useSharedValue(selectedIndex >= 0 ? 1 : 0);

  useEffect(() => {
    if (selectedIndex < 0 || segmentWidth <= 0) {
      indicatorOpacity.value = 0;
      return;
    }

    const targetX = selectedIndex * segmentWidth;
    indicatorOpacity.value = 1;

    if (reducedMotion) {
      translateX.value = targetX;
    } else {
      translateX.value = withTiming(targetX, {
        duration: Motion.selection,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [indicatorOpacity, reducedMotion, segmentWidth, selectedIndex, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    width: segmentWidth,
    transform: [{ translateX: translateX.value }],
  }));

  if (isWrapped) {
    return (
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={[styles.wrappedContainer, style]}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      >
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected, disabled }}
              disabled={disabled}
              onPress={() => onChange(opt.value)}
              style={[
                styles.wrappedItem,
                isSelected && styles.wrappedItemSelected,
                disabled && styles.disabled,
              ]}
            >
              <AppText
                variant="label"
                color={isSelected ? Colors.white : Colors.textPrimary}
              >
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      style={[styles.track, disabled && styles.disabled, style]}
    >
      {segmentWidth > 0 ? (
        <Animated.View style={[styles.indicator, indicatorStyle]} />
      ) : null}

      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected, disabled }}
            accessibilityLabel={opt.label}
            disabled={disabled}
            onPress={() => onChange(opt.value)}
            style={styles.segment}
          >
            <AppText
              variant="label"
              color={isSelected ? Colors.white : Colors.textPrimary}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={styles.segmentText}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    minHeight: DimensionsToken.minTouchTarget + 2,
    borderRadius: Radii.button,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: Radii.button - 3,
    backgroundColor: Colors.emerald,
  },
  segment: {
    flex: 1,
    minHeight: DimensionsToken.minTouchTarget - 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
    zIndex: 1,
  },
  segmentText: {
    textAlign: 'center',
  },
  wrappedContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  wrappedItem: {
    minHeight: DimensionsToken.minTouchTarget - 2,
    borderRadius: Radii.button,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrappedItemSelected: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  disabled: {
    opacity: 0.6,
  },
});

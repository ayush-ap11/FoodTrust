import * as Haptics from 'expo-haptics';
import React, { memo, useCallback, useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AnimatedCheckmark } from '@/components/motion/MotionPrimitives';
import { renderFoodCategoryAsset } from '@/constants/foodCategoryAssets';
import { BrandPalette, DimensionsToken, FontFamily } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { FoodTypeId } from '@/types/profile';

export interface FoodSelectionTileProps {
  foodId: FoodTypeId;
  label: string;
  selected: boolean;
  onPress: (id: FoodTypeId) => void;
  illustrationSize?: number;
}

/**
 * Compact illustrated multi-select tile for Food Details.
 */
export const FoodSelectionTile = memo(function FoodSelectionTile({
  foodId,
  label,
  selected,
  onPress,
  illustrationSize = 44,
}: FoodSelectionTileProps) {
  const reducedMotion = useReducedMotion();
  const pressScale = useSharedValue(1);
  const artLift = useSharedValue(selected ? -2 : 0);

  useEffect(() => {
    if (reducedMotion) {
      artLift.value = selected ? -2 : 0;
      return;
    }
    artLift.value = withTiming(selected ? -2 : 0, {
      duration: 160,
      easing: Easing.out(Easing.cubic),
    });
  }, [artLift, reducedMotion, selected]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const artAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: artLift.value }],
  }));

  const handlePressIn = useCallback(() => {
    if (!reducedMotion) {
      pressScale.set(withTiming(0.97, { duration: 85, easing: Easing.out(Easing.quad) }));
    }
  }, [pressScale, reducedMotion]);

  const handlePressOut = useCallback(() => {
    if (!reducedMotion) {
      pressScale.set(withTiming(1, { duration: 115, easing: Easing.out(Easing.quad) }));
    }
  }, [pressScale, reducedMotion]);

  return (
    <Animated.View style={[styles.wrap, cardAnimStyle]}>
      <Pressable
        testID={`food-tile-${foodId}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={label}
        onPress={() => {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
          onPress(foodId);
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.tile,
          selected ? styles.tileSelected : styles.tileUnselected,
        ]}
      >
        <View style={styles.checkCorner}>
          {selected ? (
            <View style={styles.checkCircle}>
              <AnimatedCheckmark
                visible
                size={11}
                color={BrandPalette.white}
                strokeWidth={2.6}
              />
            </View>
          ) : null}
        </View>

        <Animated.View style={[styles.artBox, artAnimStyle]}>
          {renderFoodCategoryAsset(foodId, illustrationSize)}
        </Animated.View>

        <Text
          style={[styles.label, selected && styles.labelSelected]}
          numberOfLines={2}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  tile: {
    minHeight: Math.max(DimensionsToken.minTouchTarget, 102),
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
    position: 'relative',
  },
  tileUnselected: {
    backgroundColor: BrandPalette.white,
    borderWidth: 1.2,
    borderColor: 'rgba(20, 35, 30, 0.09)',
  },
  tileSelected: {
    backgroundColor: '#F6FBF8',
    borderWidth: 2,
    borderColor: BrandPalette.emerald,
  },
  checkCorner: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 18,
    height: 18,
  },
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: BrandPalette.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artBox: {
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.primaryText,
    textAlign: 'center',
    includeFontPadding: false,
  },
  labelSelected: {
    fontFamily: FontFamily.semiBold,
    color: BrandPalette.emerald,
  },
});

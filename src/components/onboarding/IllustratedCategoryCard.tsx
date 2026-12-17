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
import { renderBusinessCategoryAsset } from '@/constants/businessCategoryAssets';
import { BrandPalette, DimensionsToken, FontFamily } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { BusinessCategoryId } from '@/types/profile';

export interface IllustratedCategoryCardProps {
  categoryId: BusinessCategoryId;
  label: string;
  selected: boolean;
  onPress: (id: BusinessCategoryId) => void;
  badgeText?: string;
  illustrationSize?: number;
}

/**
 * Lightweight, memoised illustrated category tile for FlatList grids.
 * Unselected: crisp white surface + neutral outline.
 * Selected: emerald outline + upper-right checkmark + subtle 3dp artwork lift.
 */
export const IllustratedCategoryCard = memo(function IllustratedCategoryCard({
  categoryId,
  label,
  selected,
  onPress,
  badgeText,
  illustrationSize = 76,
}: IllustratedCategoryCardProps) {
  const reducedMotion = useReducedMotion();
  const pressScale = useSharedValue(1);
  const artLift = useSharedValue(selected ? -3 : 0);

  useEffect(() => {
    if (reducedMotion) {
      artLift.value = selected ? -3 : 0;
      return;
    }
    artLift.value = withTiming(selected ? -3 : 0, {
      duration: 180,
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
      pressScale.set(withTiming(0.97, { duration: 90, easing: Easing.out(Easing.quad) }));
    }
  }, [pressScale, reducedMotion]);

  const handlePressOut = useCallback(() => {
    if (!reducedMotion) {
      pressScale.set(withTiming(1, { duration: 120, easing: Easing.out(Easing.quad) }));
    }
  }, [pressScale, reducedMotion]);

  return (
    <Animated.View style={[styles.wrap, cardAnimStyle]}>
      <Pressable
        testID={`category-card-${categoryId}`}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={label}
        onPress={() => {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
          onPress(categoryId);
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.card,
          selected ? styles.cardSelected : styles.cardUnselected,
        ]}
      >
        {/* Upper-right checkmark (never overlaps illustration) */}
        <View style={styles.topRow}>
          {badgeText ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badgeText}</Text>
            </View>
          ) : (
            <View />
          )}

          {selected ? (
            <View style={styles.checkCircle}>
              <AnimatedCheckmark
                visible
                size={12}
                color={BrandPalette.white}
                strokeWidth={2.6}
              />
            </View>
          ) : (
            <View style={styles.checkPlaceholder} />
          )}
        </View>

        <Animated.View style={[styles.artBox, artAnimStyle]}>
          {renderBusinessCategoryAsset(categoryId, illustrationSize)}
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
  card: {
    minHeight: Math.max(DimensionsToken.minTouchTarget, 146),
    borderRadius: 22,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    ...Platform.select({
      ios: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
      },
      android: {
        elevation: 2,
      },
      default: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
      },
    }),
  },
  cardUnselected: {
    backgroundColor: BrandPalette.white,
    borderWidth: 1.2,
    borderColor: 'rgba(20, 35, 30, 0.09)',
  },
  cardSelected: {
    backgroundColor: '#F6FBF8',
    borderWidth: 2,
    borderColor: BrandPalette.emerald,
  },
  topRow: {
    width: '100%',
    height: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#E4F3EC',
  },
  badgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    lineHeight: 13,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: BrandPalette.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkPlaceholder: {
    width: 20,
    height: 20,
  },
  artBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    textAlign: 'center',
    includeFontPadding: false,
  },
  labelSelected: {
    color: BrandPalette.emerald,
  },
});

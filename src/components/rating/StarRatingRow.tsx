import React from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { StarRatingValue } from '@/features/rating/ratingTypes';

export const STAR_PALETTE = {
  filledFill: '#F5B301',
  filledStroke: '#D89B00',
  emptyFill: '#FFFFFF',
  emptyStroke: '#C9D0CC',
} as const;

const STAR_PATH =
  'M12 2.5L14.95 8.48L21.55 9.44L16.77 14.1L17.9 20.68L12 17.57L6.1 20.68L7.23 14.1L2.45 9.44L9.05 8.48L12 2.5Z';

export interface StarRatingRowProps {
  stars: StarRatingValue | number | string | null | undefined;
  size?: number;
  animate?: boolean;
  gap?: number;
  accessibilityLabel: string;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export function normalizeStarCount(
  raw: StarRatingValue | number | string | null | undefined
): StarRatingValue {
  const n = typeof raw === 'string' ? Number(raw) : Number(raw ?? 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const clamped = Math.min(5, Math.max(0, Math.floor(n)));
  return clamped as StarRatingValue;
}

/**
 * Single horizontal row of 5 static SVG stars (no half-stars in V1).
 * Uses plain View + react-native-svg Svg/Path with zero animation dependencies.
 */
export function StarRatingRow({
  stars,
  size = 42,
  gap = 8,
  accessibilityLabel,
  onLayout,
}: StarRatingRowProps) {
  const { width } = useWindowDimensions();
  const windowWidth = width > 0 ? width : 390;
  const maxAvailableWidth = Math.max(180, windowWidth - 48);
  const responsiveSize = Math.min(size, Math.floor((maxAvailableWidth - gap * 4) / 5));
  const starSize = Math.max(14, responsiveSize);
  const safeStars = normalizeStarCount(stars);

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={[
        styles.row,
        {
          gap,
          minHeight: Math.max(56, starSize + 14),
        },
      ]}
    >
      {[0, 1, 2, 3, 4].map((index) => {
        const isFilled = index < safeStars;
        return (
          <View
            key={index}
            style={{
              width: starSize,
              height: starSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Svg width={starSize} height={starSize} viewBox="0 0 24 24">
              <Path
                d={STAR_PATH}
                fill={isFilled ? STAR_PALETTE.filledFill : STAR_PALETTE.emptyFill}
                stroke={isFilled ? STAR_PALETTE.filledStroke : STAR_PALETTE.emptyStroke}
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 1,
    overflow: 'visible',
  },
});

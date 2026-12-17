import React, { memo } from 'react';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import type { FoodTypeId } from '@/types/profile';

export interface FoodCategorySvgProps {
  foodId: FoodTypeId | string;
  size?: number;
}

/**
 * 16 original food & ingredient SVG illustrations matching the
 * Business Category illustration family.
 */
export const FoodCategorySvg = memo(function FoodCategorySvg({
  foodId,
  size = 48,
}: FoodCategorySvgProps) {
  switch (foodId) {
    case 'fresh_vegetables':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          {/* Leafy greens */}
          <Path d="M16 42C13 28 21 16 32 14C34 26 28 38 16 42Z" fill={BrandPalette.freshGreen} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          {/* Carrot */}
          <Path d="M35 20L50 44L38 48L29 24Z" fill={BrandPalette.carrotOrange} stroke={BrandPalette.naturalWood} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Tomato */}
          <Circle cx="26" cy="43" r="10" fill={BrandPalette.tomatoRed} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Path d="M26 32L28 35H24Z" fill={BrandPalette.leafGreen} />
        </Svg>
      );

    case 'cut_fruits':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          {/* Watermelon wedge */}
          <Path d="M12 42C16 53 38 53 46 40L28 24Z" fill={BrandPalette.leafGreen} stroke={BrandPalette.deepForest} strokeWidth="1.4" strokeLinejoin="round" />
          <Path d="M15 41C19 49 36 49 43 39L28 26Z" fill={BrandPalette.tomatoRed} />
          {/* Orange slice */}
          <Circle cx="44" cy="30" r="10" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Circle cx="44" cy="30" r="7" fill="#FFE3A8" />
        </Svg>
      );

    case 'milk_dairy':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="19" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M20 18H29L31 26V49C31 50.7 29.7 52 28 52H21C19.3 52 18 50.7 18 49V26L20 18Z" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="19" y="14" width="11" height="4.5" rx="1.8" fill={BrandPalette.emerald} />
          <Rect x="36" y="38" width="11" height="10" rx="2" fill={BrandPalette.coconutWhite} stroke="#B8C4BE" strokeWidth="1.4" />
          <Rect x="41" y="31" width="10" height="9" rx="2" fill={BrandPalette.white} stroke="#B8C4BE" strokeWidth="1.4" />
        </Svg>
      );

    case 'meat':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="19" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M14 38C14 25 24 18 38 18C47 18 52 24 52 33C52 44 42 50 29 50C20 50 14 45 14 38Z" fill="#D9534F" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Path d="M19 37C19 28 27 23 37 23C43 23 47 27 47 33" fill="none" stroke="#FADBD8" strokeWidth="2.5" strokeLinecap="round" />
          <Circle cx="36" cy="36" r="4.5" fill={BrandPalette.coconutWhite} />
        </Svg>
      );

    case 'chicken':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="18" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M40 42L49 50" stroke={BrandPalette.coconutWhite} strokeWidth="6" strokeLinecap="round" />
          <Circle cx="50" cy="50" r="3.5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          <Path d="M16 26C16 17 24 13 33 17C42 21 45 31 40 39C35 46 23 44 18 36C16 32 16 29 16 26Z" fill="#E68A3E" stroke={BrandPalette.naturalWood} strokeWidth="1.6" />
          <Ellipse cx="26" cy="24" rx="4" ry="2.2" fill="#FAD08A" opacity={0.7} />
        </Svg>
      );

    case 'fish_seafood':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="53" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Polygon points="44,32 54,23 54,41" fill="#5D9CEC" stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinejoin="round" />
          <Path d="M12 32C18 20 35 19 46 32C35 45 18 44 12 32Z" fill="#7FB3F5" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Circle cx="20" cy="30" r="2.2" fill={BrandPalette.deepForest} />
          <Path d="M27 25C29 29 29 35 27 39" fill="none" stroke={BrandPalette.white} strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );

    case 'eggs':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M14 40H50L47 51H17L14 40Z" fill="#D5DFDA" stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinejoin="round" />
          <Ellipse cx="25" cy="33" rx="8" ry="11" fill={BrandPalette.coconutWhite} stroke="#B8C4BE" strokeWidth="1.4" />
          <Ellipse cx="39" cy="33" rx="8" ry="11" fill="#F7E2C6" stroke="#C9A882" strokeWidth="1.4" />
        </Svg>
      );

    case 'fried_food':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          {/* Golden Samosa */}
          <Path d="M30 16L49 48C50 50 48.5 52 46 52H14C11.5 52 10 50 11 48L30 16Z" fill={BrandPalette.warmOrange} stroke={BrandPalette.naturalWood} strokeWidth="1.6" strokeLinejoin="round" />
          <Circle cx="27" cy="39" r="1.8" fill={BrandPalette.naturalWood} opacity={0.4} />
          <Circle cx="35" cy="43" r="1.6" fill={BrandPalette.naturalWood} opacity={0.4} />
          <Circle cx="31" cy="30" r="1.5" fill={BrandPalette.naturalWood} opacity={0.4} />
        </Svg>
      );

    case 'cooked_rice':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="19" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M16 32C16 22 23 17 32 17C41 17 48 22 48 32H16Z" fill={BrandPalette.white} stroke="#C2CEC8" strokeWidth="1.4" />
          <Path d="M13 32H51C51 44 43 51 32 51C21 51 13 44 13 32Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Path d="M26 23L29 25M34 22L37 25" stroke="#C2CEC8" strokeWidth="1.4" strokeLinecap="round" />
        </Svg>
      );

    case 'chutneys_sauces':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="22" ry="3.5" fill="rgba(16,39,31,0.08)" />
          {/* Green mint chutney bowl */}
          <Path d="M12 36H34C34 45 29 50 23 50C17 50 12 45 12 36Z" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Ellipse cx="23" cy="36" rx="11" ry="4" fill={BrandPalette.freshGreen} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          {/* Red tamarind chutney bowl */}
          <Path d="M30 32H52C52 41 47 46 41 46C35 46 30 41 30 32Z" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Ellipse cx="41" cy="32" rx="11" ry="4" fill={BrandPalette.tomatoRed} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
        </Svg>
      );

    case 'bakery_products':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M14 34C14 24 21 19 32 19C43 19 50 24 50 34V49H14V34Z" fill="#E6A95C" stroke={BrandPalette.naturalWood} strokeWidth="1.6" />
          <Path d="M23 26L29 30M34 25L40 29" stroke={BrandPalette.naturalWood} strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );

    case 'sweets':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Circle cx="24" cy="40" r="10" fill={BrandPalette.turmericYellow} stroke="#B87A00" strokeWidth="1.4" />
          <Circle cx="22" cy="36" r="2.2" fill="#FFF2B2" />
          <Circle cx="41" cy="36" r="9.5" fill="none" stroke={BrandPalette.carrotOrange} strokeWidth="3.5" />
          <Circle cx="41" cy="36" r="4.5" fill="none" stroke={BrandPalette.warmOrange} strokeWidth="2.5" />
        </Svg>
      );

    case 'beverages':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="18" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M36 14L32 28" stroke={BrandPalette.emerald} strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M21 22H43L39 51H25L21 22Z" fill="#FFF8EE" stroke={BrandPalette.deepForest} strokeWidth="1.6" strokeLinejoin="round" />
          <Path d="M22.5 29H41.5L38 49H26L22.5 29Z" fill={BrandPalette.warmOrange} />
        </Svg>
      );

    case 'ice_drinks':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="18" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Rect x="18" y="26" width="16" height="16" rx="3.5" fill="#D4F0FC" stroke="#5D9CEC" strokeWidth="1.5" />
          <Rect x="29" y="19" width="16" height="16" rx="3.5" fill="#E8F8FF" stroke="#5D9CEC" strokeWidth="1.5" />
          <Rect x="25" y="34" width="15" height="15" rx="3.5" fill="#BCE6FA" stroke="#5D9CEC" strokeWidth="1.5" />
        </Svg>
      );

    case 'packaged_foods':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="17" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Rect x="19" y="14" width="26" height="37" rx="4" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="19" y="14" width="26" height="6" rx="2" fill={BrandPalette.emerald} />
          <Rect x="23" y="26" width="18" height="14" rx="3" fill={BrandPalette.white} />
          <Circle cx="32" cy="33" r="4" fill={BrandPalette.emerald} />
        </Svg>
      );

    case 'other':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
          <Ellipse cx="32" cy="54" rx="19" ry="3.5" fill="rgba(16,39,31,0.08)" />
          <Path d="M14 40C14 28 22 20 32 20C42 20 50 28 50 40H14Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="12" y="42" width="40" height="5" rx="2.5" fill={BrandPalette.deepForest} />
          <Circle cx="32" cy="17" r="3" fill={BrandPalette.warmOrange} />
        </Svg>
      );
  }
});

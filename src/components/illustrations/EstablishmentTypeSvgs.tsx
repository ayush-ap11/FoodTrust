import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import type { EstablishmentType } from '@/types/profile';

export interface EstablishmentTypeSvgProps {
  type: EstablishmentType;
  size?: number;
}

/**
 * Consistent custom SVG illustration family for all 6 EstablishmentType IDs.
 */
export function EstablishmentTypeSvg({ type, size = 40 }: EstablishmentTypeSvgProps) {
  switch (type) {
    case 'permanent_shop':
      // Permanent Indian storefront with awning
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Rect x="8" y="18" width="28" height="19" rx="3" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Path d="M6 18L9 10H35L38 18H6Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinejoin="round" />
          <Path d="M15 10L14 18H20L20.5 10H15ZM26 10L26.5 18H32L30.5 10H26Z" fill={BrandPalette.white} />
          <Rect x="12" y="25" width="8" height="12" rx="1.5" fill={BrandPalette.emerald} />
          <Rect x="24" y="23" width="8" height="7" rx="1.5" fill={BrandPalette.warmOrange} />
        </Svg>
      );

    case 'temporary_stall':
      // Portable covered stall with serving counter
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Path d="M9 17L12 10H32L35 17H9Z" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinejoin="round" />
          <Path d="M12 17V36M32 17V36" stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinecap="round" />
          <Rect x="8" y="24" width="28" height="4.5" rx="2" fill="#E3EAE6" stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Rect x="13" y="28.5" width="18" height="7.5" rx="1.5" fill={BrandPalette.emerald} />
        </Svg>
      );

    case 'mobile_cart':
      // Traditional Indian pushcart with two wheels
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Path d="M10 15H33L31 10H12L10 15Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Rect x="11" y="20" width="22" height="9" rx="2.5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Path d="M33 22H38V26" fill="none" stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinecap="round" />
          <Circle cx="16" cy="33" r="4.5" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Circle cx="28" cy="33" r="4.5" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Circle cx="16" cy="33" r="1.4" fill={BrandPalette.deepForest} />
          <Circle cx="28" cy="33" r="1.4" fill={BrandPalette.deepForest} />
        </Svg>
      );

    case 'food_truck':
      // Compact vehicle with serving window
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Path
            d="M6 16C6 13.8 7.8 12 10 12H27C28.5 12 29.8 12.8 30.5 14L35 19H37C38.1 19 39 19.9 39 21V29C39 30.1 38.1 31 37 31H7C6.4 31 6 30.6 6 30V16Z"
            fill={BrandPalette.emerald}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.5"
          />
          <Rect x="10" y="16" width="14" height="8" rx="2" fill={BrandPalette.coconutWhite} />
          <Path d="M9 16H25" stroke={BrandPalette.warmOrange} strokeWidth="2.5" strokeLinecap="round" />
          <Rect x="28" y="17" width="6" height="5" rx="1.5" fill="#E3EAE6" />
          <Circle cx="13" cy="32" r="4" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Circle cx="31" cy="32" r="4" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
        </Svg>
      );

    case 'home_kitchen':
      // Small house with kitchen utensils
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Path d="M7 20L22 8L37 20H7Z" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.6" strokeLinejoin="round" />
          <Rect x="11" y="20" width="22" height="16" rx="2.5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="17" y="25" width="10" height="11" rx="2" fill={BrandPalette.emerald} />
          <Circle cx="22" cy="15.5" r="2.2" fill={BrandPalette.white} />
        </Svg>
      );

    case 'commercial_kitchen':
    default:
      // Stainless-steel kitchen with professional cooking equipment
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          {/* Exhaust hood */}
          <Path d="M13 8H31L35 16H9L13 8Z" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Steel counter & stove */}
          <Rect x="8" y="24" width="28" height="12" rx="2.5" fill="#E3EAE6" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="13" y="19" width="9" height="5" rx="1.5" fill={BrandPalette.emerald} />
          <Rect x="24" y="20" width="8" height="4" rx="1.5" fill={BrandPalette.warmOrange} />
          <Circle cx="14" cy="30" r="1.5" fill={BrandPalette.deepForest} />
          <Circle cx="20" cy="30" r="1.5" fill={BrandPalette.deepForest} />
          <Circle cx="26" cy="30" r="1.5" fill={BrandPalette.deepForest} />
        </Svg>
      );
  }
}

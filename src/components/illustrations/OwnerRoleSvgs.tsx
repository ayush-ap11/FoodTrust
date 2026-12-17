import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import type { OwnerRole } from '@/types/profile';

export interface RoleSvgProps {
  role: OwnerRole;
  size?: number;
}

/**
 * Custom SVG illustrations for each of the 6 OwnerRole IDs.
 */
export function OwnerRoleSvg({ role, size = 40 }: RoleSvgProps) {
  switch (role) {
    case 'owner':
      // Small storefront and key
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Rect x="7" y="18" width="24" height="19" rx="3" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Path d="M5 18L8 10H30L33 18H5Z" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.5" strokeLinejoin="round" />
          <Rect x="11" y="25" width="7" height="12" rx="1.5" fill={BrandPalette.emerald} />
          <Rect x="21" y="24" width="6" height="6" rx="1.5" fill={BrandPalette.freshGreen} />
          {/* Key */}
          <Circle cx="34.5" cy="27.5" r="4.5" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Circle cx="34.5" cy="27.5" r="1.4" fill={BrandPalette.white} />
          <Path d="M34.5 32V40M34.5 37H37.5" stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinecap="round" />
        </Svg>
      );

    case 'co_owner':
      // Two business partners
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Circle cx="16" cy="15" r="5" fill="#D99B72" stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Path d="M8 34C8 27.5 11.5 24 16 24C20.5 24 24 27.5 24 34H8Z" fill={BrandPalette.emerald} />
          <Circle cx="28.5" cy="16.5" r="4.6" fill="#C98860" stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Path d="M21 34C21 28.5 24.3 25.5 28.5 25.5C32.7 25.5 36 28.5 36 34H21Z" fill={BrandPalette.freshGreen} stroke={BrandPalette.deepForest} strokeWidth="1.3" />
        </Svg>
      );

    case 'manager':
      // Clipboard and task checklist
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Rect x="10" y="9" width="24" height="29" rx="4" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="16" y="6" width="12" height="5.5" rx="2.5" fill={BrandPalette.emerald} />
          <Path d="M15 20L17 22L20.5 18.5" fill="none" stroke={BrandPalette.emerald} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x="23" y="19.5" width="7" height="2.2" rx="1.1" fill={BrandPalette.deepForest} opacity={0.5} />
          <Path d="M15 27.5L17 29.5L20.5 26" fill="none" stroke={BrandPalette.warmOrange} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x="23" y="27" width="7" height="2.2" rx="1.1" fill={BrandPalette.deepForest} opacity={0.5} />
        </Svg>
      );

    case 'cook':
      // Chef hat and cooking spoon
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Path
            d="M12 22C8.8 22 7 19.6 7 16.8C7 14.3 8.8 12.2 11.3 11.8C12.3 9.2 14.9 7.5 18 7.5C21.1 7.5 23.7 9.2 24.7 11.8C27.2 12.2 29 14.3 29 16.8C29 19.6 27.2 22 24 22V28H12V22Z"
            fill={BrandPalette.white}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <Rect x="12" y="26" width="12" height="4" rx="1.5" fill={BrandPalette.emerald} />
          {/* Cooking spoon */}
          <Circle cx="34" cy="16" r="4.5" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Path d="M34 20.5V36" stroke={BrandPalette.naturalWood} strokeWidth="2.6" strokeLinecap="round" />
        </Svg>
      );

    case 'food_safety_supervisor':
      // Inspection clipboard and shield
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Rect x="8" y="9" width="21" height="27" rx="3.5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="13.5" y="6.5" width="10" height="4.5" rx="2" fill={BrandPalette.emerald} />
          <Rect x="13" y="17" width="11" height="2.2" rx="1.1" fill={BrandPalette.deepForest} opacity={0.4} />
          <Rect x="13" y="23" width="8" height="2.2" rx="1.1" fill={BrandPalette.deepForest} opacity={0.4} />
          {/* Shield */}
          <Path
            d="M31 20L38.5 23V29.5C38.5 34.2 35 37.8 31 39.2C27 37.8 23.5 34.2 23.5 29.5V23L31 20Z"
            fill={BrandPalette.freshGreen}
            stroke={BrandPalette.white}
            strokeWidth="1.8"
          />
          <Path d="M28.3 29.5L30.2 31.4L33.8 27.6" fill="none" stroke={BrandPalette.white} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    case 'other':
    default:
      // Professional identification badge
      return (
        <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false}>
          <Rect x="9" y="11" width="26" height="25" rx="4.5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="18" y="7" width="8" height="5" rx="2" fill={BrandPalette.emerald} />
          <Circle cx="17.5" cy="22" r="3.5" fill={BrandPalette.warmOrange} />
          <Path d="M13 30.5C13 27.8 15 26.5 17.5 26.5C20 26.5 22 27.8 22 30.5" fill={BrandPalette.emerald} />
          <Rect x="24.5" y="20" width="6.5" height="2.2" rx="1.1" fill={BrandPalette.deepForest} opacity={0.5} />
          <Rect x="24.5" y="25" width="5" height="2.2" rx="1.1" fill={BrandPalette.deepForest} opacity={0.35} />
        </Svg>
      );
  }
}

export function FostacCertificateSvg({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" accessible={false}>
      <Rect x="4" y="5" width="20" height="15" rx="3" fill={BrandPalette.coconutWhite} stroke={BrandPalette.emerald} strokeWidth="1.6" />
      <Rect x="7.5" y="9" width="9" height="2" rx="1" fill={BrandPalette.emerald} opacity={0.45} />
      <Rect x="7.5" y="13" width="6" height="2" rx="1" fill={BrandPalette.emerald} opacity={0.3} />
      <Circle cx="19.5" cy="17.5" r="4" fill={BrandPalette.warmOrange} stroke={BrandPalette.white} strokeWidth="1.2" />
      <Path d="M18 21L19.5 24.5L21 21" fill={BrandPalette.emerald} />
    </Svg>
  );
}

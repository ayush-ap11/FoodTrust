import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';
import type { BusinessCategoryId } from '@/types/profile';

export interface CategoryIllustrationProps {
  categoryId: BusinessCategoryId;
  selected?: boolean;
  size?: number;
}

export function CategoryIllustration({
  categoryId,
  selected = false,
  size = 34,
}: CategoryIllustrationProps) {
  const stroke = selected ? Colors.white : Colors.forestGreen;
  const accent = selected ? IllustrationColors.turmericYellow : Colors.emerald;
  const warm = selected ? IllustrationColors.turmericYellow : IllustrationColors.warmOrange;
  const red = selected ? Colors.white : IllustrationColors.tomatoRed;

  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" accessible={false}>
      {(() => {
        switch (categoryId) {
          case 'tea_coffee_stall':
            return (
              <>
                <Path d="M12 8C11 6 13 5 12 3M18 8C17 6 19 5 18 3" stroke={warm} strokeWidth="1.8" strokeLinecap="round" fill="none" />
                <Path d="M8 13H24L22 26H10L8 13Z" fill={warm} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
                <Path d="M23.5 15.5H26.5C27.8 15.5 28.5 16.5 28.5 18C28.5 19.5 27.5 20.5 26 20.5H23" fill="none" stroke={stroke} strokeWidth="1.8" />
                <Rect x="7" y="27" width="18" height="3" rx="1.5" fill={stroke} />
              </>
            );
          case 'pani_puri_chaat':
            return (
              <>
                <Circle cx="13" cy="14" r="5" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Circle cx="23" cy="14" r="5" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Path d="M6 19H30C30 26 24.5 30 18 30C11.5 30 6 26 6 19Z" fill={accent} stroke={stroke} strokeWidth="1.8" />
              </>
            );
          case 'restaurant':
            return (
              <>
                <Circle cx="18" cy="10" r="2" fill={stroke} />
                <Path d="M7 22C7 15.5 12 11 18 11C24 11 29 15.5 29 22H7Z" fill={accent} stroke={stroke} strokeWidth="1.8" />
                <Rect x="5" y="24" width="26" height="3.5" rx="1.75" fill={stroke} />
              </>
            );
          case 'bakery':
            return (
              <>
                <Path d="M7 22C7 14 11 10 18 10C25 10 29 14 29 22V26H7V22Z" fill={warm} stroke={stroke} strokeWidth="1.8" />
                <Path d="M13 14L15 18M18 13L20 17M23 14L24.5 18" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
              </>
            );
          case 'juice_fruit_centre':
            return (
              <>
                <Path d="M18 5L22 10" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
                <Path d="M11 12H25L23 29H13L11 12Z" fill={warm} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
                <Circle cx="24" cy="12" r="4.5" fill={red} stroke={stroke} strokeWidth="1.5" />
              </>
            );
          case 'dairy_products':
            return (
              <>
                <Rect x="13" y="6" width="10" height="4" rx="1.5" fill={stroke} />
                <Path d="M13 10H23L26 16V29H10V16L13 10Z" fill={selected ? Colors.white : IllustrationColors.cream} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
                <Rect x="13" y="19" width="10" height="5" rx="1.5" fill={accent} />
              </>
            );
          case 'food_truck':
            return (
              <>
                <Rect x="4" y="10" width="20" height="14" rx="3" fill={accent} stroke={stroke} strokeWidth="1.8" />
                <Path d="M24 14H30L32 19V24H24V14Z" fill={warm} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
                <Circle cx="11" cy="26" r="3.5" fill={stroke} />
                <Circle cx="26" cy="26" r="3.5" fill={stroke} />
              </>
            );
          case 'tiffin_service':
            return (
              <>
                <Path d="M12 8C12 6 14 5 18 5C22 5 24 6 24 8" fill="none" stroke={stroke} strokeWidth="1.8" />
                <Rect x="10" y="9" width="16" height="6" rx="2" fill={accent} stroke={stroke} strokeWidth="1.7" />
                <Rect x="10" y="16" width="16" height="6" rx="2" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Rect x="10" y="23" width="16" height="6" rx="2" fill={accent} stroke={stroke} strokeWidth="1.7" />
              </>
            );
          case 'street_food_vendor':
            return (
              <>
                <Path d="M5 10H31L29 16H7L5 10Z" fill={accent} stroke={stroke} strokeWidth="1.7" />
                <Rect x="7" y="16" width="22" height="11" rx="2" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Circle cx="11" cy="29" r="2.5" fill={stroke} />
                <Circle cx="25" cy="29" r="2.5" fill={stroke} />
              </>
            );
          case 'vada_pav_snacks':
            return (
              <>
                <Path d="M7 16C7 10.5 12 8 18 8C24 8 29 10.5 29 16H7Z" fill={warm} stroke={stroke} strokeWidth="1.8" />
                <Rect x="8" y="17" width="20" height="5" rx="2.5" fill={red} stroke={stroke} strokeWidth="1.5" />
                <Rect x="7" y="23" width="22" height="5" rx="2.5" fill={warm} stroke={stroke} strokeWidth="1.8" />
              </>
            );
          case 'dhaba':
            return (
              <>
                <Path d="M8 16H28C28 24 23.5 28 18 28C12.5 28 8 24 8 16Z" fill={warm} stroke={stroke} strokeWidth="1.8" />
                <Path d="M6 16H30" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
                <Path d="M13 10L15 7M18 10L18 6M23 10L21 7" stroke={red} strokeWidth="1.8" strokeLinecap="round" />
              </>
            );
          case 'sweet_shop':
            return (
              <>
                <Circle cx="18" cy="12" r="5" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Circle cx="12" cy="21" r="5" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Circle cx="24" cy="21" r="5" fill={warm} stroke={stroke} strokeWidth="1.7" />
                <Rect x="6" y="27" width="24" height="3" rx="1.5" fill={stroke} />
              </>
            );
          case 'cloud_kitchen':
            return (
              <>
                <Path
                  d="M10 25H26C29 25 31 23 31 20C31 17.5 29 15.5 26.5 15.5C25.8 11.5 22.3 9 18.5 9C14 9 10.5 12.2 10.2 16.5C7.5 17 5.5 19 5.5 21.5C5.5 23.5 7.5 25 10 25Z"
                  fill={accent}
                  stroke={stroke}
                  strokeWidth="1.8"
                />
              </>
            );
          case 'home_kitchen':
            return (
              <>
                <Path d="M6 17L18 7L30 17V29H6V17Z" fill={accent} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
                <Rect x="14" y="19" width="8" height="10" rx="1.5" fill={selected ? Colors.emerald : Colors.white} stroke={stroke} strokeWidth="1.5" />
              </>
            );
          case 'catering_service':
            return (
              <>
                <Rect x="7" y="15" width="22" height="9" rx="3" fill={accent} stroke={stroke} strokeWidth="1.8" />
                <Path d="M10 15C10 11 13.5 9 18 9C22.5 9 26 11 26 15" fill={warm} stroke={stroke} strokeWidth="1.8" />
                <Path d="M11 24V29M25 24V29" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
              </>
            );
          case 'canteen':
            return (
              <>
                <Rect x="6" y="9" width="24" height="18" rx="3" fill={accent} stroke={stroke} strokeWidth="1.8" />
                <Circle cx="13" cy="18" r="4" fill={warm} stroke={stroke} strokeWidth="1.5" />
                <Rect x="20" y="14" width="6" height="8" rx="1.5" fill={selected ? Colors.white : Colors.white} stroke={stroke} strokeWidth="1.4" />
              </>
            );
          case 'other':
            return (
              <>
                <Circle cx="18" cy="18" r="11" fill={accent} stroke={stroke} strokeWidth="1.8" />
                <Path d="M18 13V23M13 18H23" stroke={selected ? Colors.forestGreen : Colors.white} strokeWidth="2.2" strokeLinecap="round" />
              </>
            );
        }
      })()}
    </Svg>
  );
}

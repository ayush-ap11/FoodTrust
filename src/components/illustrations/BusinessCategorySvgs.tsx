import React, { memo } from 'react';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';
import type { BusinessCategoryId } from '@/types/profile';

export interface BusinessCategorySvgProps {
  categoryId: BusinessCategoryId | string;
  size?: number;
}

/**
 * 17 original layered SVG illustrations with soft contact shadows,
 * subtle top-left highlights, and authentic Indian food proportions.
 */
export const BusinessCategorySvg = memo(function BusinessCategorySvg({
  categoryId,
  size = 76,
}: BusinessCategorySvgProps) {
  switch (categoryId) {
    case 'street_food_vendor':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="69" rx="26" ry="4" fill="rgba(16,39,31,0.09)" />
          <Rect x="16" y="34" width="48" height="30" rx="5" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="2" />
          <Rect x="13" y="45" width="54" height="6" rx="2.5" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="18" y="51" width="44" height="13" rx="2" fill={BrandPalette.emerald} />
          <Rect x="22" y="37" width="12" height="8" rx="2" fill={BrandPalette.warmOrange} />
          <Rect x="37" y="38" width="11" height="7" rx="2" fill="#E3EAE6" stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          <Circle cx="55" cy="41" r="4" fill={BrandPalette.tomatoRed} />
          <Path d="M12 34L17 18H63L68 34H12Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="2" strokeLinejoin="round" />
          <Path d="M25 18L22 34H32L34 18H25ZM46 18L48 34H58L55 18H46Z" fill={BrandPalette.white} />
        </Svg>
      );

    case 'pani_puri_chaat':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="27" ry="4.5" fill="rgba(16,39,31,0.09)" />
          {/* Serving plate */}
          <Ellipse cx="40" cy="54" rx="28" ry="12" fill="#E6ECE9" stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Ellipse cx="40" cy="52" rx="23" ry="8.5" fill={BrandPalette.white} />
          {/* Crispy puris */}
          <Circle cx="26" cy="48" r="8" fill="#E69A3A" stroke={BrandPalette.naturalWood} strokeWidth="1.4" />
          <Ellipse cx="24" cy="45" rx="3" ry="1.8" fill="#FAD08A" />
          <Circle cx="39" cy="43" r="8.5" fill="#E8A042" stroke={BrandPalette.naturalWood} strokeWidth="1.4" />
          <Ellipse cx="37" cy="40" rx="3" ry="1.8" fill="#FAD08A" />
          <Circle cx="34" cy="53" r="7.5" fill="#DF8E2E" stroke={BrandPalette.naturalWood} strokeWidth="1.4" />
          {/* Green pani bowl */}
          <Ellipse cx="54" cy="48" rx="10" ry="6" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.5" />
          <Ellipse cx="54" cy="47" rx="8" ry="4.2" fill={BrandPalette.freshGreen} />
          {/* Chutney dot */}
          <Circle cx="46" cy="55" r="3.5" fill={BrandPalette.tomatoRed} />
        </Svg>
      );

    case 'vada_pav_snacks':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="25" ry="4.5" fill="rgba(16,39,31,0.09)" />
          {/* Bottom pav */}
          <Rect x="16" y="46" width="46" height="16" rx="7" fill="#F2C88B" stroke={BrandPalette.naturalWood} strokeWidth="1.6" />
          {/* Golden batata vada */}
          <Ellipse cx="39" cy="44" rx="19" ry="9" fill={BrandPalette.turmericYellow} stroke="#B87A00" strokeWidth="1.5" />
          {/* Dry garlic chutney */}
          <Path d="M22 47Q38 51 54 47" stroke={BrandPalette.tomatoRed} strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Top pav */}
          <Path d="M15 41C15 27 25 22 39 22C53 22 63 27 63 41H15Z" fill="#F6D5A1" stroke={BrandPalette.naturalWood} strokeWidth="1.6" />
          <Ellipse cx="33" cy="29" rx="8" ry="3" fill="#FFF0D4" opacity={0.7} />
          {/* Green chilli */}
          <Path d="M56 54C61 52 66 56 68 62C63 63 58 59 56 54Z" fill={BrandPalette.leafGreen} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
        </Svg>
      );

    case 'tea_coffee_stall':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="69" rx="26" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Stainless steel kettle */}
          <Path d="M34 34H58L62 60H30L34 34Z" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinejoin="round" />
          <Path d="M31 44L22 38L24 34L33 39" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.6" strokeLinejoin="round" />
          <Path d="M35 34C35 23 57 23 57 34" fill="none" stroke={BrandPalette.emerald} strokeWidth="3.5" strokeLinecap="round" />
          <Circle cx="46" cy="31" r="3" fill={BrandPalette.deepForest} />
          {/* Cutting chai glass */}
          <Path d="M16 44H32L30 64H18L16 44Z" fill="#E89448" stroke={BrandPalette.deepForest} strokeWidth="1.6" strokeLinejoin="round" />
          <Rect x="16" y="42" width="16" height="4" rx="1.5" fill="#F8EBDD" stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          {/* Steam */}
          <Path d="M21 37C20 33 23 31 22 27M27 37C26 33 29 31 28 27" fill="none" stroke={BrandPalette.emerald} strokeWidth="1.8" strokeLinecap="round" opacity={0.65} />
        </Svg>
      );

    case 'juice_fruit_centre':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="69" rx="24" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Straw */}
          <Path d="M44 16L39 36" stroke={BrandPalette.emerald} strokeWidth="3" strokeLinecap="round" />
          {/* Juice glass */}
          <Path d="M26 28H50L46 64H30L26 28Z" fill="#FFF7EA" stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinejoin="round" />
          <Path d="M27.5 34H48.5L45 62H31L27.5 34Z" fill={BrandPalette.warmOrange} />
          {/* Orange slice on rim */}
          <Circle cx="52" cy="30" r="9" fill={BrandPalette.carrotOrange} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Circle cx="52" cy="30" r="6.5" fill="#FFE0A3" />
          {/* Fresh apple/fruit beside glass */}
          <Circle cx="22" cy="56" r="8.5" fill={BrandPalette.tomatoRed} stroke={BrandPalette.deepForest} strokeWidth="1.4" />
          <Path d="M22 47C23 44 26 43 27 45" fill="none" stroke={BrandPalette.leafGreen} strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );

    case 'restaurant':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="28" ry="4.5" fill="rgba(16,39,31,0.09)" />
          {/* Steel Thali */}
          <Circle cx="40" cy="43" r="24" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Circle cx="40" cy="43" r="20" fill={BrandPalette.white} />
          {/* Rice */}
          <Circle cx="34" cy="49" r="7.5" fill={BrandPalette.coconutWhite} stroke="#D5DFDA" strokeWidth="1" />
          {/* Chapati */}
          <Circle cx="49" cy="48" r="7" fill="#E8B878" stroke={BrandPalette.naturalWood} strokeWidth="1" />
          {/* Curry katoris */}
          <Circle cx="31" cy="34" r="5.5" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          <Circle cx="43" cy="32" r="5" fill={BrandPalette.tomatoRed} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          <Circle cx="53" cy="36" r="4.5" fill={BrandPalette.freshGreen} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
        </Svg>
      );

    case 'dhaba':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="26" ry="4.5" fill="rgba(16,39,31,0.09)" />
          {/* Copper serving handi */}
          <Path d="M20 40H56C56 54 49 62 38 62C27 62 20 54 20 40Z" fill="#C96A32" stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Ellipse cx="38" cy="40" rx="18" ry="5.5" fill="#F29438" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Ellipse cx="38" cy="40" rx="14" ry="3.5" fill={BrandPalette.tomatoRed} />
          {/* Naan bread */}
          <Path d="M46 25C56 22 65 29 63 40C59 46 49 45 45 38C42 33 43 26 46 25Z" fill="#F0C78A" stroke={BrandPalette.naturalWood} strokeWidth="1.5" />
          <Circle cx="54" cy="33" r="1.4" fill={BrandPalette.naturalWood} />
          <Circle cx="58" cy="37" r="1.2" fill={BrandPalette.naturalWood} />
        </Svg>
      );

    case 'bakery':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="26" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Bread loaf */}
          <Path d="M16 42C16 32 23 26 34 26C45 26 52 32 52 42V58H16V42Z" fill="#E6A95C" stroke={BrandPalette.naturalWood} strokeWidth="1.6" />
          <Path d="M24 33L30 37M34 32L40 36" stroke={BrandPalette.naturalWood} strokeWidth="1.6" strokeLinecap="round" />
          {/* Croissant */}
          <Path d="M42 54C44 45 56 43 64 52C60 58 48 59 42 54Z" fill={BrandPalette.warmOrange} stroke={BrandPalette.naturalWood} strokeWidth="1.5" />
          {/* Cupcake */}
          <Path d="M25 50H39L37 62H27L25 50Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.3" />
          <Path d="M23 50C23 44 27 41 32 41C37 41 41 44 41 50H23Z" fill="#FFF0F0" stroke={BrandPalette.deepForest} strokeWidth="1.3" />
          <Circle cx="32" cy="40" r="2.5" fill={BrandPalette.tomatoRed} />
        </Svg>
      );

    case 'sweet_shop':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="26" ry="4" fill="rgba(16,39,31,0.09)" />
          <Ellipse cx="40" cy="56" rx="26" ry="9" fill="#E6ECE9" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          {/* Laddoo */}
          <Circle cx="26" cy="48" r="8" fill={BrandPalette.turmericYellow} stroke="#B87A00" strokeWidth="1.4" />
          <Circle cx="24" cy="45" r="2" fill="#FFF2B2" />
          {/* Kaju Katli diamond */}
          <Polygon points="44,36 56,44 44,53 32,44" fill={BrandPalette.coconutWhite} stroke="#B8C4BE" strokeWidth="1.5" />
          {/* Jalebi coil */}
          <Circle cx="54" cy="51" r="7.5" fill="none" stroke={BrandPalette.carrotOrange} strokeWidth="3.2" />
          <Circle cx="54" cy="51" r="3.5" fill="none" stroke={BrandPalette.warmOrange} strokeWidth="2.4" />
        </Svg>
      );

    case 'dairy_products':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="24" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Milk bottle */}
          <Path d="M24 22H34L36 32V60C36 62.2 34.2 64 32 64H26C23.8 64 22 62.2 22 60V32L24 22Z" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Rect x="23" y="18" width="12" height="5" rx="2" fill={BrandPalette.emerald} />
          <Rect x="24" y="40" width="10" height="10" rx="2" fill="#EDF6F1" />
          {/* Curd bowl */}
          <Path d="M42 48H64C64 57 59 63 53 63C47 63 42 57 42 48Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Ellipse cx="53" cy="48" rx="11" ry="4" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.3" />
          {/* Paneer cubes */}
          <Rect x="44" y="34" width="10" height="9" rx="2" fill={BrandPalette.coconutWhite} stroke="#C2CEC8" strokeWidth="1.4" />
          <Rect x="51" y="30" width="9" height="8" rx="2" fill={BrandPalette.white} stroke="#C2CEC8" strokeWidth="1.4" />
        </Svg>
      );

    case 'tiffin_service':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="69" rx="22" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Handle */}
          <Path d="M31 24V18C31 15.8 32.8 14 35 14H45C47.2 14 49 15.8 49 18V24" fill="none" stroke={BrandPalette.deepForest} strokeWidth="2.4" />
          {/* 3-tier steel dabba */}
          <Rect x="26" y="24" width="28" height="13" rx="3" fill="#E3EAE6" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="26" y="37" width="28" height="13" rx="3" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          <Rect x="26" y="50" width="28" height="13" rx="3" fill="#D2DDD7" stroke={BrandPalette.deepForest} strokeWidth="1.6" />
          {/* Side latches */}
          <Rect x="22" y="28" width="4" height="28" rx="2" fill={BrandPalette.emerald} />
          <Rect x="54" y="28" width="4" height="28" rx="2" fill={BrandPalette.emerald} />
        </Svg>
      );

    case 'cloud_kitchen':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="25" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Cloud silhouette */}
          <Path d="M24 34C20 34 17 31 17 27C17 23.5 19.5 20.8 22.8 20.2C24.5 16.5 28.2 14 32.5 14C37.5 14 41.7 17.3 43 21.8C46.5 22.2 49 25 49 28.5C49 31.8 46.2 34 43 34H24Z" fill="#EDF6F1" stroke={BrandPalette.emerald} strokeWidth="1.6" />
          {/* Takeaway box */}
          <Rect x="20" y="38" width="40" height="24" rx="5" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Rect x="20" y="38" width="40" height="7" rx="3" fill={BrandPalette.emerald} />
          <Circle cx="40" cy="53" r="5" fill={BrandPalette.white} />
        </Svg>
      );

    case 'home_kitchen':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="26" ry="4" fill="rgba(16,39,31,0.09)" />
          <Path d="M14 36L40 16L66 36H14Z" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.8" strokeLinejoin="round" />
          <Rect x="20" y="36" width="40" height="26" rx="4" fill={BrandPalette.coconutWhite} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          {/* Cooking pot inside */}
          <Rect x="29" y="45" width="22" height="12" rx="4" fill={BrandPalette.emerald} />
          <Rect x="27" y="42" width="26" height="4" rx="2" fill={BrandPalette.deepForest} />
          <Circle cx="40" cy="40" r="2" fill={BrandPalette.warmOrange} />
        </Svg>
      );

    case 'food_truck':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="67" rx="28" ry="4" fill="rgba(16,39,31,0.09)" />
          <Path
            d="M12 28C12 24.7 14.7 22 18 22H48C50.5 22 52.8 23.4 54 25.6L61 34H65C67.2 34 69 35.8 69 38V52C69 54.2 67.2 56 65 56H15C13.3 56 12 54.7 12 53V28Z"
            fill={BrandPalette.emerald}
            stroke={BrandPalette.deepForest}
            strokeWidth="1.8"
          />
          <Rect x="18" y="30" width="26" height="14" rx="3" fill={BrandPalette.coconutWhite} />
          <Path d="M16 30H46" stroke={BrandPalette.warmOrange} strokeWidth="3.5" strokeLinecap="round" />
          <Rect x="51" y="31" width="11" height="9" rx="2" fill="#E3EAE6" />
          <Circle cx="24" cy="57" r="6.5" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="2.4" />
          <Circle cx="56" cy="57" r="6.5" fill={BrandPalette.white} stroke={BrandPalette.deepForest} strokeWidth="2.4" />
        </Svg>
      );

    case 'catering_service':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="68" rx="26" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Chafing dish stand */}
          <Path d="M22 48V62M58 48V62M18 62H62" stroke={BrandPalette.deepForest} strokeWidth="2" strokeLinecap="round" />
          {/* Dish pan */}
          <Rect x="16" y="40" width="48" height="10" rx="3" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          {/* Dome lid */}
          <Path d="M19 40C19 28 28 21 40 21C52 21 61 28 61 40H19Z" fill="#EBF1EE" stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Circle cx="40" cy="18" r="3" fill={BrandPalette.warmOrange} stroke={BrandPalette.deepForest} strokeWidth="1.2" />
          <Rect x="34" y="53" width="12" height="5" rx="2" fill={BrandPalette.warmOrange} />
        </Svg>
      );

    case 'canteen':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="67" rx="27" ry="4" fill="rgba(16,39,31,0.09)" />
          {/* Steel meal tray */}
          <Rect x="14" y="22" width="52" height="38" rx="6" fill="#DCE5E0" stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Rect x="19" y="27" width="13" height="11" rx="2.5" fill={BrandPalette.warmOrange} />
          <Rect x="35" y="27" width="13" height="11" rx="2.5" fill={BrandPalette.freshGreen} />
          <Rect x="51" y="27" width="10" height="11" rx="2.5" fill={BrandPalette.tomatoRed} />
          <Rect x="19" y="42" width="24" height="13" rx="3" fill={BrandPalette.coconutWhite} />
          <Rect x="46" y="42" width="15" height="13" rx="3" fill="#E8B878" />
        </Svg>
      );

    case 'other':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80" accessible={false}>
          <Ellipse cx="40" cy="67" rx="25" ry="4" fill="rgba(16,39,31,0.09)" />
          <Path d="M16 48C16 33 26.5 23 40 23C53.5 23 64 33 64 48H16Z" fill={BrandPalette.emerald} stroke={BrandPalette.deepForest} strokeWidth="1.8" />
          <Rect x="13" y="51" width="54" height="6" rx="3" fill={BrandPalette.deepForest} />
          <Circle cx="40" cy="19" r="4" fill={BrandPalette.warmOrange} />
          <Path d="M51 20C56 20 59 23 59 28C54 28 51 25 51 20Z" fill={BrandPalette.freshGreen} />
        </Svg>
      );
  }
});

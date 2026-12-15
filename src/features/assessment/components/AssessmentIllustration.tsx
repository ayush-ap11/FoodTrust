import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';
import type { AssessmentCategoryId } from '../types/assessment';

export function AssessmentIllustration({
  categoryId,
  size = 56,
}: {
  categoryId: AssessmentCategoryId;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56" accessible={false}>
      <Rect x="2" y="2" width="52" height="52" rx="15" fill={Colors.softMint} />
      {(() => {
        switch (categoryId) {
          case 'utensils_equipment':
            return (
              <>
                <Path d="M13 27H43C43 36 36.5 41 28 41C19.5 41 13 36 13 27Z" fill={IllustrationColors.steelLight} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="10" y="23" width="36" height="4" rx="2" fill={Colors.deepGreen} />
                <Circle cx="28" cy="18" r="3" fill={Colors.emerald} />
              </>
            );
          case 'water_ice_safety':
            return (
              <>
                <Rect x="17" y="14" width="22" height="28" rx="5" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="20" y="24" width="16" height="14" rx="3" fill={Colors.emerald} />
                <Rect x="22" y="10" width="12" height="4" rx="1.5" fill={Colors.deepGreen} />
              </>
            );
          case 'food_prep_storage':
            return (
              <>
                <Circle cx="22" cy="30" r="10" fill={IllustrationColors.warmOrange} stroke={Colors.deepGreen} strokeWidth="1.8" />
                <Circle cx="36" cy="32" r="8" fill={IllustrationColors.turmericYellow} stroke={Colors.deepGreen} strokeWidth="1.8" />
                <Path d="M22 20V25" stroke={Colors.emerald} strokeWidth="2.2" strokeLinecap="round" />
              </>
            );
          case 'personal_hygiene':
            return (
              <>
                <Path d="M16 30H40C40 37 34.5 42 28 42C21.5 42 16 37 16 30Z" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Path d="M28 13V24" stroke={Colors.emerald} strokeWidth="2.8" strokeLinecap="round" />
                <Circle cx="35" cy="22" r="4" fill={IllustrationColors.warmOrange} />
              </>
            );
          case 'oil_ingredients':
            return (
              <>
                <Rect x="19" y="17" width="18" height="25" rx="5" fill={IllustrationColors.turmericYellow} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="23" y="12" width="10" height="5" rx="1.5" fill={Colors.deepGreen} />
                <Rect x="22" y="25" width="12" height="8" rx="2" fill={Colors.white} />
              </>
            );
          case 'cleaning_waste':
            return (
              <>
                <Rect x="17" y="20" width="22" height="23" rx="4" fill={Colors.emerald} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="14" y="15" width="28" height="5" rx="2" fill={Colors.deepGreen} />
                <Rect x="23" y="11" width="10" height="4" rx="1.5" fill={Colors.deepGreen} />
              </>
            );
          case 'pest_control':
            return (
              <>
                <Circle cx="28" cy="28" r="14" fill={Colors.white} stroke={Colors.emerald} strokeWidth="2.2" />
                <Path d="M21 28.5L26 33.5L36 23" fill="none" stroke={Colors.emerald} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </>
            );
          case 'customer_allergies':
            return (
              <>
                <Rect x="14" y="16" width="28" height="24" rx="6" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="20" y="23" width="16" height="4" rx="2" fill={Colors.emerald} />
                <Rect x="20" y="30" width="11" height="4" rx="2" fill={Colors.borderStrong} />
              </>
            );
          case 'business_specific':
            return (
              <>
                <Path d="M13 20H43L40 28H16L13 20Z" fill={Colors.emerald} stroke={Colors.deepGreen} strokeWidth="1.8" />
                <Rect x="16" y="28" width="24" height="14" rx="3" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="1.8" />
                <Circle cx="28" cy="35" r="4" fill={IllustrationColors.warmOrange} />
              </>
            );
        }
      })()}
    </Svg>
  );
}

export function UtensilMaterialIcon({
  materialId,
  selected,
}: {
  materialId: string;
  selected: boolean;
}) {
  const stroke = selected ? Colors.white : Colors.deepGreen;
  const fill = selected
    ? IllustrationColors.turmericYellow
    : materialId === 'copper' || materialId === 'brass'
    ? IllustrationColors.warmOrange
    : materialId === 'iron' || materialId === 'cast_iron'
    ? '#5C6662'
    : IllustrationColors.steelLight;

  return (
    <Svg width={32} height={32} viewBox="0 0 32 32" accessible={false}>
      {materialId === 'ceramic' || materialId === 'glass' ? (
        <Path d="M6 14H26C26 21 21.5 25 16 25C10.5 25 6 21 6 14Z" fill={fill} stroke={stroke} strokeWidth="1.8" />
      ) : materialId === 'food_grade_plastic' ? (
        <>
          <Rect x="7" y="11" width="18" height="14" rx="3" fill={fill} stroke={stroke} strokeWidth="1.8" />
          <Rect x="6" y="9" width="20" height="3.5" rx="1.5" fill={stroke} />
        </>
      ) : (
        <>
          <Path d="M7 14H25L23.5 24H8.5L7 14Z" fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <Rect x="5" y="12" width="22" height="3" rx="1.5" fill={stroke} />
        </>
      )}
    </Svg>
  );
}

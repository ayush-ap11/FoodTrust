import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';
import type { PhotoCategoryId } from '@/types/premises';

export type PremisesSvgKind =
  | 'hero_kitchen'
  | 'camera'
  | 'location_pin'
  | 'complete'
  | PhotoCategoryId;

export function PremisesIllustration({
  kind = 'hero_kitchen',
  size = 56,
}: {
  kind?: PremisesSvgKind;
  size?: number;
}) {
  if (kind === 'hero_kitchen') {
    return (
      <Svg width="100%" height={132} viewBox="0 0 280 132" accessible={false}>
        <Rect x="16" y="114" width="248" height="4" rx="2" fill={Colors.border} />
        <Rect x="36" y="24" width="208" height="90" rx="12" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2.2" />
        {/* Kitchen counter */}
        <Rect x="48" y="74" width="184" height="10" rx="3" fill={IllustrationColors.steelLight} stroke={Colors.deepGreen} strokeWidth="1.8" />
        <Rect x="54" y="84" width="172" height="30" fill={Colors.emerald} />
        {/* Refrigerator on left */}
        <Rect x="52" y="34" width="34" height="40" rx="4" fill={Colors.softMint} stroke={Colors.deepGreen} strokeWidth="1.8" />
        <Rect x="56" y="48" width="26" height="1.8" fill={Colors.deepGreen} />
        {/* Utensils & pot on counter */}
        <Path d="M104 62H132C132 70 126 74 118 74C110 74 104 70 104 62Z" fill={IllustrationColors.warmOrange} stroke={Colors.deepGreen} strokeWidth="1.8" />
        <Rect x="150" y="64" width="26" height="10" rx="3" fill={IllustrationColors.turmericYellow} stroke={Colors.deepGreen} strokeWidth="1.6" />
        {/* Handwashing tap on right */}
        <Rect x="192" y="58" width="28" height="16" rx="3" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="1.6" />
        <Path d="M206 46V58" stroke={Colors.emerald} strokeWidth="2.5" strokeLinecap="round" />
        {/* Camera badge */}
        <Circle cx="236" cy="30" r="16" fill={Colors.emerald} stroke={Colors.white} strokeWidth="2.5" />
        <Rect x="227" y="24" width="18" height="12" rx="3" fill={Colors.white} />
        <Circle cx="236" cy="30" r="3.2" fill={Colors.emerald} />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}>
      <Rect x="2" y="2" width="44" height="44" rx="13" fill={Colors.softMint} />
      {(() => {
        switch (kind) {
          case 'camera':
            return (
              <>
                <Rect x="10" y="16" width="28" height="20" rx="5" fill={Colors.emerald} />
                <Rect x="18" y="12" width="12" height="5" rx="2" fill={Colors.deepGreen} />
                <Circle cx="24" cy="26" r="6" fill={Colors.white} />
                <Circle cx="24" cy="26" r="3" fill={Colors.emerald} />
              </>
            );
          case 'location_pin':
            return (
              <>
                <Path
                  d="M24 9C17.5 9 13 13.8 13 19.8C13 28 24 39 24 39C24 39 35 28 35 19.8C35 13.8 30.5 9 24 9Z"
                  fill={IllustrationColors.warmOrange}
                  stroke={Colors.deepGreen}
                  strokeWidth="2"
                />
                <Circle cx="24" cy="19.5" r="4.5" fill={Colors.white} />
              </>
            );
          case 'complete':
            return (
              <>
                <Circle cx="24" cy="24" r="14" fill={Colors.emerald} />
                <Path d="M17.5 24.5L22 29L31 19.5" fill="none" stroke={Colors.white} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </>
            );
          case 'WATER_SOURCE':
          case 'ICE_STORAGE':
            return (
              <>
                <Rect x="15" y="12" width="18" height="24" rx="4" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="18" y="20" width="12" height="12" rx="2" fill={Colors.emerald} />
                <Rect x="19" y="9" width="10" height="4" rx="1.5" fill={Colors.deepGreen} />
              </>
            );
          case 'HANDWASHING_AREA':
            return (
              <>
                <Path d="M14 26H34C34 32 29.5 36 24 36C18.5 36 14 32 14 26Z" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Path d="M24 12V22" stroke={Colors.emerald} strokeWidth="2.5" strokeLinecap="round" />
                <Circle cx="30" cy="20" r="3.5" fill={IllustrationColors.warmOrange} />
              </>
            );
          case 'REFRIGERATOR':
          case 'RAW_MEAT_STORAGE':
          case 'MILK_DAIRY_STORAGE':
            return (
              <>
                <Rect x="15" y="9" width="18" height="30" rx="4" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="15" y="20" width="18" height="2" fill={Colors.deepGreen} />
                <Rect x="28" y="13" width="2" height="4" rx="1" fill={Colors.emerald} />
                <Rect x="28" y="24" width="2" height="6" rx="1" fill={Colors.emerald} />
              </>
            );
          case 'WASTE_DISPOSAL':
            return (
              <>
                <Rect x="15" y="17" width="18" height="21" rx="3" fill={Colors.emerald} stroke={Colors.deepGreen} strokeWidth="1.8" />
                <Rect x="13" y="13" width="22" height="4" rx="2" fill={Colors.deepGreen} />
                <Rect x="20" y="10" width="8" height="3" rx="1.5" fill={Colors.deepGreen} />
              </>
            );
          case 'COOKING_UTENSILS':
          case 'COOKING_EQUIPMENT':
            return (
              <>
                <Path d="M12 24H36C36 31 30.5 35 24 35C17.5 35 12 31 12 24Z" fill={IllustrationColors.warmOrange} stroke={Colors.deepGreen} strokeWidth="2" />
                <Rect x="10" y="21" width="28" height="3.5" rx="1.75" fill={Colors.deepGreen} />
                <Circle cx="24" cy="14" r="3.5" fill={IllustrationColors.turmericYellow} />
              </>
            );
          default:
            return (
              <>
                <Rect x="11" y="15" width="26" height="21" rx="4" fill={Colors.white} stroke={Colors.deepGreen} strokeWidth="2" />
                <Path d="M9 15H39L37 21H11L9 15Z" fill={Colors.emerald} stroke={Colors.deepGreen} strokeWidth="1.6" />
                <Circle cx="24" cy="28" r="4" fill={IllustrationColors.warmOrange} />
              </>
            );
        }
      })()}
    </Svg>
  );
}

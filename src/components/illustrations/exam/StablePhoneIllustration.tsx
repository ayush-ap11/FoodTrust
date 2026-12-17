import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ExamIllustrationProps } from './ExamOverviewIllustration';

export function StablePhoneIllustration({
  width = 88,
  height = 72,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 88 72" fill="none">
      <Rect x="8" y="8" width="72" height="56" rx="10" fill="#F0FDF4" />
      {/* Desk / stand base */}
      <Path
        d="M28 58 H60"
        stroke="#53655F"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Path
        d="M40 46 L35 58 M48 46 L53 58"
        stroke="#53655F"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Vertical smartphone */}
      <Rect x="34" y="15" width="20" height="34" rx="4.5" fill="#17231E" />
      <Rect x="36.5" y="18" width="15" height="28" rx="2.5" fill="#FFFFFF" />
      {/* Eye-level face guide inside screen */}
      <Circle cx="44" cy="28" r="4" fill="#32C982" fillOpacity="0.35" stroke="#00875F" strokeWidth="1.3" />
      <Rect x="39" y="36" width="10" height="3" rx="1.5" fill="#00875F" />
    </Svg>
  );
}

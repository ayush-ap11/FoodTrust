import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ExamIllustrationProps } from './ExamOverviewIllustration';

export function WhiteWallIllustration({
  width = 88,
  height = 72,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 88 72" fill="none">
      {/* Plain white wall */}
      <Rect
        x="10"
        y="8"
        width="68"
        height="52"
        rx="10"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="1.8"
      />
      {/* Candidate silhouette */}
      <Circle cx="44" cy="30" r="10" fill="#E3A87C" />
      <Path
        d="M34 28 C34 21 39 18 44 18 C49 18 54 21 54 28 C50 25 38 25 34 28 Z"
        fill="#17231E"
      />
      <Path
        d="M27 56 C27 45 35 41 44 41 C53 41 61 45 61 56 Z"
        fill="#00875F"
      />
      {/* Emerald checkmark badge */}
      <Circle cx="68" cy="18" r="9" fill="#00875F" />
      <Path
        d="M64 18 L67 21 L72.5 15"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ExamIllustrationProps } from './ExamOverviewIllustration';

export function GoodLightingIllustration({
  width = 88,
  height = 72,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 88 72" fill="none">
      <Rect x="8" y="8" width="72" height="56" rx="10" fill="#FFFBEB" />
      {/* Warm front light source */}
      <Circle cx="24" cy="23" r="7.5" fill="#FF9F43" />
      <Path
        d="M24 12 V14 M24 32 V34 M13 23 H15 M33 23 H35 M16.5 15.5 L18 17 M30 29 L31.5 30.5"
        stroke="#FF9F43"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Candidate well-lit */}
      <Circle cx="53" cy="31" r="10.5" fill="#E3A87C" />
      <Path
        d="M42.5 29 C42.5 22 47.5 19 53 19 C58.5 19 63.5 22 63.5 29 Z"
        fill="#17231E"
      />
      <Path
        d="M36 57 C36 46 44 42 53 42 C62 42 70 46 70 57 Z"
        fill="#00875F"
      />
      <Circle cx="49.5" cy="31" r="1.4" fill="#17231E" />
      <Circle cx="56.5" cy="31" r="1.4" fill="#17231E" />
      <Path
        d="M50 35.5 C51.5 37 54.5 37 56 35.5"
        stroke="#17231E"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

import React from 'react';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import type { ExamIllustrationProps } from './ExamOverviewIllustration';

export function ExamSubmittedIllustration({
  width = 164,
  height = 128,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 164 128" fill="none">
      <Defs>
        <LinearGradient id="examSubBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ECFDF5" />
          <Stop offset="1" stopColor="#F8FAFC" />
        </LinearGradient>
      </Defs>

      <Circle cx="82" cy="64" r="52" fill="url(#examSubBg)" />

      {/* Completed exam sheet */}
      <Rect
        x="48"
        y="20"
        width="58"
        height="84"
        rx="10"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2"
      />
      <Rect x="58" y="34" width="38" height="4" rx="2" fill="#00875F" fillOpacity="0.25" />
      <Rect x="58" y="46" width="32" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="58" y="58" width="36" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="58" y="70" width="26" height="4" rx="2" fill="#E2E8F0" />

      {/* Emerald checkmark badge */}
      <Circle cx="106" cy="84" r="18" fill="#00875F" stroke="#FFFFFF" strokeWidth="3" />
      <Path
        d="M98 84 L103.5 89.5 L114.5 78"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Subtle food safety leaf accent */}
      <Path
        d="M34 80 C40 71 49 72 49 80 C43 84 37 84 34 80 Z"
        fill="#32C982"
      />
    </Svg>
  );
}

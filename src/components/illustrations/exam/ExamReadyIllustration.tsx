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

export function ExamReadyIllustration({
  width = 164,
  height = 128,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 164 128" fill="none">
      <Defs>
        <LinearGradient id="examReadyBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ECFDF5" />
          <Stop offset="1" stopColor="#F8FAFC" />
        </LinearGradient>
        <LinearGradient id="examReadyShield" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#32C982" />
          <Stop offset="1" stopColor="#00875F" />
        </LinearGradient>
      </Defs>

      <Circle cx="82" cy="64" r="54" fill="url(#examReadyBg)" />

      {/* Clipboard */}
      <Rect
        x="48"
        y="22"
        width="56"
        height="82"
        rx="10"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2"
      />
      <Rect x="64" y="16" width="24" height="10" rx="4" fill="#043D2E" />
      <Rect x="58" y="38" width="36" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="58" y="50" width="28" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="58" y="62" width="32" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="58" y="76" width="22" height="6" rx="3" fill="#D1FAE5" />

      {/* Shield with emerald checkmark */}
      <Path
        d="M110 48 L130 55 V70 C130 82 121 90 110 95 C99 90 90 82 90 70 V55 L110 48 Z"
        fill="url(#examReadyShield)"
        stroke="#FFFFFF"
        strokeWidth="2.5"
      />
      <Path
        d="M102 71 L108 77 L119 65"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Small leaf food accent */}
      <Path
        d="M32 82 C38 72 48 73 48 82 C42 86 35 86 32 82 Z"
        fill="#32C982"
      />
      <Circle cx="36" cy="48" r="6" fill="#FF9F43" />
    </Svg>
  );
}

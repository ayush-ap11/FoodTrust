import React from 'react';
import Svg, { Circle, Rect } from 'react-native-svg';
import type { ExamIllustrationProps } from './ExamOverviewIllustration';

export function ExamPermissionIllustration({
  width = 84,
  height = 68,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 84 68" fill="none">
      <Circle cx="42" cy="34" r="28" fill="#ECFDF5" />
      <Rect
        x="22"
        y="22"
        width="40"
        height="26"
        rx="7"
        fill="#FFFFFF"
        stroke="#00875F"
        strokeWidth="2"
      />
      <Circle cx="42" cy="35" r="7.5" fill="#00875F" />
      <Circle cx="42" cy="35" r="3.5" fill="#FFFFFF" />
      <Rect x="34" y="18" width="16" height="5" rx="2.5" fill="#043D2E" />
    </Svg>
  );
}

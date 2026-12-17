import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function ExamProgressIllustration({ size = 76 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80" fill="none">
      <Rect x="8" y="8" width="64" height="64" rx="20" fill="#ECFDF5" />
      <Path
        d="M40 20L60 29L40 38L20 29L40 20Z"
        fill="#059669"
      />
      <Path
        d="M27 34V46C27 50 33 54 40 54C47 54 53 50 53 46V34"
        fill="#FFFFFF"
        stroke="#047857"
        strokeWidth="2.2"
      />
      <Circle cx="58" cy="43" r="3" fill="#F59E0B" />
      <Path d="M58 30V40" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

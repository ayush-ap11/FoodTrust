import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function EmptyDocumentsIllustration({ size = 92 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Circle cx="48" cy="48" r="40" fill="#F8FAFC" />
      <Path
        d="M24 34C24 30.6863 26.6863 28 30 28H42L47 33H66C69.3137 33 72 35.6863 72 39V63C72 66.3137 69.3137 69 66 69H30C26.6863 69 24 66.3137 24 63V34Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2.2"
      />
      <Rect x="34" y="45" width="28" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="34" y="53" width="18" height="4" rx="2" fill="#E2E8F0" />
      <Circle cx="67" cy="63" r="10" fill="#059669" />
      <Path d="M67 58.5V67.5M62.5 63H71.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

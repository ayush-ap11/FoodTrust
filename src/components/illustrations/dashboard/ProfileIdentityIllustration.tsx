import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function ProfileIdentityIllustration({ size = 68 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 72 72" fill="none">
      <Rect x="6" y="6" width="60" height="60" rx="20" fill="#ECFDF5" />
      <Circle cx="36" cy="28" r="10" fill="#059669" />
      <Path
        d="M20 52C20 44.268 27.1634 39 36 39C44.8366 39 52 44.268 52 52"
        stroke="#047857"
        strokeWidth="3"
        strokeLinecap="round"
        fill="#FFFFFF"
      />
    </Svg>
  );
}

import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function DocumentWalletIllustration({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Rect x="6" y="8" width="52" height="48" rx="16" fill="#ECFDF5" />
      <Path
        d="M15 22C15 19.7909 16.7909 18 19 18H28L32 22H45C47.2091 22 49 23.7909 49 26V44C49 46.2091 47.2091 48 45 48H19C16.7909 48 15 46.2091 15 44V22Z"
        fill="#FFFFFF"
        stroke="#059669"
        strokeWidth="2.2"
      />
      <Rect x="22" y="29" width="20" height="3" rx="1.5" fill="#A7F3D0" />
      <Rect x="22" y="36" width="14" height="3" rx="1.5" fill="#CBD5E1" />
      <Circle cx="44" cy="41" r="6" fill="#059669" />
      <Path d="M41.5 41L43.2 42.8L46.8 39" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

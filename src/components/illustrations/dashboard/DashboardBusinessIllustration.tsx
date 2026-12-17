import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export interface DashboardIllustrationProps {
  size?: number;
}

export function DashboardBusinessIllustration({ size = 56 }: DashboardIllustrationProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Rect x="6" y="8" width="52" height="48" rx="16" fill="#ECFDF5" />
      <Path
        d="M16 26C16 22.6863 18.6863 20 22 20H42C45.3137 20 48 22.6863 48 26V28H16V26Z"
        fill="#059669"
      />
      <Path d="M18 28H46V46C46 47.6569 44.6569 49 43 49H21C19.3431 49 18 47.6569 18 46V28Z" fill="#FFFFFF" stroke="#047857" strokeWidth="2" />
      <Rect x="24" y="34" width="16" height="9" rx="2.5" fill="#D1FAE5" />
      <Circle cx="23" cy="24" r="2" fill="#A7F3D0" />
      <Circle cx="32" cy="24" r="2" fill="#FDE68A" />
      <Circle cx="41" cy="24" r="2" fill="#A7F3D0" />
    </Svg>
  );
}

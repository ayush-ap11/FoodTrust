import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';

export function LocationIllustration() {
  return (
    <Svg width={84} height={72} viewBox="0 0 84 72" accessible={false}>
      <Rect x="2" y="6" width="80" height="60" rx="16" fill={Colors.surfaceSubtle} stroke={Colors.border} strokeWidth="1.5" />
      {/* Road / ground line */}
      <Rect x="14" y="54" width="56" height="4" rx="2" fill={Colors.borderStrong} />
      {/* Shop base */}
      <Rect x="16" y="31" width="32" height="23" rx="3" fill={Colors.white} stroke={Colors.forestGreen} strokeWidth="2" />
      <Path d="M14 25H50L48 32H16L14 25Z" fill={Colors.emerald} stroke={Colors.forestGreen} strokeWidth="1.6" />
      <Rect x="22" y="38" width="12" height="16" rx="2" fill={Colors.emerald} />
      {/* Map pin */}
      <Path
        d="M57 18C51.5 18 47 22.5 47 28C47 35.5 57 47 57 47C57 47 67 35.5 67 28C67 22.5 62.5 18 57 18Z"
        fill={IllustrationColors.warmOrange}
        stroke={Colors.forestGreen}
        strokeWidth="2"
      />
      <Circle cx="57" cy="28" r="4.2" fill={Colors.white} />
    </Svg>
  );
}

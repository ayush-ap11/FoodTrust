import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';

export function BusinessStallIllustration() {
  return (
    <Svg width={84} height={72} viewBox="0 0 84 72" accessible={false}>
      <Rect x="2" y="6" width="80" height="60" rx="16" fill={Colors.surfaceSubtle} stroke={Colors.border} strokeWidth="1.5" />
      {/* Shop body */}
      <Rect x="16" y="26" width="52" height="34" rx="4" fill={Colors.white} stroke={Colors.forestGreen} strokeWidth="2" />
      {/* Awning */}
      <Path d="M12 18H72L70 28H14L12 18Z" fill={Colors.emerald} stroke={Colors.forestGreen} strokeWidth="1.8" />
      <Rect x="25" y="18" width="10" height="10" fill={Colors.white} />
      <Rect x="49" y="18" width="10" height="10" fill={Colors.white} />
      {/* Counter & food */}
      <Rect x="14" y="42" width="56" height="5" rx="2" fill={IllustrationColors.steelLight} stroke={Colors.forestGreen} strokeWidth="1.5" />
      <Circle cx="30" cy="38" r="3.5" fill={IllustrationColors.warmOrange} />
      <Circle cx="40" cy="38" r="3.5" fill={IllustrationColors.turmericYellow} />
      <Rect x="48" y="34" width="12" height="8" rx="2" fill={Colors.emerald} />
      <Rect x="20" y="47" width="44" height="13" fill={Colors.emerald} />
    </Svg>
  );
}

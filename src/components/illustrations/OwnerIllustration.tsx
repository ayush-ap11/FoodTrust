import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';

export function OwnerIllustration() {
  return (
    <Svg width={84} height={72} viewBox="0 0 84 72" accessible={false}>
      <Rect x="2" y="6" width="80" height="60" rx="16" fill={Colors.surfaceSubtle} stroke={Colors.border} strokeWidth="1.5" />
      {/* Head */}
      <Circle cx="42" cy="26" r="10.5" fill={IllustrationColors.skinWarm} />
      {/* Clean cap */}
      <Path d="M31.5 23C31.5 16.5 36 13 42 13C48 13 52.5 16.5 52.5 23H31.5Z" fill={Colors.forestGreen} />
      <Rect x="30" y="21.5" width="24" height="3.5" rx="1.75" fill={Colors.emerald} />
      {/* Shoulders & Apron */}
      <Path
        d="M23 58C23 46 31 40 42 40C53 40 61 46 61 58H23Z"
        fill={Colors.emerald}
      />
      <Rect x="34" y="43" width="16" height="15" rx="3" fill={Colors.white} />
      {/* Small badge on apron */}
      <Circle cx="42" cy="49" r="3" fill={IllustrationColors.turmericYellow} />
    </Svg>
  );
}

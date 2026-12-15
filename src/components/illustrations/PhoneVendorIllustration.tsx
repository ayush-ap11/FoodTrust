import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';

export interface PhoneVendorIllustrationProps {
  mode?: 'login' | 'otp';
}

export function PhoneVendorIllustration({ mode = 'login' }: PhoneVendorIllustrationProps) {
  return (
    <Svg width={96} height={76} viewBox="0 0 96 76" accessible={false}>
      {/* Background plate */}
      <Rect x="4" y="8" width="88" height="60" rx="16" fill={Colors.surfaceSubtle} stroke={Colors.border} strokeWidth="1.5" />

      {/* Phone frame */}
      <Rect
        x="18"
        y="12"
        width="34"
        height="52"
        rx="7"
        fill={Colors.white}
        stroke={Colors.forestGreen}
        strokeWidth="2.2"
      />
      <Rect x="29" y="16" width="12" height="2.5" rx="1.25" fill={Colors.borderStrong} />

      {mode === 'login' ? (
        <>
          <Rect x="23" y="25" width="24" height="8" rx="3" fill={Colors.emerald} />
          <Rect x="23" y="37" width="24" height="5" rx="2.5" fill={Colors.border} />
          <Rect x="23" y="45" width="16" height="5" rx="2.5" fill={Colors.border} />
        </>
      ) : (
        <>
          <Circle cx="35" cy="34" r="9" fill={Colors.emerald} />
          <Path
            d="M31 34.5L33.8 37.2L39.5 31.5"
            fill="none"
            stroke={Colors.white}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Rect x="23" y="47" width="24" height="4" rx="2" fill={Colors.border} />
        </>
      )}

      {/* Food bowl / chai accent beside phone */}
      <Path
        d="M58 44H82C82 51 77 56 70 56C63 56 58 51 58 44Z"
        fill={IllustrationColors.warmOrange}
        stroke={Colors.forestGreen}
        strokeWidth="2"
      />
      <Circle cx="65" cy="40" r="4.5" fill={IllustrationColors.turmericYellow} />
      <Circle cx="74" cy="40" r="4" fill={IllustrationColors.tomatoRed} />
    </Svg>
  );
}

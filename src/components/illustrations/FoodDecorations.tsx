import React from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { BrandPalette } from '@/constants/tokens';

export interface DecoProps {
  size?: number;
}

export function MintLeafSvg({ size = 28 }: DecoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      <Path
        d="M6 25C6 13.5 14.5 6 26 6C26 17.5 18.5 25 6 25Z"
        fill={BrandPalette.freshGreen}
      />
      <Path
        d="M7 24C12 18.5 17.5 13.5 23.5 9"
        fill="none"
        stroke={BrandPalette.deepForest}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity={0.45}
      />
    </Svg>
  );
}

export function TomatoSvg({ size = 24 }: DecoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" accessible={false}>
      <Circle cx="14" cy="15.5" r="9.5" fill={BrandPalette.tomatoRed} />
      <Ellipse cx="11" cy="12.5" rx="2.6" ry="1.5" fill="#FF8A80" opacity={0.65} />
      <Path
        d="M14 5.5L15.8 8.5L19 7.8L16.5 10L17.5 12.5L14 10.8L10.5 12.5L11.5 10L9 7.8L12.2 8.5Z"
        fill={BrandPalette.leafGreen}
      />
    </Svg>
  );
}

export function ChilliSvg({ size = 26 }: DecoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" accessible={false}>
      <Path
        d="M19.5 7C21.5 10.5 20.2 18.5 13 22.2C9.8 23.8 6.5 23 5.5 21.2C8 20.5 11.8 18 14 13.5C15.5 10.5 16 7.5 17.8 6.5Z"
        fill={BrandPalette.tomatoRed}
      />
      <Path
        d="M18.2 6.8C18.5 4.8 20 3.5 22 3"
        fill="none"
        stroke={BrandPalette.leafGreen}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function SamosaSvg({ size = 28 }: DecoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      <Path
        d="M16 5L27 23C27.5 24.2 26.7 25.5 25.4 25.5H6.6C5.3 25.5 4.5 24.2 5 23L16 5Z"
        fill={BrandPalette.warmOrange}
        stroke={BrandPalette.naturalWood}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <Circle cx="14" cy="18" r="1.3" fill={BrandPalette.naturalWood} opacity={0.45} />
      <Circle cx="18.5" cy="20.5" r="1.1" fill={BrandPalette.naturalWood} opacity={0.45} />
      <Circle cx="16.5" cy="14" r="1" fill={BrandPalette.naturalWood} opacity={0.45} />
    </Svg>
  );
}

export function LemonSliceSvg({ size = 24 }: DecoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" accessible={false}>
      <Circle cx="14" cy="14" r="10.5" fill={BrandPalette.turmericYellow} />
      <Circle cx="14" cy="14" r="8.2" fill="#FFF8D6" />
      <Path
        d="M14 6.5V21.5M6.5 14H21.5M8.7 8.7L19.3 19.3M19.3 8.7L8.7 19.3"
        stroke={BrandPalette.turmericYellow}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function SparkleSvg({ size = 18 }: DecoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
        fill={BrandPalette.warmOrange}
      />
    </Svg>
  );
}

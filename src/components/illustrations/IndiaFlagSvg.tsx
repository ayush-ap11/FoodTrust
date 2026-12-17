import React from 'react';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';

export interface IndiaFlagSvgProps {
  width?: number;
  height?: number;
}

/**
 * Clean locally rendered vector Indian tricolour flag.
 */
export function IndiaFlagSvg({ width = 24, height = 16 }: IndiaFlagSvgProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 24 16" accessible={false}>
      <Rect x="0" y="0" width="24" height="16" rx="3" fill="#FFFFFF" />
      <Rect x="0" y="0" width="24" height="5.33" rx="2" fill="#FF9933" />
      <Rect x="0" y="3.5" width="24" height="1.83" fill="#FF9933" />
      <Rect x="0" y="10.67" width="24" height="5.33" rx="2" fill="#138808" />
      <Rect x="0" y="10.67" width="24" height="1.83" fill="#138808" />
      <G stroke="#000080" strokeWidth="0.6">
        <Circle cx="12" cy="8" r="2.1" fill="none" strokeWidth="0.7" />
        <Circle cx="12" cy="8" r="0.45" fill="#000080" stroke="none" />
        <Line x1="12" y1="6" x2="12" y2="10" />
        <Line x1="10" y1="8" x2="14" y2="8" />
        <Line x1="10.6" y1="6.6" x2="13.4" y2="9.4" />
        <Line x1="13.4" y1="6.6" x2="10.6" y2="9.4" />
      </G>
      <Rect
        x="0.3"
        y="0.3"
        width="23.4"
        height="15.4"
        rx="2.7"
        fill="none"
        stroke="rgba(23, 35, 30, 0.12)"
        strokeWidth="0.6"
      />
    </Svg>
  );
}

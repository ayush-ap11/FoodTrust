import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

export interface CameraAlignmentOverlayProps {
  active?: boolean;
  tone?: 'neutral' | 'emerald' | 'amber';
}

/**
 * Visual guidance overlay (oval face guide + corner brackets).
 */
export function CameraAlignmentOverlay({
  active = false,
  tone,
}: CameraAlignmentOverlayProps) {
  const resolvedTone = tone ?? (active ? 'emerald' : 'neutral');
  const strokeColor =
    resolvedTone === 'emerald'
      ? 'rgba(50, 201, 130, 0.88)'
      : resolvedTone === 'amber'
        ? 'rgba(217, 119, 6, 0.88)'
        : 'rgba(255, 255, 255, 0.72)';

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 240 280" fill="none">
        {/* Corner alignment brackets */}
        <Path
          d="M22 44 V26 C22 22 25 19 29 19 H47"
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M193 19 H211 C215 19 218 22 218 26 V44"
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M22 236 V254 C22 258 25 261 29 261 H47"
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M193 261 H211 C215 261 218 258 218 254 V236"
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Oval face position guide */}
        <Ellipse
          cx="120"
          cy="132"
          rx="54"
          ry="72"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeDasharray="6 6"
        />
      </Svg>
    </View>
  );
}

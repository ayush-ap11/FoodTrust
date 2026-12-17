import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export type ExamResultIllustrationVariant =
  | 'excellent'
  | 'qualified'
  | 'needs_improvement'
  | 'pending';

export interface ExamResultIllustrationProps {
  variant: ExamResultIllustrationVariant;
  width?: number;
  height?: number;
}

export function ExamResultIllustration({
  variant,
  width = 160,
  height = 126,
}: ExamResultIllustrationProps) {
  const accentColor =
    variant === 'needs_improvement'
      ? '#D97706'
      : variant === 'pending'
      ? '#64748B'
      : '#00875F';
  const bgStart =
    variant === 'needs_improvement'
      ? '#FEF3C7'
      : variant === 'pending'
      ? '#F1F5F9'
      : '#ECFDF5';

  return (
    <Svg width={width} height={height} viewBox="0 0 160 126" fill="none">
      <Defs>
        <LinearGradient id="examResBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={bgStart} />
          <Stop offset="1" stopColor="#FFFFFF" />
        </LinearGradient>
      </Defs>

      <Circle cx="80" cy="63" r="50" fill="url(#examResBg)" />

      {/* Exam sheet */}
      <Rect
        x="45"
        y="20"
        width="58"
        height="82"
        rx="11"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2"
      />
      <Rect x="56" y="34" width="36" height="4" rx="2" fill={accentColor} fillOpacity="0.28" />
      <Rect x="56" y="46" width="30" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="56" y="58" width="34" height="4" rx="2" fill="#E2E8F0" />
      <Rect x="56" y="70" width="24" height="4" rx="2" fill="#E2E8F0" />

      {/* Achievement ribbon / status badge */}
      <Circle cx="104" cy="82" r="18" fill={accentColor} stroke="#FFFFFF" strokeWidth="3" />
      {variant === 'pending' ? (
        <Path
          d="M104 75V83L109 86"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : variant === 'needs_improvement' ? (
        <Path
          d="M98 85L104 77L110 85"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <Path
          d="M96.5 82L101.8 87.3L112 76.5"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Subtle leaf accent */}
      <Path
        d="M32 79C38 70 47 71 47 79C41 83 35 83 32 79Z"
        fill="#32C982"
      />
    </Svg>
  );
}

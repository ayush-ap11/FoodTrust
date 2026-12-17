import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function AssessmentJourneyIllustration({ size = 76 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80" fill="none">
      <Rect x="8" y="8" width="64" height="64" rx="20" fill="#ECFDF5" />
      <Rect x="22" y="18" width="36" height="44" rx="8" fill="#FFFFFF" stroke="#059669" strokeWidth="2.2" />
      <Rect x="31" y="14" width="18" height="8" rx="4" fill="#059669" />
      <Circle cx="31" cy="34" r="3.5" fill="#10B981" />
      <Path d="M38 34H50" stroke="#064E3B" strokeWidth="2.2" strokeLinecap="round" />
      <Circle cx="31" cy="45" r="3.5" fill="#F59E0B" />
      <Path d="M38 45H48" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
      <Circle cx="31" cy="55" r="3.5" fill="#CBD5E1" />
      <Path d="M38 55H46" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

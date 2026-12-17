import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ExamIllustrationProps } from './ExamOverviewIllustration';

export function SingleCandidateIllustration({
  width = 88,
  height = 72,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 88 72" fill="none">
      <Rect x="8" y="8" width="72" height="56" rx="10" fill="#F8FAFC" />
      {/* Primary candidate */}
      <Circle cx="34" cy="30" r="10" fill="#E3A87C" />
      <Path
        d="M24 28 C24 21 29 18 34 18 C39 18 44 21 44 28 Z"
        fill="#17231E"
      />
      <Path
        d="M18 56 C18 45 25 41 34 41 C43 41 50 45 50 56 Z"
        fill="#00875F"
      />
      {/* Secondary prohibited person */}
      <Circle cx="63" cy="31" r="7.5" fill="#CBD5E1" />
      <Path
        d="M52 54 C52 46 57 42 63 42 C69 42 74 46 74 54 Z"
        fill="#CBD5E1"
      />
      {/* Red prohibition ring */}
      <Circle
        cx="63"
        cy="39"
        r="12"
        fill="#FFFFFF"
        fillOpacity="0.65"
        stroke="#D92D20"
        strokeWidth="2.2"
      />
      <Path
        d="M55 31 L71 47"
        stroke="#D92D20"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

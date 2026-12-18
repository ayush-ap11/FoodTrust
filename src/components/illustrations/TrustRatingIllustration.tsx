import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { RatingEligibilityStatus } from '@/features/rating/ratingTypes';

export interface TrustRatingIllustrationProps {
  status: RatingEligibilityStatus;
  size?: number;
}

/**
 * Clean, minimal SVG shield/award illustration for Food Knowledge & Trust Rating.
 * Uses restrained emerald, gold, and neutral tones on pure white.
 */
export function TrustRatingIllustration({
  status,
  size = 88,
}: TrustRatingIllustrationProps) {
  const isPositive = status === 'QUALIFIED' || status === 'PROVISIONAL';
  const accent = isPositive ? '#00875F' : status === 'UNDER_REVIEW' ? '#D97706' : '#64748B';
  const softFill = isPositive ? '#ECFDF5' : status === 'UNDER_REVIEW' ? '#FFFBEB' : '#F1F5F9';

  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Circle cx="48" cy="48" r="44" fill={softFill} />
      <Circle cx="48" cy="48" r="36" stroke={accent} strokeOpacity="0.18" strokeWidth="1.5" />
      <Path
        d="M48 18L26 27V46C26 60.5 35.4 73.1 48 78C60.6 73.1 70 60.5 70 46V27L48 18Z"
        fill="#FFFFFF"
        stroke={accent}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {isPositive ? (
        <Path
          d="M48 31L52.1 39.4L61.4 40.7L54.7 47.2L56.3 56.5L48 52.1L39.7 56.5L41.3 47.2L34.6 40.7L43.9 39.4L48 31Z"
          fill="#F59E0B"
          stroke="#D97706"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      ) : status === 'UNDER_REVIEW' ? (
        <>
          <Circle cx="48" cy="44" r="10" stroke="#D97706" strokeWidth="2.2" />
          <Path d="M48 39V45L52 47" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <Rect x="41" y="42" width="14" height="10" rx="3" stroke={accent} strokeWidth="2.2" />
      )}
    </Svg>
  );
}

import React from 'react';
import { GlassSurface, type GlassSurfaceProps } from './GlassSurface';

export type GlassPanelProps = GlassSurfaceProps;

/**
 * Elevated frosted glass panel for primary onboarding and assessment cards.
 */
export function GlassPanel({
  borderRadius = 26,
  blurIntensity = 34,
  padding = 20,
  shadowStrength = 'medium',
  ...rest
}: GlassPanelProps) {
  return (
    <GlassSurface
      borderRadius={borderRadius}
      blurIntensity={blurIntensity}
      padding={padding}
      shadowStrength={shadowStrength}
      {...rest}
    />
  );
}

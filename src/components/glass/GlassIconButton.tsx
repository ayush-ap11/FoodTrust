import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { DimensionsToken } from '@/constants/tokens';
import { GlassSurface, type GlassSurfaceProps } from './GlassSurface';

export interface GlassIconButtonProps
  extends Omit<GlassSurfaceProps, 'children' | 'padding' | 'borderRadius'> {
  icon: React.ReactNode;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Compact frosted glass icon button with >= 48dp touch target.
 */
export function GlassIconButton({
  icon,
  size = DimensionsToken.minTouchTarget,
  style,
  ...rest
}: GlassIconButtonProps) {
  const resolvedSize = Math.max(DimensionsToken.minTouchTarget, size);

  return (
    <GlassSurface
      borderRadius={resolvedSize / 2}
      padding={0}
      shadowStrength="soft"
      style={[{ width: resolvedSize, height: resolvedSize }, style]}
      contentStyle={styles.center}
      {...rest}
    >
      {icon}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  center: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

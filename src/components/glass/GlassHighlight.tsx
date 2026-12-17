import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassTokens } from '@/constants/tokens';

export interface GlassHighlightProps {
  borderRadius?: number;
  intensity?: 'subtle' | 'normal';
}

/**
 * Subtle inner specular highlight along the top edge of a glass surface.
 */
export function GlassHighlight({
  borderRadius = 24,
  intensity = 'normal',
}: GlassHighlightProps) {
  const topOpacity = intensity === 'subtle' ? 0.55 : 0.9;

  return (
    <View
      pointerEvents="none"
      style={[styles.container, { borderRadius }]}
    >
      <LinearGradient
        colors={[
          `rgba(255, 255, 255, ${topOpacity})`,
          GlassTokens.innerHighlightBottom,
        ]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.topSheen, { borderTopLeftRadius: borderRadius, borderTopRightRadius: borderRadius }]}
      />
      <View
        style={[
          styles.hairline,
          {
            borderTopLeftRadius: borderRadius,
            borderTopRightRadius: borderRadius,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  topSheen: {
    height: 28,
    width: '100%',
    opacity: 0.38,
  },
  hairline: {
    position: 'absolute',
    top: 0,
    left: 1,
    right: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
});

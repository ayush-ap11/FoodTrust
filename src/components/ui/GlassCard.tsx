import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Colors, Radii, Shadows, Spacing } from '@/constants/tokens';

export interface GlassCardProps {
  children: React.ReactNode;
  variant?: 'glass' | 'mint' | 'white' | 'emerald';
  style?: ViewStyle;
}

/**
 * Clean solid surface card following the 60-30-10 design system.
 * Legacy variant names ('glass', 'mint') are mapped to crisp solid surfaces.
 */
export function GlassCard({ children, variant = 'white', style }: GlassCardProps) {
  return (
    <View
      style={[
        styles.base,
        variant === 'white' && styles.white,
        variant === 'glass' && styles.white,
        variant === 'mint' && styles.subtle,
        variant === 'emerald' && styles.emerald,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.card,
    padding: Spacing.md,
    borderWidth: 1,
  },
  white: {
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  subtle: {
    backgroundColor: Colors.surfaceSubtle,
    borderColor: Colors.border,
  },
  emerald: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.forestGreen,
  },
});

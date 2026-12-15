import React from 'react';
import { Text, type TextProps, StyleSheet } from 'react-native';
import { Colors, Typography } from '@/constants/tokens';

export type AppTextVariant = keyof typeof Typography;

export interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
  color?: string;
}

export function AppText({
  variant = 'body',
  color = Colors.textPrimary,
  style,
  children,
  ...rest
}: AppTextProps) {
  return (
    <Text
      style={[Typography[variant], styles.base, { color }, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    // Extra vertical breathing room prevents Devanagari ascenders/descenders from clipping
    includeFontPadding: false,
  },
});

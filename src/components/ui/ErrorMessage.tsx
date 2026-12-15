import { AlertCircle } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface ErrorMessageProps {
  message?: string | null;
  style?: ViewStyle;
}

export function ErrorMessage({ message, style }: ErrorMessageProps) {
  if (!message) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.container, style]}
    >
      <AlertCircle size={16} color={Colors.error} strokeWidth={2} />
      <AppText variant="caption" color={Colors.error} style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  text: {
    flex: 1,
  },
});

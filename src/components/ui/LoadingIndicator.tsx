import React from 'react';
import { ActivityIndicator, StyleSheet, View, type ViewStyle } from 'react-native';
import { Colors, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface LoadingIndicatorProps {
  label?: string;
  fullScreen?: boolean;
  style?: ViewStyle;
}

export function LoadingIndicator({
  label,
  fullScreen = false,
  style,
}: LoadingIndicatorProps) {
  return (
    <View style={[fullScreen ? styles.fullScreen : styles.inline, style]}>
      <ActivityIndicator size={fullScreen ? 'large' : 'small'} color={Colors.primaryAction} />
      {label ? (
        <AppText variant="caption" color={Colors.textSecondary}>
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
});

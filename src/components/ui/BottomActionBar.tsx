import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors, DimensionsToken, Spacing } from '@/constants/tokens';
import { AppButton, type AppButtonProps } from './AppButton';

export interface BottomActionBarProps {
  primaryAction: AppButtonProps;
  secondaryAction?: AppButtonProps;
}

export function BottomActionBar({
  primaryAction,
  secondaryAction,
}: BottomActionBarProps) {
  return (
    <View style={styles.container}>
      {secondaryAction ? (
        <View style={styles.secondaryWrap}>
          <AppButton {...secondaryAction} variant={secondaryAction.variant ?? 'outline'} />
        </View>
      ) : null}
      <View style={styles.primaryWrap}>
        <AppButton {...primaryAction} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  secondaryWrap: {
    flex: 0.42,
  },
  primaryWrap: {
    flex: 1,
  },
});

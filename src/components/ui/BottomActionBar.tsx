import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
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
  const { width } = useWindowDimensions();
  const stackVertically =
    Boolean(secondaryAction) &&
    (width < 380 ||
      (secondaryAction?.label.length ?? 0) > 14 ||
      primaryAction.label.length > 18);

  return (
    <View style={[styles.container, stackVertically && styles.containerStacked]}>
      {secondaryAction ? (
        <View style={stackVertically ? styles.stackedBtn : styles.secondaryWrap}>
          <AppButton {...secondaryAction} variant={secondaryAction.variant ?? 'outline'} />
        </View>
      ) : null}
      <View style={stackVertically ? styles.stackedBtn : styles.primaryWrap}>
        <AppButton {...primaryAction} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: '#E6ECE9',
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  containerStacked: {
    flexDirection: 'column-reverse',
  },
  secondaryWrap: {
    flex: 0.9,
  },
  primaryWrap: {
    flex: 1.1,
  },
  stackedBtn: {
    width: '100%',
  },
});

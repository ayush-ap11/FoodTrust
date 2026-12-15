import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors, DimensionsToken, Spacing } from '@/constants/tokens';
import { Art, Link } from '@/features/foodtrustUI/ui';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';
import { AppText } from './AppText';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  showLanguageSwitcher?: boolean;
  step?: {
    current: number;
    total: number;
    label: string;
  };
  rightAction?: React.ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  backLabel = 'Back',
  showLanguageSwitcher = true,
  step,
  rightAction,
}: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        {onBack ? (
          <Link label={`‹  ${backLabel}`} press={onBack} />
        ) : (
          <View style={styles.brandRow}>
            <Art name="mark" w={33} />
            <AppText variant="title" color={Colors.textPrimary} style={styles.brandText}>
              FoodTrust
            </AppText>
          </View>
        )}

        <View style={styles.rightWrap}>
          {rightAction}
          {showLanguageSwitcher ? <LanguageSwitcher /> : null}
        </View>
      </View>

      <View style={styles.titleBlock}>
        {step ? (
          <AppText variant="caption" color={Colors.emerald} style={styles.stepLabel}>
            {step.label}
          </AppText>
        ) : null}

        <AppText variant="headingMd" color={Colors.textPrimary} accessibilityRole="header">
          {title}
        </AppText>

        {subtitle ? (
          <AppText variant="body" color={Colors.textSecondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    minHeight: DimensionsToken.minTouchTarget + 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandText: {
    letterSpacing: -0.65,
  },
  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  titleBlock: {
    gap: 6,
  },
  stepLabel: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
});

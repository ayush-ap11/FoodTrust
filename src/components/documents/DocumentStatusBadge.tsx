import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import type { VerificationStatus } from '@/types/registration';
import { AppText } from '../ui/AppText';

export function DocumentStatusBadge({ status }: { status: VerificationStatus }) {
  const { t } = useFoodTrust();

  const isPositive = status === 'SAVED_LOCALLY' || status === 'VERIFIED';
  const isError = status === 'REJECTED' || status === 'MISMATCH';
  const isWarn = status === 'REQUIRES_UPDATE' || status === 'PENDING_REVIEW';

  const bg = isPositive
    ? Colors.softMint
    : isError
    ? Colors.errorSurface
    : isWarn
    ? Colors.warningSurface
    : Colors.surfaceSubtle;

  const fg = isPositive
    ? Colors.emerald
    : isError
    ? Colors.error
    : isWarn
    ? Colors.warningText
    : Colors.textSecondary;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <AppText variant="caption" color={fg}>
        {t.registration.statuses[status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
});

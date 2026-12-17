import { CircleAlert, CircleCheck, Clock } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import type { ReadinessCheckState } from '@/features/exam/examReadiness';

export interface ReadinessStatusRowProps {
  icon: React.ReactNode;
  label: string;
  state: ReadinessCheckState;
  statusText: string;
  showDivider?: boolean;
}

export function ReadinessStatusRow({
  icon,
  label,
  state,
  statusText,
  showDivider = false,
}: ReadinessStatusRowProps) {
  const isOk = state === 'passed' || state === 'self_confirmed';
  const isError = state === 'permission_denied' || state === 'action_required';
  const isChecking = state === 'checking';

  const statusColor = isOk
    ? BrandPalette.emerald
    : isError
      ? Colors.error
      : state === 'unavailable'
        ? Colors.warningText
        : Colors.textSecondary;

  return (
    <View
      style={[styles.row, showDivider && styles.divider]}
      accessible
      accessibilityLabel={`${label}: ${statusText}`}
    >
      <View style={styles.left}>
        <View style={styles.iconBox}>{icon}</View>
        <AppText variant="body" color={BrandPalette.primaryText} style={styles.label}>
          {label}
        </AppText>
      </View>

      <View style={styles.right}>
        {isChecking ? (
          <ActivityIndicator size="small" color={BrandPalette.emerald} />
        ) : isOk ? (
          <CircleCheck size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
        ) : isError || state === 'unavailable' ? (
          <CircleAlert size={16} color={statusColor} strokeWidth={2.2} />
        ) : (
          <Clock size={15} color={Colors.textSecondary} strokeWidth={2} />
        )}
        <AppText
          variant="caption"
          style={[styles.statusText, { color: statusColor }]}
        >
          {statusText}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.07)',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
  },
});

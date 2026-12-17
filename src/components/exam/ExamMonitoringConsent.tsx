import { Check, ShieldCheck } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface ExamMonitoringConsentProps {
  title: string;
  items: readonly string[];
  checkboxLabel: string;
  accepted: boolean;
  onToggleAccepted: () => void;
}

/**
 * Informed monitoring consent card with explicit, never-preselected checkbox.
 */
export function ExamMonitoringConsent({
  title,
  items,
  checkboxLabel,
  accepted,
  onToggleAccepted,
}: ExamMonitoringConsentProps) {
  return (
    <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
      <View style={styles.header}>
        <ShieldCheck size={18} color={BrandPalette.emerald} strokeWidth={2.2} />
        <AppText variant="label" color={BrandPalette.primaryText} style={styles.title}>
          {title}
        </AppText>
      </View>

      <View style={styles.list}>
        {items.map((item, idx) => (
          <AppText
            key={idx}
            variant="caption"
            color={Colors.textSecondary}
            style={styles.item}
          >
            • {item}
          </AppText>
        ))}
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted }}
        onPress={onToggleAccepted}
        style={[styles.checkRow, accepted && styles.checkRowAccepted]}
      >
        <View style={[styles.checkbox, accepted && styles.checkboxAccepted]}>
          {accepted ? <Check size={13} color={Colors.white} strokeWidth={3} /> : null}
        </View>
        <AppText variant="caption" color={BrandPalette.primaryText} style={styles.checkLabel}>
          {checkboxLabel}
        </AppText>
      </Pressable>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    flex: 1,
  },
  list: {
    gap: 6,
    marginBottom: 12,
  },
  item: {
    lineHeight: 18,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.14)',
    backgroundColor: Colors.white,
    minHeight: 48,
  },
  checkRowAccepted: {
    borderColor: BrandPalette.emerald,
    backgroundColor: 'rgba(0, 135, 95, 0.05)',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  checkboxAccepted: {
    borderColor: BrandPalette.emerald,
    backgroundColor: BrandPalette.emerald,
  },
  checkLabel: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
});

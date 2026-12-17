import { ShieldCheck } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface MonitoringConsentCardProps {
  title: string;
  cameraMicText: string;
  noLocalCaptureText: string;
  privacyNoticeText: string;
}

/**
 * Transparent disclosure card preparing for B11 live monitoring consent.
 * Does NOT fabricate retention periods or activate monitoring in B10.3.
 */
export function MonitoringConsentCard({
  title,
  cameraMicText,
  noLocalCaptureText,
  privacyNoticeText,
}: MonitoringConsentCardProps) {
  return (
    <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
      <View style={styles.header}>
        <ShieldCheck size={18} color={BrandPalette.emerald} strokeWidth={2.2} />
        <AppText variant="label" color={BrandPalette.primaryText} style={styles.title}>
          {title}
        </AppText>
      </View>
      <View style={styles.list}>
        <AppText variant="caption" color={Colors.textSecondary} style={styles.item}>
          • {cameraMicText}
        </AppText>
        <AppText variant="caption" color={Colors.textSecondary} style={styles.item}>
          • {noLocalCaptureText}
        </AppText>
        <AppText variant="caption" color={Colors.textSecondary} style={styles.item}>
          • {privacyNoticeText}
        </AppText>
      </View>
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
  },
  item: {
    lineHeight: 18,
  },
});

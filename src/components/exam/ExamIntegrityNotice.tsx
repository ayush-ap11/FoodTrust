import { AlertTriangle } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface ExamIntegrityNoticeProps {
  visible: boolean;
  message: string;
  actionLabel?: string;
  onPressAction?: () => void;
}

/**
 * Compact glass notification banner with restrained amber colour for
 * monitoring interruptions and recovery actions.
 */
export function ExamIntegrityNotice({
  visible,
  message,
  actionLabel,
  onPressAction,
}: ExamIntegrityNoticeProps) {
  if (!visible || !message) return null;

  return (
    <GlassPanel
      borderRadius={16}
      padding={12}
      shadowStrength="soft"
      style={styles.banner}
    >
      <View style={styles.row}>
        <AlertTriangle size={17} color={Colors.warningText} strokeWidth={2.2} />
        <AppText
          variant="caption"
          color={BrandPalette.primaryText}
          style={styles.message}
        >
          {message}
        </AppText>
        {actionLabel && onPressAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onPressAction}
            style={styles.actionBtn}
          >
            <AppText variant="caption" color={Colors.white} style={styles.actionText}>
              {actionLabel}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.35)',
    backgroundColor: 'rgba(255, 251, 235, 0.92)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  message: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: BrandPalette.emerald,
    minHeight: 32,
    justifyContent: 'center',
  },
  actionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
});

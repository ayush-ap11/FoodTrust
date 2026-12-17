import { Settings, ShieldAlert } from 'lucide-react-native';
import React from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';

export interface ExamPermissionRecoverySheetProps {
  visible: boolean;
  title: string;
  body: string;
  retryLabel: string;
  openSettingsLabel: string;
  dismissLabel: string;
  onRetry: () => void;
  onDismiss: () => void;
}

export function ExamPermissionRecoverySheet({
  visible,
  title,
  body,
  retryLabel,
  openSettingsLabel,
  dismissLabel,
  onRetry,
  onDismiss,
}: ExamPermissionRecoverySheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <GlassPanel borderRadius={24} padding={20} shadowStrength="medium" style={styles.card}>
          <View style={styles.iconRow}>
            <View style={styles.iconCircle}>
              <ShieldAlert size={22} color={Colors.warningText} strokeWidth={2.2} />
            </View>
            <AppText variant="subtitle" color={BrandPalette.primaryText} style={styles.title}>
              {title}
            </AppText>
          </View>

          <AppText variant="body" color={Colors.textSecondary} style={styles.body}>
            {body}
          </AppText>

          <View style={styles.actions}>
            <PremiumActionButton label={retryLabel} onPress={onRetry} />

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void Linking.openSettings();
              }}
              style={styles.secondaryBtn}
            >
              <Settings size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
              <AppText variant="label" color={BrandPalette.emerald} style={styles.secondaryText}>
                {openSettingsLabel}
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={onDismiss}
              style={styles.dismissBtn}
            >
              <AppText variant="caption" color={Colors.textSecondary}>
                {dismissLabel}
              </AppText>
            </Pressable>
          </View>
        </GlassPanel>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 20, 0.42)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    gap: 14,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(217, 119, 6, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BrandPalette.emerald,
    backgroundColor: Colors.white,
  },
  secondaryText: {
    fontFamily: FontFamily.semiBold,
  },
  dismissBtn: {
    alignItems: 'center',
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
});

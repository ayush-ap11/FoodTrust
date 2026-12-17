import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface ExamSubmitSheetProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  submitting: boolean;
  errorText?: string | null;
  title: string;
  subtitle: string;
  answeredCount: number;
  unansweredCount: number;
  markedCount: number;
  labels: {
    answered: string;
    unanswered: string;
    marked: string;
    goBack: string;
    confirm: string;
    retry: string;
  };
}

export function ExamSubmitSheet({
  visible,
  onClose,
  onConfirm,
  submitting,
  errorText,
  title,
  subtitle,
  answeredCount,
  unansweredCount,
  markedCount,
  labels,
}: ExamSubmitSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!submitting) onClose();
      }}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!submitting) onClose();
          }}
        />
        <View style={styles.sheet}>
          <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
            {title}
          </AppText>
          <AppText variant="body" color={Colors.textSecondary}>
            {subtitle}
          </AppText>

          <View style={styles.statsBox}>
            <View style={styles.statRow}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {labels.answered}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.emerald} style={styles.statVal}>
                {answeredCount}
              </AppText>
            </View>
            <View style={[styles.statRow, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {labels.unanswered}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.statVal}>
                {unansweredCount}
              </AppText>
            </View>
            <View style={[styles.statRow, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {labels.marked}
              </AppText>
              <AppText variant="bodyMedium" color={Colors.warningText} style={styles.statVal}>
                {markedCount}
              </AppText>
            </View>
          </View>

          {errorText ? (
            <View style={styles.errorBox}>
              <AppText variant="caption" color={Colors.error}>
                {errorText}
              </AppText>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              disabled={submitting}
              style={styles.cancelBtn}
            >
              <AppText variant="button" color={BrandPalette.primaryText}>
                {labels.goBack}
              </AppText>
            </Pressable>
            <View style={styles.flex1}>
              <PremiumActionButton
                label={errorText ? labels.retry : labels.confirm}
                loading={submitting}
                onPress={onConfirm}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(8, 28, 24, 0.45)',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    gap: 14,
  },
  title: {
    fontSize: 20,
    lineHeight: 27,
  },
  statsBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    paddingHorizontal: 14,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  statVal: {
    fontFamily: FontFamily.semiBold,
  },
  errorBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.errorSurface,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex1: {
    flex: 1,
  },
});

import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Colors, Radii, Shadows, Spacing } from '@/constants/tokens';
import { AppButton } from './AppButton';
import { AppText } from './AppText';

export interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={loading ? undefined : onCancel}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <View style={styles.textGroup}>
            <AppText variant="title" color={Colors.deepGreen}>
              {title}
            </AppText>
            <AppText variant="body" color={Colors.textSecondary}>
              {message}
            </AppText>
          </View>

          <View style={styles.actions}>
            <View style={styles.btnWrap}>
              <AppButton
                label={cancelLabel}
                variant="outline"
                disabled={loading}
                onPress={onCancel}
              />
            </View>
            <View style={styles.btnWrap}>
              <AppButton
                label={confirmLabel}
                variant={destructive ? 'danger' : 'primary'}
                loading={loading}
                onPress={onConfirm}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    backgroundColor: Colors.white,
    borderRadius: Radii.cardLg,
    padding: Spacing.lg,
    gap: Spacing.lg,
    ...Shadows.card,
  },
  textGroup: {
    gap: Spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  btnWrap: {
    flex: 1,
  },
});

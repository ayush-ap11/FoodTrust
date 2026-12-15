import { FileText, Image as ImageIcon } from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Colors, Radii, Shadows, Spacing } from '@/constants/tokens';
import { Link } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { AppText } from '../ui/AppText';

export interface DocumentPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onPickGallery: () => void;
  onPickFiles: () => void;
}

export function DocumentPickerSheet({
  visible,
  onClose,
  onPickGallery,
  onPickFiles,
}: DocumentPickerSheetProps) {
  const { t } = useFoodTrust();

  return (
    <Modal
      transparent
      animationType="slide"
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t.common.cancel}
        />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="title" color={Colors.textPrimary}>
              {t.registration.documents.chooseOptionTitle}
            </AppText>
            <Link label={t.common.cancel} press={onClose} />
          </View>

          <AppText variant="caption" color={Colors.textSecondary}>
            {t.registration.documents.supportedHint}
          </AppText>

          <View style={styles.options}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onPickGallery();
              }}
              style={({ pressed }) => [styles.optionRow, pressed && styles.pressed]}
            >
              <View style={styles.iconBox}>
                <ImageIcon size={20} color={Colors.emerald} strokeWidth={2} />
              </View>
              <AppText variant="bodyMedium" color={Colors.textPrimary} style={styles.optionText}>
                {t.registration.documents.chooseGallery}
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onPickFiles();
              }}
              style={({ pressed }) => [styles.optionRow, pressed && styles.pressed]}
            >
              <View style={styles.iconBox}>
                <FileText size={20} color={Colors.emerald} strokeWidth={2} />
              </View>
              <AppText variant="bodyMedium" color={Colors.textPrimary} style={styles.optionText}>
                {t.registration.documents.chooseFiles}
              </AppText>
            </Pressable>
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
    backgroundColor: Colors.overlay,
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radii.cardLg,
    borderTopRightRadius: Radii.cardLg,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  options: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  optionRow: {
    minHeight: 58,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  pressed: {
    backgroundColor: Colors.surfaceSubtle,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
  },
});

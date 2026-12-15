import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Colors, Spacing } from '@/constants/tokens';
import { Choices, Link, T, css as kitCss } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { SUPPORTED_LANGUAGES } from '@/i18n';

export interface LanguagePickerModalProps {
  visible: boolean;
  onClose: () => void;
}

export function LanguagePickerModal({ visible, onClose }: LanguagePickerModalProps) {
  const { language, setLanguage, t } = useFoodTrust();
  const labels = SUPPORTED_LANGUAGES.map((l) => l.nativeLabel);
  const selectedIdx = SUPPORTED_LANGUAGES.findIndex((l) => l.code === language);

  return (
    <Modal
      transparent
      animationType="none"
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t.common.cancel}
        />
        <View accessibilityViewIsModal style={kitCss.sheet}>
          <View style={[kitCss.between, styles.header]}>
            <T style={kitCss.bold}>{t.languageScreen.title}</T>
            <Link label={t.common.cancel} press={onClose} />
          </View>
          <Choices
            label={t.languageScreen.title}
            list={labels}
            selected={selectedIdx}
            onSelect={(idx) => {
              const target = SUPPORTED_LANGUAGES[idx];
              if (target) {
                void setLanguage(target.code);
              }
              onClose();
            }}
          />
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
  header: {
    marginBottom: Spacing.md,
  },
});

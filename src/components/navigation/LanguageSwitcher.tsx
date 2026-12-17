import { ChevronDown, Globe } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { LanguagePickerModal } from './LanguagePickerModal';

export function LanguageSwitcher() {
  const { language, t } = useFoodTrust();
  const [visible, setVisible] = useState(false);

  const currentLabel =
    SUPPORTED_LANGUAGES.find((item) => item.code === language)?.nativeLabel ?? 'English';

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t.languageScreen.title}: ${currentLabel}`}
        onPress={() => setVisible(true)}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <Globe size={14} color={BrandPalette.emerald} strokeWidth={2.2} />
        <AppText
          variant="caption"
          color={BrandPalette.primaryText}
          numberOfLines={1}
          style={styles.label}
        >
          {currentLabel}
        </AppText>
        <ChevronDown size={13} color={Colors.textSecondary} strokeWidth={2.2} />
      </Pressable>
      <LanguagePickerModal visible={visible} onClose={() => setVisible(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    minHeight: 38,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    shadowColor: '#10271F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.9,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
  },
});

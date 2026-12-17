import { ArrowLeft, Globe } from 'lucide-react-native';
import React, { type ComponentRef, type RefObject } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '@/components/glass/GlassIconButton';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { BrandPalette, DimensionsToken, FontFamily } from '@/constants/tokens';

export interface AuthTopBarProps {
  onBack: () => void;
  backLabel: string;
  languageLabel: string;
  onPressLanguage: () => void;
  languageButtonLabel: string;
  disabled?: boolean;
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
}

/**
 * Shared top navigation bar for Mobile Login & OTP Verification:
 * - Compact circular glass back button (>= 48dp)
 * - Compact glass language switcher pill with Globe icon
 */
export function AuthTopBar({
  onBack,
  backLabel,
  languageLabel,
  onPressLanguage,
  languageButtonLabel,
  disabled = false,
  blurTarget,
}: AuthTopBarProps) {
  return (
    <View style={styles.row}>
      <GlassIconButton
        icon={<ArrowLeft size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />}
        onPress={onBack}
        disabled={disabled}
        accessibilityLabel={backLabel}
        blurTarget={blurTarget}
        blurIntensity={30}
      />

      <GlassSurface
        borderRadius={24}
        padding={0}
        blurIntensity={30}
        shadowStrength="soft"
        onPress={onPressLanguage}
        disabled={disabled}
        accessibilityLabel={languageButtonLabel}
        blurTarget={blurTarget}
        contentStyle={styles.langPillContent}
      >
        <View style={styles.langInner}>
          <Globe size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
          <Text style={styles.langText} numberOfLines={1}>
            {languageLabel}
          </Text>
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    gap: 12,
  },
  langPillContent: {
    minHeight: DimensionsToken.minTouchTarget,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  langInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  langText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
});

import { ArrowLeft } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';

export interface ExamNavigationBarProps {
  previousLabel: string;
  nextLabel: string;
  canGoPrevious: boolean;
  onPrevious: () => void;
  onNext: () => void;
  disabled?: boolean;
}

export function ExamNavigationBar({
  previousLabel,
  nextLabel,
  canGoPrevious,
  onPrevious,
  onNext,
  disabled = false,
}: ExamNavigationBarProps) {
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        onPress={onPrevious}
        disabled={!canGoPrevious || disabled}
        style={({ pressed }) => [
          styles.prevBtn,
          (!canGoPrevious || disabled) && styles.prevDisabled,
          pressed && canGoPrevious && !disabled && styles.prevPressed,
        ]}
      >
        <ArrowLeft
          size={17}
          color={canGoPrevious ? BrandPalette.primaryText : Colors.disabledText}
          strokeWidth={2.2}
        />
        <AppText
          variant="button"
          style={[
            styles.prevText,
            { color: canGoPrevious ? BrandPalette.primaryText : Colors.disabledText },
          ]}
        >
          {previousLabel}
        </AppText>
      </Pressable>

      <View style={styles.nextWrap}>
        <PremiumActionButton
          label={nextLabel}
          onPress={onNext}
          disabled={disabled}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.12)',
    backgroundColor: Colors.white,
  },
  prevDisabled: {
    borderColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.disabledSurface,
  },
  prevPressed: {
    transform: [{ scale: 0.98 }],
  },
  prevText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  nextWrap: {
    flex: 1,
  },
});

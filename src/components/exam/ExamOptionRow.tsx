import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface ExamOptionRowProps {
  letter: 'A' | 'B' | 'C' | 'D';
  text: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export function ExamOptionRow({
  letter,
  text,
  selected,
  disabled = false,
  onSelect,
}: ExamOptionRowProps) {
  const handlePress = () => {
    if (disabled) return;
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    onSelect();
  };

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      onPress={handlePress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        selected && styles.rowSelected,
        pressed && !disabled && styles.rowPressed,
        disabled && styles.rowDisabled,
      ]}
    >
      <View style={[styles.letterBadge, selected && styles.letterBadgeSelected]}>
        <AppText
          variant="caption"
          style={[styles.letterText, selected && styles.letterTextSelected]}
        >
          {letter}
        </AppText>
      </View>

      <AppText
        variant="body"
        color={BrandPalette.primaryText}
        selectable={false}
        style={styles.optionText}
      >
        {text}
      </AppText>

      <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
        {selected ? <Check size={13} color={Colors.white} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.10)',
    minHeight: 56,
  },
  rowSelected: {
    borderColor: BrandPalette.emerald,
    backgroundColor: 'rgba(0, 135, 95, 0.06)',
  },
  rowPressed: {
    transform: [{ scale: 0.99 }],
  },
  rowDisabled: {
    opacity: 0.65,
  },
  letterBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 35, 30, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterBadgeSelected: {
    backgroundColor: BrandPalette.emerald,
  },
  letterText: {
    fontFamily: FontFamily.semiBold,
    color: BrandPalette.primaryText,
    fontSize: 13,
  },
  letterTextSelected: {
    color: Colors.white,
  },
  optionText: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 21,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  checkCircleSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
});

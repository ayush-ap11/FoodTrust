import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface MultiSelectChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  highlighted?: boolean;
  style?: ViewStyle;
}

export function MultiSelectChip({
  label,
  selected,
  onPress,
  highlighted = false,
  style,
}: MultiSelectChipProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        highlighted && !selected && styles.highlighted,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      {selected ? <Check size={15} color={Colors.white} strokeWidth={2.8} /> : null}
      <AppText
        variant="label"
        color={selected ? Colors.white : Colors.textPrimary}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: DimensionsToken.minTouchTarget - 4,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  highlighted: {
    borderColor: Colors.emerald,
    backgroundColor: Colors.surfaceSubtle,
  },
  selected: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  pressed: {
    opacity: 0.88,
  },
});

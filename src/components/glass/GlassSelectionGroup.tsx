import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  AnimatedPressable,
  AnimatedSelection,
} from '@/components/motion/MotionPrimitives';
import { BrandPalette, DimensionsToken, FontFamily } from '@/constants/tokens';

export interface GlassSelectionOption<T extends string = string> {
  value: T;
  label: string;
  badgeText: string;
  accessibilityLabel?: string;
}

export interface GlassSelectionGroupProps<T extends string = string> {
  options: readonly GlassSelectionOption<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
  accessibilityLabel: string;
  layout?: 'auto' | 'horizontal' | 'vertical';
}

/**
 * Grouped frosted-glass selection component with typographic badges (e.g. Aa, अ, म),
 * accessible radio-group semantics, responsive horizontal/vertical layout, and haptic feedback.
 */
export function GlassSelectionGroup<T extends string = string>({
  options,
  selectedValue,
  onSelect,
  accessibilityLabel,
  layout = 'auto',
}: GlassSelectionGroupProps<T>) {
  const { width, fontScale } = useWindowDimensions();

  const useHorizontal =
    layout === 'horizontal' ||
    (layout === 'auto' && width >= 352 && fontScale <= 1.15 && options.length <= 3);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.group, useHorizontal ? styles.row : styles.column]}
    >
      {options.map((option) => {
        const isSelected = option.value === selectedValue;

        return (
          <View key={option.value} style={useHorizontal ? styles.rowItem : styles.colItem}>
            <AnimatedSelection selected={isSelected}>
              <AnimatedPressable
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={option.accessibilityLabel ?? option.label}
                onPress={() => onSelect(option.value)}
                scaleTo={0.97}
                haptic
                style={[
                  styles.card,
                  useHorizontal ? styles.cardHorizontal : styles.cardVertical,
                  isSelected ? styles.cardSelected : styles.cardUnselected,
                ]}
              >
                <View
                  style={[
                    styles.badge,
                    isSelected ? styles.badgeSelected : styles.badgeUnselected,
                  ]}
                >
                  <Text
                    allowFontScaling={false}
                    style={[
                      styles.badgeText,
                      isSelected ? styles.badgeTextSelected : styles.badgeTextUnselected,
                    ]}
                  >
                    {option.badgeText}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.label,
                    useHorizontal ? styles.labelHorizontal : styles.labelVertical,
                    isSelected ? styles.labelSelected : styles.labelUnselected,
                  ]}
                >
                  {option.label}
                </Text>
              </AnimatedPressable>
            </AnimatedSelection>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  column: {
    flexDirection: 'column',
    gap: 10,
  },
  rowItem: {
    flex: 1,
  },
  colItem: {
    width: '100%',
  },
  card: {
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  cardHorizontal: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 104,
  },
  cardVertical: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    minHeight: 58,
  },
  cardSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  cardUnselected: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderColor: 'rgba(23, 35, 30, 0.10)',
  },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
  },
  badgeUnselected: {
    backgroundColor: '#EDF5F1',
  },
  badgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    includeFontPadding: false,
  },
  badgeTextSelected: {
    color: BrandPalette.white,
  },
  badgeTextUnselected: {
    color: BrandPalette.emerald,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    includeFontPadding: false,
  },
  labelHorizontal: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  labelVertical: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'left',
  },
  labelSelected: {
    color: BrandPalette.white,
  },
  labelUnselected: {
    color: BrandPalette.primaryText,
  },
});

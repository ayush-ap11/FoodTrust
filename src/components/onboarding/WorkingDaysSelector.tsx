import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { DAYS_OF_WEEK } from '@/constants/foodOptions';
import { BrandPalette, Colors, DimensionsToken, FontFamily } from '@/constants/tokens';
import type { DayOfWeek, WorkingDaysPreset } from '@/types/profile';
import { detectWorkingDaysPreset } from '@/utils/timeFormat';

export interface WorkingDaysSelectorProps {
  workingDays: DayOfWeek[];
  onToggleDay: (day: DayOfWeek) => void;
  onSelectPreset: (preset: Exclude<WorkingDaysPreset, 'custom'>) => void;
  label: string;
  dayLabels: Record<DayOfWeek, string>;
  presetLabels: Record<WorkingDaysPreset, string>;
  hasError?: boolean;
}

const PRESETS: readonly Exclude<WorkingDaysPreset, 'custom'>[] = [
  'all_days',
  'mon_fri',
  'mon_sat',
];

/**
 * Responsive 7-day working days selector with quick presets.
 * Uses a clean 4+3 grid when 7 equal 48dp+ buttons cannot fit in one row.
 */
export function WorkingDaysSelector({
  workingDays,
  onToggleDay,
  onSelectPreset,
  label,
  dayLabels,
  presetLabels,
  hasError = false,
}: WorkingDaysSelectorProps) {
  const { fontScale } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);

  const activePreset = detectWorkingDaysPreset(workingDays);
  const gap = 8;
  const canFitSeven =
    containerWidth > 0 &&
    fontScale <= 1.08 &&
    (containerWidth - gap * 6) / 7 >= DimensionsToken.minTouchTarget;

  const cols = canFitSeven ? 7 : 4;
  const cellWidth =
    containerWidth > 0 ? Math.floor((containerWidth - gap * (cols - 1)) / cols) : undefined;

  return (
    <View style={styles.root}>
      <Text style={styles.label}>{label}</Text>

      {/* Quick Presets */}
      <View style={styles.presetsRow}>
        {PRESETS.map((preset) => {
          const isSelected = activePreset === preset;
          return (
            <Pressable
              key={preset}
              testID={`preset-${preset}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.selectionAsync().catch(() => {});
                }
                onSelectPreset(preset);
              }}
              style={({ pressed }) => [
                styles.presetChip,
                isSelected && styles.presetChipSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.presetText,
                  isSelected && styles.presetTextSelected,
                ]}
              >
                {presetLabels[preset]}
              </Text>
            </Pressable>
          );
        })}
        {activePreset === 'custom' ? (
          <View style={[styles.presetChip, styles.presetChipSelected]}>
            <Text style={[styles.presetText, styles.presetTextSelected]}>
              {presetLabels.custom}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 7 Day Controls */}
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w !== containerWidth) setContainerWidth(w);
        }}
        style={[
          styles.daysGrid,
          { gap },
          hasError && styles.daysGridError,
        ]}
      >
        {DAYS_OF_WEEK.map((day) => {
          const isSelected = workingDays.includes(day);
          return (
            <Pressable
              key={day}
              testID={`day-pill-${day}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={dayLabels[day]}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.selectionAsync().catch(() => {});
                }
                onToggleDay(day);
              }}
              style={({ pressed }) => [
                styles.dayBtn,
                cellWidth !== undefined && { width: cellWidth },
                isSelected ? styles.dayBtnSelected : styles.dayBtnUnselected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.dayText,
                  isSelected && styles.dayTextSelected,
                ]}
              >
                {dayLabels[day]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F4F7F5',
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipSelected: {
    backgroundColor: '#EDF6F1',
    borderColor: BrandPalette.emerald,
  },
  presetText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  presetTextSelected: {
    fontFamily: FontFamily.semiBold,
    color: BrandPalette.emerald,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  daysGridError: {
    padding: 6,
    borderRadius: 14,
    backgroundColor: Colors.errorSurface,
  },
  dayBtn: {
    minHeight: DimensionsToken.minTouchTarget,
    minWidth: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  dayBtnSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  dayBtnUnselected: {
    backgroundColor: BrandPalette.white,
    borderColor: 'rgba(20, 35, 30, 0.12)',
  },
  dayText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  dayTextSelected: {
    color: BrandPalette.white,
  },
  pressed: {
    opacity: 0.78,
  },
});

import * as Haptics from 'expo-haptics';
import { Users } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { normalizeDevanagariDigits } from '@/utils/timeFormat';

const QUICK_VOLUME_SHORTCUTS = ['20', '50', '100', '250', '500'] as const;

export interface CustomerVolumeInputProps {
  value: string;
  onChange: (next: string) => void;
  label: string;
  placeholder: string;
  hasError?: boolean;
}

/**
 * Exact numeric customer input preserving existing integer schema,
 * paired with optional quick-tap daily volume shortcuts.
 */
export function CustomerVolumeInput({
  value,
  onChange,
  label,
  placeholder,
  hasError = false,
}: CustomerVolumeInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.root}>
      <Text style={styles.label}>{label}</Text>

      <View
        style={[
          styles.inputBox,
          focused && styles.inputBoxFocused,
          hasError && styles.inputBoxError,
        ]}
      >
        <Users
          size={18}
          color={focused ? BrandPalette.emerald : BrandPalette.secondaryText}
          strokeWidth={2}
        />
        <TextInput
          testID="daily-customers-input"
          accessibilityLabel={label}
          keyboardType="number-pad"
          value={value}
          placeholder={placeholder}
          placeholderTextColor="#8B9B95"
          maxLength={6}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={(raw) => {
            const digits = normalizeDevanagariDigits(raw);
            onChange(digits);
          }}
          style={styles.input}
        />
      </View>

      <View style={styles.chipsRow}>
        {QUICK_VOLUME_SHORTCUTS.map((preset) => {
          const isSelected = value.trim() === preset;
          return (
            <Pressable
              key={preset}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.selectionAsync().catch(() => {});
                }
                onChange(preset);
              }}
              style={({ pressed }) => [
                styles.chip,
                isSelected && styles.chipSelected,
                pressed && styles.chipPressed,
              ]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                {preset}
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
    gap: 8,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: BrandPalette.white,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputBoxFocused: {
    borderColor: BrandPalette.emerald,
  },
  inputBoxError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorSurface,
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 16,
    color: BrandPalette.primaryText,
    minHeight: 48,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F4F7F5',
    borderWidth: 1,
    borderColor: 'rgba(23, 35, 30, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  chipPressed: {
    opacity: 0.78,
  },
  chipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  chipTextSelected: {
    color: BrandPalette.white,
  },
});

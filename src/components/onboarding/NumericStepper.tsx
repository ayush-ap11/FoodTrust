import * as Haptics from 'expo-haptics';
import { Minus, Plus } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import {
  type AccessibilityActionEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BrandPalette, Colors, DimensionsToken, FontFamily } from '@/constants/tokens';
import { normalizeDevanagariDigits } from '@/utils/timeFormat';

export interface NumericStepperProps {
  value: string;
  onChange: (next: string) => void;
  label: string;
  placeholder?: string;
  min?: number;
  max?: number;
  hasError?: boolean;
}

/**
 * Reusable numeric stepper with minus/plus buttons, press-and-hold repeat,
 * direct numeric entry (including Devanagari digits), and accessibility adjustable actions.
 */
export function NumericStepper({
  value,
  onChange,
  label,
  placeholder = '0',
  min = 0,
  max = 10000,
  hasError = false,
}: NumericStepperProps) {
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentNumRef = useRef(0);

  const normalized = normalizeDevanagariDigits(value);
  const hasValue = normalized.length > 0;
  const numericValue = hasValue ? Math.min(max, Math.max(min, Number(normalized))) : 0;

  useEffect(() => {
    currentNumRef.current = hasValue ? numericValue : min;
  }, [hasValue, min, numericValue]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, []);

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const stepBy = (delta: number) => {
    const next = Math.max(min, Math.min(max, currentNumRef.current + delta));
    currentNumRef.current = next;
    onChange(String(next));
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const startHold = (delta: number) => {
    stopHold();
    holdTimerRef.current = setInterval(() => {
      const next = Math.max(min, Math.min(max, currentNumRef.current + delta));
      if (next === currentNumRef.current) {
        stopHold();
        return;
      }
      currentNumRef.current = next;
      onChange(String(next));
    }, 110);
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') {
      stepBy(1);
    } else if (event.nativeEvent.actionName === 'decrement') {
      stepBy(-1);
    }
  };

  const canDecrement = hasValue ? numericValue > min : false;
  const canIncrement = !hasValue || numericValue < max;

  return (
    <View style={styles.root}>
      <Text style={styles.label}>{label}</Text>

      <View
        style={[styles.row, hasError && styles.rowError]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: hasValue ? String(numericValue) : placeholder }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={handleAccessibilityAction}
      >
        <Pressable
          testID="stepper-decrement"
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          disabled={!canDecrement}
          onPress={() => stepBy(-1)}
          onLongPress={() => startHold(-1)}
          onPressOut={stopHold}
          style={({ pressed }) => [
            styles.btn,
            !canDecrement && styles.btnDisabled,
            pressed && canDecrement && styles.btnPressed,
          ]}
        >
          <Minus
            size={20}
            color={canDecrement ? BrandPalette.primaryText : '#A4B2AC'}
            strokeWidth={2.3}
          />
        </Pressable>

        <TextInput
          testID="stepper-input"
          accessibilityLabel={label}
          keyboardType="number-pad"
          value={value}
          placeholder={placeholder}
          placeholderTextColor="#8B9B95"
          maxLength={6}
          onChangeText={(raw) => {
            const digits = normalizeDevanagariDigits(raw);
            if (!digits) {
              onChange('');
              return;
            }
            const clamped = Math.min(max, Math.max(min, Number(digits)));
            onChange(String(clamped));
          }}
          style={styles.input}
        />

        <Pressable
          testID="stepper-increment"
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          disabled={!canIncrement}
          onPress={() => stepBy(1)}
          onLongPress={() => startHold(1)}
          onPressOut={stopHold}
          style={({ pressed }) => [
            styles.btn,
            styles.btnPlus,
            !canIncrement && styles.btnDisabled,
            pressed && canIncrement && styles.btnPressed,
          ]}
        >
          <Plus
            size={20}
            color={canIncrement ? BrandPalette.white : '#A4B2AC'}
            strokeWidth={2.3}
          />
        </Pressable>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: BrandPalette.white,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    paddingHorizontal: 8,
    gap: 10,
  },
  rowError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorSurface,
  },
  btn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    borderRadius: 24,
    backgroundColor: '#F2F6F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPlus: {
    backgroundColor: BrandPalette.emerald,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
  input: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FontFamily.semiBold,
    fontSize: 20,
    color: BrandPalette.primaryText,
    minHeight: 48,
    includeFontPadding: false,
    paddingVertical: 0,
  },
});

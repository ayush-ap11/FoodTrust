import React, { type ComponentRef, useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Colors, FontFamily, Radii, Spacing } from '@/constants/tokens';
import { AppText } from '../ui/AppText';

export interface OTPInputProps {
  length?: number;
  value: string;
  onChange: (otp: string) => void;
  error?: string | null;
  disabled?: boolean;
  onComplete?: (otp: string) => void;
}

export function OTPInput({
  length = 6,
  value,
  onChange,
  error,
  disabled = false,
  onComplete,
}: OTPInputProps) {
  const inputRefs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);

  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  function handleChangeAt(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, '');

    // Handle full OTP paste into any box
    if (cleaned.length > 1) {
      const next = cleaned.slice(0, length);
      onChange(next);
      const focusIdx = Math.min(next.length, length - 1);
      inputRefs.current[focusIdx]?.focus();
      if (next.length === length) {
        onComplete?.(next);
      }
      return;
    }

    const chars = digits.slice();
    chars[index] = cleaned;
    const nextValue = chars.join('');
    onChange(nextValue);

    if (cleaned && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    if (nextValue.length === length && !nextValue.includes('')) {
      onComplete?.(nextValue);
    }
  }

  function handleKeyPress(index: number, key: string) {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      const chars = digits.slice();
      chars[index - 1] = '';
      onChange(chars.join(''));
      inputRefs.current[index - 1]?.focus();
    }
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        {digits.map((digit, idx) => {
          const isFilled = digit.length > 0;
          return (
            <Pressable
              key={idx}
              style={[
                styles.box,
                isFilled && styles.boxFilled,
                Boolean(error) && styles.boxError,
              ]}
              onPress={() => inputRefs.current[idx]?.focus()}
            >
              <TextInput
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                value={digit}
                editable={!disabled}
                keyboardType="number-pad"
                maxLength={length}
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                autoFocus={idx === 0}
                selectTextOnFocus
                accessibilityLabel={`OTP digit ${idx + 1}`}
                onChangeText={(text) => handleChangeAt(idx, text)}
                onKeyPress={({ nativeEvent }) => handleKeyPress(idx, nativeEvent.key)}
                style={styles.input}
              />
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  box: {
    flex: 1,
    maxWidth: 54,
    height: 58,
    borderRadius: Radii.input,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    borderColor: Colors.primaryAction,
    backgroundColor: Colors.lightGreen,
  },
  boxError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorSurface,
  },
  input: {
    width: '100%',
    height: '100%',
    textAlign: 'center',
    fontFamily: FontFamily.semiBold,
    fontSize: 22,
    color: Colors.deepGreen,
    includeFontPadding: false,
  },
});

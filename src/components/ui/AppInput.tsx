import React, { type ComponentRef, forwardRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { Colors, DimensionsToken, FontFamily, Radii, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface AppInputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  optionalLabel?: string;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
  containerStyle?: ViewStyle;
}

export const AppInput = forwardRef<ComponentRef<typeof TextInput>, AppInputProps>(function AppInput(
  {
    label,
    hint,
    error,
    required,
    optionalLabel,
    leftAdornment,
    rightAdornment,
    containerStyle,
    editable = true,
    style,
    onFocus,
    onBlur,
    ...rest
  },
  ref
) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <View style={styles.labelRow}>
          <AppText variant="label" color={Colors.textPrimary} style={styles.label}>
            {label}
          </AppText>
          {optionalLabel ? (
            <AppText variant="caption" color={Colors.textSecondary}>
              {optionalLabel}
            </AppText>
          ) : required ? (
            <AppText variant="caption" color={Colors.primaryAction}>
              *
            </AppText>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.inputBox,
          focused && styles.focused,
          Boolean(error) && styles.errorBorder,
          !editable && styles.disabled,
        ]}
      >
        {leftAdornment ? <View style={styles.adornment}>{leftAdornment}</View> : null}
        <TextInput
          ref={ref}
          editable={editable}
          placeholderTextColor={Colors.textSecondary}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, !editable && styles.disabledText, style]}
          {...rest}
        />
        {rightAdornment ? <View style={styles.adornment}>{rightAdornment}</View> : null}
      </View>

      {error ? (
        <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color={Colors.textSecondary}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xxs + 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  label: {
    flexShrink: 1,
  },
  inputBox: {
    minHeight: DimensionsToken.inputHeight,
    borderRadius: Radii.input,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
  },
  focused: {
    borderColor: Colors.primaryAction,
    backgroundColor: Colors.white,
  },
  errorBorder: {
    borderColor: Colors.error,
  },
  disabled: {
    backgroundColor: Colors.lightGreen,
    borderColor: Colors.border,
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
    includeFontPadding: false,
  },
  disabledText: {
    color: Colors.textSecondary,
  },
  adornment: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

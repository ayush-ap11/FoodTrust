import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { AppInput } from '../ui/AppInput';
import { AppText } from '../ui/AppText';

export interface PhoneInputProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (digits: string) => void;
  error?: string | null;
  editable?: boolean;
  onSubmitEditing?: () => void;
}

export function PhoneInput({
  label,
  placeholder,
  value,
  onChangeText,
  error,
  editable = true,
  onSubmitEditing,
}: PhoneInputProps) {
  return (
    <AppInput
      label={label}
      placeholder={placeholder}
      value={value}
      editable={editable}
      keyboardType="number-pad"
      maxLength={10}
      returnKeyType="done"
      onSubmitEditing={onSubmitEditing}
      onChangeText={(raw) => onChangeText(raw.replace(/\D/g, '').slice(0, 10))}
      error={error}
      leftAdornment={
        <View style={styles.countryBadge}>
          <AppText variant="bodyMedium" color={Colors.forestGreen}>
            +91
          </AppText>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  countryBadge: {
    backgroundColor: Colors.softMint,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.mintAccent,
  },
});

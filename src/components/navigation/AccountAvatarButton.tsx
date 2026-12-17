import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, FontFamily } from '@/constants/tokens';

export function getCandidateInitials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface AccountAvatarButtonProps {
  name: string | null | undefined;
  onPress: () => void;
  accessibilityLabel: string;
}

export function AccountAvatarButton({
  name,
  onPress,
  accessibilityLabel,
}: AccountAvatarButtonProps) {
  const initials = getCandidateInitials(name);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
    >
      <AppText variant="caption" color={BrandPalette.deepForest} style={styles.initials}>
        {initials}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.25)',
    shadowColor: '#10271F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  pressed: {
    transform: [{ scale: 0.95 }],
  },
  initials: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
});

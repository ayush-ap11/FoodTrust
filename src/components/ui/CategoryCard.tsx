import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface CategoryCardProps {
  label: string;
  icon: React.ReactNode;
  selectedRole?: 'primary' | 'secondary' | null;
  badgeText?: string;
  onPress: () => void;
  style?: ViewStyle;
}

export function CategoryCard({
  label,
  icon,
  selectedRole = null,
  badgeText,
  onPress,
  style,
}: CategoryCardProps) {
  const isSelected = selectedRole !== null;
  const isPrimary = selectedRole === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selectedRole === 'secondary' && styles.cardSecondary,
        isPrimary && styles.cardPrimary,
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconBox, isPrimary && styles.iconBoxPrimary]}>
          {icon}
        </View>
        {isSelected ? (
          <View style={[styles.checkPill, isPrimary ? styles.checkPillPrimary : styles.checkPillSecondary]}>
            <Check size={12} color={isPrimary ? Colors.emerald : Colors.white} strokeWidth={3} />
            {badgeText ? (
              <AppText
                variant="caption"
                color={isPrimary ? Colors.forestGreen : Colors.white}
                style={styles.badgeText}
              >
                {badgeText}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>

      <AppText
        variant="label"
        color={isPrimary ? Colors.white : Colors.textPrimary}
        numberOfLines={2}
        style={styles.label}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 112,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.sm + 2,
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  cardSecondary: {
    backgroundColor: Colors.surfaceSubtle,
    borderColor: Colors.emerald,
  },
  cardPrimary: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  pressed: {
    opacity: 0.9,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxPrimary: {
    backgroundColor: Colors.forestGreen,
  },
  checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  checkPillPrimary: {
    backgroundColor: Colors.white,
  },
  checkPillSecondary: {
    backgroundColor: Colors.emerald,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 15,
  },
  label: {
    lineHeight: 20,
  },
});

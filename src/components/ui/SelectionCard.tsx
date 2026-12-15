import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface SelectionCardProps {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  leftIcon?: React.ReactNode;
  badge?: string;
  mode?: 'radio' | 'checkbox';
  disabled?: boolean;
  style?: ViewStyle;
}

export function SelectionCard({
  title,
  subtitle,
  selected,
  onPress,
  leftIcon,
  badge,
  mode = 'radio',
  disabled = false,
  style,
}: SelectionCardProps) {
  return (
    <Pressable
      accessibilityRole={mode}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {leftIcon ? <View style={styles.iconWrap}>{leftIcon}</View> : null}

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <AppText
            variant="bodyMedium"
            color={selected ? Colors.white : Colors.textPrimary}
            style={styles.title}
          >
            {title}
          </AppText>
          {badge ? (
            <View style={[styles.badge, selected && styles.badgeSelected]}>
              <AppText variant="caption" color={selected ? Colors.forestGreen : Colors.emerald}>
                {badge}
              </AppText>
            </View>
          ) : null}
        </View>
        {subtitle ? (
          <AppText variant="caption" color={selected ? Colors.white : Colors.textSecondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      <View
        style={[
          mode === 'radio' ? styles.radioOuter : styles.checkboxOuter,
          selected && styles.indicatorSelected,
        ]}
      >
        {selected ? (
          mode === 'radio' ? (
            <View style={styles.radioDot} />
          ) : (
            <Check size={14} color={Colors.emerald} strokeWidth={3} />
          )
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: DimensionsToken.minTouchTarget + 8,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardSelected: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  pressed: {
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.6,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexWrap: 'wrap',
  },
  title: {
    flexShrink: 1,
  },
  badge: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  badgeSelected: {
    backgroundColor: Colors.white,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.emerald,
  },
  checkboxOuter: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.8,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  indicatorSelected: {
    borderColor: Colors.white,
    backgroundColor: Colors.white,
  },
});

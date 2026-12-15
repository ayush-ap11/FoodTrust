import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { UtensilMaterialIcon } from './AssessmentIllustration';

export interface MaterialOptionItem {
  id: string;
  label: string;
}

export function MaterialSelectionGrid({
  options,
  selectedIds,
  onToggle,
}: {
  options: MaterialOptionItem[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  const rows: MaterialOptionItem[][] = [];
  for (let i = 0; i < options.length; i += 2) {
    rows.push(options.slice(i, i + 2));
  }

  return (
    <View style={styles.grid}>
      {rows.map((pair, idx) => (
        <View key={idx} style={styles.row}>
          {pair.map((opt) => {
            const selected = selectedIds.includes(opt.id);
            return (
              <Pressable
                key={opt.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                onPress={() => onToggle(opt.id)}
                style={[styles.card, selected && styles.cardSelected]}
              >
                <View style={styles.top}>
                  <UtensilMaterialIcon materialId={opt.id} selected={selected} />
                  {selected ? (
                    <View style={styles.checkBadge}>
                      <Check size={12} color={Colors.emerald} strokeWidth={3} />
                    </View>
                  ) : null}
                </View>
                <AppText
                  variant="label"
                  color={selected ? Colors.white : Colors.textPrimary}
                  numberOfLines={2}
                >
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
          {pair.length === 1 ? <View style={styles.spacer} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: Spacing.xs + 2,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
  },
  card: {
    flex: 1,
    minHeight: 88,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.sm,
    justifyContent: 'space-between',
    gap: 6,
  },
  cardSelected: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    flex: 1,
  },
});

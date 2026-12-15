import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, DimensionsToken, FontFamily, Radii, Spacing } from '@/constants/tokens';
import { AppText } from './AppText';

export interface DropdownOption {
  value: string;
  label: string;
  subtitle?: string;
}

export interface SearchableDropdownProps {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  options: DropdownOption[];
  value: string;
  onSelect: (value: string) => void;
  error?: string | null;
  required?: boolean;
}

export function SearchableDropdown({
  label,
  placeholder,
  searchPlaceholder,
  emptyText,
  options,
  value,
  onSelect,
  error,
  required,
}: SearchableDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedLabel = useMemo(
    () => options.find((o) => o.value === value)?.label ?? '',
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q))
    );
  }, [options, query]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <AppText variant="label" color={Colors.textPrimary}>
          {label}
        </AppText>
        {required ? (
          <AppText variant="caption" color={Colors.primaryAction}>
            *
          </AppText>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          setQuery('');
          setOpen(true);
        }}
        style={({ pressed }) => [
          styles.trigger,
          Boolean(error) && styles.errorBorder,
          pressed && styles.pressed,
        ]}
      >
        <AppText
          variant="body"
          color={selectedLabel ? Colors.textPrimary : Colors.textSecondary}
          numberOfLines={1}
          style={styles.triggerText}
        >
          {selectedLabel || placeholder}
        </AppText>
        <ChevronDown size={20} color={Colors.textSecondary} strokeWidth={2} />
      </Pressable>

      {error ? (
        <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.modalHeader}>
            <AppText variant="title" color={Colors.deepGreen} style={styles.modalTitle}>
              {label}
            </AppText>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setOpen(false)}
              style={styles.closeBtn}
            >
              <X size={22} color={Colors.forestGreen} strokeWidth={2.2} />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Search size={18} color={Colors.textSecondary} strokeWidth={2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={Colors.textSecondary}
              autoFocus
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable hitSlop={8} onPress={() => setQuery('')}>
                <X size={16} color={Colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <AppText variant="body" color={Colors.textSecondary}>
                  {emptyText}
                </AppText>
              </View>
            }
            renderItem={({ item }) => {
              const isSelected = item.value === value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    onSelect(item.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    isSelected && styles.optionSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.optionTextWrap}>
                    <AppText
                      variant="bodyMedium"
                      color={isSelected ? Colors.deepGreen : Colors.textPrimary}
                    >
                      {item.label}
                    </AppText>
                    {item.subtitle ? (
                      <AppText variant="caption" color={Colors.textSecondary}>
                        {item.subtitle}
                      </AppText>
                    ) : null}
                  </View>
                  {isSelected ? (
                    <Check size={18} color={Colors.primaryAction} strokeWidth={2.5} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xxs + 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trigger: {
    minHeight: DimensionsToken.inputHeight,
    borderRadius: Radii.input,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  triggerText: {
    flex: 1,
  },
  errorBorder: {
    borderColor: Colors.error,
  },
  pressed: {
    opacity: 0.85,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    flex: 1,
  },
  closeBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    margin: DimensionsToken.horizontalPadding,
    minHeight: 50,
    borderRadius: Radii.input,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.lightGreen,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: Spacing.xs,
    includeFontPadding: false,
  },
  listContent: {
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xs,
  },
  optionRow: {
    minHeight: DimensionsToken.minTouchTarget + 6,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  optionSelected: {
    backgroundColor: Colors.softMint,
    borderColor: Colors.primaryAction,
  },
  optionTextWrap: {
    flex: 1,
  },
  emptyWrap: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
});

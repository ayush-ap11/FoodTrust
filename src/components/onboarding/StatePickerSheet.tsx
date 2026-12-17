import * as Haptics from 'expo-haptics';
import { Building2, ChevronDown, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedCheckmark } from '@/components/motion/MotionPrimitives';
import { searchIndianStates } from '@/constants/indianStates';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Spacing } from '@/constants/tokens';

export interface StatePickerSheetProps {
  value: string;
  onSelect: (stateName: string) => void;
  label: string;
  placeholder: string;
  sheetTitle: string;
  searchPlaceholder: string;
  closeLabel: string;
  noResultsLabel: string;
  hasError?: boolean;
}

/**
 * Searchable Indian States & Union Territories bottom sheet
 * supporting English, Hindi, Marathi, and common alternate spellings.
 */
export function StatePickerSheet({
  value,
  onSelect,
  label,
  placeholder,
  sheetTitle,
  searchPlaceholder,
  closeLabel,
  noResultsLabel,
  hasError = false,
}: StatePickerSheetProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();

  const filtered = useMemo(() => searchIndianStates(query), [query]);

  const handleOpen = () => {
    setQuery('');
    setOpen(true);
  };

  return (
    <View style={styles.root}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        testID="state-picker-trigger"
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || placeholder}`}
        onPress={handleOpen}
        style={({ pressed }) => [
          styles.trigger,
          hasError && styles.triggerError,
          pressed && styles.triggerPressed,
        ]}
      >
        <View style={styles.triggerLeft}>
          <Building2
            size={18}
            color={value ? BrandPalette.emerald : BrandPalette.secondaryText}
            strokeWidth={2}
          />
          <Text
            style={[styles.triggerText, !value && styles.placeholderText]}
            numberOfLines={1}
          >
            {value || placeholder}
          </Text>
        </View>
        <ChevronDown size={20} color={BrandPalette.emerald} strokeWidth={2.2} />
      </Pressable>

      <Modal
        transparent
        animationType="fade"
        visible={open}
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            accessibilityLabel={closeLabel}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing.sm },
            ]}
          >
            <View style={styles.handleBar} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{sheetTitle}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                onPress={() => setOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Search size={17} color={BrandPalette.secondaryText} strokeWidth={2} />
              <TextInput
                testID="state-search-input"
                accessibilityLabel={searchPlaceholder}
                value={query}
                placeholder={searchPlaceholder}
                placeholderTextColor="#8B9B95"
                onChangeText={setQuery}
                style={styles.searchInput}
              />
              {query.length > 0 ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <X size={16} color={BrandPalette.secondaryText} strokeWidth={2.2} />
                </Pressable>
              ) : null}
            </View>

            <FlatList
              data={filtered}
              keyExtractor={(item) => item.code}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>{noResultsLabel}</Text>
                </View>
              }
              renderItem={({ item }) => {
                const isSelected = item.name === value;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => {
                      if (Platform.OS !== 'web') {
                        Haptics.selectionAsync().catch(() => {});
                      }
                      onSelect(item.name);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.row,
                      isSelected && styles.rowSelected,
                      pressed && styles.triggerPressed,
                    ]}
                  >
                    <View style={styles.rowTextCol}>
                      <Text
                        style={[
                          styles.rowName,
                          isSelected && styles.rowNameSelected,
                        ]}
                      >
                        {item.name}
                      </Text>
                      <Text style={styles.rowSub}>
                        {item.type === 'ut' ? 'Union Territory' : 'State'}
                      </Text>
                    </View>
                    {isSelected ? (
                      <View style={styles.checkCircle}>
                        <AnimatedCheckmark
                          visible
                          size={12}
                          color={BrandPalette.white}
                          strokeWidth={2.6}
                        />
                      </View>
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  trigger: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: BrandPalette.white,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  triggerError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorSurface,
  },
  triggerPressed: {
    backgroundColor: '#F4F9F6',
  },
  triggerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  triggerText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  placeholderText: {
    color: '#8B9B95',
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 61, 46, 0.40)',
  },
  sheet: {
    height: '78%',
    backgroundColor: BrandPalette.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    gap: 12,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(23, 35, 30, 0.16)',
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    color: BrandPalette.primaryText,
  },
  closeBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    borderRadius: 24,
    backgroundColor: '#F4F7F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    borderRadius: 13,
    backgroundColor: '#F4F7F5',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
    minHeight: 44,
    paddingVertical: 0,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: BrandPalette.secondaryText,
  },
  row: {
    minHeight: 54,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(20, 35, 30, 0.08)',
  },
  rowSelected: {
    backgroundColor: '#F2FAF6',
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: BrandPalette.primaryText,
  },
  rowNameSelected: {
    fontFamily: FontFamily.semiBold,
    color: BrandPalette.emerald,
  },
  rowSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: BrandPalette.secondaryText,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: BrandPalette.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

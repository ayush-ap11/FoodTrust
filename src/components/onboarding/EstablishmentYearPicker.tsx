import * as Haptics from 'expo-haptics';
import { CalendarDays, ChevronDown } from 'lucide-react-native';
import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  type AccessibilityActionEvent,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Spacing } from '@/constants/tokens';

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;
const MIN_YEAR = 1900;

export interface EstablishmentYearPickerProps {
  value: string;
  onChange: (year: string) => void;
  questionLabel: string;
  placeholder: string;
  cancelLabel: string;
  doneLabel: string;
  hasError?: boolean;
  maxYear?: number;
}

/**
 * Scrollable year wheel picker inside a bottom sheet.
 * Uses current calendar year dynamically and never auto-commits before Done.
 */
export function EstablishmentYearPicker({
  value,
  onChange,
  questionLabel,
  placeholder,
  cancelLabel,
  doneLabel,
  hasError = false,
  maxYear = new Date().getFullYear(),
}: EstablishmentYearPickerProps) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const listRef = useRef<ComponentRef<typeof FlatList<number>>>(null);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= MIN_YEAR; y--) {
      list.push(y);
    }
    return list;
  }, [maxYear]);

  const parsedSaved = /^[0-9]{4}$/.test(value.trim()) ? Number(value.trim()) : null;
  const defaultFocusYear =
    parsedSaved && parsedSaved >= MIN_YEAR && parsedSaved <= maxYear
      ? parsedSaved
      : Math.max(MIN_YEAR, maxYear - 3);

  const [tempYear, setTempYear] = useState<number>(defaultFocusYear);
  const lastHapticYearRef = useRef<number>(defaultFocusYear);

  const openPicker = () => {
    const initial =
      parsedSaved && parsedSaved >= MIN_YEAR && parsedSaved <= maxYear
        ? parsedSaved
        : Math.max(MIN_YEAR, maxYear - 3);
    setTempYear(initial);
    lastHapticYearRef.current = initial;
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, years.indexOf(tempYear));
    const timer = setTimeout(() => {
      listRef.current?.scrollToIndex({ index: idx, animated: false });
    }, 35);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleScrollOffset = (offsetY: number) => {
    const idx = Math.max(0, Math.min(years.length - 1, Math.round(offsetY / ITEM_HEIGHT)));
    const nextYear = years[idx];
    if (nextYear !== undefined && nextYear !== lastHapticYearRef.current) {
      lastHapticYearRef.current = nextYear;
      setTempYear(nextYear);
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
    }
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    const base = parsedSaved ?? maxYear;
    if (event.nativeEvent.actionName === 'increment') {
      const next = Math.min(maxYear, base + 1);
      onChange(String(next));
    } else if (event.nativeEvent.actionName === 'decrement') {
      const next = Math.max(MIN_YEAR, base - 1);
      onChange(String(next));
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.questionLabel}>{questionLabel}</Text>

      <Pressable
        testID="establishment-year-trigger"
        accessibilityRole="adjustable"
        accessibilityLabel={`${questionLabel}, ${value || placeholder}`}
        accessibilityValue={{ text: value || placeholder }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={handleAccessibilityAction}
        onPress={openPicker}
        style={({ pressed }) => [
          styles.trigger,
          hasError && styles.triggerError,
          pressed && styles.triggerPressed,
        ]}
      >
        <View style={styles.triggerLeft}>
          <View style={styles.iconWrap}>
            <CalendarDays size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
          </View>
          <Text style={[styles.triggerText, !value && styles.placeholderText]}>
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
            accessibilityLabel={cancelLabel}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm },
            ]}
          >
            <View style={styles.handleBar} />
            <Text style={styles.sheetTitle}>{questionLabel}</Text>

            <View style={styles.wheelWrap}>
              <View pointerEvents="none" style={styles.centerHighlight} />
              <FlatList
                ref={listRef}
                data={years}
                keyExtractor={(y) => String(y)}
                showsVerticalScrollIndicator={false}
                snapToInterval={ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={styles.wheelContent}
                getItemLayout={(_, index) => ({
                  length: ITEM_HEIGHT,
                  offset: ITEM_HEIGHT * index,
                  index,
                })}
                onScroll={(e) => handleScrollOffset(e.nativeEvent.contentOffset.y)}
                scrollEventThrottle={16}
                onMomentumScrollEnd={(e) =>
                  handleScrollOffset(e.nativeEvent.contentOffset.y)
                }
                renderItem={({ item, index }) => {
                  const isSelected = item === tempYear;
                  return (
                    <Pressable
                      onPress={() => {
                        setTempYear(item);
                        lastHapticYearRef.current = item;
                        listRef.current?.scrollToIndex({ index, animated: true });
                      }}
                      style={styles.wheelItem}
                    >
                      <Text
                        style={[
                          styles.wheelText,
                          isSelected && styles.wheelTextSelected,
                        ]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                }}
              />
            </View>

            <View style={styles.actionsRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(false)}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
              <Pressable
                testID="year-picker-done"
                accessibilityRole="button"
                onPress={() => {
                  onChange(String(tempYear));
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.doneBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.doneText}>{doneLabel}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 8,
  },
  questionLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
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
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EDF6F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerText: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  placeholderText: {
    color: '#7B8C86',
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 61, 46, 0.40)',
  },
  sheet: {
    backgroundColor: BrandPalette.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    gap: 14,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(23, 35, 30, 0.16)',
    alignSelf: 'center',
  },
  sheetTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    lineHeight: 24,
    color: BrandPalette.primaryText,
    textAlign: 'center',
    includeFontPadding: false,
  },
  wheelWrap: {
    height: WHEEL_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  centerHighlight: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: ITEM_HEIGHT * 2,
    height: ITEM_HEIGHT,
    borderRadius: 12,
    backgroundColor: '#EDF6F1',
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.24)',
  },
  wheelContent: {
    paddingVertical: ITEM_HEIGHT * 2,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelText: {
    fontFamily: FontFamily.regular,
    fontSize: 17,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  wheelTextSelected: {
    fontFamily: FontFamily.semiBold,
    fontSize: 20,
    color: BrandPalette.emerald,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtn: {
    flex: 1,
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    backgroundColor: BrandPalette.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.78,
  },
  cancelText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: BrandPalette.primaryText,
  },
  doneText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: BrandPalette.white,
  },
});

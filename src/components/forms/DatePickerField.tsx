import * as Haptics from 'expo-haptics';
import { Calendar, X } from 'lucide-react-native';
import React, { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Colors, DimensionsToken, Radii, Shadows, Spacing } from '@/constants/tokens';
import { AppButton } from '../ui/AppButton';
import { AppText } from '../ui/AppText';

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getDaysInMonth(monthIndex: number, year: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function parseDdMmYyyy(raw: string): { day: number; month: number; year: number } | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const year = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { day, month, year };
}

function formatDdMmYyyy(day: number, monthIndex: number, year: number): string {
  const d = String(day).padStart(2, '0');
  const m = String(monthIndex + 1).padStart(2, '0');
  return `${d}/${m}/${year}`;
}

function triggerTick() {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => {});
}

interface WheelColumnProps<T extends string | number> {
  items: T[];
  selectedIndex: number;
  formatItem: (item: T) => string;
  onSelectIndex: (idx: number) => void;
  accessibilityLabel: string;
}

function WheelColumn<T extends string | number>({
  items,
  selectedIndex,
  formatItem,
  onSelectIndex,
  accessibilityLabel,
}: WheelColumnProps<T>) {
  const listRef = useRef<ComponentRef<typeof FlatList<T>>>(null);
  const lastIndexRef = useRef(selectedIndex);

  useEffect(() => {
    lastIndexRef.current = selectedIndex;
    const timer = setTimeout(() => {
      listRef.current?.scrollToIndex({
        index: Math.max(0, Math.min(items.length - 1, selectedIndex)),
        animated: false,
      });
    }, 30);
    return () => clearTimeout(timer);
  }, [items.length, selectedIndex]);

  const handleOffset = useCallback(
    (offsetY: number) => {
      const idx = Math.max(
        0,
        Math.min(items.length - 1, Math.round(offsetY / ITEM_HEIGHT))
      );
      if (idx !== lastIndexRef.current) {
        lastIndexRef.current = idx;
        triggerTick();
        onSelectIndex(idx);
      }
    },
    [items.length, onSelectIndex]
  );

  return (
    <View style={styles.wheelCol}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => String(item)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        accessibilityLabel={accessibilityLabel}
        contentContainerStyle={styles.wheelContent}
        getItemLayout={(_, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        onScroll={(e) => handleOffset(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => handleOffset(e.nativeEvent.contentOffset.y)}
        renderItem={({ item, index }) => {
          const isSelected = index === selectedIndex;
          return (
            <Pressable
              onPress={() => {
                if (index !== lastIndexRef.current) {
                  lastIndexRef.current = index;
                  triggerTick();
                  onSelectIndex(index);
                }
                listRef.current?.scrollToIndex({ index, animated: true });
              }}
              style={styles.wheelItem}
            >
              <AppText
                variant={isSelected ? 'subtitle' : 'body'}
                color={isSelected ? Colors.emerald : Colors.textSecondary}
                style={isSelected ? styles.wheelTextActive : styles.wheelText}
              >
                {formatItem(item)}
              </AppText>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

export interface DatePickerFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (formattedDate: string) => void;
  confirmLabel: string;
  cancelLabel: string;
  optionalLabel?: string;
  minYear?: number;
  maxYear?: number;
}

export function DatePickerField({
  label,
  placeholder,
  value,
  onChange,
  confirmLabel,
  cancelLabel,
  optionalLabel,
  minYear = 1990,
  maxYear = new Date().getFullYear(),
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = minYear; y <= maxYear; y++) {
      list.push(y);
    }
    return list;
  }, [maxYear, minYear]);

  const initial = useMemo(() => {
    const parsed = parseDdMmYyyy(value);
    if (parsed) return parsed;
    const now = new Date();
    return {
      day: now.getDate(),
      month: now.getMonth(),
      year: Math.min(maxYear, Math.max(minYear, now.getFullYear())),
    };
  }, [maxYear, minYear, value]);

  const [tempDay, setTempDay] = useState(initial.day);
  const [tempMonth, setTempMonth] = useState(initial.month);
  const [tempYear, setTempYear] = useState(initial.year);

  const daysInMonth = getDaysInMonth(tempMonth, tempYear);
  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  const safeDay = Math.min(tempDay, daysInMonth);
  const dayIndex = Math.max(0, safeDay - 1);
  const monthIndex = Math.max(0, Math.min(11, tempMonth));
  const yearIndex = Math.max(0, years.indexOf(tempYear));

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <AppText variant="label" color={Colors.textPrimary} style={styles.label}>
          {label}
        </AppText>
        {optionalLabel ? (
          <AppText variant="caption" color={Colors.textSecondary}>
            {optionalLabel}
          </AppText>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        onPress={() => {
          setTempDay(initial.day);
          setTempMonth(initial.month);
          setTempYear(initial.year);
          setOpen(true);
        }}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <AppText
          variant="body"
          color={value ? Colors.textPrimary : Colors.textSecondary}
          numberOfLines={1}
          style={styles.triggerText}
        >
          {value || placeholder}
        </AppText>
        <View style={styles.iconsRow}>
          {value ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                onChange('');
              }}
            >
              <X size={16} color={Colors.textSecondary} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          <Calendar size={18} color={Colors.emerald} strokeWidth={2} />
        </View>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <AppText variant="title" color={Colors.textPrimary} style={styles.sheetTitle}>
                {label}
              </AppText>
              <View style={styles.previewPill}>
                <AppText variant="subtitle" color={Colors.white}>
                  {formatDdMmYyyy(safeDay, monthIndex, tempYear)}
                </AppText>
              </View>
            </View>

            <View style={styles.dialerWrap}>
              <View pointerEvents="none" style={styles.centerHighlight} />

              <WheelColumn
                items={days}
                selectedIndex={dayIndex}
                formatItem={(d) => String(d).padStart(2, '0')}
                accessibilityLabel="Day"
                onSelectIndex={(idx) => setTempDay(days[idx] ?? 1)}
              />

              <WheelColumn
                items={MONTHS}
                selectedIndex={monthIndex}
                formatItem={(m) => m}
                accessibilityLabel="Month"
                onSelectIndex={(idx) => setTempMonth(idx)}
              />

              <WheelColumn
                items={years}
                selectedIndex={yearIndex}
                formatItem={(y) => String(y)}
                accessibilityLabel="Year"
                onSelectIndex={(idx) => setTempYear(years[idx] ?? maxYear)}
              />
            </View>

            <View style={styles.actions}>
              <View style={styles.btnWrap}>
                <AppButton label={cancelLabel} variant="outline" onPress={() => setOpen(false)} />
              </View>
              <View style={styles.btnWrap}>
                <AppButton
                  label={confirmLabel}
                  onPress={() => {
                    const nextValue = formatDdMmYyyy(safeDay, monthIndex, tempYear);
                    if (nextValue !== value) {
                      onChange(nextValue);
                    }
                    setOpen(false);
                  }}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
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
    gap: Spacing.xs,
  },
  label: {
    flexShrink: 1,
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
  pressed: {
    opacity: 0.85,
  },
  triggerText: {
    flex: 1,
  },
  iconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  backdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radii.cardLg,
    borderTopRightRadius: Radii.cardLg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sheetTitle: {
    flex: 1,
  },
  previewPill: {
    backgroundColor: Colors.emerald,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  dialerWrap: {
    height: WHEEL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  centerHighlight: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM_HEIGHT * 2,
    height: ITEM_HEIGHT,
    borderRadius: Radii.md,
    backgroundColor: Colors.softMint,
    borderWidth: 1,
    borderColor: Colors.mintAccent,
  },
  wheelCol: {
    flex: 1,
    height: WHEEL_HEIGHT,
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
    fontSize: 16,
  },
  wheelTextActive: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 19,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  btnWrap: {
    flex: 1,
  },
});

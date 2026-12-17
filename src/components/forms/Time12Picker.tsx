import * as Haptics from 'expo-haptics';
import { Clock } from 'lucide-react-native';
import React, { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Colors, DimensionsToken, Radii, Shadows, Spacing } from '@/constants/tokens';
import type { Time12Hour, TimePeriod } from '@/types/profile';
import { formatTime12Hour } from '@/utils/timeFormat';
import { AppButton } from '../ui/AppButton';
import { AppText } from '../ui/AppText';

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const SIXTY = Array.from({ length: 60 }, (_, i) => i);
const PERIODS: TimePeriod[] = ['AM', 'PM'];

function triggerTick() {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => {});
}

interface WheelColumnProps<T extends string | number> {
  items: T[];
  selectedIndex: number;
  open: boolean;
  formatItem: (item: T) => string;
  onSelectIndex: (idx: number) => void;
  accessibilityLabel: string;
}

function WheelColumn<T extends string | number>({
  items,
  selectedIndex,
  open,
  formatItem,
  onSelectIndex,
  accessibilityLabel,
}: WheelColumnProps<T>) {
  const listRef = useRef<ComponentRef<typeof FlatList<T>>>(null);
  const lastIndexRef = useRef(selectedIndex);
  const initialIndexRef = useRef(selectedIndex);

  useEffect(() => {
    initialIndexRef.current = selectedIndex;
  }, [selectedIndex]);

  // Only scroll to the saved position when the modal opens — never during user scrolling
  useEffect(() => {
    if (!open) return;
    const target = Math.max(0, Math.min(items.length - 1, initialIndexRef.current));
    lastIndexRef.current = target;
    const timer = setTimeout(() => {
      listRef.current?.scrollToIndex({
        index: target,
        animated: false,
      });
    }, 35);
    return () => clearTimeout(timer);
  }, [items.length, open]);

  const commitOffset = useCallback(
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
        onScrollEndDrag={(e) => {
          const vel = e.nativeEvent.velocity?.y ?? 0;
          if (Math.abs(vel) < 0.05) {
            commitOffset(e.nativeEvent.contentOffset.y);
          }
        }}
        onMomentumScrollEnd={(e) => commitOffset(e.nativeEvent.contentOffset.y)}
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

export interface Time12PickerProps {
  label: string;
  value: Time12Hour;
  onChange: (next: Time12Hour) => void;
  confirmLabel: string;
  cancelLabel: string;
  disabled?: boolean;
  compact?: boolean;
}

export function Time12Picker({
  label,
  value,
  onChange,
  confirmLabel,
  cancelLabel,
  disabled = false,
  compact = false,
}: Time12PickerProps) {
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<Time12Hour>({
    hour: value.hour,
    minute: value.minute,
    second: value.second ?? 0,
    period: value.period,
  });

  const hourIndex = Math.max(0, HOURS.indexOf(temp.hour));
  const minuteIndex = Math.max(0, Math.min(59, temp.minute));
  const secondIndex = Math.max(0, Math.min(59, temp.second ?? 0));
  const periodIndex = Math.max(0, PERIODS.indexOf(temp.period));

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatTime12Hour(value)}`}
        disabled={disabled}
        onPress={() => {
          setTemp({
            hour: value.hour,
            minute: value.minute,
            second: value.second ?? 0,
            period: value.period,
          });
          setOpen(true);
        }}
        style={({ pressed }) => [
          styles.trigger,
          compact && styles.triggerCompact,
          disabled && styles.disabled,
          pressed && !disabled && styles.pressed,
        ]}
      >
        <View style={styles.triggerText}>
          <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
            {label}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary} numberOfLines={1}>
            {formatTime12Hour(value)}
          </AppText>
        </View>
        <Clock size={18} color={Colors.emerald} strokeWidth={2} />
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
              <AppText variant="title" color={Colors.textPrimary}>
                {label}
              </AppText>
              <View style={styles.previewPill}>
                <AppText variant="subtitle" color={Colors.white}>
                  {formatTime12Hour(temp, true)}
                </AppText>
              </View>
            </View>

            <View style={styles.dialerWrap}>
              {/* Center highlight band */}
              <View pointerEvents="none" style={styles.centerHighlight} />

              <WheelColumn
                items={HOURS}
                selectedIndex={hourIndex}
                open={open}
                formatItem={(h) => String(h).padStart(2, '0')}
                accessibilityLabel="Hour"
                onSelectIndex={(idx) =>
                  setTemp((prev) => ({ ...prev, hour: HOURS[idx] ?? 12 }))
                }
              />

              <AppText variant="subtitle" color={Colors.textSecondary} style={styles.colon}>
                :
              </AppText>

              <WheelColumn
                items={SIXTY}
                selectedIndex={minuteIndex}
                open={open}
                formatItem={(m) => String(m).padStart(2, '0')}
                accessibilityLabel="Minute"
                onSelectIndex={(idx) =>
                  setTemp((prev) => ({ ...prev, minute: idx }))
                }
              />

              <AppText variant="subtitle" color={Colors.textSecondary} style={styles.colon}>
                :
              </AppText>

              <WheelColumn
                items={SIXTY}
                selectedIndex={secondIndex}
                open={open}
                formatItem={(s) => String(s).padStart(2, '0')}
                accessibilityLabel="Second"
                onSelectIndex={(idx) =>
                  setTemp((prev) => ({ ...prev, second: idx }))
                }
              />

              <WheelColumn
                items={PERIODS}
                selectedIndex={periodIndex}
                open={open}
                formatItem={(p) => p}
                accessibilityLabel="AM or PM"
                onSelectIndex={(idx) =>
                  setTemp((prev) => ({ ...prev, period: PERIODS[idx] ?? 'AM' }))
                }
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
                    onChange(temp);
                    setOpen(false);
                  }}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flex: 1,
    minHeight: DimensionsToken.inputHeight + 4,
    borderRadius: Radii.input,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  triggerCompact: {
    minHeight: 48,
    paddingHorizontal: Spacing.sm,
  },
  triggerText: {
    flex: 1,
    gap: 2,
  },
  disabled: {
    opacity: 0.5,
    backgroundColor: Colors.surfaceSubtle,
  },
  pressed: {
    opacity: 0.85,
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
    fontSize: 20,
  },
  colon: {
    paddingHorizontal: 2,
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

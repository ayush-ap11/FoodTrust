import * as Haptics from 'expo-haptics';
import { ChevronDown, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EstablishmentTypeSvg } from '@/components/illustrations/EstablishmentTypeSvgs';
import { AnimatedCheckmark, AnimatedPressable } from '@/components/motion/MotionPrimitives';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Spacing } from '@/constants/tokens';
import type { EstablishmentType } from '@/types/profile';

export const ESTABLISHMENT_TYPE_IDS: readonly EstablishmentType[] = [
  'permanent_shop',
  'temporary_stall',
  'mobile_cart',
  'food_truck',
  'home_kitchen',
  'commercial_kitchen',
];

export interface EstablishmentTypeSheetProps {
  value: EstablishmentType | '';
  onSelect: (type: EstablishmentType) => void;
  questionLabel: string;
  placeholder: string;
  closeLabel: string;
  typeLabels: Record<EstablishmentType, string>;
  hasError?: boolean;
  disabled?: boolean;
}

/**
 * Compact integrated row that opens a 2-column illustrated bottom sheet
 * for all 6 EstablishmentType options.
 */
export function EstablishmentTypeSheet({
  value,
  onSelect,
  questionLabel,
  placeholder,
  closeLabel,
  typeLabels,
  hasError = false,
  disabled = false,
}: EstablishmentTypeSheetProps) {
  const [open, setOpen] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const useSingleColumn = width < 320 || fontScale > 1.3;
  const selectedLabel = value ? typeLabels[value] : placeholder;

  const handleChoose = (type: EstablishmentType) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    onSelect(type);
    setOpen(false);
  };

  return (
    <View style={styles.root}>
      <Text style={styles.questionLabel}>{questionLabel}</Text>

      <Pressable
        testID="establishment-type-trigger"
        accessibilityRole="button"
        accessibilityLabel={`${questionLabel}, ${selectedLabel}`}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          hasError && styles.triggerError,
          pressed && styles.triggerPressed,
        ]}
      >
        <View style={styles.triggerLeft}>
          <View style={value ? styles.miniIconWrap : styles.miniPlaceholderWrap}>
            <EstablishmentTypeSvg type={value || 'permanent_shop'} size={28} />
          </View>
          <Text
            style={[styles.triggerText, !value && styles.placeholderText]}
            numberOfLines={2}
          >
            {selectedLabel}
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
              { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm },
            ]}
          >
            <View style={styles.handleBar} />

            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{questionLabel}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                onPress={() => setOpen(false)}
                style={({ pressed }) => [
                  styles.closeBtn,
                  pressed && styles.closeBtnPressed,
                ]}
              >
                <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.grid}
            >
              {ESTABLISHMENT_TYPE_IDS.map((typeId) => {
                const isSelected = value === typeId;
                return (
                  <View
                    key={typeId}
                    style={useSingleColumn ? styles.gridItemFull : styles.gridItemHalf}
                  >
                    <AnimatedPressable
                      testID={`establishment-option-${typeId}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      accessibilityLabel={typeLabels[typeId]}
                      onPress={() => handleChoose(typeId)}
                      scaleTo={0.97}
                      style={[
                        styles.card,
                        isSelected ? styles.cardSelected : styles.cardUnselected,
                      ]}
                    >
                      <View
                        style={[
                          styles.artWrap,
                          isSelected && styles.artWrapSelected,
                        ]}
                      >
                        <EstablishmentTypeSvg type={typeId} size={40} />
                      </View>
                      <Text
                        style={[
                          styles.cardLabel,
                          isSelected && styles.cardLabelSelected,
                        ]}
                      >
                        {typeLabels[typeId]}
                      </Text>
                      {isSelected ? (
                        <View style={styles.checkBadge}>
                          <AnimatedCheckmark
                            visible
                            size={12}
                            color={BrandPalette.emerald}
                            strokeWidth={2.6}
                          />
                        </View>
                      ) : null}
                    </AnimatedPressable>
                  </View>
                );
              })}
            </ScrollView>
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
    paddingVertical: 8,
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
  miniIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EDF6F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPlaceholderWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F4F7F5',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.55,
  },
  triggerText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  placeholderText: {
    color: '#7B8C86',
    fontFamily: FontFamily.regular,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 61, 46, 0.40)',
  },
  sheet: {
    maxHeight: '84%',
    backgroundColor: BrandPalette.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(23, 35, 30, 0.16)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: Spacing.md,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    lineHeight: 24,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  closeBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    borderRadius: 24,
    backgroundColor: '#F4F7F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    opacity: 0.72,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: Spacing.sm,
  },
  gridItemHalf: {
    width: '48.3%',
  },
  gridItemFull: {
    width: '100%',
  },
  card: {
    minHeight: 112,
    borderRadius: 18,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    position: 'relative',
  },
  cardSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  cardUnselected: {
    backgroundColor: '#F8FBFA',
    borderColor: 'rgba(23, 35, 30, 0.09)',
  },
  artWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: BrandPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artWrapSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  cardLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    textAlign: 'center',
    includeFontPadding: false,
  },
  cardLabelSelected: {
    color: BrandPalette.white,
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: BrandPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

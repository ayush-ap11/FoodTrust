import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CircleAlert, Plus, Search, X } from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { AnimatedCheckmark } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { IllustratedCategoryCard } from '@/components/onboarding/IllustratedCategoryCard';
import { OnboardingProgressBar } from '@/components/onboarding/OnboardingProgressBar';
import { BUSINESS_CATEGORIES, type BusinessCategoryMeta } from '@/constants/categories';
import { renderBusinessCategoryAsset } from '@/constants/businessCategoryAssets';
import { filterBusinessCategories } from '@/constants/categorySearch';
import {
  BrandPalette,
  Colors,
  DimensionsToken,
  FontFamily,
  RefinedTypography,
  Spacing,
} from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage, SUPPORTED_LANGUAGES } from '@/i18n';
import type { BusinessCategoryId } from '@/types/profile';
import { validateBusinessCategories } from '@/utils/validation';

export default function BusinessCategoryScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, language, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [error, setError] = useState('');
  const [secondarySheetOpen, setSecondarySheetOpen] = useState(false);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const submittingRef = useRef(false);

  const categories = draft?.profile.categories;

  useFocusEffect(
    useCallback(() => {
      setDraftStep('business-category');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [setDraftStep])
  );

  const filtered = useMemo(
    () => filterBusinessCategories(BUSINESS_CATEGORIES, query, t.businessCategory.items),
    [query, t.businessCategory.items]
  );

  const handlePrimarySelect = useCallback(
    (id: BusinessCategoryId) => {
      if (error) setError('');
      updateDraftProfile((prev) => {
        const nextSecondary = prev.categories.secondaryCategories.filter(
          (c) => c !== id
        );
        return {
          ...prev,
          categories: {
            ...prev.categories,
            primaryCategory: id,
            secondaryCategories: nextSecondary,
          },
        };
      }, 'business-category');
    },
    [error, updateDraftProfile]
  );

  const handleToggleSecondary = useCallback(
    (id: BusinessCategoryId) => {
      if (categories?.primaryCategory === id) return;
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      if (error) setError('');
      updateDraftProfile((prev) => {
        const exists = prev.categories.secondaryCategories.includes(id);
        const nextSecondary = exists
          ? prev.categories.secondaryCategories.filter((c) => c !== id)
          : [...prev.categories.secondaryCategories, id];
        return {
          ...prev,
          categories: {
            ...prev.categories,
            secondaryCategories: nextSecondary,
          },
        };
      }, 'business-category');
    },
    [categories?.primaryCategory, error, updateDraftProfile]
  );

  if (!categories) return null;

  const numColumns = width < 320 || fontScale > 1.35 ? 1 : 2;
  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';
  const progressLabel = formatMessage(t.common.stepOf, { current: 3, total: 6 });

  const hasOther =
    categories.primaryCategory === 'other' ||
    categories.secondaryCategories.includes('other');

  const handleContinue = () => {
    if (submittingRef.current) return;
    Keyboard.dismiss();

    const validationErrors = validateBusinessCategories(categories);
    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.primaryCategory) {
        setError(t.businessCategory.errors.primaryCategory);
      } else if (validationErrors.otherDescription) {
        setError(t.businessCategory.errors.otherDescription);
      }
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError('');
    try {
      if (params.returnTo === 'review') {
        router.replace('/(onboarding)/profile-review');
      } else {
        router.push('/(onboarding)/food-details');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const renderCategoryItem = ({ item }: { item: BusinessCategoryMeta }) => {
    const isPrimary = categories.primaryCategory === item.id;
    return (
      <View style={numColumns === 2 ? styles.gridCellHalf : styles.gridCellFull}>
        <IllustratedCategoryCard
          categoryId={item.id}
          label={t.businessCategory.items[item.id]}
          selected={isPrimary}
          badgeText={isPrimary ? t.businessCategory.primaryBadge : undefined}
          onPress={handlePrimarySelect}
        />
      </View>
    );
  };

  const listHeader = (
    <View style={styles.listHeader}>
      {/* Heading */}
      <View style={styles.titleBlock}>
        <Text
          accessibilityRole="header"
          style={[
            RefinedTypography.mainHeading,
            styles.heading,
            fontScale > 1.2 && { fontSize: 22, lineHeight: 30 },
          ]}
        >
          {t.businessCategory.heading}
        </Text>
        <Text style={styles.supportingText}>
          {t.businessCategory.supportingText}
        </Text>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
        <Search
          size={18}
          color={searchFocused ? BrandPalette.emerald : BrandPalette.secondaryText}
          strokeWidth={2}
        />
        <TextInput
          testID="category-search-input"
          accessibilityLabel={t.businessCategory.searchPlaceholder}
          value={query}
          placeholder={t.businessCategory.searchPlaceholder}
          placeholderTextColor="#8B9B95"
          returnKeyType="search"
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          onChangeText={setQuery}
          style={styles.searchInput}
        />
        {query.length > 0 ? (
          <Pressable
            testID="category-search-clear"
            accessibilityRole="button"
            accessibilityLabel={t.businessCategory.clearSearch}
            hitSlop={10}
            onPress={() => setQuery('')}
            style={styles.clearBtn}
          >
            <X size={16} color={BrandPalette.secondaryText} strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  const listFooter = (
    <View style={styles.listFooter}>
      {/* Progressive disclosure for secondary categories */}
      <View style={styles.secondarySection}>
        <Pressable
          testID="add-secondary-category-btn"
          accessibilityRole="button"
          onPress={() => setSecondarySheetOpen(true)}
          style={({ pressed }) => [
            styles.addSecondaryBtn,
            pressed && styles.pressedSoft,
          ]}
        >
          <Plus size={16} color={BrandPalette.emerald} strokeWidth={2.3} />
          <Text style={styles.addSecondaryText}>
            {t.businessCategory.addAnotherCta}
          </Text>
        </Pressable>

        {categories.secondaryCategories.length > 0 ? (
          <View style={styles.secondaryChipsWrap}>
            {categories.secondaryCategories.map((id) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={`${t.businessCategory.items[id]}, remove`}
                onPress={() => handleToggleSecondary(id)}
                style={styles.secondaryChip}
              >
                <Text style={styles.secondaryChipText}>
                  {t.businessCategory.items[id]}
                </Text>
                <X size={13} color={BrandPalette.emerald} strokeWidth={2.4} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {/* Custom "Other" description */}
      {hasOther ? (
        <View style={styles.otherBlock}>
          <Text style={styles.otherLabel}>{t.businessCategory.otherLabel}</Text>
          <TextInput
            testID="other-category-input"
            accessibilityLabel={t.businessCategory.otherLabel}
            value={categories.otherCategoryDescription}
            placeholder={t.businessCategory.otherPlaceholder}
            placeholderTextColor="#8B9B95"
            maxLength={100}
            onChangeText={(text) => {
              if (error) setError('');
              updateDraftProfile(
                (prev) => ({
                  ...prev,
                  categories: {
                    ...prev.categories,
                    otherCategoryDescription: text,
                  },
                }),
                'business-category'
              );
            }}
            style={styles.otherInput}
          />
        </View>
      ) : null}

      {/* Inline Validation Error */}
      {error ? (
        <View style={styles.errorRow} accessibilityRole="alert">
          <CircleAlert size={16} color={Colors.error} strokeWidth={2.2} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View style={styles.innerMax}>
        <BlurTargetView ref={blurTargetRef} style={styles.headerWrap}>
          <View style={[styles.headerBlock, { paddingHorizontal: horizontalPad }]}>
            <AuthTopBar
              onBack={() => router.back()}
              backLabel={t.common.back}
              languageLabel={currentLangLabel}
              onPressLanguage={() => setLangModalVisible(true)}
              languageButtonLabel={t.common.changeLanguage}
              disabled={isSubmitting}
              blurTarget={blurTargetRef}
            />
            <OnboardingProgressBar
              step="business-category"
              subProgress={1}
              label={progressLabel}
            />
          </View>
        </BlurTargetView>

        <FlatList
          key={`cols-${numColumns}`}
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          renderItem={renderCategoryItem}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={numColumns === 2 ? styles.columnWrap : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: horizontalPad },
          ]}
          ListHeaderComponent={listHeader}
          ListFooterComponent={listFooter}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{t.businessCategory.noMatches}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setQuery('')}
                style={styles.clearSearchBtn}
              >
                <Text style={styles.clearSearchText}>
                  {t.businessCategory.clearSearch}
                </Text>
              </Pressable>
            </View>
          }
        />

        <View
          style={[
            styles.ctaBar,
            {
              paddingHorizontal: horizontalPad,
              paddingBottom: Math.max(insets.bottom, Spacing.sm) + Spacing.xs,
            },
          ]}
        >
          <PremiumActionButton
            testID="category-continue-button"
            label={
              params.returnTo === 'review'
                ? t.common.saveChanges
                : t.common.continue
            }
            onPress={handleContinue}
            loading={isSubmitting}
          />
        </View>
      </View>

      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />

      {/* Secondary Categories Bottom Sheet */}
      <Modal
        transparent
        animationType="fade"
        visible={secondarySheetOpen}
        onRequestClose={() => setSecondarySheetOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSecondarySheetOpen(false)}
            accessibilityLabel={t.common.cancel}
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
              <Text style={styles.sheetTitle}>
                {t.businessCategory.secondarySheetTitle}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSecondarySheetOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.sheetList}>
                {BUSINESS_CATEGORIES.filter(
                  (m) => m.id !== categories.primaryCategory
                ).map((meta) => {
                  const isSelected = categories.secondaryCategories.includes(
                    meta.id
                  );
                  return (
                    <Pressable
                      key={meta.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                      onPress={() => handleToggleSecondary(meta.id)}
                      style={[
                        styles.sheetRow,
                        isSelected && styles.sheetRowSelected,
                      ]}
                    >
                      <View style={styles.sheetArt}>
                        {renderBusinessCategoryAsset(meta.id, 34)}
                      </View>
                      <Text
                        style={[
                          styles.sheetRowLabel,
                          isSelected && styles.sheetRowLabelSelected,
                        ]}
                      >
                        {t.businessCategory.items[meta.id]}
                      </Text>
                      <View
                        style={[
                          styles.sheetCheck,
                          isSelected && styles.sheetCheckSelected,
                        ]}
                      >
                        <AnimatedCheckmark
                          visible={isSelected}
                          size={12}
                          color={BrandPalette.white}
                          strokeWidth={2.6}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandPalette.white,
  },
  innerMax: {
    flex: 1,
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
  },
  headerWrap: {
    backgroundColor: BrandPalette.white,
  },
  headerBlock: {
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xs,
    gap: 10,
  },
  listContent: {
    paddingTop: 6,
    paddingBottom: 24,
  },
  listHeader: {
    gap: 14,
    marginBottom: 14,
  },
  titleBlock: {
    gap: 3,
  },
  heading: {
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#F6F9F7',
    borderWidth: 1.2,
    borderColor: 'rgba(20, 35, 30, 0.09)',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchBoxFocused: {
    backgroundColor: BrandPalette.white,
    borderColor: BrandPalette.emerald,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
    minHeight: 46,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  columnWrap: {
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  gridCellHalf: {
    flex: 1,
  },
  gridCellFull: {
    width: '100%',
    marginBottom: 12,
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 12,
  },
  emptyText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: BrandPalette.secondaryText,
  },
  clearSearchBtn: {
    minHeight: DimensionsToken.minTouchTarget,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: '#EDF6F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.emerald,
  },
  listFooter: {
    marginTop: 8,
    gap: 14,
  },
  secondarySection: {
    gap: 10,
  },
  addSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: DimensionsToken.minTouchTarget,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#EDF6F1',
  },
  addSecondaryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  secondaryChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F4F8F6',
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.25)',
  },
  secondaryChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  otherBlock: {
    gap: 6,
  },
  otherLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.primaryText,
  },
  otherInput: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.14)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 14,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.error,
  },
  ctaBar: {
    paddingTop: Spacing.sm,
    backgroundColor: BrandPalette.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(20, 35, 30, 0.08)',
  },
  pressedSoft: {
    opacity: 0.74,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 61, 46, 0.40)',
  },
  sheet: {
    maxHeight: '80%',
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
  sheetList: {
    gap: 8,
    paddingBottom: 12,
  },
  sheetRow: {
    minHeight: 54,
    borderRadius: 15,
    borderWidth: 1.2,
    borderColor: 'rgba(20, 35, 30, 0.10)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sheetRowSelected: {
    borderColor: BrandPalette.emerald,
    backgroundColor: '#F4FAF7',
  },
  sheetArt: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetRowLabel: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: BrandPalette.primaryText,
  },
  sheetRowLabelSelected: {
    fontFamily: FontFamily.semiBold,
    color: BrandPalette.emerald,
  },
  sheetCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCheckSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
});

import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  CircleAlert,
  CircleCheck,
  Flame,
  Info,
  MapPin,
  Package,
  Plus,
  Snowflake,
  Soup,
  Sparkles,
  Store,
  ThermometerSnowflake,
  Utensils,
  X,
} from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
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
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { FoodSelectionTile } from '@/components/onboarding/FoodSelectionTile';
import { OnboardingProgressBar } from '@/components/onboarding/OnboardingProgressBar';
import { AnimatedSegmentedControl } from '@/components/ui/AnimatedSegmentedControl';
import { renderBusinessCategoryAsset } from '@/constants/businessCategoryAssets';
import {
  DIETARY_CATEGORIES,
  FOOD_TYPES,
  NON_VEG_FOOD_TYPES,
} from '@/constants/foodOptions';
import {
  BrandPalette,
  Colors,
  DimensionsToken,
  FontFamily,
  RefinedTypography,
  Spacing,
} from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatMessage, SUPPORTED_LANGUAGES } from '@/i18n';
import type {
  DietaryCategory,
  FoodTypeId,
  PracticeQuestionKey,
} from '@/types/profile';
import {
  getAvailableFoodTypes,
  getRelevantPracticeQuestions,
  getSuggestedFoodTypes,
} from '@/utils/foodQuestions';
import { normalizeText, validateFoodDetails } from '@/utils/validation';

function getPracticeIcon(key: PracticeQuestionKey) {
  const color = BrandPalette.emerald;
  switch (key) {
    case 'preparesOnSite':
      return <Store size={17} color={color} strokeWidth={2.1} />;
    case 'storesPreparedFood':
      return <Package size={17} color={color} strokeWidth={2.1} />;
    case 'usesRefrigeration':
      return <ThermometerSnowflake size={17} color={color} strokeWidth={2.1} />;
    case 'usesFryingOil':
      return <Flame size={17} color={color} strokeWidth={2.1} />;
    case 'usesIce':
      return <Snowflake size={17} color={color} strokeWidth={2.1} />;
    case 'handlesRawMeat':
      return <Utensils size={17} color={color} strokeWidth={2.1} />;
    case 'preparesFreshChutneys':
      return <Soup size={17} color={color} strokeWidth={2.1} />;
  }
}

export default function FoodDetailsScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, language, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const reducedMotion = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [customInput, setCustomInput] = useState('');
  const [error, setError] = useState('');
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const submittingRef = useRef(false);

  const foodDetails = draft?.profile.foodDetails;
  const categories = draft?.profile.categories;

  useFocusEffect(
    useCallback(() => {
      setDraftStep('food-details');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [setDraftStep])
  );

  const suggested = useMemo(() => {
    if (!categories || !foodDetails) return [];
    return getSuggestedFoodTypes(
      categories.primaryCategory,
      categories.secondaryCategories,
      foodDetails.dietaryCategory
    );
  }, [categories, foodDetails]);

  const availableFoodTypes = useMemo(() => {
    if (!foodDetails) return FOOD_TYPES;
    return getAvailableFoodTypes(FOOD_TYPES, foodDetails.dietaryCategory);
  }, [foodDetails]);

  const remainingFoodTypes = useMemo(() => {
    const suggestedSet = new Set(suggested);
    return availableFoodTypes.filter((id) => !suggestedSet.has(id));
  }, [availableFoodTypes, suggested]);

  const relevantQuestions = useMemo(() => {
    if (!foodDetails || !categories) return [];
    return getRelevantPracticeQuestions({
      dietaryCategory: foodDetails.dietaryCategory,
      foodTypes: foodDetails.foodTypes,
      primaryCategory: categories.primaryCategory,
    });
  }, [categories, foodDetails]);

  const toggleFoodType = useCallback(
    (foodId: FoodTypeId) => {
      if (error) setError('');
      updateDraftProfile((prev) => {
        const exists = prev.foodDetails.foodTypes.includes(foodId);
        const next = exists
          ? prev.foodDetails.foodTypes.filter((f) => f !== foodId)
          : [...prev.foodDetails.foodTypes, foodId];
        return {
          ...prev,
          foodDetails: { ...prev.foodDetails, foodTypes: next },
        };
      }, 'food-details');
    },
    [error, updateDraftProfile]
  );

  if (!foodDetails || !categories) return null;

  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';
  const progressLabel = formatMessage(t.common.stepOf, { current: 4, total: 6 });

  const tileCols =
    width < 310 || fontScale > 1.4
      ? 1
      : width >= 360 && fontScale <= 1.15
        ? 3
        : 2;

  const totalSelectedCount =
    foodDetails.foodTypes.length + foodDetails.customFoodItems.length;

  const hasVegConflict =
    foodDetails.dietaryCategory === 'veg' &&
    foodDetails.foodTypes.some((f) => NON_VEG_FOOD_TYPES.includes(f));

  const selectDietary = (dietary: DietaryCategory) => {
    if (error) setError('');
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    // Preserve previously selected foods without silently deleting them
    updateDraftProfile(
      (prev) => ({
        ...prev,
        foodDetails: {
          ...prev.foodDetails,
          dietaryCategory: dietary,
        },
      }),
      'food-details'
    );
  };

  const addCustomFood = () => {
    const clean = normalizeText(customInput);
    if (!clean) return;
    if (error) setError('');
    updateDraftProfile((prev) => {
      if (prev.foodDetails.customFoodItems.includes(clean)) return prev;
      return {
        ...prev,
        foodDetails: {
          ...prev.foodDetails,
          customFoodItems: [...prev.foodDetails.customFoodItems, clean],
        },
      };
    }, 'food-details');
    setCustomInput('');
  };

  const removeCustomFood = (item: string) => {
    updateDraftProfile(
      (prev) => ({
        ...prev,
        foodDetails: {
          ...prev.foodDetails,
          customFoodItems: prev.foodDetails.customFoodItems.filter((x) => x !== item),
        },
      }),
      'food-details'
    );
  };

  const setPractice = (key: PracticeQuestionKey, value: boolean) => {
    if (error) setError('');
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    updateDraftProfile(
      (prev) => ({
        ...prev,
        foodDetails: {
          ...prev.foodDetails,
          practices: { ...prev.foodDetails.practices, [key]: value },
        },
      }),
      'food-details'
    );
  };

  const handleContinue = async () => {
    if (submittingRef.current || isCompleted) return;
    Keyboard.dismiss();

    const validationErrors = validateFoodDetails(foodDetails, categories);
    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.dietaryCategory) {
        setError(t.foodDetails.errors.dietaryCategory);
      } else if (validationErrors.foodTypes) {
        setError(t.foodDetails.errors.foodTypes);
      } else if (validationErrors.practices) {
        setError(t.foodDetails.errors.practices);
      }
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError('');
    try {
      setIsCompleted(true);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      if (!reducedMotion) {
        await new Promise((resolve) => setTimeout(resolve, 260));
      }
      if (params.returnTo === 'review') {
        router.replace('/(onboarding)/profile-review');
      } else {
        router.push('/(onboarding)/business-address');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const renderTileGrid = (items: FoodTypeId[]) => {
    const rows: FoodTypeId[][] = [];
    for (let i = 0; i < items.length; i += tileCols) {
      rows.push(items.slice(i, i + tileCols));
    }
    return (
      <View style={styles.tileGrid}>
        {rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.tileRow}>
            {row.map((id) => (
              <FoodSelectionTile
                key={id}
                foodId={id}
                label={t.foodDetails.foodTypes[id]}
                selected={foodDetails.foodTypes.includes(id)}
                onPress={toggleFoodType}
              />
            ))}
            {row.length < tileCols
              ? Array.from({ length: tileCols - row.length }).map((_, padIdx) => (
                  <View key={`pad-${padIdx}`} style={styles.tileSpacer} />
                ))
              : null}
          </View>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing.sm },
          ]}
        >
          <View style={styles.innerMax}>
            {/* Top Navigation + Progress */}
            <BlurTargetView ref={blurTargetRef} style={styles.headerWrap}>
              <View style={[styles.headerBlock, { paddingHorizontal: horizontalPad }]}>
                <AuthTopBar
                  onBack={() => router.back()}
                  backLabel={t.common.back}
                  languageLabel={currentLangLabel}
                  onPressLanguage={() => setLangModalVisible(true)}
                  languageButtonLabel={t.common.changeLanguage}
                  disabled={isSubmitting || isCompleted}
                  blurTarget={blurTargetRef}
                />
                <OnboardingProgressBar
                  step="food-details"
                  subProgress={1}
                  label={progressLabel}
                />

                {/* Contextual Header with Selected Category Mini Artwork */}
                <View style={styles.titleRow}>
                  {categories.primaryCategory ? (
                    <View style={styles.contextArt}>
                      {renderBusinessCategoryAsset(categories.primaryCategory, 46)}
                    </View>
                  ) : null}
                  <View style={styles.titleCol}>
                    <Text
                      accessibilityRole="header"
                      style={[
                        RefinedTypography.mainHeading,
                        styles.heading,
                        fontScale > 1.2 && { fontSize: 22, lineHeight: 30 },
                      ]}
                    >
                      {t.foodDetails.heading}
                    </Text>
                    <Text style={styles.supportingText}>
                      {t.foodDetails.supportingText}
                    </Text>
                  </View>
                </View>
              </View>
            </BlurTargetView>

            {/* Main Frosted Glass Panel */}
            <View style={[styles.panelOuter, { paddingHorizontal: horizontalPad }]}>
              <GlassPanel
                blurTarget={blurTargetRef}
                blurIntensity={34}
                borderRadius={26}
                padding={width < 340 ? 14 : 18}
                shadowStrength="medium"
              >
                <View style={styles.sectionsStack}>
                  {/* 1. Dietary Preference */}
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionTitle}>
                      {t.foodDetails.dietaryLabel}
                    </Text>
                    <AnimatedSegmentedControl
                      options={DIETARY_CATEGORIES.map((d) => ({
                        value: d,
                        label: t.foodDetails.dietaryShort[d],
                      }))}
                      value={foodDetails.dietaryCategory}
                      onChange={selectDietary}
                      accessibilityLabel={t.foodDetails.dietaryLabel}
                    />

                    {hasVegConflict ? (
                      <View style={styles.warningRow}>
                        <Info size={15} color={Colors.warningText} strokeWidth={2.1} />
                        <Text style={styles.warningText}>
                          {t.foodDetails.vegConflictWarning}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* 2. Food & Ingredient Categories */}
                  <View style={styles.sectionBlock}>
                    <View style={styles.countHeader}>
                      <Text style={styles.sectionTitle}>
                        {t.foodDetails.foodTypesLabel}
                      </Text>
                      {totalSelectedCount > 0 ? (
                        <Text style={styles.countText}>
                          {formatMessage(t.foodDetails.selectedCount, {
                            count: totalSelectedCount,
                          })}
                        </Text>
                      ) : null}
                    </View>

                    {suggested.length > 0 ? (
                      <View style={styles.subGroup}>
                        <View style={styles.suggestedHeader}>
                          <Sparkles
                            size={15}
                            color={BrandPalette.emerald}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.suggestedTitle}>
                            {t.foodDetails.suggestedLabel}
                          </Text>
                        </View>
                        {renderTileGrid(suggested)}
                      </View>
                    ) : null}

                    {remainingFoodTypes.length > 0 ? (
                      <View style={styles.subGroup}>
                        {suggested.length > 0 ? (
                          <Text style={styles.subGroupTitle}>
                            {t.foodDetails.allFoodTypesLabel}
                          </Text>
                        ) : null}
                        {renderTileGrid(remainingFoodTypes)}
                      </View>
                    ) : null}

                    {/* Custom Food Item Input */}
                    <View style={styles.customRow}>
                      <TextInput
                        testID="custom-food-input"
                        accessibilityLabel={t.foodDetails.customFoodLabel}
                        value={customInput}
                        placeholder={t.foodDetails.customFoodPlaceholder}
                        placeholderTextColor="#8B9B95"
                        maxLength={50}
                        onChangeText={setCustomInput}
                        onSubmitEditing={addCustomFood}
                        returnKeyType="done"
                        style={styles.customInput}
                      />
                      <Pressable
                        testID="add-custom-food-btn"
                        accessibilityRole="button"
                        accessibilityLabel={t.common.add}
                        onPress={addCustomFood}
                        style={({ pressed }) => [
                          styles.addCustomBtn,
                          pressed && styles.pressedSoft,
                        ]}
                      >
                        <Plus size={18} color={BrandPalette.white} strokeWidth={2.4} />
                      </Pressable>
                    </View>

                    {foodDetails.customFoodItems.length > 0 ? (
                      <View style={styles.customChipsWrap}>
                        {foodDetails.customFoodItems.map((item) => (
                          <Pressable
                            key={item}
                            accessibilityRole="button"
                            accessibilityLabel={`${item}, remove`}
                            onPress={() => removeCustomFood(item)}
                            style={styles.customChip}
                          >
                            <Text style={styles.customChipText}>{item}</Text>
                            <X
                              size={13}
                              color={BrandPalette.emerald}
                              strokeWidth={2.4}
                            />
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>

                  {/* 3. Relevant Preparation Practices */}
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionTitle}>
                      {t.foodDetails.practicesLabel}
                    </Text>
                    <View style={styles.practicesList}>
                      {relevantQuestions.map((key, idx) => {
                        const ans = foodDetails.practices[key];
                        const val = ans === true ? 'yes' : ans === false ? 'no' : '';
                        return (
                          <View
                            key={key}
                            style={[
                              styles.practiceRow,
                              idx > 0 && styles.practiceDivider,
                            ]}
                          >
                            <View style={styles.practiceHeader}>
                              {getPracticeIcon(key)}
                              <Text style={styles.practiceQuestion}>
                                {t.foodDetails.practices[key]}
                              </Text>
                            </View>
                            <AnimatedSegmentedControl<'yes' | 'no'>
                              options={[
                                { value: 'yes', label: t.common.yes },
                                { value: 'no', label: t.common.no },
                              ]}
                              value={val}
                              onChange={(choice) => setPractice(key, choice === 'yes')}
                              accessibilityLabel={t.foodDetails.practices[key]}
                            />
                          </View>
                        );
                      })}
                    </View>
                  </View>
                </View>

                {error ? (
                  <View style={styles.errorRow} accessibilityRole="alert">
                    <CircleAlert size={16} color={Colors.error} strokeWidth={2.2} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                {isCompleted ? (
                  <View style={styles.completionRow}>
                    <CircleCheck
                      size={16}
                      color={BrandPalette.emerald}
                      strokeWidth={2.3}
                    />
                    <MapPin size={15} color={BrandPalette.emerald} strokeWidth={2.2} />
                    <Text style={styles.completionText}>
                      {t.businessAddress.title}
                    </Text>
                  </View>
                ) : null}
              </GlassPanel>
            </View>

            {/* Primary Action */}
            <View style={[styles.ctaWrap, { paddingHorizontal: horizontalPad }]}>
              <PremiumActionButton
                testID="food-continue-button"
                label={
                  params.returnTo === 'review'
                    ? t.common.saveChanges
                    : t.common.continue
                }
                onPress={handleContinue}
                loading={isSubmitting}
                disabled={isCompleted}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandPalette.white,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  headerWrap: {
    backgroundColor: BrandPalette.white,
  },
  headerBlock: {
    paddingTop: Spacing.xs,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  contextArt: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#F4F8F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 2,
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
  panelOuter: {
    width: '100%',
    marginTop: Spacing.xs,
  },
  sectionsStack: {
    gap: 20,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
  },
  warningText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.warningText,
    includeFontPadding: false,
  },
  countHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  countText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  subGroup: {
    gap: 8,
  },
  suggestedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  suggestedTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  subGroupTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  tileGrid: {
    gap: 8,
  },
  tileRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tileSpacer: {
    flex: 1,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  customInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.4,
    borderColor: 'rgba(20, 35, 30, 0.14)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 14,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: BrandPalette.primaryText,
  },
  addCustomBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    backgroundColor: BrandPalette.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  customChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: '#EDF6F1',
  },
  customChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: BrandPalette.emerald,
  },
  practicesList: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 12,
  },
  practiceRow: {
    paddingVertical: 12,
    gap: 10,
  },
  practiceDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(20, 35, 30, 0.10)',
  },
  practiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  practiceQuestion: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.error,
  },
  completionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#EDF6F1',
  },
  completionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: BrandPalette.emerald,
  },
  ctaWrap: {
    paddingTop: Spacing.lg,
    width: '100%',
  },
  pressedSoft: {
    opacity: 0.76,
  },
});

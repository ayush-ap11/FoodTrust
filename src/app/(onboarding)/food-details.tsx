import { router, useFocusEffect } from 'expo-router';
import { Plus, Sparkles, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { GlassCard } from '@/components/ui/GlassCard';
import { MultiSelectChip } from '@/components/ui/MultiSelectChip';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Choices } from '@/features/foodtrustUI/ui';
import { DIETARY_CATEGORIES, FOOD_TYPES, NON_VEG_FOOD_TYPES } from '@/constants/foodOptions';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type { DietaryCategory, FoodTypeId, PracticeQuestionKey } from '@/types/profile';
import {
  getAvailableFoodTypes,
  getRelevantPracticeQuestions,
  getSuggestedFoodTypes,
} from '@/utils/foodQuestions';
import { normalizeText, validateFoodDetails } from '@/utils/validation';

export default function FoodDetailsScreen() {
  const { t, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const [customInput, setCustomInput] = useState('');
  const [submitted, setSubmitted] = useState(false);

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

  const relevantQuestions = useMemo(() => {
    if (!foodDetails || !categories) return [];
    return getRelevantPracticeQuestions({
      dietaryCategory: foodDetails.dietaryCategory,
      foodTypes: foodDetails.foodTypes,
      primaryCategory: categories.primaryCategory,
    });
  }, [categories, foodDetails]);

  if (!foodDetails || !categories) return null;

  const errors = submitted ? validateFoodDetails(foodDetails, categories) : {};

  function selectDietary(dietary: DietaryCategory) {
    updateDraftProfile((prev) => {
      const nextFoods =
        dietary === 'veg'
          ? prev.foodDetails.foodTypes.filter((f) => !NON_VEG_FOOD_TYPES.includes(f))
          : prev.foodDetails.foodTypes;
      return {
        ...prev,
        foodDetails: {
          ...prev.foodDetails,
          dietaryCategory: dietary,
          foodTypes: nextFoods,
        },
      };
    }, 'food-details');
  }

  function toggleFoodType(foodId: FoodTypeId) {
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
  }

  function addCustomFood() {
    const clean = normalizeText(customInput);
    if (!clean) return;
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
  }

  function removeCustomFood(item: string) {
    updateDraftProfile((prev) => ({
      ...prev,
      foodDetails: {
        ...prev.foodDetails,
        customFoodItems: prev.foodDetails.customFoodItems.filter((x) => x !== item),
      },
    }), 'food-details');
  }

  function setPractice(key: PracticeQuestionKey, value: boolean) {
    updateDraftProfile((prev) => ({
      ...prev,
      foodDetails: {
        ...prev.foodDetails,
        practices: { ...prev.foodDetails.practices, [key]: value },
      },
    }), 'food-details');
  }

  function handleContinue() {
    Keyboard.dismiss();
    setSubmitted(true);
    if (!foodDetails || !categories) return;
    const validationErrors = validateFoodDetails(foodDetails, categories);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    router.push('/(onboarding)/business-address');
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.foodDetails.title}
          subtitle={t.foodDetails.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
          step={{
            current: 4,
            total: 6,
            label: formatMessage(t.common.stepOf, { current: 4, total: 6 }),
          }}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.common.back,
            onPress: () => router.back(),
          }}
          primaryAction={{
            label: t.common.continue,
            onPress: handleContinue,
          }}
        />
      }
    >
      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.foodDetails.dietaryLabel} *
        </AppText>
        <Choices
          label={t.foodDetails.dietaryLabel}
          list={DIETARY_CATEGORIES.map((opt) => t.foodDetails.dietaryOptions[opt])}
          selected={DIETARY_CATEGORIES.indexOf(foodDetails.dietaryCategory as DietaryCategory)}
          onSelect={(idx) => {
            const picked = DIETARY_CATEGORIES[idx];
            if (picked) selectDietary(picked);
          }}
        />
        {errors.dietaryCategory ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {t.foodDetails.errors.dietaryCategory}
          </AppText>
        ) : null}
      </View>

      {suggested.length > 0 ? (
        <GlassCard variant="mint" style={styles.suggestedCard}>
          <View style={styles.suggestedHeader}>
            <Sparkles size={16} color={Colors.forestGreen} strokeWidth={2} />
            <AppText variant="label" color={Colors.forestGreen}>
              {t.foodDetails.suggestedLabel}
            </AppText>
          </View>
          <View style={styles.chipWrap}>
            {suggested.map((foodId) => (
              <MultiSelectChip
                key={foodId}
                label={t.foodDetails.foodTypes[foodId]}
                selected={foodDetails.foodTypes.includes(foodId)}
                highlighted
                onPress={() => toggleFoodType(foodId)}
              />
            ))}
          </View>
        </GlassCard>
      ) : null}

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.foodDetails.foodTypesLabel} *
        </AppText>
        <View style={styles.chipWrap}>
          {availableFoodTypes.map((foodId) => (
            <MultiSelectChip
              key={foodId}
              label={t.foodDetails.foodTypes[foodId]}
              selected={foodDetails.foodTypes.includes(foodId)}
              highlighted={suggested.includes(foodId)}
              onPress={() => toggleFoodType(foodId)}
            />
          ))}
        </View>
        {errors.foodTypes ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {t.foodDetails.errors.foodTypes}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <View style={styles.customRow}>
          <View style={styles.customInputWrap}>
            <AppInput
              label={t.foodDetails.customFoodLabel}
              placeholder={t.foodDetails.customFoodPlaceholder}
              optionalLabel={t.common.optional}
              value={customInput}
              maxLength={40}
              onChangeText={setCustomInput}
              onSubmitEditing={addCustomFood}
            />
          </View>
          <View style={styles.addBtnWrap}>
            <AppButton
              label={t.common.add}
              variant="secondary"
              leftIcon={<Plus size={16} color={Colors.forestGreen} strokeWidth={2.2} />}
              disabled={normalizeText(customInput).length === 0}
              onPress={addCustomFood}
            />
          </View>
        </View>

        {foodDetails.customFoodItems.length > 0 ? (
          <View style={styles.chipWrap}>
            {foodDetails.customFoodItems.map((item) => (
              <Pressable
                key={item}
                onPress={() => removeCustomFood(item)}
                style={styles.customTag}
              >
                <AppText variant="label" color={Colors.deepGreen}>
                  {item}
                </AppText>
                <X size={14} color={Colors.forestGreen} strokeWidth={2.2} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.foodDetails.practicesLabel} *
        </AppText>
        {errors.practices ? (
          <ErrorMessage message={t.foodDetails.errors.practices} />
        ) : null}
        <View style={styles.practiceGroup}>
          {relevantQuestions.map((qKey, index) => {
            const answer = foodDetails.practices[qKey];
            return (
              <View
                key={qKey}
                style={[styles.practiceRow, index > 0 && styles.practiceRowBorder]}
              >
                <AppText
                  variant="body"
                  color={Colors.textPrimary}
                  style={styles.practiceQuestion}
                >
                  {t.foodDetails.practices[qKey]}
                </AppText>
                <View style={styles.binaryToggleGroup}>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: answer === true }}
                    onPress={() => setPractice(qKey, true)}
                    style={[
                      styles.binaryPill,
                      answer === true && styles.binaryPillSelected,
                    ]}
                  >
                    <AppText
                      variant="caption"
                      color={answer === true ? Colors.white : Colors.textPrimary}
                    >
                      {t.common.yes}
                    </AppText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: answer === false }}
                    onPress={() => setPractice(qKey, false)}
                    style={[
                      styles.binaryPill,
                      answer === false && styles.binaryPillSelected,
                    ]}
                  >
                    <AppText
                      variant="caption"
                      color={answer === false ? Colors.white : Colors.textPrimary}
                    >
                      {t.common.no}
                    </AppText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.xs + 2,
  },
  listGap: {
    gap: Spacing.xs,
  },
  suggestedCard: {
    gap: Spacing.sm,
  },
  suggestedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  customInputWrap: {
    flex: 1,
  },
  addBtnWrap: {
    paddingBottom: 2,
  },
  customTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.softMint,
    borderWidth: 1,
    borderColor: Colors.mintAccent,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  practiceGroup: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  practiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    minHeight: 56,
  },
  practiceRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  practiceQuestion: {
    flex: 1,
  },
  binaryToggleGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  binaryPill: {
    minWidth: 50,
    minHeight: 36,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  binaryPillSelected: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
});

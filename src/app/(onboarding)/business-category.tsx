import { router, useFocusEffect } from 'expo-router';
import { Search } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { CategoryIllustration } from '@/components/illustrations/CategoryIllustration';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { CategoryCard } from '@/components/ui/CategoryCard';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { MultiSelectChip } from '@/components/ui/MultiSelectChip';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { BUSINESS_CATEGORIES, type BusinessCategoryMeta } from '@/constants/categories';
import { Colors, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type { BusinessCategoryId } from '@/types/profile';
import { validateBusinessCategories } from '@/utils/validation';

export default function BusinessCategoryScreen() {
  const { t, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState(false);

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BUSINESS_CATEGORIES;
    return BUSINESS_CATEGORIES.filter((meta) =>
      t.businessCategory.items[meta.id].toLowerCase().includes(q)
    );
  }, [query, t.businessCategory.items]);

  if (!categories) return null;

  const errors = submitted ? validateBusinessCategories(categories) : {};
  const hasOther =
    categories.primaryCategory === 'other' ||
    categories.secondaryCategories.includes('other');

  function handlePrimarySelect(id: BusinessCategoryId) {
    updateDraftProfile((prev) => {
      const nextSecondary = prev.categories.secondaryCategories.filter((c) => c !== id);
      return {
        ...prev,
        categories: {
          ...prev.categories,
          primaryCategory: id,
          secondaryCategories: nextSecondary,
        },
      };
    }, 'business-category');
  }

  function handleToggleSecondary(id: BusinessCategoryId) {
    if (categories?.primaryCategory === id) return;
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
  }

  function handleContinue() {
    Keyboard.dismiss();
    setSubmitted(true);
    if (!categories) return;
    const validationErrors = validateBusinessCategories(categories);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    router.push('/(onboarding)/food-details');
  }

  const rows: BusinessCategoryMeta[][] = [];
  for (let i = 0; i < filtered.length; i += 2) {
    rows.push(filtered.slice(i, i + 2));
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.businessCategory.title}
          subtitle={t.businessCategory.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
          step={{
            current: 3,
            total: 6,
            label: formatMessage(t.common.stepOf, { current: 3, total: 6 }),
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
      <AppInput
        placeholder={t.businessCategory.searchPlaceholder}
        value={query}
        onChangeText={setQuery}
        leftAdornment={<Search size={18} color={Colors.textSecondary} strokeWidth={2} />}
      />

      {errors.primaryCategory ? (
        <ErrorMessage message={t.businessCategory.errors.primaryCategory} />
      ) : null}

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessCategory.primaryLabel} *
        </AppText>
        <View style={styles.grid}>
          {rows.map((pair, rowIdx) => (
            <View key={rowIdx} style={styles.gridRow}>
              {pair.map((meta) => {
                const isPrimary = categories.primaryCategory === meta.id;
                const isSecondary = categories.secondaryCategories.includes(meta.id);
                const role = isPrimary ? 'primary' : isSecondary ? 'secondary' : null;
                return (
                  <CategoryCard
                    key={meta.id}
                    label={t.businessCategory.items[meta.id]}
                    icon={<CategoryIllustration categoryId={meta.id} selected={isPrimary} />}
                    selectedRole={role}
                    badgeText={
                      role === 'primary'
                        ? t.businessCategory.primaryBadge
                        : role === 'secondary'
                        ? t.businessCategory.secondaryBadge
                        : undefined
                    }
                    onPress={() => handlePrimarySelect(meta.id)}
                  />
                );
              })}
              {pair.length === 1 ? <View style={styles.spacer} /> : null}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessCategory.secondaryLabel}
        </AppText>
        <View style={styles.chipWrap}>
          {BUSINESS_CATEGORIES.filter((m) => m.id !== categories.primaryCategory).map((meta) => (
            <MultiSelectChip
              key={meta.id}
              label={t.businessCategory.items[meta.id]}
              selected={categories.secondaryCategories.includes(meta.id)}
              onPress={() => handleToggleSecondary(meta.id)}
            />
          ))}
        </View>
      </View>

      {hasOther ? (
        <AppInput
          label={t.businessCategory.otherLabel}
          placeholder={t.businessCategory.otherPlaceholder}
          required
          value={categories.otherCategoryDescription}
          maxLength={80}
          onChangeText={(text) =>
            updateDraftProfile((prev) => ({
              ...prev,
              categories: { ...prev.categories, otherCategoryDescription: text },
            }), 'business-category')
          }
          error={
            errors.otherDescription ? t.businessCategory.errors.otherDescription : null
          }
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.xs + 2,
  },
  grid: {
    gap: Spacing.sm,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  spacer: {
    flex: 1,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
});

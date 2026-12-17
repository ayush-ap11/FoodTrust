import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  CircleAlert,
  Clock,
  MapPin,
  Store,
  UserRound,
  Utensils,
} from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { ProfileCompletionIllustration } from '@/components/illustrations/ProfileCompletionIllustration';
import {
  AnimatedCheckmark,
  AnimatedEntrance,
} from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { OnboardingProgressBar } from '@/components/onboarding/OnboardingProgressBar';
import { ProfileReviewSection } from '@/components/onboarding/ProfileReviewSection';
import { renderBusinessCategoryAsset } from '@/constants/businessCategoryAssets';
import { renderFoodCategoryAsset } from '@/constants/foodCategoryAssets';
import { DAYS_OF_WEEK } from '@/constants/foodOptions';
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
import type { OnboardingStepKey } from '@/types/profile';
import { formatBusinessAddress } from '@/utils/addressHelpers';
import { getRelevantPracticeQuestions } from '@/utils/foodQuestions';
import {
  formatScheduleSummary,
  formatTime12Hour,
  isOvernightPair,
} from '@/utils/timeFormat';
import {
  validateBusinessAddress,
  validateBusinessCategories,
  validateBusinessProfile,
  validateFoodDetails,
  validateOwnerProfile,
} from '@/utils/validation';

type SectionKey = 'owner' | 'business' | 'hours' | 'categories' | 'address';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function ProfileReviewScreen() {
  const {
    t,
    language,
    draft,
    isEditMode,
    isSaving,
    setDraftStep,
    setOwnerSubview,
    setBusinessSubview,
    setAccuracyConfirmed,
    submitProfile,
  } = useFoodTrust();

  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [expanded, setExpanded] = useState<Record<SectionKey, boolean>>({
    owner: false,
    business: false,
    hours: false,
    categories: false,
    address: false,
  });
  const [showAllFoods, setShowAllFoods] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [isProfileCompleted, setIsProfileCompleted] = useState(false);
  const [wasEditOnSubmit, setWasEditOnSubmit] = useState(false);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const submittingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setDraftStep('profile-review');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (isProfileCompleted) return true;
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [isProfileCompleted, setDraftStep])
  );

  if (!draft && !isProfileCompleted) return null;

  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';
  const progressLabel = formatMessage(t.common.stepOf, { current: 6, total: 6 });

  if (isProfileCompleted) {
    const firstName =
      draft?.profile.owner.fullName.trim().split(/\s+/)[0] ?? '';
    const completionTitle =
      firstName && firstName.length <= 24
        ? formatMessage(t.profileReview.completionTitle, { name: firstName })
        : t.profileReview.completionTitleFallback;

    const handleNextDestination = () => {
      if (wasEditOnSubmit) {
        router.replace('/(main)/profile');
      } else {
        router.replace('/(registration)/registration-status');
      }
    };

    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar style="dark" />
        <View style={[styles.completionContainer, { paddingHorizontal: horizontalPad }]}>
          <View style={styles.completionCenter}>
            <AnimatedEntrance delay={40} offsetY={12} style={styles.completionEntrance}>
              <ProfileCompletionIllustration size={160} />
              <Text style={styles.completionTitle}>{completionTitle}</Text>
              <Text style={styles.completionSubtitle}>
                {t.profileReview.completionSubtitle}
              </Text>
            </AnimatedEntrance>
          </View>

          <View style={styles.completionBtnWrap}>
            <PremiumActionButton
              testID="completion-next-button"
              label={
                wasEditOnSubmit
                  ? t.common.saveChanges
                  : t.profileReview.continueToDocsCta
              }
              onPress={handleNextDestination}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!draft) return null;

  const { profile } = draft;
  const { owner, business, categories, foodDetails, address } = profile;

  const ownerErrors = validateOwnerProfile(owner);
  const businessErrors = validateBusinessProfile(business);
  const categoryErrors = validateBusinessCategories(categories);
  const foodErrors = validateFoodDetails(foodDetails, categories);
  const addressErrors = validateBusinessAddress(address);

  const hasOwnerErr = Object.keys(ownerErrors).length > 0;
  const hasBusinessErr =
    Boolean(businessErrors.businessName) ||
    Boolean(businessErrors.establishmentYear) ||
    Boolean(businessErrors.establishmentType) ||
    Boolean(businessErrors.foodHandlers) ||
    Boolean(businessErrors.dailyCustomers) ||
    Boolean(businessErrors.prepLocation) ||
    Boolean(businessErrors.serviceTypes);
  const hasHoursErr =
    Boolean(businessErrors.workingDays) || Boolean(businessErrors.operatingHours);
  const hasCatFoodErr =
    Object.keys(categoryErrors).length > 0 || Object.keys(foodErrors).length > 0;
  const hasAddressErr = Object.keys(addressErrors).length > 0;

  const toggleSection = (key: SectionKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const navigateToEdit = (
    step: OnboardingStepKey,
    subview?: 'contact' | 'work' | 'details' | 'schedule'
  ) => {
    if (step === 'owner-profile' && (subview === 'contact' || subview === 'work')) {
      setOwnerSubview(subview);
    }
    if (step === 'business-profile' && (subview === 'details' || subview === 'schedule')) {
      setBusinessSubview(subview);
    }
    router.push({
      pathname: `/(onboarding)/${step}`,
      params: { returnTo: 'review' },
    });
  };

  const handleComplete = async () => {
    if (isSaving || submittingRef.current) return;

    if (hasOwnerErr || hasBusinessErr || hasHoursErr || hasCatFoodErr || hasAddressErr) {
      setError(t.profileReview.missingSectionHint);
      return;
    }

    if (!draft.accuracyConfirmed) {
      setError(t.profileReview.confirmAccuracyError);
      return;
    }

    submittingRef.current = true;
    setError(null);
    const editSnapshot = isEditMode;
    try {
      await submitProfile();
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setWasEditOnSubmit(editSnapshot);
      setIsProfileCompleted(true);
    } catch {
      setError(t.profileReview.saveError);
    } finally {
      submittingRef.current = false;
    }
  };

  const scheduleSummary = formatScheduleSummary({
    workingDays: business.workingDays,
    hours: business.operatingHours,
    dayLabels: t.businessProfile.days,
    allDaysLabel: t.businessProfile.workingDaysPresets.all_days,
    monFriLabel: t.businessProfile.workingDaysPresets.mon_fri,
    monSatLabel: t.businessProfile.workingDaysPresets.mon_sat,
    open24Label: t.businessProfile.open24HoursLabel,
    byDayLabel: t.businessProfile.differentByDaySummary,
    nextDayLabel: t.businessProfile.nextDaySuffix,
    noDaysLabel: t.businessProfile.errors.workingDays,
  });

  const formattedAddress = formatBusinessAddress(address);
  const relevantPractices = getRelevantPracticeQuestions({
    dietaryCategory: foodDetails.dietaryCategory,
    foodTypes: foodDetails.foodTypes,
    primaryCategory: categories.primaryCategory,
  });

  const visibleFoods = showAllFoods
    ? foodDetails.foodTypes
    : foodDetails.foodTypes.slice(0, 6);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.flex}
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
                disabled={isSaving}
                blurTarget={blurTargetRef}
              />
              <OnboardingProgressBar
                step="profile-review"
                subProgress={1}
                label={progressLabel}
              />

              <View style={styles.titleBlock}>
                <Text
                  accessibilityRole="header"
                  style={[
                    RefinedTypography.mainHeading,
                    styles.heading,
                    fontScale > 1.2 && { fontSize: 22, lineHeight: 30 },
                  ]}
                >
                  {t.profileReview.heading}
                </Text>
                <Text style={styles.supportingText}>
                  {t.profileReview.supportingText}
                </Text>
              </View>
            </View>
          </BlurTargetView>

          <View style={[styles.contentStack, { paddingHorizontal: horizontalPad }]}>
            {/* Business Identity Header Card (White Glassmorphism) */}
            <GlassPanel
              blurTarget={blurTargetRef}
              blurIntensity={32}
              borderRadius={24}
              padding={16}
              shadowStrength="soft"
            >
              <View style={styles.identityRow}>
                <View style={styles.identityArt}>
                  {renderBusinessCategoryAsset(
                    categories.primaryCategory || 'other',
                    58
                  )}
                </View>
                <View style={styles.identityInfo}>
                  <Text style={styles.identityName}>
                    {business.businessName || t.profileReview.labels.notProvided}
                  </Text>
                  <Text style={styles.identityCategory}>
                    {categories.primaryCategory
                      ? t.businessCategory.items[categories.primaryCategory]
                      : t.profileReview.labels.notProvided}
                  </Text>
                  {address.cityOrVillage || address.stateOrUt ? (
                    <Text style={styles.identityLocation}>
                      {[address.cityOrVillage, address.stateOrUt]
                        .filter(Boolean)
                        .join(', ')}
                    </Text>
                  ) : null}
                </View>
              </View>
            </GlassPanel>

            {/* Grouped Expandable Review Sections */}
            <GlassPanel
              blurTarget={blurTargetRef}
              blurIntensity={34}
              borderRadius={26}
              padding={16}
              shadowStrength="medium"
            >
              {/* 1. Owner Information */}
              <ProfileReviewSection
                icon={
                  <UserRound
                    size={17}
                    color={hasOwnerErr ? Colors.error : BrandPalette.emerald}
                    strokeWidth={2.1}
                  />
                }
                title={t.profileReview.sections.owner}
                summary={`${owner.fullName || '—'} · ${
                  owner.role ? t.ownerProfile.roles[owner.role] : '—'
                }`}
                expanded={expanded.owner}
                onToggle={() => toggleSection('owner')}
                onEdit={() => navigateToEdit('owner-profile', 'contact')}
                editLabel={t.common.edit}
                hasError={hasOwnerErr}
                fixLabel={t.profileReview.fixAction}
              >
                <DetailRow
                  label={t.profileReview.labels.fullName}
                  value={owner.fullName || t.profileReview.labels.notProvided}
                />
                <DetailRow
                  label={t.profileReview.labels.mobile}
                  value={owner.mobileNumber ? `+91 ${owner.mobileNumber}` : '—'}
                />
                {owner.email.trim() ? (
                  <DetailRow
                    label={t.profileReview.labels.email}
                    value={owner.email}
                  />
                ) : null}
                <DetailRow
                  label={t.profileReview.labels.role}
                  value={
                    owner.role
                      ? t.ownerProfile.roles[owner.role]
                      : t.profileReview.labels.notProvided
                  }
                />
                <DetailRow
                  label={t.profileReview.labels.experience}
                  value={
                    owner.experience
                      ? t.ownerProfile.experience[owner.experience]
                      : t.profileReview.labels.notProvided
                  }
                />
                <DetailRow
                  label={t.profileReview.labels.training}
                  value={
                    owner.foodSafetyTraining
                      ? t.common[owner.foodSafetyTraining]
                      : t.profileReview.labels.notProvided
                  }
                />
                <DetailRow
                  label={t.profileReview.labels.fostac}
                  value={
                    owner.fostacCertified
                      ? t.common[owner.fostacCertified]
                      : t.profileReview.labels.notProvided
                  }
                />
              </ProfileReviewSection>

              <View style={styles.divider} />

              {/* 2. Business Details */}
              <ProfileReviewSection
                icon={
                  <Store
                    size={17}
                    color={hasBusinessErr ? Colors.error : BrandPalette.emerald}
                    strokeWidth={2.1}
                  />
                }
                title={t.profileReview.sections.business}
                summary={`${
                  business.establishmentType
                    ? t.businessProfile.establishmentTypes[business.establishmentType]
                    : '—'
                } · ${business.foodHandlersCount || '0'} ${t.profileReview.labels.handlers.toLowerCase()}`}
                expanded={expanded.business}
                onToggle={() => toggleSection('business')}
                onEdit={() => navigateToEdit('business-profile', 'details')}
                editLabel={t.common.edit}
                hasError={hasBusinessErr}
                fixLabel={t.profileReview.fixAction}
              >
                <DetailRow
                  label={t.profileReview.labels.businessName}
                  value={business.businessName || '—'}
                />
                <DetailRow
                  label={t.profileReview.labels.estType}
                  value={
                    business.establishmentType
                      ? t.businessProfile.establishmentTypes[business.establishmentType]
                      : '—'
                  }
                />
                <DetailRow
                  label={t.profileReview.labels.year}
                  value={business.establishmentYear || '—'}
                />
                <DetailRow
                  label={t.profileReview.labels.handlers}
                  value={business.foodHandlersCount || '0'}
                />
                <DetailRow
                  label={t.profileReview.labels.customers}
                  value={business.avgDailyCustomers || '0'}
                />
                <DetailRow
                  label={t.profileReview.labels.prepLocation}
                  value={
                    business.prepLocation
                      ? t.businessProfile.prepLocations[business.prepLocation]
                      : '—'
                  }
                />
                {business.serviceTypes.length > 0 ? (
                  <View style={styles.chipsRow}>
                    {business.serviceTypes.map((s) => (
                      <View key={s} style={styles.miniChip}>
                        <Text style={styles.miniChipText}>
                          {t.businessProfile.serviceTypes[s]}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </ProfileReviewSection>

              <View style={styles.divider} />

              {/* 3. Working Hours */}
              <ProfileReviewSection
                icon={
                  <Clock
                    size={17}
                    color={hasHoursErr ? Colors.error : BrandPalette.emerald}
                    strokeWidth={2.1}
                  />
                }
                title={t.profileReview.sections.operating}
                summary={scheduleSummary}
                expanded={expanded.hours}
                onToggle={() => toggleSection('hours')}
                onEdit={() => navigateToEdit('business-profile', 'schedule')}
                editLabel={t.common.edit}
                hasError={hasHoursErr}
                fixLabel={t.profileReview.fixAction}
              >
                {business.operatingHours.scheduleMode === 'different_by_day' ? (
                  DAYS_OF_WEEK.map((day) => {
                    const ds = business.operatingHours.dailySchedules[day];
                    const overnight =
                      ds.isOpen &&
                      !ds.is24Hours &&
                      isOvernightPair(ds.openTime, ds.closeTime);
                    const val = !ds.isOpen
                      ? t.businessProfile.dayStatus.closed
                      : ds.is24Hours
                        ? t.businessProfile.dayStatus.hours24
                        : `${formatTime12Hour(ds.openTime)} – ${formatTime12Hour(ds.closeTime)}${
                            overnight ? ` (${t.businessProfile.nextDaySuffix})` : ''
                          }`;
                    return (
                      <DetailRow
                        key={day}
                        label={t.businessProfile.days[day]}
                        value={val}
                      />
                    );
                  })
                ) : (
                  <DetailRow
                    label={t.profileReview.labels.hours}
                    value={scheduleSummary}
                  />
                )}
              </ProfileReviewSection>

              <View style={styles.divider} />

              {/* 4. Business & Food Categories */}
              <ProfileReviewSection
                icon={
                  <Utensils
                    size={17}
                    color={hasCatFoodErr ? Colors.error : BrandPalette.emerald}
                    strokeWidth={2.1}
                  />
                }
                title={t.profileReview.sections.food}
                summary={`${
                  foodDetails.dietaryCategory
                    ? t.foodDetails.dietaryShort[foodDetails.dietaryCategory]
                    : '—'
                } · ${formatMessage(t.foodDetails.selectedCount, {
                  count:
                    foodDetails.foodTypes.length +
                    foodDetails.customFoodItems.length,
                })}`}
                expanded={expanded.categories}
                onToggle={() => toggleSection('categories')}
                onEdit={() =>
                  navigateToEdit(
                    Object.keys(categoryErrors).length > 0
                      ? 'business-category'
                      : 'food-details'
                  )
                }
                editLabel={t.common.edit}
                hasError={hasCatFoodErr}
                fixLabel={t.profileReview.fixAction}
              >
                <DetailRow
                  label={t.profileReview.labels.primaryCategory}
                  value={
                    categories.primaryCategory
                      ? t.businessCategory.items[categories.primaryCategory]
                      : '—'
                  }
                />
                {categories.secondaryCategories.length > 0 ? (
                  <DetailRow
                    label={t.profileReview.labels.secondaryCategories}
                    value={categories.secondaryCategories
                      .map((c) => t.businessCategory.items[c])
                      .join(', ')}
                  />
                ) : null}
                <DetailRow
                  label={t.profileReview.labels.dietary}
                  value={
                    foodDetails.dietaryCategory
                      ? t.foodDetails.dietaryOptions[foodDetails.dietaryCategory]
                      : '—'
                  }
                />

                {visibleFoods.length > 0 ? (
                  <View style={styles.chipsRow}>
                    {visibleFoods.map((f) => (
                      <View key={f} style={styles.foodChip}>
                        {renderFoodCategoryAsset(f, 18)}
                        <Text style={styles.foodChipText}>
                          {t.foodDetails.foodTypes[f]}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {foodDetails.foodTypes.length > 6 && !showAllFoods ? (
                  <Pressable onPress={() => setShowAllFoods(true)}>
                    <Text style={styles.viewAllText}>
                      {t.profileReview.viewAll} (+{foodDetails.foodTypes.length - 6})
                    </Text>
                  </Pressable>
                ) : null}

                {foodDetails.customFoodItems.length > 0 ? (
                  <DetailRow
                    label={t.profileReview.labels.customFoods}
                    value={foodDetails.customFoodItems.join(', ')}
                  />
                ) : null}

                {relevantPractices.map((key) => {
                  const ans = foodDetails.practices[key];
                  return (
                    <DetailRow
                      key={key}
                      label={t.foodDetails.practices[key]}
                      value={
                        ans === true
                          ? t.common.yes
                          : ans === false
                            ? t.common.no
                            : '—'
                      }
                    />
                  );
                })}
              </ProfileReviewSection>

              <View style={styles.divider} />

              {/* 5. Business Address */}
              <ProfileReviewSection
                icon={
                  <MapPin
                    size={17}
                    color={hasAddressErr ? Colors.error : BrandPalette.emerald}
                    strokeWidth={2.1}
                  />
                }
                title={t.profileReview.sections.address}
                summary={
                  [address.cityOrVillage, address.stateOrUt]
                    .filter(Boolean)
                    .join(', ') || t.profileReview.labels.notProvided
                }
                expanded={expanded.address}
                onToggle={() => toggleSection('address')}
                onEdit={() => navigateToEdit('business-address')}
                editLabel={t.common.edit}
                hasError={hasAddressErr}
                fixLabel={t.profileReview.fixAction}
              >
                <Text style={styles.addressFullText}>
                  {formattedAddress || t.profileReview.labels.notProvided}
                </Text>
              </ProfileReviewSection>
            </GlassPanel>

            {/* Accuracy Confirmation Checkbox */}
            <Pressable
              testID="review-confirm-checkbox"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.accuracyConfirmed }}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.selectionAsync().catch(() => {});
                }
                setAccuracyConfirmed(!draft.accuracyConfirmed);
                if (error) setError(null);
              }}
              style={[
                styles.checkboxRow,
                draft.accuracyConfirmed && styles.checkboxRowActive,
                Boolean(error) && !draft.accuracyConfirmed && styles.checkboxRowError,
              ]}
            >
              <View
                style={[
                  styles.checkboxBox,
                  draft.accuracyConfirmed && styles.checkboxBoxChecked,
                ]}
              >
                <AnimatedCheckmark
                  visible={draft.accuracyConfirmed}
                  size={13}
                  color={BrandPalette.white}
                  strokeWidth={2.6}
                />
              </View>
              <Text style={styles.checkboxText}>
                {t.profileReview.confirmAccuracy}
              </Text>
            </Pressable>

            {error ? (
              <View style={styles.errorRow} accessibilityRole="alert">
                <CircleAlert size={16} color={Colors.error} strokeWidth={2.2} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Complete Profile / Save Changes CTA */}
            <PremiumActionButton
              testID="review-complete-button"
              label={
                isEditMode
                  ? t.common.saveChanges
                  : t.profileReview.completeProfileCta
              }
              onPress={handleComplete}
              loading={isSaving}
            />
          </View>
        </View>
      </ScrollView>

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
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
  },
  headerWrap: {
    backgroundColor: BrandPalette.white,
  },
  headerBlock: {
    paddingTop: Spacing.xs,
    gap: 10,
  },
  titleBlock: {
    gap: 2,
    paddingBottom: 4,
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
  contentStack: {
    marginTop: Spacing.xs,
    gap: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  identityArt: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: '#F4F8F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityInfo: {
    flex: 1,
    gap: 2,
  },
  identityName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 17,
    lineHeight: 23,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  identityCategory: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  identityLocation: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(20, 35, 30, 0.10)',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailLabel: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.secondaryText,
  },
  detailValue: {
    flex: 1.2,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    textAlign: 'right',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#EDF6F1',
  },
  miniChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: BrandPalette.emerald,
  },
  foodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F4F8F6',
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
  },
  foodChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: BrandPalette.primaryText,
  },
  viewAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: BrandPalette.emerald,
    marginTop: 2,
  },
  addressFullText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 20,
    color: BrandPalette.primaryText,
  },
  checkboxRow: {
    minHeight: DimensionsToken.minTouchTarget + 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.12)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkboxRowActive: {
    backgroundColor: '#F3FAF6',
    borderColor: BrandPalette.emerald,
  },
  checkboxRowError: {
    borderColor: Colors.error,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.6,
    borderColor: BrandPalette.emerald,
    backgroundColor: BrandPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: BrandPalette.emerald,
  },
  checkboxText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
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
  completionContainer: {
    flex: 1,
    backgroundColor: BrandPalette.white,
    justifyContent: 'space-between',
    paddingVertical: Spacing.xl,
    maxWidth: DimensionsToken.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  completionCenter: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionEntrance: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  completionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 24,
    lineHeight: 32,
    color: BrandPalette.primaryText,
    textAlign: 'center',
    marginTop: 8,
  },
  completionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.secondaryText,
    textAlign: 'center',
  },
  completionBtnWrap: {
    width: '100%',
  },
});

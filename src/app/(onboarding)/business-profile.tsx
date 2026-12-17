import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Bike,
  CircleAlert,
  Clock,
  Copy,
  MapPin,
  Moon,
  Pencil,
  Repeat,
  ShoppingBag,
  Smartphone,
  Store,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { Time12Picker } from '@/components/forms/Time12Picker';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { BusinessStoreIllustration } from '@/components/illustrations/BusinessStoreIllustration';
import {
  AnimatedCheckmark,
  AnimatedEntrance,
} from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { CustomerVolumeInput } from '@/components/onboarding/CustomerVolumeInput';
import { EstablishmentTypeSheet } from '@/components/onboarding/EstablishmentTypeSheet';
import { EstablishmentYearPicker } from '@/components/onboarding/EstablishmentYearPicker';
import { NumericStepper } from '@/components/onboarding/NumericStepper';
import { OnboardingProgressBar } from '@/components/onboarding/OnboardingProgressBar';
import { WorkingDaysSelector } from '@/components/onboarding/WorkingDaysSelector';
import { AnimatedSegmentedControl } from '@/components/ui/AnimatedSegmentedControl';
import {
  DAYS_OF_WEEK,
  PREP_LOCATIONS,
  SERVICE_TYPES,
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
  BusinessProfile,
  DailySchedule,
  DayOfWeek,
  PrepLocation,
  ScheduleMode,
  ServiceType,
  WorkingDaysPreset,
} from '@/types/profile';
import {
  copyHoursToOtherSelectedDays,
  formatScheduleSummary,
  formatTime12Hour,
  getWorkingDaysForPreset,
  isOvernightPair,
} from '@/utils/timeFormat';
import {
  isValidBusinessName,
  isValidEstablishmentYear,
  isValidNonNegativeInt,
  validateBusinessProfile,
} from '@/utils/validation';

type DayStatusValue = 'open' | 'closed' | 'hours24';

function getPrepLocationIcon(loc: PrepLocation, active: boolean) {
  const color = active ? BrandPalette.white : BrandPalette.emerald;
  switch (loc) {
    case 'at_shop':
      return <Store size={17} color={color} strokeWidth={2.1} />;
    case 'another_location':
      return <MapPin size={17} color={color} strokeWidth={2.1} />;
    case 'both':
      return <Repeat size={17} color={color} strokeWidth={2.1} />;
  }
}

function getServiceIcon(service: ServiceType, active: boolean) {
  const color = active ? BrandPalette.white : BrandPalette.emerald;
  switch (service) {
    case 'dine_in':
      return <Utensils size={16} color={color} strokeWidth={2.1} />;
    case 'takeaway':
      return <ShoppingBag size={16} color={color} strokeWidth={2.1} />;
    case 'home_delivery':
      return <Bike size={16} color={color} strokeWidth={2.1} />;
    case 'online_orders':
      return <Smartphone size={16} color={color} strokeWidth={2.1} />;
    case 'catering':
      return <UtensilsCrossed size={16} color={color} strokeWidth={2.1} />;
  }
}

export default function BusinessProfileScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const {
    t,
    language,
    draft,
    updateDraftProfile,
    setDraftStep,
    setBusinessSubview,
  } = useFoodTrust();

  const reducedMotion = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [subview, setSubview] = useState<'details' | 'schedule'>(
    draft?.businessSubview ?? 'details'
  );
  const [error, setError] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [editingDay, setEditingDay] = useState<DayOfWeek | null>(null);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const submittingRef = useRef(false);

  const business = draft?.profile.business;
  const savedSubview = draft?.businessSubview;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleBack = useCallback(() => {
    if (submittingRef.current) return;
    setError('');
    if (subview === 'schedule') {
      setSubview('details');
      setBusinessSubview('details');
      scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(onboarding)/owner-profile');
    }
  }, [reducedMotion, setBusinessSubview, subview]);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      setDraftStep('business-profile');
      if (savedSubview) {
        setSubview(savedSubview);
      }

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => {
        setIsScreenFocused(false);
        sub.remove();
      };
    }, [handleBack, savedSubview, setDraftStep])
  );

  if (!business) return null;

  const patchBusiness = (updater: (prev: BusinessProfile) => BusinessProfile) => {
    if (error) setError('');
    updateDraftProfile(
      (prev) => ({
        ...prev,
        business: updater(prev.business),
      }),
      'business-profile'
    );
  };

  const applyPreset = (preset: Exclude<WorkingDaysPreset, 'custom'>) => {
    const nextDays = getWorkingDaysForPreset(preset);
    patchBusiness((prev) => {
      const nextSchedules = { ...prev.operatingHours.dailySchedules };
      for (const day of DAYS_OF_WEEK) {
        nextSchedules[day] = {
          ...nextSchedules[day],
          isOpen: nextDays.includes(day),
        };
      }
      return {
        ...prev,
        workingDays: nextDays,
        needsScheduleConfirmation: false,
        operatingHours: {
          ...prev.operatingHours,
          dailySchedules: nextSchedules,
        },
      };
    });
  };

  const toggleDay = (day: DayOfWeek) => {
    patchBusiness((prev) => {
      const exists = prev.workingDays.includes(day);
      const nextDays = exists
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day];

      const nextSchedules = { ...prev.operatingHours.dailySchedules };
      nextSchedules[day] = {
        ...nextSchedules[day],
        isOpen: !exists,
      };

      return {
        ...prev,
        workingDays: nextDays,
        needsScheduleConfirmation: false,
        operatingHours: {
          ...prev.operatingHours,
          dailySchedules: nextSchedules,
        },
      };
    });
  };

  const setScheduleMode = (mode: ScheduleMode) => {
    patchBusiness((prev) => ({
      ...prev,
      needsScheduleConfirmation: false,
      operatingHours: {
        ...prev.operatingHours,
        scheduleMode: mode,
        is24Hours: mode === 'open_24_hours',
      },
    }));
  };

  const updateDaySchedule = (
    day: DayOfWeek,
    updater: (prev: DailySchedule) => DailySchedule
  ) => {
    patchBusiness((prev) => {
      const nextDay = updater(prev.operatingHours.dailySchedules[day]);
      const nextSchedules = {
        ...prev.operatingHours.dailySchedules,
        [day]: nextDay,
      };
      const nextWorkingDays = nextDay.isOpen
        ? Array.from(new Set([...prev.workingDays, day]))
        : prev.workingDays.filter((d) => d !== day);

      return {
        ...prev,
        workingDays: nextWorkingDays,
        needsScheduleConfirmation: false,
        operatingHours: {
          ...prev.operatingHours,
          dailySchedules: nextSchedules,
        },
      };
    });
  };

  const toggleService = (service: ServiceType) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    patchBusiness((prev) => {
      const exists = prev.serviceTypes.includes(service);
      const nextServices = exists
        ? prev.serviceTypes.filter((s) => s !== service)
        : [...prev.serviceTypes, service];
      return { ...prev, serviceTypes: nextServices };
    });
  };

  const handleContinue = async () => {
    if (submittingRef.current) return;
    Keyboard.dismiss();

    if (subview === 'details') {
      if (!isValidBusinessName(business.businessName)) {
        setError(t.businessProfile.errors.businessName);
        scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
        return;
      }
      if (!isValidEstablishmentYear(business.establishmentYear)) {
        setError(t.businessProfile.errors.establishmentYear);
        return;
      }
      if (!business.establishmentType) {
        setError(t.businessProfile.errors.establishmentType);
        return;
      }
      if (!isValidNonNegativeInt(business.foodHandlersCount, 10000)) {
        setError(t.businessProfile.errors.foodHandlers);
        return;
      }
      if (!isValidNonNegativeInt(business.avgDailyCustomers, 500000)) {
        setError(t.businessProfile.errors.dailyCustomers);
        return;
      }
      if (!business.prepLocation) {
        setError(t.businessProfile.errors.prepLocation);
        return;
      }
      if (business.serviceTypes.length === 0) {
        setError(t.businessProfile.errors.serviceTypes);
        return;
      }

      setError('');
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      setBusinessSubview('schedule');
      setSubview('schedule');
      scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
      return;
    }

    const validationErrors = validateBusinessProfile(business);
    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.workingDays) setError(t.businessProfile.errors.workingDays);
      else if (validationErrors.operatingHours) setError(t.businessProfile.errors.operatingHours);
      else setError(t.businessProfile.errors.businessName);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError('');

    try {
      if (params.returnTo === 'review') {
        router.replace('/(onboarding)/profile-review');
      } else {
        router.push('/(onboarding)/business-category');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';
  const isCompactPhone = height < 680 || width < 340;
  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const heroSize = isKeyboardOpen ? 64 : isCompactPhone ? 84 : 98;
  const progressLabel = formatMessage(t.common.stepOf, { current: 2, total: 6 });

  const scheduleMode = business.operatingHours.scheduleMode;
  const is24HoursActive = scheduleMode === 'open_24_hours' || business.operatingHours.is24Hours;
  const sameOvernight =
    scheduleMode === 'same_every_day' &&
    !is24HoursActive &&
    isOvernightPair(business.operatingHours.openTime, business.operatingHours.closeTime);

  const prepOptions = PREP_LOCATIONS.map((loc) => ({
    value: loc as PrepLocation,
    label: t.businessProfile.prepLocations[loc],
  }));

  const scheduleModeOptions: { value: ScheduleMode; label: string }[] = [
    { value: 'same_every_day', label: t.businessProfile.scheduleModes.same_every_day },
    { value: 'different_by_day', label: t.businessProfile.scheduleModes.different_by_day },
    { value: 'open_24_hours', label: t.businessProfile.scheduleModes.open_24_hours },
  ];

  const scheduleSummaryText = formatScheduleSummary({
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

  const activeDaySchedule = editingDay
    ? business.operatingHours.dailySchedules[editingDay]
    : null;
  const activeDayStatus: DayStatusValue = activeDaySchedule
    ? !activeDaySchedule.isOpen
      ? 'closed'
      : activeDaySchedule.is24Hours
        ? 'hours24'
        : 'open'
    : 'open';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing.sm },
          ]}
        >
          <View style={styles.innerMax}>
            {/* Top Navigation + Single Progress Indicator */}
            <View style={[styles.headerBlock, { paddingHorizontal: horizontalPad }]}>
              <AuthTopBar
                onBack={handleBack}
                backLabel={t.common.back}
                languageLabel={currentLangLabel}
                onPressLanguage={() => setLangModalVisible(true)}
                languageButtonLabel={t.common.changeLanguage}
                disabled={isSubmitting}
                blurTarget={blurTargetRef}
              />

              <OnboardingProgressBar
                step="business-profile"
                subProgress={subview === 'details' ? 0.5 : 1}
                label={progressLabel}
              />
            </View>

            {/* Clean White Visual Stage */}
            <View style={styles.stageContainer}>
              <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
                <View style={[styles.heroRow, { paddingHorizontal: horizontalPad }]}>
                  <BusinessStoreIllustration
                    key={subview}
                    mode={subview === 'details' ? 'store' : 'schedule'}
                    size={heroSize}
                    active={isScreenFocused && !isKeyboardOpen}
                  />
                  <View style={styles.heroTextCol}>
                    <Text
                      accessibilityRole="header"
                      style={[
                        RefinedTypography.mainHeading,
                        styles.heading,
                        fontScale > 1.2 && { fontSize: 22, lineHeight: 30 },
                      ]}
                    >
                      {subview === 'details'
                        ? t.businessProfile.yourBusinessHeading
                        : t.businessProfile.workingHoursHeading}
                    </Text>
                    <Text style={styles.supportingText}>
                      {subview === 'details'
                        ? t.businessProfile.yourBusinessSubtitle
                        : t.businessProfile.workingHoursSubtitle}
                    </Text>
                  </View>
                </View>
              </BlurTargetView>

              {/* Single Frosted Glass Form Surface */}
              <View style={[styles.panelOuter, { paddingHorizontal: horizontalPad }]}>
                <AnimatedEntrance key={subview} delay={40} offsetY={10} duration={260}>
                  <GlassPanel
                    blurTarget={blurTargetRef}
                    blurIntensity={34}
                    borderRadius={26}
                    padding={isCompactPhone ? 16 : 20}
                    shadowStrength="medium"
                  >
                    {subview === 'details' ? (
                      <View style={styles.formStack}>
                        {/* Business Name */}
                        <View style={styles.fieldGroup}>
                          <Text style={styles.fieldLabel}>
                            {t.businessProfile.businessNameLabel}
                          </Text>
                          <View
                            style={[
                              styles.inputBox,
                              nameFocused && styles.inputBoxFocused,
                            ]}
                          >
                            <Store
                              size={18}
                              color={
                                nameFocused
                                  ? BrandPalette.emerald
                                  : BrandPalette.secondaryText
                              }
                              strokeWidth={2}
                            />
                            <TextInput
                              testID="business-name-input"
                              accessibilityLabel={t.businessProfile.businessNameLabel}
                              value={business.businessName}
                              placeholder={t.businessProfile.businessNamePlaceholder}
                              placeholderTextColor="#8B9B95"
                              maxLength={100}
                              autoCapitalize="words"
                              returnKeyType="done"
                              onFocus={() => setNameFocused(true)}
                              onBlur={() => setNameFocused(false)}
                              onChangeText={(businessName) =>
                                patchBusiness((prev) => ({ ...prev, businessName }))
                              }
                              style={styles.textInput}
                            />
                          </View>
                        </View>

                        {/* Establishment Year Picker */}
                        <EstablishmentYearPicker
                          value={business.establishmentYear}
                          onChange={(establishmentYear) =>
                            patchBusiness((prev) => ({ ...prev, establishmentYear }))
                          }
                          questionLabel={t.businessProfile.establishmentYearLabel}
                          placeholder={t.businessProfile.establishmentYearPlaceholder}
                          cancelLabel={t.common.cancel}
                          doneLabel={t.businessProfile.doneLabel}
                        />

                        {/* Illustrated Establishment Type Sheet */}
                        <EstablishmentTypeSheet
                          value={business.establishmentType}
                          onSelect={(establishmentType) =>
                            patchBusiness((prev) => ({ ...prev, establishmentType }))
                          }
                          questionLabel={t.businessProfile.establishmentTypeLabel}
                          placeholder={t.businessProfile.establishmentTypePlaceholder}
                          closeLabel={t.common.cancel}
                          typeLabels={t.businessProfile.establishmentTypes}
                        />

                        {/* Food Handlers Numeric Stepper */}
                        <NumericStepper
                          value={business.foodHandlersCount}
                          onChange={(foodHandlersCount) =>
                            patchBusiness((prev) => ({ ...prev, foodHandlersCount }))
                          }
                          label={t.businessProfile.foodHandlersLabel}
                          placeholder={t.businessProfile.foodHandlersPlaceholder}
                          min={0}
                          max={10000}
                        />

                        {/* Average Daily Customers (Exact numeric + shortcuts) */}
                        <CustomerVolumeInput
                          value={business.avgDailyCustomers}
                          onChange={(avgDailyCustomers) =>
                            patchBusiness((prev) => ({ ...prev, avgDailyCustomers }))
                          }
                          label={t.businessProfile.dailyCustomersLabel}
                          placeholder={t.businessProfile.dailyCustomersPlaceholder}
                        />

                        {/* Food Preparation Location */}
                        <View style={styles.fieldGroup}>
                          <Text style={styles.fieldLabel}>
                            {t.businessProfile.prepLocationLabel}
                          </Text>
                          <View
                            accessibilityRole="radiogroup"
                            accessibilityLabel={t.businessProfile.prepLocationLabel}
                            style={styles.prepList}
                          >
                            {prepOptions.map((option) => {
                              const isSelected = business.prepLocation === option.value;
                              return (
                                <Pressable
                                  key={option.value}
                                  testID={`prep-option-${option.value}`}
                                  accessibilityRole="radio"
                                  accessibilityState={{ checked: isSelected }}
                                  accessibilityLabel={option.label}
                                  onPress={() => {
                                    if (Platform.OS !== 'web') {
                                      Haptics.selectionAsync().catch(() => {});
                                    }
                                    patchBusiness((prev) => ({
                                      ...prev,
                                      prepLocation: option.value,
                                    }));
                                  }}
                                  style={({ pressed }) => [
                                    styles.prepOptionRow,
                                    isSelected && styles.prepOptionRowSelected,
                                    pressed && styles.pressedSoft,
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.prepIconWrap,
                                      isSelected && styles.prepIconWrapSelected,
                                    ]}
                                  >
                                    {getPrepLocationIcon(option.value, isSelected)}
                                  </View>
                                  <Text
                                    style={[
                                      styles.prepOptionText,
                                      isSelected && styles.prepOptionTextSelected,
                                    ]}
                                  >
                                    {option.label}
                                  </Text>
                                  <View
                                    style={[
                                      styles.prepCheckCircle,
                                      isSelected && styles.prepCheckCircleSelected,
                                    ]}
                                  >
                                    <AnimatedCheckmark
                                      visible={isSelected}
                                      size={12}
                                      color={BrandPalette.emerald}
                                      strokeWidth={2.6}
                                    />
                                  </View>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>

                        {/* Service Type Multi-Select Chips */}
                        <View style={styles.fieldGroup}>
                          <Text style={styles.fieldLabel}>
                            {t.businessProfile.serviceTypeLabel}
                          </Text>
                          <View style={styles.servicesWrap}>
                            {SERVICE_TYPES.map((service) => {
                              const isSelected = business.serviceTypes.includes(service);
                              return (
                                <Pressable
                                  key={service}
                                  testID={`service-chip-${service}`}
                                  accessibilityRole="checkbox"
                                  accessibilityState={{ checked: isSelected }}
                                  onPress={() => toggleService(service)}
                                  style={({ pressed }) => [
                                    styles.serviceChip,
                                    isSelected && styles.serviceChipSelected,
                                    pressed && styles.pressedSoft,
                                  ]}
                                >
                                  {getServiceIcon(service, isSelected)}
                                  <Text
                                    style={[
                                      styles.serviceText,
                                      isSelected && styles.serviceTextSelected,
                                    ]}
                                  >
                                    {t.businessProfile.serviceTypes[service]}
                                  </Text>
                                  {isSelected ? (
                                    <AnimatedCheckmark
                                      visible
                                      size={12}
                                      color={BrandPalette.white}
                                      strokeWidth={2.6}
                                    />
                                  ) : null}
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                    ) : (
                      <View style={styles.formStack}>
                        {/* Working Days Selector */}
                        <WorkingDaysSelector
                          workingDays={business.workingDays}
                          onToggleDay={toggleDay}
                          onSelectPreset={applyPreset}
                          label={t.businessProfile.workingDaysLabel}
                          dayLabels={t.businessProfile.days}
                          presetLabels={t.businessProfile.workingDaysPresets}
                        />

                        {/* Schedule Mode */}
                        <View style={styles.fieldGroup}>
                          <Text style={styles.fieldLabel}>
                            {t.businessProfile.operatingHoursLabel}
                          </Text>
                          <AnimatedSegmentedControl
                            options={scheduleModeOptions}
                            value={scheduleMode}
                            onChange={setScheduleMode}
                            accessibilityLabel={t.businessProfile.operatingHoursLabel}
                          />
                        </View>

                        {/* Open 24 Hours Switch (for same_every_day / open_24_hours) */}
                        {scheduleMode !== 'different_by_day' ? (
                          <View style={styles.switchRow}>
                            <View style={styles.switchLabelWrap}>
                              <Clock
                                size={17}
                                color={BrandPalette.emerald}
                                strokeWidth={2.1}
                              />
                              <Text style={styles.switchLabel}>
                                {t.businessProfile.open24HoursLabel}
                              </Text>
                            </View>
                            <Switch
                              testID="open-24-hours-switch"
                              accessibilityLabel={t.businessProfile.open24HoursLabel}
                              value={is24HoursActive}
                              onValueChange={(nextVal) =>
                                setScheduleMode(
                                  nextVal ? 'open_24_hours' : 'same_every_day'
                                )
                              }
                              trackColor={{
                                false: '#D6DFDB',
                                true: BrandPalette.emerald,
                              }}
                              thumbColor={BrandPalette.white}
                            />
                          </View>
                        ) : null}

                        {/* Same Hours Pickers */}
                        {scheduleMode === 'same_every_day' && !is24HoursActive ? (
                          <View style={styles.timeSection}>
                            <View style={styles.timeRow}>
                              <Time12Picker
                                label={t.businessProfile.opensAt}
                                value={business.operatingHours.openTime}
                                confirmLabel={t.businessProfile.doneLabel}
                                cancelLabel={t.common.cancel}
                                onChange={(openTime) =>
                                  patchBusiness((prev) => ({
                                    ...prev,
                                    needsScheduleConfirmation: false,
                                    operatingHours: {
                                      ...prev.operatingHours,
                                      openTime,
                                    },
                                  }))
                                }
                              />
                              <Time12Picker
                                label={t.businessProfile.closesAt}
                                value={business.operatingHours.closeTime}
                                confirmLabel={t.businessProfile.doneLabel}
                                cancelLabel={t.common.cancel}
                                onChange={(closeTime) =>
                                  patchBusiness((prev) => ({
                                    ...prev,
                                    needsScheduleConfirmation: false,
                                    operatingHours: {
                                      ...prev.operatingHours,
                                      closeTime,
                                    },
                                  }))
                                }
                              />
                            </View>

                            {sameOvernight ? (
                              <View style={styles.overnightBadge}>
                                <Moon
                                  size={14}
                                  color={BrandPalette.emerald}
                                  strokeWidth={2.2}
                                />
                                <Text style={styles.overnightText}>
                                  {t.businessProfile.overnightHint}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}

                        {/* Different Hours by Day Grouped List */}
                        {scheduleMode === 'different_by_day' ? (
                          <View style={styles.daysListGroup}>
                            {DAYS_OF_WEEK.map((day, idx) => {
                              const ds = business.operatingHours.dailySchedules[day];
                              const dayOvernight =
                                ds.isOpen &&
                                !ds.is24Hours &&
                                isOvernightPair(ds.openTime, ds.closeTime);
                              const timingLabel = !ds.isOpen
                                ? t.businessProfile.dayStatus.closed
                                : ds.is24Hours
                                  ? t.businessProfile.dayStatus.hours24
                                  : `${formatTime12Hour(ds.openTime)} – ${formatTime12Hour(ds.closeTime)}${
                                      dayOvernight ? ` (${t.businessProfile.nextDaySuffix})` : ''
                                    }`;

                              return (
                                <Pressable
                                  key={day}
                                  testID={`day-schedule-row-${day}`}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${t.businessProfile.days[day]}, ${timingLabel}`}
                                  onPress={() => setEditingDay(day)}
                                  style={({ pressed }) => [
                                    styles.dayListRow,
                                    idx > 0 && styles.dayListDivider,
                                    pressed && styles.pressedSoft,
                                  ]}
                                >
                                  <Text style={styles.dayListName}>
                                    {t.businessProfile.days[day]}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.dayListTiming,
                                      !ds.isOpen && styles.dayListClosed,
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {timingLabel}
                                  </Text>
                                  <Pencil
                                    size={14}
                                    color={BrandPalette.emerald}
                                    strokeWidth={2.2}
                                  />
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : null}

                        {/* Compact Human-Readable Schedule Summary */}
                        <View style={styles.summaryBox}>
                          <Text style={styles.summaryLabel}>
                            {t.businessProfile.scheduleSummaryLabel}
                          </Text>
                          <Text style={styles.summaryValue}>
                            {scheduleSummaryText}
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Inline Validation Error */}
                    {error ? (
                      <View style={styles.errorRow} accessibilityRole="alert">
                        <CircleAlert
                          size={16}
                          color={Colors.error}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.errorText}>{error}</Text>
                      </View>
                    ) : null}
                  </GlassPanel>
                </AnimatedEntrance>
              </View>
            </View>

            {/* Primary CTA */}
            <View style={[styles.ctaWrap, { paddingHorizontal: horizontalPad }]}>
              <PremiumActionButton
                testID="business-continue-button"
                label={
                  subview === 'details'
                    ? t.common.continue
                    : params.returnTo === 'review'
                      ? t.common.saveChanges
                      : t.common.continue
                }
                onPress={handleContinue}
                loading={isSubmitting}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />

      {/* Day Schedule Editor Sheet (for Different Hours by Day) */}
      <Modal
        transparent
        animationType="fade"
        visible={editingDay !== null}
        onRequestClose={() => setEditingDay(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setEditingDay(null)}
            accessibilityLabel={t.common.cancel}
          />
          {editingDay && activeDaySchedule ? (
            <View
              accessibilityViewIsModal
              style={[
                styles.daySheet,
                { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm },
              ]}
            >
              <View style={styles.handleBar} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>
                  {t.businessProfile.days[editingDay]}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setEditingDay(null)}
                  style={styles.closeBtn}
                >
                  <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
                </Pressable>
              </View>

              <AnimatedSegmentedControl<DayStatusValue>
                options={[
                  { value: 'open', label: t.businessProfile.dayStatus.open },
                  { value: 'closed', label: t.businessProfile.dayStatus.closed },
                  { value: 'hours24', label: t.businessProfile.dayStatus.hours24 },
                ]}
                value={activeDayStatus}
                onChange={(status) => {
                  updateDaySchedule(editingDay, (prev) => ({
                    ...prev,
                    isOpen: status !== 'closed',
                    is24Hours: status === 'hours24',
                  }));
                }}
                accessibilityLabel={t.businessProfile.days[editingDay]}
              />

              {activeDaySchedule.isOpen && !activeDaySchedule.is24Hours ? (
                <View style={styles.timeRow}>
                  <Time12Picker
                    label={t.businessProfile.opensAt}
                    value={activeDaySchedule.openTime}
                    confirmLabel={t.businessProfile.doneLabel}
                    cancelLabel={t.common.cancel}
                    compact
                    onChange={(openTime) =>
                      updateDaySchedule(editingDay, (prev) => ({
                        ...prev,
                        openTime,
                      }))
                    }
                  />
                  <Time12Picker
                    label={t.businessProfile.closesAt}
                    value={activeDaySchedule.closeTime}
                    confirmLabel={t.businessProfile.doneLabel}
                    cancelLabel={t.common.cancel}
                    compact
                    onChange={(closeTime) =>
                      updateDaySchedule(editingDay, (prev) => ({
                        ...prev,
                        closeTime,
                      }))
                    }
                  />
                </View>
              ) : null}

              <Pressable
                testID="copy-day-hours-button"
                accessibilityRole="button"
                onPress={() => {
                  patchBusiness((prev) => ({
                    ...prev,
                    operatingHours: {
                      ...prev.operatingHours,
                      dailySchedules: copyHoursToOtherSelectedDays(
                        prev.operatingHours.dailySchedules,
                        editingDay,
                        prev.workingDays
                      ),
                    },
                  }));
                  setEditingDay(null);
                }}
                style={({ pressed }) => [
                  styles.copyBtn,
                  pressed && styles.pressedSoft,
                ]}
              >
                <Copy size={16} color={BrandPalette.emerald} strokeWidth={2.1} />
                <Text style={styles.copyBtnText}>
                  {t.businessProfile.copyToSelectedDays}
                </Text>
              </Pressable>
            </View>
          ) : null}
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
    justifyContent: 'space-between',
  },
  headerBlock: {
    paddingTop: Spacing.xs,
    gap: 10,
  },
  stageContainer: {
    width: '100%',
    marginTop: 6,
  },
  blurTarget: {
    width: '100%',
  },
  heroRow: {
    backgroundColor: BrandPalette.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: Spacing.xs,
  },
  heroTextCol: {
    flex: 1,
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
  panelOuter: {
    width: '100%',
    marginTop: Spacing.xs,
  },
  formStack: {
    gap: 18,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: BrandPalette.white,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputBoxFocused: {
    borderColor: BrandPalette.emerald,
  },
  textInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
    minHeight: 48,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  prepList: {
    gap: 8,
  },
  prepOptionRow: {
    minHeight: 52,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.12)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  prepOptionRowSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  prepIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EDF6F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prepIconWrapSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  prepOptionText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    lineHeight: 21,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  prepOptionTextSelected: {
    color: BrandPalette.white,
    fontFamily: FontFamily.semiBold,
  },
  prepCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prepCheckCircleSelected: {
    backgroundColor: BrandPalette.white,
    borderColor: BrandPalette.white,
  },
  servicesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  serviceChip: {
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.12)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  serviceChipSelected: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  serviceText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  serviceTextSelected: {
    color: BrandPalette.white,
    fontFamily: FontFamily.semiBold,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: DimensionsToken.minTouchTarget,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#F6F9F7',
  },
  switchLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  switchLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  timeSection: {
    gap: 10,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  overnightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EDF6F1',
  },
  overnightText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  daysListGroup: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(23, 35, 30, 0.10)',
    backgroundColor: BrandPalette.white,
    overflow: 'hidden',
  },
  dayListRow: {
    minHeight: DimensionsToken.minTouchTarget,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayListDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(23, 35, 30, 0.10)',
  },
  dayListName: {
    width: 44,
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  dayListTiming: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  dayListClosed: {
    color: BrandPalette.secondaryText,
  },
  summaryBox: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F4F8F6',
    gap: 2,
  },
  summaryLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  summaryValue: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 19,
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
    lineHeight: 18,
    color: Colors.error,
    includeFontPadding: false,
  },
  ctaWrap: {
    paddingTop: Spacing.lg,
    width: '100%',
  },
  pressedSoft: {
    opacity: 0.74,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 61, 46, 0.40)',
  },
  daySheet: {
    backgroundColor: BrandPalette.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    gap: 16,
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
  copyBtn: {
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    backgroundColor: '#EDF6F1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  copyBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
});

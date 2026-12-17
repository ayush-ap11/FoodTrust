import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  CircleAlert,
  LocateFixed,
  MapPin,
  Navigation,
  Store,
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
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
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
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { BusinessLocationIllustration } from '@/components/illustrations/BusinessLocationIllustration';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { OnboardingProgressBar } from '@/components/onboarding/OnboardingProgressBar';
import { StatePickerSheet } from '@/components/onboarding/StatePickerSheet';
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
import type { BusinessAddressData } from '@/types/profile';
import {
  formatBusinessAddress,
  parseIndianLocationSuggestion,
} from '@/utils/addressHelpers';
import { normalizeDevanagariDigits } from '@/utils/timeFormat';
import { validateBusinessAddress } from '@/utils/validation';

export default function BusinessAddressScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, language, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const reducedMotion = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [error, setError] = useState('');
  const [locationNotice, setLocationNotice] = useState('');
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [suggestedPatch, setSuggestedPatch] =
    useState<Partial<BusinessAddressData> | null>(null);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const districtRef = useRef<ComponentRef<typeof TextInput>>(null);
  const cityRef = useRef<ComponentRef<typeof TextInput>>(null);
  const streetRef = useRef<ComponentRef<typeof TextInput>>(null);
  const shopRef = useRef<ComponentRef<typeof TextInput>>(null);
  const landmarkRef = useRef<ComponentRef<typeof TextInput>>(null);
  const submittingRef = useRef(false);

  const address = draft?.profile.address;
  const estType = draft?.profile.business.establishmentType ?? '';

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

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      setDraftStep('business-address');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => {
        setIsScreenFocused(false);
        sub.remove();
      };
    }, [setDraftStep])
  );

  if (!address) return null;

  const isMobileVendor = estType === 'mobile_cart' || estType === 'food_truck';
  const isHomeKitchen = estType === 'home_kitchen';

  const headingText = isHomeKitchen
    ? t.businessAddress.headingHome
    : isMobileVendor
      ? t.businessAddress.headingMobile
      : t.businessAddress.headingShop;

  const isCompactPhone = height < 680 || width < 340;
  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const heroSize = isKeyboardOpen ? 60 : isCompactPhone ? 84 : 98;
  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';
  const progressLabel = formatMessage(t.common.stepOf, { current: 5, total: 6 });

  const patchAddress = (patch: Partial<BusinessAddressData>) => {
    if (error) setError('');
    updateDraftProfile(
      (prev) => ({
        ...prev,
        address: { ...prev.address, ...patch },
      }),
      'business-address'
    );
  };

  const runLocationLookup = async () => {
    setPermissionModalOpen(false);
    setLocationNotice('');
    setIsLocating(true);
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setLocationNotice(t.businessAddress.locationDisabled);
        return;
      }

      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setLocationNotice(t.businessAddress.locationDenied);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const results = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });

      const parsed = parseIndianLocationSuggestion(results[0]);
      if (parsed.isOutsideIndia) {
        setLocationNotice(t.businessAddress.locationOutsideIndia);
        return;
      }

      if (Object.keys(parsed.addressPatch).length === 0) {
        setLocationNotice(t.businessAddress.locationUnavailable);
        return;
      }

      setSuggestedPatch(parsed.addressPatch);
    } catch {
      setLocationNotice(t.businessAddress.locationUnavailable);
    } finally {
      setIsLocating(false);
    }
  };

  const applySuggestedAddress = (focusStreetAfter = false) => {
    if (!suggestedPatch) return;
    patchAddress(suggestedPatch);
    setSuggestedPatch(null);
    if (focusStreetAfter) {
      setTimeout(() => streetRef.current?.focus(), 100);
    }
  };

  const handleContinue = async () => {
    if (submittingRef.current || isCompleted) return;
    Keyboard.dismiss();

    const validationErrors = validateBusinessAddress(address);
    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.pin) setError(t.businessAddress.errors.pin);
      else if (validationErrors.state) setError(t.businessAddress.errors.state);
      else if (validationErrors.district) setError(t.businessAddress.errors.district);
      else if (validationErrors.city) setError(t.businessAddress.errors.city);
      else if (validationErrors.street) setError(t.businessAddress.errors.street);
      scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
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
        router.push('/(onboarding)/profile-review');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const addressIsComplete =
    Object.keys(validateBusinessAddress(address)).length === 0;
  const formattedPreview = addressIsComplete
    ? formatBusinessAddress(address)
    : '';

  const previewSuggestedText = suggestedPatch
    ? formatBusinessAddress({
        shopOrStallNumber: '',
        landmark: '',
        streetOrLocality: suggestedPatch.streetOrLocality ?? '',
        cityOrVillage: suggestedPatch.cityOrVillage ?? '',
        district: suggestedPatch.district ?? '',
        stateOrUt: suggestedPatch.stateOrUt ?? '',
        pinCode: suggestedPatch.pinCode ?? '',
      })
    : '';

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
                  step="business-address"
                  subProgress={1}
                  label={progressLabel}
                />

                {/* Compact Location Hero */}
                <View style={styles.heroRow}>
                  <BusinessLocationIllustration
                    size={heroSize}
                    active={isScreenFocused && !isKeyboardOpen}
                    completed={isCompleted}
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
                      {headingText}
                    </Text>
                    <Text style={styles.supportingText}>
                      {t.businessAddress.supportingText}
                    </Text>
                  </View>
                </View>

                {/* Use Current Location Secondary Action */}
                <Pressable
                  testID="use-current-location-btn"
                  accessibilityRole="button"
                  disabled={isLocating || isSubmitting || isCompleted}
                  onPress={() => setPermissionModalOpen(true)}
                  style={({ pressed }) => [
                    styles.locationBtn,
                    pressed && styles.pressedSoft,
                  ]}
                >
                  {isLocating ? (
                    <ActivityIndicator size="small" color={BrandPalette.emerald} />
                  ) : (
                    <LocateFixed
                      size={17}
                      color={BrandPalette.emerald}
                      strokeWidth={2.2}
                    />
                  )}
                  <Text style={styles.locationBtnText}>
                    {isLocating
                      ? t.businessAddress.locationFetching
                      : t.businessAddress.useCurrentLocation}
                  </Text>
                </Pressable>

                {locationNotice ? (
                  <View style={styles.noticeRow} accessibilityRole="alert">
                    <CircleAlert size={15} color={Colors.warningText} strokeWidth={2.1} />
                    <Text style={styles.noticeText}>{locationNotice}</Text>
                  </View>
                ) : null}
              </View>
            </BlurTargetView>

            {/* White Frosted Glass Address Form */}
            <View style={[styles.panelOuter, { paddingHorizontal: horizontalPad }]}>
              <GlassPanel
                blurTarget={blurTargetRef}
                blurIntensity={34}
                borderRadius={26}
                padding={isCompactPhone ? 16 : 20}
                shadowStrength="medium"
              >
                <View style={styles.formStack}>
                  {/* 1. 6-digit PIN code (single clean TextInput) */}
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      {t.businessAddress.pinLabel}
                    </Text>
                    <TextInput
                      testID="address-pin-input"
                      accessibilityLabel={t.businessAddress.pinLabel}
                      keyboardType="number-pad"
                      maxLength={6}
                      returnKeyType="next"
                      value={address.pinCode}
                      placeholder={t.businessAddress.pinPlaceholder}
                      placeholderTextColor="#8B9B95"
                      onChangeText={(raw) => {
                        const pinCode = normalizeDevanagariDigits(raw).slice(0, 6);
                        patchAddress({ pinCode });
                      }}
                      onSubmitEditing={() => districtRef.current?.focus()}
                      style={styles.textInputBox}
                    />
                  </View>

                  {/* 2. State / UT */}
                  <StatePickerSheet
                    value={address.stateOrUt}
                    onSelect={(stateOrUt) => patchAddress({ stateOrUt })}
                    label={t.businessAddress.stateLabel}
                    placeholder={t.businessAddress.statePlaceholder}
                    sheetTitle={t.businessAddress.selectStateTitle}
                    searchPlaceholder={t.businessAddress.stateSearchPlaceholder}
                    closeLabel={t.common.cancel}
                    noResultsLabel={t.common.noResults}
                  />

                  {/* 3. District & 4. City */}
                  <View style={styles.rowTwo}>
                    <View style={styles.col}>
                      <Text style={styles.fieldLabel}>
                        {t.businessAddress.districtLabel}
                      </Text>
                      <TextInput
                        ref={districtRef}
                        testID="address-district-input"
                        accessibilityLabel={t.businessAddress.districtLabel}
                        value={address.district}
                        placeholder={t.businessAddress.districtPlaceholder}
                        placeholderTextColor="#8B9B95"
                        maxLength={80}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onChangeText={(district) => patchAddress({ district })}
                        onSubmitEditing={() => cityRef.current?.focus()}
                        style={styles.textInputBox}
                      />
                    </View>

                    <View style={styles.col}>
                      <Text style={styles.fieldLabel}>
                        {t.businessAddress.cityLabel}
                      </Text>
                      <TextInput
                        ref={cityRef}
                        testID="address-city-input"
                        accessibilityLabel={t.businessAddress.cityLabel}
                        value={address.cityOrVillage}
                        placeholder={t.businessAddress.cityPlaceholder}
                        placeholderTextColor="#8B9B95"
                        maxLength={80}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onChangeText={(cityOrVillage) => patchAddress({ cityOrVillage })}
                        onSubmitEditing={() => streetRef.current?.focus()}
                        style={styles.textInputBox}
                      />
                    </View>
                  </View>

                  {/* 5. Street / Locality / Operating Area */}
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      {isMobileVendor
                        ? t.businessAddress.mobileAreaLabel
                        : t.businessAddress.streetLabel}
                    </Text>
                    <View style={styles.iconInputBox}>
                      <Navigation
                        size={17}
                        color={BrandPalette.secondaryText}
                        strokeWidth={2}
                      />
                      <TextInput
                        ref={streetRef}
                        testID="address-street-input"
                        accessibilityLabel={t.businessAddress.streetLabel}
                        value={address.streetOrLocality}
                        placeholder={t.businessAddress.streetPlaceholder}
                        placeholderTextColor="#8B9B95"
                        maxLength={120}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onChangeText={(streetOrLocality) =>
                          patchAddress({ streetOrLocality })
                        }
                        onSubmitEditing={() =>
                          isMobileVendor
                            ? landmarkRef.current?.focus()
                            : shopRef.current?.focus()
                        }
                        style={styles.iconInputText}
                      />
                    </View>
                  </View>

                  {/* 6. Shop / Stall number (optional, omitted for mobile carts) */}
                  {!isMobileVendor ? (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        {t.businessAddress.shopNumberLabel}{' '}
                        <Text style={styles.optionalTag}>({t.common.optional})</Text>
                      </Text>
                      <View style={styles.iconInputBox}>
                        <Store
                          size={17}
                          color={BrandPalette.secondaryText}
                          strokeWidth={2}
                        />
                        <TextInput
                          ref={shopRef}
                          testID="address-shop-input"
                          accessibilityLabel={t.businessAddress.shopNumberLabel}
                          value={address.shopOrStallNumber}
                          placeholder={t.businessAddress.shopNumberPlaceholder}
                          placeholderTextColor="#8B9B95"
                          maxLength={60}
                          returnKeyType="next"
                          onChangeText={(shopOrStallNumber) =>
                            patchAddress({ shopOrStallNumber })
                          }
                          onSubmitEditing={() => landmarkRef.current?.focus()}
                          style={styles.iconInputText}
                        />
                      </View>
                    </View>
                  ) : null}

                  {/* 7. Landmark (optional) */}
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      {t.businessAddress.landmarkLabel}{' '}
                      <Text style={styles.optionalTag}>({t.common.optional})</Text>
                    </Text>
                    <TextInput
                      ref={landmarkRef}
                      testID="address-landmark-input"
                      accessibilityLabel={t.businessAddress.landmarkLabel}
                      value={address.landmark}
                      placeholder={t.businessAddress.landmarkPlaceholder}
                      placeholderTextColor="#8B9B95"
                      maxLength={80}
                      autoCapitalize="words"
                      returnKeyType="done"
                      onChangeText={(landmark) => patchAddress({ landmark })}
                      style={styles.textInputBox}
                    />
                  </View>

                  {/* Compact Formatted Address Preview */}
                  {formattedPreview ? (
                    <View style={styles.previewBox}>
                      <MapPin
                        size={16}
                        color={BrandPalette.emerald}
                        strokeWidth={2.2}
                      />
                      <View style={styles.previewCol}>
                        <Text style={styles.previewLabel}>
                          {t.businessAddress.addressPreviewLabel}
                        </Text>
                        <Text style={styles.previewValue}>
                          {formattedPreview}
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View>

                {error ? (
                  <View style={styles.errorRow} accessibilityRole="alert">
                    <CircleAlert size={16} color={Colors.error} strokeWidth={2.2} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}
              </GlassPanel>
            </View>

            {/* Primary CTA */}
            <View style={[styles.ctaWrap, { paddingHorizontal: horizontalPad }]}>
              <PremiumActionButton
                testID="address-continue-button"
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

      {/* Location Permission Explanation Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={permissionModalOpen}
        onRequestClose={() => setPermissionModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPermissionModalOpen(false)}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <LocateFixed
                  size={20}
                  color={BrandPalette.emerald}
                  strokeWidth={2.2}
                />
                <Text style={styles.modalTitle}>
                  {t.businessAddress.locationPermissionTitle}
                </Text>
              </View>
              <Pressable
                onPress={() => setPermissionModalOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
              </Pressable>
            </View>
            <Text style={styles.modalBody}>
              {t.businessAddress.locationPermissionReason}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setPermissionModalOpen(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>{t.common.cancel}</Text>
              </Pressable>
              <Pressable
                onPress={() => void runLocationLookup()}
                style={styles.allowBtn}
              >
                <Text style={styles.allowBtnText}>
                  {t.businessAddress.locationAllow}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Suggested Address Review Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={suggestedPatch !== null}
        onRequestClose={() => setSuggestedPatch(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSuggestedPatch(null)}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MapPin
                  size={20}
                  color={BrandPalette.emerald}
                  strokeWidth={2.2}
                />
                <Text style={styles.modalTitle}>
                  {t.businessAddress.locationSuggestedTitle}
                </Text>
              </View>
              <Pressable
                onPress={() => setSuggestedPatch(null)}
                style={styles.closeBtn}
              >
                <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
              </Pressable>
            </View>
            <View style={styles.suggestedBox}>
              <Text style={styles.suggestedText}>{previewSuggestedText}</Text>
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => applySuggestedAddress(true)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>
                  {t.businessAddress.locationEditAddress}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => applySuggestedAddress(false)}
                style={styles.allowBtn}
              >
                <Text style={styles.allowBtnText}>
                  {t.businessAddress.locationUseAddress}
                </Text>
              </Pressable>
            </View>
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
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 4,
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
  locationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    backgroundColor: '#EDF6F1',
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.22)',
    paddingHorizontal: 14,
  },
  locationBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
  },
  noticeText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.warningText,
    includeFontPadding: false,
  },
  panelOuter: {
    width: '100%',
    marginTop: Spacing.sm,
  },
  formStack: {
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  optionalTag: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: BrandPalette.secondaryText,
  },
  textInputBox: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 14,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
  },
  iconInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    backgroundColor: BrandPalette.white,
    paddingHorizontal: 14,
    gap: 10,
  },
  iconInputText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: BrandPalette.primaryText,
    minHeight: 48,
    paddingVertical: 0,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 6,
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F4F8F6',
  },
  previewCol: {
    flex: 1,
    gap: 2,
  },
  previewLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: BrandPalette.emerald,
  },
  previewValue: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 19,
    color: BrandPalette.primaryText,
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
  modalSheet: {
    backgroundColor: BrandPalette.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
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
  modalBody: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    color: BrandPalette.secondaryText,
  },
  suggestedBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F4F8F6',
  },
  suggestedText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 21,
    color: BrandPalette.primaryText,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  allowBtn: {
    flex: 1,
    minHeight: DimensionsToken.minTouchTarget,
    borderRadius: 14,
    backgroundColor: BrandPalette.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.primaryText,
  },
  allowBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.white,
  },
});

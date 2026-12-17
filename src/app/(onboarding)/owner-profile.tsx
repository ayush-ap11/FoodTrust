import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  CircleAlert,
  CircleCheck,
  GraduationCap,
  Info,
  Mail,
  Plus,
  Smartphone,
  UserRound,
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
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { OwnerCharacterIllustration } from '@/components/illustrations/OwnerCharacterIllustration';
import { FostacCertificateSvg } from '@/components/illustrations/OwnerRoleSvgs';
import {
  AnimatedCheckmark,
  AnimatedEntrance,
} from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { ExperienceSlider } from '@/components/onboarding/ExperienceSlider';
import { OnboardingProgressBar } from '@/components/onboarding/OnboardingProgressBar';
import { RoleSelectorSheet } from '@/components/onboarding/RoleSelectorSheet';
import {
  AnimatedSegmentedControl,
  type SegmentedOption,
} from '@/components/ui/AnimatedSegmentedControl';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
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
import type { OwnerProfile, YesNoUnsure } from '@/types/profile';
import {
  isValidEmailOptional,
  isValidPersonName,
  validateOwnerProfile,
} from '@/utils/validation';

function formatIndianPhone(phone: string): string {
  if (phone.length === 10) {
    return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
  }
  return phone ? `+91 ${phone}` : '+91';
}

function getSafeFirstName(fullName: string): string {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const first = cleaned.split(' ')[0] ?? '';
  return first.length <= 24 ? first : '';
}

export default function OwnerProfileScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const {
    t,
    language,
    draft,
    session,
    isEditMode,
    updateDraftProfile,
    setDraftStep,
    setOwnerSubview,
    cancelEditing,
  } = useFoodTrust();

  const reducedMotion = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [subview, setSubview] = useState<'contact' | 'work'>(
    draft?.ownerSubview ?? 'contact'
  );
  const [error, setError] = useState('');
  const [focusedField, setFocusedField] = useState<'name' | 'email' | null>(null);
  const [emailExpanded, setEmailExpanded] = useState(false);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [fostacInfoVisible, setFostacInfoVisible] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const submittingRef = useRef(false);

  const owner: OwnerProfile = draft?.profile.owner ?? {
    fullName: '',
    mobileNumber: session?.mobileNumber ?? '',
    email: '',
    preferredLanguage: language,
    isAdultConfirmed: false,
    role: '',
    experience: '',
    foodSafetyTraining: '',
    fostacCertified: '',
  };

  const isEmailVisible = emailExpanded || owner.email.trim().length > 0;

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

  const patchOwner = useCallback(
    (patch: Partial<OwnerProfile>) => {
      if (error) setError('');
      updateDraftProfile(
        (prev) => ({
          ...prev,
          owner: { ...prev.owner, ...patch },
        }),
        'owner-profile'
      );
    },
    [error, updateDraftProfile]
  );

  const handleBack = useCallback(() => {
    if (submittingRef.current || isCompleted) return;
    setError('');
    if (subview === 'work') {
      setSubview('contact');
      setOwnerSubview('contact');
      scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
      return;
    }
    if (isEditMode) {
      setShowDiscardDialog(true);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/login');
    }
  }, [isCompleted, isEditMode, reducedMotion, setOwnerSubview, subview]);

  const savedSubview = draft?.ownerSubview;

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      setDraftStep('owner-profile');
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

  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';

  const yesNoUnsureOptions: SegmentedOption<YesNoUnsure>[] = [
    { value: 'yes', label: t.common.yes },
    { value: 'no', label: t.common.no },
    { value: 'unsure', label: t.common.unsure },
  ];

  const isCompactPhone = height < 680 || width < 340;
  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const heroSize = isKeyboardOpen ? 64 : isCompactPhone ? 84 : 98;
  const progressLabel = formatMessage(t.common.stepOf, { current: 1, total: 6 });

  const firstName = getSafeFirstName(owner.fullName);
  const completionText = firstName
    ? formatMessage(t.ownerProfile.completionGreeting, { name: firstName })
    : t.ownerProfile.completionMessage;

  const showFostacMismatch =
    owner.foodSafetyTraining === 'no' && owner.fostacCertified === 'yes';

  const handleContinue = async () => {
    if (submittingRef.current || isCompleted) return;
    Keyboard.dismiss();

    if (subview === 'contact') {
      if (!isValidPersonName(owner.fullName)) {
        setError(t.ownerProfile.errors.fullName);
        scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
        return;
      }
      if (!isValidEmailOptional(owner.email)) {
        setError(t.ownerProfile.errors.email);
        return;
      }
      if (!owner.isAdultConfirmed) {
        setError(t.ownerProfile.errors.adultConfirm);
        return;
      }

      setError('');
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      setOwnerSubview('work');
      setSubview('work');
      scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
      return;
    }

    const validationErrors = validateOwnerProfile(owner);
    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.role) setError(t.ownerProfile.errors.role);
      else if (validationErrors.experience) setError(t.ownerProfile.errors.experience);
      else if (validationErrors.training) setError(t.ownerProfile.errors.training);
      else if (validationErrors.fostac) setError(t.ownerProfile.errors.fostac);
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
        await new Promise((resolve) => setTimeout(resolve, 340));
      }
      if (params.returnTo === 'review') {
        router.replace('/(onboarding)/profile-review');
      } else {
        router.push('/(onboarding)/business-profile');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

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
                disabled={isSubmitting || isCompleted}
                blurTarget={blurTargetRef}
              />

              <OnboardingProgressBar
                step="owner-profile"
                subProgress={subview === 'contact' ? 0.5 : 1}
                label={progressLabel}
              />
            </View>

            {/* Visual Stage: BlurTargetView rendered before GlassPanel */}
            <View style={styles.stageContainer}>
              <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
                {/* Compact Horizontal Hero Composition */}
                <View style={[styles.heroRow, { paddingHorizontal: horizontalPad }]}>
                  <OwnerCharacterIllustration
                    key={subview}
                    mode={subview === 'contact' ? 'about' : 'experience'}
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
                      {subview === 'contact'
                        ? t.ownerProfile.aboutHeading
                        : t.ownerProfile.experienceHeading}
                    </Text>
                    <Text style={styles.supportingText}>
                      {subview === 'contact'
                        ? t.ownerProfile.aboutSubtitle
                        : t.ownerProfile.experienceSubtitle}
                    </Text>
                  </View>
                </View>
              </BlurTargetView>

              {/* Main Frosted Glass Form Panel */}
              <View
                style={[
                  styles.panelOuter,
                  { paddingHorizontal: horizontalPad },
                ]}
              >
                <AnimatedEntrance key={subview} delay={40} offsetY={10} duration={260}>
                  <GlassPanel
                    blurTarget={blurTargetRef}
                    blurIntensity={34}
                    borderRadius={26}
                    padding={isCompactPhone ? 16 : 20}
                    shadowStrength="medium"
                  >
                    {subview === 'contact' ? (
                      <View style={styles.formStack}>
                        {/* Full Name */}
                        <View style={styles.fieldGroup}>
                          <Text style={styles.fieldLabel}>
                            {t.ownerProfile.fullNameLabel}
                          </Text>
                          <View
                            style={[
                              styles.inputBox,
                              focusedField === 'name' && styles.inputBoxFocused,
                            ]}
                          >
                            <UserRound
                              size={18}
                              color={
                                focusedField === 'name'
                                  ? BrandPalette.emerald
                                  : BrandPalette.secondaryText
                              }
                              strokeWidth={2}
                            />
                            <TextInput
                              testID="owner-fullname-input"
                              accessibilityLabel={t.ownerProfile.fullNameLabel}
                              value={owner.fullName}
                              placeholder={t.ownerProfile.fullNamePlaceholder}
                              placeholderTextColor="#8B9B95"
                              autoCapitalize="words"
                              autoComplete="name"
                              returnKeyType="done"
                              onFocus={() => setFocusedField('name')}
                              onBlur={() => setFocusedField(null)}
                              onChangeText={(fullName) => patchOwner({ fullName })}
                              style={styles.textInput}
                            />
                          </View>
                        </View>

                        {/* Compact Read-Only Mobile Number */}
                        <View style={styles.mobileRow}>
                          <Smartphone
                            size={17}
                            color={BrandPalette.emerald}
                            strokeWidth={2}
                          />
                          <Text style={styles.mobileValue}>
                            {formatIndianPhone(owner.mobileNumber)}
                          </Text>
                        </View>

                        {/* Expandable Optional Email */}
                        {isEmailVisible ? (
                          <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>
                              {t.ownerProfile.emailLabel}{' '}
                              <Text style={styles.optionalTag}>
                                ({t.common.optional})
                              </Text>
                            </Text>
                            <View
                              style={[
                                styles.inputBox,
                                focusedField === 'email' && styles.inputBoxFocused,
                              ]}
                            >
                              <Mail
                                size={18}
                                color={
                                  focusedField === 'email'
                                    ? BrandPalette.emerald
                                    : BrandPalette.secondaryText
                                }
                                strokeWidth={2}
                              />
                              <TextInput
                                testID="owner-email-input"
                                accessibilityLabel={t.ownerProfile.emailLabel}
                                value={owner.email}
                                placeholder={t.ownerProfile.emailPlaceholder}
                                placeholderTextColor="#8B9B95"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoComplete="email"
                                returnKeyType="done"
                                onFocus={() => setFocusedField('email')}
                                onBlur={() => setFocusedField(null)}
                                onChangeText={(email) => patchOwner({ email })}
                                style={styles.textInput}
                              />
                            </View>
                          </View>
                        ) : (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t.ownerProfile.addEmailCta}
                            onPress={() => setEmailExpanded(true)}
                            style={({ pressed }) => [
                              styles.addEmailBtn,
                              pressed && styles.pressedSoft,
                            ]}
                          >
                            <Plus
                              size={16}
                              color={BrandPalette.emerald}
                              strokeWidth={2.3}
                            />
                            <Text style={styles.addEmailText}>
                              {t.ownerProfile.addEmailCta}
                            </Text>
                          </Pressable>
                        )}

                        {/* Accessible 18+ Age Confirmation Checkbox */}
                        <Pressable
                          testID="owner-age-checkbox"
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: owner.isAdultConfirmed }}
                          accessibilityLabel={t.ownerProfile.adultShortLabel}
                          onPress={() => {
                            if (Platform.OS !== 'web') {
                              Haptics.selectionAsync().catch(() => {});
                            }
                            patchOwner({
                              isAdultConfirmed: !owner.isAdultConfirmed,
                            });
                          }}
                          style={({ pressed }) => [
                            styles.checkboxRow,
                            owner.isAdultConfirmed && styles.checkboxRowChecked,
                            pressed && styles.pressedSoft,
                          ]}
                        >
                          <View
                            style={[
                              styles.checkboxBox,
                              owner.isAdultConfirmed && styles.checkboxBoxChecked,
                            ]}
                          >
                            <AnimatedCheckmark
                              visible={owner.isAdultConfirmed}
                              size={14}
                              color={BrandPalette.white}
                              strokeWidth={2.5}
                            />
                          </View>
                          <Text style={styles.checkboxLabel}>
                            {t.ownerProfile.adultShortLabel}
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.formStack}>
                        {/* Illustrated Role Selector (opens 2-col bottom sheet) */}
                        <RoleSelectorSheet
                          value={owner.role}
                          onSelect={(role) => patchOwner({ role })}
                          questionLabel={t.ownerProfile.roleQuestion}
                          placeholder={t.ownerProfile.rolePlaceholder}
                          closeLabel={t.common.cancel}
                          roleLabels={t.ownerProfile.roles}
                          hasError={Boolean(error && !owner.role)}
                          disabled={isSubmitting || isCompleted}
                        />

                        {/* Discrete 5-Stop Experience Slider */}
                        <ExperienceSlider
                          value={owner.experience}
                          onSelect={(experience) => patchOwner({ experience })}
                          questionLabel={t.ownerProfile.experienceQuestion}
                          hintLabel={t.ownerProfile.experienceHint}
                          minLabel={t.ownerProfile.experienceShortMin}
                          maxLabel={t.ownerProfile.experienceShortMax}
                          rangeLabels={t.ownerProfile.experience}
                          hasError={Boolean(error && !owner.experience)}
                        />

                        {/* Food Safety Training */}
                        <View style={styles.questionBlock}>
                          <View style={styles.questionHeaderRow}>
                            <GraduationCap
                              size={18}
                              color={BrandPalette.emerald}
                              strokeWidth={2.1}
                            />
                            <Text style={styles.questionTitle}>
                              {t.ownerProfile.trainingQuestion}
                            </Text>
                          </View>
                          <AnimatedSegmentedControl
                            options={yesNoUnsureOptions}
                            value={owner.foodSafetyTraining}
                            onChange={(val) => {
                              if (Platform.OS !== 'web') {
                                Haptics.selectionAsync().catch(() => {});
                              }
                              patchOwner({ foodSafetyTraining: val });
                            }}
                            accessibilityLabel={t.ownerProfile.trainingQuestion}
                            disabled={isSubmitting || isCompleted}
                          />
                        </View>

                        {/* FoSTaC Certification + Info Sheet Trigger */}
                        <View style={styles.questionBlock}>
                          <View style={styles.questionHeaderRow}>
                            <FostacCertificateSvg size={20} />
                            <Text style={styles.questionTitle}>
                              {t.ownerProfile.fostacQuestion}
                            </Text>
                            <Pressable
                              testID="fostac-info-button"
                              accessibilityRole="button"
                              accessibilityLabel={t.ownerProfile.fostacInfoTitle}
                              hitSlop={10}
                              onPress={() => setFostacInfoVisible(true)}
                              style={({ pressed }) => [
                                styles.infoIconBtn,
                                pressed && styles.pressedSoft,
                              ]}
                            >
                              <Info
                                size={17}
                                color={BrandPalette.emerald}
                                strokeWidth={2.2}
                              />
                            </Pressable>
                          </View>

                          <AnimatedSegmentedControl
                            options={yesNoUnsureOptions}
                            value={owner.fostacCertified}
                            onChange={(val) => {
                              if (Platform.OS !== 'web') {
                                Haptics.selectionAsync().catch(() => {});
                              }
                              patchOwner({ fostacCertified: val });
                            }}
                            accessibilityLabel={t.ownerProfile.fostacQuestion}
                            disabled={isSubmitting || isCompleted}
                          />

                          {owner.fostacCertified === 'yes' ? (
                            <Text style={styles.fostacHint}>
                              {t.ownerProfile.fostacLaterHint}
                            </Text>
                          ) : null}

                          {showFostacMismatch ? (
                            <View style={styles.mismatchRow}>
                              <Info
                                size={14}
                                color="#9A4A00"
                                strokeWidth={2.2}
                              />
                              <Text style={styles.mismatchText}>
                                {t.ownerProfile.fostacMismatchHint}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    )}

                    {/* Inline Validation Alert */}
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

                    {/* Brief Completion Greeting */}
                    {isCompleted ? (
                      <View style={styles.completionRow} accessibilityRole="text">
                        <CircleCheck
                          size={17}
                          color={BrandPalette.emerald}
                          strokeWidth={2.3}
                        />
                        <Text style={styles.completionText}>{completionText}</Text>
                      </View>
                    ) : null}
                  </GlassPanel>
                </AnimatedEntrance>
              </View>
            </View>

            {/* Primary Action */}
            <View style={[styles.ctaWrap, { paddingHorizontal: horizontalPad }]}>
              <PremiumActionButton
                testID="owner-continue-button"
                label={
                  subview === 'contact'
                    ? t.common.continue
                    : params.returnTo === 'review'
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

      {/* FoSTaC Explanatory Sheet */}
      <Modal
        transparent
        animationType="fade"
        visible={fostacInfoVisible}
        onRequestClose={() => setFostacInfoVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setFostacInfoVisible(false)}
            accessibilityLabel={t.common.cancel}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.infoSheet,
              { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm },
            ]}
          >
            <View style={styles.infoHeader}>
              <View style={styles.infoTitleRow}>
                <FostacCertificateSvg size={24} />
                <Text style={styles.infoTitle}>
                  {t.ownerProfile.fostacInfoTitle}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.common.cancel}
                onPress={() => setFostacInfoVisible(false)}
                style={styles.infoCloseBtn}
              >
                <X size={20} color={BrandPalette.primaryText} strokeWidth={2.2} />
              </Pressable>
            </View>
            <Text style={styles.infoBody}>{t.ownerProfile.fostacInfoBody}</Text>
          </View>
        </View>
      </Modal>

      <ConfirmationDialog
        visible={showDiscardDialog}
        title={t.common.discardChangesTitle}
        message={t.common.discardChangesMessage}
        confirmLabel={t.common.discard}
        cancelLabel={t.common.keepEditing}
        destructive
        onCancel={() => setShowDiscardDialog(false)}
        onConfirm={() => {
          setShowDiscardDialog(false);
          cancelEditing();
          router.replace('/(main)/profile');
        }}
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
    justifyContent: 'space-between',
  },
  headerBlock: {
    paddingTop: Spacing.xs,
    gap: 10,
  },
  stageContainer: {
    width: '100%',
    position: 'relative',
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
    zIndex: 4,
  },
  formStack: {
    gap: 16,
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
    fontSize: 13,
    color: BrandPalette.secondaryText,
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
    minHeight: 50,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  mobileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 135, 95, 0.07)',
  },
  mobileValue: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  addEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: DimensionsToken.minTouchTarget,
    alignSelf: 'flex-start',
    paddingHorizontal: 4,
  },
  addEmailText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: DimensionsToken.minTouchTarget,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.10)',
  },
  checkboxRowChecked: {
    borderColor: 'rgba(0, 135, 95, 0.35)',
    backgroundColor: '#F3FAF6',
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.6,
    borderColor: BrandPalette.emerald,
    backgroundColor: BrandPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: BrandPalette.emerald,
  },
  checkboxLabel: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  questionBlock: {
    gap: 8,
  },
  questionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  questionTitle: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  infoIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 135, 95, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fostacHint: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  mismatchRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
  },
  mismatchText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.warningText,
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
  completionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#EDF6F1',
  },
  completionText: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  ctaWrap: {
    paddingTop: Spacing.lg,
    width: '100%',
  },
  pressedSoft: {
    opacity: 0.72,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 61, 46, 0.42)',
  },
  infoSheet: {
    backgroundColor: BrandPalette.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: 10,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  infoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  infoTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    lineHeight: 24,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  infoCloseBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    borderRadius: 24,
    backgroundColor: '#F4F7F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBody: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 23,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
});

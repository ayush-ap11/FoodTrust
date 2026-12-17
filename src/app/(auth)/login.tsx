import { BlurTargetView } from 'expo-blur';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CircleAlert, Info } from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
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
import { IndiaFlagSvg } from '@/components/illustrations/IndiaFlagSvg';
import { MobileAuthIllustration } from '@/components/illustrations/MobileAuthIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import {
  BrandPalette,
  Colors,
  DimensionsToken,
  FontFamily,
  RefinedTypography,
  Spacing,
} from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { DEMO_PHONE, demoAuthService } from '@/services/auth/DemoAuthService';

function sanitizeIndianPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const normalized =
    digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return normalized.slice(0, 10);
}

export default function LoginScreen() {
  const params = useLocalSearchParams<{ phone?: string }>();
  const initialPhone =
    typeof params.phone === 'string' && params.phone.length > 0
      ? sanitizeIndianPhoneInput(params.phone)
      : DEMO_PHONE;

  const { language, t } = useFoodTrust();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState('');
  const [isFocusedField, setIsFocusedField] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const submittingRef = useRef(false);

  const demoAvailable = demoAuthService.isAvailable();
  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => setIsScreenFocused(false);
    }, [])
  );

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

  const isCompactPhone = height < 680 || width < 340;
  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const illustrationHeight = isKeyboardOpen
    ? isCompactPhone
      ? 72
      : 92
    : Math.round(Math.max(118, Math.min(156, height * 0.19)));

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/language');
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    Keyboard.dismiss();
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (!demoAvailable) {
        setError(t.login.demoDisabledError);
        return;
      }

      const result = await demoAuthService.sendOtp(phone);
      if (!result.success) {
        setError(
          result.errorCode === 'demo_disabled'
            ? t.login.demoDisabledError
            : t.login.invalidPhone
        );
        return;
      }

      setError('');
      router.push({
        pathname: '/(auth)/otp',
        params: { phone },
      });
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
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing.sm },
          ]}
        >
          <View style={styles.innerMax}>
            {/* Top Navigation */}
            <View style={[styles.topBarWrap, { paddingHorizontal: horizontalPad }]}>
              <AuthTopBar
                onBack={handleBack}
                backLabel={t.common.back}
                languageLabel={currentLangLabel}
                onPressLanguage={() => setLangModalVisible(true)}
                languageButtonLabel={t.common.changeLanguage}
                disabled={isSubmitting}
                blurTarget={blurTargetRef}
              />
            </View>

            {/* Layered Visual Stage: BlurTargetView rendered before GlassPanel */}
            <View style={styles.stageContainer}>
              <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
                <View style={styles.heroWrap}>
                  <MobileAuthIllustration
                    height={illustrationHeight}
                    active={isScreenFocused && !isKeyboardOpen}
                  />
                </View>
              </BlurTargetView>

              {/* Frosted Glass Input Panel */}
              <View
                style={[
                  styles.panelOuter,
                  { paddingHorizontal: horizontalPad },
                ]}
              >
                <AnimatedEntrance delay={70} offsetY={12}>
                  <GlassPanel
                    blurTarget={blurTargetRef}
                    blurIntensity={34}
                    borderRadius={26}
                    padding={isCompactPhone ? 18 : 22}
                    shadowStrength="medium"
                  >
                    <View style={styles.panelHeader}>
                      <Text
                        accessibilityRole="header"
                        style={[
                          RefinedTypography.mainHeading,
                          styles.heading,
                          fontScale > 1.2 && { fontSize: 22, lineHeight: 30 },
                        ]}
                      >
                        {t.login.title}
                      </Text>
                      <Text style={styles.supportingText}>
                        {t.login.subtitleShort}
                      </Text>
                    </View>

                    {/* Phone Input Container */}
                    <View
                      style={[
                        styles.inputBox,
                        isFocusedField && styles.inputBoxFocused,
                        Boolean(error) && styles.inputBoxError,
                      ]}
                    >
                      <View style={styles.prefixWrap}>
                        <IndiaFlagSvg width={22} height={15} />
                        <Text style={styles.countryCode}>+91</Text>
                      </View>
                      <View style={styles.verticalDivider} />
                      <TextInput
                        testID="login-phone-input"
                        accessibilityLabel={t.login.phoneLabel}
                        keyboardType="phone-pad"
                        maxLength={12}
                        returnKeyType="done"
                        editable={!isSubmitting}
                        value={phone}
                        placeholder={t.login.phonePlaceholder}
                        placeholderTextColor="#8B9B95"
                        onFocus={() => setIsFocusedField(true)}
                        onBlur={() => setIsFocusedField(false)}
                        onChangeText={(raw) => {
                          setPhone(sanitizeIndianPhoneInput(raw));
                          if (error) setError('');
                        }}
                        onSubmitEditing={() => {
                          void handleSubmit();
                        }}
                        style={styles.textInput}
                      />
                    </View>

                    {/* Contextual Validation Feedback */}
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

                    {/* Lightweight Demo Mode Notice */}
                    {demoAvailable ? (
                      <View style={styles.demoRow}>
                        <Info
                          size={14}
                          color={BrandPalette.secondaryText}
                          strokeWidth={2}
                        />
                        <Text style={styles.demoText}>{t.login.demoCompact}</Text>
                      </View>
                    ) : null}
                  </GlassPanel>
                </AnimatedEntrance>
              </View>
            </View>

            {/* Primary CTA */}
            <View style={[styles.ctaWrap, { paddingHorizontal: horizontalPad }]}>
              <AnimatedEntrance delay={130} offsetY={10}>
                <PremiumActionButton
                  testID="login-continue-button"
                  label={t.login.cta}
                  onPress={handleSubmit}
                  loading={isSubmitting}
                />
              </AnimatedEntrance>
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
    justifyContent: 'space-between',
  },
  topBarWrap: {
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxs,
  },
  stageContainer: {
    width: '100%',
    position: 'relative',
  },
  blurTarget: {
    width: '100%',
  },
  heroWrap: {
    backgroundColor: BrandPalette.white,
    paddingVertical: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelOuter: {
    width: '100%',
    marginTop: Spacing.xs,
    zIndex: 4,
  },
  panelHeader: {
    gap: 4,
    marginBottom: Spacing.md,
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
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: BrandPalette.white,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 35, 30, 0.14)',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputBoxFocused: {
    borderColor: BrandPalette.emerald,
    backgroundColor: '#FCFDFC',
  },
  inputBoxError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorSurface,
  },
  prefixWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  countryCode: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  verticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(23, 35, 30, 0.14)',
  },
  textInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 18,
    color: BrandPalette.primaryText,
    minHeight: 52,
    letterSpacing: 0.8,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.error,
    includeFontPadding: false,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  demoText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  ctaWrap: {
    paddingTop: Spacing.lg,
    width: '100%',
  },
});

import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  CircleCheck,
  KeyRound,
  Pencil,
  RefreshCw,
  Timer,
} from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { OTPInput } from '@/components/forms/OTPInput';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { OtpEnvelopeIllustration } from '@/components/illustrations/OtpEnvelopeIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import {
  BrandPalette,
  DimensionsToken,
  FontFamily,
  RefinedTypography,
  Spacing,
} from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatMessage, SUPPORTED_LANGUAGES } from '@/i18n';
import {
  DEMO_OTP,
  DEMO_PHONE,
  demoAuthService,
} from '@/services/auth/DemoAuthService';

const RESEND_SECONDS = 30;

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
  const secs = String(clamped % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function formatIndianPhone(phone: string): string {
  if (phone.length === 10) {
    return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
  }
  return `+91 ${phone}`;
}

export default function OtpVerificationScreen() {
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone =
    typeof params.phone === 'string' && params.phone.length === 10
      ? params.phone
      : DEMO_PHONE;

  const { language, t, completeAuth } = useFoodTrust();
  const reducedMotion = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);

  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const targetTimestampRef = useRef<number>(0);
  const submittingRef = useRef(false);
  const resendingRef = useRef(false);

  const demoAvailable = demoAuthService.isAvailable();
  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => setIsScreenFocused(false);
    }, [])
  );

  // Accurate countdown across foreground & app background/resume
  useEffect(() => {
    if (!targetTimestampRef.current) {
      targetTimestampRef.current = Date.now() + RESEND_SECONDS * 1000;
    }
    const syncRemaining = () => {
      const remaining = Math.max(
        0,
        Math.ceil((targetTimestampRef.current - Date.now()) / 1000)
      );
      setCountdown(remaining);
    };

    const interval = setInterval(syncRemaining, 1000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncRemaining();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, []);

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
  const horizontalPad = width < 340 ? 14 : DimensionsToken.horizontalPadding;
  const panelPadding = width < 340 ? 12 : isCompactPhone ? 16 : 18;
  const illustrationHeight = isKeyboardOpen
    ? isCompactPhone
      ? 68
      : 86
    : Math.round(Math.max(114, Math.min(148, height * 0.18)));

  const handleBackOrEdit = () => {
    if (isSubmitting || isSuccess) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: '/(auth)/login',
        params: { phone },
      });
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || resendingRef.current || isSubmitting || isSuccess) return;
    resendingRef.current = true;
    setIsResending(true);
    try {
      await demoAuthService.sendOtp(phone);
      targetTimestampRef.current = Date.now() + RESEND_SECONDS * 1000;
      setCountdown(RESEND_SECONDS);
      setOtp('');
      setError('');
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    } finally {
      resendingRef.current = false;
      setIsResending(false);
    }
  };

  const handleVerify = async () => {
    if (submittingRef.current || isSuccess) return;
    Keyboard.dismiss();

    if (otp.trim().length < 6) {
      setError(t.otp.incompleteOtp);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await demoAuthService.verifyOtp(phone, otp);
      if (!result.success || !result.session) {
        setError(
          result.errorCode === 'demo_disabled'
            ? t.login.demoDisabledError
            : formatMessage(t.otp.invalidOtp, { code: DEMO_OTP })
        );
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        return;
      }

      setError('');
      setIsSuccess(true);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      const next = await completeAuth(result.session);
      if (!reducedMotion) {
        await new Promise((resolve) => setTimeout(resolve, 360));
      }

      if (next.hasSavedProfile) {
        router.replace('/(main)/home');
      } else {
        router.replace(`/(onboarding)/${next.resumeStep}`);
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Lightweight SVG ring progress for resend countdown
  const ringSize = 22;
  const ringRadius = 8.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progressRatio = Math.max(0, Math.min(1, countdown / RESEND_SECONDS));
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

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
                onBack={handleBackOrEdit}
                backLabel={t.common.back}
                languageLabel={currentLangLabel}
                onPressLanguage={() => setLangModalVisible(true)}
                languageButtonLabel={t.common.changeLanguage}
                disabled={isSubmitting || isSuccess}
                blurTarget={blurTargetRef}
              />
            </View>

            {/* Layered Visual Stage */}
            <View style={styles.stageContainer}>
              <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
                <View style={styles.heroWrap}>
                  <OtpEnvelopeIllustration
                    height={illustrationHeight}
                    success={isSuccess}
                    active={isScreenFocused && !isKeyboardOpen}
                  />
                </View>
              </BlurTargetView>

              {/* Frosted Glass OTP Panel */}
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
                    padding={panelPadding}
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
                        {t.otp.title}
                      </Text>

                      {/* Compact Phone Number + Edit Action */}
                      <View style={styles.phoneRow}>
                        <Text style={styles.phoneText}>
                          {formatIndianPhone(phone)}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t.otp.changeNumber}
                          disabled={isSubmitting || isSuccess}
                          onPress={handleBackOrEdit}
                          style={({ pressed }) => [
                            styles.editBtn,
                            pressed && styles.editBtnPressed,
                          ]}
                        >
                          <Pencil
                            size={13}
                            color={BrandPalette.emerald}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.editText}>{t.otp.editNumber}</Text>
                        </Pressable>
                      </View>
                    </View>

                    {/* Locked 6-Box OTPInput Component */}
                    <View style={styles.otpContainer}>
                      <OTPInput
                        value={otp}
                        onChange={(nextOtp) => {
                          setOtp(nextOtp.replace(/\D/g, '').slice(0, 6));
                          if (error) setError('');
                        }}
                        disabled={isSubmitting || isSuccess}
                        error={error || undefined}
                      />
                    </View>

                    {/* Demo Code Indicator & Resend Row */}
                    <View style={styles.metaRow}>
                      {demoAvailable ? (
                        <View style={styles.demoChip}>
                          <KeyRound
                            size={13}
                            color={BrandPalette.emerald}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.demoLabel}>
                            {t.otp.demoCodeLabel}
                          </Text>
                          <Text style={styles.demoValue}>{DEMO_OTP}</Text>
                        </View>
                      ) : (
                        <View />
                      )}

                      {countdown > 0 ? (
                        <View style={styles.timerRow}>
                          <View style={styles.ringWrap}>
                            <Svg
                              width={ringSize}
                              height={ringSize}
                              viewBox={`0 0 ${ringSize} ${ringSize}`}
                              accessible={false}
                            >
                              <Circle
                                cx={ringSize / 2}
                                cy={ringSize / 2}
                                r={ringRadius}
                                stroke="rgba(0, 135, 95, 0.18)"
                                strokeWidth="2"
                                fill="none"
                              />
                              <Circle
                                cx={ringSize / 2}
                                cy={ringSize / 2}
                                r={ringRadius}
                                stroke={BrandPalette.emerald}
                                strokeWidth="2"
                                fill="none"
                                strokeDasharray={ringCircumference}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                                rotation="-90"
                                origin={`${ringSize / 2}, ${ringSize / 2}`}
                              />
                            </Svg>
                            <View style={styles.timerIconCenter}>
                              <Timer
                                size={10}
                                color={BrandPalette.emerald}
                                strokeWidth={2.2}
                              />
                            </View>
                          </View>
                          <Text style={styles.timerText}>
                            {formatMessage(t.otp.resendTimer, {
                              time: formatTimer(countdown),
                            })}
                          </Text>
                        </View>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t.otp.resendShort}
                          disabled={isResending || isSubmitting || isSuccess}
                          onPress={() => {
                            void handleResend();
                          }}
                          style={({ pressed }) => [
                            styles.resendBtn,
                            pressed && styles.resendBtnPressed,
                          ]}
                        >
                          <RefreshCw
                            size={14}
                            color={BrandPalette.emerald}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.resendText}>{t.otp.resendShort}</Text>
                        </Pressable>
                      )}
                    </View>

                    {isSuccess ? (
                      <View style={styles.successRow} accessibilityRole="text">
                        <CircleCheck
                          size={16}
                          color={BrandPalette.emerald}
                          strokeWidth={2.3}
                        />
                        <Text style={styles.successText}>
                          {t.otp.verifiedSuccess}
                        </Text>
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
                  testID="otp-verify-button"
                  label={t.otp.verifyCta}
                  onPress={handleVerify}
                  loading={isSubmitting}
                  disabled={isSuccess}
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
    gap: 6,
    marginBottom: Spacing.md,
  },
  heading: {
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  phoneText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 135, 95, 0.09)',
  },
  editBtnPressed: {
    opacity: 0.72,
  },
  editText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  otpContainer: {
    width: '100%',
  },
  metaRow: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  demoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  demoLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  demoValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
  ringWrap: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  timerIconCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: DimensionsToken.minTouchTarget,
    paddingHorizontal: 8,
  },
  resendBtnPressed: {
    opacity: 0.72,
  },
  resendText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  successRow: {
    marginTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  successText: {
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
});

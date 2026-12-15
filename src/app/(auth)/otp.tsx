import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import FoodTrustScreen from '@/features/foodtrustUI/Screen';
import { fromKitLocale, toKitLocale } from '@/features/foodtrustUI/adapter';
import { emptyOwner } from '@/features/foodtrustUI/model';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import { DEMO_OTP, DEMO_PHONE, demoAuthService } from '@/services/auth/DemoAuthService';

const RESEND_SECONDS = 30;

export default function OtpVerificationScreen() {
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone =
    typeof params.phone === 'string' && params.phone.length === 10
      ? params.phone
      : DEMO_PHONE;

  const { language, setLanguage, t, completeAuth } = useFoodTrust();
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [error, setError] = useState('');
  const [langModalVisible, setLangModalVisible] = useState(false);

  const demoAvailable = demoAuthService.isAvailable();

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  return (
    <>
      <FoodTrustScreen
        stage="code"
        locale={toKitLocale(language)}
        setLocale={(locale) => {
          void setLanguage(fromKitLocale(locale));
        }}
        chooseLanguage={() => setLangModalVisible(true)}
        phone={phone}
        setPhone={() => {}}
        owner={emptyOwner}
        patch={() => {}}
        demoCode={demoAvailable ? DEMO_OTP : undefined}
        error={error}
        seconds={countdown}
        back={() => router.back()}
        changeNumber={() => router.back()}
        resend={async () => {
          if (countdown > 0) return;
          await demoAuthService.sendOtp(phone);
          setCountdown(RESEND_SECONDS);
          setError('');
        }}
        next={async (code) => {
          const result = await demoAuthService.verifyOtp(phone, code);
          if (!result.success || !result.session) {
            setError(
              result.errorCode === 'demo_disabled'
                ? t.login.demoDisabledError
                : formatMessage(t.otp.invalidOtp, { code: DEMO_OTP })
            );
            return;
          }
          setError('');
          const next = await completeAuth(result.session);
          if (next.hasSavedProfile) {
            router.replace('/(main)/home');
          } else {
            router.replace(`/(onboarding)/${next.resumeStep}`);
          }
        }}
      />
      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />
    </>
  );
}

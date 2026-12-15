import { router } from 'expo-router';
import React, { useState } from 'react';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import FoodTrustScreen from '@/features/foodtrustUI/Screen';
import { fromKitLocale, toKitLocale } from '@/features/foodtrustUI/adapter';
import { emptyOwner } from '@/features/foodtrustUI/model';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { DEMO_OTP, DEMO_PHONE, demoAuthService } from '@/services/auth/DemoAuthService';

export default function LoginScreen() {
  const { language, setLanguage, t } = useFoodTrust();
  const [phone, setPhone] = useState(DEMO_PHONE);
  const [error, setError] = useState('');
  const [langModalVisible, setLangModalVisible] = useState(false);

  const demoAvailable = demoAuthService.isAvailable();

  return (
    <>
      <FoodTrustScreen
        stage="phone"
        locale={toKitLocale(language)}
        setLocale={(locale) => {
          void setLanguage(fromKitLocale(locale));
        }}
        chooseLanguage={() => setLangModalVisible(true)}
        phone={phone}
        setPhone={(nextPhone) => {
          setPhone(nextPhone);
          if (error) setError('');
        }}
        owner={emptyOwner}
        patch={() => {}}
        demoCode={demoAvailable ? DEMO_OTP : undefined}
        error={error}
        seconds={0}
        back={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(auth)/language');
          }
        }}
        changeNumber={() => {}}
        resend={async () => {}}
        next={async () => {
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
        }}
      />
      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />
    </>
  );
}

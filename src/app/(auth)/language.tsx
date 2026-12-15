import { router } from 'expo-router';
import React, { useState } from 'react';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import FoodTrustScreen from '@/features/foodtrustUI/Screen';
import { fromKitLocale, toKitLocale } from '@/features/foodtrustUI/adapter';
import { emptyOwner } from '@/features/foodtrustUI/model';
import { useFoodTrust } from '@/hooks/useFoodTrust';

export default function LanguageSelectionScreen() {
  const { language, setLanguage } = useFoodTrust();
  const [langModalVisible, setLangModalVisible] = useState(false);

  return (
    <>
      <FoodTrustScreen
        stage="language"
        locale={toKitLocale(language)}
        setLocale={(locale) => {
          void setLanguage(fromKitLocale(locale));
        }}
        chooseLanguage={() => setLangModalVisible(true)}
        phone=""
        setPhone={() => {}}
        owner={emptyOwner}
        patch={() => {}}
        back={() => {}}
        changeNumber={() => {}}
        resend={async () => {}}
        seconds={0}
        next={async () => {
          await setLanguage(language);
          router.push('/(auth)/login');
        }}
      />
      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />
    </>
  );
}

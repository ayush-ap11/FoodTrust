import React, { useState } from 'react';
import { Link } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { LanguagePickerModal } from './LanguagePickerModal';

export function LanguageSwitcher() {
  const { language } = useFoodTrust();
  const [visible, setVisible] = useState(false);

  const currentLabel =
    SUPPORTED_LANGUAGES.find((item) => item.code === language)?.nativeLabel ?? 'English';

  return (
    <>
      <Link label={`${currentLabel}  ⌄`} press={() => setVisible(true)} />
      <LanguagePickerModal visible={visible} onClose={() => setVisible(false)} />
    </>
  );
}

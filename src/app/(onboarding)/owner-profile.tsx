import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import FoodTrustScreen from '@/features/foodtrustUI/Screen';
import {
  fromKitLocale,
  fromKitOwnerPatch,
  toKitLocale,
  toKitOwner,
} from '@/features/foodtrustUI/adapter';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import { DEMO_OTP, demoAuthService } from '@/services/auth/DemoAuthService';
import {
  isValidEmailOptional,
  isValidPersonName,
  validateOwnerProfile,
} from '@/utils/validation';

export default function OwnerProfileScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const {
    t,
    language,
    setLanguage,
    draft,
    session,
    isEditMode,
    updateDraftProfile,
    setDraftStep,
    setOwnerSubview,
    cancelEditing,
  } = useFoodTrust();

  const [subview, setSubview] = useState<'contact' | 'work'>(
    draft?.ownerSubview ?? 'contact'
  );
  const [error, setError] = useState('');
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);

  const owner = draft?.profile.owner ?? {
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

  const handleBack = useCallback(() => {
    setError('');
    if (subview === 'work') {
      setSubview('contact');
      setOwnerSubview('contact');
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
  }, [isEditMode, setOwnerSubview, subview]);

  const savedSubview = draft?.ownerSubview;

  useFocusEffect(
    useCallback(() => {
      setDraftStep('owner-profile');
      if (savedSubview) {
        setSubview(savedSubview);
      }

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack, savedSubview, setDraftStep])
  );

  return (
    <>
      <FoodTrustScreen
        stage={subview}
        locale={toKitLocale(language)}
        setLocale={(locale) => {
          void setLanguage(fromKitLocale(locale));
        }}
        chooseLanguage={() => setLangModalVisible(true)}
        phone={owner.mobileNumber}
        setPhone={() => {}}
        owner={toKitOwner(owner)}
        demoCode={demoAuthService.isAvailable() ? DEMO_OTP : undefined}
        stepLabel={formatMessage(t.common.stepOf, { current: 1, total: 6 })}
        error={error}
        seconds={0}
        patch={(kitPatch) => {
          if (error) setError('');
          const domainPatch = fromKitOwnerPatch(kitPatch);
          updateDraftProfile(
            (prev) => ({
              ...prev,
              owner: { ...prev.owner, ...domainPatch },
            }),
            'owner-profile'
          );
        }}
        back={handleBack}
        changeNumber={() => {}}
        resend={async () => {}}
        next={async () => {
          if (subview === 'contact') {
            if (!isValidPersonName(owner.fullName)) {
              setError(t.ownerProfile.errors.fullName);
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
            setOwnerSubview('work');
            setSubview('work');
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

          setError('');
          if (params.returnTo === 'review') {
            router.replace('/(onboarding)/profile-review');
          } else {
            router.push('/(onboarding)/business-profile');
          }
        }}
      />

      <LanguagePickerModal
        visible={langModalVisible}
        onClose={() => setLangModalVisible(false)}
      />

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
    </>
  );
}

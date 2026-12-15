import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Clock } from 'lucide-react-native';
import React, { useCallback } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { DocumentUploadField } from '@/components/documents/DocumentUploadField';
import { DatePickerField } from '@/components/forms/DatePickerField';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { Choices } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';

const APPLIED_CATEGORIES = [
  'FSSAI_REGISTRATION',
  'FSSAI_STATE',
  'FSSAI_CENTRAL',
  'STREET_VENDOR',
] as const;

export default function ApplicationDetailsScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, savedProfile, registration, ensureRegistrationRecord, updateRegistration } =
    useFoodTrust();

  const record = registration ?? ensureRegistrationRecord();
  const appData = record.applicationPending;

  useFocusEffect(
    useCallback(() => {
      void updateRegistration(
        (prev) => ({ ...prev, lastStep: 'application-details' }),
        'application-details'
      );
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [updateRegistration])
  );

  function patchApp(patch: Partial<typeof appData>) {
    void updateRegistration(
      (prev) => ({
        ...prev,
        applicationPending: { ...prev.applicationPending, ...patch },
      }),
      'application-details'
    );
  }

  function handleContinue() {
    Keyboard.dismiss();
    if (params.returnTo === 'review') {
      router.replace('/(registration)/document-review');
      return;
    }

    const hasFostacYes =
      savedProfile?.owner.fostacCertified === 'yes' ||
      savedProfile?.owner.foodSafetyTraining === 'yes';

    if (hasFostacYes) {
      router.push('/(registration)/training-certificate');
    } else {
      router.push('/(registration)/document-review');
    }
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.registration.applicationScreen.title}
          subtitle={t.registration.applicationScreen.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.common.back,
            onPress: () => router.back(),
          }}
          primaryAction={{
            label: appData.documentId
              ? t.common.continue
              : t.registration.applicationScreen.skipCta,
            onPress: handleContinue,
          }}
        />
      }
    >
      <View style={styles.statusBanner}>
        <Clock size={18} color={Colors.warningText} strokeWidth={2.2} />
        <AppText variant="bodyMedium" color={Colors.warningText}>
          {t.registration.applicationScreen.statusBanner}
        </AppText>
      </View>

      <AppInput
        label={t.registration.applicationScreen.refLabel}
        placeholder={t.registration.applicationScreen.refPlaceholder}
        optionalLabel={t.common.optional}
        value={appData.applicationRefNumber}
        maxLength={60}
        onChangeText={(text) => patchApp({ applicationRefNumber: text })}
      />

      <DatePickerField
        label={t.registration.applicationScreen.dateLabel}
        placeholder={t.registration.applicationScreen.datePlaceholder}
        optionalLabel={t.common.optional}
        value={appData.applicationDate}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        onChange={(applicationDate) => patchApp({ applicationDate })}
      />

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.registration.applicationScreen.categoryLabel}
        </AppText>
        <Choices
          label={t.registration.applicationScreen.categoryLabel}
          list={APPLIED_CATEGORIES.map((c) => t.registration.statusScreen.types[c].title)}
          selected={APPLIED_CATEGORIES.indexOf(
            appData.applicationCategory as (typeof APPLIED_CATEGORIES)[number]
          )}
          onSelect={(idx) => {
            const cat = APPLIED_CATEGORIES[idx];
            if (cat) patchApp({ applicationCategory: cat });
          }}
        />
      </View>

      <DocumentUploadField
        label={t.registration.applicationScreen.documentLabel}
        category="application_acknowledgement"
        profileId={record.profileId}
        businessId={record.businessId}
        documentId={appData.documentId}
        onChangeDocumentId={(documentId) => patchApp({ documentId })}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.warningSurface,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  section: {
    gap: Spacing.xs,
  },
});

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { DocumentUploadField } from '@/components/documents/DocumentUploadField';
import { DatePickerField } from '@/components/forms/DatePickerField';
import { RegistrationIllustration } from '@/components/illustrations/RegistrationIllustration';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Spacing } from '@/constants/tokens';
import { Choices } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';

export default function TrainingCertificateScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, registration, ensureRegistrationRecord, updateRegistration } =
    useFoodTrust();

  const record = registration ?? ensureRegistrationRecord();
  const training = record.fostacTraining;

  useFocusEffect(
    useCallback(() => {
      void updateRegistration(
        (prev) => ({ ...prev, lastStep: 'training-certificate' }),
        'training-certificate'
      );
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [updateRegistration])
  );

  function patchTraining(patch: Partial<typeof training>) {
    void updateRegistration(
      (prev) => ({
        ...prev,
        fostacTraining: { ...prev.fostacTraining, ...patch },
      }),
      'training-certificate'
    );
  }

  const selectedChoice =
    training.wantsToAddCertificate === true
      ? 0
      : training.wantsToAddCertificate === false
      ? 1
      : -1;

  function handleContinue() {
    Keyboard.dismiss();
    if (params.returnTo === 'review') {
      router.replace('/(registration)/document-review');
      return;
    }
    router.push('/(registration)/document-review');
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.registration.trainingScreen.title}
          subtitle={t.registration.trainingScreen.subtitle}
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
            label: t.common.continue,
            onPress: handleContinue,
          }}
        />
      }
    >
      <View style={styles.heroRow}>
        <RegistrationIllustration variant="training" />
        <AppText variant="bodyMedium" style={styles.question}>
          {t.registration.trainingScreen.question}
        </AppText>
      </View>

      <Choices
        label={t.registration.trainingScreen.question}
        list={[
          t.registration.trainingScreen.uploadChoice,
          t.registration.trainingScreen.laterChoice,
        ]}
        selected={selectedChoice}
        onSelect={(idx) => patchTraining({ wantsToAddCertificate: idx === 0 })}
      />

      {training.wantsToAddCertificate === true ? (
        <View style={styles.fields}>
          <AppInput
            label={t.registration.trainingScreen.holderLabel}
            placeholder={t.registration.trainingScreen.holderPlaceholder}
            optionalLabel={t.common.optional}
            value={training.holderName}
            maxLength={80}
            onChangeText={(text) => patchTraining({ holderName: text })}
          />

          <AppInput
            label={t.registration.trainingScreen.certNumberLabel}
            placeholder={t.registration.trainingScreen.certNumberPlaceholder}
            optionalLabel={t.common.optional}
            value={training.certificateNumber}
            maxLength={50}
            onChangeText={(text) => patchTraining({ certificateNumber: text })}
          />

          <AppInput
            label={t.registration.trainingScreen.programmeLabel}
            placeholder={t.registration.trainingScreen.programmePlaceholder}
            optionalLabel={t.common.optional}
            value={training.trainingProgramme}
            maxLength={80}
            onChangeText={(text) => patchTraining({ trainingProgramme: text })}
          />

          <AppInput
            label={t.registration.trainingScreen.orgLabel}
            placeholder={t.registration.trainingScreen.orgPlaceholder}
            optionalLabel={t.common.optional}
            value={training.issuingOrganisation}
            maxLength={80}
            onChangeText={(text) => patchTraining({ issuingOrganisation: text })}
          />

          <DatePickerField
            label={t.registration.trainingScreen.completionDateLabel}
            placeholder={t.registration.trainingScreen.completionDatePlaceholder}
            optionalLabel={t.common.optional}
            value={training.completionDate}
            confirmLabel={t.common.confirm}
            cancelLabel={t.common.cancel}
            onChange={(completionDate) => patchTraining({ completionDate })}
          />

          <DatePickerField
            label={t.registration.trainingScreen.validityDateLabel}
            placeholder={t.registration.trainingScreen.validityDatePlaceholder}
            optionalLabel={t.common.optional}
            value={training.validityDate}
            maxYear={new Date().getFullYear() + 15}
            confirmLabel={t.common.confirm}
            cancelLabel={t.common.cancel}
            onChange={(validityDate) => patchTraining({ validityDate })}
          />

          <DocumentUploadField
            label={t.registration.trainingScreen.documentLabel}
            category="fostac_certificate"
            profileId={record.profileId}
            businessId={record.businessId}
            documentId={training.documentId}
            onChangeDocumentId={(documentId) => patchTraining({ documentId })}
          />
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  question: {
    flex: 1,
  },
  fields: {
    gap: Spacing.md,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  col: {
    flex: 1,
  },
});

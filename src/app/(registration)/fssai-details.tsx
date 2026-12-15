import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, ExternalLink } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Keyboard, Linking, Pressable, StyleSheet, View } from 'react-native';
import { DocumentUploadField } from '@/components/documents/DocumentUploadField';
import { DatePickerField } from '@/components/forms/DatePickerField';
import { RegistrationIllustration } from '@/components/illustrations/RegistrationIllustration';
import { AnimatedSegmentedControl } from '@/components/ui/AnimatedSegmentedControl';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { FOSCOS_PORTAL_URL } from '@/constants/regulatory';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { Choices } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { invalidateVerificationOnEdit } from '@/services/verification/VerificationService';
import type { OfficialRegistrationStatus, ValidityType } from '@/types/registration';
import {
  formatFssaiGrouped,
  isValidFssaiNumber,
  normalizeFssaiNumber,
  validateFssaiDetails,
} from '@/utils/registrationValidation';

const LICENCE_CATEGORIES = [
  'FSSAI_REGISTRATION',
  'FSSAI_STATE',
  'FSSAI_CENTRAL',
] as const;

const OFFICIAL_STATUSES: OfficialRegistrationStatus[] = [
  'active',
  'suspended',
  'cancelled_or_surrendered',
  'unknown',
];

export default function FssaiDetailsScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, savedProfile, registration, ensureRegistrationRecord, updateRegistration } =
    useFoodTrust();

  const record = registration ?? ensureRegistrationRecord();
  const fssai = record.fssai;
  const [submitted, setSubmitted] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void updateRegistration((prev) => ({ ...prev, lastStep: 'fssai-details' }), 'fssai-details');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [updateRegistration])
  );

  const errors = submitted ? validateFssaiDetails(fssai) : {};
  const isNumberValid = isValidFssaiNumber(fssai.fssaiNumber);

  function patchFssai(patch: Partial<typeof fssai>) {
    void updateRegistration(
      (prev) => ({
        ...prev,
        verificationStatus: invalidateVerificationOnEdit(prev.verificationStatus),
        fssai: { ...prev.fssai, ...patch },
      }),
      'fssai-details'
    );
  }

  async function openFoscos() {
    setPortalError(null);
    try {
      const supported = await Linking.canOpenURL(FOSCOS_PORTAL_URL);
      if (!supported) {
        setPortalError(t.registration.foscosError);
        return;
      }
      await Linking.openURL(FOSCOS_PORTAL_URL);
    } catch {
      setPortalError(t.registration.foscosError);
    }
  }

  function handleContinue() {
    Keyboard.dismiss();
    setSubmitted(true);
    const validation = validateFssaiDetails(fssai);
    if (Object.keys(validation).length > 0) return;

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
          title={t.registration.fssaiScreen.title}
          subtitle={t.registration.fssaiScreen.subtitle}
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
      <View style={styles.topRow}>
        <RegistrationIllustration variant="fssai" />
        <Pressable
          accessibilityRole="link"
          onPress={() => void openFoscos()}
          style={({ pressed }) => [styles.foscosBtn, pressed && styles.pressed]}
        >
          <ExternalLink size={15} color={Colors.emerald} strokeWidth={2.2} />
          <AppText variant="caption" color={Colors.emerald}>
            {t.registration.checkOnFoscos}
          </AppText>
        </Pressable>
      </View>

      <ErrorMessage message={portalError} />

      <View style={styles.fieldGroup}>
        <AppInput
          label={t.registration.fssaiScreen.numberLabel}
          placeholder={t.registration.fssaiScreen.numberPlaceholder}
          required
          keyboardType="number-pad"
          value={formatFssaiGrouped(fssai.fssaiNumber)}
          maxLength={17}
          onChangeText={(raw) => patchFssai({ fssaiNumber: normalizeFssaiNumber(raw) })}
          error={errors.fssaiNumber ? t.registration.fssaiScreen.numberError : null}
        />
        {isNumberValid ? (
          <View style={styles.validHint}>
            <CheckCircle2 size={15} color={Colors.emerald} strokeWidth={2.2} />
            <AppText variant="caption" color={Colors.emerald} style={styles.validHintText}>
              {t.registration.fssaiScreen.numberValidHint}
            </AppText>
          </View>
        ) : null}
      </View>

      <AppInput
        label={t.registration.fssaiScreen.businessNameLabel}
        placeholder={t.registration.fssaiScreen.businessNamePlaceholder}
        required
        value={fssai.registeredBusinessName}
        maxLength={100}
        onChangeText={(text) => patchFssai({ registeredBusinessName: text })}
        error={
          errors.registeredBusinessName
            ? t.registration.fssaiScreen.businessNameError
            : null
        }
      />

      <AppInput
        label={t.registration.fssaiScreen.addressLabel}
        placeholder={t.registration.fssaiScreen.addressPlaceholder}
        required
        multiline
        numberOfLines={2}
        value={fssai.registeredPremisesAddress}
        maxLength={220}
        onChangeText={(text) => patchFssai({ registeredPremisesAddress: text })}
        error={
          errors.registeredPremisesAddress
            ? t.registration.fssaiScreen.addressError
            : null
        }
      />

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.registration.fssaiScreen.categoryLabel}
        </AppText>
        <Choices
          label={t.registration.fssaiScreen.categoryLabel}
          list={LICENCE_CATEGORIES.map((c) => t.registration.statusScreen.types[c].title)}
          selected={LICENCE_CATEGORIES.indexOf(
            (fssai.licenceCategory || record.registrationType) as (typeof LICENCE_CATEGORIES)[number]
          )}
          onSelect={(idx) => {
            const cat = LICENCE_CATEGORIES[idx];
            if (cat) patchFssai({ licenceCategory: cat });
          }}
        />
      </View>

      <DatePickerField
        label={t.registration.fssaiScreen.issueDateLabel}
        placeholder={t.registration.fssaiScreen.issueDatePlaceholder}
        optionalLabel={t.common.optional}
        value={fssai.issueDate}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        onChange={(issueDate) => patchFssai({ issueDate })}
      />

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.registration.fssaiScreen.validityLabel}
        </AppText>
        <AnimatedSegmentedControl<ValidityType>
          options={[
            { value: 'perpetual', label: t.registration.fssaiScreen.validityTypes.perpetual },
            { value: 'dated', label: t.registration.fssaiScreen.validityTypes.dated },
            { value: 'unknown', label: t.registration.fssaiScreen.validityTypes.unknown },
          ]}
          value={fssai.validityType}
          onChange={(validityType) => patchFssai({ validityType })}
        />
        {fssai.validityType === 'dated' ? (
          <DatePickerField
            label={t.registration.fssaiScreen.validityDateLabel}
            placeholder={t.registration.fssaiScreen.validityDatePlaceholder}
            optionalLabel={t.common.optional}
            value={fssai.validityDate}
            maxYear={new Date().getFullYear() + 15}
            confirmLabel={t.common.confirm}
            cancelLabel={t.common.cancel}
            onChange={(validityDate) => patchFssai({ validityDate })}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.registration.fssaiScreen.officialStatusLabel}
        </AppText>
        <Choices
          label={t.registration.fssaiScreen.officialStatusLabel}
          list={OFFICIAL_STATUSES.map((s) => t.registration.fssaiScreen.officialStatuses[s])}
          selected={OFFICIAL_STATUSES.indexOf(fssai.officialStatus)}
          onSelect={(idx) => {
            const st = OFFICIAL_STATUSES[idx];
            if (st) patchFssai({ officialStatus: st });
          }}
        />
      </View>

      <DocumentUploadField
        label={t.registration.fssaiScreen.documentLabel}
        category="fssai_certificate"
        profileId={record.profileId}
        businessId={record.businessId}
        documentId={fssai.documentId}
        onChangeDocumentId={(documentId) => patchFssai({ documentId })}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  foscosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softMint,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pressed: {
    opacity: 0.8,
  },
  fieldGroup: {
    gap: 6,
  },
  validHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  validHintText: {
    flex: 1,
  },
  section: {
    gap: Spacing.xs,
  },
});

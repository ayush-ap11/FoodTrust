import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Info } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { DocumentUploadField } from '@/components/documents/DocumentUploadField';
import { DatePickerField } from '@/components/forms/DatePickerField';
import { RegistrationIllustration } from '@/components/illustrations/RegistrationIllustration';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SearchableDropdown } from '@/components/ui/SearchableDropdown';
import { INDIAN_STATES_AND_UTS } from '@/constants/indianStates';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { invalidateVerificationOnEdit } from '@/services/verification/VerificationService';
import { validateStreetVendorDetails } from '@/utils/registrationValidation';

export default function StreetVendorDetailsScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, savedProfile, registration, ensureRegistrationRecord, updateRegistration } =
    useFoodTrust();

  const record = registration ?? ensureRegistrationRecord();
  const sv = record.streetVendor;
  const [submitted, setSubmitted] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void updateRegistration(
        (prev) => ({ ...prev, lastStep: 'street-vendor-details' }),
        'street-vendor-details'
      );
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [updateRegistration])
  );

  const stateOptions = useMemo(
    () =>
      INDIAN_STATES_AND_UTS.map((s) => ({
        value: s.name,
        label: s.name,
        subtitle: s.type === 'ut' ? 'Union Territory' : 'State',
      })),
    []
  );

  const errors = submitted ? validateStreetVendorDetails(sv) : {};

  function patchSv(patch: Partial<typeof sv>) {
    void updateRegistration(
      (prev) => ({
        ...prev,
        verificationStatus: invalidateVerificationOnEdit(prev.verificationStatus),
        streetVendor: { ...prev.streetVendor, ...patch },
      }),
      'street-vendor-details'
    );
  }

  function handleContinue() {
    Keyboard.dismiss();
    setSubmitted(true);
    const validation = validateStreetVendorDetails(sv);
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
          title={t.registration.streetVendorScreen.title}
          subtitle={t.registration.streetVendorScreen.subtitle}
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
        <RegistrationIllustration variant="street_vendor" />
        <View style={styles.noteBox}>
          <Info size={16} color={Colors.emerald} strokeWidth={2} />
          <AppText variant="caption" color={Colors.textSecondary} style={styles.noteText}>
            {t.registration.streetVendorScreen.deemedNote}
          </AppText>
        </View>
      </View>

      <AppInput
        label={t.registration.streetVendorScreen.covLabel}
        placeholder={t.registration.streetVendorScreen.covPlaceholder}
        optionalLabel={t.common.optional}
        value={sv.covNumber}
        maxLength={50}
        onChangeText={(text) => patchSv({ covNumber: text })}
      />

      <AppInput
        label={t.registration.streetVendorScreen.authorityLabel}
        placeholder={t.registration.streetVendorScreen.authorityPlaceholder}
        required
        value={sv.issuingAuthority || sv.localAuthorityName}
        maxLength={100}
        onChangeText={(text) =>
          patchSv({ issuingAuthority: text, localAuthorityName: text })
        }
        error={
          errors.issuingAuthority
            ? t.registration.streetVendorScreen.authorityError
            : null
        }
      />

      <AppInput
        label={t.registration.streetVendorScreen.tvcLabel}
        placeholder={t.registration.streetVendorScreen.tvcPlaceholder}
        optionalLabel={t.common.optional}
        value={sv.townVendingCommittee}
        maxLength={100}
        onChangeText={(text) => patchSv({ townVendingCommittee: text })}
      />

      <SearchableDropdown
        label={t.registration.streetVendorScreen.stateLabel}
        placeholder={t.registration.streetVendorScreen.statePlaceholder}
        searchPlaceholder={t.common.search}
        emptyText={t.common.noResults}
        required
        options={stateOptions}
        value={sv.issuingState}
        onSelect={(issuingState) => patchSv({ issuingState })}
        error={errors.issuingState ? t.registration.streetVendorScreen.stateError : null}
      />

      <DatePickerField
        label={t.registration.streetVendorScreen.issueDateLabel}
        placeholder={t.registration.streetVendorScreen.issueDatePlaceholder}
        optionalLabel={t.common.optional}
        value={sv.issueDate}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        onChange={(issueDate) => patchSv({ issueDate })}
      />

      <DocumentUploadField
        label={t.registration.streetVendorScreen.documentLabel}
        category="street_vendor_certificate"
        profileId={record.profileId}
        businessId={record.businessId}
        documentId={sv.documentId}
        onChangeDocumentId={(documentId) => patchSv({ documentId })}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  noteBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: Spacing.sm,
  },
  noteText: {
    flex: 1,
  },
});

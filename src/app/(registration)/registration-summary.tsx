import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';
import { Pencil, Trash2 } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { DocumentSummaryCard } from '@/components/documents/DocumentSummaryCard';
import { RegistrationIllustration } from '@/components/illustrations/RegistrationIllustration';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { isFssaiRegistrationType } from '@/constants/regulatory';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { maskIdentifier } from '@/utils/registrationValidation';

export default function RegistrationSummaryScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'profile');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const { t, savedProfile, registration, deleteRegistrationAndDocs } = useFoodTrust();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace(returnRoute);
        return true;
      });
      return () => sub.remove();
    }, [returnRoute])
  );

  if (!registration) {
    return null;
  }

  const L = t.registration.reviewScreen.labels;
  const rawId = isFssaiRegistrationType(registration.registrationType)
    ? registration.fssai.fssaiNumber
    : registration.registrationType === 'STREET_VENDOR'
    ? registration.streetVendor.covNumber
    : registration.applicationPending.applicationRefNumber;

  const mainDocId = isFssaiRegistrationType(registration.registrationType)
    ? registration.fssai.documentId
    : registration.registrationType === 'STREET_VENDOR'
    ? registration.streetVendor.documentId
    : registration.registrationType === 'APPLICATION_PENDING'
    ? registration.applicationPending.documentId
    : null;

  const issueDate = isFssaiRegistrationType(registration.registrationType)
    ? registration.fssai.issueDate
    : registration.registrationType === 'STREET_VENDOR'
    ? registration.streetVendor.issueDate
    : registration.applicationPending.applicationDate;

  async function handleRemove() {
    setRemoving(true);
    try {
      await deleteRegistrationAndDocs();
      setConfirmRemove(false);
      router.replace(returnRoute);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.registration.reviewScreen.savedTitle}
          subtitle={t.registration.reviewScreen.savedSubtitle}
          backLabel={t.common.back}
          onBack={() => router.replace(returnRoute)}
        />
      }
    >
      <RegistrationIllustration variant="complete" />

      <View style={styles.group}>
        <View style={styles.row}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {L.businessReg}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {registration.registrationType
              ? t.registration.statusScreen.types[registration.registrationType].title
              : t.registration.statuses.NOT_PROVIDED}
          </AppText>
        </View>

        {rawId ? (
          <View style={[styles.row, styles.rowBorder]}>
            <AppText variant="caption" color={Colors.textSecondary}>
              {L.maskedNumber}
            </AppText>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {maskIdentifier(rawId)}
            </AppText>
          </View>
        ) : null}

        <View style={[styles.row, styles.rowBorder]}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {L.businessName}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {(isFssaiRegistrationType(registration.registrationType)
              ? registration.fssai.registeredBusinessName
              : savedProfile?.business.businessName) || t.profileReview.labels.notProvided}
          </AppText>
        </View>

        {issueDate ? (
          <View style={[styles.row, styles.rowBorder]}>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.registration.fssaiScreen.issueDateLabel}
            </AppText>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {issueDate}
            </AppText>
          </View>
        ) : null}

        <View style={[styles.row, styles.rowBorder]}>
          <DocumentSummaryCard
            label={L.docStatus}
            documentId={mainDocId}
            onEditPress={() => router.push('/(registration)/registration-status')}
          />
        </View>

        {registration.fostacTraining.documentId ||
        registration.fostacTraining.wantsToAddCertificate !== null ? (
          <View style={[styles.row, styles.rowBorder]}>
            <DocumentSummaryCard
              label={L.trainingStatus}
              documentId={registration.fostacTraining.documentId}
              onEditPress={() => router.push('/(registration)/training-certificate')}
            />
          </View>
        ) : null}

        <View style={[styles.row, styles.rowBorder]}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {L.lastUpdated}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {new Date(registration.updatedAt).toLocaleDateString()}
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton
          label={t.premises.entryButton}
          onPress={() =>
            router.replace({
              pathname: '/(premises)/premises-introduction',
              params: { returnTo: returnOrigin },
            })
          }
        />

        <AppButton
          label={t.registration.reviewScreen.backToProfile}
          variant="outline"
          onPress={() => router.replace(returnRoute)}
        />

        <AppButton
          label={t.common.edit}
          variant="outline"
          leftIcon={<Pencil size={16} color={Colors.emerald} strokeWidth={2.2} />}
          onPress={() =>
            router.push({
              pathname: '/(registration)/registration-status',
              params: { returnTo: returnOrigin },
            })
          }
        />

        <AppButton
          label={t.registration.reviewScreen.removeRegistration}
          variant="danger"
          leftIcon={<Trash2 size={16} color={Colors.error} strokeWidth={2.2} />}
          onPress={() => setConfirmRemove(true)}
        />
      </View>

      <ConfirmationDialog
        visible={confirmRemove}
        title={t.registration.reviewScreen.removeTitle}
        message={t.registration.reviewScreen.removeMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        destructive
        loading={removing}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => void handleRemove()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: 3,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  actions: {
    gap: Spacing.sm,
  },
});

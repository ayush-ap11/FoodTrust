import { router, useFocusEffect } from 'expo-router';
import { Check, Edit3, ExternalLink, Info } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Linking, Pressable, StyleSheet, View } from 'react-native';
import { DocumentSummaryCard } from '@/components/documents/DocumentSummaryCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { FOSCOS_PORTAL_URL, isFssaiRegistrationType } from '@/constants/regulatory';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import type { RegistrationStepKey } from '@/types/registration';
import {
  computeRegistrationVerificationStatus,
  maskIdentifier,
} from '@/utils/registrationValidation';

export default function DocumentReviewScreen() {
  const { t, savedProfile, registration, ensureRegistrationRecord, updateRegistration } =
    useFoodTrust();

  const record = registration ?? ensureRegistrationRecord();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void updateRegistration(
        (prev) => ({ ...prev, lastStep: 'document-review' }),
        'document-review'
      );
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [updateRegistration])
  );

  const isUnregistered =
    record.registrationType === 'NOT_REGISTERED' ||
    record.registrationType === 'UNKNOWN';

  const mainDocId = isFssaiRegistrationType(record.registrationType)
    ? record.fssai.documentId
    : record.registrationType === 'STREET_VENDOR'
    ? record.streetVendor.documentId
    : record.registrationType === 'APPLICATION_PENDING'
    ? record.applicationPending.documentId
    : null;

  const hasFostacYes =
    savedProfile?.owner.fostacCertified === 'yes' ||
    savedProfile?.owner.foodSafetyTraining === 'yes';

  const editStep: RegistrationStepKey = isFssaiRegistrationType(record.registrationType)
    ? 'fssai-details'
    : record.registrationType === 'STREET_VENDOR'
    ? 'street-vendor-details'
    : record.registrationType === 'APPLICATION_PENDING'
    ? 'application-details'
    : 'registration-status';

  const rawId = isFssaiRegistrationType(record.registrationType)
    ? record.fssai.fssaiNumber
    : record.registrationType === 'STREET_VENDOR'
    ? record.streetVendor.covNumber
    : record.applicationPending.applicationRefNumber;

  const businessName = isFssaiRegistrationType(record.registrationType)
    ? record.fssai.registeredBusinessName
    : savedProfile?.business.businessName ?? '';

  const issueDate = isFssaiRegistrationType(record.registrationType)
    ? record.fssai.issueDate
    : record.registrationType === 'STREET_VENDOR'
    ? record.streetVendor.issueDate
    : record.applicationPending.applicationDate;

  async function openFoscos() {
    setError(null);
    try {
      await Linking.openURL(FOSCOS_PORTAL_URL);
    } catch {
      setError(t.registration.foscosError);
    }
  }

  async function handleSave() {
    if (saving) return;
    if (!isUnregistered && !record.accuracyConfirmed) {
      setError(t.registration.reviewScreen.confirmError);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const nextStatus = computeRegistrationVerificationStatus(record, Boolean(mainDocId));
      await updateRegistration(
        (prev) => ({
          ...prev,
          verificationStatus: nextStatus,
          completedAt: new Date().toISOString(),
          lastStep: 'registration-summary',
        }),
        'registration-summary'
      );
      if (isUnregistered) {
        router.replace('/(premises)/premises-introduction');
      } else {
        router.replace('/(registration)/registration-summary');
      }
    } finally {
      setSaving(false);
    }
  }

  const L = t.registration.reviewScreen.labels;

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={
            isUnregistered
              ? t.registration.unregisteredScreen.title
              : t.registration.reviewScreen.title
          }
          subtitle={
            isUnregistered
              ? undefined
              : t.registration.reviewScreen.subtitle
          }
          backLabel={t.common.back}
          onBack={() => router.back()}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.common.back,
            disabled: saving,
            onPress: () => router.back(),
          }}
          primaryAction={{
            label: isUnregistered
              ? t.registration.unregisteredScreen.continueCta
              : t.registration.reviewScreen.saveCta,
            loading: saving,
            onPress: () => void handleSave(),
          }}
        />
      }
    >
      {isUnregistered ? (
        <View style={styles.guidanceCard}>
          <View style={styles.guidanceHead}>
            <Info size={20} color={Colors.emerald} strokeWidth={2.2} />
            <AppText variant="subtitle" color={Colors.textPrimary} style={styles.flex1}>
              {t.registration.unregisteredScreen.infoTitle}
            </AppText>
          </View>
          <AppText variant="body" color={Colors.textSecondary}>
            {t.registration.unregisteredScreen.infoBody}
          </AppText>
          <AppButton
            label={t.registration.unregisteredScreen.learnCta}
            variant="outline"
            rightIcon={<ExternalLink size={16} color={Colors.emerald} strokeWidth={2} />}
            onPress={() => void openFoscos()}
          />
          <ErrorMessage message={error} />
        </View>
      ) : (
        <>
          <View style={styles.group}>
            <View style={styles.groupRow}>
              <View style={styles.rowText}>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {L.businessReg}
                </AppText>
                <AppText variant="bodyMedium" color={Colors.textPrimary}>
                  {record.registrationType
                    ? t.registration.statusScreen.types[record.registrationType].title
                    : t.registration.statuses.NOT_PROVIDED}
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(registration)/registration-status')}
                style={styles.editPill}
              >
                <Edit3 size={13} color={Colors.emerald} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.emerald}>
                  {t.common.edit}
                </AppText>
              </Pressable>
            </View>

            {rawId ? (
              <View style={[styles.groupRow, styles.rowBorder]}>
                <View style={styles.rowText}>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {L.maskedNumber}
                  </AppText>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {maskIdentifier(rawId)}
                  </AppText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: `/(registration)/${editStep}`,
                      params: { returnTo: 'review' },
                    })
                  }
                  style={styles.editPill}
                >
                  <Edit3 size={13} color={Colors.emerald} strokeWidth={2.2} />
                  <AppText variant="caption" color={Colors.emerald}>
                    {t.common.edit}
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            {businessName ? (
              <View style={[styles.groupRow, styles.rowBorder]}>
                <View style={styles.rowText}>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {L.businessName}
                  </AppText>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {businessName}
                  </AppText>
                </View>
              </View>
            ) : null}

            {issueDate ? (
              <View style={[styles.groupRow, styles.rowBorder]}>
                <View style={styles.rowText}>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {t.registration.fssaiScreen.issueDateLabel}
                  </AppText>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {issueDate}
                  </AppText>
                </View>
              </View>
            ) : null}

            <View style={[styles.groupRow, styles.rowBorder]}>
              <View style={styles.rowText}>
                <DocumentSummaryCard
                  label={L.docStatus}
                  documentId={mainDocId}
                  onEditPress={() =>
                    router.push({
                      pathname: `/(registration)/${editStep}`,
                      params: { returnTo: 'review' },
                    })
                  }
                />
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: `/(registration)/${editStep}`,
                    params: { returnTo: 'review' },
                  })
                }
                style={styles.editPill}
              >
                <Edit3 size={13} color={Colors.emerald} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.emerald}>
                  {t.common.edit}
                </AppText>
              </Pressable>
            </View>

            {hasFostacYes ? (
              <View style={[styles.groupRow, styles.rowBorder]}>
                <View style={styles.rowText}>
                  <DocumentSummaryCard
                    label={L.trainingStatus}
                    documentId={record.fostacTraining.documentId}
                    onEditPress={() =>
                      router.push({
                        pathname: '/(registration)/training-certificate',
                        params: { returnTo: 'review' },
                      })
                    }
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/(registration)/training-certificate',
                      params: { returnTo: 'review' },
                    })
                  }
                  style={styles.editPill}
                >
                  <Edit3 size={13} color={Colors.emerald} strokeWidth={2.2} />
                  <AppText variant="caption" color={Colors.emerald}>
                    {t.common.edit}
                  </AppText>
                </Pressable>
              </View>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: record.accuracyConfirmed }}
            onPress={() => {
              setError(null);
              void updateRegistration(
                (prev) => ({ ...prev, accuracyConfirmed: !prev.accuracyConfirmed }),
                'document-review'
              );
            }}
            style={[
              styles.confirmBox,
              record.accuracyConfirmed && styles.confirmBoxActive,
            ]}
          >
            <View
              style={[
                styles.checkbox,
                record.accuracyConfirmed && styles.checkboxChecked,
              ]}
            >
              {record.accuracyConfirmed ? (
                <Check size={14} color={Colors.white} strokeWidth={3} />
              ) : null}
            </View>
            <AppText variant="body" color={Colors.textPrimary} style={styles.flex1}>
              {t.registration.reviewScreen.confirmStatement}
            </AppText>
          </Pressable>

          <ErrorMessage message={error} />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  guidanceCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  guidanceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  group: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceSubtle,
  },
  confirmBox: {
    minHeight: DimensionsToken.minTouchTarget + 8,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  confirmBoxActive: {
    backgroundColor: Colors.softMint,
    borderColor: Colors.emerald,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.8,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
});

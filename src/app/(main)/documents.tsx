import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge';
import { DocumentSummaryCard } from '@/components/documents/DocumentSummaryCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';

export default function DocumentsTabScreen() {
  const { t, registration, documents } = useFoodTrust();

  const regRoute = registration?.completedAt
    ? '/(registration)/registration-summary'
    : registration?.lastStep
    ? `/(registration)/${registration.lastStep}`
    : '/(registration)/registration-status';

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.assessment.dashboard.documentsTab.title}
          subtitle={t.assessment.dashboard.documentsTab.subtitle}
        />
      }
    >
      <View style={styles.statusCard}>
        <View style={styles.statusText}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.registration.reviewScreen.labels.businessReg}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {registration?.registrationType
              ? t.registration.statusScreen.types[registration.registrationType].title
              : t.registration.statuses.NOT_PROVIDED}
          </AppText>
        </View>
        <DocumentStatusBadge
          status={registration?.verificationStatus ?? 'NOT_PROVIDED'}
        />
      </View>

      <AppButton
        label={t.assessment.dashboard.documentsTab.manageRegistration}
        onPress={() => router.push(regRoute as never)}
      />

      {documents.length === 0 ? (
        <View style={styles.emptyBox}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.assessment.dashboard.documentsTab.noDocsYet}
          </AppText>
        </View>
      ) : (
        <View style={styles.docsList}>
          {documents.map((doc) => (
            <View key={doc.id} style={styles.docWrap}>
              <DocumentSummaryCard
                label={doc.category.replace(/_/g, ' ').toUpperCase()}
                documentId={doc.id}
                onEditPress={() => router.push(regRoute as never)}
              />
            </View>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  statusText: {
    gap: 2,
  },
  emptyBox: {
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.md,
  },
  docsList: {
    gap: Spacing.sm,
  },
  docWrap: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.md,
  },
});

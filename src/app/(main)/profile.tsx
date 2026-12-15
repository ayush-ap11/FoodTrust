import { router } from 'expo-router';
import { Camera, ChevronRight, FileBadge, LogOut, Pencil, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge';
import { ProfileCompleteIllustration } from '@/components/illustrations/ProfileCompleteIllustration';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ProfileSummarySections } from '@/components/ui/ProfileSummarySections';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type { OnboardingStepKey } from '@/types/profile';

export default function SavedProfileScreen() {
  const {
    t,
    savedProfile,
    registration,
    premisesAssessment,
    premisesProgress,
    startEditingSavedProfile,
    deleteSavedProfile,
    logoutDemo,
  } = useFoodTrust();

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!savedProfile) {
    return null;
  }

  function handleEditSection(step: OnboardingStepKey) {
    startEditingSavedProfile(step);
    router.push(`/(onboarding)/${step}`);
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await deleteSavedProfile();
      setShowDeleteDialog(false);
      router.replace('/(auth)/language');
    } finally {
      setDeleting(false);
    }
  }

  async function handleSwitchNumber() {
    await logoutDemo();
    router.replace('/(auth)/login');
  }

  function handleOpenRegistration() {
    if (registration?.completedAt) {
      router.push('/(registration)/registration-summary');
    } else if (registration?.lastStep) {
      router.push(`/(registration)/${registration.lastStep}`);
    } else {
      router.push('/(registration)/registration-status');
    }
  }

  function handleOpenPremises() {
    if (premisesAssessment?.lastStep === 'photo-checklist') {
      router.push('/(premises)/photo-checklist');
    } else if (premisesAssessment?.completedAt) {
      router.push('/(premises)/photo-review');
    } else {
      router.push('/(premises)/premises-introduction');
    }
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.savedProfile.title}
        />
      }
    >
      <ProfileCompleteIllustration />

      <Pressable
        accessibilityRole="button"
        onPress={handleOpenRegistration}
        style={({ pressed }) => [styles.regEntryCard, pressed && styles.pressed]}
      >
        <View style={styles.regIconBox}>
          <FileBadge size={20} color={Colors.emerald} strokeWidth={2.2} />
        </View>
        <View style={styles.regTextWrap}>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {t.registration.entryButton}
          </AppText>
          <DocumentStatusBadge
            status={registration?.verificationStatus ?? 'NOT_PROVIDED'}
          />
        </View>
        <ChevronRight size={20} color={Colors.textSecondary} strokeWidth={2} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={handleOpenPremises}
        style={({ pressed }) => [styles.regEntryCard, pressed && styles.pressed]}
      >
        <View style={styles.regIconBox}>
          <Camera size={20} color={Colors.emerald} strokeWidth={2.2} />
        </View>
        <View style={styles.regTextWrap}>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {t.premises.entryButton}
          </AppText>
          <AppText variant="caption" color={Colors.textSecondary}>
            {formatMessage(t.premises.checklist.progressText, {
              completed: premisesProgress.completed,
              total: premisesProgress.total,
            })}
          </AppText>
        </View>
        <ChevronRight size={20} color={Colors.textSecondary} strokeWidth={2} />
      </Pressable>

      <ProfileSummarySections
        profile={savedProfile}
        t={t}
        showPractices={false}
        onEditSection={handleEditSection}
      />

      <View style={styles.actions}>
        <AppButton
          label={t.savedProfile.editFullProfile}
          leftIcon={<Pencil size={17} color={Colors.white} strokeWidth={2.2} />}
          onPress={() => handleEditSection('owner-profile')}
        />

        <AppButton
          label={t.savedProfile.logoutDemo}
          variant="outline"
          leftIcon={<LogOut size={17} color={Colors.primaryAction} strokeWidth={2.2} />}
          onPress={() => void handleSwitchNumber()}
        />

        <AppButton
          label={t.savedProfile.deleteProfile}
          variant="danger"
          leftIcon={<Trash2 size={17} color={Colors.error} strokeWidth={2.2} />}
          onPress={() => setShowDeleteDialog(true)}
        />
      </View>

      <ConfirmationDialog
        visible={showDeleteDialog}
        title={t.savedProfile.deleteConfirmTitle}
        message={t.savedProfile.deleteConfirmMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        destructive
        loading={deleting}
        onCancel={() => setShowDeleteDialog(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  regEntryCard: {
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: Colors.emerald,
    backgroundColor: Colors.softMint,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pressed: {
    opacity: 0.88,
  },
  regIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regTextWrap: {
    flex: 1,
    gap: 4,
  },
  actions: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
});

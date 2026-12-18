import { router } from 'expo-router';
import { Award, Camera, ChevronRight, FileBadge, LogOut, Pencil, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { ProfileIdentityIllustration } from '@/components/illustrations/dashboard/ProfileIdentityIllustration';
import { getCandidateInitials } from '@/components/navigation/AccountAvatarButton';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ProfileSummarySections } from '@/components/ui/ProfileSummarySections';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { BrandPalette, Colors, FontFamily, Radii, Spacing } from '@/constants/tokens';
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
      router.push({
        pathname: '/(registration)/registration-summary',
        params: { returnTo: 'profile' },
      });
    } else if (registration?.lastStep) {
      router.push({
        pathname: `/(registration)/${registration.lastStep}` as never,
        params: { returnTo: 'profile' },
      });
    } else {
      router.push({
        pathname: '/(registration)/registration-status',
        params: { returnTo: 'profile' },
      });
    }
  }

  function handleOpenPremises() {
    if (premisesAssessment?.lastStep === 'photo-checklist') {
      router.push({
        pathname: '/(premises)/photo-checklist',
        params: { returnTo: 'profile' },
      });
    } else if (premisesAssessment?.completedAt) {
      router.push({
        pathname: '/(premises)/photo-review',
        params: { returnTo: 'profile' },
      });
    } else {
      router.push({
        pathname: '/(premises)/premises-introduction',
        params: { returnTo: 'profile' },
      });
    }
  }

  const roleLabel =
    savedProfile.owner.role
      ? t.ownerProfile.roles[savedProfile.owner.role]
      : '';
  const initials = getCandidateInitials(savedProfile.owner.fullName);

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.savedProfile.title}
        />
      }
    >
      <View style={styles.langRow}>
        <LanguageSwitcher />
      </View>
      {/* Refined Identity Header */}
      <GlassPanel borderRadius={24} padding={18} shadowStrength="soft">
        <View style={styles.identityRow}>
          <View style={styles.avatarCircle}>
            <AppText variant="subtitle" color={BrandPalette.deepForest} style={styles.avatarText}>
              {initials}
            </AppText>
          </View>
          <View style={styles.identityInfo}>
            <AppText variant="subtitle" color={BrandPalette.primaryText} numberOfLines={1}>
              {savedProfile.owner.fullName}
            </AppText>
            {roleLabel ? (
              <AppText variant="caption" color={BrandPalette.emerald} style={styles.roleText}>
                {roleLabel}
              </AppText>
            ) : null}
            <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
              {savedProfile.business.businessName}
            </AppText>
          </View>
          <ProfileIdentityIllustration size={56} />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => handleEditSection('owner-profile')}
          style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
        >
          <Pencil size={14} color={BrandPalette.emerald} strokeWidth={2.2} />
          <AppText variant="caption" color={BrandPalette.deepForest} style={styles.editPillText}>
            {t.savedProfile.editSection}
          </AppText>
        </Pressable>
      </GlassPanel>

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
        onPress={() =>
          router.push({
            pathname: '/(assessment)/certificate' as never,
            params: { returnTo: 'profile' },
          })
        }
        style={({ pressed }) => [styles.regEntryCard, pressed && styles.pressed]}
      >
        <View style={styles.regIconBox}>
          <Award size={20} color="#BD9648" strokeWidth={2.2} />
        </View>
        <View style={styles.regTextWrap}>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {t.certificateScreen.title}
          </AppText>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.certificateScreen.ctaViewCertificate}
          </AppText>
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
      <View style={styles.bottomSpacer} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  langRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  bottomSpacer: {
    height: 84,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.25)',
  },
  avatarText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  identityInfo: {
    flex: 1,
    gap: 2,
  },
  roleText: {
    fontFamily: FontFamily.semiBold,
  },
  editPill: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.2)',
  },
  editPillText: {
    fontFamily: FontFamily.semiBold,
  },
  regEntryCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    shadowColor: '#10271F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  pressed: {
    opacity: 0.88,
  },
  regIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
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

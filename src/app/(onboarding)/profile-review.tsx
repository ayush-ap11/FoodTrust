import { router, useFocusEffect } from 'expo-router';
import { Check } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ProfileSummarySections } from '@/components/ui/ProfileSummarySections';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type { OnboardingStepKey } from '@/types/profile';

export default function ProfileReviewScreen() {
  const {
    t,
    draft,
    isEditMode,
    isSaving,
    setDraftStep,
    setAccuracyConfirmed,
    submitProfile,
  } = useFoodTrust();

  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setDraftStep('profile-review');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [setDraftStep])
  );

  if (!draft) return null;

  function handleEditSection(step: OnboardingStepKey) {
    router.push(`/(onboarding)/${step}`);
  }

  async function handleSave() {
    if (isSaving || !draft) return;
    if (!draft.accuracyConfirmed) {
      setError(t.profileReview.confirmAccuracyError);
      return;
    }

    setError(null);
    try {
      await submitProfile();
      if (isEditMode) {
        router.replace('/(main)/profile');
      } else {
        router.replace('/(registration)/registration-status');
      }
    } catch {
      setError(t.profileReview.saveError);
    }
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.profileReview.title}
          subtitle={t.profileReview.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
          step={{
            current: 6,
            total: 6,
            label: formatMessage(t.common.stepOf, { current: 6, total: 6 }),
          }}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.common.back,
            disabled: isSaving,
            onPress: () => router.back(),
          }}
          primaryAction={{
            label: t.common.saveProfile,
            loading: isSaving,
            onPress: () => void handleSave(),
          }}
        />
      }
    >
      <ProfileSummarySections
        profile={draft.profile}
        t={t}
        onEditSection={handleEditSection}
      />

      <View style={styles.confirmWrap}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: draft.accuracyConfirmed }}
          onPress={() => {
            setAccuracyConfirmed(!draft.accuracyConfirmed);
            if (error) setError(null);
          }}
          style={[
            styles.checkboxRow,
            draft.accuracyConfirmed && styles.checkboxRowActive,
            Boolean(error) && !draft.accuracyConfirmed && styles.checkboxRowError,
          ]}
        >
          <View
            style={[
              styles.checkboxBox,
              draft.accuracyConfirmed && styles.checkboxBoxChecked,
            ]}
          >
            {draft.accuracyConfirmed ? (
              <Check size={14} color={Colors.white} strokeWidth={2.8} />
            ) : null}
          </View>
          <AppText variant="body" color={Colors.textPrimary} style={styles.checkboxText}>
            {t.profileReview.confirmAccuracy}
          </AppText>
        </Pressable>

        <ErrorMessage message={error} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  confirmWrap: {
    gap: Spacing.sm,
  },
  checkboxRow: {
    minHeight: DimensionsToken.minTouchTarget + 10,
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
  checkboxRowActive: {
    backgroundColor: Colors.softMint,
    borderColor: Colors.primaryAction,
  },
  checkboxRowError: {
    borderColor: Colors.error,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.8,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    borderColor: Colors.primaryAction,
    backgroundColor: Colors.primaryAction,
  },
  checkboxText: {
    flex: 1,
  },
});

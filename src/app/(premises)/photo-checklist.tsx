import { useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera, ChevronRight, MoreHorizontal } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, View } from 'react-native';
import { PremisesIllustration } from '@/components/illustrations/PremisesIllustration';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Shadows, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type { PhotoCategoryId, PhotoRequirementDefinition } from '@/types/premises';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

export default function PhotoChecklistScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'profile');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const {
    t,
    premisesAssessment,
    premisesPhotos,
    premisesRequirements,
    premisesProgress,
    ensurePremisesAssessment,
    updatePremisesAssessment,
    markRequirementReason,
  } = useFoodTrust();

  const [cameraPerm] = useCameraPermissions();
  const [reasonTarget, setReasonTarget] = useState<{
    def: PhotoRequirementDefinition;
    mode: 'facility_unavailable' | 'not_applicable';
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  const assessment = premisesAssessment ?? ensurePremisesAssessment();
  const photoById = new Map(premisesPhotos.map((p) => [p.id, p]));

  useFocusEffect(
    useCallback(() => {
      void updatePremisesAssessment((prev) => prev, 'photo-checklist');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace(returnRoute);
        return true;
      });
      return () => sub.remove();
    }, [returnRoute, updatePremisesAssessment])
  );

  function openCameraFor(category: PhotoCategoryId) {
    if (!cameraPerm?.granted) {
      router.push({
        pathname: '/(premises)/permissions',
        params: { returnTo: returnOrigin },
      });
      return;
    }
    router.push({
      pathname: '/(premises)/camera',
      params: { category },
    });
  }

  async function handleSaveReason() {
    if (!reasonTarget) return;
    if (reasonText.trim().length < 2) {
      setReasonError(t.premises.checklist.reasonRequired);
      return;
    }
    await markRequirementReason(reasonTarget.def.id, reasonTarget.mode, reasonText);
    setReasonTarget(null);
    setReasonText('');
    setReasonError(null);
  }

  const nextId = premisesProgress.nextIncompleteId;

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.premises.checklist.title}
          backLabel={t.common.back}
          onBack={() => router.replace(returnRoute)}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.premises.checklist.saveExit,
            onPress: () => router.replace(returnRoute),
          }}
          primaryAction={{
            label: t.premises.checklist.reviewSummary,
            onPress: () =>
              router.push({
                pathname: '/(premises)/photo-review',
                params: { returnTo: returnOrigin },
              }),
          }}
        />
      }
    >
      <ProgressIndicator
        currentStep={premisesProgress.completed}
        totalSteps={Math.max(1, premisesProgress.total)}
        label={formatMessage(t.premises.checklist.progressText, {
          completed: premisesProgress.completed,
          total: premisesProgress.total,
        })}
      />

      {nextId ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => openCameraFor(nextId)}
          style={({ pressed }) => [styles.suggestedCard, pressed && styles.pressed]}
        >
          <PremisesIllustration kind={nextId} size={46} />
          <View style={styles.suggestedText}>
            <AppText variant="caption" color={Colors.emerald}>
              {t.premises.checklist.suggestedNext}
            </AppText>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {t.premises.categories[nextId].title}
            </AppText>
          </View>
          <View style={styles.camPill}>
            <Camera size={16} color={Colors.white} strokeWidth={2.2} />
            <AppText variant="caption" color={Colors.white}>
              {t.premises.checklist.addPhoto}
            </AppText>
          </View>
        </Pressable>
      ) : null}

      <View style={styles.listGroup}>
        {premisesRequirements.map((def, idx) => {
          const state = assessment.requirements[def.id];
          const status = state?.status ?? 'not_started';
          const photo = state?.photoId ? photoById.get(state.photoId) : undefined;
          const catCopy = t.premises.categories[def.id];
          const isCaptured = status === 'captured' || status === 'location_unavailable';

          return (
            <View
              key={def.id}
              style={[styles.row, idx > 0 && styles.rowBorder]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => openCameraFor(def.id)}
                style={styles.rowMain}
              >
                {photo ? (
                  <Image
                    source={{ uri: photo.thumbnailReference }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : (
                  <PremisesIllustration kind={def.id} size={44} />
                )}

                <View style={styles.rowText}>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {catCopy.title}
                  </AppText>
                  <AppText
                    variant="caption"
                    color={
                      isCaptured
                        ? Colors.emerald
                        : status === 'needs_retake'
                        ? Colors.error
                        : Colors.textSecondary
                    }
                  >
                    {t.premises.statuses[status]}
                  </AppText>
                </View>

                <ChevronRight size={18} color={Colors.textSecondary} strokeWidth={2} />
              </Pressable>

              {(def.allowFacilityUnavailable || def.allowNotApplicable) && !isCaptured ? (
                <View style={styles.rowExtras}>
                  {def.allowFacilityUnavailable ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setReasonText(state?.reasonText ?? '');
                        setReasonError(null);
                        setReasonTarget({ def, mode: 'facility_unavailable' });
                      }}
                      style={styles.reasonPill}
                    >
                      <MoreHorizontal size={13} color={Colors.textSecondary} />
                      <AppText variant="caption" color={Colors.textSecondary}>
                        {t.premises.checklist.facilityUnavailable}
                      </AppText>
                    </Pressable>
                  ) : null}
                  {def.allowNotApplicable ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setReasonText(state?.reasonText ?? '');
                        setReasonError(null);
                        setReasonTarget({ def, mode: 'not_applicable' });
                      }}
                      style={styles.reasonPill}
                    >
                      <AppText variant="caption" color={Colors.textSecondary}>
                        {t.premises.checklist.notApplicable}
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <Modal
        visible={reasonTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setReasonTarget(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setReasonTarget(null)}>
          <Pressable style={styles.dialog} onPress={() => {}}>
            <AppText variant="title" color={Colors.textPrimary}>
              {t.premises.checklist.reasonTitle}
            </AppText>
            <AppInput
              placeholder={t.premises.checklist.reasonPlaceholder}
              value={reasonText}
              onChangeText={(txt) => {
                setReasonText(txt);
                if (reasonError) setReasonError(null);
              }}
              error={reasonError}
              multiline
              numberOfLines={2}
              maxLength={140}
            />
            <View style={styles.dialogActions}>
              <View style={styles.btnWrap}>
                <AppButton
                  label={t.common.cancel}
                  variant="outline"
                  onPress={() => setReasonTarget(null)}
                />
              </View>
              <View style={styles.btnWrap}>
                <AppButton label={t.common.save} onPress={() => void handleSaveReason()} />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  suggestedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: Colors.emerald,
    backgroundColor: Colors.softMint,
    padding: Spacing.sm + 2,
  },
  pressed: {
    opacity: 0.88,
  },
  suggestedText: {
    flex: 1,
    gap: 2,
  },
  camPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.emerald,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  listGroup: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 50,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.surfaceSubtle,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowExtras: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingLeft: 54,
  },
  reasonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  backdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    backgroundColor: Colors.white,
    borderRadius: Radii.cardLg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  btnWrap: {
    flex: 1,
  },
});

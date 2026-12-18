import { useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  RotateCcw,
} from 'lucide-react-native';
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
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [reasonTarget, setReasonTarget] = useState<{
    def: PhotoRequirementDefinition;
    mode: 'facility_unavailable' | 'not_applicable';
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void updatePremisesAssessment((prev) => prev, 'photo-checklist');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace(getReturnTabRoute(returnOrigin));
        return true;
      });
      return () => sub.remove();
    }, [returnOrigin, updatePremisesAssessment])
  );

  const assessment = premisesAssessment ?? ensurePremisesAssessment();
  const photoById = new Map(premisesPhotos.map((p) => [p.id, p]));

  const requiredDefs = premisesRequirements.filter((def) => def.level === 'required');
  const optionalDefs = premisesRequirements.filter((def) => def.level !== 'required');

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

  function renderRequirementCard(def: PhotoRequirementDefinition) {
    const state = assessment.requirements[def.id];
    const status = state?.status ?? 'not_started';
    const photo = state?.photoId ? photoById.get(state.photoId) : undefined;
    const catCopy = t.premises.categories[def.id];
    const hasValidPhoto = Boolean(photo && photo.localFileReference);
    const isCaptured =
      (status === 'captured' || status === 'location_unavailable') && hasValidPhoto;
    const isCompleted =
      isCaptured || status === 'facility_unavailable' || status === 'not_applicable';

    return (
      <View
        key={def.id}
        style={[styles.photoCard, isCompleted && styles.photoCardCompleted]}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.mediaWrap}>
            {hasValidPhoto && photo ? (
              <Image
                source={{ uri: photo.thumbnailReference || photo.localFileReference }}
                style={styles.thumb}
                contentFit="cover"
              />
            ) : (
              <PremisesIllustration kind={def.id} size={46} />
            )}
          </View>

          <View style={styles.cardTextCol}>
            <View style={styles.titleRow}>
              <AppText variant="bodyMedium" color={Colors.textPrimary} style={styles.flex1}>
                {catCopy.title}
              </AppText>
              {isCompleted ? (
                <CheckCircle2 size={18} color={Colors.emerald} strokeWidth={2.3} />
              ) : null}
            </View>
            <AppText
              variant="caption"
              color={Colors.textSecondary}
              numberOfLines={2}
              style={styles.instructionText}
            >
              {catCopy.desc}
            </AppText>
          </View>
        </View>

        <View style={styles.cardActionsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => openCameraFor(def.id)}
            style={({ pressed }) => [
              isCaptured ? styles.retakeBtn : styles.captureBtn,
              pressed && styles.pressed,
            ]}
          >
            {isCaptured ? (
              <RotateCcw size={14} color={Colors.emerald} strokeWidth={2.2} />
            ) : (
              <Camera size={14} color={Colors.white} strokeWidth={2.2} />
            )}
            <AppText
              variant="caption"
              color={isCaptured ? Colors.emerald : Colors.white}
              style={styles.actionBtnText}
            >
              {isCaptured ? t.premises.checklist.retakePhoto : t.premises.checklist.addPhoto}
            </AppText>
          </Pressable>

          {(def.allowFacilityUnavailable || def.allowNotApplicable) && !isCaptured ? (
            <>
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
            </>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.premises.checklist.title}
          subtitle={t.premises.checklist.subtitle}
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
            disabled: premisesProgress.remaining > 0,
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

      <View style={styles.cardsList}>
        {requiredDefs.map((def) => renderRequirementCard(def))}
      </View>

      {optionalDefs.length > 0 ? (
        <View style={styles.optionalSection}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOptionalOpen((prev) => !prev)}
            style={({ pressed }) => [styles.optionalHeader, pressed && styles.pressed]}
          >
            <View style={styles.optionalHeaderText}>
              <AppText variant="bodyMedium" color={Colors.textPrimary}>
                {t.premises.checklist.optionalTitle}
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.premises.checklist.optionalSubtitle}
              </AppText>
            </View>
            {optionalOpen ? (
              <ChevronUp size={20} color={Colors.textSecondary} />
            ) : (
              <ChevronDown size={20} color={Colors.textSecondary} />
            )}
          </Pressable>

          {optionalOpen ? (
            <View style={styles.optionalList}>
              {optionalDefs.map((def) => renderRequirementCard(def))}
            </View>
          ) : null}
        </View>
      ) : null}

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
  cardsList: {
    gap: Spacing.sm + 2,
  },
  photoCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    backgroundColor: '#FFFFFF',
    padding: 16,
    gap: 12,
  },
  photoCardCompleted: {
    borderColor: 'rgba(0, 133, 101, 0.35)',
    backgroundColor: '#FFFFFF',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  mediaWrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: Colors.white,
  },
  cardTextCol: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  instructionText: {
    lineHeight: 17,
  },
  cardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  captureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.emerald,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.softMint,
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.35)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  actionBtnText: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.88,
  },
  reasonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionalSection: {
    marginTop: Spacing.xs,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  optionalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  optionalHeaderText: {
    flex: 1,
    gap: 3,
  },
  optionalList: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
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

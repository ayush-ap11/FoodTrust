import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, RefreshCw, Trash2, X } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { photoEvidenceRepository } from '@/storage/LocalPhotoEvidenceRepository';
import type { PhotoEvidence } from '@/types/premises';
import { formatIstDateTime } from '@/utils/locationHelpers';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

export default function PhotoReviewScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'profile');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const {
    t,
    premisesPhotos,
    premisesRequirements,
    premisesProgress,
    updatePremisesAssessment,
    refreshPremisesPhotos,
  } = useFoodTrust();

  const [selectedPhoto, setSelectedPhoto] = useState<PhotoEvidence | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PhotoEvidence | null>(null);
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshPremisesPhotos();
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [refreshPremisesPhotos])
  );

  const hasDuplicate = premisesPhotos.some(
    (p) => p.evidenceStatus === 'DUPLICATE_FLAGGED'
  );

  async function handleDeletePhoto() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await photoEvidenceRepository.deletePhoto(deleteTarget.id);
      await updatePremisesAssessment((prev) => ({
        ...prev,
        requirements: {
          ...prev.requirements,
          [deleteTarget.requirementId]: {
            requirementId: deleteTarget.requirementId,
            status: 'not_started',
            photoId: null,
            reasonText: '',
            updatedAt: new Date().toISOString(),
          },
        },
      }));
      setDeleteTarget(null);
      setSelectedPhoto(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleFinish() {
    await updatePremisesAssessment(
      (prev) => ({
        ...prev,
        completedAt:
          premisesProgress.remaining === 0 ? new Date().toISOString() : prev.completedAt,
      }),
      'premises-summary'
    );
    router.replace(returnRoute);
  }

  const rows: PhotoEvidence[][] = [];
  for (let i = 0; i < premisesPhotos.length; i += 2) {
    rows.push(premisesPhotos.slice(i, i + 2));
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.premises.review.title}
          subtitle={t.premises.review.subtitle}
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
            label: t.premises.review.finishCta,
            onPress: () => void handleFinish(),
          }}
        />
      }
    >
      {/* Summary Grid */}
      <View style={styles.summaryGrid}>
        <View style={styles.statTile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.premises.review.applicableCount}
          </AppText>
          <AppText variant="title" color={Colors.textPrimary}>
            {premisesRequirements.length}
          </AppText>
        </View>
        <View style={styles.statTile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.premises.review.capturedCount}
          </AppText>
          <AppText variant="title" color={Colors.emerald}>
            {premisesProgress.capturedCount}
          </AppText>
        </View>
        <View style={styles.statTile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.premises.review.missingCount}
          </AppText>
          <AppText variant="title" color={Colors.textPrimary}>
            {premisesProgress.remaining}
          </AppText>
        </View>
      </View>

      <View style={styles.summaryGrid}>
        <View style={styles.statTile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.premises.review.missingLocationCount}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {premisesProgress.locationUnavailableCount}
          </AppText>
        </View>
        <View style={styles.statTile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.premises.review.unavailableCount}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {premisesProgress.facilityUnavailableCount}
          </AppText>
        </View>
        <View style={styles.statTile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.premises.review.notApplicableCount}
          </AppText>
          <AppText variant="bodyMedium" color={Colors.textPrimary}>
            {premisesProgress.notApplicableCount}
          </AppText>
        </View>
      </View>

      {hasDuplicate ? (
        <View style={styles.warnBox}>
          <AlertTriangle size={16} color={Colors.warningText} strokeWidth={2.2} />
          <AppText variant="caption" color={Colors.warningText} style={styles.flex1}>
            {t.premises.review.duplicateWarning}
          </AppText>
        </View>
      ) : null}

      {/* 2-Column Thumbnail Grid */}
      <View style={styles.grid}>
        {rows.map((pair, idx) => (
          <View key={idx} style={styles.gridRow}>
            {pair.map((photo) => {
              const title = t.premises.categories[photo.category].title;
              return (
                <Pressable
                  key={photo.id}
                  accessibilityRole="button"
                  onPress={() => setSelectedPhoto(photo)}
                  style={styles.thumbCard}
                >
                  <Image
                    source={{ uri: photo.thumbnailReference }}
                    style={styles.thumbImg}
                    contentFit="cover"
                  />
                  <View style={styles.thumbMeta}>
                    <AppText variant="caption" color={Colors.textPrimary} numberOfLines={2}>
                      {title}
                    </AppText>
                    <AppText
                      variant="caption"
                      color={
                        photo.locationStatus === 'captured'
                          ? Colors.emerald
                          : Colors.warningText
                      }
                    >
                      {photo.locationStatus === 'captured'
                        ? t.premises.statuses.captured
                        : t.premises.statuses.location_unavailable}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
            {pair.length === 1 ? <View style={styles.flex1} /> : null}
          </View>
        ))}
      </View>

      {/* Full-Screen Photo Detail Modal */}
      <Modal
        visible={selectedPhoto !== null}
        animationType="fade"
        onRequestClose={() => setSelectedPhoto(null)}
      >
        {selectedPhoto ? (
          <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom', 'left', 'right']}>
            <View style={styles.modalHeader}>
              <AppText variant="bodyMedium" color={Colors.white} numberOfLines={1} style={styles.flex1}>
                {t.premises.categories[selectedPhoto.category].title}
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSelectedPhoto(null)}
                style={styles.closeBtn}
              >
                <X size={22} color={Colors.white} strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.modalZoom}
              contentContainerStyle={styles.modalZoomContent}
              maximumZoomScale={3}
              minimumZoomScale={1}
              centerContent
            >
              <Image
                source={{ uri: selectedPhoto.localFileReference }}
                style={styles.modalImg}
                contentFit="contain"
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <AppText variant="caption" color={Colors.white}>
                {formatIstDateTime(selectedPhoto.capturedAtUtc).combined} ·{' '}
                {selectedPhoto.locationStatus === 'captured'
                  ? `GPS ±${Math.round(selectedPhoto.accuracyMeters ?? 0)} m`
                  : t.premises.locationAccuracy.unavailable}
              </AppText>
              <View style={styles.modalActions}>
                <View style={styles.flex1}>
                  <AppButton
                    label={t.premises.checklist.retakePhoto}
                    variant="secondary"
                    leftIcon={<RefreshCw size={15} color={Colors.forestGreen} />}
                    onPress={() => {
                      const cat = selectedPhoto.category;
                      const pid = selectedPhoto.id;
                      setSelectedPhoto(null);
                      router.push({
                        pathname: '/(premises)/camera',
                        params: { category: cat, replacePhotoId: pid },
                      });
                    }}
                  />
                </View>
                <View style={styles.flex1}>
                  <AppButton
                    label={t.common.delete}
                    variant="danger"
                    leftIcon={<Trash2 size={15} color={Colors.error} />}
                    onPress={() => setDeleteTarget(selectedPhoto)}
                  />
                </View>
              </View>
            </View>
          </SafeAreaView>
        ) : null}
      </Modal>

      <ConfirmationDialog
        visible={deleteTarget !== null}
        title={t.premises.review.deleteTitle}
        message={t.premises.review.deleteMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        destructive
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeletePhoto()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  statTile: {
    flex: 1,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.sm,
    gap: 2,
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderRadius: Radii.md,
    backgroundColor: Colors.warningSurface,
    padding: Spacing.sm + 2,
  },
  grid: {
    gap: Spacing.sm,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  thumbCard: {
    flex: 1,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: 124,
    backgroundColor: Colors.surfaceSubtle,
  },
  thumbMeta: {
    padding: Spacing.xs + 2,
    gap: 2,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: '#0E1714',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  closeBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalZoom: {
    flex: 1,
  },
  modalZoomContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImg: {
    width: '100%',
    height: '100%',
    minHeight: 360,
  },
  modalFooter: {
    backgroundColor: '#152621',
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});

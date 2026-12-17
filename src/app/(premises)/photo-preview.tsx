import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Clock, Info, MapPin } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type { CapturedLocationResult } from '@/services/location/LocationService';
import { photoEvidenceRepository } from '@/storage/LocalPhotoEvidenceRepository';
import {
  discardStagedPhotoDraft,
  logPhotoStage,
  resolveStagedPhotoDraft,
  type StagedPhotoDraft,
} from '@/storage/PhotoDraftStaging';
import { enqueueAndFlushCapturedPhotoEvidence } from '@/lib/supabase';
import type { PhotoCategoryId } from '@/types/premises';
import { processCapturedPhoto } from '@/utils/imageProcessor';
import { formatIstDateTime } from '@/utils/locationHelpers';
import { classifyPhotoSaveError, PhotoSaveError } from '@/utils/photoStorage';

export default function PhotoPreviewScreen() {
  const params = useLocalSearchParams<{
    captureId?: string;
    category?: string;
    replacePhotoId?: string;
    mainUri?: string;
    thumbUri?: string;
    width?: string;
    height?: string;
    fileSize?: string;
    sha256?: string;
    capturedAtUtc?: string;
    locationJson?: string;
  }>();

  const {
    t,
    savedProfile,
    premisesAssessment,
    ensurePremisesAssessment,
    updatePremisesAssessment,
  } = useFoodTrust();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<StagedPhotoDraft | null>(null);
  const saveLockRef = useRef(false);

  const captureId = params.captureId ?? '';
  const category = (params.category as PhotoCategoryId) ?? 'SHOP_EXTERIOR';
  const fallbackMainUri = params.mainUri ?? '';
  const fallbackThumbUri = params.thumbUri ?? '';
  const displayUri = draft?.stagedOriginalUri ?? fallbackMainUri;
  const capturedAtUtc = draft?.capturedAtUtc ?? params.capturedAtUtc ?? new Date().toISOString();

  useEffect(() => {
    let active = true;
    const opId = captureId ? captureId.slice(4, 12) : 'legacy';
    logPhotoStage('PhotoPreview', 'SCREEN_MOUNTED', opId);

    if (!captureId) return;

    void resolveStagedPhotoDraft(captureId)
      .then((resolved) => {
        if (!active) return;
        setDraft(resolved);
        logPhotoStage('PhotoPreview', 'DRAFT_RESOLVED', resolved.operationId, {
          size: resolved.stagedSizeBytes,
        });
      })
      .catch((err) => {
        if (!active) return;
        const code = classifyPhotoSaveError(err, 'source_file_missing');
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn(`[PhotoPreview] DRAFT_RESOLVED_FAILED op=${opId} code=${code}`);
        }
        setError(
          code === 'file_access_denied'
            ? t.premises.preview.accessDeniedError
            : t.premises.preview.missingFileError
        );
      });

    return () => {
      active = false;
    };
  }, [captureId, t.premises.preview.accessDeniedError, t.premises.preview.missingFileError]);

  const location: CapturedLocationResult = useMemo(() => {
    if (draft?.location) return draft.location;
    try {
      if (params.locationJson) {
        return JSON.parse(params.locationJson) as CapturedLocationResult;
      }
    } catch {
      // Fallback to unavailable
    }
    return {
      latitude: null,
      longitude: null,
      accuracyMeters: null,
      locationCapturedAtUtc: null,
      locationStatus: 'unavailable',
      locationPrecision: 'unknown',
      locationAccuracyTier: 'unknown',
      isStaleLocation: false,
    };
  }, [draft?.location, params.locationJson]);

  const cleanupDraft = useCallback(() => {
    if (captureId) {
      void discardStagedPhotoDraft(captureId);
    }
  }, [captureId]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        cleanupDraft();
        router.replace({
          pathname: '/(premises)/camera',
          params: { category, replacePhotoId: params.replacePhotoId ?? '' },
        });
        return true;
      });
      return () => sub.remove();
    }, [category, cleanupDraft, params.replacePhotoId])
  );

  const ist = formatIstDateTime(capturedAtUtc);
  const locationLabel = (() => {
    if (location.locationStatus !== 'captured') {
      return t.premises.locationAccuracy.unavailable;
    }
    const m = Math.round(location.accuracyMeters ?? 0);
    switch (location.locationAccuracyTier) {
      case 'good':
        return formatMessage(t.premises.locationAccuracy.good, { m });
      case 'moderate':
        return formatMessage(t.premises.locationAccuracy.moderate, { m });
      case 'low':
        return formatMessage(t.premises.locationAccuracy.low, { m });
      default:
        return t.premises.locationAccuracy.unknown;
    }
  })();

  async function handleUsePhoto() {
    if (saveLockRef.current || saving) return;
    saveLockRef.current = true;
    setSaving(true);
    setError(null);

    const opId = draft?.operationId ?? (captureId ? captureId.slice(4, 12) : 'legacy');
    logPhotoStage('PhotoPreview', 'CONFIRM_PRESSED', opId);

    try {
      const assessment = premisesAssessment ?? ensurePremisesAssessment();
      const pid = savedProfile?.id ?? assessment.profileId;
      const existingId =
        params.replacePhotoId || assessment.requirements[category]?.photoId || '';

      let sourceMainUri = fallbackMainUri;
      let sourceThumbUri = fallbackThumbUri;
      let finalWidth = Number(params.width ?? 0);
      let finalHeight = Number(params.height ?? 0);
      let finalSize = Number(params.fileSize ?? 0);
      let finalSha256 = params.sha256 ?? '';

      if (captureId) {
        const activeDraft = await resolveStagedPhotoDraft(captureId);
        logPhotoStage('PhotoPreview', 'SOURCE_RECHECK', opId, {
          size: activeDraft.stagedSizeBytes,
        });

        const processed = await processCapturedPhoto({
          sourceUri: activeDraft.stagedOriginalUri,
          sourceWidth: activeDraft.width,
          sourceHeight: activeDraft.height,
        });
        logPhotoStage('PhotoPreview', 'PROCESSING_COMPLETED', opId, {
          size: processed.fileSize,
        });

        sourceMainUri = processed.mainUri;
        sourceThumbUri = processed.thumbnailUri;
        finalWidth = processed.width;
        finalHeight = processed.height;
        finalSize = processed.fileSize;
        finalSha256 = processed.sha256;
      }

      const input = {
        profileId: pid,
        businessId: pid,
        assessmentId: assessment.assessmentId,
        requirementId: category,
        category,
        tempMainUri: sourceMainUri,
        tempThumbUri: sourceThumbUri,
        width: finalWidth,
        height: finalHeight,
        fileSize: finalSize,
        sha256: finalSha256,
        capturedAtUtc,
        location,
      };

      const savedPhoto = existingId
        ? await photoEvidenceRepository.replacePhoto(existingId, input)
        : await photoEvidenceRepository.savePhoto(input);

      logPhotoStage('PhotoPreview', 'PERSISTENT_SAVE_COMPLETED', opId, {
        size: savedPhoto.fileSize,
      });
      logPhotoStage('PhotoPreview', 'METADATA_SAVED', opId);

      const reqStatus =
        location.locationStatus === 'captured' ? 'captured' : 'location_unavailable';

      await updatePremisesAssessment(
        (prev) => ({
          ...prev,
          requirements: {
            ...prev.requirements,
            [category]: {
              requirementId: category,
              status: reqStatus,
              photoId: savedPhoto.id,
              reasonText: '',
              updatedAt: new Date().toISOString(),
            },
          },
        }),
        'photo-checklist'
      );

      logPhotoStage('PhotoPreview', 'CHECKLIST_UPDATED', opId);

      // Only discard staged draft after persistent copy, metadata, and checklist succeed
      if (captureId) {
        await discardStagedPhotoDraft(captureId).catch(() => {});
      }

      void enqueueAndFlushCapturedPhotoEvidence(savedPhoto, {
        requirementStatus: reqStatus,
        establishmentType: savedProfile?.business.establishmentType,
      })
        .then(() => {
          logPhotoStage('PhotoSync', 'UPLOAD_QUEUED', opId);
        })
        .catch(() => {});

      router.replace('/(premises)/photo-checklist');
    } catch (err) {
      const code = classifyPhotoSaveError(err, 'file_copy_failed');
      const stage = err instanceof PhotoSaveError ? err.stage : 'CONFIRM';
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(`[PhotoPreview] Save failed stage=${stage} code=${code} op=${opId}`);
      }
      if (code === 'insufficient_storage') {
        setError(t.premises.preview.saveError);
      } else if (code === 'file_access_denied') {
        setError(t.premises.preview.accessDeniedError);
      } else if (code === 'source_file_missing' || code === 'invalid_photo_uri') {
        setError(t.premises.preview.missingFileError);
      } else {
        setError(t.premises.preview.processingError);
      }
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  }

  function handleRetake() {
    cleanupDraft();
    router.replace({
      pathname: '/(premises)/camera',
      params: { category, replacePhotoId: params.replacePhotoId ?? '' },
    });
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.premises.categories[category].title}
          subtitle={t.premises.preview.title}
          backLabel={t.premises.preview.retake}
          onBack={handleRetake}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.premises.preview.retake,
            disabled: saving,
            onPress: handleRetake,
          }}
          primaryAction={{
            label: t.premises.preview.usePhoto,
            loading: saving,
            onPress: () => void handleUsePhoto(),
          }}
        />
      }
    >
      <ScrollView
        style={styles.zoomWrap}
        contentContainerStyle={styles.zoomContent}
        maximumZoomScale={3}
        minimumZoomScale={1}
        centerContent
      >
        <Image
          source={{ uri: displayUri }}
          style={styles.previewImg}
          contentFit="contain"
          onLoad={() => {
            if (draft) {
              logPhotoStage('PhotoPreview', 'IMAGE_LOADED', draft.operationId);
            }
          }}
        />
      </ScrollView>

      <View style={styles.metaCard}>
        <View style={styles.metaRow}>
          <Clock size={16} color={Colors.emerald} strokeWidth={2} />
          <View style={styles.metaText}>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.premises.preview.capturedAt}
            </AppText>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {ist.combined}
            </AppText>
          </View>
        </View>

        <View style={[styles.metaRow, styles.metaRowBorder]}>
          <MapPin size={16} color={Colors.emerald} strokeWidth={2} />
          <View style={styles.metaText}>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.premises.preview.locationStatusLabel}
            </AppText>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {locationLabel}
              {location.isStaleLocation ? ` · ${t.premises.locationAccuracy.stale}` : ''}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.reminderBox}>
        <Info size={16} color={Colors.textSecondary} strokeWidth={2} />
        <AppText variant="caption" color={Colors.textSecondary} style={styles.metaText}>
          {t.premises.preview.clarityReminder}
        </AppText>
      </View>

      <ErrorMessage message={error} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  zoomWrap: {
    height: 300,
    borderRadius: Radii.card,
    backgroundColor: '#101815',
    overflow: 'hidden',
  },
  zoomContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImg: {
    width: '100%',
    height: 300,
  },
  metaCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  metaRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  metaText: {
    flex: 1,
    gap: 2,
  },
  reminderBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: Spacing.sm + 2,
  },
});

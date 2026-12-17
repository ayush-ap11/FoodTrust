import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Clock, Info, MapPin } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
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
import { enqueueAndFlushCapturedPhotoEvidence } from '@/lib/supabase';
import type { PhotoCategoryId } from '@/types/premises';
import { formatIstDateTime } from '@/utils/locationHelpers';

export default function PhotoPreviewScreen() {
  const params = useLocalSearchParams<{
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

  const category = (params.category as PhotoCategoryId) ?? 'SHOP_EXTERIOR';
  const mainUri = params.mainUri ?? '';
  const thumbUri = params.thumbUri ?? '';
  const capturedAtUtc = params.capturedAtUtc ?? new Date().toISOString();

  const location: CapturedLocationResult = useMemo(() => {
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
  }, [params.locationJson]);

  const cleanupTempFiles = useCallback(() => {
    for (const uri of [mainUri, thumbUri]) {
      if (!uri) continue;
      try {
        const f = new File(uri);
        if (f.exists) f.delete();
      } catch {
        // Ignore cleanup errors
      }
    }
  }, [mainUri, thumbUri]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        cleanupTempFiles();
        router.replace({
          pathname: '/(premises)/camera',
          params: { category, replacePhotoId: params.replacePhotoId ?? '' },
        });
        return true;
      });
      return () => sub.remove();
    }, [category, cleanupTempFiles, params.replacePhotoId])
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
    if (saving) return;
    setSaving(true);
    setError(null);

    try {
      const assessment = premisesAssessment ?? ensurePremisesAssessment();
      const pid = savedProfile?.id ?? assessment.profileId;
      const existingId =
        params.replacePhotoId || assessment.requirements[category]?.photoId || '';

      const input = {
        profileId: pid,
        businessId: pid,
        assessmentId: assessment.assessmentId,
        requirementId: category,
        category,
        tempMainUri: mainUri,
        tempThumbUri: thumbUri,
        width: Number(params.width ?? 0),
        height: Number(params.height ?? 0),
        fileSize: Number(params.fileSize ?? 0),
        sha256: params.sha256 ?? '',
        capturedAtUtc,
        location,
      };

      const savedPhoto = existingId
        ? await photoEvidenceRepository.replacePhoto(existingId, input)
        : await photoEvidenceRepository.savePhoto(input);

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

      void enqueueAndFlushCapturedPhotoEvidence(savedPhoto, {
        requirementStatus: reqStatus,
        establishmentType: savedProfile?.business.establishmentType,
      }).catch(() => {});

      router.replace('/(premises)/photo-checklist');
    } catch {
      setError(t.premises.preview.saveError);
    } finally {
      setSaving(false);
    }
  }

  function handleRetake() {
    cleanupTempFiles();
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
          source={{ uri: mainUri }}
          style={styles.previewImg}
          contentFit="contain"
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

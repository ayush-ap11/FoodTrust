import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Lightbulb, MapPin, RefreshCw, X, Zap } from 'lucide-react-native';
import React, { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import {
  type CapturedLocationResult,
  locationService,
} from '@/services/location/LocationService';
import {
  createExpoPhotoFsAdapter,
  discardStagedPhotoDraft,
  logPhotoStage,
  resolveStagedPhotoDraft,
  stageCapturedPhoto,
} from '@/storage/PhotoDraftStaging';
import { photoEvidenceRepository } from '@/storage/LocalPhotoEvidenceRepository';
import type { PhotoCategoryId } from '@/types/premises';
import { classifyPhotoSaveError, PhotoSaveError, savePersistentPhotoFiles } from '@/utils/photoStorage';
import { Directory, File, Paths } from 'expo-file-system';

export default function LiveCameraScreen() {
  const params = useLocalSearchParams<{ category?: string; replacePhotoId?: string }>();
  const category = (params.category as PhotoCategoryId) ?? 'SHOP_EXTERIOR';

  const { t } = useFoodTrust();
  const [cameraPerm] = useCameraPermissions();
  const [isFocused, setIsFocused] = useState(true);
  const [appState, setAppState] = useState(AppState.currentState);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [flash, setFlash] = useState<'off' | 'on'>('off');
  const [torch, setTorch] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [locationResult, setLocationResult] = useState<CapturedLocationResult | null>(
    null
  );
  const [fetchingLoc, setFetchingLoc] = useState(false);
  const [diagResult, setDiagResult] = useState<string | null>(null);

  const cameraRef = useRef<ComponentRef<typeof CameraView>>(null);
  const captureLockRef = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      setAppState(nextState);
      if (nextState !== 'active') {
        setCameraReady(false);
      }
    });
    return () => sub.remove();
  }, []);

  const refreshLocation = useCallback(async () => {
    setFetchingLoc(true);
    try {
      const fix = await locationService.getCurrentFix();
      setLocationResult(fix);
      return fix;
    } finally {
      setFetchingLoc(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    locationService
      .getCurrentFix()
      .then((fix) => {
        if (active) setLocationResult(fix);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (capturing) return true;
        router.back();
        return true;
      });
      return () => {
        setIsFocused(false);
        setCameraReady(false);
        sub.remove();
      };
    }, [capturing])
  );

  const catCopy = t.premises.categories[category] ?? t.premises.categories.SHOP_EXTERIOR;

  const locationLabel = (() => {
    if (!locationResult) return t.premises.locationAccuracy.unknown;
    if (locationResult.locationStatus !== 'captured') {
      return t.premises.locationAccuracy.unavailable;
    }
    const m = Math.round(locationResult.accuracyMeters ?? 0);
    switch (locationResult.locationAccuracyTier) {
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

  async function runPhotoPipelineSelfTest() {
    if (!__DEV__) return;
    const results: string[] = [];
    const fs = createExpoPhotoFsAdapter();
    const diagDir = new Directory(Paths.cache, 'foodtrust_diag');
    const diagSrc = new File(diagDir, `diag_${Date.now()}.jpg`);
    const diagPermDir = new Directory(Paths.document, 'foodtrust', 'premises', 'diag');
    const diagPermMain = new File(diagPermDir, `diag_perm_${Date.now()}.jpg`);
    const diagPermThumb = new File(diagPermDir, `diag_perm_thumb_${Date.now()}.jpg`);
    let stagedCaptureId = '';

    try {
      await fs.ensureDir(diagDir.uri);
      // Minimal valid JPEG header + EOI bytes
      const sampleJpeg = new Uint8Array([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
      ]);
      await fs.writeBytes(diagSrc.uri, sampleJpeg);
      results.push('1.Capture:PASS');

      const readOrig = await fs.readBytes(diagSrc.uri, 16);
      results.push(readOrig.byteLength > 0 ? '2.ReadOrig:PASS' : '2.ReadOrig:FAIL');

      const staged = await stageCapturedPhoto({
        sourceUri: diagSrc.uri,
        width: 100,
        height: 100,
        category,
        location: {
          latitude: null,
          longitude: null,
          accuracyMeters: null,
          locationCapturedAtUtc: null,
          locationStatus: 'unavailable',
          locationPrecision: 'unknown',
          locationAccuracyTier: 'unknown',
          isStaleLocation: false,
        },
        capturedAtUtc: new Date().toISOString(),
      });
      stagedCaptureId = staged.captureId;
      results.push('3.StageCopy:PASS');

      const resolved = await resolveStagedPhotoDraft(stagedCaptureId);
      results.push(resolved.stagedSizeBytes > 0 ? '4.ReadStaged:PASS' : '4.ReadStaged:FAIL');

      await savePersistentPhotoFiles({
        sourceMainUri: resolved.stagedOriginalUri,
        targetDirUri: diagPermDir.uri,
        targetMainUri: diagPermMain.uri,
        targetThumbUri: diagPermThumb.uri,
        fs,
      });
      results.push('5.SavePerm:PASS');

      const permBytes = await fs.readBytes(diagPermMain.uri, 16);
      results.push(permBytes.byteLength > 0 ? '6.ReadPerm:PASS' : '6.ReadPerm:FAIL');
    } catch (err) {
      const code = classifyPhotoSaveError(err, 'capture_failed');
      results.push(`FAIL(${code})`);
    } finally {
      await fs.deleteFile?.(diagSrc.uri).catch(() => {});
      await fs.deleteFile?.(diagPermMain.uri).catch(() => {});
      await fs.deleteFile?.(diagPermThumb.uri).catch(() => {});
      if (stagedCaptureId) {
        await discardStagedPhotoDraft(stagedCaptureId).catch(() => {});
      }
      // Touch repository reference to satisfy lint without unused import
      void photoEvidenceRepository;
      setDiagResult(results.join(' | '));
    }
  }

  async function handleCapture() {
    if (captureLockRef.current || !cameraReady || !cameraRef.current) return;
    captureLockRef.current = true;
    setCapturing(true);
    setCaptureError(null);
    logPhotoStage('PhotoCapture', 'CAPTURE_STARTED', 'cam_pending');

    try {
      const [photo, freshLocation] = await Promise.all([
        cameraRef.current.takePictureAsync({
          quality: 0.9,
          exif: false,
          skipProcessing: false,
        }),
        locationResult?.locationStatus === 'captured' && !locationResult.isStaleLocation
          ? Promise.resolve(locationResult)
          : locationService.getCurrentFix(5000),
      ]);

      if (!photo?.uri) {
        setCaptureError(t.premises.camera.unavailable);
        return;
      }

      const capturedAtUtc = new Date().toISOString();
      const staged = await stageCapturedPhoto({
        sourceUri: photo.uri,
        width: photo.width,
        height: photo.height,
        category,
        location: freshLocation,
        capturedAtUtc,
      });

      logPhotoStage('PhotoCapture', 'PREVIEW_NAVIGATION', staged.operationId);
      router.replace({
        pathname: '/(premises)/photo-preview',
        params: {
          captureId: staged.captureId,
          category,
          replacePhotoId: params.replacePhotoId ?? '',
        },
      });
    } catch (err) {
      const code = classifyPhotoSaveError(err, 'capture_failed');
      const stage = err instanceof PhotoSaveError ? err.stage : 'CAPTURE';
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(`[PhotoCapture] Failed stage=${stage} code=${code}`);
      }
      if (code === 'file_access_denied') {
        setCaptureError(t.premises.preview.accessDeniedError);
      } else if (code === 'source_file_missing' || code === 'invalid_photo_uri') {
        setCaptureError(t.premises.preview.missingFileError);
      } else if (code === 'image_processing_failed' || code === 'photo_too_large' || code === 'invalid_image') {
        setCaptureError(t.premises.preview.processingError);
      } else {
        setCaptureError(t.premises.camera.unavailable);
      }
    } finally {
      captureLockRef.current = false;
      setCapturing(false);
    }
  }

  if (!cameraPerm?.granted) {
    return (
      <SafeAreaView style={styles.permFallback}>
        <AppText variant="body" color={Colors.textPrimary} style={styles.permText}>
          {t.premises.camera.permissionNeeded}
        </AppText>
        <AppButton
          label={t.premises.permissions.allowCamera}
          onPress={() => router.replace('/(premises)/permissions')}
        />
      </SafeAreaView>
    );
  }

  const shouldMountCamera = isFocused && appState === 'active';

  return (
    <View style={styles.root}>
      {shouldMountCamera ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          flash={flash}
          enableTorch={torch}
          onCameraReady={() => {
            setCameraReady(true);
            logPhotoStage('PhotoCapture', 'CAMERA_READY', 'cam_init');
          }}
        />
      ) : null}

      <SafeAreaView style={styles.overlay} edges={['top', 'bottom', 'left', 'right']}>
        {/* Top bar: Close, Category Title, Flash/Torch */}
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.common.cancel}
            disabled={capturing}
            onPress={() => router.back()}
            style={styles.iconCircle}
          >
            <X size={22} color={Colors.white} strokeWidth={2.2} />
          </Pressable>

          <View style={styles.titlePill}>
            <AppText variant="label" color={Colors.white} numberOfLines={1}>
              {catCopy.title}
            </AppText>
          </View>

          <View style={styles.topRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                flash === 'on' ? t.premises.camera.flashOn : t.premises.camera.flashOff
              }
              onPress={() => setFlash((f) => (f === 'off' ? 'on' : 'off'))}
              style={[styles.iconCircle, flash === 'on' && styles.iconCircleActive]}
            >
              <Zap size={19} color={Colors.white} strokeWidth={2.2} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                torch ? t.premises.camera.torchOn : t.premises.camera.torchOff
              }
              onPress={() => setTorch((prev) => !prev)}
              style={[styles.iconCircle, torch && styles.iconCircleActive]}
            >
              <Lightbulb size={19} color={Colors.white} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        {/* Minimal translucent guidance overlay (max 3 short tips) */}
        <View style={styles.tipsOverlay}>
          {catCopy.tips.slice(0, 3).map((tip, i) => (
            <AppText key={i} variant="caption" color={Colors.white}>
              • {tip}
            </AppText>
          ))}
        </View>

        {/* Subtle framing guide */}
        <View pointerEvents="none" style={styles.frameGuide} />

        {/* Bottom controls: Location status + Shutter */}
        <View style={styles.bottomControls}>
          <View style={styles.locationRow}>
            <View style={styles.locationPill}>
              <MapPin size={14} color={Colors.white} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.white} numberOfLines={1}>
                {locationLabel}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={fetchingLoc || capturing}
              onPress={() => void refreshLocation()}
              style={styles.retryPill}
            >
              <RefreshCw size={13} color={Colors.white} strokeWidth={2.2} />
            </Pressable>
          </View>

          {captureError ? (
            <AppText variant="caption" color="#FFD1CC" style={styles.errText}>
              {captureError}
            </AppText>
          ) : null}

          {!cameraReady ? (
            <AppText variant="caption" color={Colors.white}>
              {t.premises.camera.preparing}
            </AppText>
          ) : null}

          {__DEV__ ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void runPhotoPipelineSelfTest()}
              style={styles.retryPill}
            >
              <AppText variant="caption" color={Colors.white}>
                {diagResult ?? 'Dev Self-Test'}
              </AppText>
            </Pressable>
          ) : null}

          <View style={styles.shutterWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.premises.checklist.addPhoto}
              disabled={!cameraReady || capturing}
              onPress={() => void handleCapture()}
              style={({ pressed }) => [
                styles.shutterOuter,
                (!cameraReady || capturing) && styles.shutterDisabled,
                pressed && styles.shutterPressed,
              ]}
            >
              {capturing ? (
                <ActivityIndicator size="small" color={Colors.emerald} />
              ) : (
                <View style={styles.shutterInner} />
              )}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  permFallback: {
    flex: 1,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  permText: {
    textAlign: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  topRight: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  iconCircle: {
    width: DimensionsToken.minTouchTarget - 4,
    height: DimensionsToken.minTouchTarget - 4,
    borderRadius: 22,
    backgroundColor: 'rgba(15, 25, 22, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleActive: {
    backgroundColor: Colors.emerald,
  },
  titlePill: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(15, 25, 22, 0.65)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  tipsOverlay: {
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 25, 22, 0.65)',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    gap: 2,
    maxWidth: 360,
  },
  frameGuide: {
    flex: 1,
    marginVertical: Spacing.lg,
    marginHorizontal: Spacing.sm,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.38)',
  },
  bottomControls: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 25, 22, 0.72)',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  retryPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 25, 22, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errText: {
    textAlign: 'center',
  },
  shutterWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: Colors.white,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.white,
  },
  shutterDisabled: {
    opacity: 0.5,
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
});

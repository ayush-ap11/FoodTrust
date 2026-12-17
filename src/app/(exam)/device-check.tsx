import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
} from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  Camera,
  Check,
  Mic,
  RefreshCw,
  ScanFace,
  Settings,
  Sun,
  UserRound,
  Users,
  Wifi,
} from 'lucide-react-native';
import React, { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { ExamPrepProgress } from '@/components/exam/ExamPrepProgress';
import { ReadinessStatusRow } from '@/components/exam/ReadinessStatusRow';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { CameraAlignmentOverlay } from '@/components/illustrations/exam/CameraAlignmentOverlay';
import { ExamPermissionIllustration } from '@/components/illustrations/exam/ExamPermissionIllustration';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import {
  canContinueFromDeviceCheck,
  type EnvironmentConfirmations,
  evaluateCameraCheckState,
  evaluateMicrophoneCheckState,
  evaluateNetworkCheckState,
  type ReadinessCheckState,
} from '@/features/exam/examReadiness';
import { FaceDetectionStateMachine } from '@/features/exam/monitoring/faceDetectionStateMachine';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { checkSupabaseConnectivity } from '@/lib/supabase';
import type { ExamExecutionMode, ExamFaceDetectionSnapshot } from '@/types/exam';
import type { LanguageCode } from '@/types/profile';
import {
  getFoodTrustFaceMonitorView,
  isFoodTrustFaceMonitorAvailable,
} from '../../../modules/foodtrust-face-monitor/src';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

const NativeFaceMonitorView = getFoodTrustFaceMonitorView();

export default function ExamDeviceCheckScreen() {
  const params = useLocalSearchParams<{
    executionMode?: string;
    sessionId?: string;
    hasBusiness?: string;
  }>();
  const executionMode: ExamExecutionMode =
    params.executionMode === 'PRODUCTION' ? 'PRODUCTION' : 'DEVELOPMENT';

  const { t, language } = useFoodTrust();
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const mountedRef = useRef(true);

  const [cameraPerm, requestCameraPerm] = useCameraPermissions();
  const [micPerm, requestMicPerm] = useMicrophonePermissions();

  const [isFocused, setIsFocused] = useState(true);
  const [appState, setAppState] = useState(AppState.currentState);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraMountError, setCameraMountError] = useState<string | null>(null);
  const [micUnavailable, setMicUnavailable] = useState(false);

  const [netChecking, setNetChecking] = useState(true);
  const [netConnected, setNetConnected] = useState<boolean | null>(null);
  const [netOffline, setNetOffline] = useState(false);

  const [confirmations, setConfirmations] = useState<EnvironmentConfirmations>({
    whiteWall: false,
    singlePerson: false,
    faceVisible: false,
  });
  const [langModalOpen, setLangModalOpen] = useState(false);

  const nativeDetectorAvailable = isFoodTrustFaceMonitorAvailable();
  const faceMachineRef = useRef<FaceDetectionStateMachine>(
    new FaceDetectionStateMachine(
      nativeDetectorAvailable ? 'AVAILABLE' : 'REQUIRES_DEVELOPMENT_BUILD'
    )
  );
  const [faceSnapshot, setFaceSnapshot] = useState<ExamFaceDetectionSnapshot>(() =>
    new FaceDetectionStateMachine(
      nativeDetectorAvailable ? 'AVAILABLE' : 'REQUIRES_DEVELOPMENT_BUILD'
    ).getSnapshot()
  );

  useEffect(() => {
    mountedRef.current = true;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (!mountedRef.current) return;
      setAppState(nextState);
      if (nextState !== 'active') {
        setCameraReady(false);
      }
    });
    return () => {
      mountedRef.current = false;
      sub.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      setCameraMountError(null);
      return () => {
        setIsFocused(false);
        setCameraReady(false);
      };
    }, [])
  );

  const runNetworkCheck = useCallback(async () => {
    setNetChecking(true);
    try {
      const health = await checkSupabaseConnectivity();
      if (!mountedRef.current) return;
      setNetOffline(health.state === 'offline_or_unreachable');
      setNetConnected(health.ok);
    } catch {
      if (!mountedRef.current) return;
      setNetConnected(false);
    } finally {
      if (mountedRef.current) {
        setNetChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkSupabaseConnectivity()
      .then((health) => {
        if (!active || !mountedRef.current) return;
        setNetOffline(health.state === 'offline_or_unreachable');
        setNetConnected(health.ok);
      })
      .catch(() => {
        if (!active || !mountedRef.current) return;
        setNetConnected(false);
      })
      .finally(() => {
        if (active && mountedRef.current) {
          setNetChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRequestCamera = useCallback(async () => {
    setCameraMountError(null);
    try {
      await requestCameraPerm();
    } catch {
      if (mountedRef.current) {
        setCameraMountError(t.examPrep.deviceCheck.cameraError.initFailed);
      }
    }
  }, [requestCameraPerm, t.examPrep.deviceCheck.cameraError.initFailed]);

  const handleRequestMic = useCallback(async () => {
    try {
      const res = await requestMicPerm();
      if (!res && mountedRef.current) {
        setMicUnavailable(true);
      }
    } catch {
      if (mountedRef.current) {
        setMicUnavailable(true);
      }
    }
  }, [requestMicPerm]);

  const cameraState = evaluateCameraCheckState({
    granted: cameraPerm ? cameraPerm.granted : null,
    canAskAgain: cameraPerm?.canAskAgain,
    previewReady: cameraReady,
    initError: cameraMountError,
  });

  const micState = evaluateMicrophoneCheckState({
    granted: micPerm ? micPerm.granted : null,
    canAskAgain: micPerm?.canAskAgain,
    unavailable: micUnavailable,
  });

  const netState = evaluateNetworkCheckState({
    checking: netChecking,
    connected: netConnected,
    offline: netOffline,
  });

  const showLivePreview =
    Boolean(cameraPerm?.granted) &&
    isFocused &&
    appState === 'active' &&
    !cameraMountError;

  const canContinue = canContinueFromDeviceCheck({
    cameraState,
    micState,
    networkState: netState,
    confirmations,
    executionMode,
  });

  const toggleConfirmation = (key: keyof EnvironmentConfirmations) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setConfirmations((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const confirmationItems: {
    key: keyof EnvironmentConfirmations;
    label: string;
  }[] = [
    { key: 'whiteWall', label: t.examPrep.deviceCheck.confirmations.whiteWall },
    { key: 'singlePerson', label: t.examPrep.deviceCheck.confirmations.singlePerson },
    { key: 'faceVisible', label: t.examPrep.deviceCheck.confirmations.faceVisible },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View ref={blurTargetRef} style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AuthTopBar
            onBack={() => router.back()}
            backLabel={t.common.back}
            languageLabel={LANGUAGE_LABELS[language]}
            onPressLanguage={() => setLangModalOpen(true)}
            languageButtonLabel={t.examPrep.overview.languageChange}
            blurTarget={blurTargetRef}
          />

          <ExamPrepProgress
            step={3}
            total={4}
            labelTemplate={t.examPrep.progressLabel}
          />

          <View style={styles.headerBlock}>
            <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
              {t.examPrep.deviceCheck.title}
            </AppText>
            <AppText variant="body" color={Colors.textSecondary}>
              {t.examPrep.deviceCheck.subtitle}
            </AppText>
          </View>

          {/* Camera Preview or Permission Explanation */}
          <GlassPanel borderRadius={22} padding={12} shadowStrength="soft">
            {showLivePreview ? (
              <View style={styles.previewBox}>
                {NativeFaceMonitorView ? (
                  <NativeFaceMonitorView
                    style={StyleSheet.absoluteFill}
                    active={showLivePreview}
                    onCameraReady={() => {
                      if (mountedRef.current) setCameraReady(true);
                    }}
                    onMountError={() => {
                      if (mountedRef.current) {
                        setCameraReady(false);
                        setCameraMountError(
                          t.examPrep.deviceCheck.cameraError.initFailed
                        );
                      }
                    }}
                    onFaceObservation={(e) => {
                      if (!mountedRef.current || !e.nativeEvent) return;
                      faceMachineRef.current.processObservation(e.nativeEvent, {
                        isReadinessStage: true,
                      });
                      setFaceSnapshot(faceMachineRef.current.getSnapshot());
                    }}
                  />
                ) : (
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    facing="front"
                    onCameraReady={() => {
                      if (mountedRef.current) setCameraReady(true);
                    }}
                    onMountError={() => {
                      if (mountedRef.current) {
                        setCameraReady(false);
                        setCameraMountError(
                          t.examPrep.deviceCheck.cameraError.initFailed
                        );
                      }
                    }}
                  />
                )}
                <CameraAlignmentOverlay
                  active={cameraReady}
                  tone={
                    nativeDetectorAvailable
                      ? faceSnapshot.state === 'ONE_FACE'
                        ? 'emerald'
                        : faceSnapshot.activeGuidance !== 'none'
                          ? 'amber'
                          : 'neutral'
                      : cameraReady
                        ? 'emerald'
                        : 'neutral'
                  }
                />
                <View style={styles.previewOverlayBottom}>
                  <AppText variant="caption" color={Colors.white} style={styles.guidancePill}>
                    {faceSnapshot.activeGuidance === 'keep_face_visible'
                      ? t.examMonitoring.faceGuidance.keepFaceVisible
                      : faceSnapshot.activeGuidance === 'remain_alone'
                        ? t.examMonitoring.faceGuidance.remainAlone
                        : faceSnapshot.activeGuidance === 'move_closer'
                          ? t.examMonitoring.faceGuidance.moveCloser
                          : faceSnapshot.activeGuidance === 'move_back'
                            ? t.examMonitoring.faceGuidance.moveBack
                            : faceSnapshot.activeGuidance === 'center_face'
                              ? t.examMonitoring.faceGuidance.centerFace
                              : faceSnapshot.activeGuidance === 'move_brighter'
                                ? t.examMonitoring.faceGuidance.moveBrighter
                                : faceSnapshot.activeGuidance === 'light_in_front'
                                  ? t.examMonitoring.faceGuidance.lightInFront
                                  : faceSnapshot.activeGuidance === 'sit_white_wall'
                                    ? t.examMonitoring.faceGuidance.sitWhiteWall
                                    : t.examPrep.deviceCheck.previewGuidance}
                  </AppText>
                </View>
              </View>
            ) : (
              <View style={styles.permissionPlaceholder}>
                <ExamPermissionIllustration />
                <AppText
                  variant="label"
                  color={BrandPalette.primaryText}
                  style={styles.permTitle}
                >
                  {t.examPrep.deviceCheck.cameraExplainTitle}
                </AppText>
                <AppText
                  variant="caption"
                  color={Colors.textSecondary}
                  style={styles.permBody}
                >
                  {cameraMountError
                    ? cameraMountError
                    : cameraPerm && !cameraPerm.granted && !cameraPerm.canAskAgain
                      ? t.examPrep.deviceCheck.cameraError.permanentlyDenied
                      : cameraPerm && !cameraPerm.granted
                        ? t.examPrep.deviceCheck.cameraError.denied
                        : t.examPrep.deviceCheck.cameraExplainBody}
                </AppText>

                <View style={styles.actionRow}>
                  {cameraPerm && !cameraPerm.granted && !cameraPerm.canAskAgain ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        void Linking.openSettings();
                      }}
                      style={styles.secondaryChip}
                    >
                      <Settings size={15} color={BrandPalette.emerald} strokeWidth={2.2} />
                      <AppText variant="caption" color={BrandPalette.emerald} style={styles.chipText}>
                        {t.examPrep.deviceCheck.openSettings}
                      </AppText>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        void handleRequestCamera();
                      }}
                      style={styles.primaryChip}
                    >
                      <Camera size={15} color={Colors.white} strokeWidth={2.2} />
                      <AppText variant="caption" color={Colors.white} style={styles.chipText}>
                        {cameraMountError
                          ? t.examPrep.deviceCheck.tryAgain
                          : t.examPrep.deviceCheck.allowCamera}
                      </AppText>
                    </Pressable>
                  )}
                </View>
              </View>
            )}

            <AppText
              variant="caption"
              color={Colors.textSecondary}
              style={styles.disclaimer}
            >
              {t.examPrep.deviceCheck.previewDisclaimer}
            </AppText>
          </GlassPanel>

          {/* Compact Device & Network Status Rows */}
          <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
            <ReadinessStatusRow
              icon={<Camera size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examPrep.deviceCheck.rows.camera}
              state={cameraState}
              statusText={t.examPrep.deviceCheck.statuses[cameraState]}
            />
            <ReadinessStatusRow
              icon={<Mic size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examPrep.deviceCheck.rows.microphone}
              state={micState}
              statusText={t.examPrep.deviceCheck.statuses[micState]}
              showDivider
            />
            {micState !== 'passed' ? (
              <View style={styles.inlineActionRow}>
                <AppText variant="caption" color={Colors.textSecondary} style={styles.flex1}>
                  {t.examPrep.deviceCheck.micExplain}
                </AppText>
                {micPerm && !micPerm.granted && !micPerm.canAskAgain ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      void Linking.openSettings();
                    }}
                    style={styles.inlineBtn}
                  >
                    <AppText variant="caption" color={BrandPalette.emerald} style={styles.chipText}>
                      {t.examPrep.deviceCheck.openSettings}
                    </AppText>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      void handleRequestMic();
                    }}
                    style={styles.inlineBtn}
                  >
                    <AppText variant="caption" color={BrandPalette.emerald} style={styles.chipText}>
                      {t.examPrep.deviceCheck.allowMicrophone}
                    </AppText>
                  </Pressable>
                )}
              </View>
            ) : null}

            <ReadinessStatusRow
              icon={<Wifi size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examPrep.deviceCheck.rows.internet}
              state={netState}
              statusText={
                netState === 'passed'
                  ? t.examPrep.deviceCheck.statuses.connected
                  : t.examPrep.deviceCheck.statuses[netState]
              }
              showDivider
            />
            {netState !== 'passed' && netState !== 'checking' ? (
              <View style={styles.inlineActionRow}>
                <AppText variant="caption" color={Colors.warningText} style={styles.flex1}>
                  {netOffline
                    ? t.examPrep.deviceCheck.networkError.offline
                    : t.examPrep.deviceCheck.networkError.unreachable}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void runNetworkCheck();
                  }}
                  style={styles.inlineBtn}
                >
                  <RefreshCw size={13} color={BrandPalette.emerald} strokeWidth={2.2} />
                  <AppText variant="caption" color={BrandPalette.emerald} style={styles.chipText}>
                    {t.examPrep.deviceCheck.recheckNetwork}
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            <ReadinessStatusRow
              icon={<ScanFace size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examMonitoring.readinessRows.faceVisibility}
              state={
                !nativeDetectorAvailable
                  ? ('unavailable' as ReadinessCheckState)
                  : faceSnapshot.state === 'ONE_FACE'
                    ? 'passed'
                    : faceSnapshot.state === 'INITIALIZING'
                      ? 'checking'
                      : 'action_required'
              }
              statusText={
                !nativeDetectorAvailable
                  ? t.examMonitoring.readinessStatuses.devBuildRequired
                  : faceSnapshot.state === 'ONE_FACE'
                    ? t.examMonitoring.readinessStatuses.autoObserved
                    : faceSnapshot.state === 'INITIALIZING'
                      ? t.examPrep.deviceCheck.statuses.checking
                      : t.examMonitoring.readinessStatuses.needsAttention
              }
              showDivider
            />

            <ReadinessStatusRow
              icon={<Users size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examMonitoring.readinessRows.singleCandidate}
              state={
                !nativeDetectorAvailable
                  ? confirmations.singlePerson
                    ? 'self_confirmed'
                    : 'unavailable'
                  : faceSnapshot.faceCount === 1
                    ? 'passed'
                    : faceSnapshot.faceCount > 1
                      ? 'action_required'
                      : 'checking'
              }
              statusText={
                !nativeDetectorAvailable
                  ? confirmations.singlePerson
                    ? t.examPrep.deviceCheck.statuses.self_confirmed
                    : t.examMonitoring.readinessStatuses.devBuildRequired
                  : faceSnapshot.faceCount === 1
                    ? t.examMonitoring.readinessStatuses.autoObserved
                    : t.examMonitoring.readinessStatuses.needsAttention
              }
              showDivider
            />

            <ReadinessStatusRow
              icon={<Sun size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examMonitoring.readinessRows.lighting}
              state={
                !nativeDetectorAvailable
                  ? ('unavailable' as ReadinessCheckState)
                  : faceSnapshot.lightingStatus === 'ADEQUATE'
                    ? 'passed'
                    : faceSnapshot.lightingStatus === 'UNAVAILABLE'
                      ? 'checking'
                      : 'action_required'
              }
              statusText={
                !nativeDetectorAvailable
                  ? t.examMonitoring.readinessStatuses.devBuildRequired
                  : faceSnapshot.lightingStatus === 'ADEQUATE'
                    ? t.examMonitoring.readinessStatuses.autoObserved
                    : t.examMonitoring.readinessStatuses.needsAttention
              }
              showDivider
            />

            <ReadinessStatusRow
              icon={<UserRound size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examPrep.deviceCheck.rows.whiteWall}
              state={confirmations.whiteWall ? 'self_confirmed' : 'not_checked'}
              statusText={
                confirmations.whiteWall
                  ? t.examPrep.deviceCheck.statuses.self_confirmed
                  : t.examPrep.deviceCheck.statuses.not_checked
              }
              showDivider
            />
            <ReadinessStatusRow
              icon={<UserRound size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examPrep.deviceCheck.rows.singlePerson}
              state={confirmations.singlePerson ? 'self_confirmed' : 'not_checked'}
              statusText={
                confirmations.singlePerson
                  ? t.examPrep.deviceCheck.statuses.self_confirmed
                  : t.examPrep.deviceCheck.statuses.not_checked
              }
              showDivider
            />
            <ReadinessStatusRow
              icon={<ScanFace size={16} color={BrandPalette.emerald} strokeWidth={2.2} />}
              label={t.examPrep.deviceCheck.rows.faceVisible}
              state={confirmations.faceVisible ? 'self_confirmed' : 'not_checked'}
              statusText={
                confirmations.faceVisible
                  ? t.examPrep.deviceCheck.statuses.self_confirmed
                  : t.examPrep.deviceCheck.statuses.not_checked
              }
              showDivider
            />
          </GlassPanel>

          {/* Grouped Self-Confirmation Checkboxes */}
          <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
            <AppText
              variant="label"
              color={BrandPalette.primaryText}
              style={styles.confirmTitle}
            >
              {t.examPrep.deviceCheck.confirmationsTitle}
            </AppText>
            {confirmationItems.map((item, idx) => {
              const checked = confirmations[item.key];
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  onPress={() => toggleConfirmation(item.key)}
                  style={[styles.checkRow, idx > 0 && styles.checkDivider]}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                    {checked ? (
                      <Check size={14} color={Colors.white} strokeWidth={3} />
                    ) : null}
                  </View>
                  <AppText variant="body" color={BrandPalette.primaryText} style={styles.checkLabel}>
                    {item.label}
                  </AppText>
                </Pressable>
              );
            })}
          </GlassPanel>
        </ScrollView>

        <View style={styles.bottomBar}>
          <PremiumActionButton
            label={t.examPrep.deviceCheck.cta}
            disabled={!canContinue}
            onPress={() =>
              router.push({
                pathname: '/(exam)/ready',
                params: {
                  executionMode,
                  sessionId: params.sessionId ?? '',
                  hasBusiness: params.hasBusiness ?? '0',
                  deviceReady: canContinue ? '1' : '0',
                },
              })
            }
          />
        </View>
      </View>

      <LanguagePickerModal
        visible={langModalOpen}
        onClose={() => setLangModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    fontSize: 24,
    lineHeight: 31,
  },
  previewBox: {
    height: 248,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  previewOverlayBottom: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    alignItems: 'center',
  },
  guidancePill: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  permissionPlaceholder: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
  },
  permTitle: {
    fontFamily: FontFamily.semiBold,
    textAlign: 'center',
  },
  permBody: {
    textAlign: 'center',
    lineHeight: 18,
  },
  actionRow: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 10,
  },
  primaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: BrandPalette.emerald,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    minHeight: 44,
  },
  secondaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(0, 135, 95, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    minHeight: 44,
  },
  chipText: {
    fontFamily: FontFamily.semiBold,
  },
  disclaimer: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 11.5,
  },
  inlineActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 10,
  },
  inlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 135, 95, 0.09)',
    minHeight: 36,
  },
  flex1: {
    flex: 1,
    lineHeight: 17,
  },
  confirmTitle: {
    marginBottom: 8,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    minHeight: 48,
  },
  checkDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.07)',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(20, 35, 30, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  checkboxChecked: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  checkLabel: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
});

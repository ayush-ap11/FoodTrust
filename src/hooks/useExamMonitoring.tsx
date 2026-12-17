import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { File as ExpoFile } from 'expo-file-system';
import { useSegments } from 'expo-router';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExamCameraPreview } from '@/components/exam/ExamCameraPreview';
import { ExamDevMonitoringViewer } from '@/components/exam/ExamDevMonitoringViewer';
import { ExamPermissionRecoverySheet } from '@/components/exam/ExamPermissionRecoverySheet';
import { EXAM_MONITORING_CONFIG } from '@/features/exam/monitoring/examMonitoringConfig';
import { ExamMonitoringController } from '@/features/exam/monitoring/examMonitoringController';
import { createInitialMonitoringSnapshot } from '@/features/exam/monitoring/examMonitoringState';
import { FACE_DETECTION_CONFIG } from '@/features/exam/monitoring/faceDetectionConfig';
import { FaceDetectionStateMachine } from '@/features/exam/monitoring/faceDetectionStateMachine';
import { useExamAppLifecycle } from '@/hooks/useExamAppLifecycle';
import { useExamScreenProtection } from '@/hooks/useExamScreenProtection';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { recordExamIntegrityEvents } from '@/lib/supabase';
import {
  loadExamIntegrityEvents,
  saveExamIntegrityEvents,
} from '@/storage/ExamIntegrityEventStorage';
import type {
  ExamFaceDetectionSnapshot,
  ExamIntegrityEvent,
  ExamMonitoringMode,
  ExamMonitoringSnapshot,
  ExamMonitoringWarningKind,
  RawFaceFrameObservation,
} from '@/types/exam';
import { isFoodTrustFaceMonitorAvailable } from '../../modules/foodtrust-face-monitor/src';

export interface StartSessionMonitoringParams {
  sessionId: string;
  ownerId: string;
  monitoringMode: ExamMonitoringMode;
  isPracticeOnly: boolean;
  requireMicrophone?: boolean;
  consentAccepted: boolean;
  consentTimestamp?: string | null;
}

interface ExamMonitoringContextValue {
  snapshot: ExamMonitoringSnapshot;
  faceSnapshot: ExamFaceDetectionSnapshot;
  events: ExamIntegrityEvent[];
  isMonitoredLive: boolean;
  startSessionMonitoring: (params: StartSessionMonitoringParams) => Promise<void>;
  stopSessionMonitoring: (reason: string) => Promise<void>;
  requestPermissionsAndRecover: () => Promise<void>;
  openRecoverySheet: () => void;
  openDevViewer: () => void;
  simulateDevInterruption: (kind: 'camera_fail' | 'mic_interrupt' | 'perm_revoke' | 'recover') => void;
  simulateFaceObservation: (obs: RawFaceFrameObservation) => void;
}

const DEFAULT_SNAPSHOT = createInitialMonitoringSnapshot({
  monitoringMode: 'UNMONITORED_PRACTICE',
  isPracticeOnly: true,
});

const ExamMonitoringContext = createContext<ExamMonitoringContextValue | null>(null);

export function ExamMonitoringProvider({ children }: { children: React.ReactNode }) {
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const { t, savedProfile } = useFoodTrust();

  const [, requestCameraPerm] = useCameraPermissions();
  const [, requestMicPerm] = useMicrophonePermissions();

  const recorder = useAudioRecorder({
    ...RecordingPresets.LOW_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(
    recorder,
    EXAM_MONITORING_CONFIG.audioMeteringIntervalMs
  );

  const [snapshot, setSnapshot] = useState<ExamMonitoringSnapshot>(DEFAULT_SNAPSHOT);
  const [faceSnapshot, setFaceSnapshot] = useState<ExamFaceDetectionSnapshot>(() =>
    new FaceDetectionStateMachine(
      isFoodTrustFaceMonitorAvailable() ? 'AVAILABLE' : 'REQUIRES_DEVELOPMENT_BUILD'
    ).getSnapshot()
  );
  const [analysisIntervalMs, setAnalysisIntervalMs] = useState<number>(
    FACE_DETECTION_CONFIG.analysisIntervalMs
  );
  const [events, setEvents] = useState<ExamIntegrityEvent[]>([]);
  const [isForeground, setIsForeground] = useState(true);
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [devViewerOpen, setDevViewerOpen] = useState(false);

  const controllerRef = useRef<ExamMonitoringController | null>(null);
  const faceMachineRef = useRef<FaceDetectionStateMachine>(
    new FaceDetectionStateMachine(
      isFoodTrustFaceMonitorAvailable() ? 'AVAILABLE' : 'REQUIRES_DEVELOPMENT_BUILD'
    )
  );
  const activeSessionRef = useRef<{
    sessionId: string;
    ownerId: string;
    isPracticeOnly: boolean;
    requireMicrophone: boolean;
  } | null>(null);
  const micRecordingActiveRef = useRef(false);

  // Determine whether current route is a protected exam route (player or review)
  const segmentList = segments as string[];
  const leafSegment = segmentList[segmentList.length - 1] ?? '';
  const inExamGroup = segmentList.includes('(exam)');
  const isProtectedExamRoute =
    inExamGroup && (leafSegment === 'player' || leafSegment === 'review');

  const isMonitoredSession =
    snapshot.monitoringMode === 'MONITORED_LIVE' &&
    snapshot.state !== 'STOPPED' &&
    snapshot.state !== 'INACTIVE';

  const screenProtectionEnabled =
    EXAM_MONITORING_CONFIG.screenCaptureProtectionEnabled &&
    isProtectedExamRoute &&
    snapshot.state !== 'STOPPED' &&
    hasActiveSession;

  const cleanupTempAudioFile = useCallback(async (uri: string | null | undefined) => {
    if (!uri) return;
    try {
      const file = new ExpoFile(uri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Best-effort cleanup of app-private metering temp file
    }
  }, []);

  const stopMicrophoneMetering = useCallback(async () => {
    if (!micRecordingActiveRef.current) return;
    micRecordingActiveRef.current = false;
    try {
      const uri = recorder.uri;
      await recorder.stop();
      await cleanupTempAudioFile(uri);
    } catch {
      // ignore if already stopped
    }
  }, [cleanupTempAudioFile, recorder]);

  const startMicrophoneMetering = useCallback(async () => {
    const ctrl = controllerRef.current;
    if (!ctrl || micRecordingActiveRef.current) return;

    try {
      ctrl.markPermissionPromptInFlight();
      const perm = await AudioModule.getRecordingPermissionsAsync();
      let granted = perm.granted;
      let canAskAgain = perm.canAskAgain;
      if (!granted && canAskAgain) {
        const req = await AudioModule.requestRecordingPermissionsAsync();
        granted = req.granted;
        canAskAgain = req.canAskAgain;
      }

      if (!granted) {
        ctrl.updateMicrophoneStatus('permission_denied', {
          canAskAgain,
          errorCode: 'mic_permission_denied',
        });
        return;
      }

      ctrl.updateMicrophoneStatus('permission_granted');
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      micRecordingActiveRef.current = true;
      ctrl.updateMicrophoneStatus('metering_active');
    } catch {
      ctrl.updateMicrophoneStatus('unavailable', {
        errorCode: 'mic_init_failed',
      });
    }
  }, [recorder]);

  // Forward lightweight dB metering into snapshot without persisting any raw audio
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl || !micRecordingActiveRef.current) return;
    if (typeof recorderState.metering === 'number') {
      ctrl.updateMicrophoneStatus('metering_active', {
        meteringDb: recorderState.metering,
      });
    }
  }, [recorderState.metering]);

  useExamScreenProtection({
    enabled: screenProtectionEnabled,
    onStatusChange: (status) => {
      controllerRef.current?.updateScreenProtectionStatus(status);
    },
    onScreenCaptureDetected: () => {
      controllerRef.current?.recordEvent({
        eventType: 'SCREEN_CAPTURE_DETECTED',
        metadata: { platformSignal: true },
      });
    },
  });

  useExamAppLifecycle({
    enabled: isMonitoredSession && isProtectedExamRoute,
    onAppStateChange: (nextState) => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      ctrl.handleAppStateTransition(nextState);
      if (nextState === 'active') {
        setIsForeground(true);
        if (activeSessionRef.current?.requireMicrophone) {
          void startMicrophoneMetering();
        }
      } else {
        setIsForeground(false);
        void stopMicrophoneMetering();
      }
    },
  });

  const stopSessionMonitoring = useCallback(
    async (reason: string) => {
      await stopMicrophoneMetering();
      const ctrl = controllerRef.current;
      const meta = activeSessionRef.current;
      if (ctrl && meta) {
        ctrl.stopMonitoring(reason);
        const allEvents = ctrl.getEvents();
        await saveExamIntegrityEvents(meta.ownerId, meta.sessionId, allEvents);
        if (!meta.isPracticeOnly) {
          await recordExamIntegrityEvents({
            sessionId: meta.sessionId,
            events: allEvents.filter((e) => e.syncStatus === 'pending'),
          }).catch(() => {});
        }
      }
      controllerRef.current = null;
      activeSessionRef.current = null;
      setHasActiveSession(false);
      setRecoveryOpen(false);
      setDevViewerOpen(false);
    },
    [stopMicrophoneMetering]
  );

  // Release monitoring automatically when leaving player/review (submitted, results, home, logout)
  useEffect(() => {
    if (!isProtectedExamRoute && activeSessionRef.current) {
      void stopSessionMonitoring('left_protected_exam_route');
    }
  }, [isProtectedExamRoute, stopSessionMonitoring]);

  useEffect(() => {
    if (!savedProfile && activeSessionRef.current) {
      void stopSessionMonitoring('user_logged_out');
    }
  }, [savedProfile, stopSessionMonitoring]);

  const startSessionMonitoring = useCallback(
    async (params: StartSessionMonitoringParams) => {
      if (activeSessionRef.current?.sessionId === params.sessionId && controllerRef.current) {
        return;
      }
      if (activeSessionRef.current) {
        await stopSessionMonitoring('session_replaced');
      }

      const existingEvents = await loadExamIntegrityEvents(params.ownerId, params.sessionId);
      const ctrl = new ExamMonitoringController({
        examSessionId: params.sessionId,
        ownerId: params.ownerId,
        monitoringMode: params.monitoringMode,
        isPracticeOnly: params.isPracticeOnly,
        requireMicrophone: params.requireMicrophone ?? true,
        consentAccepted: params.consentAccepted,
        consentTimestamp: params.consentTimestamp,
        onSnapshotChange: (next) => {
          setSnapshot(next);
        },
        onEventRecorded: (_evt, allEvents) => {
          setEvents(allEvents);
          void saveExamIntegrityEvents(params.ownerId, params.sessionId, allEvents);
        },
      });
      ctrl.setEvents(existingEvents);
      setEvents(existingEvents);
      controllerRef.current = ctrl;
      activeSessionRef.current = {
        sessionId: params.sessionId,
        ownerId: params.ownerId,
        isPracticeOnly: params.isPracticeOnly,
        requireMicrophone: params.requireMicrophone ?? true,
      };
      setHasActiveSession(true);
      setSnapshot(ctrl.getSnapshot());

      if (params.monitoringMode === 'MONITORED_LIVE' && params.consentAccepted) {
        ctrl.updateCameraStatus('initializing');
        if (params.requireMicrophone !== false) {
          void startMicrophoneMetering();
        }
      }
    },
    [startMicrophoneMetering, stopSessionMonitoring]
  );

  const requestPermissionsAndRecover = useCallback(async () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;

    ctrl.markPermissionPromptInFlight();
    const cam = await requestCameraPerm();
    if (cam.granted) {
      ctrl.updateCameraStatus('initializing');
    } else {
      ctrl.updateCameraStatus('permission_denied', {
        canAskAgain: cam.canAskAgain,
        errorCode: 'camera_permission_denied',
      });
    }

    if (activeSessionRef.current?.requireMicrophone) {
      ctrl.markPermissionPromptInFlight();
      const mic = await requestMicPerm();
      if (mic.granted) {
        await startMicrophoneMetering();
      } else {
        ctrl.updateMicrophoneStatus('permission_denied', {
          canAskAgain: mic.canAskAgain,
          errorCode: 'mic_permission_denied',
        });
      }
    }
    setRecoveryOpen(false);
  }, [requestCameraPerm, requestMicPerm, startMicrophoneMetering]);

  const simulateDevInterruption = useCallback(
    (kind: 'camera_fail' | 'mic_interrupt' | 'perm_revoke' | 'recover') => {
      if (!__DEV__) return;
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      if (kind === 'camera_fail') {
        ctrl.updateCameraStatus('unavailable', {
          errorCode: 'sim_camera_init_failed',
          eventSource: 'SIMULATED_DEV',
        });
      } else if (kind === 'mic_interrupt') {
        ctrl.updateMicrophoneStatus('interrupted', {
          errorCode: 'sim_mic_interrupted',
          eventSource: 'SIMULATED_DEV',
        });
      } else if (kind === 'perm_revoke') {
        ctrl.updateCameraStatus('permission_denied', {
          canAskAgain: false,
          errorCode: 'sim_permission_revoked',
          eventSource: 'SIMULATED_DEV',
        });
      } else {
        ctrl.updateCameraStatus('active', { eventSource: 'SIMULATED_DEV' });
        ctrl.updateMicrophoneStatus('metering_active', { eventSource: 'SIMULATED_DEV' });
      }
    },
    []
  );

  const showCameraPreview =
    isProtectedExamRoute &&
    isForeground &&
    snapshot.monitoringMode === 'MONITORED_LIVE' &&
    snapshot.consentAccepted &&
    snapshot.state !== 'STOPPED';

  const handleFaceObservation = useCallback((obs: RawFaceFrameObservation) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    if (obs.processingDurationMs > FACE_DETECTION_CONFIG.overloadDurationThresholdMs) {
      setAnalysisIntervalMs(FACE_DETECTION_CONFIG.throttledAnalysisIntervalMs);
    }
    const emitted = faceMachineRef.current.processObservation(obs, {
      isReadinessStage: false,
    });
    const nextFace = faceMachineRef.current.getSnapshot();
    setFaceSnapshot(nextFace);

    for (const evt of emitted) {
      ctrl.recordEvent({
        eventType: evt.eventType,
        durationMs: evt.durationMs,
        eventSource: evt.source,
        metadata: evt.metadata,
      });
    }

    const mappedWarning: ExamMonitoringWarningKind =
      nextFace.activeGuidance === 'remain_alone'
        ? 'multiple_faces'
        : nextFace.activeGuidance === 'keep_face_visible'
        ? 'face_absent'
        : nextFace.activeGuidance === 'move_closer'
        ? 'face_too_far'
        : nextFace.activeGuidance === 'move_back'
        ? 'face_too_close'
        : nextFace.activeGuidance === 'center_face'
        ? 'face_off_center'
        : nextFace.activeGuidance === 'check_camera'
        ? 'camera_obstructed'
        : nextFace.activeGuidance === 'move_brighter' ||
          nextFace.activeGuidance === 'light_in_front'
        ? 'poor_lighting'
        : 'none';
    ctrl.setFaceWarning(mappedWarning);
  }, []);

  const contextValue = useMemo<ExamMonitoringContextValue>(
    () => ({
      snapshot,
      faceSnapshot,
      events,
      isMonitoredLive: snapshot.monitoringMode === 'MONITORED_LIVE',
      startSessionMonitoring,
      stopSessionMonitoring,
      requestPermissionsAndRecover,
      openRecoverySheet: () => setRecoveryOpen(true),
      openDevViewer: () => setDevViewerOpen(true),
      simulateDevInterruption,
      simulateFaceObservation: handleFaceObservation,
    }),
    [
      events,
      faceSnapshot,
      handleFaceObservation,
      requestPermissionsAndRecover,
      simulateDevInterruption,
      snapshot,
      startSessionMonitoring,
      stopSessionMonitoring,
    ]
  );

  return (
    <ExamMonitoringContext.Provider value={contextValue}>
      <View style={styles.root}>
        {children}

        {showCameraPreview ? (
          <View
            pointerEvents="none"
            style={[styles.cameraOverlay, { top: insets.top + 8 }]}
          >
            <ExamCameraPreview
              visible={showCameraPreview}
              cameraStatus={snapshot.cameraStatus}
              activeLabel={t.examMonitoring.cameraActive}
              unavailableLabel={t.examMonitoring.cameraUnavailableShort}
              accessibilityLabel={t.examMonitoring.cameraPreviewA11y}
              analysisIntervalMs={analysisIntervalMs}
              onFaceObservation={handleFaceObservation}
              onCameraReady={() => {
                controllerRef.current?.updateCameraStatus('active');
              }}
              onMountError={(msg) => {
                controllerRef.current?.updateCameraStatus('unavailable', {
                  errorCode: msg,
                });
              }}
            />
          </View>
        ) : null}

        <ExamPermissionRecoverySheet
          visible={recoveryOpen}
          title={t.examMonitoring.recoveryTitle}
          body={t.examMonitoring.recoveryBody}
          retryLabel={t.examMonitoring.retryPermissions}
          openSettingsLabel={t.examMonitoring.openSettings}
          dismissLabel={t.examMonitoring.dismiss}
          onRetry={() => void requestPermissionsAndRecover()}
          onDismiss={() => setRecoveryOpen(false)}
        />

        {__DEV__ ? (
          <ExamDevMonitoringViewer
            visible={devViewerOpen}
            snapshot={snapshot}
            faceSnapshot={faceSnapshot}
            events={events}
            onClose={() => setDevViewerOpen(false)}
            onSimulateCameraFail={() => simulateDevInterruption('camera_fail')}
            onSimulateMicInterrupt={() => simulateDevInterruption('mic_interrupt')}
            onSimulatePermRevoke={() => simulateDevInterruption('perm_revoke')}
            onRecoverAll={() => simulateDevInterruption('recover')}
            onSimulateFaceObservation={handleFaceObservation}
          />
        ) : null}
      </View>
    </ExamMonitoringContext.Provider>
  );
}

export function useExamMonitoring(): ExamMonitoringContextValue {
  const ctx = useContext(ExamMonitoringContext);
  if (!ctx) {
    throw new Error('useExamMonitoring must be used inside ExamMonitoringProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  cameraOverlay: {
    position: 'absolute',
    right: 16,
    zIndex: 40,
  },
});

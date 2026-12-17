import type {
  CameraMonitoringStatus,
  ExamMonitoringMode,
  ExamMonitoringSnapshot,
  ExamMonitoringState,
  ExamMonitoringWarningKind,
  MicrophoneMonitoringStatus,
  ScreenProtectionStatus,
} from '../../../types/exam';
import { EXAM_MONITORING_CONFIG } from './examMonitoringConfig';

export function createInitialMonitoringSnapshot(params: {
  monitoringMode: ExamMonitoringMode;
  isPracticeOnly: boolean;
  consentAccepted?: boolean;
  consentTimestamp?: string | null;
}): ExamMonitoringSnapshot {
  const consentAccepted = Boolean(params.consentAccepted);
  const state: ExamMonitoringState =
    params.monitoringMode === 'UNMONITORED_PRACTICE'
      ? 'INACTIVE'
      : consentAccepted
        ? 'INITIALIZING'
        : 'AWAITING_CONSENT';

  return {
    state,
    monitoringMode: params.monitoringMode,
    consentAccepted,
    consentTimestamp: consentAccepted ? (params.consentTimestamp ?? null) : null,
    cameraStatus: 'inactive',
    microphoneStatus: 'inactive',
    screenProtectionStatus: 'inactive',
    audioMeteringDb: null,
    interruptionCount: 0,
    activeWarning: 'none',
    lastErrorCode: null,
    isPracticeOnly: params.isPracticeOnly,
  };
}

export function isMicrophoneOperational(status: MicrophoneMonitoringStatus): boolean {
  return (
    status === 'permission_granted' ||
    status === 'audio_input_available' ||
    status === 'metering_active'
  );
}

/**
 * Derives the authoritative ExamMonitoringState from sub-component statuses.
 * Never returns ACTIVE when required monitoring capabilities have failed to initialize.
 */
export function deriveMonitoringState(params: {
  currentState: ExamMonitoringState;
  monitoringMode: ExamMonitoringMode;
  consentAccepted: boolean;
  cameraStatus: CameraMonitoringStatus;
  microphoneStatus: MicrophoneMonitoringStatus;
  requireMicrophone: boolean;
  isForeground: boolean;
  stopped: boolean;
}): ExamMonitoringState {
  if (params.stopped || params.currentState === 'STOPPED') {
    return 'STOPPED';
  }
  if (params.monitoringMode === 'UNMONITORED_PRACTICE') {
    return 'INACTIVE';
  }
  if (!params.consentAccepted) {
    return 'AWAITING_CONSENT';
  }
  if (!params.isForeground) {
    return 'INTERRUPTED';
  }

  if (
    params.cameraStatus === 'unavailable' ||
    params.cameraStatus === 'permission_denied' ||
    (params.requireMicrophone &&
      (params.microphoneStatus === 'unavailable' ||
        params.microphoneStatus === 'permission_denied'))
  ) {
    return 'UNAVAILABLE';
  }

  if (
    params.cameraStatus === 'interrupted' ||
    (params.requireMicrophone && params.microphoneStatus === 'interrupted')
  ) {
    return params.currentState === 'RECOVERING' ? 'RECOVERING' : 'INTERRUPTED';
  }

  if (
    params.cameraStatus === 'initializing' ||
    params.cameraStatus === 'inactive' ||
    (params.requireMicrophone &&
      (params.microphoneStatus === 'inactive' ||
        params.microphoneStatus === 'initializing'))
  ) {
    return 'INITIALIZING';
  }

  const cameraReady = params.cameraStatus === 'active';
  const micReady = !params.requireMicrophone || isMicrophoneOperational(params.microphoneStatus);

  if (cameraReady && micReady) {
    return 'ACTIVE';
  }

  return 'INITIALIZING';
}

export function resolveMonitoringWarning(params: {
  monitoringMode: ExamMonitoringMode;
  cameraStatus: CameraMonitoringStatus;
  microphoneStatus: MicrophoneMonitoringStatus;
  requireMicrophone: boolean;
  cameraCanAskAgain?: boolean;
  micCanAskAgain?: boolean;
  interruptionCount: number;
  isForeground: boolean;
}): ExamMonitoringWarningKind {
  if (params.monitoringMode === 'UNMONITORED_PRACTICE') {
    return 'none';
  }

  if (
    (params.cameraStatus === 'permission_denied' && params.cameraCanAskAgain === false) ||
    (params.requireMicrophone &&
      params.microphoneStatus === 'permission_denied' &&
      params.micCanAskAgain === false)
  ) {
    return 'permission_permanently_denied';
  }

  if (
    params.cameraStatus === 'unavailable' ||
    params.cameraStatus === 'interrupted' ||
    params.cameraStatus === 'permission_denied'
  ) {
    return 'camera_unavailable';
  }

  if (
    params.requireMicrophone &&
    (params.microphoneStatus === 'unavailable' ||
      params.microphoneStatus === 'interrupted' ||
      params.microphoneStatus === 'permission_denied')
  ) {
    return 'microphone_unavailable';
  }

  if (params.interruptionCount >= EXAM_MONITORING_CONFIG.repeatedInterruptionThreshold) {
    return 'repeated_interruptions';
  }
  if (params.interruptionCount === 1 && params.isForeground) {
    return 'first_interruption';
  }

  return 'none';
}

export function canDisplayCameraActiveIndicator(params: {
  state: ExamMonitoringState;
  cameraStatus: CameraMonitoringStatus;
  screenProtectionStatus?: ScreenProtectionStatus;
}): boolean {
  return params.state === 'ACTIVE' && params.cameraStatus === 'active';
}

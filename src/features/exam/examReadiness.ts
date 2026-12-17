import type { ExamEligibilityResult, ExamExecutionMode } from '../../types/exam';

export type ReadinessCheckState =
  | 'not_checked'
  | 'checking'
  | 'passed'
  | 'action_required'
  | 'permission_denied'
  | 'unavailable'
  | 'self_confirmed'
  | 'pending_monitoring';

export interface EnvironmentConfirmations {
  whiteWall: boolean;
  singlePerson: boolean;
  faceVisible: boolean;
}

export function evaluateCameraCheckState(params: {
  granted: boolean | null;
  canAskAgain?: boolean;
  previewReady: boolean;
  initError?: string | null;
  cameraUnavailable?: boolean;
}): ReadinessCheckState {
  if (params.cameraUnavailable) return 'unavailable';
  if (params.granted === null) return 'not_checked';
  if (!params.granted) {
    return params.canAskAgain === false ? 'permission_denied' : 'action_required';
  }
  if (params.initError) return 'action_required';
  return params.previewReady ? 'passed' : 'checking';
}

export function evaluateMicrophoneCheckState(params: {
  granted: boolean | null;
  canAskAgain?: boolean;
  unavailable?: boolean;
}): ReadinessCheckState {
  if (params.unavailable) return 'unavailable';
  if (params.granted === null) return 'not_checked';
  if (!params.granted) {
    return params.canAskAgain === false ? 'permission_denied' : 'action_required';
  }
  return 'passed';
}

export function evaluateNetworkCheckState(params: {
  checking: boolean;
  connected: boolean | null;
  offline?: boolean;
}): ReadinessCheckState {
  if (params.checking) return 'checking';
  if (params.offline) return 'action_required';
  if (params.connected === null) return 'not_checked';
  return params.connected ? 'passed' : 'unavailable';
}

export function areEnvironmentConfirmationsComplete(
  confirmations: EnvironmentConfirmations
): boolean {
  return (
    confirmations.whiteWall &&
    confirmations.singlePerson &&
    confirmations.faceVisible
  );
}

export function canContinueFromDeviceCheck(params: {
  cameraState: ReadinessCheckState;
  micState: ReadinessCheckState;
  networkState: ReadinessCheckState;
  confirmations: EnvironmentConfirmations;
  executionMode: ExamExecutionMode;
}): boolean {
  if (!areEnvironmentConfirmationsComplete(params.confirmations)) {
    return false;
  }
  if (params.cameraState !== 'passed') {
    return false;
  }
  if (params.executionMode === 'PRODUCTION') {
    return params.micState === 'passed' && params.networkState === 'passed';
  }
  // Practice / development preview allows proceeding if mic is unavailable or network is in preview fallback
  const micOk =
    params.micState === 'passed' ||
    params.micState === 'unavailable' ||
    params.micState === 'pending_monitoring';
  const netOk =
    params.networkState === 'passed' || params.networkState === 'unavailable';
  return micOk && netOk;
}

export function canStartExamFromReady(params: {
  declarationAccepted: boolean;
  deviceReady: boolean;
}): boolean {
  return params.declarationAccepted && params.deviceReady;
}

export type OverviewNoticeKind =
  | 'none'
  | 'checking'
  | 'offline'
  | 'missingBusiness'
  | 'backendUnavailable'
  | 'pendingApproval'
  | 'existingSession';

export function resolveOverviewNotice(params: {
  checking: boolean;
  hasBusiness: boolean;
  isOffline: boolean;
  backendReachable: boolean;
  eligibility: ExamEligibilityResult | null;
}): OverviewNoticeKind {
  if (params.checking) return 'checking';
  if (!params.hasBusiness) return 'missingBusiness';
  if (params.isOffline) return 'offline';
  if (!params.backendReachable || !params.eligibility) return 'backendUnavailable';
  if (params.eligibility.activeSessionId) return 'existingSession';
  if (
    !params.eligibility.eligible &&
    params.eligibility.reasonCode === 'INSUFFICIENT_ELIGIBLE_QUESTIONS'
  ) {
    return 'pendingApproval';
  }
  return 'none';
}

import type {
  CameraMonitoringStatus,
  ExamEventSource,
  ExamIntegrityEvent,
  ExamIntegrityEventType,
  ExamMonitoringMode,
  ExamMonitoringSnapshot,
  ExamMonitoringWarningKind,
  MicrophoneMonitoringStatus,
  ScreenProtectionStatus,
} from '../../../types/exam';
import {
  appendIntegrityEventWithDedup,
  buildIntegrityEvent,
  computeInterruptionDurationMs,
} from './examIntegrityEvents';
import { EXAM_MONITORING_CONFIG } from './examMonitoringConfig';
import {
  createInitialMonitoringSnapshot,
  deriveMonitoringState,
  resolveMonitoringWarning,
} from './examMonitoringState';

export interface ExamMonitoringControllerOptions {
  examSessionId: string;
  ownerId: string;
  monitoringMode: ExamMonitoringMode;
  isPracticeOnly: boolean;
  requireMicrophone?: boolean;
  consentAccepted?: boolean;
  consentTimestamp?: string | null;
  onEventRecorded?: (event: ExamIntegrityEvent, allEvents: ExamIntegrityEvent[]) => void;
  onSnapshotChange?: (snapshot: ExamMonitoringSnapshot) => void;
}

/**
 * Pure TypeScript controller coordinating examination monitoring state,
 * interruption tracking, warning deduplication, and clean resource release.
 */
export class ExamMonitoringController {
  private readonly examSessionId: string;
  private readonly ownerId: string;
  private readonly requireMicrophone: boolean;
  private readonly onEventRecorded?: (
    event: ExamIntegrityEvent,
    allEvents: ExamIntegrityEvent[]
  ) => void;
  private readonly onSnapshotChange?: (snapshot: ExamMonitoringSnapshot) => void;

  private snapshot: ExamMonitoringSnapshot;
  private events: ExamIntegrityEvent[] = [];
  private isForeground = true;
  private stopped = false;
  private backgroundedAtMs: number | null = null;
  private cameraInterruptedAtMs: number | null = null;
  private micInterruptedAtMs: number | null = null;
  private permissionPromptInFlightUntilMs = 0;
  private cameraCanAskAgain = true;
  private micCanAskAgain = true;
  private faceWarning: ExamMonitoringWarningKind = 'none';

  constructor(options: ExamMonitoringControllerOptions) {
    this.examSessionId = options.examSessionId;
    this.ownerId = options.ownerId;
    this.requireMicrophone = options.requireMicrophone ?? true;
    this.onEventRecorded = options.onEventRecorded;
    this.onSnapshotChange = options.onSnapshotChange;
    this.snapshot = createInitialMonitoringSnapshot({
      monitoringMode: options.monitoringMode,
      isPracticeOnly: options.isPracticeOnly,
      consentAccepted: options.consentAccepted,
      consentTimestamp: options.consentTimestamp,
    });
  }

  getSnapshot(): ExamMonitoringSnapshot {
    return this.snapshot;
  }

  getEvents(): ExamIntegrityEvent[] {
    return this.events;
  }

  setEvents(events: ExamIntegrityEvent[]): void {
    this.events = events;
  }

  markPermissionPromptInFlight(graceMs = EXAM_MONITORING_CONFIG.permissionPromptGraceMs): void {
    this.permissionPromptInFlightUntilMs = Date.now() + graceMs;
  }

  private emitSnapshot(next: ExamMonitoringSnapshot): void {
    this.snapshot = next;
    this.onSnapshotChange?.(next);
  }

  private recompute(
    patch: Partial<ExamMonitoringSnapshot>,
    errorCode?: string | null
  ): ExamMonitoringSnapshot {
    const cameraStatus = patch.cameraStatus ?? this.snapshot.cameraStatus;
    const microphoneStatus = patch.microphoneStatus ?? this.snapshot.microphoneStatus;
    const consentAccepted = patch.consentAccepted ?? this.snapshot.consentAccepted;
    const interruptionCount = patch.interruptionCount ?? this.snapshot.interruptionCount;
    const monitoringMode = patch.monitoringMode ?? this.snapshot.monitoringMode;

    const state = deriveMonitoringState({
      currentState: this.snapshot.state,
      monitoringMode,
      consentAccepted,
      cameraStatus,
      microphoneStatus,
      requireMicrophone: this.requireMicrophone,
      isForeground: this.isForeground,
      stopped: this.stopped,
    });

    const baseWarning = this.stopped
      ? 'none'
      : resolveMonitoringWarning({
          monitoringMode,
          cameraStatus,
          microphoneStatus,
          requireMicrophone: this.requireMicrophone,
          cameraCanAskAgain: this.cameraCanAskAgain,
          micCanAskAgain: this.micCanAskAgain,
          interruptionCount,
          isForeground: this.isForeground,
        });
    const activeWarning =
      baseWarning !== 'none' ? baseWarning : this.stopped ? 'none' : this.faceWarning;

    const next: ExamMonitoringSnapshot = {
      ...this.snapshot,
      ...patch,
      state,
      activeWarning,
      lastErrorCode: errorCode !== undefined ? errorCode : this.snapshot.lastErrorCode,
    };
    this.emitSnapshot(next);
    return next;
  }

  recordEvent(params: {
    eventType: ExamIntegrityEventType;
    durationMs?: number | null;
    eventSource?: ExamEventSource;
    metadata?: Record<string, string | number | boolean | null>;
  }): ExamIntegrityEvent | null {
    const evt = buildIntegrityEvent({
      examSessionId: this.examSessionId,
      ownerId: this.ownerId,
      eventType: params.eventType,
      durationMs: params.durationMs ?? null,
      monitoringMode: this.snapshot.monitoringMode,
      eventSource: params.eventSource ?? 'DEVICE_OBSERVED',
      metadata: params.metadata,
    });

    const nextEvents = appendIntegrityEventWithDedup(this.events, evt);
    if (nextEvents === this.events) {
      return null;
    }
    this.events = nextEvents;
    this.onEventRecorded?.(evt, this.events);
    return evt;
  }

  acceptConsent(timestampIso = new Date().toISOString()): ExamMonitoringSnapshot {
    if (this.stopped) return this.snapshot;
    this.recordEvent({
      eventType: 'MONITORING_CONSENT_ACCEPTED',
      metadata: { consentAccepted: true },
    });
    return this.recompute({
      consentAccepted: true,
      consentTimestamp: timestampIso,
    });
  }

  setFaceWarning(warning: ExamMonitoringWarningKind): ExamMonitoringSnapshot {
    if (this.stopped || this.faceWarning === warning) return this.snapshot;
    this.faceWarning = warning;
    return this.recompute({});
  }

  updateCameraStatus(
    status: CameraMonitoringStatus,
    options?: {
      canAskAgain?: boolean;
      errorCode?: string | null;
      eventSource?: ExamEventSource;
    }
  ): ExamMonitoringSnapshot {
    if (this.stopped) return this.snapshot;
    if (options?.canAskAgain !== undefined) {
      this.cameraCanAskAgain = options.canAskAgain;
    }

    const prevStatus = this.snapshot.cameraStatus;
    if (status === 'interrupted' || status === 'unavailable' || status === 'permission_denied') {
      if (this.cameraInterruptedAtMs === null) {
        this.cameraInterruptedAtMs = Date.now();
      }
      if (prevStatus !== status) {
        this.recordEvent({
          eventType: status === 'permission_denied' ? 'PERMISSION_REVOKED' : 'CAMERA_INTERRUPTED',
          eventSource: options?.eventSource,
          metadata: {
            resource: 'camera',
            status,
            errorCode: options?.errorCode ?? null,
          },
        });
      }
    } else if (status === 'active' && prevStatus !== 'active') {
      if (this.cameraInterruptedAtMs !== null) {
        const dur = computeInterruptionDurationMs(this.cameraInterruptedAtMs, Date.now());
        this.cameraInterruptedAtMs = null;
        this.recordEvent({
          eventType: 'CAMERA_RESTORED',
          durationMs: dur,
          eventSource: options?.eventSource,
        });
      } else if (this.snapshot.state !== 'ACTIVE') {
        this.recordEvent({
          eventType: 'MONITORING_STARTED',
          eventSource: options?.eventSource,
          metadata: { cameraActive: true },
        });
      }
    }

    return this.recompute({ cameraStatus: status }, options?.errorCode ?? null);
  }

  updateMicrophoneStatus(
    status: MicrophoneMonitoringStatus,
    options?: {
      canAskAgain?: boolean;
      meteringDb?: number | null;
      errorCode?: string | null;
      eventSource?: ExamEventSource;
    }
  ): ExamMonitoringSnapshot {
    if (this.stopped) return this.snapshot;
    if (options?.canAskAgain !== undefined) {
      this.micCanAskAgain = options.canAskAgain;
    }

    const prevStatus = this.snapshot.microphoneStatus;
    if (status === 'interrupted' || status === 'unavailable' || status === 'permission_denied') {
      if (this.micInterruptedAtMs === null) {
        this.micInterruptedAtMs = Date.now();
      }
      if (prevStatus !== status) {
        this.recordEvent({
          eventType:
            status === 'permission_denied' ? 'PERMISSION_REVOKED' : 'MICROPHONE_INTERRUPTED',
          eventSource: options?.eventSource,
          metadata: {
            resource: 'microphone',
            status,
            errorCode: options?.errorCode ?? null,
          },
        });
      }
    } else if (
      (status === 'metering_active' ||
        status === 'audio_input_available' ||
        status === 'permission_granted') &&
      this.micInterruptedAtMs !== null
    ) {
      const dur = computeInterruptionDurationMs(this.micInterruptedAtMs, Date.now());
      this.micInterruptedAtMs = null;
      this.recordEvent({
        eventType: 'MICROPHONE_RESTORED',
        durationMs: dur,
        eventSource: options?.eventSource,
      });
    }

    return this.recompute(
      {
        microphoneStatus: status,
        audioMeteringDb:
          options?.meteringDb !== undefined ? options.meteringDb : this.snapshot.audioMeteringDb,
      },
      options?.errorCode ?? null
    );
  }

  updateScreenProtectionStatus(
    status: ScreenProtectionStatus,
    eventSource: ExamEventSource = 'DEVICE_OBSERVED'
  ): ExamMonitoringSnapshot {
    const prev = this.snapshot.screenProtectionStatus;
    if (status === 'active' && prev !== 'active') {
      this.recordEvent({
        eventType: 'SCREEN_PROTECTION_ENABLED',
        eventSource,
      });
    } else if (status === 'released' && prev === 'active') {
      this.recordEvent({
        eventType: 'SCREEN_PROTECTION_RELEASED',
        eventSource,
      });
    }
    return this.recompute({ screenProtectionStatus: status });
  }

  handleAppStateTransition(
    nextAppState: 'active' | 'background' | 'inactive',
    eventSource: ExamEventSource = 'DEVICE_OBSERVED'
  ): ExamMonitoringSnapshot {
    if (this.stopped || this.snapshot.monitoringMode === 'UNMONITORED_PRACTICE') {
      return this.snapshot;
    }

    const nowMs = Date.now();
    if (nextAppState === 'background' || nextAppState === 'inactive') {
      if (nowMs < this.permissionPromptInFlightUntilMs) {
        return this.snapshot;
      }
      if (!this.isForeground) {
        return this.snapshot;
      }
      this.isForeground = false;
      this.backgroundedAtMs = nowMs;

      const eventType: ExamIntegrityEventType =
        nextAppState === 'background' ? 'APP_BACKGROUNDED' : 'FOCUS_LOST';
      this.recordEvent({
        eventType,
        eventSource,
        metadata: { appState: nextAppState },
      });

      return this.recompute({
        interruptionCount: this.snapshot.interruptionCount + 1,
      });
    }

    if (nextAppState === 'active' && !this.isForeground) {
      this.isForeground = true;
      const dur = computeInterruptionDurationMs(this.backgroundedAtMs, nowMs);
      this.backgroundedAtMs = null;

      this.recordEvent({
        eventType: 'APP_RESUMED',
        durationMs: dur,
        eventSource,
      });

      return this.recompute({});
    }

    return this.snapshot;
  }

  stopMonitoring(reason: string): ExamMonitoringSnapshot {
    if (this.stopped) return this.snapshot;
    this.stopped = true;
    this.isForeground = true;

    this.recordEvent({
      eventType: 'MONITORING_STOPPED',
      metadata: { reason },
    });

    const next: ExamMonitoringSnapshot = {
      ...this.snapshot,
      state: 'STOPPED',
      cameraStatus: 'inactive',
      microphoneStatus: 'inactive',
      screenProtectionStatus:
        this.snapshot.screenProtectionStatus === 'active'
          ? 'released'
          : this.snapshot.screenProtectionStatus,
      audioMeteringDb: null,
      activeWarning: 'none',
    };
    this.emitSnapshot(next);
    return next;
  }
}

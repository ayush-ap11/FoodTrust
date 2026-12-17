import type {
  ExamEventSource,
  ExamFaceDetectionSnapshot,
  ExamFaceDetectionState,
  ExamFaceDetectorAvailability,
  ExamIntegrityEventType,
  NormalizedFaceBox,
  RawFaceFrameObservation,
} from '../../../types/exam';
import {
  assessBackgroundSuitability,
  assessLightingQuality,
} from './backgroundAssessment';
import { FACE_DETECTION_CONFIG } from './faceDetectionConfig';

export interface FaceDetectionEmittedEvent {
  eventType: ExamIntegrityEventType;
  timestampMs: number;
  durationMs: number | null;
  source: ExamEventSource;
  metadata: Record<string, string | number | boolean | null>;
}

function classifySingleFaceGeometry(face: NormalizedFaceBox): ExamFaceDetectionState {
  const halfW = face.widthRatio / 2;
  const halfH = face.heightRatio / 2;
  const margin = FACE_DETECTION_CONFIG.edgeMargin;

  if (
    face.centerX - halfW < margin ||
    face.centerX + halfW > 1 - margin ||
    face.centerY - halfH < margin ||
    face.centerY + halfH > 1 - margin
  ) {
    return 'FACE_PARTIALLY_VISIBLE';
  }

  if (face.widthRatio > FACE_DETECTION_CONFIG.maxFaceWidthRatio) {
    return 'FACE_TOO_CLOSE';
  }
  if (face.widthRatio < FACE_DETECTION_CONFIG.minFaceWidthRatio) {
    return 'FACE_TOO_FAR';
  }

  if (
    Math.abs(face.centerX - 0.5) > FACE_DETECTION_CONFIG.centerToleranceX ||
    Math.abs(face.centerY - 0.5) > FACE_DETECTION_CONFIG.centerToleranceY
  ) {
    return 'FACE_OFF_CENTER';
  }

  return 'ONE_FACE';
}

/**
 * Temporal smoothing state machine for B11.2 on-device face, background, and lighting.
 * Designed for deterministic controlled-clock testing and zero single-frame flicker.
 */
export class FaceDetectionStateMachine {
  private snapshot: ExamFaceDetectionSnapshot;

  private absenceStartedAtMs: number | null = null;
  private absenceStartedEventSent = false;
  private absenceProlongedEventSent = false;

  private multiFaceStartedAtMs: number | null = null;
  private multiFaceEventSent = false;

  private obstructionStartedAtMs: number | null = null;
  private obstructionEventSent = false;

  private positionIssueSinceMs: number | null = null;
  private positionEventSentFor: ExamFaceDetectionState | null = null;

  private lightingIssueSinceMs: number | null = null;
  private lightingEventSent = false;
  private backgroundGuidanceSent = false;

  private oneFaceStableSinceMs: number | null = null;
  private lastBgEvaluatedAtMs = 0;
  private frameTimestampsMs: number[] = [];

  constructor(availability: ExamFaceDetectorAvailability) {
    this.snapshot = {
      availability,
      state: availability === 'AVAILABLE' ? 'INITIALIZING' : 'DETECTION_UNAVAILABLE',
      faceCount: 0,
      backgroundStatus: 'UNAVAILABLE',
      lightingStatus: 'UNAVAILABLE',
      processingDurationMs: 0,
      analyzedFps: 0,
      activeGuidance: 'none',
      lastUpdatedAtMs: 0,
    };
  }

  getSnapshot(): ExamFaceDetectionSnapshot {
    return this.snapshot;
  }

  setAvailability(
    availability: ExamFaceDetectorAvailability,
    nowMs = Date.now(),
    source: ExamEventSource = 'DEVICE_OBSERVED'
  ): FaceDetectionEmittedEvent[] {
    const prev = this.snapshot.availability;
    if (prev === availability) return [];

    const events: FaceDetectionEmittedEvent[] = [];
    if (availability !== 'AVAILABLE') {
      this.snapshot = {
        ...this.snapshot,
        availability,
        state: 'DETECTION_UNAVAILABLE',
        activeGuidance: 'none',
        lastUpdatedAtMs: nowMs,
      };
      events.push({
        eventType: 'DETECTION_UNAVAILABLE',
        timestampMs: nowMs,
        durationMs: null,
        source,
        metadata: { availability },
      });
    } else {
      this.snapshot = {
        ...this.snapshot,
        availability,
        state: 'INITIALIZING',
        lastUpdatedAtMs: nowMs,
      };
      events.push({
        eventType: 'DETECTION_RESTORED',
        timestampMs: nowMs,
        durationMs: null,
        source,
        metadata: { availability },
      });
    }
    return events;
  }

  processObservation(
    obs: RawFaceFrameObservation,
    options?: { isReadinessStage?: boolean }
  ): FaceDetectionEmittedEvent[] {
    const nowMs = obs.timestampMs;
    const events: FaceDetectionEmittedEvent[] = [];

    // Update FPS window (last 2 seconds)
    this.frameTimestampsMs = this.frameTimestampsMs
      .filter((t) => nowMs - t <= 2000)
      .concat(nowMs);
    const analyzedFps = Number((this.frameTimestampsMs.length / 2).toFixed(1));

    const lightingStatus = assessLightingQuality(obs);
    const bgInterval = options?.isReadinessStage
      ? FACE_DETECTION_CONFIG.readinessBackgroundIntervalMs
      : FACE_DETECTION_CONFIG.examBackgroundIntervalMs;

    let backgroundStatus = this.snapshot.backgroundStatus;
    if (nowMs - this.lastBgEvaluatedAtMs >= bgInterval || backgroundStatus === 'UNAVAILABLE') {
      backgroundStatus = assessBackgroundSuitability(obs, lightingStatus);
      this.lastBgEvaluatedAtMs = nowMs;
      if (
        options?.isReadinessStage &&
        backgroundStatus === 'POSSIBLY_UNSUITABLE' &&
        !this.backgroundGuidanceSent
      ) {
        this.backgroundGuidanceSent = true;
        events.push({
          eventType: 'BACKGROUND_GUIDANCE_SHOWN',
          timestampMs: nowMs,
          durationMs: null,
          source: obs.source,
          metadata: { backgroundStatus },
        });
      }
    }

    // 1. Camera obstruction check
    if (lightingStatus === 'OBSTRUCTED') {
      if (this.obstructionStartedAtMs === null) {
        this.obstructionStartedAtMs = nowMs;
      }
      const obstructedDur = nowMs - this.obstructionStartedAtMs;
      if (obstructedDur >= FACE_DETECTION_CONFIG.obstructionHoldMs) {
        if (!this.obstructionEventSent) {
          this.obstructionEventSent = true;
          events.push({
            eventType: 'CAMERA_OBSTRUCTED',
            timestampMs: nowMs,
            durationMs: obstructedDur,
            source: obs.source,
            metadata: { meanLuma: Math.round(obs.frameMeanLuma) },
          });
        }
        this.snapshot = {
          ...this.snapshot,
          availability: 'AVAILABLE',
          state: 'CAMERA_OBSTRUCTED',
          faceCount: obs.faceCount,
          backgroundStatus,
          lightingStatus,
          processingDurationMs: obs.processingDurationMs,
          analyzedFps,
          activeGuidance: 'check_camera',
          lastUpdatedAtMs: nowMs,
        };
        return events;
      }
    } else {
      this.obstructionStartedAtMs = null;
      this.obstructionEventSent = false;
    }

    // 2. Multiple faces check (2s guidance, 5s integrity event)
    if (obs.faceCount > 1) {
      this.absenceStartedAtMs = null;
      this.oneFaceStableSinceMs = null;
      this.positionIssueSinceMs = null;

      if (this.multiFaceStartedAtMs === null) {
        this.multiFaceStartedAtMs = nowMs;
      }
      const multiDur = nowMs - this.multiFaceStartedAtMs;
      if (multiDur >= FACE_DETECTION_CONFIG.multiFaceEventMs && !this.multiFaceEventSent) {
        this.multiFaceEventSent = true;
        events.push({
          eventType: 'MULTIPLE_FACES_DETECTED',
          timestampMs: nowMs,
          durationMs: multiDur,
          source: obs.source,
          metadata: { faceCount: obs.faceCount },
        });
      }

      const showMultiWarning = multiDur >= FACE_DETECTION_CONFIG.multiFaceGuidanceMs;
      this.snapshot = {
        ...this.snapshot,
        availability: 'AVAILABLE',
        state: showMultiWarning ? 'MULTIPLE_FACES' : this.snapshot.state,
        faceCount: obs.faceCount,
        backgroundStatus,
        lightingStatus,
        processingDurationMs: obs.processingDurationMs,
        analyzedFps,
        activeGuidance: showMultiWarning ? 'remain_alone' : this.snapshot.activeGuidance,
        lastUpdatedAtMs: nowMs,
      };
      return events;
    }

    // 3. Zero faces check (0-2s no warning, 3s guidance, 10s prolonged event)
    if (obs.faceCount === 0) {
      this.oneFaceStableSinceMs = null;
      this.positionIssueSinceMs = null;

      if (this.absenceStartedAtMs === null) {
        this.absenceStartedAtMs = nowMs;
      }
      const absenceDur = nowMs - this.absenceStartedAtMs;

      if (
        absenceDur >= FACE_DETECTION_CONFIG.absenceGuidanceMs &&
        !this.absenceStartedEventSent
      ) {
        this.absenceStartedEventSent = true;
        events.push({
          eventType: 'FACE_ABSENCE_STARTED',
          timestampMs: nowMs,
          durationMs: absenceDur,
          source: obs.source,
          metadata: { lightingStatus },
        });
      }

      if (
        absenceDur >= FACE_DETECTION_CONFIG.absenceProlongedMs &&
        !this.absenceProlongedEventSent
      ) {
        this.absenceProlongedEventSent = true;
        events.push({
          eventType: 'FACE_ABSENCE_PROLONGED',
          timestampMs: nowMs,
          durationMs: absenceDur,
          source: obs.source,
          metadata: { lightingStatus },
        });
      }

      const showAbsence = absenceDur >= FACE_DETECTION_CONFIG.absenceGuidanceMs;
      const lightingPoor =
        lightingStatus === 'DARK' ||
        lightingStatus === 'OVEREXPOSED' ||
        lightingStatus === 'BACKLIT';

      this.snapshot = {
        ...this.snapshot,
        availability: 'AVAILABLE',
        state: showAbsence
          ? lightingPoor
            ? 'INSUFFICIENT_LIGHT'
            : 'NO_FACE'
          : this.snapshot.state,
        faceCount: 0,
        backgroundStatus,
        lightingStatus,
        processingDurationMs: obs.processingDurationMs,
        analyzedFps,
        activeGuidance: showAbsence
          ? lightingStatus === 'DARK'
            ? 'move_brighter'
            : lightingStatus === 'BACKLIT'
              ? 'light_in_front'
              : 'keep_face_visible'
          : this.snapshot.activeGuidance,
        lastUpdatedAtMs: nowMs,
      };
      return events;
    }

    // 4. Single face present — handle recovery & geometry guidance
    if (this.oneFaceStableSinceMs === null) {
      this.oneFaceStableSinceMs = nowMs;
    }
    const stableOneDur = nowMs - this.oneFaceStableSinceMs;

    if (stableOneDur >= FACE_DETECTION_CONFIG.recoveryHoldMs) {
      if (this.absenceStartedAtMs !== null) {
        const dur = nowMs - this.absenceStartedAtMs;
        if (this.absenceStartedEventSent) {
          events.push({
            eventType: 'FACE_VISIBILITY_RESTORED',
            timestampMs: nowMs,
            durationMs: dur,
            source: obs.source,
            metadata: {},
          });
        }
        this.absenceStartedAtMs = null;
        this.absenceStartedEventSent = false;
        this.absenceProlongedEventSent = false;
      }

      if (this.multiFaceStartedAtMs !== null) {
        const dur = nowMs - this.multiFaceStartedAtMs;
        if (this.multiFaceEventSent) {
          events.push({
            eventType: 'MULTIPLE_FACES_RESOLVED',
            timestampMs: nowMs,
            durationMs: dur,
            source: obs.source,
            metadata: {},
          });
        }
        this.multiFaceStartedAtMs = null;
        this.multiFaceEventSent = false;
      }
    }

    const geometryState: ExamFaceDetectionState = obs.primaryFace
      ? classifySingleFaceGeometry(obs.primaryFace)
      : 'ONE_FACE';

    let nextState: ExamFaceDetectionState = 'ONE_FACE';
    let nextGuidance: ExamFaceDetectionSnapshot['activeGuidance'] = 'none';

    if (geometryState !== 'ONE_FACE') {
      if (this.positionIssueSinceMs === null) {
        this.positionIssueSinceMs = nowMs;
      }
      if (nowMs - this.positionIssueSinceMs >= FACE_DETECTION_CONFIG.positionWarningHoldMs) {
        nextState = geometryState;
        nextGuidance =
          geometryState === 'FACE_TOO_CLOSE'
            ? 'move_back'
            : geometryState === 'FACE_TOO_FAR'
              ? 'move_closer'
              : 'center_face';

        if (this.positionEventSentFor !== geometryState) {
          this.positionEventSentFor = geometryState;
          events.push({
            eventType: 'FACE_POSITION_WARNING',
            timestampMs: nowMs,
            durationMs: nowMs - this.positionIssueSinceMs,
            source: obs.source,
            metadata: { geometryState },
          });
        }
      }
    } else {
      this.positionIssueSinceMs = null;
      this.positionEventSentFor = null;
    }

    // Secondary lighting/background guidance if face geometry is fine
    if (nextGuidance === 'none') {
      if (
        lightingStatus === 'DARK' ||
        lightingStatus === 'OVEREXPOSED' ||
        lightingStatus === 'BACKLIT'
      ) {
        if (this.lightingIssueSinceMs === null) {
          this.lightingIssueSinceMs = nowMs;
        }
        if (nowMs - this.lightingIssueSinceMs >= FACE_DETECTION_CONFIG.lightingWarningHoldMs) {
          nextState = 'INSUFFICIENT_LIGHT';
          nextGuidance =
            lightingStatus === 'BACKLIT' ? 'light_in_front' : 'move_brighter';
          if (!this.lightingEventSent) {
            this.lightingEventSent = true;
            events.push({
              eventType: 'LIGHTING_GUIDANCE_SHOWN',
              timestampMs: nowMs,
              durationMs: nowMs - this.lightingIssueSinceMs,
              source: obs.source,
              metadata: { lightingStatus },
            });
          }
        }
      } else {
        this.lightingIssueSinceMs = null;
        this.lightingEventSent = false;
        if (options?.isReadinessStage && backgroundStatus === 'POSSIBLY_UNSUITABLE') {
          nextGuidance = 'sit_white_wall';
        }
      }
    }

    this.snapshot = {
      ...this.snapshot,
      availability: 'AVAILABLE',
      state: nextState,
      faceCount: 1,
      backgroundStatus,
      lightingStatus,
      processingDurationMs: obs.processingDurationMs,
      analyzedFps,
      activeGuidance: nextGuidance,
      lastUpdatedAtMs: nowMs,
    };
    return events;
  }
}

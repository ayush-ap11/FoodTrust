import type {
  ExamBackgroundStatus,
  ExamLightingStatus,
  RawFaceFrameObservation,
} from '../../../types/exam';
import { FACE_DETECTION_CONFIG } from './faceDetectionConfig';

/**
 * Lightweight, conservative frame-quality & lighting assessment.
 * Avoids assessing lighting from skin tone; uses overall frame luma & std-dev.
 */
export function assessLightingQuality(obs: RawFaceFrameObservation): ExamLightingStatus {
  if (obs.frameMeanLuma <= 0 && obs.frameLumaStdDev <= 0 && obs.backgroundSampleCount === 0) {
    return 'UNAVAILABLE';
  }

  if (
    obs.frameMeanLuma <= FACE_DETECTION_CONFIG.obstructedMaxLuma &&
    obs.frameLumaStdDev <= FACE_DETECTION_CONFIG.obstructedMaxStdDev
  ) {
    return 'OBSTRUCTED';
  }

  if (obs.frameMeanLuma < FACE_DETECTION_CONFIG.darkMinLuma) {
    return 'DARK';
  }

  if (obs.frameOverexposedRatio >= FACE_DETECTION_CONFIG.overexposedMaxRatio) {
    return 'OVEREXPOSED';
  }

  if (
    obs.backgroundSampleCount >= FACE_DETECTION_CONFIG.minBackgroundSamples &&
    obs.backgroundMeanLuma - obs.frameMeanLuma >= FACE_DETECTION_CONFIG.backlitBgMinusFrameLuma
  ) {
    return 'BACKLIT';
  }

  return 'ADEQUATE';
}

/**
 * Conservative on-device peripheral background suitability assessment.
 * Excludes detected face/foreground; returns UNCERTAIN or INSUFFICIENT_BACKGROUND
 * when reliable peripheral samples are lacking. Never claims proof of a physical wall.
 */
export function assessBackgroundSuitability(
  obs: RawFaceFrameObservation,
  lightingStatus: ExamLightingStatus
): ExamBackgroundStatus {
  if (lightingStatus === 'UNAVAILABLE' || lightingStatus === 'OBSTRUCTED') {
    return 'UNAVAILABLE';
  }

  if (lightingStatus === 'DARK' || lightingStatus === 'OVEREXPOSED' || lightingStatus === 'BACKLIT') {
    return 'POOR_LIGHTING';
  }

  if (obs.backgroundSampleCount < FACE_DETECTION_CONFIG.minBackgroundSamples) {
    return 'INSUFFICIENT_BACKGROUND';
  }

  if (obs.backgroundMeanLuma < FACE_DETECTION_CONFIG.minSuitableBgLuma) {
    return 'UNCERTAIN';
  }

  if (
    obs.backgroundChromaSaturation > FACE_DETECTION_CONFIG.maxSuitableBgSaturation ||
    obs.backgroundLumaVariance > FACE_DETECTION_CONFIG.maxSuitableBgVariance
  ) {
    return 'POSSIBLY_UNSUITABLE';
  }

  return 'SUITABLE';
}

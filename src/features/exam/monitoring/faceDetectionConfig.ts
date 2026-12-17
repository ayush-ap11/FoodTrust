/**
 * FoodTrust B11.2 — Configurable Face Detection, Background & Lighting Thresholds
 */

export const FACE_DETECTION_CONFIG = {
  /** Target analysis interval (250ms = 4 fps, within 3–5 fps). */
  analysisIntervalMs: 250,
  /** Reduced analysis interval when device detector is overloaded. */
  throttledAnalysisIntervalMs: 500,
  overloadDurationThresholdMs: 220,
  /** Background evaluation cadence (ms). */
  readinessBackgroundIntervalMs: 1200,
  examBackgroundIntervalMs: 3000,

  /** Face absence thresholds (ms). */
  absenceGuidanceMs: 3000,
  absenceProlongedMs: 10000,

  /** Multiple-face thresholds (ms). */
  multiFaceGuidanceMs: 2000,
  multiFaceEventMs: 5000,

  /** Temporal smoothing hold before showing positioning / quality warnings (ms). */
  positionWarningHoldMs: 1500,
  lightingWarningHoldMs: 2000,
  obstructionHoldMs: 2000,
  recoveryHoldMs: 800,

  /** Normalized bounding-box thresholds (0..1). */
  minFaceWidthRatio: 0.16,
  maxFaceWidthRatio: 0.62,
  centerToleranceX: 0.24,
  centerToleranceY: 0.26,
  edgeMargin: 0.04,

  /** Lighting & camera obstruction thresholds (0..255 luma). */
  obstructedMaxLuma: 18,
  obstructedMaxStdDev: 7,
  darkMinLuma: 42,
  overexposedMaxRatio: 0.55,
  backlitBgMinusFrameLuma: 75,

  /** Conservative peripheral background thresholds (white / off-white / cream). */
  minBackgroundSamples: 25,
  minSuitableBgLuma: 115,
  /** Allows warm/cream indoor lighting while flagging vivid coloured walls. */
  maxSuitableBgSaturation: 28,
  /** Allows normal indoor gradients/shadows while flagging busy/patterned walls. */
  maxSuitableBgVariance: 1650,
} as const;

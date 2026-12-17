/**
 * FoodTrust B11.1 — Examination Monitoring Configuration
 *
 * Centralizes timing thresholds, UI dimensions, and privacy caps for
 * on-device monitoring without introducing unnecessary infrastructure.
 */

export const EXAM_MONITORING_CONFIG = {
  /** Compact front-camera preview dimensions (within 72–96dp specification). */
  cameraPreviewWidthDp: 72,
  cameraPreviewHeightDp: 84,
  /** Minimum interval between identical lifecycle events to prevent duplicates. */
  lifecycleDebounceMs: 1200,
  /** Grace window when an OS permission prompt temporarily blurs the app. */
  permissionPromptGraceMs: 4500,
  /** Maximum integrity events persisted per session locally. */
  maxLocalEventsPerSession: 200,
  /** Interruption threshold before escalating warning copy. */
  repeatedInterruptionThreshold: 2,
  /** Audio metering poll interval in milliseconds. */
  audioMeteringIntervalMs: 250,
  /** Screen capture protection key for expo-screen-capture. */
  screenProtectionKey: 'foodtrust-exam-protected',
  /**
   * Temporary prototype toggle: disabled so screenshots & screen recordings
   * can be captured for UI review without FLAG_SECURE blocking.
   */
  screenCaptureProtectionEnabled: false,
} as const;

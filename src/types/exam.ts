import type {
  BusinessCategoryId,
  FoodTypeId,
  LanguageCode,
  PracticeQuestionKey,
} from './profile';

export type ExamTopicId =
  | 'personal_hygiene'
  | 'water_ice_safety'
  | 'food_prep_handling'
  | 'food_storage_refrigeration'
  | 'cross_contamination'
  | 'utensils_equipment'
  | 'cooking_frying_oil'
  | 'cleaning_sanitation'
  | 'waste_pest_management'
  | 'food_spoilage_leftovers'
  | 'packaging_sourcing'
  | 'allergens'
  | 'fssai_awareness';

export type ExamDifficulty = 'easy' | 'medium' | 'advanced';

export type ExamQuestionStyle = 'scenario' | 'knowledge' | 'regulatory';

export type ExamApplicabilityScope =
  | 'GENERAL'
  | 'BUSINESS_SPECIFIC'
  | 'FOOD_SPECIFIC'
  | 'PRACTICE_SPECIFIC';

export type ExamReviewStatus =
  | 'DRAFT'
  | 'SOURCE_VERIFIED'
  | 'REVIEW_PENDING'
  | 'APPROVED'
  | 'RETIRED';

export type ExamOptionKey = 'A' | 'B' | 'C' | 'D';

export interface ExamSourceReference {
  sourceOrganization: string;
  documentTitle: string;
  sourceUrl: string;
  sectionOrPage: string;
  reviewDate: string;
  classification: 'regulatory' | 'advisory';
  verificationStatus: 'VERIFIED' | 'AWAITING_SOURCE_VERIFICATION';
}

export interface ExamTopicDefinition {
  id: ExamTopicId;
  targetQuestionCount: number;
  title: Record<LanguageCode, string>;
}

/**
 * Sanitized client-safe option delivered to the React Native app during an exam.
 * Contains NO correctness flag.
 */
export interface SanitizedExamOption {
  optionId: string;
  optionKey: ExamOptionKey;
  text: string;
}

/**
 * Sanitized client-safe question delivered to the React Native app during an exam.
 * Never includes correct_option_id or answer explanations.
 */
export interface SanitizedExamQuestion {
  id: string;
  questionCode: string;
  questionVersion: number;
  bankVersion: string;
  topicId: ExamTopicId;
  difficulty: ExamDifficulty;
  questionStyle: ExamQuestionStyle;
  applicabilityScope: ExamApplicabilityScope;
  criticalSafetyTopic: boolean;
  language: LanguageCode;
  prompt: string;
  options: SanitizedExamOption[];
}

/**
 * Administrative / backend-only question bank record.
 * NEVER import or bundle this structure with populated answer keys into src/ runtime.
 */
export interface ExamQuestionBankRecord {
  id: string;
  questionCode: string;
  questionVersion: number;
  bankVersion: string;
  topicId: ExamTopicId;
  difficulty: ExamDifficulty;
  questionStyle: ExamQuestionStyle;
  applicabilityScope: ExamApplicabilityScope;
  businessCategoryIds: BusinessCategoryId[];
  foodTypeIds: FoodTypeId[];
  practiceTags: PracticeQuestionKey[];
  criticalSafetyTopic: boolean;
  prompts: Record<LanguageCode, string>;
  options: {
    optionId: string;
    optionKey: ExamOptionKey;
    text: Record<LanguageCode, string>;
  }[];
  correctOptionId: string;
  explanations: Record<LanguageCode, string>;
  sourceReferences: ExamSourceReference[];
  reviewStatus: ExamReviewStatus;
  humanLanguageReviewPending: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExamConfiguration {
  configVersion: string;
  bankVersion: string;
  questionsPerExam: number;
  durationMinutes: number;
  generalQuestionCount: number;
  contextSpecificQuestionCount: number;
  optionsPerQuestion: number;
  correctAnswersPerQuestion: number;
  negativeMarkingEnabled: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  supportedLanguages: LanguageCode[];
  questionDurationSeconds?: number;
  questionWarningSeconds?: number;
  autoAdvanceOnQuestionExpiry?: boolean;
  lockExpiredQuestions?: boolean;
  strictForwardOnly?: boolean;
}

export type ExamSessionStatus =
  | 'CREATED'
  | 'READY'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'EVALUATED'
  | 'UNDER_REVIEW';

export type ExamExecutionMode = 'PRODUCTION' | 'DEVELOPMENT';

export type ExamReadinessState = 'PENDING' | 'READY' | 'BLOCKED' | 'WAIVED';

/**
 * Extensible readiness & integrity contract for B10.3 and B11 proctoring.
 * No camera/mic capture occurs in B10.2.
 */
export interface ExamProctoringReadinessContract {
  readinessStatus: ExamReadinessState;
  backgroundPlainWhite: boolean | null;
  singleCandidatePresent: boolean | null;
  lightingAdequate: boolean | null;
  faceVisible: boolean | null;
  cameraPermitted: boolean | null;
  microphonePermitted: boolean | null;
  consentAccepted: boolean;
  monitoringDisclosed: boolean;
  integrityEventsCount: number;
}

export interface ExamEligibilityResult {
  eligible: boolean;
  reasonCode:
    | 'ELIGIBLE'
    | 'INSUFFICIENT_ELIGIBLE_QUESTIONS'
    | 'BUSINESS_NOT_FOUND'
    | 'UNAUTHORIZED'
    | 'DEV_MODE_DISABLED';
  executionMode: ExamExecutionMode;
  totalEligibleQuestions: number;
  activeSessionId: string | null;
}

export interface ExamSessionRecord {
  id: string;
  ownerId: string;
  businessId: string;
  assessmentId: string | null;
  bankVersion: string;
  configurationVersion: string;
  language: LanguageCode;
  status: ExamSessionStatus;
  executionMode: ExamExecutionMode;
  isPracticeOnly: boolean;
  totalQuestions: number;
  durationSeconds: number;
  readiness: ExamProctoringReadinessContract;
  createdAt: string;
  startedAt: string | null;
  expiresAt: string | null;
  submittedAt: string | null;
  updatedAt: string;
}

export interface ExamSessionOptionItem {
  sessionOptionId: string;
  optionId: string;
  displayOrder: number;
  text: string;
}

export interface ExamSessionQuestionItem {
  sessionQuestionId: string;
  orderIndex: number;
  questionCode: string;
  topicId: ExamTopicId;
  difficulty: ExamDifficulty;
  questionStyle: ExamQuestionStyle;
  criticalSafetyTopic: boolean;
  prompt: string;
  options: ExamSessionOptionItem[];
}

export interface ExamSessionPayload {
  session: ExamSessionRecord;
  questions: ExamSessionQuestionItem[];
}

export type ExamResponseSyncStatus =
  | 'saved_locally'
  | 'syncing'
  | 'saved_to_server'
  | 'sync_failed'
  | 'submission_pending'
  | 'submitted'
  | 'expired';

export type ExamNavigationMode = 'normal' | 'pending_review';

export interface ExamCandidateResponse {
  sessionQuestionId: string;
  selectedOptionId: string | null;
  markedForReview: boolean;
  revision: number;
  syncStatus: ExamResponseSyncStatus;
  updatedAt: string;
  timeSpentSeconds?: number;
  timedOut?: boolean;
  locked?: boolean;
}

export interface ExamSubmitSummary {
  status: ExamSessionStatus;
  submittedAt: string;
  totalQuestions: number;
  answeredCount: number;
  unansweredCount: number;
  markedCount: number;
  isPracticeOnly: boolean;
  serverNow: string;
}

export type ExamDevScenarioId =
  | 'A_STANDARD_25'
  | 'B_QUICK_5'
  | 'C_EXPIRY_30S'
  | 'D_RESUME'
  | 'E_OFFLINE_RECOVERY'
  | 'F_LONG_TEXT'
  | 'G_PENDING_REVIEW'
  | 'H_LAST_PENDING'
  | 'I_QUESTION_TIMEOUT'
  | 'J_MIXED_REVIEW'
  | 'K_RAPID_INTERACTION'
  | 'M_EXCELLENT_96'
  | 'N_GOOD_80'
  | 'O_QUALIFIED_60'
  | 'P_NEEDS_IMPROVEMENT_40'
  | 'Q_ALL_UNANSWERED_0'
  | 'R_PERFECT_100'
  | 'S_QUESTION_TIMEOUT_EVAL'
  | 'T_EVALUATION_FAILURE'
  | 'U_LIVE_PRACTICE_5'
  | 'V_CAMERA_MONITORING'
  | 'W_MICROPHONE_MONITORING'
  | 'X_APP_SWITCH'
  | 'Y_SCREENSHOT_PROTECTION'
  | 'Z_MONITORING_RECOVERY'
  | 'FD01_SINGLE_CANDIDATE'
  | 'FD02_NO_FACE'
  | 'FD03_MULTIPLE_FACES'
  | 'FD04_FACE_POSITIONING'
  | 'FD05_WHITE_BACKGROUND'
  | 'FD06_COLOURED_BACKGROUND'
  | 'FD07_POOR_LIGHTING'
  | 'FD08_CAMERA_OBSTRUCTION'
  | 'FD09_APP_BACKGROUND_RECOVERY'
  | 'FD10_LONG_RUNNING_MONITORING';

export type ExamRunnerMode =
  | 'LOCAL_UI_PREVIEW'
  | 'SUPABASE_DEV_PRACTICE'
  | 'PRODUCTION';

export type ExamPerformanceBand =
  | 'EXCELLENT'
  | 'VERY_GOOD'
  | 'GOOD'
  | 'SATISFACTORY'
  | 'NEEDS_IMPROVEMENT';

export type ExamQualificationStatus =
  | 'QUALIFIED'
  | 'NEEDS_IMPROVEMENT'
  | 'PENDING_EVALUATION'
  | 'UNDER_REVIEW'
  | 'EVALUATION_FAILED';

export type ExamEvaluationStatus =
  | 'EVALUATED'
  | 'PENDING_EVALUATION'
  | 'UNDER_REVIEW'
  | 'EVALUATION_FAILED';

export type ExamIntegrityStatus =
  | 'VERIFIED_HOSTED'
  | 'PRACTICE_UNPROCTORED'
  | 'TIMING_LIMITED'
  | 'UNDER_REVIEW';

export interface ExamMarkingConfiguration {
  markingConfigVersion: string;
  marksPerCorrect: number;
  marksPerIncorrect: number;
  marksPerUnanswered: number;
  negativeMarkingEnabled: boolean;
  qualifyingPercentage: number;
  maximumMarks: number;
}

export interface ExamTopicResult {
  topicId: ExamTopicId;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  topicPercentage: number;
}

export interface ExamEvaluationResult {
  id: string;
  ownerId: string;
  businessId: string;
  assessmentId: string | null;
  examSessionId: string;
  bankVersion: string;
  markingConfigVersion: string;
  executionMode: ExamExecutionMode;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  timedOutCount: number;
  markedCount: number;
  maximumMarks: number;
  marksObtained: number;
  percentage: number;
  qualifyingPercentage: number;
  performanceBand: ExamPerformanceBand;
  qualificationStatus: ExamQualificationStatus;
  startedAt: string | null;
  submittedAt: string | null;
  evaluatedAt: string;
  durationSeconds: number;
  evaluationStatus: ExamEvaluationStatus;
  integrityStatus: ExamIntegrityStatus;
  isPracticeOnly: boolean;
  topicResults: ExamTopicResult[];
}

export type ExamMonitoringState =
  | 'INACTIVE'
  | 'AWAITING_CONSENT'
  | 'INITIALIZING'
  | 'ACTIVE'
  | 'INTERRUPTED'
  | 'RECOVERING'
  | 'STOPPED'
  | 'UNAVAILABLE';

export type CameraMonitoringStatus =
  | 'inactive'
  | 'permission_denied'
  | 'initializing'
  | 'active'
  | 'interrupted'
  | 'unavailable';

export type MicrophoneMonitoringStatus =
  | 'inactive'
  | 'permission_denied'
  | 'permission_granted'
  | 'initializing'
  | 'audio_input_available'
  | 'metering_active'
  | 'interrupted'
  | 'unavailable';

export type ScreenProtectionStatus =
  | 'inactive'
  | 'active'
  | 'unsupported'
  | 'released';

export type ExamMonitoringMode =
  | 'MONITORED_LIVE'
  | 'UNMONITORED_PRACTICE'
  | 'SIMULATED_DEV';

export type ExamEventSource = 'DEVICE_OBSERVED' | 'SIMULATED_DEV';

export type ExamIntegrityEventType =
  | 'MONITORING_CONSENT_ACCEPTED'
  | 'MONITORING_STARTED'
  | 'APP_BACKGROUNDED'
  | 'APP_RESUMED'
  | 'FOCUS_LOST'
  | 'FOCUS_RESTORED'
  | 'CAMERA_INTERRUPTED'
  | 'CAMERA_RESTORED'
  | 'MICROPHONE_INTERRUPTED'
  | 'MICROPHONE_RESTORED'
  | 'PERMISSION_REVOKED'
  | 'SCREEN_CAPTURE_DETECTED'
  | 'SCREEN_PROTECTION_ENABLED'
  | 'SCREEN_PROTECTION_RELEASED'
  | 'MONITORING_STOPPED'
  | 'FACE_ABSENCE_STARTED'
  | 'FACE_ABSENCE_PROLONGED'
  | 'FACE_VISIBILITY_RESTORED'
  | 'MULTIPLE_FACES_DETECTED'
  | 'MULTIPLE_FACES_RESOLVED'
  | 'FACE_POSITION_WARNING'
  | 'BACKGROUND_GUIDANCE_SHOWN'
  | 'LIGHTING_GUIDANCE_SHOWN'
  | 'CAMERA_OBSTRUCTED'
  | 'DETECTION_UNAVAILABLE'
  | 'DETECTION_RESTORED';

export type ExamMonitoringWarningKind =
  | 'none'
  | 'first_interruption'
  | 'repeated_interruptions'
  | 'camera_unavailable'
  | 'microphone_unavailable'
  | 'permission_permanently_denied'
  | 'multiple_faces'
  | 'face_absent'
  | 'face_too_close'
  | 'face_too_far'
  | 'face_off_center'
  | 'camera_obstructed'
  | 'poor_lighting';

export type ExamIntegrityEventSyncStatus = 'pending' | 'synced' | 'failed';

export interface ExamIntegrityEvent {
  id: string;
  examSessionId: string;
  ownerId: string;
  eventType: ExamIntegrityEventType;
  eventTimestamp: string;
  durationMs: number | null;
  monitoringMode: ExamMonitoringMode;
  eventSource: ExamEventSource;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
  syncStatus: ExamIntegrityEventSyncStatus;
}

export interface ExamMonitoringSnapshot {
  state: ExamMonitoringState;
  monitoringMode: ExamMonitoringMode;
  consentAccepted: boolean;
  consentTimestamp: string | null;
  cameraStatus: CameraMonitoringStatus;
  microphoneStatus: MicrophoneMonitoringStatus;
  screenProtectionStatus: ScreenProtectionStatus;
  audioMeteringDb: number | null;
  interruptionCount: number;
  activeWarning: ExamMonitoringWarningKind;
  lastErrorCode: string | null;
  isPracticeOnly: boolean;
}

export type ExamFaceDetectionState =
  | 'INITIALIZING'
  | 'NO_FACE'
  | 'ONE_FACE'
  | 'MULTIPLE_FACES'
  | 'FACE_PARTIALLY_VISIBLE'
  | 'FACE_TOO_CLOSE'
  | 'FACE_TOO_FAR'
  | 'FACE_OFF_CENTER'
  | 'INSUFFICIENT_LIGHT'
  | 'CAMERA_OBSTRUCTED'
  | 'DETECTION_UNAVAILABLE';

export type ExamBackgroundStatus =
  | 'SUITABLE'
  | 'POSSIBLY_UNSUITABLE'
  | 'POOR_LIGHTING'
  | 'INSUFFICIENT_BACKGROUND'
  | 'UNCERTAIN'
  | 'UNAVAILABLE';

export type ExamLightingStatus =
  | 'ADEQUATE'
  | 'DARK'
  | 'OVEREXPOSED'
  | 'BACKLIT'
  | 'OBSTRUCTED'
  | 'UNAVAILABLE';

export type ExamFaceDetectorAvailability =
  | 'AVAILABLE'
  | 'REQUIRES_DEVELOPMENT_BUILD'
  | 'UNAVAILABLE';

export interface NormalizedFaceBox {
  centerX: number;
  centerY: number;
  widthRatio: number;
  heightRatio: number;
}

export interface RawFaceFrameObservation {
  timestampMs: number;
  faceCount: number;
  primaryFace?: NormalizedFaceBox | null;
  /** Peripheral background region metrics (foreground/face excluded). */
  backgroundSampleCount: number;
  backgroundMeanLuma: number;
  backgroundChromaSaturation: number;
  backgroundLumaVariance: number;
  /** Overall frame luminance & highlight diagnostics (0..255). */
  frameMeanLuma: number;
  frameOverexposedRatio: number;
  frameLumaStdDev: number;
  processingDurationMs: number;
  source: ExamEventSource;
}

export interface ExamFaceDetectionSnapshot {
  availability: ExamFaceDetectorAvailability;
  state: ExamFaceDetectionState;
  faceCount: number;
  backgroundStatus: ExamBackgroundStatus;
  lightingStatus: ExamLightingStatus;
  processingDurationMs: number;
  analyzedFps: number;
  activeGuidance:
    | 'none'
    | 'keep_face_visible'
    | 'remain_alone'
    | 'move_closer'
    | 'move_back'
    | 'center_face'
    | 'move_brighter'
    | 'light_in_front'
    | 'check_camera'
    | 'sit_white_wall'
    | 'reduce_distractions'
    | 'improve_bg_lighting';
  lastUpdatedAtMs: number;
}

import type {
  ExamCandidateResponse,
  ExamEligibilityResult,
  ExamEvaluationResult,
  ExamExecutionMode,
  ExamIntegrityEvent,
  ExamReadinessState,
  ExamSessionPayload,
  ExamSessionQuestionItem,
  ExamSessionRecord,
  ExamSessionStatus,
  ExamSubmitSummary,
} from '../../types/exam';
import type { LanguageCode } from '../../types/profile';
import { getSupabaseClient } from './client';
import { getActiveSupabaseSessionUid } from './storage';

interface RpcResponse<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

interface SupabaseRpcClient {
  rpc: <T = unknown>(
    fn: string,
    params?: Record<string, unknown>
  ) => Promise<RpcResponse<T>>;
}

function mapSessionRow(row: Record<string, unknown>): ExamSessionRecord {
  const readinessRaw =
    row.readiness && typeof row.readiness === 'object'
      ? (row.readiness as Record<string, unknown>)
      : {};

  return {
    id: String(row.id ?? ''),
    ownerId: String(row.owner_id ?? ''),
    businessId: String(row.business_id ?? ''),
    assessmentId: row.assessment_id ? String(row.assessment_id) : null,
    bankVersion: String(row.bank_version ?? ''),
    configurationVersion: String(row.configuration_version ?? ''),
    language: (row.language as LanguageCode) ?? 'en',
    status: (row.status as ExamSessionStatus) ?? 'CREATED',
    executionMode: (row.execution_mode as ExamExecutionMode) ?? 'PRODUCTION',
    isPracticeOnly: Boolean(row.is_practice_only),
    totalQuestions: Number(row.total_questions ?? 25),
    durationSeconds: Number(row.duration_seconds ?? 1200),
    readiness: {
      readinessStatus:
        (readinessRaw.readinessStatus as ExamReadinessState) ?? 'PENDING',
      backgroundPlainWhite:
        typeof readinessRaw.backgroundPlainWhite === 'boolean'
          ? readinessRaw.backgroundPlainWhite
          : null,
      singleCandidatePresent:
        typeof readinessRaw.singleCandidatePresent === 'boolean'
          ? readinessRaw.singleCandidatePresent
          : null,
      lightingAdequate:
        typeof readinessRaw.lightingAdequate === 'boolean'
          ? readinessRaw.lightingAdequate
          : null,
      faceVisible:
        typeof readinessRaw.faceVisible === 'boolean'
          ? readinessRaw.faceVisible
          : null,
      cameraPermitted:
        typeof readinessRaw.cameraPermitted === 'boolean'
          ? readinessRaw.cameraPermitted
          : null,
      microphonePermitted:
        typeof readinessRaw.microphonePermitted === 'boolean'
          ? readinessRaw.microphonePermitted
          : null,
      consentAccepted: Boolean(readinessRaw.consentAccepted),
      monitoringDisclosed: Boolean(readinessRaw.monitoringDisclosed),
      integrityEventsCount: Number(readinessRaw.integrityEventsCount ?? 0),
    },
    createdAt: String(row.created_at ?? ''),
    startedAt: row.started_at ? String(row.started_at) : null,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    submittedAt: row.submitted_at ? String(row.submitted_at) : null,
    updatedAt: String(row.updated_at ?? ''),
  };
}

function sanitizeSessionPayload(raw: unknown): ExamSessionPayload {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const sessionRow = (
    obj.session && typeof obj.session === 'object' ? obj.session : obj
  ) as Record<string, unknown>;
  const session = mapSessionRow(sessionRow);

  // Never release questions before IN_PROGRESS or include any answer-key fields
  const rawQuestions =
    session.status === 'IN_PROGRESS' && Array.isArray(obj.questions)
      ? (obj.questions as Record<string, unknown>[])
      : [];

  const questions: ExamSessionQuestionItem[] = rawQuestions.map((q) => {
    const rawOptions = Array.isArray(q.options)
      ? (q.options as Record<string, unknown>[])
      : [];
    return {
      sessionQuestionId: String(q.session_question_id ?? ''),
      orderIndex: Number(q.order_index ?? 0),
      questionCode: String(q.question_code ?? ''),
      topicId: q.topic_id as ExamSessionQuestionItem['topicId'],
      difficulty: q.difficulty as ExamSessionQuestionItem['difficulty'],
      questionStyle: q.question_style as ExamSessionQuestionItem['questionStyle'],
      criticalSafetyTopic: Boolean(q.critical_safety_topic),
      prompt: String(q.prompt ?? ''),
      options: rawOptions.map((o) => ({
        sessionOptionId: String(o.session_option_id ?? ''),
        optionId: String(o.option_id ?? ''),
        displayOrder: Number(o.display_order ?? 0),
        text: String(o.text ?? ''),
      })),
    };
  });

  return { session, questions };
}

async function resolveRpcClient(
  overrideClient?: SupabaseRpcClient | null
): Promise<{ client: SupabaseRpcClient; uid: string }> {
  if (overrideClient) {
    return { client: overrideClient, uid: 'test-uid' };
  }
  const uid = await getActiveSupabaseSessionUid();
  const client = getSupabaseClient();
  if (!uid || !client) {
    throw new Error('AUTH_SESSION_REQUIRED');
  }
  return { client: client as unknown as SupabaseRpcClient, uid };
}

export async function checkExamEligibility(
  params: {
    businessId: string;
    language?: LanguageCode;
    devMode?: boolean;
  },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamEligibilityResult> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<Record<string, unknown>>(
    'ft_check_exam_eligibility_v1',
    {
      p_business_id: params.businessId,
      p_language: params.language ?? 'en',
      p_dev_mode: Boolean(params.devMode),
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'ELIGIBILITY_CHECK_FAILED');
  }
  return {
    eligible: Boolean(data.eligible),
    reasonCode:
      (data.reason_code as ExamEligibilityResult['reasonCode']) ??
      'INSUFFICIENT_ELIGIBLE_QUESTIONS',
    executionMode:
      (data.execution_mode as ExamExecutionMode) ?? 'PRODUCTION',
    totalEligibleQuestions: Number(data.total_eligible_questions ?? 0),
    activeSessionId: data.active_session_id
      ? String(data.active_session_id)
      : null,
  };
}

export async function prepareExamSession(
  params: {
    businessId: string;
    assessmentId?: string | null;
    language?: LanguageCode;
    devMode?: boolean;
  },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamSessionPayload> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<unknown>(
    'ft_prepare_exam_session_v1',
    {
      p_business_id: params.businessId,
      p_assessment_id: params.assessmentId ?? null,
      p_language: params.language ?? 'en',
      p_dev_mode: Boolean(params.devMode),
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'PREPARE_SESSION_FAILED');
  }
  return sanitizeSessionPayload(data);
}

export async function startExamSession(
  params: {
    sessionId: string;
    language?: LanguageCode;
  },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamSessionPayload> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<unknown>(
    'ft_start_exam_session_v1',
    {
      p_session_id: params.sessionId,
      p_language: params.language ?? null,
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'START_SESSION_FAILED');
  }
  return sanitizeSessionPayload(data);
}

export async function getExamSession(
  params: {
    sessionId: string;
    language?: LanguageCode;
  },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamSessionPayload> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<unknown>(
    'ft_get_exam_session_v1',
    {
      p_session_id: params.sessionId,
      p_language: params.language ?? null,
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'GET_SESSION_FAILED');
  }
  return sanitizeSessionPayload(data);
}

export async function saveExamResponse(
  params: {
    sessionId: string;
    sessionQuestionId: string;
    selectedOptionId: string | null;
    markedForReview: boolean;
    revision: number;
  },
  overrideClient?: SupabaseRpcClient | null
): Promise<{
  accepted: boolean;
  stale: boolean;
  revision: number;
  serverNow: string;
}> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<Record<string, unknown>>(
    'ft_save_exam_response_v1',
    {
      p_session_id: params.sessionId,
      p_session_question_id: params.sessionQuestionId,
      p_selected_option_id: params.selectedOptionId,
      p_marked_for_review: params.markedForReview,
      p_revision: params.revision,
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'SAVE_RESPONSE_FAILED');
  }
  return {
    accepted: Boolean(data.accepted),
    stale: Boolean(data.stale),
    revision: Number(data.revision ?? params.revision),
    serverNow: String(data.server_now ?? new Date().toISOString()),
  };
}

export async function getExamProgress(
  params: { sessionId: string },
  overrideClient?: SupabaseRpcClient | null
): Promise<{
  serverNow: string;
  status: ExamSessionStatus;
  expiresAt: string | null;
  submittedAt: string | null;
  responses: ExamCandidateResponse[];
}> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<Record<string, unknown>>(
    'ft_get_exam_progress_v1',
    { p_session_id: params.sessionId }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'GET_PROGRESS_FAILED');
  }
  const rawList = Array.isArray(data.responses)
    ? (data.responses as Record<string, unknown>[])
    : [];
  return {
    serverNow: String(data.server_now ?? new Date().toISOString()),
    status: (data.status as ExamSessionStatus) ?? 'IN_PROGRESS',
    expiresAt: data.expires_at ? String(data.expires_at) : null,
    submittedAt: data.submitted_at ? String(data.submitted_at) : null,
    responses: rawList.map((r) => ({
      sessionQuestionId: String(r.session_question_id ?? ''),
      selectedOptionId: r.selected_option_id
        ? String(r.selected_option_id)
        : null,
      markedForReview: Boolean(r.marked_for_review),
      revision: Number(r.revision ?? 1),
      syncStatus: 'saved_to_server',
      updatedAt: String(r.updated_at ?? ''),
    })),
  };
}

export async function submitExamSession(
  params: { sessionId: string; isAutoExpiry?: boolean },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamSubmitSummary> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<Record<string, unknown>>(
    'ft_submit_exam_session_v1',
    {
      p_session_id: params.sessionId,
      p_is_auto_expiry: Boolean(params.isAutoExpiry),
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'SUBMIT_SESSION_FAILED');
  }
  return {
    status: (data.status as ExamSessionStatus) ?? 'SUBMITTED',
    submittedAt: String(data.submitted_at ?? new Date().toISOString()),
    totalQuestions: Number(data.total_questions ?? 0),
    answeredCount: Number(data.answered_count ?? 0),
    unansweredCount: Number(data.unanswered_count ?? 0),
    markedCount: Number(data.marked_count ?? 0),
    isPracticeOnly: Boolean(data.is_practice_only),
    serverNow: String(data.server_now ?? new Date().toISOString()),
  };
}

export async function evaluateExamSession(
  params: { sessionId: string },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamEvaluationResult> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<ExamEvaluationResult>(
    'ft_evaluate_exam_v1',
    {
      p_session_id: params.sessionId,
    }
  );
  if (error || !data) {
    throw new Error(error?.message ?? 'EVALUATE_EXAM_FAILED');
  }
  return data;
}

export async function getExamResult(
  params: { sessionId: string },
  overrideClient?: SupabaseRpcClient | null
): Promise<ExamEvaluationResult | null> {
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<ExamEvaluationResult | null>(
    'ft_get_exam_result_v1',
    {
      p_session_id: params.sessionId,
    }
  );
  if (error) {
    throw new Error(error?.message ?? 'GET_EXAM_RESULT_FAILED');
  }
  return data ?? null;
}

export async function recordExamIntegrityEvents(
  params: { sessionId: string; events: ExamIntegrityEvent[] },
  overrideClient?: SupabaseRpcClient | null
): Promise<number> {
  if (params.events.length === 0) return 0;
  const { client } = await resolveRpcClient(overrideClient);
  const { data, error } = await client.rpc<number>(
    'ft_record_exam_integrity_events_v1',
    {
      p_session_id: params.sessionId,
      p_events: params.events.map((e) => ({
        id: e.id,
        eventType: e.eventType,
        eventTimestamp: e.eventTimestamp,
        durationMs: e.durationMs,
        monitoringMode: e.monitoringMode,
        eventSource: e.eventSource,
        metadata: e.metadata,
      })),
    }
  );
  if (error) {
    throw new Error(error?.message ?? 'RECORD_EXAM_INTEGRITY_EVENTS_FAILED');
  }
  return Number(data ?? 0);
}

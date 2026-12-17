export type TimerUrgencyLevel = 'normal' | 'amber' | 'red' | 'critical';
export type QuestionTimerUrgency = 'normal' | 'warning' | 'expired';

export const DEFAULT_QUESTION_DURATION_SECONDS = 60;
export const DEFAULT_QUESTION_WARNING_SECONDS = 10;

/**
 * Computes offset = serverNowMs - clientNowMs so remaining time is anchored
 * to the trusted backend clock rather than arbitrary device clock changes.
 */
export function computeServerClockOffsetMs(
  serverNowIso: string | null | undefined,
  clientNowMs: number = Date.now()
): number {
  if (!serverNowIso) return 0;
  const parsed = Date.parse(serverNowIso);
  if (!Number.isFinite(parsed)) return 0;
  return parsed - clientNowMs;
}

/**
 * Computes remaining seconds from the authoritative expiresAt deadline,
 * server clock offset, and an optional monotonic elapsed floor.
 */
export function computeRemainingSeconds(params: {
  expiresAtIso: string | null | undefined;
  serverOffsetMs?: number;
  clientNowMs?: number;
  durationSeconds?: number;
  monotonicElapsedSeconds?: number;
}): number {
  const nowMs = (params.clientNowMs ?? Date.now()) + (params.serverOffsetMs ?? 0);
  let remainingFromDeadline: number | null = null;

  if (params.expiresAtIso) {
    const expiryMs = Date.parse(params.expiresAtIso);
    if (Number.isFinite(expiryMs)) {
      remainingFromDeadline = Math.max(0, Math.ceil((expiryMs - nowMs) / 1000));
    }
  }

  if (
    typeof params.durationSeconds === 'number' &&
    typeof params.monotonicElapsedSeconds === 'number'
  ) {
    const remainingFromMonotonic = Math.max(
      0,
      Math.ceil(params.durationSeconds - params.monotonicElapsedSeconds)
    );
    if (remainingFromDeadline === null) return remainingFromMonotonic;
    // Use the stricter (smaller) remaining time if device clock was rolled backward
    return Math.min(remainingFromDeadline, remainingFromMonotonic);
  }

  return remainingFromDeadline ?? 0;
}

export function getTimerUrgencyLevel(remainingSeconds: number): TimerUrgencyLevel {
  if (remainingSeconds <= 30) return 'critical';
  if (remainingSeconds <= 60) return 'red';
  if (remainingSeconds <= 300) return 'amber';
  return 'normal';
}

export function formatCountdownMmSs(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeQuestionRemainingSeconds(params: {
  timeSpentSeconds?: number;
  activeElapsedSeconds?: number;
  questionDurationSeconds?: number;
  locked?: boolean;
  timedOut?: boolean;
}): number {
  if (params.locked || params.timedOut) return 0;
  const allowance = Math.max(
    1,
    params.questionDurationSeconds ?? DEFAULT_QUESTION_DURATION_SECONDS
  );
  const spent = Math.max(0, params.timeSpentSeconds ?? 0) + Math.max(0, params.activeElapsedSeconds ?? 0);
  return Math.max(0, Math.ceil(allowance - spent));
}

export function getQuestionTimerUrgency(
  remainingSeconds: number,
  warningSeconds: number = DEFAULT_QUESTION_WARNING_SECONDS
): QuestionTimerUrgency {
  if (remainingSeconds <= 0) return 'expired';
  if (remainingSeconds <= warningSeconds) return 'warning';
  return 'normal';
}

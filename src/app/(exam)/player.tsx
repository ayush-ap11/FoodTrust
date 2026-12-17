import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, Lock, RotateCcw } from 'lucide-react-native';
import React, { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExamConnectionNotice } from '@/components/exam/ExamConnectionNotice';
import { ExamIntegrityNotice } from '@/components/exam/ExamIntegrityNotice';
import { ExamMonitoringIndicator } from '@/components/exam/ExamMonitoringIndicator';
import { ExamNavigationBar } from '@/components/exam/ExamNavigationBar';
import { ExamOptionRow } from '@/components/exam/ExamOptionRow';
import { ExamPlayerHeader } from '@/components/exam/ExamPlayerHeader';
import { ExamPracticeBanner } from '@/components/exam/ExamPracticeBanner';
import { ExamProgressBar } from '@/components/exam/ExamProgressBar';
import { ExamQuestionCard } from '@/components/exam/ExamQuestionCard';
import { ExamQuestionPalette } from '@/components/exam/ExamQuestionPalette';
import { ExamSubmitSheet } from '@/components/exam/ExamSubmitSheet';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { DEFAULT_EXAM_CONFIGURATION } from '@/config/examConfig';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import {
  buildSyntheticDevSession,
  getSyntheticPromptAndOptions,
} from '@/features/exam/examDevFixtures';
import {
  applyOptionSelection,
  applyQuestionTimeTick,
  applyReviewToggle,
  computeExamCounts,
  getPendingQuestions,
  getPreviousPendingQuestion,
  getPrimaryExamAction,
  isQuestionLocked,
  updateResponseSyncStatus,
} from '@/features/exam/examPlayerState';
import {
  computeQuestionRemainingSeconds,
  computeServerClockOffsetMs,
  DEFAULT_QUESTION_DURATION_SECONDS,
  DEFAULT_QUESTION_WARNING_SECONDS,
} from '@/features/exam/examTimer';
import { useExamMonitoring } from '@/hooks/useExamMonitoring';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import {
  getExamProgress,
  getExamSession,
  saveExamResponse,
  submitExamSession,
} from '@/lib/supabase';
import {
  clearExamDraft,
  loadExamDraft,
  saveExamDraft,
} from '@/storage/ExamResponseStorage';
import type {
  ExamCandidateResponse,
  ExamDevScenarioId,
  ExamNavigationMode,
  ExamResponseSyncStatus,
  ExamSessionPayload,
} from '@/types/exam';

const OPTION_LETTERS: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

export default function ExamPlayerScreen() {
  const params = useLocalSearchParams<{
    sessionId?: string;
    runnerMode?: string;
    scenarioId?: string;
    jumpIndex?: string;
    navigationMode?: string;
    monitoringConsent?: string;
    fresh?: string;
  }>();

  const { t, language, savedProfile } = useFoodTrust();
  const {
    snapshot: monitoringSnapshot,
    isMonitoredLive,
    startSessionMonitoring,
    stopSessionMonitoring,
    openRecoverySheet,
    openDevViewer,
  } = useExamMonitoring();
  const ownerKey = savedProfile?.id ?? 'local_owner';

  const isLocalPreview =
    params.runnerMode === 'LOCAL_UI_PREVIEW' ||
    Boolean(params.scenarioId);

  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<ExamSessionPayload | null>(null);
  const [responses, setResponses] = useState<Record<string, ExamCandidateResponse>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [navigationMode, setNavigationMode] = useState<ExamNavigationMode>(
    params.navigationMode === 'pending_review' ? 'pending_review' : 'normal'
  );
  const [questionDurationSeconds, setQuestionDurationSeconds] = useState<number>(
    DEFAULT_EXAM_CONFIGURATION.questionDurationSeconds ?? DEFAULT_QUESTION_DURATION_SECONDS
  );
  const questionWarningSeconds =
    DEFAULT_EXAM_CONFIGURATION.questionWarningSeconds ?? DEFAULT_QUESTION_WARNING_SECONDS;
  const strictForwardOnly = DEFAULT_EXAM_CONFIGURATION.strictForwardOnly ?? false;

  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [isOffline, setIsOffline] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [thirtySecWarn, setThirtySecWarn] = useState(false);
  const [questionRemainingSeconds, setQuestionRemainingSeconds] = useState(
    questionDurationSeconds
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [expiryBusy, setExpiryBusy] = useState(false);
  const [keepMarkedExplicit, setKeepMarkedExplicit] = useState(false);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const mountedRef = useRef(true);
  const expiryTriggeredRef = useRef(false);
  const submitLockRef = useRef(false);
  const navLockRef = useRef(false);
  const questionEnteredAtMsRef = useRef<number>(0);
  const responsesRef = useRef(responses);
  const payloadRef = useRef(payload);
  const currentIndexRef = useRef(currentIndex);
  const navigationModeRef = useRef(navigationMode);

  useEffect(() => {
    responsesRef.current = responses;
  }, [responses]);

  useEffect(() => {
    payloadRef.current = payload;
  }, [payload]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    navigationModeRef.current = navigationMode;
  }, [navigationMode]);

  // Hydrate session (local synthetic scenario OR trusted Supabase session)
  useEffect(() => {
    mountedRef.current = true;
    let active = true;

    async function hydrate() {
      try {
        if (isLocalPreview) {
          const scenarioId =
            (params.scenarioId as ExamDevScenarioId) || 'A_STANDARD_25';
          const built = buildSyntheticDevSession({
            scenarioId,
            language,
            ownerId: ownerKey,
          });
          const qDuration =
            built.questionDurationSeconds ??
            DEFAULT_EXAM_CONFIGURATION.questionDurationSeconds ??
            DEFAULT_QUESTION_DURATION_SECONDS;
          setQuestionDurationSeconds(qDuration);

          const existingDraft =
            params.fresh === '1'
              ? null
              : await loadExamDraft(ownerKey, built.payload.session.id);
          if (!active || !mountedRef.current) return;

          if (params.fresh === '1') {
            await clearExamDraft(ownerKey, built.payload.session.id);
          }

          if (existingDraft && existingDraft.payload.session.status === 'IN_PROGRESS') {
            setPayload(existingDraft.payload);
            setResponses(existingDraft.responses);
            const resolvedMode: ExamNavigationMode =
              params.navigationMode === 'pending_review'
                ? 'pending_review'
                : params.navigationMode === 'normal'
                ? 'normal'
                : existingDraft.navigationMode ?? built.initialNavigationMode ?? 'normal';
            setNavigationMode(resolvedMode);

            const rawJump = params.jumpIndex ? Number(params.jumpIndex) : existingDraft.currentIndex;
            const clampedJump = Math.min(
              Math.max(0, rawJump),
              existingDraft.payload.questions.length - 1
            );
            const targetQ = existingDraft.payload.questions[clampedJump];
            if (isQuestionLocked(targetQ, existingDraft.responses)) {
              const firstPending = getPendingQuestions(
                existingDraft.payload.questions,
                existingDraft.responses
              )[0];
              setCurrentIndex(firstPending ? firstPending.originalIndex : clampedJump);
            } else {
              setCurrentIndex(clampedJump);
            }
          } else {
            const resolvedMode: ExamNavigationMode =
              params.navigationMode === 'pending_review'
                ? 'pending_review'
                : built.initialNavigationMode ?? 'normal';
            setPayload(built.payload);
            setResponses(built.initialResponses);
            setCurrentIndex(built.initialIndex);
            setNavigationMode(resolvedMode);
            await saveExamDraft({
              ownerId: ownerKey,
              sessionId: built.payload.session.id,
              currentIndex: built.initialIndex,
              navigationMode: resolvedMode,
              activeQuestionEnteredAtMs: Date.now(),
              responses: built.initialResponses,
              payload: built.payload,
              updatedAt: new Date().toISOString(),
            });
          }
          questionEnteredAtMsRef.current = Date.now();
          setIsOffline(built.simulateOffline);
          return;
        }

        const sessionId = params.sessionId;
        if (!sessionId) {
          router.replace('/(exam)/overview');
          return;
        }

        const [sessionData, progressData, localDraft] = await Promise.all([
          getExamSession({ sessionId, language }),
          getExamProgress({ sessionId }),
          loadExamDraft(ownerKey, sessionId),
        ]);
        if (!active || !mountedRef.current) return;

        if (
          sessionData.session.status === 'SUBMITTED' ||
          sessionData.session.status === 'EXPIRED'
        ) {
          await clearExamDraft(ownerKey, sessionId);
          router.replace({
            pathname: '/(exam)/submitted',
            params: {
              sessionId,
              status: sessionData.session.status,
              answeredCount: String(
                progressData.responses.filter((r) => r.selectedOptionId).length
              ),
              totalQuestions: String(sessionData.session.totalQuestions),
              submittedAt:
                progressData.submittedAt ?? new Date().toISOString(),
              isPracticeOnly: sessionData.session.isPracticeOnly ? '1' : '0',
            },
          });
          return;
        }

        setServerOffsetMs(computeServerClockOffsetMs(progressData.serverNow));

        // Merge server responses with any newer unsynced local revisions
        const merged: Record<string, ExamCandidateResponse> = {};
        for (const r of progressData.responses) {
          merged[r.sessionQuestionId] = r;
        }
        if (localDraft) {
          for (const [k, localR] of Object.entries(localDraft.responses)) {
            const srv = merged[k];
            if (!srv || localR.revision > srv.revision) {
              merged[k] = localR;
            }
          }
        }

        setPayload(sessionData);
        setResponses(merged);
        const startIdx = params.jumpIndex
          ? Number(params.jumpIndex)
          : localDraft?.currentIndex ?? 0;
        setCurrentIndex(
          Math.min(Math.max(0, startIdx), Math.max(0, sessionData.questions.length - 1))
        );
      } catch {
        if (!active || !mountedRef.current) return;
        setIsOffline(true);
      } finally {
        if (active && mountedRef.current) {
          setLoading(false);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
      mountedRef.current = false;
    };
    // Intentionally run once per route entry; language changes are handled separately below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize session-level monitoring once payload is ready (persists across player <-> review)
  useEffect(() => {
    if (!payload) return;
    const isMonitoredScenario =
      params.scenarioId === 'V_CAMERA_MONITORING' ||
      params.scenarioId === 'W_MICROPHONE_MONITORING' ||
      params.scenarioId === 'X_APP_SWITCH' ||
      params.scenarioId === 'Y_SCREENSHOT_PROTECTION' ||
      params.scenarioId === 'Z_MONITORING_RECOVERY' ||
      Boolean(params.scenarioId?.startsWith('FD'));
    const consentGranted = params.monitoringConsent === '1' || isMonitoredScenario;
    const monitoringMode = consentGranted ? 'MONITORED_LIVE' : 'UNMONITORED_PRACTICE';

    void startSessionMonitoring({
      sessionId: payload.session.id,
      ownerId: ownerKey,
      monitoringMode,
      isPracticeOnly: payload.session.isPracticeOnly,
      requireMicrophone: params.scenarioId !== 'V_CAMERA_MONITORING',
      consentAccepted: consentGranted,
      consentTimestamp: consentGranted ? new Date().toISOString() : null,
    });
  }, [ownerKey, params.monitoringConsent, params.scenarioId, payload, startSessionMonitoring]);

  // Update displayed question/option translations when language changes WITHOUT resetting order/timer
  useEffect(() => {
    const currentPayload = payloadRef.current;
    if (!currentPayload || currentPayload.session.language === language) return;

    if (isLocalPreview) {
      return;
    }

    void getExamSession({ sessionId: currentPayload.session.id, language })
      .then((updated) => {
        if (mountedRef.current && updated.questions.length > 0) {
          setPayload(updated);
        }
      })
      .catch(() => {});
  }, [isLocalPreview, language]);

  // Reconcile server time on AppState foreground resume
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' || isLocalPreview || !payloadRef.current) return;
      void getExamProgress({ sessionId: payloadRef.current.session.id })
        .then((prog) => {
          if (!mountedRef.current) return;
          setServerOffsetMs(computeServerClockOffsetMs(prog.serverNow));
          setIsOffline(false);
        })
        .catch(() => {});
    });
    return () => sub.remove();
  }, [isLocalPreview]);

  // Android hardware back shows confirmation dialog instead of silently abandoning exam
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (paletteOpen) {
        setPaletteOpen(false);
        return true;
      }
      if (langModalOpen) {
        setLangModalOpen(false);
        return true;
      }
      setExitDialogOpen(true);
      return true;
    });
    return () => sub.remove();
  }, [langModalOpen, paletteOpen]);

  const persistAndSyncResponse = useCallback(
    async (
      updated: ExamCandidateResponse,
      nextResponses: Record<string, ExamCandidateResponse>,
      nextIdx: number
    ) => {
      const currentPayload = payloadRef.current;
      if (!currentPayload) return;

      await saveExamDraft({
        ownerId: ownerKey,
        sessionId: currentPayload.session.id,
        currentIndex: nextIdx,
        responses: nextResponses,
        payload: currentPayload,
        updatedAt: new Date().toISOString(),
      });

      if (isLocalPreview) return;

      setResponses((prev) =>
        updateResponseSyncStatus({
          responses: prev,
          sessionQuestionId: updated.sessionQuestionId,
          revision: updated.revision,
          syncStatus: 'syncing',
        })
      );

      try {
        await saveExamResponse({
          sessionId: currentPayload.session.id,
          sessionQuestionId: updated.sessionQuestionId,
          selectedOptionId: updated.selectedOptionId,
          markedForReview: updated.markedForReview,
          revision: updated.revision,
        });
        if (!mountedRef.current) return;
        setIsOffline(false);
        setResponses((prev) =>
          updateResponseSyncStatus({
            responses: prev,
            sessionQuestionId: updated.sessionQuestionId,
            revision: updated.revision,
            syncStatus: 'saved_to_server',
          })
        );
      } catch {
        if (!mountedRef.current) return;
        setIsOffline(true);
        setResponses((prev) =>
          updateResponseSyncStatus({
            responses: prev,
            sessionQuestionId: updated.sessionQuestionId,
            revision: updated.revision,
            syncStatus: 'sync_failed',
          })
        );
      }
    },
    [isLocalPreview, ownerKey]
  );

  const questions = useMemo(() => {
    const base = payload?.questions ?? [];
    if (!isLocalPreview) return base;
    return base.map((q) => {
      const translated = getSyntheticPromptAndOptions(q.questionCode, language);
      if (!translated) return q;
      return {
        ...q,
        prompt: translated.prompt,
        options: q.options.map((o, idx) => ({
          ...o,
          text: translated.optionTexts[idx] ?? o.text,
        })),
      };
    });
  }, [isLocalPreview, language, payload]);
  const currentQuestion = questions[currentIndex] ?? null;
  const currentResponse = currentQuestion
    ? responses[currentQuestion.sessionQuestionId]
    : undefined;

  const counts = useMemo(
    () => computeExamCounts(questions, responses),
    [questions, responses]
  );

  const flushCurrentQuestionTime = useCallback(
    (sourceResponses: Record<string, ExamCandidateResponse>) => {
      const q = questions[currentIndexRef.current];
      if (!q || frozen || expiryTriggeredRef.current) return sourceResponses;
      const nowMs = Date.now();
      const deltaSec = Math.max(0, Math.floor((nowMs - questionEnteredAtMsRef.current) / 1000));
      questionEnteredAtMsRef.current = nowMs;
      if (deltaSec <= 0) return sourceResponses;
      const { nextResponses } = applyQuestionTimeTick({
        responses: sourceResponses,
        sessionQuestionId: q.sessionQuestionId,
        elapsedDeltaSeconds: deltaSec,
        questionDurationSeconds,
        lockOnExpiry: DEFAULT_EXAM_CONFIGURATION.lockExpiredQuestions ?? true,
      });
      return nextResponses;
    },
    [frozen, questionDurationSeconds, questions]
  );

  const navigateToIndex = useCallback(
    (nextIdx: number) => {
      if (navLockRef.current || expiryTriggeredRef.current || frozen) return;
      if (nextIdx < 0 || nextIdx >= questions.length) return;
      const targetQ = questions[nextIdx];
      if (isQuestionLocked(targetQ, responsesRef.current, frozen)) return;

      navLockRef.current = true;
      setTimeout(() => {
        navLockRef.current = false;
      }, 120);

      const flushed = flushCurrentQuestionTime(responsesRef.current);
      if (flushed !== responsesRef.current) {
        responsesRef.current = flushed;
        setResponses(flushed);
      }

      questionEnteredAtMsRef.current = Date.now();
      setKeepMarkedExplicit(false);
      setCurrentIndex(nextIdx);
      scrollRef.current?.scrollTo({ y: 0, animated: false });

      if (payloadRef.current) {
        void saveExamDraft({
          ownerId: ownerKey,
          sessionId: payloadRef.current.session.id,
          currentIndex: nextIdx,
          navigationMode: navigationModeRef.current,
          activeQuestionEnteredAtMs: questionEnteredAtMsRef.current,
          responses: flushed,
          payload: payloadRef.current,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    },
    [flushCurrentQuestionTime, frozen, ownerKey, questions]
  );

  // Cumulative per-question countdown timer (persists across navigation, language, backgrounding)
  useEffect(() => {
    if (loading || !currentQuestion || frozen || expiryTriggeredRef.current) return;

    const updateRemaining = () => {
      if (expiryTriggeredRef.current || frozen) return;
      const r = responsesRef.current[currentQuestion.sessionQuestionId];
      const activeElapsed = Math.max(
        0,
        Math.floor((Date.now() - questionEnteredAtMsRef.current) / 1000)
      );
      const rem = computeQuestionRemainingSeconds({
        timeSpentSeconds: r?.timeSpentSeconds ?? 0,
        activeElapsedSeconds: activeElapsed,
        questionDurationSeconds,
        locked: r?.locked,
        timedOut: r?.timedOut,
      });
      setQuestionRemainingSeconds(rem);

      if (rem <= 0 && !r?.locked && !r?.timedOut) {
        const { nextResponses, justExpired } = applyQuestionTimeTick({
          responses: responsesRef.current,
          sessionQuestionId: currentQuestion.sessionQuestionId,
          elapsedDeltaSeconds: activeElapsed,
          questionDurationSeconds,
          lockOnExpiry: DEFAULT_EXAM_CONFIGURATION.lockExpiredQuestions ?? true,
        });
        if (!justExpired) return;
        responsesRef.current = nextResponses;
        setResponses(nextResponses);
        questionEnteredAtMsRef.current = Date.now();

        if (payloadRef.current) {
          void saveExamDraft({
            ownerId: ownerKey,
            sessionId: payloadRef.current.session.id,
            currentIndex: currentIndexRef.current,
            navigationMode: navigationModeRef.current,
            activeQuestionEnteredAtMs: questionEnteredAtMsRef.current,
            responses: nextResponses,
            payload: payloadRef.current,
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }

        // Auto-advance to next eligible unlocked question (overall exam timer continues)
        if (DEFAULT_EXAM_CONFIGURATION.autoAdvanceOnQuestionExpiry ?? true) {
          const pending = getPendingQuestions(questions, nextResponses, false);
          const nextEligible =
            navigationModeRef.current === 'pending_review'
              ? pending.find((p) => p.originalIndex > currentIndexRef.current) ?? pending[0]
              : questions
                  .map((q, idx) => ({ q, idx }))
                  .find(
                    ({ q, idx }) =>
                      idx > currentIndexRef.current &&
                      !isQuestionLocked(q, nextResponses, false)
                  ) ??
                questions
                  .map((q, idx) => ({ q, idx }))
                  .find(({ q }) => !isQuestionLocked(q, nextResponses, false));

          if (nextEligible) {
            const targetIdx = 'originalIndex' in nextEligible ? nextEligible.originalIndex : nextEligible.idx;
            setKeepMarkedExplicit(false);
            setCurrentIndex(targetIdx);
            scrollRef.current?.scrollTo({ y: 0, animated: false });
          } else if (payloadRef.current) {
            router.push({
              pathname: '/(exam)/review',
              params: {
                sessionId: payloadRef.current.session.id,
                runnerMode: isLocalPreview ? 'LOCAL_UI_PREVIEW' : 'SUPABASE_DEV_PRACTICE',
                scenarioId: params.scenarioId ?? '',
              },
            });
          }
        }
      }
    };

    updateRemaining();
    const id = setInterval(updateRemaining, 500);
    return () => clearInterval(id);
  }, [
    currentQuestion,
    frozen,
    isLocalPreview,
    loading,
    ownerKey,
    params.scenarioId,
    questionDurationSeconds,
    questions,
  ]);

  const handleSelectOption = useCallback(
    (optionId: string | null) => {
      if (frozen || !currentQuestion) return;
      if (isQuestionLocked(currentQuestion, responsesRef.current, frozen)) return;
      const shouldAutoClearMark =
        navigationModeRef.current === 'pending_review' && !keepMarkedExplicit;
      const { nextResponses, updated } = applyOptionSelection({
        responses: responsesRef.current,
        sessionQuestionId: currentQuestion.sessionQuestionId,
        selectedOptionId: optionId,
        clearMarkOnAnswerChange: shouldAutoClearMark,
      });
      responsesRef.current = nextResponses;
      setResponses(nextResponses);
      void persistAndSyncResponse(updated, nextResponses, currentIndex);
    },
    [currentIndex, currentQuestion, frozen, keepMarkedExplicit, persistAndSyncResponse]
  );

  const handleToggleMark = useCallback(() => {
    if (frozen || !currentQuestion) return;
    if (isQuestionLocked(currentQuestion, responsesRef.current, frozen)) return;
    const { nextResponses, updated } = applyReviewToggle({
      responses: responsesRef.current,
      sessionQuestionId: currentQuestion.sessionQuestionId,
    });
    setKeepMarkedExplicit(updated.markedForReview);
    responsesRef.current = nextResponses;
    setResponses(nextResponses);
    void persistAndSyncResponse(updated, nextResponses, currentIndex);
  }, [currentIndex, currentQuestion, frozen, persistAndSyncResponse]);

  const handleConfirmSubmit = useCallback(
    async (isAutoExpiry = false) => {
      if (!payloadRef.current || submitLockRef.current) return;
      submitLockRef.current = true;
      setSubmitting(true);
      setSubmitError(null);

      const sess = payloadRef.current.session;
      const latestCounts = computeExamCounts(questions, responsesRef.current);
      try {
        if (isLocalPreview) {
          await saveExamDraft({
            ownerId: ownerKey,
            sessionId: sess.id,
            currentIndex: currentIndexRef.current,
            navigationMode: navigationModeRef.current,
            activeQuestionEnteredAtMs: questionEnteredAtMsRef.current,
            responses: responsesRef.current,
            payload: {
              ...payloadRef.current,
              session: {
                ...sess,
                status: isAutoExpiry ? 'EXPIRED' : 'SUBMITTED',
                submittedAt: new Date().toISOString(),
              },
            },
            updatedAt: new Date().toISOString(),
          });
          setSubmitOpen(false);
          await stopSessionMonitoring(isAutoExpiry ? 'exam_expired' : 'exam_submitted');
          router.replace({
            pathname: '/(exam)/submitted',
            params: {
              sessionId: sess.id,
              runnerMode: 'LOCAL_UI_PREVIEW',
              scenarioId: params.scenarioId ?? '',
              status: isAutoExpiry ? 'EXPIRED' : 'SUBMITTED',
              answeredCount: String(latestCounts.answered),
              totalQuestions: String(latestCounts.total),
              submittedAt: new Date().toISOString(),
              isPracticeOnly: '1',
            },
          });
          return;
        }

        for (const resp of Object.values(responsesRef.current)) {
          if (resp.syncStatus !== 'saved_to_server') {
            await saveExamResponse({
              sessionId: sess.id,
              sessionQuestionId: resp.sessionQuestionId,
              selectedOptionId: resp.selectedOptionId,
              markedForReview: resp.markedForReview,
              revision: resp.revision,
            });
          }
        }

        const summary = await submitExamSession({ sessionId: sess.id, isAutoExpiry });
        await clearExamDraft(ownerKey, sess.id);
        setSubmitOpen(false);
        await stopSessionMonitoring(isAutoExpiry ? 'exam_expired' : 'exam_submitted');
        router.replace({
          pathname: '/(exam)/submitted',
          params: {
            sessionId: sess.id,
            status: summary.status,
            answeredCount: String(summary.answeredCount),
            totalQuestions: String(summary.totalQuestions),
            submittedAt: summary.submittedAt,
            isPracticeOnly: summary.isPracticeOnly ? '1' : '0',
          },
        });
      } catch {
        setSubmitError(t.examPlayer.submitSheet.failedError);
      } finally {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    },
    [
      isLocalPreview,
      ownerKey,
      params.scenarioId,
      questions,
      stopSessionMonitoring,
      t.examPlayer.submitSheet.failedError,
    ]
  );

  const handleAutoExpire = useCallback(async () => {
    if (expiryTriggeredRef.current || submitLockRef.current || !payloadRef.current) return;
    expiryTriggeredRef.current = true;
    setFrozen(true);
    setExpiryBusy(true);
    await handleConfirmSubmit(true);
  }, [handleConfirmSubmit]);

  const handleGoToReview = useCallback(() => {
    if (!payload) return;
    const flushed = flushCurrentQuestionTime(responsesRef.current);
    void saveExamDraft({
      ownerId: ownerKey,
      sessionId: payload.session.id,
      currentIndex: currentIndexRef.current,
      navigationMode: navigationModeRef.current,
      activeQuestionEnteredAtMs: questionEnteredAtMsRef.current,
      responses: flushed,
      payload,
      updatedAt: new Date().toISOString(),
    }).catch(() => {});

    router.push({
      pathname: '/(exam)/review',
      params: {
        sessionId: payload.session.id,
        runnerMode: isLocalPreview ? 'LOCAL_UI_PREVIEW' : 'SUPABASE_DEV_PRACTICE',
        scenarioId: params.scenarioId ?? '',
      },
    });
  }, [flushCurrentQuestionTime, isLocalPreview, ownerKey, params.scenarioId, payload]);

  const primaryAction = useMemo(
    () =>
      getPrimaryExamAction({
        questions,
        responses,
        currentIndex,
        navigationMode,
        sessionFrozen: frozen,
      }),
    [currentIndex, frozen, navigationMode, questions, responses]
  );

  const pendingQueue = useMemo(
    () => getPendingQuestions(questions, responses, frozen),
    [frozen, questions, responses]
  );

  const previousTargetIndex = useMemo(() => {
    if (strictForwardOnly || frozen) return null;
    if (navigationMode === 'pending_review') {
      const prevPending = getPreviousPendingQuestion(questions, responses, currentIndex, frozen);
      return prevPending ? prevPending.originalIndex : null;
    }
    for (let i = currentIndex - 1; i >= 0; i -= 1) {
      if (!isQuestionLocked(questions[i], responses, frozen)) {
        return i;
      }
    }
    return null;
  }, [currentIndex, frozen, navigationMode, questions, responses, strictForwardOnly]);

  const handlePrimaryPress = useCallback(() => {
    if (expiryBusy || !currentQuestion) return;

    if (
      primaryAction.type === 'confirm_and_next' ||
      primaryAction.type === 'confirm_and_submit'
    ) {
      const { nextResponses, updated } = applyReviewToggle({
        responses: responsesRef.current,
        sessionQuestionId: currentQuestion.sessionQuestionId,
        forceValue: false,
      });
      responsesRef.current = nextResponses;
      setResponses(nextResponses);
      setKeepMarkedExplicit(false);
      void persistAndSyncResponse(updated, nextResponses, currentIndex);

      if (primaryAction.type === 'confirm_and_submit') {
        setSubmitError(null);
        setSubmitOpen(true);
        return;
      }
      if (primaryAction.targetIndex !== null) {
        navigateToIndex(primaryAction.targetIndex);
      }
      return;
    }

    if (primaryAction.type === 'submit_exam') {
      setSubmitError(null);
      setSubmitOpen(true);
      return;
    }

    if (primaryAction.type === 'review_answers') {
      handleGoToReview();
      return;
    }

    if (primaryAction.targetIndex !== null) {
      navigateToIndex(primaryAction.targetIndex);
    }
  }, [
    currentIndex,
    currentQuestion,
    expiryBusy,
    handleGoToReview,
    navigateToIndex,
    persistAndSyncResponse,
    primaryAction,
  ]);

  if (loading || !payload || !currentQuestion) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={BrandPalette.emerald} />
      </SafeAreaView>
    );
  }

  const syncStatus: ExamResponseSyncStatus =
    currentResponse?.syncStatus ?? 'saved_locally';
  const currentLocked = isQuestionLocked(currentQuestion, responses, frozen);
  const isMarked = Boolean(currentResponse?.markedForReview);
  const hasSelection = Boolean(currentResponse?.selectedOptionId);
  const primaryButtonLabel =
    primaryAction.type === 'submit_exam'
      ? t.examPlayer.submitExam
      : primaryAction.type === 'confirm_and_submit'
      ? t.examPlayer.confirmAndSubmit
      : primaryAction.type === 'confirm_and_next'
      ? t.examPlayer.confirmAndNext
      : primaryAction.type === 'next_pending'
      ? t.examPlayer.nextPending
      : primaryAction.type === 'review_answers'
      ? t.examPlayer.reviewAnswers
      : t.examPlayer.next;
  const pendingPosition =
    pendingQueue.findIndex((p) => p.originalIndex === currentIndex) + 1;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.topArea}>
        <ExamPlayerHeader
          questionPositionLabel={formatMessage(t.examPlayer.questionOf, {
            current: String(currentIndex + 1).padStart(2, '0'),
            total: String(questions.length).padStart(2, '0'),
          })}
          examTimeLabel={t.examPlayer.examTimeLabel}
          questionTimeLabel={t.examPlayer.questionTimeLabel}
          questionRemainingSeconds={questionRemainingSeconds}
          questionTotalSeconds={questionDurationSeconds}
          questionWarningSeconds={questionWarningSeconds}
          questionLocked={currentLocked}
          expiresAtIso={payload.session.expiresAt}
          serverOffsetMs={serverOffsetMs}
          durationSeconds={payload.session.durationSeconds}
          frozen={frozen}
          languageCodeLabel={language.toUpperCase()}
          onPressLanguage={() => setLangModalOpen(true)}
          onPressNavigator={() => setPaletteOpen(true)}
          onThirtySecondsRemaining={() => setThirtySecWarn(true)}
          onExpire={() => {
            void handleAutoExpire();
          }}
          navigatorAccessibilityLabel={t.examPlayer.navigatorTitle}
          languageAccessibilityLabel={t.examPrep.overview.languageChange}
          reserveCameraSlot={isMonitoredLive}
        />

        <View style={isMonitoredLive ? { paddingRight: 86 } : undefined}>
          <ExamProgressBar
            answeredCount={counts.answered}
            totalQuestions={questions.length}
            answeredLabel={formatMessage(t.examPlayer.answeredOf, {
              answered: String(counts.answered).padStart(2, '0'),
              total: String(questions.length).padStart(2, '0'),
            })}
            syncStatusLabel={t.examPlayer.syncStatuses[syncStatus]}
          />
        </View>

        <ExamMonitoringIndicator
          snapshot={monitoringSnapshot}
          monitoredLabel={t.examMonitoring.monitoredSession}
          unmonitoredLabel={t.examMonitoring.unmonitoredPractice}
          micActiveLabel={t.examMonitoring.micActive}
          protectedLabel={t.examMonitoring.screenProtected}
          onPressDevViewer={__DEV__ ? openDevViewer : undefined}
        />

        <ExamIntegrityNotice
          visible={monitoringSnapshot.activeWarning !== 'none'}
          message={
            monitoringSnapshot.activeWarning === 'first_interruption'
              ? t.examMonitoring.warnings.firstInterruption
              : monitoringSnapshot.activeWarning === 'repeated_interruptions'
              ? t.examMonitoring.warnings.repeatedInterruptions
              : monitoringSnapshot.activeWarning === 'camera_unavailable'
              ? t.examMonitoring.warnings.cameraUnavailable
              : monitoringSnapshot.activeWarning === 'microphone_unavailable'
              ? t.examMonitoring.warnings.microphoneUnavailable
              : monitoringSnapshot.activeWarning === 'permission_permanently_denied'
              ? t.examMonitoring.warnings.permissionDenied
              : monitoringSnapshot.activeWarning === 'multiple_faces'
              ? t.examMonitoring.faceGuidance.remainAlone
              : monitoringSnapshot.activeWarning === 'face_absent'
              ? t.examMonitoring.faceGuidance.keepFaceVisible
              : monitoringSnapshot.activeWarning === 'face_too_close'
              ? t.examMonitoring.faceGuidance.moveBack
              : monitoringSnapshot.activeWarning === 'face_too_far'
              ? t.examMonitoring.faceGuidance.moveCloser
              : monitoringSnapshot.activeWarning === 'face_off_center'
              ? t.examMonitoring.faceGuidance.centerFace
              : monitoringSnapshot.activeWarning === 'camera_obstructed'
              ? t.examMonitoring.faceGuidance.checkCamera
              : monitoringSnapshot.activeWarning === 'poor_lighting'
              ? t.examMonitoring.faceGuidance.moveBrighter
              : ''
          }
          actionLabel={
            monitoringSnapshot.activeWarning === 'permission_permanently_denied'
              ? t.examMonitoring.openSettings
              : monitoringSnapshot.activeWarning === 'camera_unavailable' ||
                monitoringSnapshot.activeWarning === 'microphone_unavailable'
              ? t.examMonitoring.restoreAction
              : undefined
          }
          onPressAction={
            monitoringSnapshot.activeWarning === 'permission_permanently_denied'
              ? () => {
                  void Linking.openSettings();
                }
              : monitoringSnapshot.activeWarning === 'camera_unavailable' ||
                monitoringSnapshot.activeWarning === 'microphone_unavailable'
              ? openRecoverySheet
              : undefined
          }
        />
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {navigationMode === 'pending_review' && pendingQueue.length > 0 ? (
          <View style={styles.pendingBanner}>
            <AppText variant="caption" color={BrandPalette.deepForest} style={styles.pendingTitle}>
              {t.examPlayer.reviewingPendingBanner}
            </AppText>
            <AppText variant="caption" color={BrandPalette.emerald} style={styles.pendingCount}>
              {formatMessage(t.examPlayer.pendingRemainingOf, {
                index: Math.max(1, pendingPosition),
                total: pendingQueue.length,
              })}
            </AppText>
          </View>
        ) : null}

        {payload.session.isPracticeOnly ? (
          <ExamPracticeBanner label={t.examPrep.ready.practiceTitle} />
        ) : null}

        {isOffline ? (
          <ExamConnectionNotice message={t.examPlayer.offlineBanner} />
        ) : null}

        {thirtySecWarn && !frozen ? (
          <View style={styles.warnPill}>
            <AppText variant="caption" color={Colors.error}>
              {t.examPlayer.thirtySecWarning}
            </AppText>
          </View>
        ) : null}

        {!frozen && !currentLocked && questionRemainingSeconds <= questionWarningSeconds ? (
          <View style={styles.questionWarnPill}>
            <AppText variant="caption" color={Colors.warningText}>
              {t.examPlayer.questionTenSecWarning}
            </AppText>
          </View>
        ) : null}

        {currentLocked && !frozen ? (
          <View style={styles.lockedBanner}>
            <Lock size={14} color={Colors.textSecondary} strokeWidth={2.2} />
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.examPlayer.questionTimedOut}
            </AppText>
          </View>
        ) : null}

        {frozen ? (
          <View style={styles.warnPill}>
            <AppText variant="caption" color={Colors.error}>
              {expiryBusy ? t.examPlayer.expiredBody : t.examPlayer.expiredTitle}
            </AppText>
          </View>
        ) : null}

        <ExamQuestionCard prompt={currentQuestion.prompt} />

        <View style={styles.optionsList} accessibilityRole="radiogroup">
          {currentQuestion.options.map((opt, idx) => (
            <ExamOptionRow
              key={opt.sessionOptionId}
              letter={OPTION_LETTERS[idx] ?? 'A'}
              text={opt.text}
              selected={currentResponse?.selectedOptionId === opt.optionId}
              disabled={frozen || currentLocked}
              onSelect={() => handleSelectOption(opt.optionId)}
            />
          ))}
        </View>

        {/* Clear selection + Mark for review */}
        <View style={styles.utilityRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!hasSelection || frozen || currentLocked}
            onPress={() => handleSelectOption(null)}
            style={[
              styles.utilityBtn,
              (!hasSelection || frozen || currentLocked) && styles.utilityDisabled,
            ]}
          >
            <RotateCcw
              size={14}
              color={
                hasSelection && !frozen && !currentLocked
                  ? Colors.textSecondary
                  : Colors.disabledText
              }
              strokeWidth={2}
            />
            <AppText
              variant="caption"
              color={
                hasSelection && !frozen && !currentLocked
                  ? Colors.textSecondary
                  : Colors.disabledText
              }
              style={styles.utilityText}
            >
              {t.examPlayer.clearSelection}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: isMarked }}
            disabled={frozen || currentLocked}
            onPress={handleToggleMark}
            style={[
              styles.utilityBtn,
              isMarked && styles.markedBtn,
              (frozen || currentLocked) && styles.utilityDisabled,
            ]}
          >
            <Bookmark
              size={14}
              color={isMarked ? Colors.warningText : Colors.textSecondary}
              fill={isMarked ? Colors.warningText : 'none'}
              strokeWidth={2.2}
            />
            <AppText
              variant="caption"
              color={isMarked ? Colors.warningText : Colors.textSecondary}
              style={styles.utilityText}
            >
              {isMarked
                ? navigationMode === 'pending_review'
                  ? t.examPlayer.keepMarked
                  : t.examPlayer.markedForReview
                : t.examPlayer.markForReview}
            </AppText>
          </Pressable>
        </View>
      </ScrollView>

      <ExamNavigationBar
        previousLabel={t.examPlayer.previous}
        nextLabel={primaryButtonLabel}
        canGoPrevious={previousTargetIndex !== null}
        onPrevious={() => {
          if (previousTargetIndex !== null) {
            navigateToIndex(previousTargetIndex);
          }
        }}
        onNext={handlePrimaryPress}
        disabled={expiryBusy}
      />

      <ExamQuestionPalette
        visible={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        title={t.examPlayer.navigatorTitle}
        questions={questions}
        responses={responses}
        currentIndex={currentIndex}
        onSelectIndex={(idx) => navigateToIndex(idx)}
        labels={t.examPlayer.navigatorStats}
      />

      <ExamSubmitSheet
        visible={submitOpen}
        onClose={() => setSubmitOpen(false)}
        onConfirm={() => handleConfirmSubmit(false)}
        submitting={submitting}
        errorText={submitError}
        title={t.examPlayer.submitSheet.title}
        subtitle={t.examPlayer.submitSheet.subtitle}
        answeredCount={counts.answered}
        unansweredCount={counts.unanswered}
        markedCount={counts.marked}
        labels={{
          answered: t.examPlayer.review.answeredLabel,
          unanswered: t.examPlayer.review.unansweredLabel,
          marked: t.examPlayer.review.markedLabel,
          goBack: t.examPlayer.submitSheet.goBack,
          confirm: t.examPlayer.submitSheet.confirm,
          retry: t.examPlayer.submitSheet.retry,
        }}
      />

      <LanguagePickerModal
        visible={langModalOpen}
        onClose={() => setLangModalOpen(false)}
      />

      <ConfirmationDialog
        visible={exitDialogOpen}
        title={t.examPlayer.exitDialog.title}
        message={t.examPlayer.exitDialog.message}
        confirmLabel={t.examPlayer.exitDialog.leave}
        cancelLabel={t.examPlayer.exitDialog.stay}
        onCancel={() => setExitDialogOpen(false)}
        onConfirm={() => {
          setExitDialogOpen(false);
          router.replace('/(main)/home');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topArea: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  warnPill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: Colors.errorSurface,
  },
  questionWarnPill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
  },
  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: Colors.disabledSurface,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  pendingTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  pendingCount: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  optionsList: {
    gap: 10,
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  utilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(20, 35, 30, 0.04)',
    minHeight: 40,
  },
  utilityDisabled: {
    opacity: 0.55,
  },
  markedBtn: {
    backgroundColor: Colors.warningSurface,
  },
  utilityText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
});

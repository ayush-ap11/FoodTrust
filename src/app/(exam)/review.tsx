import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, CircleAlert, Lock } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { ExamCountdownTimer } from '@/components/exam/ExamCountdownTimer';
import { ExamIntegrityNotice } from '@/components/exam/ExamIntegrityNotice';
import { ExamMonitoringIndicator } from '@/components/exam/ExamMonitoringIndicator';
import { ExamSubmitSheet } from '@/components/exam/ExamSubmitSheet';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import {
  computeExamCounts,
  type ExamReviewFilter,
  filterReviewQuestions,
  getPendingQuestions,
  isQuestionLocked,
} from '@/features/exam/examPlayerState';
import { useExamMonitoring } from '@/hooks/useExamMonitoring';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import { saveExamResponse, submitExamSession } from '@/lib/supabase';
import {
  clearExamDraft,
  loadExamDraft,
  saveExamDraft,
  type StoredExamDraft,
} from '@/storage/ExamResponseStorage';
import type { LanguageCode } from '@/types/profile';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export default function ExamReviewScreen() {
  const params = useLocalSearchParams<{
    sessionId?: string;
    runnerMode?: string;
    scenarioId?: string;
  }>();
  const { t, language, savedProfile } = useFoodTrust();
  const {
    snapshot: monitoringSnapshot,
    isMonitoredLive,
    stopSessionMonitoring,
    openRecoverySheet,
    openDevViewer,
  } = useExamMonitoring();
  const ownerKey = savedProfile?.id ?? 'local_owner';
  const blurTargetRef = useRef<React.ComponentRef<typeof View>>(null);

  const isLocalPreview =
    params.runnerMode === 'LOCAL_UI_PREVIEW' || Boolean(params.scenarioId);

  const [draft, setDraft] = useState<StoredExamDraft | null>(null);
  const [filter, setFilter] = useState<ExamReviewFilter>('all');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [langModalOpen, setLangModalOpen] = useState(false);

  const submitLockRef = useRef(false);

  useEffect(() => {
    if (!params.sessionId) return;
    void loadExamDraft(ownerKey, params.sessionId).then((d) => {
      setDraft(d);
    });
  }, [ownerKey, params.sessionId]);

  const counts = useMemo(() => {
    if (!draft) {
      return {
        total: 0,
        answered: 0,
        unanswered: 0,
        marked: 0,
        locked: 0,
        pendingUnique: 0,
      };
    }
    return computeExamCounts(draft.payload.questions, draft.responses);
  }, [draft]);

  const pendingQuestions = useMemo(() => {
    if (!draft) return [];
    return getPendingQuestions(draft.payload.questions, draft.responses, false);
  }, [draft]);

  const filteredItems = useMemo(() => {
    if (!draft) return [];
    return filterReviewQuestions(draft.payload.questions, draft.responses, filter);
  }, [draft, filter]);

  const { width } = useWindowDimensions();
  const cellBasis = width < 360 ? '22.5%' : '18%';

  const handleConfirmSubmit = async (isAutoExpiry = false) => {
    if (!draft || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    const sessionId = draft.payload.session.id;
    try {
      if (isLocalPreview) {
        const submittedIso = new Date().toISOString();
        await saveExamDraft({
          ...draft,
          payload: {
            ...draft.payload,
            session: {
              ...draft.payload.session,
              status: isAutoExpiry ? 'EXPIRED' : 'SUBMITTED',
              submittedAt: submittedIso,
            },
          },
          updatedAt: submittedIso,
        });
        setSubmitOpen(false);
        await stopSessionMonitoring(isAutoExpiry ? 'exam_expired' : 'exam_submitted');
        router.replace({
          pathname: '/(exam)/submitted',
          params: {
            sessionId,
            runnerMode: 'LOCAL_UI_PREVIEW',
            scenarioId: params.scenarioId ?? '',
            status: isAutoExpiry ? 'EXPIRED' : 'SUBMITTED',
            answeredCount: String(counts.answered),
            totalQuestions: String(counts.total),
            submittedAt: submittedIso,
            isPracticeOnly: '1',
          },
        });
        return;
      }

      // Flush any unsynced responses first
      for (const resp of Object.values(draft.responses)) {
        if (resp.syncStatus !== 'saved_to_server') {
          await saveExamResponse({
            sessionId,
            sessionQuestionId: resp.sessionQuestionId,
            selectedOptionId: resp.selectedOptionId,
            markedForReview: resp.markedForReview,
            revision: resp.revision,
          });
        }
      }

      const summary = await submitExamSession({ sessionId, isAutoExpiry });
      await clearExamDraft(ownerKey, sessionId);
      setSubmitOpen(false);
      await stopSessionMonitoring(isAutoExpiry ? 'exam_expired' : 'exam_submitted');
      router.replace({
        pathname: '/(exam)/submitted',
        params: {
          sessionId,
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
  };

  if (!draft) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={BrandPalette.emerald} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View ref={blurTargetRef} style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={isMonitoredLive ? { paddingRight: 86 } : undefined}>
            <AuthTopBar
              onBack={() => router.back()}
              backLabel={t.common.back}
              languageLabel={LANGUAGE_LABELS[language]}
              onPressLanguage={() => setLangModalOpen(true)}
              languageButtonLabel={t.examPrep.overview.languageChange}
              blurTarget={blurTargetRef}
            />

            <View style={styles.headerRow}>
              <AppText variant="title" color={BrandPalette.primaryText} style={[styles.title, { flex: 1 }]}>
                {t.examPlayer.review.title}
              </AppText>
              <ExamCountdownTimer
                expiresAtIso={draft.payload.session.expiresAt}
                serverOffsetMs={0}
                durationSeconds={draft.payload.session.durationSeconds}
                onExpire={() => {
                  void handleConfirmSubmit(true);
                }}
              />
            </View>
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

          <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
            <View style={styles.summaryRow}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.review.totalLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                {counts.total}
              </AppText>
            </View>
            <View style={[styles.summaryRow, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.review.answeredLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.emerald}>
                {counts.answered}
              </AppText>
            </View>
            <View style={[styles.summaryRow, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.review.unansweredLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                {counts.unanswered}
              </AppText>
            </View>
            <View style={[styles.summaryRow, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.review.markedLabel}
              </AppText>
              <AppText variant="bodyMedium" color={Colors.warningText}>
                {counts.marked}
              </AppText>
            </View>
            {counts.locked > 0 ? (
              <View style={[styles.summaryRow, styles.divider]}>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.examPlayer.review.lockedLabel}
                </AppText>
                <AppText variant="bodyMedium" color={Colors.disabledText}>
                  {counts.locked}
                </AppText>
              </View>
            ) : null}
            <View style={[styles.summaryRow, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.review.pendingLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.deepForest}>
                {counts.pendingUnique}
              </AppText>
            </View>
          </GlassPanel>

          {counts.unanswered > 0 ? (
            <View style={styles.unansweredBox}>
              <CircleAlert size={16} color={Colors.warningText} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.warningText} style={styles.flex1}>
                {counts.unanswered === 1
                  ? t.examPlayer.review.unansweredWarningOne
                  : formatMessage(t.examPlayer.review.unansweredWarning, {
                      count: counts.unanswered,
                    })}
              </AppText>
            </View>
          ) : null}

          {/* Quick Filters */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {(['all', 'pending', 'marked', 'unanswered'] as ExamReviewFilter[]).map((key) => {
              const active = filter === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => setFilter(key)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <AppText
                    variant="caption"
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {t.examPlayer.review.filters[key]}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.grid}>
            {filteredItems.map(({ question, originalIndex }) => {
              const r = draft.responses[question.sessionQuestionId];
              const isAnswered = Boolean(r?.selectedOptionId);
              const isMarked = Boolean(r?.markedForReview);
              const isLocked = isQuestionLocked(question, draft.responses, false);
              const isCurrent = originalIndex === draft.currentIndex;
              const isPending = !isLocked && (!isAnswered || isMarked);
              return (
                <Pressable
                  key={question.sessionQuestionId}
                  accessibilityRole="button"
                  disabled={isLocked}
                  onPress={() => {
                    if (isLocked) return;
                    router.replace({
                      pathname: '/(exam)/player',
                      params: {
                        sessionId: draft.payload.session.id,
                        runnerMode: params.runnerMode ?? '',
                        scenarioId: params.scenarioId ?? '',
                        jumpIndex: String(originalIndex),
                        navigationMode: isPending ? 'pending_review' : 'normal',
                      },
                    });
                  }}
                  style={[
                    styles.cell,
                    { width: cellBasis },
                    isAnswered && !isLocked && styles.cellAnswered,
                    isLocked && styles.cellLocked,
                    isCurrent && styles.cellCurrent,
                  ]}
                >
                  <AppText
                    variant="caption"
                    style={[
                      styles.cellText,
                      isAnswered && !isLocked && styles.cellTextAnswered,
                      isLocked && styles.cellTextLocked,
                    ]}
                  >
                    {originalIndex + 1}
                  </AppText>
                  {isLocked ? (
                    <Lock
                      size={10}
                      color={Colors.disabledText}
                      strokeWidth={2.2}
                      style={styles.bookmarkPin}
                    />
                  ) : isMarked ? (
                    <Bookmark
                      size={11}
                      color={isAnswered ? Colors.white : Colors.warningText}
                      fill={isAnswered ? Colors.white : Colors.warningText}
                      style={styles.bookmarkPin}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          {pendingQuestions.length > 0 ? (
            <>
              <PremiumActionButton
                label={formatMessage(t.examPlayer.review.reviewRemaining, {
                  count: pendingQuestions.length,
                })}
                onPress={() =>
                  router.replace({
                    pathname: '/(exam)/player',
                    params: {
                      sessionId: draft.payload.session.id,
                      runnerMode: params.runnerMode ?? '',
                      scenarioId: params.scenarioId ?? '',
                      jumpIndex: String(pendingQuestions[0].originalIndex),
                      navigationMode: 'pending_review',
                    },
                  })
                }
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSubmitError(null);
                  setSubmitOpen(true);
                }}
                style={styles.secondarySubmitBtn}
              >
                <AppText variant="bodyMedium" color={Colors.textSecondary} style={styles.secondarySubmitText}>
                  {t.examPlayer.review.submitAnyway}
                </AppText>
              </Pressable>
            </>
          ) : (
            <PremiumActionButton
              label={t.examPlayer.review.submitCta}
              onPress={() => {
                setSubmitError(null);
                setSubmitOpen(true);
              }}
            />
          )}
        </View>
      </View>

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
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 22,
    lineHeight: 29,
    flex: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  unansweredBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: Colors.warningSurface,
  },
  flex1: {
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.05)',
  },
  filterPillActive: {
    backgroundColor: BrandPalette.emerald,
  },
  filterText: {
    fontFamily: FontFamily.semiBold,
    color: BrandPalette.primaryText,
  },
  filterTextActive: {
    color: Colors.white,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cell: {
    width: '18%',
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.14)',
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cellAnswered: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  cellLocked: {
    backgroundColor: Colors.disabledSurface,
    borderColor: 'rgba(20, 35, 30, 0.08)',
  },
  cellCurrent: {
    borderColor: BrandPalette.deepForest,
    borderWidth: 2.5,
  },
  cellText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.primaryText,
  },
  cellTextAnswered: {
    color: Colors.white,
  },
  cellTextLocked: {
    color: Colors.disabledText,
  },
  bookmarkPin: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
  secondarySubmitBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    minHeight: 44,
  },
  secondarySubmitText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
});

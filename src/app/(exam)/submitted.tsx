import { router, useLocalSearchParams } from 'expo-router';
import { Info } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { ExamSubmittedIllustration } from '@/components/illustrations/exam/ExamSubmittedIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import {
  buildSyntheticDevSession,
  getSyntheticAnswerKeys,
} from '@/features/exam/examDevFixtures';
import { evaluateLocalExamSession } from '@/features/exam/examEvaluation';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { evaluateExamSession } from '@/lib/supabase';
import { clearExamDraft, loadExamDraft } from '@/storage/ExamResponseStorage';
import {
  incrementExamAttemptCount,
  saveExamResultLocal,
} from '@/storage/ExamResultStorage';
import type { ExamDevScenarioId } from '@/types/exam';

export default function ExamSubmittedScreen() {
  const params = useLocalSearchParams<{
    sessionId?: string;
    runnerMode?: string;
    scenarioId?: string;
    answeredCount?: string;
    totalQuestions?: string;
    submittedAt?: string;
    isPracticeOnly?: string;
    simulateEvalFailure?: string;
  }>();
  const { t, language, savedProfile } = useFoodTrust();
  const ownerKey = savedProfile?.id ?? 'local_owner';

  const [evaluating, setEvaluating] = useState(true);
  const [evalPendingError, setEvalPendingError] = useState(false);
  const failOnceRef = useRef(params.simulateEvalFailure === '1');
  const mountedRef = useRef(true);

  const total = Number(params.totalQuestions ?? 0);
  const answered = Number(params.answeredCount ?? 0);
  const unanswered = Math.max(0, total - answered);
  const isPractice = params.isPracticeOnly === '1';

  const formattedTime = params.submittedAt
    ? new Date(params.submittedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  const runEvaluation = useCallback(async () => {
    try {
      if (failOnceRef.current) {
        failOnceRef.current = false;
        throw new Error('SIMULATED_EVALUATION_FAILURE');
      }

      const isLocal =
        params.runnerMode === 'LOCAL_UI_PREVIEW' || Boolean(params.scenarioId);
      const sessionId = params.sessionId ?? '';

      if (isLocal) {
        const scenarioId =
          (params.scenarioId as ExamDevScenarioId) || 'U_LIVE_PRACTICE_5';
        const draft = sessionId ? await loadExamDraft(ownerKey, sessionId) : null;
        const built = buildSyntheticDevSession({
          scenarioId,
          language,
          ownerId: ownerKey,
        });
        const activePayload = draft?.payload ?? built.payload;
        const activeResponses = draft?.responses ?? built.initialResponses;
        const answerKeys = getSyntheticAnswerKeys(activePayload.questions);

        const result = evaluateLocalExamSession({
          payload: activePayload,
          responses: activeResponses,
          syntheticAnswerKeys: answerKeys,
          submittedAtIso: params.submittedAt ?? new Date().toISOString(),
        });

        await saveExamResultLocal(result);
        if (!params.scenarioId || params.scenarioId === 'A_STANDARD_25') {
          await incrementExamAttemptCount(ownerKey);
        }
        if (sessionId) {
          await clearExamDraft(ownerKey, sessionId);
        }

        if (!mountedRef.current) return;
        router.replace({
          pathname: '/(exam)/results',
          params: {
            sessionId: result.examSessionId,
            runnerMode: 'LOCAL_UI_PREVIEW',
          },
        });
        return;
      }

      if (!sessionId) {
        router.replace('/(main)/home');
        return;
      }

      const result = await evaluateExamSession({ sessionId });
      await saveExamResultLocal(result);
      await incrementExamAttemptCount(ownerKey);

      if (!mountedRef.current) return;
      router.replace({
        pathname: '/(exam)/results',
        params: {
          sessionId: result.examSessionId,
        },
      });
    } catch {
      if (!mountedRef.current) return;
      setEvalPendingError(true);
      setEvaluating(false);
    }
  }, [
    language,
    ownerKey,
    params.runnerMode,
    params.scenarioId,
    params.sessionId,
    params.submittedAt,
  ]);

  const handleRetry = useCallback(() => {
    setEvaluating(true);
    setEvalPendingError(false);
    void runEvaluation();
  }, [runEvaluation]);

  useEffect(() => {
    mountedRef.current = true;
    void runEvaluation();
    return () => {
      mountedRef.current = false;
    };
  }, [runEvaluation]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AnimatedEntrance delay={40} style={styles.illuWrap}>
          <ExamSubmittedIllustration />
        </AnimatedEntrance>

        <AnimatedEntrance delay={90} style={styles.header}>
          <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
            {evaluating
              ? t.examResults.evaluatingTitle
              : evalPendingError
              ? t.examResults.pendingTitle
              : t.examPlayer.submitted.title}
          </AppText>
          <AppText variant="body" color={Colors.textSecondary} style={styles.subtitle}>
            {evaluating
              ? t.examResults.evaluatingSubtitle
              : evalPendingError
              ? t.examResults.pendingBody
              : t.examPlayer.submitted.subtitle}
          </AppText>
        </AnimatedEntrance>

        {evaluating ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={BrandPalette.emerald} />
          </View>
        ) : null}

        {total > 0 ? (
          <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
            <View style={styles.row}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.submitted.answeredLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.emerald} style={styles.val}>
                {answered}
              </AppText>
            </View>
            <View style={[styles.row, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.submitted.unansweredLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.val}>
                {unanswered}
              </AppText>
            </View>
            <View style={[styles.row, styles.divider]}>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.submitted.submittedAtLabel}
              </AppText>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.val}>
                {formattedTime}
              </AppText>
            </View>
          </GlassPanel>
        ) : null}

        {isPractice ? (
          <View style={styles.practiceNote}>
            <Info size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
            <AppText variant="caption" color={Colors.textSecondary} style={styles.flex1}>
              {t.examPlayer.submitted.practiceNote}
            </AppText>
          </View>
        ) : null}
      </ScrollView>

      {evalPendingError ? (
        <View style={styles.bottomBar}>
          <PremiumActionButton
            label={t.examResults.retryResult}
            onPress={handleRetry}
          />
          <View style={styles.secondarySpacer} />
          <PremiumActionButton
            label={t.examPlayer.submitted.backToDashboard}
            onPress={() => router.replace('/(main)/home')}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 32,
    paddingBottom: 24,
    gap: 16,
  },
  illuWrap: {
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 24,
    lineHeight: 31,
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    lineHeight: 22,
  },
  loaderWrap: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  val: {
    fontFamily: FontFamily.semiBold,
  },
  practiceNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.07)',
  },
  flex1: {
    flex: 1,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
  secondarySpacer: {
    height: 8,
  },
});

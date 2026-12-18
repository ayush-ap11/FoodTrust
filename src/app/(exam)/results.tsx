import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleMinus,
  Info,
  XCircle,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import {
  ExamResultIllustration,
  type ExamResultIllustrationVariant,
} from '@/components/illustrations/exam/ExamResultIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Spacing } from '@/constants/tokens';
import { EXAM_TOPICS, MAX_EXAM_ATTEMPTS_PER_USER } from '@/config/examConfig';
import { selectPriorityRecommendationTopics } from '@/features/exam/examEvaluation';
import { formatCountdownMmSs } from '@/features/exam/examTimer';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatMessage } from '@/i18n';
import { getExamResult } from '@/lib/supabase';
import { clearExamDraft } from '@/storage/ExamResponseStorage';
import {
  loadExamAttemptCount,
  loadExamResultLocal,
  saveExamResultLocal,
} from '@/storage/ExamResultStorage';
import type { ExamEvaluationResult } from '@/types/exam';
import type { LanguageCode } from '@/types/profile';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export default function ExamResultsScreen() {
  const params = useLocalSearchParams<{
    sessionId?: string;
    runnerMode?: string;
    returnTo?: string;
  }>();
  const { t, language, savedProfile } = useFoodTrust();
  const ownerKey = savedProfile?.id ?? 'local_owner';
  const reducedMotion = useReducedMotion();

  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'home');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const blurTargetRef = useRef<React.ComponentRef<typeof View>>(null);
  const animatedOnceRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<ExamEvaluationResult | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [displayMarks, setDisplayMarks] = useState(0);
  const [topicsExpanded, setTopicsExpanded] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);

  const handleBack = useCallback(() => {
    router.replace(returnRoute);
  }, [returnRoute]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack])
  );

  useEffect(() => {
    let active = true;
    const sessionId = params.sessionId ?? '';

    async function load() {
      const count = await loadExamAttemptCount(ownerKey);
      if (active) setAttemptCount(count);
      if (!sessionId) {
        if (active) setLoading(false);
        return;
      }
      const local = await loadExamResultLocal(ownerKey, sessionId);
      if (local) {
        if (active) {
          setResult(local);
          setLoading(false);
        }
        return;
      }
      try {
        const remote = await getExamResult({ sessionId });
        if (remote) {
          await saveExamResultLocal(remote);
          if (active) setResult(remote);
        }
      } catch {
        // Handled by empty/retry UI
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [ownerKey, params.sessionId]);

  // Smooth one-time score count-up (600-800ms)
  useEffect(() => {
    if (!result) return;
    const target = Math.round(result.marksObtained);
    if (reducedMotion || animatedOnceRef.current || target === 0) {
      setDisplayMarks(target);
      animatedOnceRef.current = true;
      return;
    }

    animatedOnceRef.current = true;
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(
        result.qualificationStatus === 'QUALIFIED'
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning
      ).catch(() => {});
    }

    const durationMs = 700;
    const startMs = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - startMs;
      const ratio = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setDisplayMarks(Math.round(target * eased));
      if (ratio >= 1) {
        clearInterval(timer);
      }
    }, 16);

    return () => clearInterval(timer);
  }, [reducedMotion, result]);

  const topicTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const topic of EXAM_TOPICS) {
      map.set(topic.id, topic.title[language]);
    }
    return map;
  }, [language]);

  const priorityRecTopics = useMemo(() => {
    if (!result) return [];
    return selectPriorityRecommendationTopics(result.topicResults, 3);
  }, [result]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={BrandPalette.emerald} />
      </SafeAreaView>
    );
  }

  if (!result) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.emptyWrap}>
          <ExamResultIllustration variant="pending" />
          <AppText variant="title" color={BrandPalette.primaryText} style={styles.centerText}>
            {t.examResults.pendingTitle}
          </AppText>
          <AppText variant="body" color={Colors.textSecondary} style={styles.centerText}>
            {t.examResults.pendingBody}
          </AppText>
          <View style={styles.emptyBtnWrap}>
            <PremiumActionButton
              label={t.examResults.backToDashboard}
              onPress={handleBack}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const illustrationVariant: ExamResultIllustrationVariant =
    result.evaluationStatus !== 'EVALUATED'
      ? 'pending'
      : result.performanceBand === 'EXCELLENT' || result.performanceBand === 'VERY_GOOD'
      ? 'excellent'
      : result.qualificationStatus === 'QUALIFIED'
      ? 'qualified'
      : 'needs_improvement';

  const bandLabel = t.examResults.bands[result.performanceBand];
  const qualLabel = t.examResults.qualifications[result.qualificationStatus];
  const isQualified = result.qualificationStatus === 'QUALIFIED';

  const visibleTopics = topicsExpanded
    ? result.topicResults
    : result.topicResults.slice(0, 4);

  const formattedDate = result.submittedAt
    ? new Date(result.submittedAt).toLocaleDateString()
    : new Date(result.evaluatedAt).toLocaleDateString();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View ref={blurTargetRef} style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.innerMax}>
            <AuthTopBar
              onBack={handleBack}
              backLabel={t.common.back}
              languageLabel={LANGUAGE_LABELS[language]}
              onPressLanguage={() => setLangModalOpen(true)}
              languageButtonLabel={t.examPrep.overview.languageChange}
              blurTarget={blurTargetRef}
            />

            {/* Header */}
            <View style={styles.headerRow}>
              <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
                {t.examResults.title}
              </AppText>
              {result.isPracticeOnly ? (
                <View style={styles.practicePill}>
                  <AppText variant="caption" color={BrandPalette.deepForest} style={styles.practiceText}>
                    {t.examResults.practiceTag}
                  </AppText>
                </View>
              ) : null}
            </View>

            {/* Hero Illustration + Score */}
            <AnimatedEntrance delay={40} style={styles.heroWrap}>
              <ExamResultIllustration variant={illustrationVariant} />
              <AppText
                variant="title"
                color={isQualified ? BrandPalette.emerald : BrandPalette.primaryText}
                style={styles.scoreText}
              >
                {formatMessage(t.examResults.scoreOutOf, {
                  marks: displayMarks,
                  max: Math.round(result.maximumMarks),
                })}
              </AppText>
              <AppText variant="subtitle" color={BrandPalette.primaryText} style={styles.bandText}>
                {bandLabel} · {Math.round(result.percentage)}%
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary} style={styles.qualBody}>
                {qualLabel}
              </AppText>
            </AnimatedEntrance>

            {/* Compact White-Glass Summary Panel */}
            <AnimatedEntrance delay={100}>
              <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
                <View style={styles.statsRow}>
                  <View style={styles.statCol}>
                    <CheckCircle2 size={18} color={BrandPalette.emerald} strokeWidth={2.2} />
                    <AppText variant="title" color={BrandPalette.primaryText} style={styles.statNum}>
                      {result.correctCount}
                    </AppText>
                    <AppText variant="caption" color={Colors.textSecondary}>
                      {t.examResults.correctLabel}
                    </AppText>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statCol}>
                    <XCircle size={18} color={Colors.error} strokeWidth={2.2} />
                    <AppText variant="title" color={BrandPalette.primaryText} style={styles.statNum}>
                      {result.incorrectCount}
                    </AppText>
                    <AppText variant="caption" color={Colors.textSecondary}>
                      {t.examResults.incorrectLabel}
                    </AppText>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statCol}>
                    <CircleMinus size={18} color={Colors.textSecondary} strokeWidth={2.2} />
                    <AppText variant="title" color={BrandPalette.primaryText} style={styles.statNum}>
                      {result.unansweredCount}
                    </AppText>
                    <AppText variant="caption" color={Colors.textSecondary}>
                      {t.examResults.unansweredLabel}
                    </AppText>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {t.examResults.timeTakenLabel}: {formatCountdownMmSs(result.durationSeconds)}
                  </AppText>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {t.examResults.totalQuestionsLabel}: {result.totalQuestions}
                  </AppText>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {formattedDate}
                  </AppText>
                </View>
              </GlassPanel>
            </AnimatedEntrance>

            {/* Topic-Wise Performance Breakdown */}
            {result.topicResults.length > 0 ? (
              <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
                <AppText variant="label" color={BrandPalette.primaryText} style={styles.sectionTitle}>
                  {t.examResults.topicBreakdownTitle}
                </AppText>
                <View style={styles.topicList}>
                  {visibleTopics.map((tr) => {
                    const pct = Math.round(tr.topicPercentage);
                    return (
                      <View key={tr.topicId} style={styles.topicRow}>
                        <View style={styles.topicLabelRow}>
                          <AppText
                            variant="caption"
                            color={BrandPalette.primaryText}
                            numberOfLines={1}
                            style={styles.topicTitle}
                          >
                            {topicTitleMap.get(tr.topicId) ?? tr.topicId}
                          </AppText>
                          <AppText variant="caption" color={Colors.textSecondary}>
                            {tr.correctCount}/{tr.totalQuestions} ({pct}%)
                          </AppText>
                        </View>
                        <View style={styles.topicTrack}>
                          <View style={[styles.topicFill, { width: `${pct}%` }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
                {result.topicResults.length > 4 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setTopicsExpanded((v) => !v)}
                    style={styles.expandBtn}
                  >
                    <AppText variant="caption" color={BrandPalette.emerald} style={styles.expandText}>
                      {topicsExpanded
                        ? t.examResults.hideExtraTopics
                        : t.examResults.showAllTopics}
                    </AppText>
                    {topicsExpanded ? (
                      <ChevronUp size={15} color={BrandPalette.emerald} />
                    ) : (
                      <ChevronDown size={15} color={BrandPalette.emerald} />
                    )}
                  </Pressable>
                ) : null}
              </GlassPanel>
            ) : null}

            {/* Personalized Learning Recommendations (max 3) */}
            {priorityRecTopics.length > 0 ? (
              <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
                <AppText variant="label" color={BrandPalette.primaryText} style={styles.sectionTitle}>
                  {t.examResults.recommendationsTitle}
                </AppText>
                {priorityRecTopics.map((topicId, idx) => (
                  <View
                    key={topicId}
                    style={[styles.recRow, idx > 0 && styles.recDivider]}
                  >
                    <View style={styles.recDot} />
                    <AppText variant="caption" color={BrandPalette.primaryText} style={styles.flex1}>
                      {t.examResults.topicRecommendations[topicId]}
                    </AppText>
                  </View>
                ))}
              </GlassPanel>
            ) : null}

            {result.isPracticeOnly ? (
              <View style={styles.practiceDisclaimer}>
                <Info size={15} color={BrandPalette.emerald} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.textSecondary} style={styles.flex1}>
                  {t.examResults.practiceDisclaimer}
                </AppText>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <PremiumActionButton
            label={t.foodTrustRating.viewRatingCta}
            onPress={() =>
              router.replace({
                pathname: '/(assessment)/rating' as never,
                params: {
                  returnTo: returnOrigin,
                  demo: result.isPracticeOnly ? '1' : '0',
                },
              })
            }
          />
          <View style={styles.bottomSpacer} />
          {attemptCount < MAX_EXAM_ATTEMPTS_PER_USER ? (
            <>
              <PremiumActionButton
                label={formatMessage(t.examResults.retakeExam, {
                  remaining: MAX_EXAM_ATTEMPTS_PER_USER - attemptCount,
                })}
                onPress={() => {
                  void clearExamDraft(ownerKey, result.examSessionId).finally(() => {
                    router.replace({
                      pathname: '/(exam)/overview',
                      params: { returnTo: returnOrigin },
                    });
                  });
                }}
              />
              <View style={styles.bottomSpacer} />
            </>
          ) : null}
          <PremiumActionButton
            label={t.examResults.backToDashboard}
            onPress={handleBack}
          />
        </View>
      </View>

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
  emptyWrap: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyBtnWrap: {
    width: '100%',
    marginTop: 10,
  },
  centerText: {
    textAlign: 'center',
  },
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    flex: 1,
  },
  practicePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  practiceText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
  heroWrap: {
    alignItems: 'center',
    gap: 4,
  },
  scoreText: {
    fontFamily: FontFamily.bold,
    fontSize: 38,
    lineHeight: 46,
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  bandText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 17,
  },
  qualBody: {
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statNum: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  sectionTitle: {
    fontFamily: FontFamily.semiBold,
    marginBottom: 10,
  },
  topicList: {
    gap: 10,
  },
  topicRow: {
    gap: 5,
  },
  topicLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topicTitle: {
    flex: 1,
    fontFamily: FontFamily.medium,
  },
  topicTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
    overflow: 'hidden',
  },
  topicFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 12,
  },
  expandText: {
    fontFamily: FontFamily.semiBold,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  recDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  recDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  practiceDisclaimer: {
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
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
  bottomSpacer: {
    height: 10,
  },
});

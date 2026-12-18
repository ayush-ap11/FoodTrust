import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, FileCheck2, Info, RefreshCw } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { TrustRatingIllustration } from '@/components/illustrations/TrustRatingIllustration';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { StarRatingRow } from '@/components/rating/StarRatingRow';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import { MAX_EXAM_ATTEMPTS_PER_USER } from '@/config/examConfig';
import { PROTOTYPE_CONFIG } from '@/config/prototypeConfig';
import { computeIndicativeProgressStars } from '@/features/rating/ratingEngine';
import { getOrComputeLatestRating } from '@/features/rating/ratingService';
import type { FoodTrustRatingSnapshot } from '@/features/rating/ratingTypes';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import { getActiveSupabaseSessionUid, getCloudProfileIds } from '@/lib/supabase';
import {
  loadExamAttemptCount,
  loadLatestDevExamResult,
  loadLatestRealExamResult,
} from '@/storage/ExamResultStorage';
import type { LanguageCode } from '@/types/profile';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export default function FoodTrustRatingScreen() {
  const params = useLocalSearchParams<{ returnTo?: string; demo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'assessment');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const blurTargetRef = useRef<React.ComponentRef<typeof View>>(null);

  const {
    t,
    language,
    savedProfile,
    registration,
    documents,
    premisesRequirements,
    premisesAssessment,
    premisesPhotos,
    applicableQuestions,
    assessmentSession,
  } = useFoodTrust();

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<FoodTrustRatingSnapshot | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [hasCompletedExam, setHasCompletedExam] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(true);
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

  const computeRating = useCallback(async () => {
    try {
      const ownerKey = savedProfile?.id ?? 'local_owner';
      const businessId = savedProfile?.business?.businessName
        ? `biz_${ownerKey}`
        : 'local_business';

      const [realExam, devExam, count] = await Promise.all([
        loadLatestRealExamResult(ownerKey),
        loadLatestDevExamResult(ownerKey),
        loadExamAttemptCount(ownerKey),
      ]);
      setAttemptCount(count);

      const examResult = realExam ?? devExam;
      setHasCompletedExam(Boolean(examResult && examResult.evaluationStatus === 'EVALUATED'));
      const uid = await getActiveSupabaseSessionUid();
      const cloudMap =
        uid && savedProfile?.id ? await getCloudProfileIds(uid, savedProfile.id) : null;

      const computed = await getOrComputeLatestRating({
        ownerId: ownerKey,
        businessId,
        cloudBusinessId: cloudMap?.cloudBusinessId ?? null,
        cloudAssessmentId: premisesAssessment?.assessmentId ?? null,
        assessmentId: assessmentSession?.assessmentId ?? premisesAssessment?.assessmentId ?? null,
        examResult,
        applicableQuestions,
        answers: assessmentSession?.answers ?? {},
        premisesRequirements,
        requirementStates: premisesAssessment?.requirements ?? {},
        photos: premisesPhotos,
        registration,
        documents,
        hygieneUpdatedAt: assessmentSession?.updatedAt ?? null,
        premisesUpdatedAt: premisesAssessment?.updatedAt ?? null,
        allowPracticeExam: Boolean(examResult?.isPracticeOnly),
        isDemoFixture: Boolean(params.demo === '1' || examResult?.isPracticeOnly),
      });

      setSnapshot(computed);
    } finally {
      setLoading(false);
    }
  }, [
    applicableQuestions,
    assessmentSession?.answers,
    assessmentSession?.assessmentId,
    assessmentSession?.updatedAt,
    documents,
    params.demo,
    premisesAssessment?.assessmentId,
    premisesAssessment?.requirements,
    premisesAssessment?.updatedAt,
    premisesPhotos,
    premisesRequirements,
    registration,
    savedProfile?.business?.businessName,
    savedProfile?.id,
  ]);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    void computeRating();
  }, [computeRating]);

  useEffect(() => {
    void computeRating();
  }, [computeRating]);

  const isFinalizedQualified =
    snapshot?.eligibilityStatus === 'QUALIFIED' &&
    !snapshot.isOfflineProvisional &&
    !snapshot.isDemoFixture;
  const displayStars = snapshot
    ? isFinalizedQualified
      ? snapshot.starRating
      : computeIndicativeProgressStars(snapshot.overallScore)
    : 0;

  if (loading || !snapshot) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={BrandPalette.emerald} />
      </SafeAreaView>
    );
  }

  const statusLabel = t.foodTrustRating.statuses[snapshot.eligibilityStatus];
  const isProvisionalDisplay =
    snapshot.isOfflineProvisional || snapshot.eligibilityStatus === 'INCOMPLETE';
  const outstandingRequirementKeys: string[] = [...snapshot.missingRequirements];
  if (snapshot.eligibilityStatus === 'UNDER_REVIEW') {
    outstandingRequirementKeys.push('under_review');
  } else if (snapshot.eligibilityStatus === 'NOT_QUALIFIED') {
    outstandingRequirementKeys.push('not_qualified');
  } else if (snapshot.eligibilityStatus === 'PROVISIONAL') {
    outstandingRequirementKeys.push('provisional');
  }
  const uniqueOutstandingKeys = Array.from(new Set(outstandingRequirementKeys));
  const missingCopyMap = t.foodTrustRating.missingRequirementLabels as Record<string, string>;
  const breakdownRows = [
    {
      label: t.foodTrustRating.breakdown.examination,
      score: snapshot.examinationScore,
      max: 50,
    },
    {
      label: t.foodTrustRating.breakdown.hygiene,
      score: snapshot.hygieneScore,
      max: 25,
    },
    {
      label: t.foodTrustRating.breakdown.premises,
      score: snapshot.evidenceScore,
      max: 15,
    },
    {
      label: t.foodTrustRating.breakdown.registration,
      score: snapshot.registrationScore,
      max: 10,
    },
  ];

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

            {/* Hero: Illustration, Title, 5-Star Row, Star Count / 5, Score / 100, Status */}
            <View style={styles.heroWrap}>
              <TrustRatingIllustration status={snapshot.eligibilityStatus} />
              <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
                {t.foodTrustRating.title}
              </AppText>

              <StarRatingRow
                stars={displayStars}
                size={42}
                gap={8}
                accessibilityLabel={formatMessage(t.foodTrustRating.starsA11y, {
                  stars: displayStars,
                })}
              />

              <AppText
                variant="title"
                color={
                  isFinalizedQualified ? BrandPalette.emerald : BrandPalette.primaryText
                }
                style={styles.scoreText}
              >
                {snapshot.overallScore.toFixed(2)} / 100
              </AppText>

              <View
                style={[
                  styles.statusPill,
                  isFinalizedQualified
                    ? styles.statusQualified
                    : snapshot.eligibilityStatus === 'UNDER_REVIEW'
                    ? styles.statusReview
                    : styles.statusNeutral,
                ]}
              >
                <AppText variant="caption" color={BrandPalette.primaryText} style={styles.statusText}>
                  {isFinalizedQualified
                    ? statusLabel
                    : `${t.foodTrustRating.progressEstimate} · ${statusLabel}`}
                </AppText>
              </View>
            </View>

            {/* Provisional / Demo / Unverified transparency notice */}
            {(snapshot.isOfflineProvisional || snapshot.isDemoFixture) ? (
              <View style={styles.noticeBox}>
                <Info size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.textSecondary} style={styles.flex1}>
                  {snapshot.isDemoFixture
                    ? t.foodTrustRating.demoNotice
                    : t.foodTrustRating.provisionalNotice}
                </AppText>
              </View>
            ) : null}

            {/* Expandable Score Breakdown */}
            <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
              <Pressable
                accessibilityRole="button"
                onPress={() => setBreakdownOpen((p) => !p)}
                style={styles.collapseHeader}
              >
                <AppText variant="label" color={BrandPalette.primaryText} style={styles.sectionTitle}>
                  {t.foodTrustRating.breakdownTitle}
                </AppText>
                {breakdownOpen ? (
                  <ChevronUp size={18} color={Colors.textSecondary} />
                ) : (
                  <ChevronDown size={18} color={Colors.textSecondary} />
                )}
              </Pressable>

              {breakdownOpen ? (
                <View style={styles.breakdownList}>
                  {breakdownRows.map((row, idx) => (
                    <View
                      key={row.label}
                      style={[styles.breakdownRow, idx > 0 && styles.rowDivider]}
                    >
                      <AppText variant="body" color={Colors.textSecondary} style={styles.flex1}>
                        {row.label}
                      </AppText>
                      <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                        {row.score.toFixed(2)} / {row.max}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : null}
            </GlassPanel>

            {/* Personalized Recommendations (max 3) */}
            {snapshot.recommendations.length > 0 ? (
              <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
                <AppText variant="label" color={BrandPalette.primaryText} style={styles.sectionTitle}>
                  {t.foodTrustRating.recommendationsTitle}
                </AppText>
                <View style={styles.recList}>
                  {snapshot.recommendations.map((rec, idx) => (
                    <View
                      key={rec.id}
                      style={[styles.recRow, idx > 0 && styles.rowDivider]}
                    >
                      <View
                        style={[
                          styles.recDot,
                          rec.priority === 'critical' && styles.recDotCritical,
                        ]}
                      />
                      <AppText variant="caption" color={BrandPalette.primaryText} style={styles.flex1}>
                        {t.foodTrustRating.recommendationCopy[
                          rec.recommendationKey as keyof typeof t.foodTrustRating.recommendationCopy
                        ] ?? rec.id}
                      </AppText>
                    </View>
                  ))}
                </View>
              </GlassPanel>
            ) : null}

            {/* B13 Certificate Action Area */}
            <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
              <AppText variant="label" color={BrandPalette.primaryText} style={styles.sectionTitle}>
                {t.foodTrustRating.certificateAreaTitle}
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary} style={styles.certBody}>
                {snapshot.certificateReady
                  ? t.foodTrustRating.certificateReadyNote
                  : snapshot.eligibilityStatus === 'INCOMPLETE'
                  ? t.foodTrustRating.certificateIncompleteNote
                  : t.foodTrustRating.certificatePendingNote}
              </AppText>

              {!snapshot.certificateReady && uniqueOutstandingKeys.length > 0 ? (
                <View style={styles.checklistWrap}>
                  <AppText
                    variant="caption"
                    color={BrandPalette.primaryText}
                    style={styles.checklistTitle}
                  >
                    {t.foodTrustRating.certificateMissingTitle}
                  </AppText>
                  {uniqueOutstandingKeys.map((reqKey) => (
                    <View key={reqKey} style={styles.checklistRow}>
                      <View style={styles.checklistDot} />
                      <AppText
                        variant="caption"
                        color={Colors.textSecondary}
                        style={styles.flex1}
                      >
                        {missingCopyMap[reqKey] ?? reqKey}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.certActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleRefresh}
                  style={styles.recalcBtn}
                >
                  <RefreshCw size={14} color={BrandPalette.emerald} strokeWidth={2.2} />
                  <AppText variant="caption" color={BrandPalette.emerald} style={styles.recalcText}>
                    {t.foodTrustRating.recalculateAction}
                  </AppText>
                </Pressable>

                {(PROTOTYPE_CONFIG.prototypeMode || __DEV__) && !snapshot.certificateReady ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/(assessment)/certificate' as never,
                        params: {
                          returnTo: returnOrigin,
                          demo: '1',
                        },
                      })
                    }
                    style={styles.sampleCertBtn}
                  >
                    <FileCheck2 size={14} color={BrandPalette.primaryText} strokeWidth={2.2} />
                    <AppText
                      variant="caption"
                      color={BrandPalette.primaryText}
                      style={styles.recalcText}
                    >
                      {t.foodTrustRating.previewSampleCertificate}
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            </GlassPanel>
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <PremiumActionButton
            label={
              snapshot.certificateReady || hasCompletedExam
                ? t.certificateScreen.ctaViewCertificate
                : snapshot.missingRequirements.includes('premises_evidence_incomplete')
                ? t.foodTrustRating.actions.completeEvidence
                : snapshot.missingRequirements.includes('hygiene_questionnaire_incomplete')
                ? t.foodTrustRating.actions.completeHygiene
                : t.foodTrustRating.actions.takeOrRetakeExam
            }
            onPress={() => {
              if (snapshot.certificateReady || hasCompletedExam) {
                router.push({
                  pathname: '/(assessment)/certificate' as never,
                  params: { returnTo: returnOrigin, demo: hasCompletedExam ? '1' : '0' },
                });
              } else if (
                snapshot.missingRequirements.includes('premises_evidence_incomplete')
              ) {
                router.push('/(premises)/photo-checklist');
              } else if (
                snapshot.missingRequirements.includes('hygiene_questionnaire_incomplete')
              ) {
                router.push('/(assessment)/questionnaire');
              } else {
                router.push({
                  pathname: '/(exam)/overview',
                  params: { returnTo: returnOrigin },
                });
              }
            }}
          />
          <View style={styles.bottomSpacer} />
          <Pressable
            accessibilityRole="button"
            onPress={handleBack}
            style={styles.secondaryFooterBtn}
          >
            <AppText variant="button" color={BrandPalette.emerald}>
              {t.examResults.backToDashboard}
            </AppText>
          </Pressable>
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
  root: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 28,
  },
  innerMax: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    gap: 16,
  },
  heroWrap: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  title: {
    textAlign: 'center',
    fontFamily: FontFamily.semiBold,
    fontSize: 20,
  },
  starCountText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
  },
  scoreText: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusQualified: {
    backgroundColor: 'rgba(0, 135, 95, 0.12)',
  },
  statusReview: {
    backgroundColor: 'rgba(217, 119, 6, 0.14)',
  },
  statusNeutral: {
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
  },
  statusText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 135, 95, 0.07)',
  },
  collapseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  breakdownList: {
    marginTop: 10,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  recList: {
    marginTop: 8,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  recDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  recDotCritical: {
    backgroundColor: '#D97706',
  },
  certBody: {
    marginTop: 6,
    lineHeight: 19,
  },
  checklistWrap: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(217, 119, 6, 0.08)',
    gap: 6,
  },
  checklistTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checklistDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#D97706',
  },
  certActionsRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recalcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  sampleCertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
  },
  devTag: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  devMeta: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
  },
  devVisualList: {
    marginTop: 10,
    gap: 8,
  },
  devVisualRow: {
    gap: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
  recalcText: {
    fontFamily: FontFamily.semiBold,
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
  secondaryFooterBtn: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E6ECE9',
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});

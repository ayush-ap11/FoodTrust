import { router, useIsFocused } from 'expo-router';
import {
  Award,
  Camera,
  Check,
  ChevronRight,
  ClipboardCheck,
  FileBadge,
  GraduationCap,
  UserCheck,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { AssessmentJourneyIllustration } from '@/components/illustrations/dashboard/AssessmentJourneyIllustration';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Spacing } from '@/constants/tokens';
import { loadLatestRatingSnapshot } from '@/features/rating/ratingRepository';
import type { FoodTrustRatingSnapshot } from '@/features/rating/ratingTypes';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import {
  loadLatestDevExamResult,
  loadLatestRealExamResult,
} from '@/storage/ExamResultStorage';
import type { ExamEvaluationResult } from '@/types/exam';

type StageStatus = 'completed' | 'in_progress' | 'available' | 'coming_soon';

export default function AssessmentHubTabScreen() {
  const {
    t,
    savedProfile,
    registration,
    premisesProgress,
    assessmentProgress,
    dashboardProgress,
    startEditingSavedProfile,
  } = useFoodTrust();
  const isFocused = useIsFocused();
  const [latestExamResult, setLatestExamResult] = useState<ExamEvaluationResult | null>(null);
  const [latestRating, setLatestRating] = useState<FoodTrustRatingSnapshot | null>(null);

  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    const ownerKey = savedProfile?.id ?? 'local_owner';
    const businessId = savedProfile?.business?.businessName
      ? `biz_${ownerKey}`
      : 'local_business';
    void loadLatestRatingSnapshot(ownerKey, businessId).then((snap) => {
      if (active) setLatestRating(snap);
    });
    void loadLatestRealExamResult(ownerKey).then(async (realRes) => {
      if (realRes) {
        if (active) setLatestExamResult(realRes);
        return;
      }
      if (__DEV__) {
        const devRes = await loadLatestDevExamResult(ownerKey);
        if (active) setLatestExamResult(devRes);
      } else if (active) {
        setLatestExamResult(null);
      }
    });
    return () => {
      active = false;
    };
  }, [isFocused, savedProfile?.business?.businessName, savedProfile?.id]);

  const regRoute = registration?.completedAt
    ? '/(registration)/registration-summary'
    : registration?.lastStep
    ? `/(registration)/${registration.lastStep}`
    : '/(registration)/registration-status';

  const photosRoute =
    premisesProgress.completed > 0
      ? '/(premises)/photo-checklist'
      : '/(premises)/premises-introduction';

  const stages: {
    id: string;
    title: string;
    statusText: string;
    status: StageStatus;
    icon: typeof UserCheck;
    onPress?: () => void;
  }[] = [
    {
      id: 'profile',
      title: t.savedProfile.title,
      statusText: savedProfile
        ? t.assessment.dashboard.moduleStatuses.completed
        : t.assessment.dashboard.moduleStatuses.notStarted,
      status: savedProfile ? 'completed' : 'available',
      icon: UserCheck,
      onPress: () => {
        if (savedProfile) {
          startEditingSavedProfile('owner-profile');
          router.push('/(onboarding)/owner-profile');
        } else {
          router.push('/(onboarding)/owner-profile');
        }
      },
    },
    {
      id: 'registration',
      title: t.registration.entryButton,
      statusText: registration?.completedAt
        ? t.assessment.dashboard.moduleStatuses.completed
        : registration?.registrationType
        ? t.assessment.dashboard.moduleStatuses.inProgress
        : t.assessment.dashboard.moduleStatuses.notStarted,
      status: registration?.completedAt
        ? 'completed'
        : registration?.registrationType
        ? 'in_progress'
        : 'available',
      icon: FileBadge,
      onPress: () =>
        router.push({
          pathname: regRoute as never,
          params: { returnTo: 'assessment' },
        }),
    },
    {
      id: 'photos',
      title: t.assessment.dashboard.assessmentTab.photosCardTitle,
      statusText: formatMessage(t.assessment.dashboard.moduleStatuses.photosCount, {
        captured: premisesProgress.capturedCount,
        total: premisesProgress.total,
      }),
      status:
        premisesProgress.total > 0 && premisesProgress.completed >= premisesProgress.total
          ? 'completed'
          : premisesProgress.completed > 0
          ? 'in_progress'
          : 'available',
      icon: Camera,
      onPress: () =>
        router.push({
          pathname: photosRoute as never,
          params: { returnTo: 'assessment' },
        }),
    },
    {
      id: 'hygiene',
      title: t.assessment.dashboard.assessmentTab.hygieneCardTitle,
      statusText: formatMessage(t.assessment.dashboard.moduleStatuses.questionsCount, {
        answered: assessmentProgress.answeredCount,
        total: assessmentProgress.totalApplicable,
      }),
      status:
        assessmentProgress.totalApplicable > 0 &&
        assessmentProgress.answeredCount >= assessmentProgress.totalApplicable
          ? 'completed'
          : assessmentProgress.answeredCount > 0
          ? 'in_progress'
          : 'available',
      icon: ClipboardCheck,
      onPress: () =>
        router.push({
          pathname: '/(assessment)/questionnaire',
          params: { returnTo: 'assessment' },
        }),
    },
    {
      id: 'exam',
      title: t.examPrep.entry.title,
      statusText: latestExamResult
        ? `${Math.round(latestExamResult.marksObtained)}/${Math.round(latestExamResult.maximumMarks)}${latestExamResult.isPracticeOnly ? ` · ${t.examResults.practiceTag}` : ''} · ${t.examResults.viewResultCta}`
        : t.examPrep.entry.subtitle,
      status: latestExamResult && !latestExamResult.isPracticeOnly ? 'completed' : 'available',
      icon: GraduationCap,
      onPress: () => {
        if (latestExamResult) {
          router.push({
            pathname: '/(exam)/results',
            params: {
              sessionId: latestExamResult.examSessionId,
              returnTo: 'assessment',
            },
          });
        } else {
          router.push({
            pathname: '/(exam)/overview',
            params: { returnTo: 'assessment' },
          });
        }
      },
    },
    {
      id: 'rating',
      title: t.foodTrustRating.title,
      statusText: latestRating
        ? `${latestRating.overallScore.toFixed(2)}/100 · ${t.foodTrustRating.statuses[latestRating.eligibilityStatus]}`
        : t.foodTrustRating.viewRatingCta,
      status: latestRating?.eligibilityStatus === 'QUALIFIED' ? 'completed' : 'available',
      icon: Award,
      onPress: () =>
        router.push({
          pathname: '/(assessment)/rating' as never,
          params: { returnTo: 'assessment' },
        }),
    },
    {
      id: 'certificate',
      title: t.certificateScreen.title,
      statusText: latestRating?.certificateReady
        ? t.certificateScreen.ctaViewCertificate
        : t.certificateScreen.ctaGenerateCertificate,
      status: latestRating?.certificateReady ? 'completed' : 'available',
      icon: Award,
      onPress: () =>
        router.push({
          pathname: '/(assessment)/certificate' as never,
          params: { returnTo: 'assessment' },
        }),
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerMax}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <AppText variant="title" color={BrandPalette.primaryText}>
                {t.assessment.dashboard.assessmentTab.title}
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary}>
                {formatMessage(t.assessment.dashboard.percentComplete, {
                  percent: dashboardProgress.overallPercent,
                })}
              </AppText>
            </View>
            <AssessmentJourneyIllustration size={56} />
          </View>

          <GlassPanel borderRadius={24} padding={16} shadowStrength="soft">
            {stages.map((stage, idx) => {
              const Icon = stage.icon;
              const isLast = idx === stages.length - 1;
              const isCompleted = stage.status === 'completed';
              const isInProgress = stage.status === 'in_progress';
              const isComingSoon = stage.status === 'coming_soon';

              return (
                <View key={stage.id} style={styles.stageRow}>
                  {/* Vertical timeline column */}
                  <View style={styles.timelineCol}>
                    <View
                      style={[
                        styles.circle,
                        isCompleted && styles.circleCompleted,
                        isInProgress && styles.circleInProgress,
                        isComingSoon && styles.circleMuted,
                      ]}
                    >
                      {isCompleted ? (
                        <Check size={16} color={Colors.white} strokeWidth={2.6} />
                      ) : (
                        <Icon
                          size={16}
                          color={
                            isComingSoon
                              ? Colors.disabledText
                              : isInProgress
                              ? BrandPalette.deepForest
                              : BrandPalette.emerald
                          }
                          strokeWidth={2.1}
                        />
                      )}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.line,
                          isCompleted && styles.lineCompleted,
                        ]}
                      />
                    ) : null}
                  </View>

                  {/* Stage content */}
                  <Pressable
                    accessibilityRole={stage.onPress ? 'button' : undefined}
                    disabled={!stage.onPress}
                    onPress={stage.onPress}
                    style={({ pressed }) => [
                      styles.stageCard,
                      !isLast && styles.stageCardGap,
                      pressed && stage.onPress && styles.pressed,
                    ]}
                  >
                    <View style={styles.stageTextCol}>
                      <AppText
                        variant="bodyMedium"
                        color={isComingSoon ? Colors.textSecondary : BrandPalette.primaryText}
                        style={styles.stageTitle}
                      >
                        {stage.title}
                      </AppText>
                      <AppText variant="caption" color={Colors.textSecondary}>
                        {stage.statusText}
                      </AppText>
                    </View>
                    {stage.onPress ? (
                      <ChevronRight size={18} color={Colors.textSecondary} />
                    ) : null}
                  </Pressable>
                </View>
              );
            })}
          </GlassPanel>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 112,
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  timelineCol: {
    width: 34,
    alignItems: 'center',
  },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.25)',
  },
  circleCompleted: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  circleInProgress: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(217, 119, 6, 0.35)',
  },
  circleMuted: {
    backgroundColor: Colors.white,
    borderColor: 'rgba(20, 35, 30, 0.08)',
  },
  line: {
    flex: 1,
    width: 2,
    marginVertical: 4,
    backgroundColor: Colors.white,
  },
  lineCompleted: {
    backgroundColor: BrandPalette.emerald,
  },
  stageCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.05)',
  },
  stageCardGap: {
    marginBottom: 12,
  },
  stageTextCol: {
    flex: 1,
    gap: 2,
  },
  stageTitle: {
    fontFamily: FontFamily.semiBold,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});

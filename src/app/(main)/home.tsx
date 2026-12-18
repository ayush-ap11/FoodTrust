import { router, useIsFocused } from 'expo-router';
import {
  Award,
  Camera,
  ChevronRight,
  ClipboardCheck,
  FileBadge,
  GraduationCap,
  MapPin,
  Sparkles,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { AssessmentJourneyIllustration } from '@/components/illustrations/dashboard/AssessmentJourneyIllustration';
import { DashboardBusinessIllustration } from '@/components/illustrations/dashboard/DashboardBusinessIllustration';
import { ExamProgressIllustration } from '@/components/illustrations/dashboard/ExamProgressIllustration';
import { AccountAvatarButton } from '@/components/navigation/AccountAvatarButton';
import { AccountMenuSheet } from '@/components/navigation/AccountMenuSheet';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { StarRatingRow } from '@/components/rating/StarRatingRow';
import { AppText } from '@/components/ui/AppText';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Motion, Spacing } from '@/constants/tokens';
import { computeIndicativeProgressStars } from '@/features/rating/ratingEngine';
import { loadLatestRatingSnapshot } from '@/features/rating/ratingRepository';
import type { FoodTrustRatingSnapshot } from '@/features/rating/ratingTypes';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatMessage } from '@/i18n';
import {
  loadLatestDevExamResult,
  loadLatestRealExamResult,
} from '@/storage/ExamResultStorage';
import type { ExamEvaluationResult } from '@/types/exam';

export default function DashboardHomeScreen() {
  const {
    t,
    savedProfile,
    registration,
    documents,
    premisesProgress,
    assessmentProgress,
    recommendations,
    dashboardProgress,
    nextAction,
    startEditingSavedProfile,
    logoutDemo,
  } = useFoodTrust();

  const isFocused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const useTwoByTwo = width < 480;

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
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

  const barRatio = useSharedValue(dashboardProgress.overallPercent / 100);

  useEffect(() => {
    if (!isFocused) return;
    const target = dashboardProgress.overallPercent / 100;
    if (reducedMotion) {
      barRatio.value = target;
    } else {
      barRatio.value = withTiming(target, {
        duration: Motion.progress,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [barRatio, dashboardProgress.overallPercent, isFocused, reducedMotion]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(barRatio.value * 100)}%`,
  }));

  const localHour = new Date().getHours();
  const greetingPrefix =
    localHour < 12
      ? t.assessment.dashboard.greetingMorning
      : localHour < 17
      ? t.assessment.dashboard.greetingAfternoon
      : t.assessment.dashboard.greetingEvening;

  const fullName = savedProfile?.owner.fullName.trim() || t.common.appName;
  const firstName = savedProfile?.owner.fullName.trim().split(/\s+/)[0] ?? '';

  const businessName = savedProfile?.business.businessName || t.common.appName;
  const primaryCat = savedProfile?.categories.primaryCategory
    ? t.businessCategory.items[savedProfile.categories.primaryCategory]
    : '';
  const city = savedProfile?.address.cityOrVillage ?? '';

  const hasUnsyncedData =
    documents.length > 0 && registration?.verificationStatus === 'NOT_PROVIDED';

  const actionCopy = t.assessment.dashboard.nextActions[nextAction.id];
  const isExamNext = nextAction.route.includes('(exam)');
  const topRecommendations = recommendations.slice(0, 3);
  const recTitlesMap = t.assessment.ui.recTitles as Record<string, string>;

  const regRoute = registration?.completedAt
    ? '/(registration)/registration-summary'
    : registration?.lastStep
    ? `/(registration)/${registration.lastStep}`
    : '/(registration)/registration-status';

  const quickActions = [
    {
      key: 'assessment',
      label: t.assessment.dashboard.tabs.assessment,
      sub: `${assessmentProgress.answeredCount}/${assessmentProgress.totalApplicable}`,
      icon: ClipboardCheck,
      onPress: () => router.push('/(main)/assessment'),
    },
    {
      key: 'documents',
      label: t.assessment.dashboard.tabs.documents,
      sub: `${documents.length}`,
      icon: FileBadge,
      onPress: () => router.push('/(main)/documents'),
    },
    {
      key: 'photos',
      label: t.assessment.dashboard.assessmentTab.photosCardTitle,
      sub: `${premisesProgress.capturedCount}/${premisesProgress.total}`,
      icon: Camera,
      onPress: () =>
        router.push({
          pathname: (premisesProgress.completed > 0
            ? '/(premises)/photo-checklist'
            : '/(premises)/premises-introduction') as never,
          params: { returnTo: 'home' },
        }),
    },
    {
      key: 'exam',
      label: t.examPrep.entry.title,
      sub: t.examPrep.entry.subtitle,
      icon: GraduationCap,
      onPress: () =>
        router.push({
          pathname: '/(exam)/overview',
          params: { returnTo: 'home' },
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
          {/* Personalized Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <AppText variant="caption" color={Colors.textSecondary} style={styles.greetingSub}>
                {greetingPrefix},
              </AppText>
              <AppText
                variant="title"
                color={BrandPalette.primaryText}
                numberOfLines={1}
                style={styles.greetingName}
              >
                {firstName || t.common.appName}
              </AppText>
            </View>
            <View style={styles.headerRight}>
              <LanguageSwitcher />
              <AccountAvatarButton
                name={fullName}
                accessibilityLabel={t.assessment.dashboard.tabs.profile}
                onPress={() => setAccountMenuOpen(true)}
              />
            </View>
          </View>

          {/* Compact Business Identity */}
          <View style={styles.identityStrip}>
            <DashboardBusinessIllustration size={52} />
            <View style={styles.identityTextCol}>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} numberOfLines={1}>
                {businessName}
              </AppText>
              <View style={styles.identityMetaRow}>
                {primaryCat ? (
                  <AppText variant="caption" color={BrandPalette.emerald} numberOfLines={1} style={styles.catLabel}>
                    {primaryCat}
                  </AppText>
                ) : null}
                {city ? (
                  <View style={styles.locRow}>
                    <MapPin size={12} color={Colors.textSecondary} strokeWidth={2.1} />
                    <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
                      {city}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* Primary White-Glass Hero */}
          <GlassPanel borderRadius={26} padding={20} shadowStrength="soft">
            <View style={styles.heroTopRow}>
              <View style={styles.heroTextCol}>
                <View style={styles.percentPill}>
                  <Sparkles size={12} color={BrandPalette.emerald} strokeWidth={2.3} />
                  <AppText variant="caption" color={BrandPalette.deepForest} style={styles.percentText}>
                    {formatMessage(t.assessment.dashboard.percentComplete, {
                      percent: dashboardProgress.overallPercent,
                    })}
                  </AppText>
                </View>
                <AppText variant="subtitle" color={BrandPalette.primaryText} style={styles.heroTitle}>
                  {t.assessment.dashboard.heroTitle}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary} style={styles.heroBody}>
                  {actionCopy.subtitle}
                </AppText>
              </View>
              {isExamNext ? (
                <ExamProgressIllustration size={72} />
              ) : (
                <AssessmentJourneyIllustration size={72} />
              )}
            </View>

            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressFill, progressFillStyle]} />
            </View>

            <View style={styles.heroCtaWrap}>
              <PremiumActionButton
                label={actionCopy.cta}
                onPress={() => router.push(nextAction.route as never)}
              />
            </View>
          </GlassPanel>

          {/* Quick Actions (up to 4) */}
          <View style={styles.quickGrid}>
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.quickCard,
                    useTwoByTwo ? styles.quickCardHalf : styles.quickCardQuarter,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.quickIconBox}>
                    <Icon size={20} color={BrandPalette.emerald} strokeWidth={2.1} />
                  </View>
                  <AppText
                    variant="bodyMedium"
                    color={BrandPalette.primaryText}
                    numberOfLines={1}
                    style={styles.quickLabel}
                  >
                    {item.label}
                  </AppText>
                  <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
                    {item.sub}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {/* Combined Food Knowledge & Trust Rating + Certificate Shortcut */}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/(assessment)/rating' as never,
                params: { returnTo: 'home' },
              })
            }
            style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}
          >
            <View style={styles.quickIconBox}>
              <Award size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
            </View>
            <View style={styles.flex1}>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                {t.foodTrustRating.title}
              </AppText>
              {latestRating ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <StarRatingRow
                    stars={
                      latestRating.eligibilityStatus === 'QUALIFIED' &&
                      !latestRating.isOfflineProvisional &&
                      !latestRating.isDemoFixture
                        ? latestRating.starRating
                        : computeIndicativeProgressStars(latestRating.overallScore)
                    }
                    size={22}
                    gap={3}
                    animate={false}
                    accessibilityLabel={formatMessage(t.foodTrustRating.starsA11y, {
                      stars:
                        latestRating.eligibilityStatus === 'QUALIFIED' &&
                        !latestRating.isOfflineProvisional &&
                        !latestRating.isDemoFixture
                          ? latestRating.starRating
                          : computeIndicativeProgressStars(latestRating.overallScore),
                    })}
                  />
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {latestRating.overallScore.toFixed(2)}/100
                  </AppText>
                </View>
              ) : (
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.foodTrustRating.statuses.INCOMPLETE}
                </AppText>
              )}
            </View>
            <AppText variant="caption" color={BrandPalette.emerald} style={styles.seeAllText}>
              {t.foodTrustRating.viewRatingCta}
            </AppText>
            <ChevronRight size={18} color={Colors.textSecondary} />
          </Pressable>

          {(latestRating?.certificateReady || __DEV__) ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(assessment)/certificate' as never,
                  params: {
                    returnTo: 'home',
                    demo: latestRating?.certificateReady ? '0' : '1',
                  },
                })
              }
              style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}
            >
              <View style={styles.quickIconBox}>
                <Award size={18} color="#BD9648" strokeWidth={2.1} />
              </View>
              <View style={styles.flex1}>
                <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                  {t.certificateScreen.title}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {latestRating?.certificateReady
                    ? t.certificateScreen.statuses.ISSUED
                    : t.certificateScreen.statuses.DEMO}
                </AppText>
              </View>
              <AppText variant="caption" color={BrandPalette.emerald} style={styles.seeAllText}>
                {t.certificateScreen.ctaViewCertificate}
              </AppText>
              <ChevronRight size={18} color={Colors.textSecondary} />
            </Pressable>
          ) : null}

          {/* Latest Examination Result (if available) */}
          {latestExamResult ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(exam)/results',
                  params: {
                    sessionId: latestExamResult.examSessionId,
                    returnTo: 'home',
                  },
                })
              }
              style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}
            >
              <View style={styles.quickIconBox}>
                <GraduationCap size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
              </View>
              <View style={styles.flex1}>
                <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                  {t.examPrep.entry.title}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {Math.round(latestExamResult.marksObtained)}/{Math.round(latestExamResult.maximumMarks)}
                  {latestExamResult.isPracticeOnly ? ` · ${t.examResults.practiceTag}` : ''}
                </AppText>
              </View>
              <AppText variant="caption" color={BrandPalette.emerald} style={styles.seeAllText}>
                {t.examResults.viewResultCta}
              </AppText>
              <ChevronRight size={18} color={Colors.textSecondary} />
            </Pressable>
          ) : null}

          {/* Pending Registration / Genuine Recommendations */}
          {!registration?.completedAt ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(regRoute as never)}
              style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}
            >
              <View style={styles.quickIconBox}>
                <FileBadge size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
              </View>
              <View style={styles.flex1}>
                <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                  {t.assessment.dashboard.documentsTab.manageRegistration}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.registration.statuses.NOT_PROVIDED}
                </AppText>
              </View>
              <ChevronRight size={18} color={Colors.textSecondary} />
            </Pressable>
          ) : null}

          {topRecommendations.length > 0 ? (
            <View style={styles.recSection}>
              <View style={styles.recHeader}>
                <AppText variant="label" color={BrandPalette.primaryText}>
                  {t.assessment.dashboard.assessmentTab.recommendationsCardTitle}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/(assessment)/recommendations')}
                >
                  <AppText variant="caption" color={BrandPalette.emerald} style={styles.seeAllText}>
                    {t.common.continue}
                  </AppText>
                </Pressable>
              </View>
              <GlassPanel borderRadius={22} padding={14} shadowStrength="soft">
                {topRecommendations.map((rec, idx) => (
                  <View
                    key={rec.id}
                    style={[styles.recRow, idx > 0 && styles.recDivider]}
                  >
                    <View style={styles.recDot} />
                    <AppText variant="caption" color={BrandPalette.primaryText} style={styles.flex1}>
                      {recTitlesMap[rec.id] ?? rec.questionId}
                    </AppText>
                  </View>
                ))}
              </GlassPanel>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <AccountMenuSheet
        visible={accountMenuOpen}
        onClose={() => setAccountMenuOpen(false)}
        fullName={fullName}
        businessName={businessName}
        hasUnsyncedData={hasUnsyncedData}
        labels={{
          viewProfile: t.assessment.dashboard.tabs.profile,
          editProfile: t.savedProfile.editSection,
          changeLanguage: t.languageScreen.title,
          logout: t.savedProfile.logoutDemo,
          unsyncedWarning: t.examPlayer.offlineBanner,
          close: t.common.cancel,
        }}
        onViewProfile={() => router.push('/(main)/profile')}
        onEditProfile={() => {
          startEditingSavedProfile('owner-profile');
          router.push('/(onboarding)/owner-profile');
        }}
        onChangeLanguage={() => setLangModalOpen(true)}
        onLogout={() => setLogoutDialogOpen(true)}
      />

      <LanguagePickerModal
        visible={langModalOpen}
        onClose={() => setLangModalOpen(false)}
      />

      <ConfirmationDialog
        visible={logoutDialogOpen}
        title={t.savedProfile.logoutDemo}
        message={
          hasUnsyncedData
            ? t.examPlayer.offlineBanner
            : t.savedProfile.deleteConfirmMessage
        }
        confirmLabel={t.savedProfile.logoutDemo}
        cancelLabel={t.common.cancel}
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={async () => {
          setLogoutDialogOpen(false);
          await logoutDemo();
          router.replace('/(auth)/login');
        }}
      />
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
    paddingTop: 12,
    paddingBottom: 112,
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flex: 1,
  },
  greetingSub: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  greetingName: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    lineHeight: 28,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  identityStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.06)',
  },
  identityTextCol: {
    flex: 1,
    gap: 3,
  },
  identityMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  catLabel: {
    fontFamily: FontFamily.semiBold,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTextCol: {
    flex: 1,
    gap: 6,
  },
  percentPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  percentText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
  heroTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    lineHeight: 24,
  },
  heroBody: {
    lineHeight: 19,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: Colors.white,
    overflow: 'hidden',
    marginTop: 14,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  heroCtaWrap: {
    marginTop: 16,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickCard: {
    borderRadius: 22,
    padding: 14,
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.07)',
    shadowColor: '#10271F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  quickCardHalf: {
    width: '48%',
    flexGrow: 1,
  },
  quickCardQuarter: {
    flex: 1,
  },
  quickIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
  },
  quickLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.07)',
  },
  recSection: {
    gap: 8,
  },
  recHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAllText: {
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
  flex1: {
    flex: 1,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.92,
  },
});

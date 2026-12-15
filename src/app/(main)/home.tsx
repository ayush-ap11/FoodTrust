import { router } from 'expo-router';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  ChevronRight,
  ClipboardCheck,
  FileBadge,
  Store,
} from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { AppText } from '@/components/ui/AppText';
import { Colors, DimensionsToken, Motion, Radii, Spacing } from '@/constants/tokens';
import { Art } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatMessage } from '@/i18n';

function getIstHour(): number {
  const istMs = Date.now() + 330 * 60 * 1000;
  return new Date(istMs).getUTCHours();
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function DashboardHomeScreen() {
  const {
    t,
    savedProfile,
    registration,
    premisesProgress,
    assessmentProgress,
    recommendations,
    dashboardProgress,
    nextAction,
  } = useFoodTrust();

  const reducedMotion = useReducedMotion();
  const barRatio = useSharedValue(dashboardProgress.overallPercent / 100);

  useEffect(() => {
    const target = dashboardProgress.overallPercent / 100;
    if (reducedMotion) {
      barRatio.value = target;
    } else {
      barRatio.value = withTiming(target, {
        duration: Motion.progress,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [barRatio, dashboardProgress.overallPercent, reducedMotion]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(barRatio.value * 100)}%`,
  }));

  const istHour = getIstHour();
  const greetingPrefix =
    istHour < 12
      ? t.assessment.dashboard.greetingMorning
      : istHour < 17
      ? t.assessment.dashboard.greetingAfternoon
      : t.assessment.dashboard.greetingEvening;

  const firstName = savedProfile?.owner.fullName.trim().split(/\s+/)[0] ?? '';
  const greetingText = firstName ? `${greetingPrefix}, ${firstName}` : greetingPrefix;
  const initials = getInitials(savedProfile?.owner.fullName ?? '');

  const businessName = savedProfile?.business.businessName || t.common.appName;
  const primaryCat = savedProfile?.categories.primaryCategory
    ? t.businessCategory.items[savedProfile.categories.primaryCategory]
    : '';
  const city = savedProfile?.address.cityOrVillage ?? '';
  const regStatusLabel = registration?.registrationType
    ? t.registration.statuses[registration.registrationType === 'NOT_REGISTERED' || registration.registrationType === 'UNKNOWN' ? 'NOT_PROVIDED' : registration.verificationStatus]
    : t.registration.statuses.NOT_PROVIDED;

  const actionCopy = t.assessment.dashboard.nextActions[nextAction.id];
  const topRecommendations = recommendations.slice(0, 3);
  const recTitlesMap = t.assessment.ui.recTitles as Record<string, string>;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerMax}>
          {/* Compact Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Art name="mark" w={30} />
              <AppText
                variant="subtitle"
                color={Colors.textPrimary}
                numberOfLines={1}
                style={styles.greetingText}
              >
                {greetingText}
              </AppText>
            </View>
            <View style={styles.headerRight}>
              <LanguageSwitcher />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.assessment.dashboard.tabs.profile}
                onPress={() => router.push('/(main)/profile')}
                style={styles.avatar}
              >
                <AppText variant="caption" color={Colors.white}>
                  {initials}
                </AppText>
              </Pressable>
            </View>
          </View>

          {/* Business Identity Strip (no sensitive phone/FSSAI/GPS) */}
          <View style={styles.identityStrip}>
            <AppText variant="title" color={Colors.textPrimary} numberOfLines={1}>
              {businessName}
            </AppText>
            <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
              {[primaryCat, city, regStatusLabel].filter(Boolean).join(' · ')}
            </AppText>
          </View>

          {/* Solid Emerald Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroTextCol}>
                <AppText variant="caption" color="#D6EFE6">
                  {t.assessment.dashboard.setupProgressLabel}
                </AppText>
                <AppText variant="headingMd" color={Colors.white}>
                  {formatMessage(t.assessment.dashboard.percentComplete, {
                    percent: dashboardProgress.overallPercent,
                  })}
                </AppText>
                <AppText variant="body" color="#E8F6F1">
                  {actionCopy.subtitle}
                </AppText>
              </View>
            </View>

            <View style={styles.heroTrack}>
              <Animated.View style={[styles.heroFill, progressFillStyle]} />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(nextAction.route as never)}
              style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]}
            >
              <AppText variant="button" color={Colors.emerald}>
                {actionCopy.cta}
              </AppText>
              <ArrowRight size={18} color={Colors.emerald} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Your Progress (4 clickable module rows) */}
          <View style={styles.section}>
            <AppText variant="label" color={Colors.textPrimary}>
              {t.assessment.dashboard.yourProgressTitle}
            </AppText>

            <View style={styles.groupCard}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(main)/profile')}
                style={styles.moduleRow}
              >
                <View style={styles.moduleIcon}>
                  <Store size={18} color={Colors.emerald} strokeWidth={2} />
                </View>
                <View style={styles.moduleText}>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {t.assessment.dashboard.modules.businessProfile}
                  </AppText>
                  <AppText variant="caption" color={Colors.emerald}>
                    {dashboardProgress.isProfileComplete
                      ? t.assessment.dashboard.moduleStatuses.completed
                      : t.assessment.dashboard.moduleStatuses.inProgress}
                  </AppText>
                </View>
                <ChevronRight size={18} color={Colors.textSecondary} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(main)/documents')}
                style={[styles.moduleRow, styles.rowBorder]}
              >
                <View style={styles.moduleIcon}>
                  <FileBadge size={18} color={Colors.emerald} strokeWidth={2} />
                </View>
                <View style={styles.moduleText}>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {t.assessment.dashboard.modules.registrationDocs}
                  </AppText>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {registration?.completedAt
                      ? t.registration.statuses[registration.verificationStatus]
                      : t.assessment.dashboard.moduleStatuses.notStarted}
                  </AppText>
                </View>
                <ChevronRight size={18} color={Colors.textSecondary} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push(
                    premisesProgress.completed > 0
                      ? '/(premises)/photo-checklist'
                      : '/(premises)/premises-introduction'
                  )
                }
                style={[styles.moduleRow, styles.rowBorder]}
              >
                <View style={styles.moduleIcon}>
                  <Camera size={18} color={Colors.emerald} strokeWidth={2} />
                </View>
                <View style={styles.moduleText}>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {t.assessment.dashboard.modules.premisesPhotos}
                  </AppText>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {formatMessage(t.assessment.dashboard.moduleStatuses.photosCount, {
                      captured: premisesProgress.capturedCount,
                      total: premisesProgress.total,
                    })}
                  </AppText>
                </View>
                <ChevronRight size={18} color={Colors.textSecondary} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(assessment)/questionnaire')}
                style={[styles.moduleRow, styles.rowBorder]}
              >
                <View style={styles.moduleIcon}>
                  <ClipboardCheck size={18} color={Colors.emerald} strokeWidth={2} />
                </View>
                <View style={styles.moduleText}>
                  <AppText variant="bodyMedium" color={Colors.textPrimary}>
                    {t.assessment.dashboard.modules.hygieneAssessment}
                  </AppText>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {formatMessage(t.assessment.dashboard.moduleStatuses.questionsCount, {
                      answered: assessmentProgress.answeredCount,
                      total: assessmentProgress.totalApplicable,
                    })}
                  </AppText>
                </View>
                <ChevronRight size={18} color={Colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* Needs Attention (up to 3 actionable items) */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="label" color={Colors.textPrimary}>
                {t.assessment.dashboard.needsAttentionTitle}
              </AppText>
              {recommendations.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/(assessment)/recommendations')}
                >
                  <AppText variant="caption" color={Colors.emerald}>
                    {t.assessment.dashboard.viewAll}
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            {topRecommendations.length > 0 ? (
              <View style={styles.groupCard}>
                {topRecommendations.map((rec, idx) => (
                  <Pressable
                    key={rec.id}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/(assessment)/questionnaire',
                        params: { questionId: rec.questionId },
                      })
                    }
                    style={[styles.moduleRow, idx > 0 && styles.rowBorder]}
                  >
                    <View style={styles.warnIcon}>
                      <AlertCircle size={17} color={Colors.warningText} strokeWidth={2} />
                    </View>
                    <AppText
                      variant="body"
                      color={Colors.textPrimary}
                      style={styles.flex1}
                      numberOfLines={2}
                    >
                      {recTitlesMap[rec.id] ?? rec.id}
                    </AppText>
                    <ChevronRight size={18} color={Colors.textSecondary} />
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={styles.subtleNotice}>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.assessment.dashboard.noUrgentIssues}
                </AppText>
              </View>
            )}
          </View>

          {/* Quick Actions */}
          <View style={styles.section}>
            <AppText variant="label" color={Colors.textPrimary}>
              {t.assessment.dashboard.quickActionsTitle}
            </AppText>
            <View style={styles.quickGrid}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(main)/profile')}
                style={styles.quickBtn}
              >
                <AppText variant="caption" color={Colors.textPrimary}>
                  {t.assessment.dashboard.quickActions.editBusiness}
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(main)/documents')}
                style={styles.quickBtn}
              >
                <AppText variant="caption" color={Colors.textPrimary}>
                  {t.assessment.dashboard.quickActions.manageDocs}
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(premises)/photo-review')}
                style={styles.quickBtn}
              >
                <AppText variant="caption" color={Colors.textPrimary}>
                  {t.assessment.dashboard.quickActions.viewPhotos}
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(assessment)/recommendations')}
                style={styles.quickBtn}
              >
                <AppText variant="caption" color={Colors.textPrimary}>
                  {t.assessment.dashboard.quickActions.reviewAssessment}
                </AppText>
              </Pressable>
            </View>
          </View>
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
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  flex1: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    minHeight: 48,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  greetingText: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityStrip: {
    gap: 2,
  },
  heroCard: {
    borderRadius: Radii.cardLg,
    backgroundColor: Colors.emerald,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  heroTextCol: {
    flex: 1,
    gap: 3,
  },
  heroTrack: {
    height: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  heroFill: {
    height: '100%',
    borderRadius: Radii.pill,
    backgroundColor: Colors.white,
  },
  heroBtn: {
    minHeight: 48,
    borderRadius: Radii.button,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pressed: {
    opacity: 0.9,
  },
  section: {
    gap: Spacing.xs + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    minHeight: 60,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  moduleIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.warningSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleText: {
    flex: 1,
    gap: 1,
  },
  subtleNotice: {
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.md,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  quickBtn: {
    width: '48.5%',
    minHeight: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: Spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

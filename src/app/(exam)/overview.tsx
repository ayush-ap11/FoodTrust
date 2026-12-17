import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';
import {
  CircleAlert,
  CircleCheck,
  Clock,
  FlaskConical,
  Info,
  ListChecks,
  RotateCcw,
  X,
} from 'lucide-react-native';
import React, { type ComponentRef, useCallback, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { ExamPrepProgress } from '@/components/exam/ExamPrepProgress';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { ExamOverviewIllustration } from '@/components/illustrations/exam/ExamOverviewIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AnimatedSegmentedControl } from '@/components/ui/AnimatedSegmentedControl';
import { AppText } from '@/components/ui/AppText';
import {
  DEFAULT_EXAM_CONFIGURATION,
  MAX_EXAM_ATTEMPTS_PER_USER,
} from '@/config/examConfig';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import {
  type OverviewNoticeKind,
  resolveOverviewNotice,
} from '@/features/exam/examReadiness';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import {
  checkExamEligibility,
  checkSupabaseConnectivity,
  getActiveSupabaseSessionUid,
  getCloudProfileIds,
} from '@/lib/supabase';
import { resetSyntheticDevIntegrityEvents } from '@/storage/ExamIntegrityEventStorage';
import { resetSyntheticDevExamDrafts } from '@/storage/ExamResponseStorage';
import {
  loadExamAttemptCount,
  resetSyntheticDevExamResults,
} from '@/storage/ExamResultStorage';
import type { ExamDevScenarioId, ExamEligibilityResult } from '@/types/exam';
import type { LanguageCode } from '@/types/profile';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export default function ExamOverviewScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'home');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const { width } = useWindowDimensions();
  const { t, language, setLanguage, savedProfile } = useFoodTrust();
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);

  const [langModalOpen, setLangModalOpen] = useState(false);
  const [devLauncherOpen, setDevLauncherOpen] = useState(false);
  const [devResetDone, setDevResetDone] = useState(false);
  const [checking, setChecking] = useState(false);
  const [attemptCount, setAttemptCount] = useState(0);
  const [eligibility, setEligibility] = useState<ExamEligibilityResult | null>(null);
  const [noticeKind, setNoticeKind] = useState<OverviewNoticeKind>('none');

  const isNarrow = width < 360;
  const hasBusiness = Boolean(savedProfile?.business?.businessName);

  const runEligibilityCheck = useCallback(async () => {
    setChecking(true);
    setNoticeKind('checking');
    try {
      const health = await checkSupabaseConnectivity();
      if (!health.ok) {
        const kind = resolveOverviewNotice({
          checking: false,
          hasBusiness: Boolean(savedProfile),
          isOffline: health.state === 'offline_or_unreachable',
          backendReachable: false,
          eligibility: null,
        });
        setEligibility(null);
        setNoticeKind(kind);
        return;
      }

      const uid = await getActiveSupabaseSessionUid();
      const cloudMap =
        uid && savedProfile?.id
          ? await getCloudProfileIds(uid, savedProfile.id)
          : null;
      const businessId = cloudMap?.cloudBusinessId ?? null;

      if (!businessId) {
        setEligibility(null);
        setNoticeKind(savedProfile ? 'backendUnavailable' : 'missingBusiness');
        return;
      }

      const res = await checkExamEligibility({
        businessId,
        language,
        devMode: true,
      });
      setEligibility(res);
      setNoticeKind(
        resolveOverviewNotice({
          checking: false,
          hasBusiness: true,
          isOffline: false,
          backendReachable: true,
          eligibility: res,
        })
      );
    } catch {
      setEligibility(null);
      setNoticeKind(savedProfile ? 'backendUnavailable' : 'missingBusiness');
    } finally {
      setChecking(false);
    }
  }, [language, savedProfile]);

  useFocusEffect(
    useCallback(() => {
      void loadExamAttemptCount(savedProfile?.id ?? 'local_owner').then((count) => {
        setAttemptCount(count);
      });
      void runEligibilityCheck();
    }, [runEligibilityCheck, savedProfile?.id])
  );

  const noticeTextMap: Record<Exclude<OverviewNoticeKind, 'none'>, string> = {
    checking: t.examPrep.overview.notices.checking,
    offline: t.examPrep.overview.notices.offline,
    missingBusiness: t.examPrep.overview.notices.missingBusiness,
    backendUnavailable: t.examPrep.overview.notices.backendUnavailable,
    pendingApproval: t.examPrep.overview.notices.pendingApproval,
    existingSession: t.examPrep.overview.notices.existingSession,
  };

  const executionMode = eligibility?.executionMode ?? 'DEVELOPMENT';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View ref={blurTargetRef} style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AuthTopBar
            onBack={() =>
              params.returnTo ? router.replace(returnRoute) : router.back()
            }
            backLabel={t.common.back}
            languageLabel={LANGUAGE_LABELS[language]}
            onPressLanguage={() => setLangModalOpen(true)}
            languageButtonLabel={t.examPrep.overview.languageChange}
            blurTarget={blurTargetRef}
          />

          <ExamPrepProgress
            step={1}
            total={4}
            labelTemplate={t.examPrep.progressLabel}
          />

          <AnimatedEntrance delay={40} style={styles.illustrationWrap}>
            <ExamOverviewIllustration
              width={isNarrow ? 190 : 220}
              height={isNarrow ? 138 : 160}
            />
          </AnimatedEntrance>

          <AnimatedEntrance delay={90} style={styles.headerBlock}>
            <View style={styles.modeBadge}>
              <Info size={13} color={BrandPalette.emerald} strokeWidth={2.2} />
              <AppText variant="caption" color={BrandPalette.emerald} style={styles.modeBadgeText}>
                {t.examPrep.overview.notices.practiceModeTag}
              </AppText>
            </View>
            <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
              {t.examPrep.overview.title}
            </AppText>
            <AppText variant="body" color={Colors.textSecondary} style={styles.subtitle}>
              {t.examPrep.overview.subtitle}
            </AppText>
          </AnimatedEntrance>

          {/* Compact 3-stat exam summary from DEFAULT_EXAM_CONFIGURATION */}
          <AnimatedEntrance delay={140}>
            <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
              <View style={[styles.statsRow, isNarrow && styles.statsCol]}>
                <View style={styles.statItem}>
                  <View style={styles.statIconBox}>
                    <ListChecks size={18} color={BrandPalette.emerald} strokeWidth={2.2} />
                  </View>
                  <AppText variant="caption" color={BrandPalette.primaryText} style={styles.statText}>
                    {formatMessage(t.examPrep.overview.stats.questions, {
                      count: DEFAULT_EXAM_CONFIGURATION.questionsPerExam,
                    })}
                  </AppText>
                </View>

                <View style={[styles.statDivider, isNarrow && styles.statDividerH]} />

                <View style={styles.statItem}>
                  <View style={styles.statIconBox}>
                    <Clock size={18} color={BrandPalette.emerald} strokeWidth={2.2} />
                  </View>
                  <AppText variant="caption" color={BrandPalette.primaryText} style={styles.statText}>
                    {formatMessage(t.examPrep.overview.stats.duration, {
                      minutes: DEFAULT_EXAM_CONFIGURATION.durationMinutes,
                    })}
                  </AppText>
                </View>

                <View style={[styles.statDivider, isNarrow && styles.statDividerH]} />

                <View style={styles.statItem}>
                  <View style={styles.statIconBox}>
                    <CircleCheck size={18} color={BrandPalette.emerald} strokeWidth={2.2} />
                  </View>
                  <AppText variant="caption" color={BrandPalette.primaryText} style={styles.statText}>
                    {DEFAULT_EXAM_CONFIGURATION.negativeMarkingEnabled
                      ? ''
                      : t.examPrep.overview.stats.noNegative}
                  </AppText>
                </View>
              </View>
            </GlassPanel>
          </AnimatedEntrance>

          {/* Exam Language Selector */}
          <AnimatedEntrance delay={180}>
            <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
              <AppText variant="label" color={BrandPalette.primaryText} style={styles.sectionLabel}>
                {t.examPrep.overview.languageTitle}
              </AppText>
              <AnimatedSegmentedControl<LanguageCode>
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'hi', label: 'हिन्दी' },
                  { value: 'mr', label: 'मराठी' },
                ]}
                value={language}
                onChange={(nextLang) => {
                  void setLanguage(nextLang);
                }}
              />
            </GlassPanel>
          </AnimatedEntrance>

          {/* Contextual eligibility/status notice */}
          {noticeKind !== 'none' ? (
            <View
              style={[
                styles.noticeBox,
                noticeKind === 'offline' || noticeKind === 'missingBusiness'
                  ? styles.noticeWarn
                  : styles.noticeNeutral,
              ]}
            >
              <CircleAlert
                size={16}
                color={
                  noticeKind === 'offline' || noticeKind === 'missingBusiness'
                    ? Colors.warningText
                    : Colors.textSecondary
                }
                strokeWidth={2}
              />
              <AppText
                variant="caption"
                color={
                  noticeKind === 'offline' || noticeKind === 'missingBusiness'
                    ? Colors.warningText
                    : Colors.textSecondary
                }
                style={styles.noticeText}
              >
                {noticeTextMap[noticeKind]}
              </AppText>
            </View>
          ) : null}

          {__DEV__ ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDevResetDone(false);
                setDevLauncherOpen(true);
              }}
              style={styles.devTriggerBtn}
            >
              <FlaskConical size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
              <AppText variant="caption" color={BrandPalette.emerald} style={styles.devTriggerText}>
                {t.examPlayer.devLauncher.openButton}
              </AppText>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={styles.bottomBar}>
          {attemptCount >= MAX_EXAM_ATTEMPTS_PER_USER ? (
            <AppText
              variant="caption"
              color={Colors.warningText}
              style={{ textAlign: 'center', marginBottom: 8 }}
            >
              {formatMessage(t.examResults.maxAttemptsReached, {
                max: MAX_EXAM_ATTEMPTS_PER_USER,
              })}
            </AppText>
          ) : null}
          <PremiumActionButton
            label={t.examPrep.overview.cta}
            loading={checking}
            disabled={attemptCount >= MAX_EXAM_ATTEMPTS_PER_USER}
            onPress={() =>
              router.push({
                pathname: '/(exam)/instructions',
                params: {
                  executionMode,
                  sessionId: eligibility?.activeSessionId ?? '',
                  hasBusiness: hasBusiness ? '1' : '0',
                },
              })
            }
          />
        </View>
      </View>

      <LanguagePickerModal
        visible={langModalOpen}
        onClose={() => setLangModalOpen(false)}
      />

      {__DEV__ ? (
        <Modal
          visible={devLauncherOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setDevLauncherOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setDevLauncherOpen(false)}
            />
            <View style={styles.devSheet}>
              <View style={styles.devHeader}>
                <AppText variant="label" color={BrandPalette.primaryText} style={styles.devTitle}>
                  {t.examPlayer.devLauncher.title}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDevLauncherOpen(false)}
                  style={styles.devCloseBtn}
                >
                  <X size={18} color={BrandPalette.primaryText} strokeWidth={2.2} />
                </Pressable>
              </View>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.examPlayer.devLauncher.subtitle}
              </AppText>

              {(
                [
                  'A_STANDARD_25',
                  'B_QUICK_5',
                  'C_EXPIRY_30S',
                  'D_RESUME',
                  'E_OFFLINE_RECOVERY',
                  'F_LONG_TEXT',
                  'G_PENDING_REVIEW',
                  'H_LAST_PENDING',
                  'I_QUESTION_TIMEOUT',
                  'J_MIXED_REVIEW',
                  'K_RAPID_INTERACTION',
                  'M_EXCELLENT_96',
                  'N_GOOD_80',
                  'O_QUALIFIED_60',
                  'P_NEEDS_IMPROVEMENT_40',
                  'Q_ALL_UNANSWERED_0',
                  'R_PERFECT_100',
                  'S_QUESTION_TIMEOUT_EVAL',
                  'T_EVALUATION_FAILURE',
                  'U_LIVE_PRACTICE_5',
                  'V_CAMERA_MONITORING',
                  'W_MICROPHONE_MONITORING',
                  'X_APP_SWITCH',
                  'Y_SCREENSHOT_PROTECTION',
                  'Z_MONITORING_RECOVERY',
                ] as ExamDevScenarioId[]
              ).map((scenarioId) => {
                const isDirectResultScenario =
                  scenarioId === 'M_EXCELLENT_96' ||
                  scenarioId === 'N_GOOD_80' ||
                  scenarioId === 'O_QUALIFIED_60' ||
                  scenarioId === 'P_NEEDS_IMPROVEMENT_40' ||
                  scenarioId === 'Q_ALL_UNANSWERED_0' ||
                  scenarioId === 'R_PERFECT_100' ||
                  scenarioId === 'S_QUESTION_TIMEOUT_EVAL' ||
                  scenarioId === 'T_EVALUATION_FAILURE';
                return (
                  <Pressable
                    key={scenarioId}
                    accessibilityRole="button"
                    onPress={() => {
                      setDevLauncherOpen(false);
                      if (isDirectResultScenario) {
                        router.push({
                          pathname: '/(exam)/submitted',
                          params: {
                            sessionId: `dev_preview_${scenarioId.toLowerCase()}`,
                            runnerMode: 'LOCAL_UI_PREVIEW',
                            scenarioId,
                            status: 'SUBMITTED',
                            isPracticeOnly: '1',
                            simulateEvalFailure:
                              scenarioId === 'T_EVALUATION_FAILURE' ? '1' : '0',
                          },
                        });
                      } else {
                        router.push({
                          pathname: '/(exam)/player',
                          params: {
                            runnerMode: 'LOCAL_UI_PREVIEW',
                            scenarioId,
                          },
                        });
                      }
                    }}
                    style={styles.devScenarioBtn}
                  >
                    <AppText variant="body" color={BrandPalette.primaryText} style={styles.devScenarioText}>
                      {t.examPlayer.devLauncher.scenarios[scenarioId]}
                    </AppText>
                  </Pressable>
                );
              })}

              <AppText variant="label" color={BrandPalette.primaryText} style={{ marginTop: 10 }}>
                {t.examMonitoring.fdSectionTitle}
              </AppText>

              {(
                [
                  'FD01_SINGLE_CANDIDATE',
                  'FD02_NO_FACE',
                  'FD03_MULTIPLE_FACES',
                  'FD04_FACE_POSITIONING',
                  'FD05_WHITE_BACKGROUND',
                  'FD06_COLOURED_BACKGROUND',
                  'FD07_POOR_LIGHTING',
                  'FD08_CAMERA_OBSTRUCTION',
                  'FD09_APP_BACKGROUND_RECOVERY',
                  'FD10_LONG_RUNNING_MONITORING',
                ] as ExamDevScenarioId[]
              ).map((scenarioId) => (
                <Pressable
                  key={scenarioId}
                  accessibilityRole="button"
                  onPress={() => {
                    setDevLauncherOpen(false);
                    router.push({
                      pathname: '/(exam)/player',
                      params: {
                        runnerMode: 'LOCAL_UI_PREVIEW',
                        scenarioId,
                      },
                    });
                  }}
                  style={styles.devScenarioBtn}
                >
                  <AppText variant="body" color={BrandPalette.primaryText} style={styles.devScenarioText}>
                    {t.examPlayer.devLauncher.scenarios[scenarioId]}
                  </AppText>
                </Pressable>
              ))}

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  void Promise.all([
                    resetSyntheticDevExamDrafts(),
                    resetSyntheticDevExamResults(),
                    resetSyntheticDevIntegrityEvents(savedProfile?.id ?? 'local_owner'),
                  ]).then(() => {
                    setDevResetDone(true);
                  });
                }}
                style={styles.devResetBtn}
              >
                <RotateCcw size={15} color={Colors.warningText} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.warningText} style={styles.devResetText}>
                  {devResetDone
                    ? t.examPlayer.devLauncher.resetDone
                    : t.examPlayer.devLauncher.resetButton}
                </AppText>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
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
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 16,
  },
  illustrationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  headerBlock: {
    gap: 6,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 135, 95, 0.09)',
    marginBottom: 2,
  },
  modeBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
  title: {
    fontSize: 25,
    lineHeight: 32,
  },
  subtitle: {
    lineHeight: 21,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statsCol: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 10,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(0, 135, 95, 0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    flexShrink: 1,
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(20, 35, 30, 0.08)',
  },
  statDividerH: {
    width: '100%',
    height: 1,
  },
  sectionLabel: {
    marginBottom: 10,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  noticeWarn: {
    backgroundColor: Colors.warningSurface,
  },
  noticeNeutral: {
    backgroundColor: 'rgba(20, 35, 30, 0.04)',
  },
  noticeText: {
    flex: 1,
    lineHeight: 18,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
  devTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.25)',
    backgroundColor: 'rgba(0, 135, 95, 0.05)',
  },
  devTriggerText: {
    fontFamily: FontFamily.semiBold,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(8, 28, 24, 0.45)',
  },
  devSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 10,
  },
  devHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  devTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15.5,
  },
  devCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  devScenarioBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.10)',
    backgroundColor: '#F8FAFC',
  },
  devScenarioText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  devResetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
    marginTop: 4,
  },
  devResetText: {
    fontFamily: FontFamily.semiBold,
  },
});

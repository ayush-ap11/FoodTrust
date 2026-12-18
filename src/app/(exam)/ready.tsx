import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Clock, Info } from 'lucide-react-native';
import React, { type ComponentRef, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { ExamMonitoringConsent } from '@/components/exam/ExamMonitoringConsent';
import { ExamPrepProgress } from '@/components/exam/ExamPrepProgress';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { ExamReadyIllustration } from '@/components/illustrations/exam/ExamReadyIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { DEFAULT_EXAM_CONFIGURATION } from '@/config/examConfig';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import { canStartExamFromReady } from '@/features/exam/examReadiness';
import { PROTOTYPE_CONFIG } from '@/config/prototypeConfig';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import {
  getActiveSupabaseSessionUid,
  getCloudProfileIds,
  prepareExamSession,
  startExamSession,
} from '@/lib/supabase';
import type { ExamExecutionMode } from '@/types/exam';
import type { LanguageCode } from '@/types/profile';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export default function ExamReadyScreen() {
  const params = useLocalSearchParams<{
    executionMode?: string;
    sessionId?: string;
    deviceReady?: string;
  }>();
  const executionMode: ExamExecutionMode =
    params.executionMode === 'PRODUCTION' ? 'PRODUCTION' : 'DEVELOPMENT';
  const deviceReady = params.deviceReady === '1';

  const { t, language, savedProfile } = useFoodTrust();
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);

  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [monitoringConsentAccepted, setMonitoringConsentAccepted] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const startLockRef = useRef(false);

  const canStart =
    monitoringConsentAccepted &&
    canStartExamFromReady({
      declarationAccepted,
      deviceReady,
    });

  const handleStartExam = async () => {
    if (!canStart || startLockRef.current) return;
    startLockRef.current = true;
    setStarting(true);

    try {
      // Production exams remain disabled until B10.5 + B11 + approved bank are complete
      if (executionMode === 'PRODUCTION') {
        return;
      }

      if (params.sessionId) {
        const started = await startExamSession({
          sessionId: params.sessionId,
          language,
        });
        router.replace({
          pathname: '/(exam)/player',
          params: {
            sessionId: started.session.id,
            runnerMode: 'SUPABASE_DEV_PRACTICE',
            monitoringConsent: monitoringConsentAccepted ? '1' : '0',
          },
        });
        return;
      }

      const uid = await getActiveSupabaseSessionUid();
      const cloudMap =
        uid && savedProfile?.id
          ? await getCloudProfileIds(uid, savedProfile.id)
          : null;

      if (cloudMap?.cloudBusinessId) {
        try {
          const prepped = await prepareExamSession({
            businessId: cloudMap.cloudBusinessId,
            language,
            devMode: true,
          });
          const started = await startExamSession({
            sessionId: prepped.session.id,
            language,
          });
          router.replace({
            pathname: '/(exam)/player',
            params: {
              sessionId: started.session.id,
              runnerMode: 'SUPABASE_DEV_PRACTICE',
              monitoringConsent: monitoringConsentAccepted ? '1' : '0',
            },
          });
          return;
        } catch {
          // Fall through to __DEV__ local UI preview if backend is not yet deployed
        }
      }

      if (PROTOTYPE_CONFIG.prototypeMode || __DEV__) {
        router.replace({
          pathname: '/(exam)/player',
          params: {
            runnerMode: 'LOCAL_UI_PREVIEW',
            scenarioId: 'A_STANDARD_25',
            monitoringConsent: monitoringConsentAccepted ? '1' : '0',
            fresh: '1',
          },
        });
      }
    } finally {
      startLockRef.current = false;
      setStarting(false);
    }
  };

  const summaryRows = [
    {
      label: t.examPrep.ready.summaryLabels.candidate,
      value: savedProfile?.owner?.fullName || '—',
    },
    {
      label: t.examPrep.ready.summaryLabels.business,
      value: savedProfile?.business?.businessName || '—',
    },
    {
      label: t.examPrep.ready.summaryLabels.language,
      value: LANGUAGE_LABELS[language],
    },
    {
      label: t.examPrep.ready.summaryLabels.questions,
      value: formatMessage(t.examPrep.overview.stats.questions, {
        count: DEFAULT_EXAM_CONFIGURATION.questionsPerExam,
      }),
    },
    {
      label: t.examPrep.ready.summaryLabels.duration,
      value: formatMessage(t.examPrep.overview.stats.duration, {
        minutes: DEFAULT_EXAM_CONFIGURATION.durationMinutes,
      }),
    },
  ];

  const handleToggleDeclaration = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setDeclarationAccepted((prev) => !prev);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View ref={blurTargetRef} style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AuthTopBar
            onBack={() => router.back()}
            backLabel={t.common.back}
            languageLabel={LANGUAGE_LABELS[language]}
            onPressLanguage={() => setLangModalOpen(true)}
            languageButtonLabel={t.examPrep.overview.languageChange}
            blurTarget={blurTargetRef}
          />

          <ExamPrepProgress
            step={4}
            total={4}
            labelTemplate={t.examPrep.progressLabel}
          />

          <AnimatedEntrance delay={40} style={styles.illustrationWrap}>
            <ExamReadyIllustration />
          </AnimatedEntrance>

          <AnimatedEntrance delay={80} style={styles.headerBlock}>
            <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
              {deviceReady
                ? t.examPrep.ready.title
                : t.examPrep.ready.titleIncomplete}
            </AppText>
            <AppText variant="body" color={Colors.textSecondary}>
              {t.examPrep.ready.subtitle}
            </AppText>
          </AnimatedEntrance>

          {/* Compact Candidate & Exam Summary */}
          <GlassPanel borderRadius={22} padding={16} shadowStrength="soft">
            {summaryRows.map((row, idx) => (
              <View
                key={row.label}
                style={[styles.summaryRow, idx > 0 && styles.rowDivider]}
              >
                <AppText variant="caption" color={Colors.textSecondary}>
                  {row.label}
                </AppText>
                <AppText
                  variant="bodyMedium"
                  color={BrandPalette.primaryText}
                  style={styles.summaryValue}
                >
                  {row.value}
                </AppText>
              </View>
            ))}
          </GlassPanel>

          {/* Practice mode notice */}
          {executionMode === 'DEVELOPMENT' ? (
            <View style={styles.practiceBanner}>
              <Info size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
              <View style={styles.flex1}>
                <AppText variant="label" color={BrandPalette.emerald}>
                  {t.examPrep.ready.practiceTitle}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.examPrep.ready.practiceBody}
                </AppText>
              </View>
            </View>
          ) : null}

          {/* Explicit informed monitoring consent (B11.1 — never preselected) */}
          <ExamMonitoringConsent
            title={t.examMonitoring.consentTitle}
            items={t.examMonitoring.consentItems}
            checkboxLabel={t.examMonitoring.consentCheckbox}
            accepted={monitoringConsentAccepted}
            onToggleAccepted={() => {
              if (Platform.OS !== 'web') {
                Haptics.selectionAsync().catch(() => {});
              }
              setMonitoringConsentAccepted((prev) => !prev);
            }}
          />

          {/* Timer notice & Final Declaration */}
          <View style={styles.timerRow}>
            <Clock size={15} color={Colors.textSecondary} strokeWidth={2} />
            <AppText variant="caption" color={Colors.textSecondary} style={styles.flex1}>
              {t.examPrep.ready.timerNotice}
            </AppText>
          </View>

          <GlassPanel borderRadius={20} padding={14} shadowStrength="soft">
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: declarationAccepted }}
              onPress={handleToggleDeclaration}
              style={styles.declarationRow}
            >
              <View
                style={[
                  styles.checkbox,
                  declarationAccepted && styles.checkboxChecked,
                ]}
              >
                {declarationAccepted ? (
                  <Check size={14} color={Colors.white} strokeWidth={3} />
                ) : null}
              </View>
              <AppText variant="body" color={BrandPalette.primaryText} style={styles.declarationText}>
                {t.examPrep.ready.declaration}
              </AppText>
            </Pressable>
          </GlassPanel>
        </ScrollView>

        <View style={styles.bottomBar}>
          <PremiumActionButton
            label={
              executionMode === 'DEVELOPMENT'
                ? t.examPrep.ready.ctaPractice
                : t.examPrep.ready.ctaReal
            }
            loading={starting}
            disabled={!canStart || executionMode === 'PRODUCTION'}
            onPress={handleStartExam}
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
  illustrationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    fontSize: 24,
    lineHeight: 31,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.07)',
  },
  summaryValue: {
    fontFamily: FontFamily.semiBold,
    textAlign: 'right',
    flexShrink: 1,
  },
  practiceBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 135, 95, 0.07)',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  flex1: {
    flex: 1,
  },
  declarationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(20, 35, 30, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  checkboxChecked: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  declarationText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
});

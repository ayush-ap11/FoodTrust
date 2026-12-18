import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Printer,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { CertificatePreviewCard } from '@/components/certificate/CertificatePreviewCard';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { TrustRatingIllustration } from '@/components/illustrations/TrustRatingIllustration';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import { downloadCertificatePdf } from '@/features/certificate/certificateFileService';
import { formatIstDate } from '@/features/certificate/certificateMapper';
import { printCertificatePdf } from '@/features/certificate/certificatePrintService';
import {
  buildDemoCertificateFixture,
  type CertificateDemoPresetId,
} from '@/features/certificate/certificateRepository';
import {
  ensureCertificatePdfReady,
  resolveOrIssueCertificate,
} from '@/features/certificate/certificateService';
import { shareCertificatePdf } from '@/features/certificate/certificateShareService';
import type { CertificateSnapshot } from '@/features/certificate/certificateTypes';
import { computeIndicativeProgressStars } from '@/features/rating/ratingEngine';
import { getOrComputeLatestRating } from '@/features/rating/ratingService';
import type { FoodTrustRatingSnapshot } from '@/features/rating/ratingTypes';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { getActiveSupabaseSessionUid, getCloudProfileIds } from '@/lib/supabase';
import {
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

const DEMO_PRESETS: { id: CertificateDemoPresetId; label: string }[] = [
  { id: 'STAR_5', label: '5★' },
  { id: 'STAR_4', label: '4★' },
  { id: 'STAR_3', label: '3★' },
  { id: 'STAR_2', label: '2★' },
  { id: 'STAR_1', label: '1★' },
  { id: 'EXPIRED', label: 'Expired' },
  { id: 'REVOKED', label: 'Revoked' },
];

export default function CertificateScreen() {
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

  const [screenState, setScreenState] = useState<
    | 'IDLE'
    | 'LOADING_DATA'
    | 'PREVIEW_READY'
    | 'GENERATING_PDF'
    | 'PDF_READY'
    | 'ERROR'
    | 'NO_COMPLETED_EXAM'
  >('LOADING_DATA');
  const [certificate, setCertificate] = useState<CertificateSnapshot | null>(null);
  const [ratingSnapshot, setRatingSnapshot] = useState<FoodTrustRatingSnapshot | null>(null);
  const [examMarksLabel, setExamMarksLabel] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [demoOverride, setDemoOverride] = useState(params.demo === '1');
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const [playReveal, setPlayReveal] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'download' | 'share' | 'print' | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const actionLockRef = useRef(false);
  const revealedOnceRef = useRef(false);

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

  const loadCertificate = useCallback(async () => {
    const withTimeout = <T,>(promise: Promise<T>, ms = 8000): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('certificate_timeout')), ms);
        promise.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          }
        );
      });

    try {
      const ownerKey = savedProfile?.id ?? 'local_owner';
      const businessId = savedProfile?.business?.businessName
        ? `biz_${ownerKey}`
        : 'local_business';

      const [realExam, devExam] = await Promise.all([
        loadLatestRealExamResult(ownerKey),
        loadLatestDevExamResult(ownerKey),
      ]);
      const examResult = realExam ?? devExam;
      if (isMountedRef.current && examResult) {
        setExamMarksLabel(`${examResult.marksObtained} / ${examResult.maximumMarks}`);
      }

      const uid = await withTimeout(getActiveSupabaseSessionUid(), 4000).catch(() => null);
      const cloudMap =
        uid && savedProfile?.id
          ? await withTimeout(getCloudProfileIds(uid, savedProfile.id), 4000).catch(() => null)
          : null;

      const rating = await withTimeout(
        getOrComputeLatestRating({
          ownerId: ownerKey,
          businessId,
          cloudBusinessId: cloudMap?.cloudBusinessId ?? null,
          cloudAssessmentId: premisesAssessment?.assessmentId ?? null,
          assessmentId:
            assessmentSession?.assessmentId ?? premisesAssessment?.assessmentId ?? null,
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
          isDemoFixture: Boolean(demoOverride || examResult?.isPracticeOnly),
        }),
        8000
      );
      if (isMountedRef.current) {
        setRatingSnapshot(rating);
      }

      const hasCompletedExam = Boolean(
        examResult && examResult.evaluationStatus === 'EVALUATED'
      );

      if (!hasCompletedExam && !demoOverride) {
        if (isMountedRef.current) {
          setCertificate(null);
          setScreenState('NO_COMPLETED_EXAM');
        }
        return;
      }

      // Build/resolve personalised local certificate immediately for any completed exam
      const outcome = await withTimeout(
        resolveOrIssueCertificate({
          rating,
          profile: savedProfile,
          registration,
          cloudBusinessId: cloudMap?.cloudBusinessId ?? null,
          language,
          allowDemoMode: Boolean(hasCompletedExam || demoOverride),
        }),
        8000
      );

      const resolvedCert: CertificateSnapshot | null = outcome.certificate
        ? {
            ...outcome.certificate,
            ownerNameSnapshot:
              savedProfile?.owner?.fullName?.trim() || outcome.certificate.ownerNameSnapshot,
            businessNameSnapshot:
              savedProfile?.business?.businessName?.trim() ||
              outcome.certificate.businessNameSnapshot,
            locationSnapshot:
              [
                savedProfile?.address?.cityOrVillage?.trim(),
                savedProfile?.address?.stateOrUt?.trim(),
              ]
                .filter(Boolean)
                .join(', ') || outcome.certificate.locationSnapshot,
            overallScore: rating.overallScore,
            starRating:
              rating.eligibilityStatus === 'QUALIFIED' &&
              !rating.isOfflineProvisional &&
              !rating.isDemoFixture
                ? rating.starRating
                : computeIndicativeProgressStars(rating.overallScore),
          }
        : null;

      if (!isMountedRef.current) return;
      setCertificate(resolvedCert);
      setScreenState(resolvedCert ? 'PREVIEW_READY' : 'NO_COMPLETED_EXAM');
      if (resolvedCert && outcome.isNewlyIssued && !revealedOnceRef.current) {
        revealedOnceRef.current = true;
        setPlayReveal(true);
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    } catch (err) {
      if (isMountedRef.current) {
        setLoadError(err instanceof Error ? err.message : 'certificate_load_failed');
        setScreenState('ERROR');
      }
    }
  }, [
    applicableQuestions,
    assessmentSession,
    documents,
    language,
    demoOverride,
    premisesAssessment,
    premisesPhotos,
    premisesRequirements,
    registration,
    savedProfile,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCertificate();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCertificate]);

  const handleAction = async (kind: 'download' | 'share' | 'print') => {
    if (!certificate || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyAction(kind);
    setFeedbackMsg(null);

    try {
      setScreenState('GENERATING_PDF');
      const prepared = await ensureCertificatePdfReady(certificate);
      setCertificate(prepared.certificate);
      if (!prepared.pdfUri) {
        setScreenState('PREVIEW_READY');
        setFeedbackMsg(t.certificateScreen.feedback.pdfFailed);
        return;
      }
      setScreenState('PDF_READY');

      if (kind === 'download') {
        const res = await downloadCertificatePdf({
          localPdfUri: prepared.pdfUri,
          certificateNumber: prepared.certificate.certificateNumber,
        });
        if (res.status === 'saved') {
          setFeedbackMsg(t.certificateScreen.feedback.downloadSuccess);
        } else if (res.status === 'cancelled') {
          setFeedbackMsg(t.certificateScreen.feedback.downloadCancelled);
        } else {
          setFeedbackMsg(t.certificateScreen.feedback.downloadFailed);
        }
      } else if (kind === 'share') {
        const res = await shareCertificatePdf({
          localPdfUri: prepared.pdfUri,
          certificateNumber: prepared.certificate.certificateNumber,
          dialogTitle: t.certificateScreen.title,
        });
        if (res.status === 'unavailable') {
          setFeedbackMsg(t.certificateScreen.feedback.shareUnavailable);
        } else if (res.status === 'failed') {
          setFeedbackMsg(t.certificateScreen.feedback.pdfFailed);
        }
      } else {
        const res = await printCertificatePdf({ localPdfUri: prepared.pdfUri });
        if (res.status === 'failed') {
          setFeedbackMsg(t.certificateScreen.feedback.printUnavailable);
        }
      }
    } finally {
      actionLockRef.current = false;
      setBusyAction(null);
    }
  };

  if (screenState === 'LOADING_DATA' || screenState === 'IDLE') {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={BrandPalette.emerald} />
      </SafeAreaView>
    );
  }

  if (screenState === 'ERROR' || !certificate) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View ref={blurTargetRef} style={styles.root}>
          <View style={styles.topPad}>
            <AuthTopBar
              onBack={handleBack}
              backLabel={t.common.back}
              languageLabel={LANGUAGE_LABELS[language]}
              onPressLanguage={() => setLangModalOpen(true)}
              languageButtonLabel={t.examPrep.overview.languageChange}
              blurTarget={blurTargetRef}
            />
          </View>
          <ScrollView contentContainerStyle={styles.emptyScrollContent} showsVerticalScrollIndicator={false}>
            <TrustRatingIllustration status="INCOMPLETE" />
            <AppText variant="title" color={BrandPalette.primaryText} style={styles.centerText}>
              {t.certificateScreen.notReadyTitle}
            </AppText>
            <AppText variant="body" color={Colors.textSecondary} style={styles.centerText}>
              {t.certificateScreen.notReadyBody}
            </AppText>

            {ratingSnapshot ? (
              <GlassPanel borderRadius={20} padding={16} shadowStrength="soft" style={styles.statusCard}>
                <View style={styles.reqRow}>
                  <View style={[styles.reqDot, ratingSnapshot.hygieneScore > 0 ? styles.reqDone : styles.reqPending]} />
                  <AppText variant="caption" color={BrandPalette.primaryText} style={styles.flex1}>
                    {t.foodTrustRating.breakdown.hygiene} —{' '}
                    {ratingSnapshot.missingRequirements.includes('hygiene_questionnaire_incomplete')
                      ? t.foodTrustRating.statuses.INCOMPLETE
                      : t.foodTrustRating.statuses.QUALIFIED}
                  </AppText>
                </View>
                <View style={styles.reqRow}>
                  <View
                    style={[
                      styles.reqDot,
                      !ratingSnapshot.missingRequirements.includes('premises_evidence_incomplete')
                        ? styles.reqDone
                        : styles.reqPending,
                    ]}
                  />
                  <AppText variant="caption" color={BrandPalette.primaryText} style={styles.flex1}>
                    {t.foodTrustRating.breakdown.premises} —{' '}
                    {ratingSnapshot.missingRequirements.includes('premises_evidence_incomplete')
                      ? t.foodTrustRating.statuses.INCOMPLETE
                      : t.foodTrustRating.statuses.QUALIFIED}
                  </AppText>
                </View>
                <View style={styles.reqRow}>
                  <View
                    style={[
                      styles.reqDot,
                      ratingSnapshot.examinationScore >= 30 &&
                      !ratingSnapshot.missingRequirements.includes('qualifying_examination_required') &&
                      !ratingSnapshot.missingRequirements.includes('examination_required')
                        ? styles.reqDone
                        : styles.reqPending,
                    ]}
                  />
                  <AppText variant="caption" color={BrandPalette.primaryText} style={styles.flex1}>
                    {t.foodTrustRating.breakdown.examination} —{' '}
                    {ratingSnapshot.missingRequirements.includes('qualifying_examination_required') ||
                    ratingSnapshot.missingRequirements.includes('examination_required')
                      ? t.foodTrustRating.missingRequirementLabels.qualifying_examination_required
                      : examMarksLabel ?? `${ratingSnapshot.examinationScore.toFixed(2)} / 50`}
                  </AppText>
                </View>
              </GlassPanel>
            ) : null}

            <View style={styles.emptyBtnWrap}>
              <PremiumActionButton
                label={
                  ratingSnapshot?.missingRequirements.includes('premises_evidence_incomplete')
                    ? t.foodTrustRating.actions.completeEvidence
                    : ratingSnapshot?.missingRequirements.includes('hygiene_questionnaire_incomplete')
                    ? t.foodTrustRating.actions.completeHygiene
                    : t.foodTrustRating.actions.takeOrRetakeExam
                }
                onPress={() => {
                  if (ratingSnapshot?.missingRequirements.includes('premises_evidence_incomplete')) {
                    router.push('/(premises)/photo-checklist');
                  } else if (
                    ratingSnapshot?.missingRequirements.includes('hygiene_questionnaire_incomplete')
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
              {loadError ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void loadCertificate()}
                  style={styles.sampleBtn}
                >
                  <AppText variant="button" color={BrandPalette.emerald}>
                    {t.foodTrustRating.recalculateAction}
                  </AppText>
                </Pressable>
              ) : null}
              {__DEV__ ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setDemoOverride(true);
                  }}
                  style={styles.sampleBtn}
                >
                  <AppText variant="button" color={BrandPalette.emerald}>
                    {t.certificateScreen.ctaViewCertificate}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </View>
        <LanguagePickerModal visible={langModalOpen} onClose={() => setLangModalOpen(false)} />
      </SafeAreaView>
    );
  }

  const isRevokedOrExpired =
    certificate.status === 'REVOKED' || certificate.status === 'EXPIRED';
  const statusLabel = t.certificateScreen.statuses[certificate.status];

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

            <View style={styles.headerRow}>
              <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
                {t.certificateScreen.title}
              </AppText>
              <View
                style={[
                  styles.statusPill,
                  certificate.status === 'ISSUED'
                    ? styles.pillIssued
                    : isRevokedOrExpired
                    ? styles.pillWarn
                    : styles.pillDemo,
                ]}
              >
                <AppText variant="caption" color={BrandPalette.primaryText} style={styles.pillText}>
                  {statusLabel}
                </AppText>
              </View>
            </View>

            {playReveal ? (
              <View style={styles.congratsBox}>
                <AppText variant="caption" color={BrandPalette.emerald} style={styles.congratsText}>
                  {t.certificateScreen.congratsBanner}
                </AppText>
              </View>
            ) : null}

            {certificate.isDemo && t.certificateScreen.demoBanner ? (
              <View style={styles.demoBox}>
                <ShieldAlert size={15} color={Colors.warningText} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.warningText} style={styles.flex1}>
                  {t.certificateScreen.demoBanner}
                </AppText>
              </View>
            ) : null}

            {/* Interactive Landscape Certificate Preview */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.certificateScreen.tapToZoom}
              onPress={() => setZoomOpen(true)}
            >
              <CertificatePreviewCard
                certificate={certificate}
                playRevealAnimation={playReveal}
              />
              <View style={styles.zoomHint}>
                <Maximize2 size={13} color={Colors.textSecondary} />
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.certificateScreen.tapToZoom}
                </AppText>
              </View>
            </Pressable>

            {/* Business Name + Issue & Expiry summary */}
            <GlassPanel borderRadius={20} padding={16} shadowStrength="soft">
              <AppText variant="subtitle" color={BrandPalette.primaryText} style={styles.bizTitle}>
                {certificate.businessNameSnapshot}
              </AppText>
              <View style={styles.datesRow}>
                <View style={styles.flex1}>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {t.certificateScreen.issuedDate}
                  </AppText>
                  <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                    {formatIstDate(certificate.issuedAt, language)}
                  </AppText>
                </View>
                <View style={styles.flex1}>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {t.certificateScreen.validUntil}
                  </AppText>
                  <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                    {formatIstDate(certificate.expiresAt, language)}
                  </AppText>
                </View>
              </View>
            </GlassPanel>

            {feedbackMsg ? (
              <View style={styles.feedbackBox}>
                <AppText variant="caption" color={BrandPalette.primaryText}>
                  {feedbackMsg}
                </AppText>
              </View>
            ) : null}

            {/* Primary Download + Secondary Share & Print */}
            <PremiumActionButton
              label={
                busyAction === 'download'
                  ? t.certificateScreen.downloading
                  : t.certificateScreen.downloadPdf
              }
              loading={busyAction === 'download'}
              disabled={busyAction !== null || isRevokedOrExpired}
              onPress={() => void handleAction('download')}
            />

            <View style={styles.secondaryRow}>
              <Pressable
                accessibilityRole="button"
                disabled={busyAction !== null || isRevokedOrExpired}
                onPress={() => void handleAction('share')}
                style={[
                  styles.secondaryBtn,
                  (busyAction !== null || isRevokedOrExpired) && styles.btnDisabled,
                ]}
              >
                <Share2 size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
                <AppText variant="label" color={BrandPalette.emerald}>
                  {t.certificateScreen.share}
                </AppText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={busyAction !== null || isRevokedOrExpired}
                onPress={() => void handleAction('print')}
                style={[
                  styles.secondaryBtn,
                  (busyAction !== null || isRevokedOrExpired) && styles.btnDisabled,
                ]}
              >
                <Printer size={16} color={BrandPalette.emerald} strokeWidth={2.2} />
                <AppText variant="label" color={BrandPalette.emerald}>
                  {t.certificateScreen.print}
                </AppText>
              </Pressable>
            </View>

            {/* Expandable Certificate Details */}
            <GlassPanel borderRadius={20} padding={16} shadowStrength="soft">
              <Pressable
                accessibilityRole="button"
                onPress={() => setDetailsOpen((p) => !p)}
                style={styles.collapseHeader}
              >
                <AppText variant="label" color={BrandPalette.primaryText}>
                  {t.certificateScreen.detailsTitle}
                </AppText>
                {detailsOpen ? (
                  <ChevronUp size={18} color={Colors.textSecondary} />
                ) : (
                  <ChevronDown size={18} color={Colors.textSecondary} />
                )}
              </Pressable>

              {detailsOpen ? (
                <View style={styles.detailsList}>
                  <View style={styles.detailRow}>
                    <AppText variant="caption" color={Colors.textSecondary}>
                      {t.certificateScreen.certificateId}
                    </AppText>
                    <AppText variant="caption" color={BrandPalette.primaryText}>
                      {certificate.certificateNumber}
                    </AppText>
                  </View>
                  <View style={styles.detailRow}>
                    <AppText variant="caption" color={Colors.textSecondary}>
                      {t.certificateScreen.ratingVersion}
                    </AppText>
                    <AppText variant="caption" color={BrandPalette.primaryText}>
                      {certificate.ratingVersion}
                    </AppText>
                  </View>
                  <View style={styles.detailRow}>
                    <AppText variant="caption" color={Colors.textSecondary}>
                      {t.certificateScreen.signatureStatus}
                    </AppText>
                    <AppText variant="caption" color={BrandPalette.primaryText} style={styles.detailRight}>
                      {t.certificateScreen.signatureLabels[certificate.signatureStatus]}
                    </AppText>
                  </View>
                  {certificate.pdfSha256 ? (
                    <View style={styles.detailRow}>
                      <AppText variant="caption" color={Colors.textSecondary}>
                        {t.certificateScreen.pdfDigest}
                      </AppText>
                      <AppText variant="caption" color={BrandPalette.primaryText}>
                        {certificate.pdfSha256.slice(0, 16)}…
                      </AppText>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </GlassPanel>

            {/* DEV-only Demonstration Fixtures */}
            {__DEV__ ? (
              <GlassPanel borderRadius={18} padding={14} shadowStrength="soft">
                <AppText variant="caption" color={Colors.textSecondary} style={{ marginBottom: 8 }}>
                  DEV Certificate Samples (isolated from real records)
                </AppText>
                <View style={styles.devChips}>
                  {DEMO_PRESETS.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        setFeedbackMsg(null);
                        setCertificate(
                          buildDemoCertificateFixture({
                            presetId: p.id,
                            ownerId: savedProfile?.id ?? 'local_owner',
                            businessId: 'demo_biz',
                            businessName: savedProfile?.business?.businessName,
                            ownerName: savedProfile?.owner?.fullName,
                            language,
                          })
                        );
                      }}
                      style={styles.devChip}
                    >
                      <AppText variant="caption" color={BrandPalette.emerald}>
                        {p.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </GlassPanel>
            ) : null}
          </View>
        </ScrollView>
      </View>

      {/* Full-screen Zoom & Pan Preview Modal */}
      <Modal
        visible={zoomOpen}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setZoomOpen(false)}
      >
        <SafeAreaView style={styles.zoomModalSafe}>
          <View style={styles.zoomTopBar}>
            <AppText variant="label" color={BrandPalette.primaryText}>
              {certificate.certificateNumber}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.certificateScreen.closePreview}
              onPress={() => setZoomOpen(false)}
              style={styles.closeZoomBtn}
            >
              <X size={20} color={BrandPalette.primaryText} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.zoomScroll}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
          >
            <CertificatePreviewCard certificate={certificate} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <LanguagePickerModal visible={langModalOpen} onClose={() => setLangModalOpen(false)} />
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
  topPad: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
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
    marginTop: 8,
  },
  centerText: {
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 32,
  },
  innerMax: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 21,
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillIssued: {
    backgroundColor: 'rgba(0, 135, 95, 0.12)',
  },
  pillDemo: {
    backgroundColor: 'rgba(189, 150, 72, 0.18)',
  },
  pillWarn: {
    backgroundColor: 'rgba(217, 119, 6, 0.16)',
  },
  pillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
  congratsBox: {
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  congratsText: {
    fontFamily: FontFamily.semiBold,
    textAlign: 'center',
  },
  demoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 251, 235, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.30)',
  },
  zoomHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
  bizTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    marginBottom: 10,
  },
  datesRow: {
    flexDirection: 'row',
    gap: 12,
  },
  feedbackBox: {
    padding: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BrandPalette.emerald,
    backgroundColor: Colors.white,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  collapseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailsList: {
    marginTop: 10,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailRight: {
    flex: 1,
    textAlign: 'right',
  },
  devChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  devChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.25)',
    backgroundColor: 'rgba(0, 135, 95, 0.06)',
  },
  flex1: {
    flex: 1,
  },
  zoomModalSafe: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  zoomTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 35, 30, 0.08)',
  },
  closeZoomBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 35, 30, 0.06)',
  },
  zoomScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.md,
  },
  emptyScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 12,
  },
  statusCard: {
    width: '100%',
    maxWidth: 360,
  },
  reqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  reqDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  reqDone: {
    backgroundColor: BrandPalette.emerald,
  },
  reqPending: {
    backgroundColor: '#D97706',
  },
  sampleBtn: {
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

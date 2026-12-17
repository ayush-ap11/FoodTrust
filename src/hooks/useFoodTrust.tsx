import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TRANSLATIONS } from '../i18n';
import type { Translations } from '../i18n/types';
import { selectEssentialQuestions } from '../features/assessment/engine/applicabilityEngine';
import {
  type AssessmentProgressSummary,
  computeAssessmentProgress,
  isQuestionAnswered,
} from '../features/assessment/services/assessmentProgressService';
import {
  assessmentRepository,
  createEmptyAssessmentSession,
} from '../features/assessment/services/assessmentRepository';
import { generateRecommendations } from '../features/assessment/services/recommendationService';
import type {
  AssessmentSession,
  ImprovementRecommendation,
  QuestionAnswer,
  QuestionDefinition,
} from '../features/assessment/types/assessment';
import {
  type DashboardProgressResult,
  computeDashboardProgress,
} from '../features/dashboard/services/dashboardProgressService';
import {
  type NextActionDecision,
  determineNextAction,
} from '../features/dashboard/services/nextActionEngine';
import {
  cleanupDocumentSyncAppStateListener,
  cleanupEvidenceSyncAppStateListener,
  cleanupProfileSyncAppStateListener,
  cleanupQuestionnaireSyncAppStateListener,
  collectLinkedEvidenceIds,
  enqueueAndFlushProfileSync,
  enqueueAndFlushQuestionnaireSync,
  enqueueAndFlushRegistrationSync,
  enqueueNonCapturedRequirementEvidence,
  ensureDevAnonSessionAfterDemoOtp,
  getActiveSupabaseSessionUid,
  processPendingDocumentSync,
  processPendingEvidenceSync,
  processPendingProfileSync,
  processPendingQuestionnaireSync,
  registerDocumentSyncAppStateListener,
  registerEvidenceSyncAppStateListener,
  registerProfileSyncAppStateListener,
  registerQuestionnaireSyncAppStateListener,
  signOutDevAnonSession,
} from '../lib/supabase';
import { demoAuthService } from '../services/auth/DemoAuthService';
import { documentRepository } from '../storage/LocalDocumentRepository';
import { profileRepository } from '../storage/LocalProfileRepository';
import {
  createEmptyRegistrationRecord,
  registrationRepository,
} from '../storage/LocalRegistrationRepository';
import {
  createEmptyPremisesAssessment,
  photoEvidenceRepository,
  premisesAssessmentRepository,
} from '../storage/LocalPhotoEvidenceRepository';
import { CURRENT_SCHEMA_VERSION } from '../storage/keys';
import { createEmptyProfile } from '../storage/migration';
import type { AuthSession } from '../types/auth';
import type {
  FoodTrustProfile,
  LanguageCode,
  OnboardingDraft,
  OnboardingStepKey,
} from '../types/profile';
import type {
  PhotoCategoryId,
  PhotoEvidence,
  PhotoRequirementDefinition,
  PremisesAssessmentRecord,
  PremisesStepKey,
} from '../types/premises';
import type {
  RegistrationRecord,
  RegistrationStepKey,
  StoredDocumentMeta,
} from '../types/registration';
import {
  type ChecklistProgressSummary,
  computeAssessmentOverallStatus,
  generatePhotographyRequirements,
  getChecklistProgress,
} from '../utils/premisesChecklist';
import { deepEqualIgnoringKeys } from '../utils/stateEquality';

interface FoodTrustContextValue {
  isHydrated: boolean;
  language: LanguageCode;
  hasExplicitLanguage: boolean;
  t: Translations;
  session: AuthSession | null;
  savedProfile: FoodTrustProfile | null;
  draft: OnboardingDraft | null;
  registration: RegistrationRecord | null;
  documents: StoredDocumentMeta[];
  premisesAssessment: PremisesAssessmentRecord | null;
  premisesPhotos: PhotoEvidence[];
  premisesRequirements: PhotoRequirementDefinition[];
  premisesProgress: ChecklistProgressSummary;
  assessmentSession: AssessmentSession | null;
  applicableQuestions: QuestionDefinition[];
  assessmentProgress: AssessmentProgressSummary;
  recommendations: ImprovementRecommendation[];
  dashboardProgress: DashboardProgressResult;
  nextAction: NextActionDecision;
  isEditMode: boolean;
  isSaving: boolean;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  completeAuth: (session: AuthSession) => Promise<{
    hasSavedProfile: boolean;
    resumeStep: OnboardingStepKey;
  }>;
  logoutDemo: () => Promise<void>;
  updateDraftProfile: (
    updater: (prev: FoodTrustProfile) => FoodTrustProfile,
    step?: OnboardingStepKey
  ) => void;
  setDraftStep: (step: OnboardingStepKey) => void;
  setOwnerSubview: (subview: 'contact' | 'work') => void;
  setBusinessSubview: (subview: 'details' | 'schedule') => void;
  setAccuracyConfirmed: (confirmed: boolean) => void;
  startEditingSavedProfile: (step?: OnboardingStepKey) => void;
  cancelEditing: () => void;
  submitProfile: () => Promise<FoodTrustProfile>;
  deleteSavedProfile: () => Promise<void>;
  ensureRegistrationRecord: () => RegistrationRecord;
  updateRegistration: (
    updater: (prev: RegistrationRecord) => RegistrationRecord,
    step?: RegistrationStepKey
  ) => Promise<void>;
  refreshDocuments: () => Promise<void>;
  deleteRegistrationAndDocs: () => Promise<void>;
  ensurePremisesAssessment: () => PremisesAssessmentRecord;
  updatePremisesAssessment: (
    updater: (prev: PremisesAssessmentRecord) => PremisesAssessmentRecord,
    step?: PremisesStepKey
  ) => Promise<void>;
  refreshPremisesPhotos: () => Promise<void>;
  markRequirementReason: (
    requirementId: PhotoCategoryId,
    status: 'facility_unavailable' | 'not_applicable',
    reasonText: string
  ) => Promise<void>;
  ensureAssessmentSession: () => AssessmentSession;
  saveQuestionAnswer: (
    questionId: string,
    selectedOptionIds: string[],
    otherText?: string
  ) => Promise<AssessmentSession>;
  setAssessmentIndex: (index: number) => Promise<void>;
  completeHygieneAssessment: () => Promise<void>;
}

const FoodTrustContext = createContext<FoodTrustContextValue | null>(null);

export function FoodTrustProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [hasExplicitLanguage, setHasExplicitLanguage] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [savedProfile, setSavedProfile] = useState<FoodTrustProfile | null>(null);
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [registration, setRegistration] = useState<RegistrationRecord | null>(null);
  const [documents, setDocuments] = useState<StoredDocumentMeta[]>([]);
  const [premisesAssessment, setPremisesAssessment] =
    useState<PremisesAssessmentRecord | null>(null);
  const [premisesPhotos, setPremisesPhotos] = useState<PhotoEvidence[]>([]);
  const [assessmentSession, setAssessmentSession] =
    useState<AssessmentSession | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const savingLockRef = useRef(false);
  const savedProfileRef = useRef<FoodTrustProfile | null>(savedProfile);
  const registrationRef = useRef<RegistrationRecord | null>(registration);
  const premisesAssessmentRef = useRef<PremisesAssessmentRecord | null>(premisesAssessment);
  const premisesPhotosRef = useRef<PhotoEvidence[]>(premisesPhotos);
  const assessmentSessionRef = useRef<AssessmentSession | null>(assessmentSession);

  useEffect(() => {
    savedProfileRef.current = savedProfile;
  }, [savedProfile]);

  useEffect(() => {
    registrationRef.current = registration;
  }, [registration]);

  useEffect(() => {
    premisesAssessmentRef.current = premisesAssessment;
  }, [premisesAssessment]);

  useEffect(() => {
    premisesPhotosRef.current = premisesPhotos;
  }, [premisesPhotos]);

  useEffect(() => {
    assessmentSessionRef.current = assessmentSession;
  }, [assessmentSession]);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const [storedLang, storedSession, storedProfile, storedDraft] = await Promise.all([
          profileRepository.getLanguage(),
          demoAuthService.getSession(),
          profileRepository.getSavedProfile(),
          profileRepository.getOnboardingDraft(),
        ]);

        if (!active) return;

        if (storedLang) {
          setLanguageState(storedLang);
          setHasExplicitLanguage(true);
        }

        if (storedSession) {
          setSession(storedSession);
        }
        registerProfileSyncAppStateListener();
        registerDocumentSyncAppStateListener();
        registerEvidenceSyncAppStateListener();
        registerQuestionnaireSyncAppStateListener();
        void processPendingProfileSync().catch(() => {});
        void processPendingDocumentSync().catch(() => {});
        void processPendingEvidenceSync().catch(() => {});
        void processPendingQuestionnaireSync().catch(() => {});

        if (storedProfile) {
          setSavedProfile(storedProfile);
          const [storedReg, storedDocs, storedPremises, storedAssessment] =
            await Promise.all([
              registrationRepository.getRegistration(storedProfile),
              documentRepository.listDocuments(storedProfile.id),
              premisesAssessmentRepository.getAssessment(storedProfile.id),
              assessmentRepository.getSession(storedProfile),
            ]);
          const storedPhotos = storedPremises
            ? await photoEvidenceRepository.getPhotosByAssessment(
                storedPremises.assessmentId
              )
            : [];
          if (active) {
            if (storedReg) setRegistration(storedReg);
            setDocuments(storedDocs);
            if (storedPremises) setPremisesAssessment(storedPremises);
            setPremisesPhotos(storedPhotos);
            if (storedAssessment) setAssessmentSession(storedAssessment);
          }
        } else if (storedDraft) {
          setDraft(storedDraft);
        } else {
          const migrated = await profileRepository.migrateLegacyDataIfNeeded(
            storedSession?.mobileNumber ?? ''
          );
          if (active && migrated) {
            setDraft(migrated);
          }
        }
      } finally {
        if (active) {
          setIsHydrated(true);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
      cleanupProfileSyncAppStateListener();
      cleanupDocumentSyncAppStateListener();
      cleanupEvidenceSyncAppStateListener();
      cleanupQuestionnaireSyncAppStateListener();
    };
  }, []);

  const persistDraft = useCallback((nextDraft: OnboardingDraft) => {
    void profileRepository.saveOnboardingDraft(nextDraft).catch(() => {});
  }, []);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      setHasExplicitLanguage(true);
      try {
        await profileRepository.saveLanguage(lang);
      } catch {
        // Ignore transient write error
      }
      setDraft((prev) => {
        if (!prev) return prev;
        const updated: OnboardingDraft = {
          ...prev,
          updatedAt: new Date().toISOString(),
          profile: {
            ...prev.profile,
            owner: {
              ...prev.profile.owner,
              preferredLanguage: lang,
            },
          },
        };
        persistDraft(updated);
        return updated;
      });
    },
    [persistDraft]
  );

  const completeAuth = useCallback(
    async (newSession: AuthSession) => {
      setSession(newSession);
      void ensureDevAnonSessionAfterDemoOtp(newSession.mobileNumber).catch(() => {});

      const existingProfile = savedProfile ?? (await profileRepository.getSavedProfile());
      if (existingProfile) {
        setSavedProfile(existingProfile);
        setIsEditMode(false);
        return { hasSavedProfile: true, resumeStep: 'profile-review' as OnboardingStepKey };
      }

      let currentDraft = draft ?? (await profileRepository.getOnboardingDraft());
      if (!currentDraft) {
        currentDraft = (await profileRepository.migrateLegacyDataIfNeeded(
          newSession.mobileNumber
        )) ?? {
          schemaVersion: CURRENT_SCHEMA_VERSION,
          lastStep: 'owner-profile',
          updatedAt: new Date().toISOString(),
          profile: createEmptyProfile(newSession.mobileNumber, language),
          accuracyConfirmed: false,
        };
      } else {
        currentDraft = {
          ...currentDraft,
          profile: {
            ...currentDraft.profile,
            owner: {
              ...currentDraft.profile.owner,
              mobileNumber: newSession.mobileNumber,
              preferredLanguage: language,
            },
          },
        };
      }

      setDraft(currentDraft);
      setIsEditMode(false);
      persistDraft(currentDraft);

      return {
        hasSavedProfile: false,
        resumeStep: currentDraft.lastStep,
      };
    },
    [draft, language, persistDraft, savedProfile]
  );

  const logoutDemo = useCallback(async () => {
    await demoAuthService.clearSession();
    await signOutDevAnonSession({ clearBinding: false });
    setSession(null);
  }, []);

  const updateDraftProfile = useCallback(
    (updater: (prev: FoodTrustProfile) => FoodTrustProfile, step?: OnboardingStepKey) => {
      setDraft((prev) => {
        const baseDraft: OnboardingDraft = prev ?? {
          schemaVersion: CURRENT_SCHEMA_VERSION,
          lastStep: step ?? 'owner-profile',
          updatedAt: new Date().toISOString(),
          profile: createEmptyProfile(session?.mobileNumber ?? '', language),
          accuracyConfirmed: false,
        };
        const nextProfile = updater(baseDraft.profile);
        const nextDraft: OnboardingDraft = {
          ...baseDraft,
          lastStep: step ?? baseDraft.lastStep,
          updatedAt: new Date().toISOString(),
          profile: nextProfile,
        };
        persistDraft(nextDraft);
        return nextDraft;
      });
    },
    [language, persistDraft, session?.mobileNumber]
  );

  const setDraftStep = useCallback(
    (step: OnboardingStepKey) => {
      setDraft((prev) => {
        if (!prev || prev.lastStep === step) return prev;
        const next: OnboardingDraft = {
          ...prev,
          lastStep: step,
          updatedAt: new Date().toISOString(),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft]
  );

  const setOwnerSubview = useCallback(
    (subview: 'contact' | 'work') => {
      setDraft((prev) => {
        if (!prev || prev.ownerSubview === subview) return prev;
        const next: OnboardingDraft = {
          ...prev,
          ownerSubview: subview,
          updatedAt: new Date().toISOString(),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft]
  );

  const setBusinessSubview = useCallback(
    (subview: 'details' | 'schedule') => {
      setDraft((prev) => {
        if (!prev || prev.businessSubview === subview) return prev;
        const next: OnboardingDraft = {
          ...prev,
          businessSubview: subview,
          updatedAt: new Date().toISOString(),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft]
  );

  const setAccuracyConfirmed = useCallback(
    (confirmed: boolean) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const next: OnboardingDraft = {
          ...prev,
          accuracyConfirmed: confirmed,
          updatedAt: new Date().toISOString(),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft]
  );

  const startEditingSavedProfile = useCallback(
    (step: OnboardingStepKey = 'owner-profile') => {
      if (!savedProfile) return;
      const editDraft: OnboardingDraft = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        lastStep: step,
        updatedAt: new Date().toISOString(),
        profile: JSON.parse(JSON.stringify(savedProfile)) as FoodTrustProfile,
        accuracyConfirmed: true,
      };
      setDraft(editDraft);
      setIsEditMode(true);
      persistDraft(editDraft);
    },
    [persistDraft, savedProfile]
  );

  const cancelEditing = useCallback(() => {
    setDraft(null);
    setIsEditMode(false);
    void profileRepository.clearOnboardingDraft().catch(() => {});
  }, []);

  const submitProfile = useCallback(async () => {
    if (savingLockRef.current) {
      throw new Error('Save already in progress');
    }
    if (!draft) {
      throw new Error('No draft profile to save');
    }

    savingLockRef.current = true;
    setIsSaving(true);
    try {
      const saved = await profileRepository.saveProfile({
        ...draft.profile,
        owner: {
          ...draft.profile.owner,
          preferredLanguage: language,
        },
      });
      setSavedProfile(saved);
      setDraft(null);
      setIsEditMode(false);
      void enqueueAndFlushProfileSync(saved).catch(() => {});
      return saved;
    } finally {
      savingLockRef.current = false;
      setIsSaving(false);
    }
  }, [draft, language]);

  const deleteSavedProfile = useCallback(async () => {
    await profileRepository.deleteAllProfileData();
    await demoAuthService.clearSession();
    await signOutDevAnonSession({ clearBinding: true });
    setSavedProfile(null);
    setDraft(null);
    setRegistration(null);
    setDocuments([]);
    setPremisesAssessment(null);
    setPremisesPhotos([]);
    setAssessmentSession(null);
    setSession(null);
    setIsEditMode(false);
  }, []);

  const ensureRegistrationRecord = useCallback((): RegistrationRecord => {
    if (registration) return registration;
    return createEmptyRegistrationRecord(savedProfile);
  }, [registration, savedProfile]);

  const refreshDocuments = useCallback(async () => {
    const profileId = savedProfile?.id ?? 'default';
    const docs = await documentRepository.listDocuments(profileId);
    setDocuments(docs);
  }, [savedProfile?.id]);

  const updateRegistration = useCallback(
    async (
      updater: (prev: RegistrationRecord) => RegistrationRecord,
      step?: RegistrationStepKey
    ) => {
      const existing = registrationRef.current;
      const base = existing ?? createEmptyRegistrationRecord(savedProfileRef.current);
      const next = updater(base);
      const withStep: RegistrationRecord = {
        ...next,
        lastStep: step ?? next.lastStep,
      };

      if (existing !== null && deepEqualIgnoringKeys(existing, withStep)) {
        return;
      }

      registrationRef.current = withStep;
      setRegistration(withStep);
      await registrationRepository.saveRegistration(withStep);
      void enqueueAndFlushRegistrationSync(withStep).catch(() => {});
    },
    []
  );

  const deleteRegistrationAndDocs = useCallback(async () => {
    const profileId = savedProfile?.id ?? 'default';
    await Promise.all([
      documentRepository.deleteAllForProfile(profileId),
      registrationRepository.deleteRegistration(profileId),
    ]);
    setRegistration(null);
    setDocuments([]);
  }, [savedProfile?.id]);

  const premisesRequirements = useMemo(
    () => generatePhotographyRequirements(savedProfile, registration),
    [registration, savedProfile]
  );
  const premisesRequirementsRef = useRef(premisesRequirements);
  useEffect(() => {
    premisesRequirementsRef.current = premisesRequirements;
  }, [premisesRequirements]);

  const premisesProgress = useMemo(
    () =>
      getChecklistProgress(
        premisesRequirements,
        premisesAssessment?.requirements ?? {},
        premisesPhotos
      ),
    [premisesAssessment?.requirements, premisesPhotos, premisesRequirements]
  );

  const ensurePremisesAssessment = useCallback((): PremisesAssessmentRecord => {
    if (premisesAssessment) return premisesAssessment;
    const pid = savedProfile?.id ?? 'default';
    return createEmptyPremisesAssessment(pid, pid);
  }, [premisesAssessment, savedProfile?.id]);

  const refreshPremisesPhotos = useCallback(async () => {
    const assessId = premisesAssessment?.assessmentId;
    if (!assessId) {
      setPremisesPhotos([]);
      return;
    }
    const list = await photoEvidenceRepository.getPhotosByAssessment(assessId);
    setPremisesPhotos(list);
  }, [premisesAssessment?.assessmentId]);

  const updatePremisesAssessment = useCallback(
    async (
      updater: (prev: PremisesAssessmentRecord) => PremisesAssessmentRecord,
      step?: PremisesStepKey
    ) => {
      const existing = premisesAssessmentRef.current;
      const pid = savedProfileRef.current?.id ?? 'default';
      const base = existing ?? createEmptyPremisesAssessment(pid, pid);
      const next = updater(base);
      const nextPhotos = await photoEvidenceRepository.getPhotosByAssessment(
        next.assessmentId
      );
      const nextProgress = getChecklistProgress(
        premisesRequirementsRef.current,
        next.requirements,
        nextPhotos
      );
      const overallStatus = computeAssessmentOverallStatus(nextProgress);
      const withMeta: PremisesAssessmentRecord = {
        ...next,
        overallStatus,
        lastStep: step ?? next.lastStep,
      };

      if (existing !== null && deepEqualIgnoringKeys(existing, withMeta)) {
        return;
      }

      premisesAssessmentRef.current = withMeta;
      setPremisesAssessment(withMeta);
      setPremisesPhotos(nextPhotos);
      await premisesAssessmentRepository.saveAssessment(withMeta);
    },
    []
  );

  const markRequirementReason = useCallback(
    async (
      requirementId: PhotoCategoryId,
      status: 'facility_unavailable' | 'not_applicable',
      reasonText: string
    ) => {
      await updatePremisesAssessment((prev) => ({
        ...prev,
        requirements: {
          ...prev.requirements,
          [requirementId]: {
            requirementId,
            status,
            photoId: prev.requirements[requirementId]?.photoId ?? null,
            reasonText: reasonText.trim(),
            updatedAt: new Date().toISOString(),
          },
        },
      }));
      const assess = premisesAssessment ?? createEmptyPremisesAssessment(savedProfile?.id ?? 'default', savedProfile?.id ?? 'default');
      void getActiveSupabaseSessionUid()
        .then(async (uid) => {
          if (!uid) return;
          await enqueueNonCapturedRequirementEvidence(uid, {
            localProfileId: savedProfile?.id ?? assess.profileId,
            localAssessmentId: assess.assessmentId,
            requirementId,
            status,
            reasonText,
          });
          await processPendingEvidenceSync();
        })
        .catch(() => {});
    },
    [premisesAssessment, savedProfile?.id, updatePremisesAssessment]
  );

  const ensureAssessmentSession = useCallback((): AssessmentSession => {
    if (assessmentSession) return assessmentSession;
    return createEmptyAssessmentSession(savedProfile);
  }, [assessmentSession, savedProfile]);

  const applicableQuestions = useMemo(
    () => selectEssentialQuestions(savedProfile, assessmentSession?.answers ?? {}),
    [assessmentSession?.answers, savedProfile]
  );
  const applicableQuestionsRef = useRef(applicableQuestions);
  useEffect(() => {
    applicableQuestionsRef.current = applicableQuestions;
  }, [applicableQuestions]);

  const assessmentProgress = useMemo(() => {
    const ids = applicableQuestions.map((q) => q.id);
    return computeAssessmentProgress(ids, assessmentSession?.answers ?? {});
  }, [applicableQuestions, assessmentSession?.answers]);

  const recommendations = useMemo(
    () =>
      generateRecommendations({
        applicableQuestions,
        answers: assessmentSession?.answers ?? {},
        premisesAssessment,
        photos: premisesPhotos,
      }),
    [applicableQuestions, assessmentSession?.answers, premisesAssessment, premisesPhotos]
  );

  const dashboardProgress = useMemo(() => {
    const effectiveSession: AssessmentSession | null = assessmentSession
      ? {
          ...assessmentSession,
          applicableQuestionIds: applicableQuestions.map((q) => q.id),
        }
      : savedProfile
      ? {
          ...createEmptyAssessmentSession(savedProfile),
          applicableQuestionIds: applicableQuestions.map((q) => q.id),
        }
      : null;

    return computeDashboardProgress({
      profile: savedProfile,
      registration,
      premisesRequirements,
      premisesAssessment,
      premisesPhotos,
      assessmentSession: effectiveSession,
    });
  }, [
    applicableQuestions,
    assessmentSession,
    premisesAssessment,
    premisesPhotos,
    premisesRequirements,
    registration,
    savedProfile,
  ]);

  const nextAction = useMemo(
    () =>
      determineNextAction({
        progress: dashboardProgress,
        hasRecommendations: recommendations.length > 0,
      }),
    [dashboardProgress, recommendations.length]
  );

  const saveQuestionAnswer = useCallback(
    async (questionId: string, selectedOptionIds: string[], otherText?: string) => {
      const existing = assessmentSessionRef.current;
      const profile = savedProfileRef.current;
      const base = existing ?? createEmptyAssessmentSession(profile);
      const trimmedOther = otherText?.trim() || undefined;
      const prevAnswer = existing?.answers[questionId];

      if (
        existing !== null &&
        prevAnswer &&
        deepEqualIgnoringKeys(prevAnswer.selectedOptionIds, selectedOptionIds) &&
        (prevAnswer.otherText || undefined) === trimmedOther
      ) {
        return existing;
      }

      const nextAnswer: QuestionAnswer = {
        questionId,
        selectedOptionIds: [...selectedOptionIds],
        otherText: trimmedOther,
        updatedAt: new Date().toISOString(),
      };
      const nextAnswers = { ...base.answers, [questionId]: nextAnswer };
      const nextApplicableDefs = selectEssentialQuestions(profile, nextAnswers);
      const nextApplicable = nextApplicableDefs.map((q) => q.id);
      const nextProgress = computeAssessmentProgress(nextApplicable, nextAnswers);
      const linkedEvidenceIds = collectLinkedEvidenceIds(
        nextApplicableDefs,
        premisesPhotosRef.current
      );

      const updated: AssessmentSession = {
        ...base,
        answers: nextAnswers,
        applicableQuestionIds: nextApplicable,
        completedCategories: nextProgress.completedCategories,
        linkedEvidenceIds,
        status:
          nextProgress.remainingCount === 0 && nextProgress.totalApplicable > 0
            ? 'COMPLETED'
            : 'IN_PROGRESS',
        completedAt:
          nextProgress.remainingCount === 0 && nextProgress.totalApplicable > 0
            ? base.completedAt ?? new Date().toISOString()
            : null,
      };

      assessmentSessionRef.current = updated;
      setAssessmentSession(updated);
      await assessmentRepository.saveSession(updated);
      void enqueueAndFlushQuestionnaireSync(updated, {
        immediate: updated.status === 'COMPLETED',
      }).catch(() => {});
      return updated;
    },
    []
  );

  const setAssessmentIndex = useCallback(async (index: number) => {
    const existing = assessmentSessionRef.current;
    const base = existing ?? createEmptyAssessmentSession(savedProfileRef.current);
    const maxIdx = Math.max(0, applicableQuestionsRef.current.length - 1);
    const safeIdx = Math.max(0, Math.min(index, maxIdx));

    if (existing !== null && existing.currentIndex === safeIdx) {
      return;
    }

    const updated: AssessmentSession = { ...base, currentIndex: safeIdx };
    assessmentSessionRef.current = updated;
    setAssessmentSession(updated);
    await assessmentRepository.saveSession(updated);
    void enqueueAndFlushQuestionnaireSync(updated).catch(() => {});
  }, []);

  const completeHygieneAssessment = useCallback(async () => {
    const existing = assessmentSessionRef.current;
    const profile = savedProfileRef.current;
    const base = existing ?? createEmptyAssessmentSession(profile);
    const nextApplicableDefs = selectEssentialQuestions(profile, base.answers);
    const nextApplicable = nextApplicableDefs.map((q) => q.id);
    const nextProgress = computeAssessmentProgress(nextApplicable, base.answers);
    const linkedEvidenceIds = collectLinkedEvidenceIds(
      nextApplicableDefs,
      premisesPhotosRef.current
    );
    const hasMissingRequired = nextApplicableDefs.some(
      (q) => q.required && !isQuestionAnswered(base.answers[q.id])
    );
    const nextStatus = hasMissingRequired ? 'IN_PROGRESS' : 'COMPLETED';

    const updated: AssessmentSession = {
      ...base,
      applicableQuestionIds: nextApplicable,
      completedCategories: nextProgress.completedCategories,
      linkedEvidenceIds,
      status: nextStatus,
      completedAt:
        nextStatus === 'COMPLETED'
          ? base.completedAt ?? new Date().toISOString()
          : null,
    };

    if (existing !== null && deepEqualIgnoringKeys(existing, updated)) {
      return;
    }

    assessmentSessionRef.current = updated;
    setAssessmentSession(updated);
    await assessmentRepository.saveSession(updated);
    void enqueueAndFlushQuestionnaireSync(updated, { immediate: true }).catch(() => {});
  }, []);

  const t = useMemo(() => TRANSLATIONS[language], [language]);

  const value = useMemo<FoodTrustContextValue>(
    () => ({
      isHydrated,
      language,
      hasExplicitLanguage,
      t,
      session,
      savedProfile,
      draft,
      registration,
      documents,
      premisesAssessment,
      premisesPhotos,
      premisesRequirements,
      premisesProgress,
      assessmentSession,
      applicableQuestions,
      assessmentProgress,
      recommendations,
      dashboardProgress,
      nextAction,
      isEditMode,
      isSaving,
      setLanguage,
      completeAuth,
      logoutDemo,
      updateDraftProfile,
      setDraftStep,
      setOwnerSubview,
      setBusinessSubview,
      setAccuracyConfirmed,
      startEditingSavedProfile,
      cancelEditing,
      submitProfile,
      deleteSavedProfile,
      ensureRegistrationRecord,
      updateRegistration,
      refreshDocuments,
      deleteRegistrationAndDocs,
      ensurePremisesAssessment,
      updatePremisesAssessment,
      refreshPremisesPhotos,
      markRequirementReason,
      ensureAssessmentSession,
      saveQuestionAnswer,
      setAssessmentIndex,
      completeHygieneAssessment,
    }),
    [
      isHydrated,
      language,
      hasExplicitLanguage,
      t,
      session,
      savedProfile,
      draft,
      registration,
      documents,
      premisesAssessment,
      premisesPhotos,
      premisesRequirements,
      premisesProgress,
      assessmentSession,
      applicableQuestions,
      assessmentProgress,
      recommendations,
      dashboardProgress,
      nextAction,
      isEditMode,
      isSaving,
      setLanguage,
      completeAuth,
      logoutDemo,
      updateDraftProfile,
      setDraftStep,
      setOwnerSubview,
      setBusinessSubview,
      setAccuracyConfirmed,
      startEditingSavedProfile,
      cancelEditing,
      submitProfile,
      deleteSavedProfile,
      ensureRegistrationRecord,
      updateRegistration,
      refreshDocuments,
      deleteRegistrationAndDocs,
      ensurePremisesAssessment,
      updatePremisesAssessment,
      refreshPremisesPhotos,
      markRequirementReason,
      ensureAssessmentSession,
      saveQuestionAnswer,
      setAssessmentIndex,
      completeHygieneAssessment,
    ]
  );

  return <FoodTrustContext.Provider value={value}>{children}</FoodTrustContext.Provider>;
}

export function useFoodTrust(): FoodTrustContextValue {
  const ctx = useContext(FoodTrustContext);
  if (!ctx) {
    throw new Error('useFoodTrust must be used within FoodTrustProvider');
  }
  return ctx;
}

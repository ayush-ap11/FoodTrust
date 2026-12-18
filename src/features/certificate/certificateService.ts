import type { FoodTrustProfile, LanguageCode } from '../../types/profile';
import type { RegistrationRecord } from '../../types/registration';
import type { FoodTrustRatingSnapshot } from '../rating/ratingTypes';
import { evaluateCertificateEligibility } from './certificateEligibility';
import { validateCachedPdfFile } from './certificateFileService';
import { generateCertificatePdf } from './certificateGenerator';
import { buildLocalDemoCertificateSnapshot } from './certificateMapper';
import {
  fetchLatestCertificateSupabase,
  issueCertificateSupabase,
  loadLatestCertificateLocal,
  recordCertificatePdfDigestSupabase,
  saveCertificateSnapshotLocal,
} from './certificateRepository';
import type { CertificateSnapshot } from './certificateTypes';

export interface ResolveCertificateParams {
  rating: FoodTrustRatingSnapshot | null;
  profile: FoodTrustProfile | null | undefined;
  registration: RegistrationRecord | null | undefined;
  cloudBusinessId?: string | null;
  language: LanguageCode;
  allowDemoMode?: boolean;
}

export interface ResolveCertificateOutcome {
  certificate: CertificateSnapshot | null;
  isNewlyIssued: boolean;
  eligibilityReason: string;
}

/**
 * Resolves or issues the certificate for a rating snapshot.
 * Never issues an official certificate for INCOMPLETE, PROVISIONAL,
 * UNDER_REVIEW, NOT_QUALIFIED, SUPERSEDED, REVOKED, or practice exams.
 */
export async function resolveOrIssueCertificate(
  params: ResolveCertificateParams
): Promise<ResolveCertificateOutcome> {
  const elig = evaluateCertificateEligibility(params.rating, {
    allowDemoMode: params.allowDemoMode,
    hasCompletedExam: Boolean(params.allowDemoMode),
  });

  if (!elig.eligible && !elig.isDemoAllowed) {
    // Still return any existing historical/revoked/expired certificate for honest display
    if (params.rating) {
      const existing = await loadLatestCertificateLocal(
        params.rating.ownerId,
        params.rating.businessId
      );
      if (existing) {
        return {
          certificate: existing,
          isNewlyIssued: false,
          eligibilityReason: elig.reasonCode,
        };
      }
    }
    return {
      certificate: null,
      isNewlyIssued: false,
      eligibilityReason: elig.reasonCode,
    };
  }

  const rating = params.rating!;
  const existingLocal = await loadLatestCertificateLocal(rating.ownerId, rating.businessId);
  if (
    existingLocal &&
    existingLocal.sourceRevision === rating.sourceRevision &&
    existingLocal.status !== 'SUPERSEDED'
  ) {
    const updatedLang: CertificateSnapshot = {
      ...existingLocal,
      language: params.language,
    };
    return {
      certificate: updatedLang,
      isNewlyIssued: false,
      eligibilityReason: elig.reasonCode,
    };
  }

  if (elig.eligible && params.cloudBusinessId) {
    try {
      const existingRemote = await fetchLatestCertificateSupabase({
        businessId: params.cloudBusinessId,
      });
      if (
        existingRemote &&
        existingRemote.sourceRevision === rating.sourceRevision &&
        existingRemote.status !== 'SUPERSEDED'
      ) {
        const localCopy: CertificateSnapshot = {
          ...existingRemote,
          ownerId: rating.ownerId,
          businessId: rating.businessId,
          language: params.language,
        };
        await saveCertificateSnapshotLocal(localCopy);
        return {
          certificate: localCopy,
          isNewlyIssued: false,
          eligibilityReason: elig.reasonCode,
        };
      }

      const issuedRemote = await issueCertificateSupabase({
        businessId: params.cloudBusinessId,
        ratingSnapshotId: rating.id,
        language: params.language,
      });
      if (issuedRemote) {
        const localCopy: CertificateSnapshot = {
          ...issuedRemote,
          ownerId: rating.ownerId,
          businessId: rating.businessId,
          language: params.language,
        };
        await saveCertificateSnapshotLocal(localCopy);
        return {
          certificate: localCopy,
          isNewlyIssued: true,
          eligibilityReason: elig.reasonCode,
        };
      }
    } catch {
      // If offline and demo mode is not allowed for real issuance, return existing or block
      if (!params.allowDemoMode) {
        return {
          certificate: existingLocal,
          isNewlyIssued: false,
          eligibilityReason: 'PROVISIONAL_OFFLINE',
        };
      }
    }
  }

  // Prototype demonstration issuance (never represented as officially verified)
  if (elig.isDemoAllowed) {
    const demoCert = buildLocalDemoCertificateSnapshot({
      rating,
      profile: params.profile,
      registration: params.registration,
      language: params.language,
    });
    await saveCertificateSnapshotLocal(demoCert);
    return {
      certificate: demoCert,
      isNewlyIssued: true,
      eligibilityReason: elig.reasonCode,
    };
  }

  return {
    certificate: null,
    isNewlyIssued: false,
    eligibilityReason: elig.reasonCode,
  };
}

export async function ensureCertificatePdfReady(
  certificate: CertificateSnapshot
): Promise<{ certificate: CertificateSnapshot; pdfUri: string | null; errorCode?: string }> {
  if (certificate.localPdfUri) {
    const check = await validateCachedPdfFile(certificate.localPdfUri, 1);
    if (check.valid && check.fileUri) {
      return { certificate, pdfUri: check.fileUri };
    }
  }

  const generated = await generateCertificatePdf(certificate);
  if (!generated.valid || !generated.fileUri) {
    return {
      certificate,
      pdfUri: null,
      errorCode: generated.errorCode ?? 'GENERATION_FAILED',
    };
  }

  const updated: CertificateSnapshot = {
    ...certificate,
    localPdfUri: generated.fileUri,
    pdfSha256: generated.sha256,
    signatureStatus:
      certificate.isDemo
        ? 'DEMO_MARK_ONLY'
        : generated.sha256
        ? 'DIGEST_RECORDED'
        : certificate.signatureStatus,
    updatedAt: new Date().toISOString(),
  };
  await saveCertificateSnapshotLocal(updated);

  if (!certificate.isDemo && generated.sha256) {
    await recordCertificatePdfDigestSupabase({
      certificateId: certificate.id,
      pdfSha256: generated.sha256,
    }).catch(() => {});
  }

  return { certificate: updated, pdfUri: generated.fileUri };
}

import type { FoodTrustProfile, LanguageCode } from '../../types/profile';
import type { RegistrationRecord } from '../../types/registration';
import type { FoodTrustRatingSnapshot } from '../rating/ratingTypes';
import { CERTIFICATE_CONFIG } from './certificateConfig';
import type {
  CertificateRegistrationDisplayStatus,
  CertificateSnapshot,
  CertificateStatus,
} from './certificateTypes';

export function formatCertificateLocation(profile: FoodTrustProfile | null | undefined): string {
  if (!profile?.address) return '';
  const parts = [
    profile.address.cityOrVillage,
    profile.address.district,
    profile.address.stateOrUt,
  ]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean);

  // Deduplicate adjacent identical names (e.g. Pune, Pune)
  const deduped: string[] = [];
  for (const part of parts) {
    if (deduped.length === 0 || deduped[deduped.length - 1].toLowerCase() !== part.toLowerCase()) {
      deduped.push(part);
    }
  }
  return deduped.join(', ');
}

export function mapRegistrationDisplayStatus(
  registration: RegistrationRecord | null | undefined
): CertificateRegistrationDisplayStatus {
  if (!registration || !registration.registrationType || registration.registrationType === 'NOT_REGISTERED' || registration.registrationType === 'UNKNOWN') {
    return 'not_provided';
  }

  const isStreetVendor = registration.registrationType === 'STREET_VENDOR';
  if (registration.fssai?.officialStatus === 'cancelled_or_surrendered' || registration.fssai?.officialStatus === 'suspended') {
    return 'expired';
  }

  if (registration.verificationStatus === 'VERIFIED') {
    return isStreetVendor ? 'street_vendor_verified' : 'fssai_verified';
  }

  if (registration.verificationStatus === 'PENDING_REVIEW') {
    return 'verification_pending';
  }

  if (
    registration.registrationType === 'APPLICATION_PENDING' ||
    registration.verificationStatus === 'SAVED_LOCALLY'
  ) {
    return isStreetVendor ? 'street_vendor_submitted' : 'fssai_submitted';
  }

  return 'not_provided';
}

export function computeCertificateExpiryIso(
  issuedAtIso: string,
  validityMonths = CERTIFICATE_CONFIG.validityMonths
): string {
  const d = new Date(issuedAtIso);
  if (Number.isNaN(d.getTime())) {
    return new Date(Date.now() + validityMonths * 30 * 86_400_000).toISOString();
  }
  const exp = new Date(d.getTime());
  exp.setUTCMonth(exp.getUTCMonth() + validityMonths);
  return exp.toISOString();
}

export function formatIstDate(iso: string, language: LanguageCode): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function buildDemoCertificateNumber(seedKey: string): string {
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  const code = hash.toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
  return `DEMO-2026-${code}`;
}

export function sanitizeCertificateFilename(certificateNumber: string): string {
  const safe = certificateNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `FoodTrust_Certificate_${safe || 'SAMPLE'}.pdf`;
}

export function buildLocalDemoCertificateSnapshot(params: {
  rating: FoodTrustRatingSnapshot;
  profile: FoodTrustProfile | null | undefined;
  registration: RegistrationRecord | null | undefined;
  language: LanguageCode;
  statusOverride?: CertificateStatus;
  issuedAtIso?: string;
  expiresAtIso?: string;
}): CertificateSnapshot {
  const nowIso = params.issuedAtIso ?? new Date().toISOString();
  const expiresAt =
    params.expiresAtIso ?? computeCertificateExpiryIso(nowIso);
  const certNumber = buildDemoCertificateNumber(
    `${params.rating.ownerId}:${params.rating.businessId}:${params.rating.sourceRevision}`
  );

  return {
    id: `cert_${params.rating.businessId}_${params.rating.sourceRevision.slice(0, 12)}`,
    ownerId: params.rating.ownerId,
    businessId: params.rating.businessId,
    ratingSnapshotId: params.rating.id,
    certificateNumber: certNumber,
    templateVersion: CERTIFICATE_CONFIG.templateVersion,
    ratingVersion: params.rating.ratingVersion,
    sourceRevision: params.rating.sourceRevision,
    starRating: params.rating.starRating,
    overallScore: params.rating.overallScore,
    businessNameSnapshot: params.profile?.business?.businessName?.trim() || 'FoodTrust Business',
    ownerNameSnapshot: params.profile?.owner?.fullName?.trim() || 'Business Owner',
    locationSnapshot: formatCertificateLocation(params.profile),
    registrationTypeSnapshot: params.registration?.registrationType ?? 'UNKNOWN',
    registrationStatusSnapshot: mapRegistrationDisplayStatus(params.registration),
    issuedAt: nowIso,
    expiresAt,
    status: params.statusOverride ?? 'DEMO',
    storagePath: null,
    localPdfUri: null,
    pdfSha256: null,
    signatureStatus: 'DEMO_MARK_ONLY',
    isDemo: true,
    language: params.language,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

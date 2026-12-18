import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient } from '../../lib/supabase/client';
import { getActiveSupabaseSessionUid } from '../../lib/supabase/storage';
import type { LanguageCode } from '../../types/profile';
import { CERTIFICATE_CONFIG } from './certificateConfig';
import { computeCertificateExpiryIso } from './certificateMapper';
import type { CertificateSnapshot, CertificateStatus } from './certificateTypes';

const CERT_HISTORY_PREFIX = '@foodtrust/certificates_v1';

function buildCertKey(ownerId: string, businessId: string): string {
  const safeOwner = (ownerId || 'local_owner').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeBiz = (businessId || 'local_business').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${CERT_HISTORY_PREFIX}:${safeOwner}:${safeBiz}`;
}

export async function loadCertificateHistoryLocal(
  ownerId: string,
  businessId: string
): Promise<CertificateSnapshot[]> {
  try {
    const raw = await AsyncStorage.getItem(buildCertKey(ownerId, businessId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as CertificateSnapshot[]).filter(
      (c) => c.ownerId === ownerId && c.businessId === businessId
    );
  } catch {
    return [];
  }
}

export async function loadLatestCertificateLocal(
  ownerId: string,
  businessId: string
): Promise<CertificateSnapshot | null> {
  const history = await loadCertificateHistoryLocal(ownerId, businessId);
  if (history.length === 0) return null;
  const current = history.find((c) => c.status !== 'SUPERSEDED') ?? history[0];
  if (
    current &&
    (current.status === 'ISSUED' || current.status === 'DEMO') &&
    Date.parse(current.expiresAt) < Date.now()
  ) {
    return { ...current, status: 'EXPIRED' };
  }
  return current;
}

export async function saveCertificateSnapshotLocal(
  cert: CertificateSnapshot
): Promise<CertificateSnapshot[]> {
  const history = await loadCertificateHistoryLocal(cert.ownerId, cert.businessId);
  const existingIdx = history.findIndex(
    (c) =>
      c.certificateNumber === cert.certificateNumber ||
      (c.sourceRevision === cert.sourceRevision &&
        c.isDemo === cert.isDemo &&
        c.status !== 'SUPERSEDED')
  );

  if (existingIdx >= 0) {
    const updated = [...history];
    updated[existingIdx] = cert;
    await AsyncStorage.setItem(
      buildCertKey(cert.ownerId, cert.businessId),
      JSON.stringify(updated)
    );
    return updated;
  }

  const superseded = history.map((item) => {
    if (item.status === 'ISSUED' || item.status === 'DEMO') {
      return {
        ...item,
        status: 'SUPERSEDED' as CertificateStatus,
        updatedAt: new Date().toISOString(),
      };
    }
    return item;
  });

  const next = [cert, ...superseded].slice(0, 20);
  await AsyncStorage.setItem(
    buildCertKey(cert.ownerId, cert.businessId),
    JSON.stringify(next)
  );
  return next;
}

export async function issueCertificateSupabase(params: {
  businessId: string;
  ratingSnapshotId?: string | null;
  language: LanguageCode;
}): Promise<CertificateSnapshot | null> {
  const client = getSupabaseClient();
  const uid = await getActiveSupabaseSessionUid();
  if (!client || !uid) return null;

  const { data, error } = await client.rpc('ft_issue_certificate_v1', {
    p_business_id: params.businessId,
    p_rating_snapshot_id: params.ratingSnapshotId ?? null,
    p_language: params.language,
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'ISSUE_CERTIFICATE_FAILED');
  }
  return data as CertificateSnapshot;
}

export async function fetchLatestCertificateSupabase(params: {
  businessId: string;
}): Promise<CertificateSnapshot | null> {
  const client = getSupabaseClient();
  const uid = await getActiveSupabaseSessionUid();
  if (!client || !uid) return null;

  const { data, error } = await client.rpc('ft_get_latest_certificate_v1', {
    p_business_id: params.businessId,
  });

  if (error) {
    throw new Error(error?.message ?? 'FETCH_CERTIFICATE_FAILED');
  }
  return (data as CertificateSnapshot | null) ?? null;
}

export async function recordCertificatePdfDigestSupabase(params: {
  certificateId: string;
  pdfSha256: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const uid = await getActiveSupabaseSessionUid();
  if (!client || !uid) return;

  await client.rpc('ft_record_certificate_pdf_digest_v1', {
    p_certificate_id: params.certificateId,
    p_pdf_sha256: params.pdfSha256,
  });
}

export type CertificateDemoPresetId =
  | 'STAR_5'
  | 'STAR_4'
  | 'STAR_3'
  | 'STAR_2'
  | 'STAR_1'
  | 'EXPIRED'
  | 'REVOKED';

export function buildDemoCertificateFixture(params: {
  presetId: CertificateDemoPresetId;
  ownerId: string;
  businessId: string;
  businessName?: string;
  ownerName?: string;
  location?: string;
  language: LanguageCode;
}): CertificateSnapshot {
  const now = new Date();
  const nowIso = now.toISOString();
  const map: Record<
    CertificateDemoPresetId,
    { stars: 1 | 2 | 3 | 4 | 5; score: number; status: CertificateStatus }
  > = {
    STAR_5: { stars: 5, score: 94.0, status: 'DEMO' },
    STAR_4: { stars: 4, score: 84.5, status: 'DEMO' },
    STAR_3: { stars: 3, score: 74.0, status: 'DEMO' },
    STAR_2: { stars: 2, score: 63.5, status: 'DEMO' },
    STAR_1: { stars: 1, score: 54.0, status: 'DEMO' },
    EXPIRED: { stars: 4, score: 82.0, status: 'EXPIRED' },
    REVOKED: { stars: 4, score: 82.0, status: 'REVOKED' },
  };
  const spec = map[params.presetId];
  const issuedAt =
    params.presetId === 'EXPIRED'
      ? new Date(now.getTime() - 400 * 86_400_000).toISOString()
      : nowIso;
  const expiresAt =
    params.presetId === 'EXPIRED'
      ? new Date(now.getTime() - 35 * 86_400_000).toISOString()
      : computeCertificateExpiryIso(issuedAt);

  return {
    id: `demo_cert_${params.presetId.toLowerCase()}`,
    ownerId: params.ownerId,
    businessId: params.businessId,
    ratingSnapshotId: `demo_rating_${params.presetId.toLowerCase()}`,
    certificateNumber: `DEMO-2026-${params.presetId.replace(/[^A-Z0-9]/g, '').slice(0, 8)}`,
    templateVersion: CERTIFICATE_CONFIG.templateVersion,
    ratingVersion: 'FOODTRUST_RATING_V1',
    sourceRevision: `demo_${params.presetId}`,
    starRating: spec.stars,
    overallScore: spec.score,
    businessNameSnapshot: params.businessName || 'Annapurna Tiffin & Snacks',
    ownerNameSnapshot: params.ownerName || 'Ramesh Deshmukh',
    locationSnapshot: params.location || 'Pune, Maharashtra',
    registrationTypeSnapshot: 'FSSAI_REGISTRATION',
    registrationStatusSnapshot: 'fssai_submitted',
    issuedAt,
    expiresAt,
    status: spec.status,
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

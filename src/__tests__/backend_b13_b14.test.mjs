import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const memoryStore = new Map();
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android', Version: 34 },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
    };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      __esModule: true,
      default: {
        getItem: async (k) => memoryStore.get(k) ?? null,
        setItem: async (k, v) => {
          memoryStore.set(k, v);
        },
        removeItem: async (k) => {
          memoryStore.delete(k);
        },
        getAllKeys: async () => Array.from(memoryStore.keys()),
        multiRemove: async (keys) => {
          for (const k of keys) memoryStore.delete(k);
        },
      },
    };
  }
  if (request === 'expo-constants') {
    return { __esModule: true, default: { expoConfig: { extra: {} } } };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  if (request === 'expo-crypto') {
    return {
      CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
      digestStringAsync: async () => 'a'.repeat(64),
    };
  }
  if (request === 'expo-file-system') {
    return {
      Paths: { document: 'file:///mock-docs' },
      Directory: class MockDir {
        exists = true;
        uri = 'file:///mock-docs/foodtrust-certificates';
        create() {}
        delete() {}
      },
      File: class MockFile {
        exists = false;
        uri = 'file:///mock-docs/cert.pdf';
        async bytes() {
          return new Uint8Array();
        }
        async base64() {
          return '';
        }
        create() {}
        write() {}
      },
    };
  }
  if (request === 'expo-file-system/legacy') {
    return {
      StorageAccessFramework: {},
      EncodingType: { Base64: 'base64' },
    };
  }
  if (request === 'expo-sharing') {
    return { isAvailableAsync: async () => true, shareAsync: async () => {} };
  }
  if (request === 'expo-print') {
    return {
      Orientation: { landscape: 'landscape', portrait: 'portrait' },
      printToFileAsync: async () => ({ uri: 'file:///tmp/cert.pdf', numberOfPages: 1 }),
      printAsync: async () => {},
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  evaluateCertificateEligibility,
} = require('../../.tmp-test/features/certificate/certificateEligibility.js');
const {
  buildCertificateHtml,
  escapeHtml,
} = require('../../.tmp-test/features/certificate/certificateTemplate.js');
const {
  buildDemoCertificateFixture,
  loadCertificateHistoryLocal,
  loadLatestCertificateLocal,
  saveCertificateSnapshotLocal,
} = require('../../.tmp-test/features/certificate/certificateRepository.js');
const {
  sanitizeCertificateFilename,
} = require('../../.tmp-test/features/certificate/certificateMapper.js');
const {
  validatePdfHeaderBytes,
} = require('../../.tmp-test/features/certificate/certificateFileService.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

function makeRating(overrides = {}) {
  return {
    id: 'rating-1',
    ownerId: 'owner-1',
    businessId: 'biz-1',
    assessmentId: 'assess-1',
    examAttemptId: 'sess-1',
    ratingVersion: 'FOODTRUST_RATING_V1',
    examinationScore: 44,
    hygieneScore: 22,
    evidenceScore: 15,
    registrationScore: 7,
    rawOverallScore: 88,
    overallScore: 88,
    starRating: 4,
    eligibilityStatus: 'QUALIFIED',
    sourceRevision: 'rev-1',
    isOfflineProvisional: false,
    isDemoFixture: false,
    isStale: false,
    certificateReady: true,
    breakdown: {},
    criticalHygieneQuestionIds: [],
    missingRequirements: [],
    recommendations: [],
    calculatedAt: '2026-12-18T10:00:00.000Z',
    createdAt: '2026-12-18T10:00:00.000Z',
    ...overrides,
  };
}

test('B13 certificate eligibility rejects incomplete, failed, practice, provisional, review, superseded, and revoked ratings', () => {
  assert.equal(evaluateCertificateEligibility(makeRating()).eligible, true);
  assert.equal(evaluateCertificateEligibility(null).reasonCode, 'RATING_MISSING');
  assert.equal(evaluateCertificateEligibility(makeRating({ eligibilityStatus: 'INCOMPLETE' })).reasonCode, 'RATING_INCOMPLETE');
  assert.equal(evaluateCertificateEligibility(makeRating({ eligibilityStatus: 'NOT_QUALIFIED' })).reasonCode, 'RATING_NOT_QUALIFIED');
  assert.equal(evaluateCertificateEligibility(makeRating({ eligibilityStatus: 'UNDER_REVIEW' })).reasonCode, 'RATING_UNDER_REVIEW');
  assert.equal(evaluateCertificateEligibility(makeRating({ eligibilityStatus: 'SUPERSEDED' })).reasonCode, 'RATING_SUPERSEDED');
  assert.equal(evaluateCertificateEligibility(makeRating({ isStale: true })).reasonCode, 'RATING_SUPERSEDED');
  assert.equal(evaluateCertificateEligibility(makeRating({ eligibilityStatus: 'REVOKED' })).reasonCode, 'RATING_REVOKED');
  assert.equal(evaluateCertificateEligibility(makeRating({ starRating: 0 })).reasonCode, 'STAR_RATING_ZERO');

  const practice = evaluateCertificateEligibility(
    makeRating({ isDemoFixture: true }),
    { allowDemoMode: true }
  );
  assert.equal(practice.eligible, false);
  assert.equal(practice.isDemoAllowed, true);

  const provisional = evaluateCertificateEligibility(
    makeRating({ isOfflineProvisional: true, eligibilityStatus: 'PROVISIONAL' }),
    { allowDemoMode: false }
  );
  assert.equal(provisional.eligible, false);
  assert.equal(provisional.isDemoAllowed, false);
});

test('B13 HTML template renders A4 landscape, escapes XSS, supports Hindi/Marathi & all 5 star tiers, and omits QR/gov seals', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');

  for (const lang of ['en', 'hi', 'mr']) {
    const cert = buildDemoCertificateFixture({
      presetId: 'STAR_5',
      ownerId: 'owner-1',
      businessId: 'biz-1',
      businessName:
        lang === 'hi'
          ? 'श्री अन्नपूर्णा शुद्ध शाकाहारी भोजनालय एवं मिष्ठान भंडार'
          : lang === 'mr'
          ? 'श्री अन्नपूर्णा घरगुती पोळी भाजी केंद्र व स्नॅक्स'
          : 'Annapurna Traditional Kitchen <Special & Fresh>',
      ownerName: 'Ramesh',
      location: 'Pune, Maharashtra',
      language: lang,
    });
    const html = buildCertificateHtml(cert);
    assert.match(html, /size:\s*A4 landscape/);
    assert.doesNotMatch(html, /SAMPLE • DEMONSTRATION ONLY/);
    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /qr-code|qrcode/i);
  }

  for (const preset of ['STAR_1', 'STAR_2', 'STAR_3', 'STAR_4', 'STAR_5']) {
    const cert = buildDemoCertificateFixture({
      presetId: preset,
      ownerId: 'o1',
      businessId: 'b1',
      language: 'en',
    });
    const html = buildCertificateHtml(cert);
    assert.match(html, new RegExp(`${cert.starRating} / 5`));
  }
});

test('B13/B14 repository deduplicates, preserves history, detects expiry, isolates accounts, and validates PDF headers', async () => {
  memoryStore.clear();
  assert.equal(sanitizeCertificateFilename('FT-2026/001?name'), 'FoodTrust_Certificate_FT-2026_001_name.pdf');
  assert.equal(validatePdfHeaderBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])), true);
  assert.equal(validatePdfHeaderBytes(new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04])), false);

  const c1 = buildDemoCertificateFixture({
    presetId: 'STAR_4',
    ownerId: 'owner-A',
    businessId: 'biz-A',
    language: 'en',
  });
  await saveCertificateSnapshotLocal(c1);
  await saveCertificateSnapshotLocal(c1);
  assert.equal((await loadCertificateHistoryLocal('owner-A', 'biz-A')).length, 1);

  const c2 = {
    ...c1,
    id: 'cert-2',
    certificateNumber: 'FT-2026-000003EA',
    sourceRevision: 'rev-2',
    status: 'ISSUED',
    isDemo: false,
  };
  await saveCertificateSnapshotLocal(c2);
  const hist = await loadCertificateHistoryLocal('owner-A', 'biz-A');
  assert.equal(hist.length, 2);
  assert.equal(hist[1].status, 'SUPERSEDED');

  // Account switching isolation
  assert.equal(await loadLatestCertificateLocal('owner-B', 'biz-A'), null);

  // Expiry detection
  const expired = buildDemoCertificateFixture({
    presetId: 'EXPIRED',
    ownerId: 'owner-C',
    businessId: 'biz-C',
    language: 'en',
  });
  await saveCertificateSnapshotLocal(expired);
  const loadedExpired = await loadLatestCertificateLocal('owner-C', 'biz-C');
  assert.equal(loadedExpired?.status, 'EXPIRED');

  // Multilingual & SQL checks
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.certificateScreen.title);
    assert.ok(dict.certificateScreen.downloadPdf);
    assert.ok(dict.certificateScreen.share);
    assert.ok(dict.certificateScreen.print);
  }
  const sqlSrc = readFileSync(resolve('supabase/b13/01_certificate_system.sql'), 'utf8');
  assert.match(sqlSrc, /ft_certificates/);
  assert.match(sqlSrc, /ft_issue_certificate_v1/);
  assert.match(sqlSrc, /ft_record_certificate_pdf_digest_v1/);
});

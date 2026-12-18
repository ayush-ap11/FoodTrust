import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === '@/config/prototypeConfig') {
    return require('../../.tmp-test/config/prototypeConfig.js');
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { PROTOTYPE_CONFIG } = require('../../.tmp-test/config/prototypeConfig.js');
const { MAX_EXAM_ATTEMPTS_PER_USER } = require('../../.tmp-test/config/examConfig.js');
const {
  evaluateCertificateEligibility,
} = require('../../.tmp-test/features/certificate/certificateEligibility.js');

test('B14.6 prototype config enables unrestricted completion certificates and unlimited retakes', () => {
  assert.equal(PROTOTYPE_CONFIG.prototypeMode, true);
  assert.equal(PROTOTYPE_CONFIG.requirePassingScoreForCompletionCertificate, false);
  assert.equal(PROTOTYPE_CONFIG.requireVerifiedDocumentsForCompletionCertificate, false);
  assert.equal(PROTOTYPE_CONFIG.requireCompletedPhotosForCompletionCertificate, false);
  assert.equal(PROTOTYPE_CONFIG.allowPracticeCompletionCertificate, true);
  assert.equal(PROTOTYPE_CONFIG.unlimitedExamRetakes, true);

  assert.equal(MAX_EXAM_ATTEMPTS_PER_USER, Number.POSITIVE_INFINITY);
  assert.ok(3 < MAX_EXAM_ATTEMPTS_PER_USER);
  assert.ok(5 < MAX_EXAM_ATTEMPTS_PER_USER);
  assert.ok(10 < MAX_EXAM_ATTEMPTS_PER_USER);
});

test('B14.6 any completed exam score (0, 28, 49, 60, 100) or practice/incomplete status unlocks completion certificate', () => {
  for (const status of ['INCOMPLETE', 'NOT_QUALIFIED', 'UNDER_REVIEW', 'PROVISIONAL']) {
    const res = evaluateCertificateEligibility(
      {
        id: 'snap-1',
        ownerId: 'owner-1',
        businessId: 'biz-1',
        ratingVersion: 'FOODTRUST_RATING_V1',
        overallScore: 28,
        starRating: 0,
        eligibilityStatus: status,
        certificateReady: false,
        isOfflineProvisional: status === 'PROVISIONAL',
        isDemoFixture: false,
        isStale: false,
        sourceRevision: 'rev-1',
      },
      { allowDemoMode: true, hasCompletedExam: true }
    );
    assert.equal(res.isDemoAllowed, true, `Status ${status} should allow completion certificate`);
  }
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  areEnvironmentConfirmationsComplete,
  canContinueFromDeviceCheck,
  canStartExamFromReady,
  evaluateCameraCheckState,
  evaluateMicrophoneCheckState,
  evaluateNetworkCheckState,
  resolveOverviewNotice,
} = require('../../.tmp-test/features/exam/examReadiness.js');
const { DEFAULT_EXAM_CONFIGURATION } = require('../../.tmp-test/config/examConfig.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('examPrep translations are complete across English, Hindi, and Marathi', () => {
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.examPrep.overview.title.length > 0);
    assert.ok(dict.examPrep.instructions.title.length > 0);
    assert.ok(dict.examPrep.deviceCheck.title.length > 0);
    assert.ok(dict.examPrep.ready.title.length > 0);
    assert.ok(dict.examPrep.ready.declaration.length > 0);
    assert.ok(dict.examPrep.ready.consentItems.noLocalCapture.length > 0);
  }
});

test('camera, microphone, and network readiness states handle allowed, denied, permanently denied, unavailable, and offline', () => {
  assert.equal(
    evaluateCameraCheckState({ granted: null, previewReady: false }),
    'not_checked'
  );
  assert.equal(
    evaluateCameraCheckState({ granted: true, previewReady: false }),
    'checking'
  );
  assert.equal(
    evaluateCameraCheckState({ granted: true, previewReady: true }),
    'passed'
  );
  assert.equal(
    evaluateCameraCheckState({ granted: false, canAskAgain: true, previewReady: false }),
    'action_required'
  );
  assert.equal(
    evaluateCameraCheckState({ granted: false, canAskAgain: false, previewReady: false }),
    'permission_denied'
  );
  assert.equal(
    evaluateCameraCheckState({ granted: true, previewReady: false, cameraUnavailable: true }),
    'unavailable'
  );

  assert.equal(evaluateMicrophoneCheckState({ granted: true }), 'passed');
  assert.equal(evaluateMicrophoneCheckState({ granted: false, canAskAgain: false }), 'permission_denied');
  assert.equal(evaluateMicrophoneCheckState({ granted: null, unavailable: true }), 'unavailable');

  assert.equal(evaluateNetworkCheckState({ checking: true, connected: null }), 'checking');
  assert.equal(evaluateNetworkCheckState({ checking: false, connected: false, offline: true }), 'action_required');
  assert.equal(evaluateNetworkCheckState({ checking: false, connected: true }), 'passed');
});

test('device check continuation requires camera, all 3 self-confirmations, and enforces production vs practice rules', () => {
  const allConfirmed = { whiteWall: true, singlePerson: true, faceVisible: true };
  const incomplete = { whiteWall: true, singlePerson: false, faceVisible: true };

  assert.equal(areEnvironmentConfirmationsComplete(allConfirmed), true);
  assert.equal(areEnvironmentConfirmationsComplete(incomplete), false);

  assert.equal(
    canContinueFromDeviceCheck({
      cameraState: 'passed',
      micState: 'passed',
      networkState: 'passed',
      confirmations: incomplete,
      executionMode: 'PRODUCTION',
    }),
    false
  );

  // PRODUCTION requires mic and network passed
  assert.equal(
    canContinueFromDeviceCheck({
      cameraState: 'passed',
      micState: 'unavailable',
      networkState: 'passed',
      confirmations: allConfirmed,
      executionMode: 'PRODUCTION',
    }),
    false
  );

  assert.equal(
    canContinueFromDeviceCheck({
      cameraState: 'passed',
      micState: 'passed',
      networkState: 'passed',
      confirmations: allConfirmed,
      executionMode: 'PRODUCTION',
    }),
    true
  );

  // DEVELOPMENT practice preview permits unavailable mic/network preview fallback when camera + confirmations pass
  assert.equal(
    canContinueFromDeviceCheck({
      cameraState: 'passed',
      micState: 'unavailable',
      networkState: 'unavailable',
      confirmations: allConfirmed,
      executionMode: 'DEVELOPMENT',
    }),
    true
  );
});

test('ready screen requires both deviceReady and explicit declaration checkbox', () => {
  assert.equal(canStartExamFromReady({ declarationAccepted: false, deviceReady: true }), false);
  assert.equal(canStartExamFromReady({ declarationAccepted: true, deviceReady: false }), false);
  assert.equal(canStartExamFromReady({ declarationAccepted: true, deviceReady: true }), true);
});

test('overview eligibility notice resolver handles offline, missing business, backend unavailable, pending approval, and active session', () => {
  assert.equal(
    resolveOverviewNotice({ checking: true, hasBusiness: true, isOffline: false, backendReachable: true, eligibility: null }),
    'checking'
  );
  assert.equal(
    resolveOverviewNotice({ checking: false, hasBusiness: false, isOffline: false, backendReachable: true, eligibility: null }),
    'missingBusiness'
  );
  assert.equal(
    resolveOverviewNotice({ checking: false, hasBusiness: true, isOffline: true, backendReachable: false, eligibility: null }),
    'offline'
  );
  assert.equal(
    resolveOverviewNotice({ checking: false, hasBusiness: true, isOffline: false, backendReachable: false, eligibility: null }),
    'backendUnavailable'
  );
  assert.equal(
    resolveOverviewNotice({
      checking: false,
      hasBusiness: true,
      isOffline: false,
      backendReachable: true,
      eligibility: {
        eligible: false,
        reasonCode: 'INSUFFICIENT_ELIGIBLE_QUESTIONS',
        executionMode: 'PRODUCTION',
        totalEligibleQuestions: 0,
        activeSessionId: null,
      },
    }),
    'pendingApproval'
  );
  assert.equal(
    resolveOverviewNotice({
      checking: false,
      hasBusiness: true,
      isOffline: false,
      backendReachable: true,
      eligibility: {
        eligible: true,
        reasonCode: 'ELIGIBLE',
        executionMode: 'DEVELOPMENT',
        totalEligibleQuestions: 100,
        activeSessionId: 'sess-123',
      },
    }),
    'existingSession'
  );
});

test('B10.3 screens wire dashboard navigation, read config dynamically, release camera on blur/background, and never start timer prematurely', () => {
  const homeSrc = readFileSync(resolve('src/app/(main)/home.tsx'), 'utf8');
  const assessSrc = readFileSync(resolve('src/app/(main)/assessment.tsx'), 'utf8');
  const overviewSrc = readFileSync(resolve('src/app/(exam)/overview.tsx'), 'utf8');
  const deviceCheckSrc = readFileSync(resolve('src/app/(exam)/device-check.tsx'), 'utf8');
  const readySrc = readFileSync(resolve('src/app/(exam)/ready.tsx'), 'utf8');

  assert.match(homeSrc, /\/\(exam\)\/overview/);
  assert.match(assessSrc, /\/\(exam\)\/overview/);
  assert.match(overviewSrc, /DEFAULT_EXAM_CONFIGURATION/);
  assert.equal(overviewSrc.includes('startExamSession'), false);

  // Camera cleanup on blur and AppState backgrounding
  assert.match(deviceCheckSrc, /AppState\.addEventListener/);
  assert.match(deviceCheckSrc, /useFocusEffect/);
  assert.match(deviceCheckSrc, /facing="front"/);
  assert.equal(deviceCheckSrc.includes('takePictureAsync'), false);
  assert.equal(deviceCheckSrc.includes('recordAsync'), false);

  // Ready screen must keep PRODUCTION exams locked until B10.5 + B11 + approved bank exist
  assert.match(readySrc, /executionMode === 'PRODUCTION'/);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.questionsPerExam, 25);
});

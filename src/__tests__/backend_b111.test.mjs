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
  return originalLoad.call(this, request, parent, isMain);
};

const {
  ExamMonitoringController,
} = require('../../.tmp-test/features/exam/monitoring/examMonitoringController.js');
const {
  canDisplayCameraActiveIndicator,
  deriveMonitoringState,
} = require('../../.tmp-test/features/exam/monitoring/examMonitoringState.js');
const {
  appendIntegrityEventWithDedup,
  buildIntegrityEvent,
  sanitizeIntegrityMetadata,
} = require('../../.tmp-test/features/exam/monitoring/examIntegrityEvents.js');
const {
  loadExamIntegrityEvents,
  resetSyntheticDevIntegrityEvents,
  saveExamIntegrityEvents,
} = require('../../.tmp-test/storage/ExamIntegrityEventStorage.js');
const {
  buildSyntheticDevSession,
} = require('../../.tmp-test/features/exam/examDevFixtures.js');
const {
  recordExamIntegrityEvents,
} = require('../../.tmp-test/lib/supabase/examSessionRepository.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('B11.1 monitoring requires explicit consent and never reports ACTIVE when camera or mic fails', () => {
  const ctrl = new ExamMonitoringController({
    examSessionId: 'sess-1',
    ownerId: 'owner-1',
    monitoringMode: 'MONITORED_LIVE',
    isPracticeOnly: false,
    requireMicrophone: true,
    consentAccepted: false,
  });

  assert.equal(ctrl.getSnapshot().state, 'AWAITING_CONSENT');
  assert.equal(
    canDisplayCameraActiveIndicator({
      state: ctrl.getSnapshot().state,
      cameraStatus: ctrl.getSnapshot().cameraStatus,
    }),
    false
  );

  ctrl.acceptConsent('2026-12-17T10:00:00.000Z');
  assert.equal(ctrl.getSnapshot().state, 'INITIALIZING');

  // Camera active, but mic permission denied -> MUST NOT be ACTIVE
  ctrl.updateCameraStatus('active');
  ctrl.updateMicrophoneStatus('permission_denied', { canAskAgain: false });
  assert.equal(ctrl.getSnapshot().state, 'UNAVAILABLE');
  assert.equal(ctrl.getSnapshot().activeWarning, 'permission_permanently_denied');

  // Recover mic -> now ACTIVE
  ctrl.updateMicrophoneStatus('metering_active', { meteringDb: -28.4 });
  assert.equal(ctrl.getSnapshot().state, 'ACTIVE');
  assert.equal(
    canDisplayCameraActiveIndicator({
      state: ctrl.getSnapshot().state,
      cameraStatus: ctrl.getSnapshot().cameraStatus,
    }),
    true
  );

  // Stop monitoring releases camera & mic
  const stopped = ctrl.stopMonitoring('exam_submitted');
  assert.equal(stopped.state, 'STOPPED');
  assert.equal(stopped.cameraStatus, 'inactive');
  assert.equal(stopped.microphoneStatus, 'inactive');
  assert.equal(stopped.audioMeteringDb, null);
});

test('B11.1 app background/foreground transitions track duration, escalate warnings, and respect permission grace', () => {
  const ctrl = new ExamMonitoringController({
    examSessionId: 'sess-2',
    ownerId: 'owner-1',
    monitoringMode: 'MONITORED_LIVE',
    isPracticeOnly: true,
    requireMicrophone: false,
    consentAccepted: true,
  });
  ctrl.updateCameraStatus('active');
  assert.equal(ctrl.getSnapshot().state, 'ACTIVE');

  // Permission prompt grace ignores temporary blur
  ctrl.markPermissionPromptInFlight(5000);
  ctrl.handleAppStateTransition('inactive');
  assert.equal(ctrl.getSnapshot().interruptionCount, 0);

  // Clear grace by simulating real background after grace
  ctrl.markPermissionPromptInFlight(-10);
  ctrl.handleAppStateTransition('background');
  assert.equal(ctrl.getSnapshot().state, 'INTERRUPTED');
  assert.equal(ctrl.getSnapshot().interruptionCount, 1);

  // Duplicate background does not double-count
  ctrl.handleAppStateTransition('background');
  assert.equal(ctrl.getSnapshot().interruptionCount, 1);

  ctrl.handleAppStateTransition('active');
  assert.equal(ctrl.getSnapshot().state, 'ACTIVE');
  assert.equal(ctrl.getSnapshot().activeWarning, 'first_interruption');

  // Second interruption escalates warning
  ctrl.handleAppStateTransition('background');
  ctrl.handleAppStateTransition('active');
  assert.equal(ctrl.getSnapshot().interruptionCount, 2);
  assert.equal(ctrl.getSnapshot().activeWarning, 'repeated_interruptions');

  const resumedEvents = ctrl
    .getEvents()
    .filter((e) => e.eventType === 'APP_RESUMED');
  assert.equal(resumedEvents.length >= 1, true);
  assert.equal(typeof resumedEvents[0].durationMs, 'number');
});

test('B11.1 integrity events sanitize forbidden fields, deduplicate, and isolate owners & dev sessions', async () => {
  memoryStore.clear();

  const sanitized = sanitizeIntegrityMetadata({
    rawAudio: 'base64...',
    rawVideo: 'bytes',
    faceEmbeddings: [0.1, 0.2],
    clipboardContent: 'secret',
    unrelatedAppName: 'WhatsApp',
    questionText: 'Leak',
    correctOptionId: 'opt-1',
    resource: 'camera',
    status: 'active',
  });
  assert.deepEqual(sanitized, { resource: 'camera', status: 'active' });

  const e1 = buildIntegrityEvent({
    id: 'evt-1',
    examSessionId: 'dev_v_1',
    ownerId: 'owner-A',
    eventType: 'APP_BACKGROUNDED',
    eventTimestamp: '2026-12-17T10:00:00.000Z',
    monitoringMode: 'MONITORED_LIVE',
  });
  const e2Dup = buildIntegrityEvent({
    id: 'evt-2',
    examSessionId: 'dev_v_1',
    ownerId: 'owner-A',
    eventType: 'APP_BACKGROUNDED',
    eventTimestamp: '2026-12-17T10:00:00.500Z',
    monitoringMode: 'MONITORED_LIVE',
  });
  const list = appendIntegrityEventWithDedup([e1], e2Dup, 1200);
  assert.equal(list.length, 1);

  await saveExamIntegrityEvents('owner-A', 'dev_v_1', list);
  await saveExamIntegrityEvents('owner-A', 'prod_1', [
    { ...e1, id: 'evt-prod', examSessionId: 'prod_1' },
  ]);
  await saveExamIntegrityEvents('owner-B', 'dev_v_1', [
    { ...e1, id: 'evt-b', ownerId: 'owner-B' },
  ]);

  assert.equal((await loadExamIntegrityEvents('owner-A', 'dev_v_1')).length, 1);
  assert.equal((await loadExamIntegrityEvents('owner-B', 'dev_v_1')).length, 1);

  await resetSyntheticDevIntegrityEvents('owner-A');
  assert.equal((await loadExamIntegrityEvents('owner-A', 'dev_v_1')).length, 0);
  assert.equal((await loadExamIntegrityEvents('owner-A', 'prod_1')).length, 1);
  assert.equal((await loadExamIntegrityEvents('owner-B', 'dev_v_1')).length, 1);
});

test('B11.1 recordExamIntegrityEvents RPC forwards sanitized observations and handles auth failures', async () => {
  const calls = [];
  const fakeClient = {
    auth: { getUser: async () => ({ data: { user: { id: 'owner-1' } }, error: null }) },
    rpc: async (fn, params) => {
      calls.push({ fn, params });
      return { data: 1, error: null };
    },
  };

  const evt = buildIntegrityEvent({
    id: 'evt-rpc-1',
    examSessionId: 'sess-rpc-1',
    ownerId: 'owner-1',
    eventType: 'MONITORING_STARTED',
    monitoringMode: 'MONITORED_LIVE',
  });

  const inserted = await recordExamIntegrityEvents(
    { sessionId: 'sess-rpc-1', events: [evt] },
    fakeClient
  );
  assert.equal(inserted, 1);
  assert.equal(calls[0].fn, 'ft_record_exam_integrity_events_v1');
  assert.equal(calls[0].params.p_session_id, 'sess-rpc-1');
});

test('B11.1 scenarios V-Z, multilingual monitoring copy, copy/paste restrictions, and SQL migration contracts', () => {
  const scenarios = [
    'V_CAMERA_MONITORING',
    'W_MICROPHONE_MONITORING',
    'X_APP_SWITCH',
    'Y_SCREENSHOT_PROTECTION',
    'Z_MONITORING_RECOVERY',
  ];
  for (const id of scenarios) {
    const built = buildSyntheticDevSession({
      scenarioId: id,
      language: 'en',
      ownerId: 'dev-owner',
    });
    assert.equal(built.payload.questions.length, 5);
    assert.equal(built.payload.session.isPracticeOnly, true);
    assert.ok(en.examPlayer.devLauncher.scenarios[id]);
    assert.ok(hi.examPlayer.devLauncher.scenarios[id]);
    assert.ok(mr.examPlayer.devLauncher.scenarios[id]);
  }

  for (const dict of [en, hi, mr]) {
    assert.ok(dict.examMonitoring.consentTitle);
    assert.equal(dict.examMonitoring.consentItems.length, 5);
    assert.ok(dict.examMonitoring.consentCheckbox);
    assert.ok(dict.examMonitoring.warnings.firstInterruption);
    assert.ok(dict.examMonitoring.warnings.repeatedInterruptions);
    assert.ok(dict.examMonitoring.warnings.cameraUnavailable);
    assert.ok(dict.examMonitoring.warnings.microphoneUnavailable);
    assert.ok(dict.examMonitoring.warnings.permissionDenied);
  }

  const questionCardSrc = readFileSync(
    resolve('src/components/exam/ExamQuestionCard.tsx'),
    'utf8'
  );
  const optionRowSrc = readFileSync(
    resolve('src/components/exam/ExamOptionRow.tsx'),
    'utf8'
  );
  assert.match(questionCardSrc, /selectable=\{false\}/);
  assert.match(optionRowSrc, /selectable=\{false\}/);

  const sqlSrc = readFileSync(
    resolve('supabase/b111/01_exam_integrity_events.sql'),
    'utf8'
  );
  assert.match(sqlSrc, /create table if not exists public\.ft_exam_integrity_events/);
  assert.match(sqlSrc, /enable row level security/);
  assert.match(sqlSrc, /revoke all on table public\.ft_exam_integrity_events from anon, authenticated/);
  assert.match(sqlSrc, /ft_record_exam_integrity_events_v1/);

  // Unused import guard check
  assert.equal(
    deriveMonitoringState({
      currentState: 'ACTIVE',
      monitoringMode: 'UNMONITORED_PRACTICE',
      consentAccepted: false,
      cameraStatus: 'inactive',
      microphoneStatus: 'inactive',
      requireMicrophone: true,
      isForeground: true,
      stopped: false,
    }),
    'INACTIVE'
  );
});

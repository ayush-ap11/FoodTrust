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
  FaceDetectionStateMachine,
} = require('../../.tmp-test/features/exam/monitoring/faceDetectionStateMachine.js');
const {
  assessBackgroundSuitability,
  assessLightingQuality,
} = require('../../.tmp-test/features/exam/monitoring/backgroundAssessment.js');
const {
  buildSyntheticDevSession,
} = require('../../.tmp-test/features/exam/examDevFixtures.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

function makeObs(overrides = {}) {
  return {
    timestampMs: 1_000_000,
    faceCount: 1,
    primaryFace: { centerX: 0.5, centerY: 0.5, widthRatio: 0.34, heightRatio: 0.42 },
    backgroundSampleCount: 48,
    backgroundMeanLuma: 185,
    backgroundChromaSaturation: 10,
    backgroundLumaVariance: 320,
    frameMeanLuma: 155,
    frameOverexposedRatio: 0.02,
    frameLumaStdDev: 28,
    processingDurationMs: 14,
    source: 'DEVICE_OBSERVED',
    ...overrides,
  };
}

test('B11.2 single face detection and transient fluctuation smoothing', () => {
  const sm = new FaceDetectionStateMachine('AVAILABLE');
  sm.processObservation(makeObs({ timestampMs: 1000 }));
  assert.equal(sm.getSnapshot().state, 'ONE_FACE');
  assert.equal(sm.getSnapshot().activeGuidance, 'none');

  // Single transient zero-face frame (< 2s) must NOT trigger warning or event
  const evts = sm.processObservation(makeObs({ timestampMs: 1500, faceCount: 0, primaryFace: null }));
  assert.equal(evts.length, 0);
  assert.equal(sm.getSnapshot().state, 'ONE_FACE');
  assert.equal(sm.getSnapshot().activeGuidance, 'none');
});

test('B11.2 face absence 0-2s silent, 3s guidance, 10s prolonged event, and recovery', () => {
  const sm = new FaceDetectionStateMachine('AVAILABLE');
  sm.processObservation(makeObs({ timestampMs: 1000 }));

  // Absence starts
  assert.equal(
    sm.processObservation(makeObs({ timestampMs: 2000, faceCount: 0, primaryFace: null })).length,
    0
  );
  // 2s: still no warning
  assert.equal(
    sm.processObservation(makeObs({ timestampMs: 4000, faceCount: 0, primaryFace: null })).length,
    0
  );
  // 3s: guidance + FACE_ABSENCE_STARTED
  const at3s = sm.processObservation(
    makeObs({ timestampMs: 5000, faceCount: 0, primaryFace: null })
  );
  assert.equal(at3s.some((e) => e.eventType === 'FACE_ABSENCE_STARTED'), true);
  assert.equal(sm.getSnapshot().state, 'NO_FACE');
  assert.equal(sm.getSnapshot().activeGuidance, 'keep_face_visible');

  // 10s: FACE_ABSENCE_PROLONGED
  const at10s = sm.processObservation(
    makeObs({ timestampMs: 12000, faceCount: 0, primaryFace: null })
  );
  assert.equal(at10s.some((e) => e.eventType === 'FACE_ABSENCE_PROLONGED'), true);

  // Recovery after hold
  sm.processObservation(makeObs({ timestampMs: 13000, faceCount: 1 }));
  const rec = sm.processObservation(makeObs({ timestampMs: 14000, faceCount: 1 }));
  assert.equal(rec.some((e) => e.eventType === 'FACE_VISIBILITY_RESTORED'), true);
  assert.equal(sm.getSnapshot().state, 'ONE_FACE');
  assert.equal(sm.getSnapshot().activeGuidance, 'none');
});

test('B11.2 multiple faces detection: 2s warning, 5s deduplicated event, and resolution', () => {
  const sm = new FaceDetectionStateMachine('AVAILABLE');
  sm.processObservation(makeObs({ timestampMs: 1000 }));

  sm.processObservation(makeObs({ timestampMs: 2000, faceCount: 2 }));
  assert.equal(sm.getSnapshot().activeGuidance, 'none');

  // At 2s continuous
  const at2s = sm.processObservation(makeObs({ timestampMs: 4100, faceCount: 2 }));
  assert.equal(at2s.length, 0);
  assert.equal(sm.getSnapshot().state, 'MULTIPLE_FACES');
  assert.equal(sm.getSnapshot().activeGuidance, 'remain_alone');

  // At 5s continuous -> single MULTIPLE_FACES_DETECTED
  const at5s = sm.processObservation(makeObs({ timestampMs: 7100, faceCount: 2 }));
  assert.equal(at5s.filter((e) => e.eventType === 'MULTIPLE_FACES_DETECTED').length, 1);

  // Further frames do NOT duplicate MULTIPLE_FACES_DETECTED
  const at7s = sm.processObservation(makeObs({ timestampMs: 9000, faceCount: 2 }));
  assert.equal(at7s.length, 0);

  // Resolution
  sm.processObservation(makeObs({ timestampMs: 10000, faceCount: 1 }));
  const resolved = sm.processObservation(makeObs({ timestampMs: 11000, faceCount: 1 }));
  assert.equal(resolved.some((e) => e.eventType === 'MULTIPLE_FACES_RESOLVED'), true);
  assert.equal(sm.getSnapshot().state, 'ONE_FACE');
});

test('B11.2 face positioning guidance (too close, too far, off-center, partially visible)', () => {
  const sm = new FaceDetectionStateMachine('AVAILABLE');
  sm.processObservation(makeObs({ timestampMs: 1000, primaryFace: { centerX: 0.5, centerY: 0.5, widthRatio: 0.72, heightRatio: 0.75 } }));
  sm.processObservation(makeObs({ timestampMs: 2600, primaryFace: { centerX: 0.5, centerY: 0.5, widthRatio: 0.72, heightRatio: 0.75 } }));
  assert.equal(sm.getSnapshot().state, 'FACE_TOO_CLOSE');
  assert.equal(sm.getSnapshot().activeGuidance, 'move_back');

  sm.processObservation(makeObs({ timestampMs: 3000, primaryFace: { centerX: 0.5, centerY: 0.5, widthRatio: 0.11, heightRatio: 0.15 } }));
  sm.processObservation(makeObs({ timestampMs: 4600, primaryFace: { centerX: 0.5, centerY: 0.5, widthRatio: 0.11, heightRatio: 0.15 } }));
  assert.equal(sm.getSnapshot().state, 'FACE_TOO_FAR');
  assert.equal(sm.getSnapshot().activeGuidance, 'move_closer');

  sm.processObservation(makeObs({ timestampMs: 5000, primaryFace: { centerX: 0.18, centerY: 0.5, widthRatio: 0.30, heightRatio: 0.36 } }));
  sm.processObservation(makeObs({ timestampMs: 6600, primaryFace: { centerX: 0.18, centerY: 0.5, widthRatio: 0.30, heightRatio: 0.36 } }));
  assert.equal(sm.getSnapshot().state, 'FACE_PARTIALLY_VISIBLE');
  assert.equal(sm.getSnapshot().activeGuidance, 'center_face');
});

test('B11.2 conservative white background, uncertain, poor lighting, and camera obstruction', () => {
  const whiteObs = makeObs();
  assert.equal(assessBackgroundSuitability(whiteObs, assessLightingQuality(whiteObs)), 'SUITABLE');

  const colouredObs = makeObs({ backgroundChromaSaturation: 52 });
  assert.equal(
    assessBackgroundSuitability(colouredObs, assessLightingQuality(colouredObs)),
    'POSSIBLY_UNSUITABLE'
  );

  const insufficientObs = makeObs({ backgroundSampleCount: 10 });
  assert.equal(
    assessBackgroundSuitability(insufficientObs, assessLightingQuality(insufficientObs)),
    'INSUFFICIENT_BACKGROUND'
  );

  const dimBgObs = makeObs({ backgroundMeanLuma: 85 });
  assert.equal(
    assessBackgroundSuitability(dimBgObs, assessLightingQuality(dimBgObs)),
    'UNCERTAIN'
  );

  const darkObs = makeObs({ frameMeanLuma: 28, frameLumaStdDev: 14 });
  assert.equal(assessLightingQuality(darkObs), 'DARK');

  const obstructedObs = makeObs({ frameMeanLuma: 8, frameLumaStdDev: 2 });
  assert.equal(assessLightingQuality(obstructedObs), 'OBSTRUCTED');
});

test('B11.2 detector unavailability never fakes absence and FD01-FD10 scenarios & translations exist', () => {
  const sm = new FaceDetectionStateMachine('REQUIRES_DEVELOPMENT_BUILD');
  assert.equal(sm.getSnapshot().state, 'DETECTION_UNAVAILABLE');
  assert.equal(sm.getSnapshot().availability, 'REQUIRES_DEVELOPMENT_BUILD');

  const fdIds = [
    'FD01_SINGLE_CANDIDATE',
    'FD02_NO_FACE',
    'FD03_MULTIPLE_FACES',
    'FD04_FACE_POSITIONING',
    'FD05_WHITE_BACKGROUND',
    'FD06_COLOURED_BACKGROUND',
    'FD07_POOR_LIGHTING',
    'FD08_CAMERA_OBSTRUCTION',
    'FD09_APP_BACKGROUND_RECOVERY',
    'FD10_LONG_RUNNING_MONITORING',
  ];
  for (const id of fdIds) {
    const built = buildSyntheticDevSession({ scenarioId: id, language: 'en', ownerId: 'dev' });
    assert.equal(built.payload.session.isPracticeOnly, true);
    assert.ok(en.examPlayer.devLauncher.scenarios[id]);
    assert.ok(hi.examPlayer.devLauncher.scenarios[id]);
    assert.ok(mr.examPlayer.devLauncher.scenarios[id]);
  }

  for (const dict of [en, hi, mr]) {
    assert.ok(dict.examMonitoring.fdSectionTitle);
    assert.ok(dict.examMonitoring.faceGuidance.remainAlone);
    assert.ok(dict.examMonitoring.faceGuidance.keepFaceVisible);
    assert.ok(dict.examMonitoring.faceGuidance.sitWhiteWall);
    assert.ok(dict.examMonitoring.readinessStatuses.devBuildRequired);
  }

  const sqlSrc = readFileSync(
    resolve('supabase/b112/01_exam_face_integrity_events.sql'),
    'utf8'
  );
  assert.match(sqlSrc, /MULTIPLE_FACES_DETECTED/);
  assert.match(sqlSrc, /FACE_ABSENCE_PROLONGED/);
});

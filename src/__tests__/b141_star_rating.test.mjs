import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const memoryStore = new Map();
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android', Version: 34 },
      StyleSheet: { create: (s) => s },
      View: 'div',
      useWindowDimensions: () => ({ width: 390, height: 844 }),
      AppState: { addEventListener: () => ({ remove: () => {} }) },
    };
  }
  if (request === 'react-native-reanimated') {
    return {
      __esModule: true,
      default: { View: 'div' },
      useSharedValue: (v) => ({ value: v }),
      useAnimatedStyle: () => ({}),
      withDelay: (_d, v) => v,
      withSequence: (...args) => args[args.length - 1],
      withTiming: (v) => v,
    };
  }
  if (request === 'react-native-svg') {
    return {
      __esModule: true,
      default: 'svg',
      Path: 'path',
    };
  }
  if (request === 'expo-haptics') {
    return {
      NotificationFeedbackType: { Success: 'success' },
      notificationAsync: async () => {},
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
  if (request === '@/hooks/useReducedMotion' || request.endsWith('useReducedMotion')) {
    return { useReducedMotion: () => true };
  }
  if (request === '@/features/rating/ratingTypes') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const React = require('react');
const ReactDOMServer = require('react-dom/server');

const {
  calculateFoodTrustRating,
  computeStarRating,
} = require('../../.tmp-test/features/rating/ratingEngine.js');
const {
  getOrComputeLatestRating,
} = require('../../.tmp-test/features/rating/ratingService.js');
const {
  saveRatingSnapshotLocal,
} = require('../../.tmp-test/features/rating/ratingRepository.js');
const {
  normalizeStarCount,
  STAR_PALETTE,
  StarRatingRow,
} = require('../../.tmp-test/components/rating/StarRatingRow.js');
const {
  buildCertificateHtml,
} = require('../../.tmp-test/features/certificate/certificateTemplate.js');
const {
  buildDemoCertificateFixture,
} = require('../../.tmp-test/features/certificate/certificateRepository.js');

test('B14.1 exact score-to-star mapping for all requested boundary and mid-range scores', () => {
  const cases = [
    [0, 0],
    [49.99, 0],
    [50, 1],
    [59.99, 1],
    [60, 2],
    [69.99, 2],
    [70, 3],
    [79.99, 3],
    [80, 4],
    [84.5, 4],
    [89.99, 4],
    [90, 5],
    [95, 5],
    [100, 5],
  ];
  for (const [score, expected] of cases) {
    assert.equal(computeStarRating(score), expected, `Score ${score} should yield ${expected} stars`);
  }
});

test('B14.1 StarRatingRow renders exact filled and empty SVG star fills with reduced motion & remounting', () => {
  assert.equal(normalizeStarCount(null), 0);
  assert.equal(normalizeStarCount(undefined), 0);
  assert.equal(normalizeStarCount('4'), 4);
  assert.equal(normalizeStarCount(7), 5);

  for (const expectedFilled of [0, 1, 2, 3, 4, 5]) {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(StarRatingRow, {
        stars: expectedFilled,
        size: 42,
        animate: false,
        accessibilityLabel: `${expectedFilled} out of 5 stars`,
      })
    );
    const filledMatches = html.match(new RegExp(`fill="${STAR_PALETTE.filledFill}"`, 'g')) ?? [];
    const emptyMatches = html.match(new RegExp(`fill="${STAR_PALETTE.emptyFill}"`, 'g')) ?? [];
    assert.equal(filledMatches.length, expectedFilled);
    assert.equal(emptyMatches.length, 5 - expectedFilled);
  }
});

test('B14.1 incomplete and provisional ratings with valid numerical scores show indicative stars while keeping certificateReady false', async () => {
  memoryStore.clear();
  const snap = calculateFoodTrustRating({
    ownerId: 'owner-1',
    businessId: 'biz-1',
    assessmentId: 'assess-1',
    examResult: {
      id: 'res-1',
      ownerId: 'owner-1',
      businessId: 'biz-1',
      assessmentId: 'assess-1',
      examSessionId: 'sess-1',
      bankVersion: '2026.1.0-b101',
      markingConfigVersion: '1.0.0',
      executionMode: 'DEVELOPMENT',
      totalQuestions: 25,
      correctCount: 25,
      incorrectCount: 0,
      unansweredCount: 0,
      timedOutCount: 0,
      markedCount: 0,
      maximumMarks: 100,
      marksObtained: 100,
      percentage: 100,
      qualifyingPercentage: 60,
      performanceBand: 'EXCELLENT',
      qualificationStatus: 'QUALIFIED',
      startedAt: '2026-12-18T10:00:00.000Z',
      submittedAt: '2026-12-18T10:15:00.000Z',
      evaluatedAt: '2026-12-18T10:15:05.000Z',
      durationSeconds: 1200,
      evaluationStatus: 'EVALUATED',
      integrityStatus: 'PRACTICE_UNPROCTORED',
      isPracticeOnly: true,
      topicResults: [],
    },
    applicableQuestions: [],
    answers: {},
    premisesRequirements: [{ id: 'SHOP_EXTERIOR', level: 'required' }],
    requirementStates: {},
    photos: [],
    registration: null,
    documents: [],
    allowPracticeExam: true,
    isDemoFixture: true,
  });

  // 50.00 exam points, missing premises -> INCOMPLETE, but 50.00 -> 1 indicative star!
  assert.equal(snap.overallScore, 50);
  assert.equal(snap.eligibilityStatus, 'INCOMPLETE');
  assert.equal(snap.certificateReady, false);
  assert.equal(snap.starRating, 1);

  // Stale cached snapshot with starRating: 0 heals automatically on load
  await saveRatingSnapshotLocal({ ...snap, starRating: 0 });
  const healed = await getOrComputeLatestRating({
    ownerId: 'owner-1',
    businessId: 'biz-1',
    assessmentId: 'assess-1',
    examResult: {
      id: 'res-1',
      ownerId: 'owner-1',
      businessId: 'biz-1',
      assessmentId: 'assess-1',
      examSessionId: 'sess-1',
      bankVersion: '2026.1.0-b101',
      markingConfigVersion: '1.0.0',
      executionMode: 'DEVELOPMENT',
      totalQuestions: 25,
      correctCount: 25,
      incorrectCount: 0,
      unansweredCount: 0,
      timedOutCount: 0,
      markedCount: 0,
      maximumMarks: 100,
      marksObtained: 100,
      percentage: 100,
      qualifyingPercentage: 60,
      performanceBand: 'EXCELLENT',
      qualificationStatus: 'QUALIFIED',
      startedAt: '2026-12-18T10:00:00.000Z',
      submittedAt: '2026-12-18T10:15:00.000Z',
      evaluatedAt: '2026-12-18T10:15:05.000Z',
      durationSeconds: 1200,
      evaluationStatus: 'EVALUATED',
      integrityStatus: 'PRACTICE_UNPROCTORED',
      isPracticeOnly: true,
      topicResults: [],
    },
    applicableQuestions: [],
    answers: {},
    premisesRequirements: [{ id: 'SHOP_EXTERIOR', level: 'required' }],
    requirementStates: {},
    photos: [],
    registration: null,
    documents: [],
    allowPracticeExam: true,
    isDemoFixture: true,
  });
  assert.equal(healed.starRating, 1);
});

test('B14.1 certificate HTML renders exact filled and empty SVG stars for ratings 1 through 5', () => {
  for (const [preset, expectedStars] of [
    ['STAR_1', 1],
    ['STAR_2', 2],
    ['STAR_3', 3],
    ['STAR_4', 4],
    ['STAR_5', 5],
  ]) {
    const cert = buildDemoCertificateFixture({
      presetId: preset,
      ownerId: 'owner-1',
      businessId: 'biz-1',
      language: 'en',
    });
    const html = buildCertificateHtml(cert);
    const filled = html.match(/fill="#F5B301"/g) ?? [];
    const empty = html.match(/fill="#E8E8E8"/g) ?? [];
    assert.equal(filled.length, expectedStars);
    assert.equal(empty.length, 5 - expectedStars);
  }
});

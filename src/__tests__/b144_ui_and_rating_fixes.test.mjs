import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android', Version: 34 },
      StyleSheet: { create: (s) => s },
      View: 'div',
      useWindowDimensions: () => ({ width: 390, height: 844 }),
    };
  }
  if (request === 'react-native-svg') {
    return { __esModule: true, default: 'svg', Path: 'path' };
  }
  if (request === '@/features/rating/ratingTypes') return {};
  return originalLoad.call(this, request, parent, isMain);
};

const React = require('react');
const ReactDOMServer = require('react-dom/server');
const {
  computeIndicativeProgressStars,
  computeStarRating,
} = require('../../.tmp-test/features/rating/ratingEngine.js');
const {
  STAR_PALETTE,
  StarRatingRow,
} = require('../../.tmp-test/components/rating/StarRatingRow.js');

test('B14.4 indicative progress scale maps 49.12 to 3 stars while preserving B12 finalized thresholds', () => {
  assert.equal(computeIndicativeProgressStars(0), 0);
  assert.equal(computeIndicativeProgressStars(15), 1);
  assert.equal(computeIndicativeProgressStars(35), 2);
  assert.equal(computeIndicativeProgressStars(49.12), 3);
  assert.equal(computeIndicativeProgressStars(60), 3);
  assert.equal(computeIndicativeProgressStars(75), 4);
  assert.equal(computeIndicativeProgressStars(95), 5);

  // Finalized B12 thresholds remain unchanged
  assert.equal(computeStarRating(49.12), 0);
  assert.equal(computeStarRating(50), 1);
  assert.equal(computeStarRating(90), 5);
});

test('B14.4 StarRatingRow renders #F5B301 filled and #FFFFFF empty stars', () => {
  const html = ReactDOMServer.renderToStaticMarkup(
    React.createElement(StarRatingRow, {
      stars: 3,
      size: 42,
      gap: 8,
      accessibilityLabel: '3 out of 5 stars',
    })
  );
  assert.equal((html.match(new RegExp(`fill="${STAR_PALETTE.filledFill}"`, 'g')) ?? []).length, 3);
  assert.equal((html.match(new RegExp(`fill="${STAR_PALETTE.emptyFill}"`, 'g')) ?? []).length, 2);
  assert.equal(STAR_PALETTE.filledFill, '#F5B301');
  assert.equal(STAR_PALETTE.emptyFill, '#FFFFFF');
  assert.equal(STAR_PALETTE.emptyStroke, '#C9D0CC');
});

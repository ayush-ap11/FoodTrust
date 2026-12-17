import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  EXPERIENCE_RANGE_IDS,
  SLIDER_STOP_COUNT,
  SLIDER_THUMB_SIZE,
  getDragPosition,
  getIndexFromPosition,
  getIndexFromTap,
  getSnappedPosition,
  getStepWidth,
  getUsableWidth,
} = require('../../.tmp-test/components/onboarding/experienceSliderMath.js');

const USABLE_WIDTHS = [220, 260, 300, 340];

test('all 5 stops map accurately at 0%, 25%, 50%, 75%, 100% across 220, 260, 300, 340dp usable widths', () => {
  for (const usable of USABLE_WIDTHS) {
    const containerWidth = usable + SLIDER_THUMB_SIZE;
    assert.equal(getUsableWidth(containerWidth, SLIDER_THUMB_SIZE), usable);

    const percentages = [0, 0.25, 0.5, 0.75, 1];
    percentages.forEach((pct, expectedIdx) => {
      const pos = usable * pct;
      assert.equal(
        getIndexFromPosition(pos, usable, SLIDER_STOP_COUNT),
        expectedIdx,
        `position ${pct * 100}% at usableWidth=${usable} should select ${expectedIdx}`
      );

      // Tap at thumb center corresponding to pct (inside horizontally padded container)
      const localTouchX = SLIDER_THUMB_SIZE / 2 + pos;
      assert.equal(
        getIndexFromTap(localTouchX, containerWidth, SLIDER_THUMB_SIZE, SLIDER_STOP_COUNT),
        expectedIdx,
        `tap at ${pct * 100}% at containerWidth=${containerWidth} should select ${expectedIdx}`
      );
    });
  }
});

test('dragging between indices (0->2, 4->2, 2->1, 2->3) snaps accurately', () => {
  const usable = 280;
  const step = getStepWidth(usable, SLIDER_STOP_COUNT); // 70

  // Drag 0 -> 2
  const start0 = getSnappedPosition(0, usable);
  const pos0to2 = getDragPosition(start0, step * 2, usable);
  assert.equal(getIndexFromPosition(pos0to2, usable), 2);

  // Drag 4 -> 2
  const start4 = getSnappedPosition(4, usable);
  const pos4to2 = getDragPosition(start4, -step * 2, usable);
  assert.equal(getIndexFromPosition(pos4to2, usable), 2);

  // Drag 2 -> 1
  const start2 = getSnappedPosition(2, usable);
  const pos2to1 = getDragPosition(start2, -step, usable);
  assert.equal(getIndexFromPosition(pos2to1, usable), 1);

  // Drag 2 -> 3
  const pos2to3 = getDragPosition(start2, step, usable);
  assert.equal(getIndexFromPosition(pos2to3, usable), 3);
});

test('repeated cumulative gestureState.dx events do not compound exponentially', () => {
  const usable = 260;
  const step = getStepWidth(usable, SLIDER_STOP_COUNT); // 65
  const dragStart = getSnappedPosition(0, usable); // 0

  // Simulate multiple move events with cumulative dx from gesture start
  let pos = getDragPosition(dragStart, 30, usable);
  pos = getDragPosition(dragStart, 65, usable);
  pos = getDragPosition(dragStart, 128, usable); // ~2 * 65 = index 2
  assert.equal(pos, 128);
  assert.equal(getIndexFromPosition(pos, usable), 2);
  assert.equal(getSnappedPosition(2, usable), step * 2);
});

test('negative, excessive, and zero-width coordinates are safely clamped', () => {
  assert.equal(getUsableWidth(0), 0);
  assert.equal(getUsableWidth(20), 0);
  assert.equal(getIndexFromTap(50, 0), 0);
  assert.equal(getDragPosition(0, 100, 0), 0);

  const usable = 300;
  assert.equal(getDragPosition(50, -999, usable), 0);
  assert.equal(getIndexFromPosition(-50, usable), 0);
  assert.equal(getDragPosition(150, 999, usable), usable);
  assert.equal(getIndexFromPosition(999, usable), 4);
  assert.equal(getIndexFromTap(-20, usable + SLIDER_THUMB_SIZE), 0);
  assert.equal(getIndexFromTap(999, usable + SLIDER_THUMB_SIZE), 4);
});

test('restoring saved ranges and updating layout widths recalculates thumb positions accurately', () => {
  EXPERIENCE_RANGE_IDS.forEach((id, idx) => {
    const pos220 = getSnappedPosition(idx, 220);
    const pos340 = getSnappedPosition(idx, 340);
    assert.equal(getIndexFromPosition(pos220, 220), idx, `restore ${id} at 220`);
    assert.equal(getIndexFromPosition(pos340, 340), idx, `restore ${id} at 340`);
    if (idx > 0) {
      assert.ok(pos340 > pos220, 'thumb position scales with wider container layout');
    }
  });
});

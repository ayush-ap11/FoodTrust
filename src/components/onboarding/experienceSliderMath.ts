import type { ExperienceRange } from '@/types/profile';

export const EXPERIENCE_RANGE_IDS: readonly ExperienceRange[] = [
  'lt_1',
  '1_3',
  '3_5',
  '5_10',
  'gt_10',
];

export const SLIDER_STOP_COUNT = EXPERIENCE_RANGE_IDS.length; // 5
export const SLIDER_THUMB_SIZE = 28;

export function clamp(value: number, min: number, max: number): number {
  if (max <= min) return min;
  return Math.min(max, Math.max(min, value));
}

export function getUsableWidth(
  containerWidth: number,
  thumbSize: number = SLIDER_THUMB_SIZE
): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 0;
  return Math.max(0, containerWidth - thumbSize);
}

export function getStepWidth(
  usableWidth: number,
  stopCount: number = SLIDER_STOP_COUNT
): number {
  if (!Number.isFinite(usableWidth) || usableWidth <= 0 || stopCount <= 1) {
    return 0;
  }
  return usableWidth / (stopCount - 1);
}

export function getSnappedPosition(
  index: number,
  usableWidth: number,
  stopCount: number = SLIDER_STOP_COUNT
): number {
  const stepWidth = getStepWidth(usableWidth, stopCount);
  if (stepWidth <= 0) return 0;
  const clampedIdx = clamp(Math.round(index), 0, stopCount - 1);
  return clampedIdx * stepWidth;
}

export function getIndexFromPosition(
  position: number,
  usableWidth: number,
  stopCount: number = SLIDER_STOP_COUNT
): number {
  const stepWidth = getStepWidth(usableWidth, stopCount);
  if (stepWidth <= 0) return 0;
  const clampedPos = clamp(position, 0, usableWidth);
  return clamp(Math.round(clampedPos / stepWidth), 0, stopCount - 1);
}

export function getIndexFromTap(
  localTouchX: number,
  containerWidth: number,
  thumbSize: number = SLIDER_THUMB_SIZE,
  stopCount: number = SLIDER_STOP_COUNT
): number {
  const usableWidth = getUsableWidth(containerWidth, thumbSize);
  if (usableWidth <= 0) return 0;
  const thumbRadius = thumbSize / 2;
  const localPos = clamp(localTouchX - thumbRadius, 0, usableWidth);
  return getIndexFromPosition(localPos, usableWidth, stopCount);
}

export function getDragPosition(
  dragStartPosition: number,
  translationX: number,
  usableWidth: number
): number {
  if (usableWidth <= 0) return 0;
  return clamp(dragStartPosition + translationX, 0, usableWidth);
}

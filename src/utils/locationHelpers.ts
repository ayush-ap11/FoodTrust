import type { LocationAccuracyTier } from '../types/premises';

export const LOCATION_ACCURACY_THRESHOLDS = {
  goodMaxMeters: 20,
  moderateMaxMeters: 50,
} as const;

export const DEFAULT_LOCATION_STALE_MS = 2 * 60 * 1000; // 2 minutes

/**
 * Classifies reported horizontal GPS accuracy in metres into internal product tiers.
 * Not an official regulatory threshold.
 */
export function classifyLocationAccuracy(
  accuracyMeters: number | null | undefined
): LocationAccuracyTier {
  if (
    typeof accuracyMeters !== 'number' ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 0
  ) {
    return 'unknown';
  }
  if (accuracyMeters <= LOCATION_ACCURACY_THRESHOLDS.goodMaxMeters) {
    return 'good';
  }
  if (accuracyMeters <= LOCATION_ACCURACY_THRESHOLDS.moderateMaxMeters) {
    return 'moderate';
  }
  return 'low';
}

export function isStaleLocationSample(
  locationTimestampMs: number | null | undefined,
  nowMs = Date.now(),
  maxAgeMs = DEFAULT_LOCATION_STALE_MS
): boolean {
  if (typeof locationTimestampMs !== 'number' || !Number.isFinite(locationTimestampMs)) {
    return true;
  }
  return nowMs - locationTimestampMs > maxAgeMs;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Formats a UTC ISO timestamp in Asia/Kolkata (IST) 12-hour format:
 * e.g., "15 Dec 2026 · 6:42 PM IST".
 */
export function formatIstDateTime(utcIso: string): {
  dateText: string;
  timeText: string;
  combined: string;
} {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return { dateText: '—', timeText: '—', combined: '—' };
  }

  // Shift UTC ms by +05:30 (330 minutes) so formatting works deterministically
  // across all JS engines regardless of ICU timezone tables.
  const istMs = date.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);

  const day = ist.getUTCDate();
  const month = SHORT_MONTHS[ist.getUTCMonth()] ?? 'Jan';
  const year = ist.getUTCFullYear();

  const hours24 = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  const dateText = `${day} ${month} ${year}`;
  const timeText = `${hours12}:${minutes} ${period} IST`;

  return {
    dateText,
    timeText,
    combined: `${dateText} · ${timeText}`,
  };
}

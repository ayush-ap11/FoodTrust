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

export const DEFAULT_BUSINESS_DISTANCE_THRESHOLD_METERS = 500;

export function isValidGpsCoordinatePair(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): boolean {
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return false;
  }
  if (latitude === 0 && longitude === 0) return false;
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

/**
 * Computes approximate great-circle distance in metres using the Haversine formula.
 */
export function computeHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export interface BusinessLocationContext {
  distanceMeters: number | null;
  withinConfiguredRange: boolean | null;
  isMobileVendor: boolean;
  thresholdMeters: number;
  note: 'fixed_within_range' | 'fixed_outside_range' | 'mobile_vendor_exempt' | 'unavailable';
}

/**
 * Contextual distance comparison between business coordinates and photo capture coordinates.
 * Never rejects photographs or deducts rating points.
 */
export function evaluateBusinessLocationContext(params: {
  captureLatitude: number | null | undefined;
  captureLongitude: number | null | undefined;
  businessLatitude?: number | null | undefined;
  businessLongitude?: number | null | undefined;
  establishmentType?: string | null | undefined;
  thresholdMeters?: number;
}): BusinessLocationContext {
  const thresholdMeters =
    params.thresholdMeters ?? DEFAULT_BUSINESS_DISTANCE_THRESHOLD_METERS;
  const isMobileVendor =
    params.establishmentType === 'mobile_cart' ||
    params.establishmentType === 'food_truck' ||
    params.establishmentType === 'temporary_stall';

  if (
    !isValidGpsCoordinatePair(params.captureLatitude, params.captureLongitude) ||
    !isValidGpsCoordinatePair(params.businessLatitude, params.businessLongitude)
  ) {
    return {
      distanceMeters: null,
      withinConfiguredRange: null,
      isMobileVendor,
      thresholdMeters,
      note: 'unavailable',
    };
  }

  const distanceMeters = computeHaversineDistanceMeters(
    params.businessLatitude as number,
    params.businessLongitude as number,
    params.captureLatitude as number,
    params.captureLongitude as number
  );

  if (isMobileVendor) {
    return {
      distanceMeters,
      withinConfiguredRange: null,
      isMobileVendor: true,
      thresholdMeters,
      note: 'mobile_vendor_exempt',
    };
  }

  const within = distanceMeters <= thresholdMeters;
  return {
    distanceMeters,
    withinConfiguredRange: within,
    isMobileVendor: false,
    thresholdMeters,
    note: within ? 'fixed_within_range' : 'fixed_outside_range',
  };
}

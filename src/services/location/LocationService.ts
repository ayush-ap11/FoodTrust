import * as Location from 'expo-location';
import type {
  LocationAccuracyTier,
  LocationPrecision,
  LocationStatus,
} from '../../types/premises';
import { classifyLocationAccuracy, isStaleLocationSample } from '../../utils/locationHelpers';

export interface CapturedLocationResult {
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  locationCapturedAtUtc: string | null;
  locationStatus: LocationStatus;
  locationPrecision: LocationPrecision;
  locationAccuracyTier: LocationAccuracyTier;
  isStaleLocation: boolean;
}

export interface LocationPermissionSnapshot {
  granted: boolean;
  canAskAgain: boolean;
  servicesEnabled: boolean;
}

export interface LocationProvider {
  getPermissionState(): Promise<LocationPermissionSnapshot>;
  requestPermission(): Promise<LocationPermissionSnapshot>;
  getCurrentFix(timeoutMs?: number): Promise<CapturedLocationResult>;
}

const DEFAULT_GPS_TIMEOUT_MS = 8000;

function unavailableResult(status: LocationStatus): CapturedLocationResult {
  return {
    latitude: null,
    longitude: null,
    accuracyMeters: null,
    locationCapturedAtUtc: null,
    locationStatus: status,
    locationPrecision: 'unknown',
    locationAccuracyTier: 'unknown',
    isStaleLocation: false,
  };
}

export class ExpoLocationService implements LocationProvider {
  public async getPermissionState(): Promise<LocationPermissionSnapshot> {
    const [perm, servicesEnabled] = await Promise.all([
      Location.getForegroundPermissionsAsync(),
      Location.hasServicesEnabledAsync().catch(() => false),
    ]);
    return {
      granted: perm.granted,
      canAskAgain: perm.canAskAgain,
      servicesEnabled,
    };
  }

  public async requestPermission(): Promise<LocationPermissionSnapshot> {
    const perm = await Location.requestForegroundPermissionsAsync();
    const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => false);
    return {
      granted: perm.granted,
      canAskAgain: perm.canAskAgain,
      servicesEnabled,
    };
  }

  public async getCurrentFix(
    timeoutMs = DEFAULT_GPS_TIMEOUT_MS
  ): Promise<CapturedLocationResult> {
    const state = await this.getPermissionState();
    if (!state.granted) {
      return unavailableResult('permission_denied');
    }
    if (!state.servicesEnabled) {
      return unavailableResult('gps_disabled');
    }

    try {
      const timeoutPromise = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), timeoutMs)
      );

      const fixPromise = Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const pos = await Promise.race([fixPromise, timeoutPromise]);
      if (!pos) {
        return unavailableResult('timeout');
      }

      const acc = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null;
      const tier = classifyLocationAccuracy(acc);
      const stale = isStaleLocationSample(pos.timestamp);
      const precision: LocationPrecision =
        acc !== null && acc <= 50 ? 'precise' : acc !== null ? 'approximate' : 'unknown';

      return {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracyMeters: acc,
        locationCapturedAtUtc: new Date(pos.timestamp || Date.now()).toISOString(),
        locationStatus: 'captured',
        locationPrecision: precision,
        locationAccuracyTier: tier,
        isStaleLocation: stale,
      };
    } catch {
      return unavailableResult('unavailable');
    }
  }
}

export const locationService = new ExpoLocationService();

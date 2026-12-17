import { INDIAN_STATES_AND_UTS } from '../constants/indianStates';
import type { BusinessAddressData } from '../types/profile';
import { normalizeDevanagariDigits } from './timeFormat';

export interface PostalSuggestion {
  pinCode: string;
  district: string;
  stateOrUt: string;
  localities: string[];
}

export interface PostalLookupService {
  isAvailable(): boolean;
  lookup(pinCode: string, signal?: AbortSignal): Promise<PostalSuggestion | null>;
}

/**
 * Default offline-safe PostalLookupService: gracefully unavailable without
 * faking postal responses or calling unapproved external endpoints.
 */
export const offlinePostalLookupService: PostalLookupService = {
  isAvailable: () => false,
  lookup: async () => null,
};

/**
 * Formats a BusinessAddressData into a clean single-line or multi-part string,
 * skipping empty optional fields and avoiding duplicate adjacent locality/city names.
 */
export function formatBusinessAddress(address: BusinessAddressData): string {
  const rawParts = [
    address.shopOrStallNumber.trim(),
    address.streetOrLocality.trim(),
    address.landmark.trim(),
    address.cityOrVillage.trim(),
    address.district.trim(),
    address.stateOrUt.trim(),
  ].filter((p) => p.length > 0);

  // Deduplicate adjacent identical parts (case-insensitive)
  const deduped: string[] = [];
  for (const part of rawParts) {
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.toLowerCase() !== part.toLowerCase()) {
      deduped.push(part);
    }
  }

  const base = deduped.join(', ');
  const pin = normalizeDevanagariDigits(address.pinCode).slice(0, 6);
  if (pin.length === 6) {
    return base ? `${base} - ${pin}` : pin;
  }
  return base;
}

export interface ReverseGeocodeRaw {
  isoCountryCode?: string | null;
  name?: string | null;
  street?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
}

export interface ParsedLocationSuggestion {
  isOutsideIndia: boolean;
  addressPatch: Partial<BusinessAddressData>;
}

export function matchIndianStateName(rawRegion: string | null | undefined): string {
  if (!rawRegion) return '';
  const needle = rawRegion.trim().toLowerCase();
  if (!needle) return '';
  const exact = INDIAN_STATES_AND_UTS.find(
    (s) => s.name.toLowerCase() === needle || s.code.toLowerCase() === needle
  );
  if (exact) return exact.name;
  const partial = INDIAN_STATES_AND_UTS.find(
    (s) => s.name.toLowerCase().includes(needle) || needle.includes(s.name.toLowerCase())
  );
  return partial ? partial.name : '';
}

export function parseIndianLocationSuggestion(
  raw: ReverseGeocodeRaw | null | undefined
): ParsedLocationSuggestion {
  if (!raw) {
    return { isOutsideIndia: false, addressPatch: {} };
  }

  const country = raw.isoCountryCode?.trim().toUpperCase();
  if (country && country !== 'IN') {
    return { isOutsideIndia: true, addressPatch: {} };
  }

  const streetParts = [raw.street?.trim(), raw.name?.trim()].filter(
    (x): x is string => Boolean(x && x.length > 1)
  );
  const streetOrLocality = Array.from(new Set(streetParts)).join(', ').slice(0, 120);
  const cityOrVillage = (raw.city ?? raw.subregion ?? '').trim().slice(0, 80);
  const district = (raw.district ?? raw.subregion ?? raw.city ?? '').trim().slice(0, 80);
  const stateOrUt = matchIndianStateName(raw.region);
  const pinDigits = normalizeDevanagariDigits(raw.postalCode ?? '').slice(0, 6);
  const pinCode = /^[1-9][0-9]{5}$/.test(pinDigits) ? pinDigits : '';

  const addressPatch: Partial<BusinessAddressData> = {};
  if (streetOrLocality) addressPatch.streetOrLocality = streetOrLocality;
  if (cityOrVillage) addressPatch.cityOrVillage = cityOrVillage;
  if (district) addressPatch.district = district;
  if (stateOrUt) addressPatch.stateOrUt = stateOrUt;
  if (pinCode) addressPatch.pinCode = pinCode;

  return { isOutsideIndia: false, addressPatch };
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FoodTrustProfile } from '../types/profile';
import type { RegistrationRecord } from '../types/registration';
import { REGISTRATION_STORAGE_KEY } from './keys';

export const REGISTRATION_SCHEMA_VERSION = 1;

export function createEmptyRegistrationRecord(
  profile?: FoodTrustProfile | null
): RegistrationRecord {
  const profileId = profile?.id ?? 'default';
  const businessId = profile?.id ?? 'default';
  const addressParts = profile
    ? [
        profile.address.shopOrStallNumber,
        profile.address.streetOrLocality,
        profile.address.landmark,
        profile.address.cityOrVillage,
        profile.address.district,
        profile.address.stateOrUt,
        profile.address.pinCode,
      ]
        .filter((s) => Boolean(s && s.trim()))
        .join(', ')
    : '';

  return {
    schemaVersion: REGISTRATION_SCHEMA_VERSION,
    profileId,
    businessId,
    registrationType: '',
    verificationStatus: 'NOT_PROVIDED',
    fssai: {
      fssaiNumber: '',
      registeredBusinessName: profile?.business.businessName ?? '',
      registeredPremisesAddress: addressParts,
      licenceCategory: '',
      issueDate: '',
      validityType: 'unknown',
      validityDate: '',
      officialStatus: 'unknown',
      documentId: null,
    },
    streetVendor: {
      covNumber: '',
      issuingAuthority: '',
      localAuthorityName: profile?.address.cityOrVillage ?? '',
      townVendingCommittee: '',
      issuingState: profile?.address.stateOrUt ?? '',
      issueDate: '',
      documentId: null,
    },
    applicationPending: {
      applicationRefNumber: '',
      applicationDate: '',
      applicationCategory: '',
      documentId: null,
    },
    fostacTraining: {
      wantsToAddCertificate: null,
      holderName: profile?.owner.fullName ?? '',
      certificateNumber: '',
      trainingProgramme: '',
      issuingOrganisation: '',
      completionDate: '',
      validityDate: '',
      documentId: null,
    },
    accuracyConfirmed: false,
    lastStep: 'registration-status',
    updatedAt: new Date().toISOString(),
    completedAt: null,
  };
}

export function sanitizeRegistrationRecord(
  raw: unknown,
  profile?: FoodTrustProfile | null
): RegistrationRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<RegistrationRecord>;
  const base = createEmptyRegistrationRecord(profile);

  return {
    ...base,
    ...obj,
    schemaVersion: REGISTRATION_SCHEMA_VERSION,
    fssai: { ...base.fssai, ...(obj.fssai ?? {}) },
    streetVendor: { ...base.streetVendor, ...(obj.streetVendor ?? {}) },
    applicationPending: {
      ...base.applicationPending,
      ...(obj.applicationPending ?? {}),
    },
    fostacTraining: { ...base.fostacTraining, ...(obj.fostacTraining ?? {}) },
  };
}

export class LocalRegistrationRepository {
  public async getRegistration(
    profile?: FoodTrustProfile | null
  ): Promise<RegistrationRecord | null> {
    try {
      const raw = await AsyncStorage.getItem(REGISTRATION_STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const map = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      const key = profile?.id ?? 'default';
      return sanitizeRegistrationRecord(map[key], profile);
    } catch {
      return null;
    }
  }

  public async saveRegistration(record: RegistrationRecord): Promise<RegistrationRecord> {
    let map: Record<string, RegistrationRecord> = {};
    try {
      const raw = await AsyncStorage.getItem(REGISTRATION_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          map = parsed as Record<string, RegistrationRecord>;
        }
      }
    } catch {
      map = {};
    }

    const updated: RegistrationRecord = {
      ...record,
      schemaVersion: REGISTRATION_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    map[record.profileId] = updated;
    await AsyncStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(map));
    return updated;
  }

  public async deleteRegistration(profileId: string): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(REGISTRATION_STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const map = parsed as Record<string, RegistrationRecord>;
      delete map[profileId];
      await AsyncStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const registrationRepository = new LocalRegistrationRepository();

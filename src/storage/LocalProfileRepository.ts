import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { FoodTrustProfile, LanguageCode, OnboardingDraft } from '../types/profile';
import {
  CURRENT_SCHEMA_VERSION,
  DRAFT_STORAGE_KEY,
  LANGUAGE_STORAGE_KEY,
  LEGACY_V1_PROFILE_KEY,
  MIGRATION_FLAG_KEY,
  PROFILE_STORAGE_KEY,
} from './keys';
import {
  isLegacyV1Profile,
  migrateLegacyV1ToDraft,
  sanitizeProfile,
} from './migration';
import type { ProfileRepository } from './ProfileRepository';

export class LocalProfileRepository implements ProfileRepository {
  private isSaving = false;

  public async getLanguage(): Promise<LanguageCode | null> {
    try {
      const value = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (value === 'en' || value === 'hi' || value === 'mr') {
        return value;
      }
      return null;
    } catch {
      return null;
    }
  }

  public async saveLanguage(language: LanguageCode): Promise<void> {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }

  public async getSavedProfile(): Promise<FoodTrustProfile | null> {
    try {
      const raw = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const lang = (await this.getLanguage()) ?? 'en';
      return sanitizeProfile(parsed, lang);
    } catch {
      return null;
    }
  }

  public async saveProfile(profile: FoodTrustProfile): Promise<FoodTrustProfile> {
    if (this.isSaving) {
      throw new Error('Save already in progress');
    }
    this.isSaving = true;
    try {
      const now = new Date().toISOString();
      const record: FoodTrustProfile = {
        ...profile,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        isCompleted: true,
        updatedAt: now,
        createdAt: profile.createdAt || now,
      };
      await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(record));
      await AsyncStorage.removeItem(DRAFT_STORAGE_KEY);
      return record;
    } finally {
      this.isSaving = false;
    }
  }

  public async deleteAllProfileData(): Promise<void> {
    const existing = await this.getSavedProfile();
    await AsyncStorage.multiRemove([
      PROFILE_STORAGE_KEY,
      DRAFT_STORAGE_KEY,
    ]);
    if (existing?.id) {
      const { documentRepository } = await import('./LocalDocumentRepository');
      const { registrationRepository } = await import('./LocalRegistrationRepository');
      const { photoEvidenceRepository, premisesAssessmentRepository } = await import(
        './LocalPhotoEvidenceRepository'
      );
      const { assessmentRepository } = await import(
        '../features/assessment/services/assessmentRepository'
      );
      await Promise.all([
        documentRepository.deleteAllForProfile(existing.id),
        registrationRepository.deleteRegistration(existing.id),
        photoEvidenceRepository.deleteAllForProfile(existing.id),
        premisesAssessmentRepository.deleteAssessment(existing.id),
        assessmentRepository.deleteSession(existing.id),
      ]);
    }
    try {
      await SecureStore.deleteItemAsync(LEGACY_V1_PROFILE_KEY);
    } catch {
      // Ignore if not present or unavailable on web
    }
  }

  public async getOnboardingDraft(): Promise<OnboardingDraft | null> {
    try {
      const raw = await AsyncStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
      if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
        return null;
      }
      const lang = (await this.getLanguage()) ?? 'en';
      const sanitized = sanitizeProfile(parsed.profile, lang);
      if (!sanitized) return null;

      return {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        lastStep: parsed.lastStep ?? 'owner-profile',
        updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        profile: sanitized,
        accuracyConfirmed: Boolean(parsed.accuracyConfirmed),
      };
    } catch {
      return null;
    }
  }

  public async saveOnboardingDraft(draft: OnboardingDraft): Promise<void> {
    const payload: OnboardingDraft = {
      ...draft,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
  }

  public async clearOnboardingDraft(): Promise<void> {
    await AsyncStorage.removeItem(DRAFT_STORAGE_KEY);
  }

  /**
   * Checks for an existing v1 profile in SecureStore and migrates it safely
   * into a v2 onboarding draft without deleting the user's data.
   */
  public async migrateLegacyDataIfNeeded(mobileNumber = ''): Promise<OnboardingDraft | null> {
    try {
      const alreadyMigrated = await AsyncStorage.getItem(MIGRATION_FLAG_KEY);
      if (alreadyMigrated === 'true') {
        return null;
      }

      const existingProfile = await this.getSavedProfile();
      const existingDraft = await this.getOnboardingDraft();
      if (existingProfile || existingDraft) {
        await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'true');
        return null;
      }

      const legacyRaw = await SecureStore.getItemAsync(LEGACY_V1_PROFILE_KEY);
      if (!legacyRaw) {
        await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'true');
        return null;
      }

      const parsed: unknown = JSON.parse(legacyRaw);
      if (!isLegacyV1Profile(parsed)) {
        await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'true');
        return null;
      }

      const lang = (await this.getLanguage()) ?? 'en';
      const migratedDraft = migrateLegacyV1ToDraft(parsed, mobileNumber, lang);
      await this.saveOnboardingDraft(migratedDraft);
      await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'true');
      return migratedDraft;
    } catch {
      return null;
    }
  }
}

export const profileRepository = new LocalProfileRepository();

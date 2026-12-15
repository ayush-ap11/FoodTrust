import type { FoodTrustProfile, LanguageCode, OnboardingDraft } from '../types/profile';

export interface ProfileRepository {
  getLanguage(): Promise<LanguageCode | null>;
  saveLanguage(language: LanguageCode): Promise<void>;

  getSavedProfile(): Promise<FoodTrustProfile | null>;
  saveProfile(profile: FoodTrustProfile): Promise<FoodTrustProfile>;
  deleteAllProfileData(): Promise<void>;

  getOnboardingDraft(): Promise<OnboardingDraft | null>;
  saveOnboardingDraft(draft: OnboardingDraft): Promise<void>;
  clearOnboardingDraft(): Promise<void>;

  migrateLegacyDataIfNeeded(mobileNumber?: string): Promise<OnboardingDraft | null>;
}

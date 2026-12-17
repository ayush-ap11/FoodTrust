import type { OnboardingStepKey } from '../types/profile';

export const ONBOARDING_STEPS: OnboardingStepKey[] = [
  'owner-profile',
  'business-profile',
  'business-category',
  'food-details',
  'business-address',
  'profile-review',
];

export function getOnboardingStepIndex(step: OnboardingStepKey): number {
  const idx = ONBOARDING_STEPS.indexOf(step);
  return idx === -1 ? 0 : idx;
}

export function getNextOnboardingStep(step: OnboardingStepKey): OnboardingStepKey | null {
  const idx = getOnboardingStepIndex(step);
  if (idx < ONBOARDING_STEPS.length - 1) {
    return ONBOARDING_STEPS[idx + 1];
  }
  return null;
}

export type ReturnOrigin = 'assessment' | 'home' | 'profile';

export function normalizeReturnOrigin(
  raw: string | string[] | null | undefined,
  defaultOrigin: ReturnOrigin = 'home'
): ReturnOrigin {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'assessment' || val === 'home' || val === 'profile') {
    return val;
  }
  return defaultOrigin;
}

export function getReturnTabRoute(
  origin: ReturnOrigin
): '/(main)/assessment' | '/(main)/home' | '/(main)/profile' {
  if (origin === 'assessment') return '/(main)/assessment';
  if (origin === 'profile') return '/(main)/profile';
  return '/(main)/home';
}

export function getPreviousOnboardingStep(step: OnboardingStepKey): OnboardingStepKey | null {
  const idx = getOnboardingStepIndex(step);
  if (idx > 0) {
    return ONBOARDING_STEPS[idx - 1];
  }
  return null;
}

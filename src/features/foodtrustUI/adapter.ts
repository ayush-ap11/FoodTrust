import type {
  ExperienceRange,
  LanguageCode,
  OwnerProfile,
  OwnerRole,
  YesNoUnsure,
} from '../../types/profile';
import type { Locale } from './copy';
import type { Owner as KitOwner } from './model';

const ROLE_TO_KIT: Record<OwnerRole, KitOwner['role']> = {
  owner: 'owner',
  co_owner: 'coowner',
  manager: 'manager',
  cook: 'cook',
  food_safety_supervisor: 'supervisor',
  other: 'other',
};

const KIT_TO_ROLE: Record<Exclude<KitOwner['role'], ''>, OwnerRole> = {
  owner: 'owner',
  coowner: 'co_owner',
  manager: 'manager',
  cook: 'cook',
  supervisor: 'food_safety_supervisor',
  other: 'other',
};

const EXP_TO_KIT: Record<ExperienceRange, KitOwner['years']> = {
  lt_1: 'lt1',
  '1_3': '1to3',
  '3_5': '3to5',
  '5_10': '5to10',
  gt_10: 'gt10',
};

const KIT_TO_EXP: Record<Exclude<KitOwner['years'], ''>, ExperienceRange> = {
  lt1: 'lt_1',
  '1to3': '1_3',
  '3to5': '3_5',
  '5to10': '5_10',
  gt10: 'gt_10',
};

export function toKitLocale(lang: LanguageCode): Locale {
  return lang;
}

export function fromKitLocale(locale: Locale): LanguageCode {
  return locale;
}

export function toKitOwner(owner: OwnerProfile): KitOwner {
  return {
    name: owner.fullName,
    email: owner.email,
    adult: owner.isAdultConfirmed,
    role: owner.role ? ROLE_TO_KIT[owner.role] : '',
    years: owner.experience ? EXP_TO_KIT[owner.experience] : '',
    training: (owner.foodSafetyTraining as YesNoUnsure | '') ?? '',
    fostac: (owner.fostacCertified as YesNoUnsure | '') ?? '',
  };
}

export function fromKitOwnerPatch(patch: Partial<KitOwner>): Partial<OwnerProfile> {
  const result: Partial<OwnerProfile> = {};

  if (patch.name !== undefined) {
    result.fullName = patch.name;
  }
  if (patch.email !== undefined) {
    result.email = patch.email;
  }
  if (patch.adult !== undefined) {
    result.isAdultConfirmed = patch.adult;
  }
  if (patch.role !== undefined) {
    result.role = patch.role === '' ? '' : KIT_TO_ROLE[patch.role];
  }
  if (patch.years !== undefined) {
    result.experience = patch.years === '' ? '' : KIT_TO_EXP[patch.years];
  }
  if (patch.training !== undefined) {
    result.foodSafetyTraining = patch.training;
  }
  if (patch.fostac !== undefined) {
    result.fostacCertified = patch.fostac;
  }

  return result;
}

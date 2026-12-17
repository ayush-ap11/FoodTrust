export const CURRENT_SCHEMA_VERSION = 2;

// SecureStore keys (small sensitive / auth values & legacy v1 key)
export const LEGACY_V1_PROFILE_KEY = 'foodtrust.demo.profile.v1';
export const AUTH_SESSION_KEY = 'foodtrust.auth.session.v1';

// AsyncStorage keys (structured profile, onboarding draft, language preference)
export const PROFILE_STORAGE_KEY = 'foodtrust.profile.v2';
export const DRAFT_STORAGE_KEY = 'foodtrust.onboarding.draft.v2';
export const LANGUAGE_STORAGE_KEY = 'foodtrust.language.v1';
export const MIGRATION_FLAG_KEY = 'foodtrust.migrated.v1_to_v2';
export const REGISTRATION_STORAGE_KEY = 'foodtrust.registration.v1';
export const DOCUMENTS_META_STORAGE_KEY = 'foodtrust.documents.meta.v1';
export const PREMISES_ASSESSMENT_KEY = 'foodtrust.premises.assessment.v1';
export const PHOTO_EVIDENCE_META_KEY = 'foodtrust.photo.evidence.meta.v1';
export const ASSESSMENT_SESSION_KEY = 'foodtrust.assessment.session.v1';
export const PROFILE_SYNC_STATE_KEY = 'foodtrust.profile_sync.state.v1';
export const DOCUMENT_SYNC_STATE_KEY = 'foodtrust.document_sync.state.v1';
export const ASSESSMENT_CLOUD_MAPPING_KEY = 'foodtrust.assessment_cloud_mapping.v1';
export const EVIDENCE_SYNC_STATE_KEY = 'foodtrust.evidence_sync.state.v1';
export const QUESTIONNAIRE_SYNC_STATE_KEY = 'foodtrust.questionnaire_sync.state.v1';

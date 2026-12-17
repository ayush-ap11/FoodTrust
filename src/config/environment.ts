export type EnvironmentErrorCode =
  | 'missing_url'
  | 'invalid_url'
  | 'placeholder_url'
  | 'missing_key'
  | 'placeholder_key'
  | 'secret_key_disallowed'
  | 'invalid_key';

export interface SupabaseEnvironmentResult {
  isValid: boolean;
  url: string | null;
  publishableKey: string | null;
  errors: EnvironmentErrorCode[];
}

const PLACEHOLDER_PATTERNS = [
  'your-project',
  'your_supabase',
  'example.supabase.co',
  'replace_me',
  'placeholder',
  '<',
  '>',
];

function looksLikePlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((p) => lower.includes(p));
}

function isDisallowedSecretKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (lower.startsWith('sb_secret_')) return true;
  if (lower.includes('service_role')) return true;
  return false;
}

/**
 * Pure validator for Supabase client environment configuration.
 * Never logs or exposes credential values.
 */
export function validateSupabaseEnv(
  rawUrl: string | undefined,
  rawKey: string | undefined
): SupabaseEnvironmentResult {
  const errors: EnvironmentErrorCode[] = [];
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const key = typeof rawKey === 'string' ? rawKey.trim() : '';

  if (!url) {
    errors.push('missing_url');
  } else if (looksLikePlaceholder(url)) {
    errors.push('placeholder_url');
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        errors.push('invalid_url');
      }
    } catch {
      errors.push('invalid_url');
    }
  }

  if (!key) {
    errors.push('missing_key');
  } else if (looksLikePlaceholder(key)) {
    errors.push('placeholder_key');
  } else if (isDisallowedSecretKey(key)) {
    errors.push('secret_key_disallowed');
  } else if (key.length < 20) {
    errors.push('invalid_key');
  }

  const isValid = errors.length === 0;
  return {
    isValid,
    url: isValid ? url : null,
    publishableKey: isValid ? key : null,
    errors,
  };
}

/**
 * Reads Expo public environment variables statically for Metro inlining.
 */
export function getSupabaseEnvironment(): SupabaseEnvironmentResult {
  return validateSupabaseEnv(
    process.env.EXPO_PUBLIC_SUPABASE_URL,
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

/**
 * Development-only anonymous Supabase auth is enabled ONLY when:
 * 1. Running in a development build (__DEV__ === true, or NODE_ENV !== 'production' in Node)
 * 2. EXPO_PUBLIC_ENABLE_DEV_ANON is explicitly set to 'true' (defaults to false)
 */
export function isDevAnonymousAuthEnabled(options?: {
  isDev?: boolean;
  flagValue?: string | undefined;
}): boolean {
  const isDev =
    options?.isDev !== undefined
      ? options.isDev
      : typeof __DEV__ !== 'undefined'
        ? __DEV__
        : process.env.NODE_ENV !== 'production';
  const flag =
    options?.flagValue !== undefined
      ? options.flagValue
      : process.env.EXPO_PUBLIC_ENABLE_DEV_ANON;
  return Boolean(isDev) && flag === 'true';
}

/**
 * Development-only profile synchronization is enabled ONLY when:
 * 1. Running in a development build (__DEV__ === true, or NODE_ENV !== 'production' in Node)
 * 2. EXPO_PUBLIC_ENABLE_DEV_PROFILE_SYNC is explicitly set to 'true' (defaults to false)
 */
export function isDevProfileSyncEnabled(options?: {
  isDev?: boolean;
  flagValue?: string | undefined;
}): boolean {
  const isDev =
    options?.isDev !== undefined
      ? options.isDev
      : typeof __DEV__ !== 'undefined'
        ? __DEV__
        : process.env.NODE_ENV !== 'production';
  const flag =
    options?.flagValue !== undefined
      ? options.flagValue
      : process.env.EXPO_PUBLIC_ENABLE_DEV_PROFILE_SYNC;
  return Boolean(isDev) && flag === 'true';
}

/**
 * Development-only registration and private document upload sync is enabled ONLY when:
 * 1. Running in a development build (__DEV__ === true, or NODE_ENV !== 'production' in Node)
 * 2. EXPO_PUBLIC_ENABLE_DEV_DOCUMENT_SYNC is explicitly set to 'true' (defaults to false)
 */
export function isDevDocumentSyncEnabled(options?: {
  isDev?: boolean;
  flagValue?: string | undefined;
}): boolean {
  const isDev =
    options?.isDev !== undefined
      ? options.isDev
      : typeof __DEV__ !== 'undefined'
        ? __DEV__
        : process.env.NODE_ENV !== 'production';
  const flag =
    options?.flagValue !== undefined
      ? options.flagValue
      : process.env.EXPO_PUBLIC_ENABLE_DEV_DOCUMENT_SYNC;
  return Boolean(isDev) && flag === 'true';
}

/**
 * Development-only premises evidence & geotagging sync is enabled ONLY when:
 * 1. Running in a development build (__DEV__ === true, or NODE_ENV !== 'production' in Node)
 * 2. EXPO_PUBLIC_ENABLE_DEV_EVIDENCE_SYNC is explicitly set to 'true' (defaults to false)
 */
export function isDevEvidenceSyncEnabled(options?: {
  isDev?: boolean;
  flagValue?: string | undefined;
}): boolean {
  const isDev =
    options?.isDev !== undefined
      ? options.isDev
      : typeof __DEV__ !== 'undefined'
        ? __DEV__
        : process.env.NODE_ENV !== 'production';
  const flag =
    options?.flagValue !== undefined
      ? options.flagValue
      : process.env.EXPO_PUBLIC_ENABLE_DEV_EVIDENCE_SYNC;
  return Boolean(isDev) && flag === 'true';
}

/**
 * Development-only questionnaire & answer sync is enabled ONLY when:
 * 1. Running in a development build (__DEV__ === true, or NODE_ENV !== 'production' in Node)
 * 2. EXPO_PUBLIC_ENABLE_DEV_QUESTIONNAIRE_SYNC is explicitly set to 'true' (defaults to false)
 */
export function isDevQuestionnaireSyncEnabled(options?: {
  isDev?: boolean;
  flagValue?: string | undefined;
}): boolean {
  const isDev =
    options?.isDev !== undefined
      ? options.isDev
      : typeof __DEV__ !== 'undefined'
        ? __DEV__
        : process.env.NODE_ENV !== 'production';
  const flag =
    options?.flagValue !== undefined
      ? options.flagValue
      : process.env.EXPO_PUBLIC_ENABLE_DEV_QUESTIONNAIRE_SYNC;
  return Boolean(isDev) && flag === 'true';
}

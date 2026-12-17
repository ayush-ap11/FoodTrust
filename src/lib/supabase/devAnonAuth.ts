import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isDevAnonymousAuthEnabled } from '../../config/environment';
import { getSupabaseClient } from './client';

export const DEV_ANON_BINDING_KEY = 'foodtrust.dev_anon_binding.v1';

export type DevAnonAuthStatus =
  | 'disabled'
  | 'unconfigured'
  | 'enrolled'
  | 'reused_session'
  | 'permanent_session_preserved'
  | 'account_mismatch'
  | 'session_lost'
  | 'provider_disabled'
  | 'rate_limited'
  | 'offline_or_unreachable'
  | 'error';

export interface DevAnonAuthResult {
  ok: boolean;
  status: DevAnonAuthStatus;
  userId: string | null;
  errorSummary: string | null;
}

export interface DevAnonBinding {
  ownerKeyHash: string;
  supabaseUserId: string;
  boundAt: string;
}

export interface DevAnonStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  deleteItem: (key: string) => Promise<void>;
}

export interface DevAnonAuthDependencies {
  client?: SupabaseClient | null;
  isEnabled?: () => boolean;
  storage?: DevAnonStorageAdapter;
  hashOwnerKey?: (rawKey: string) => Promise<string>;
}

export interface DevAnonSmokeTestResult {
  ok: boolean;
  status:
    | 'passed'
    | 'disabled'
    | 'unconfigured'
    | 'no_session'
    | 'error';
  message: string;
}

const defaultStorage: DevAnonStorageAdapter = {
  getItem: async (key: string) => {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // Ignore SecureStore unavailability on unsupported platforms
    }
  },
  deleteItem: async (key: string) => {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore SecureStore cleanup failures
    }
  },
};

async function defaultHashOwnerKey(rawKey: string): Promise<string> {
  const normalized = rawKey.replace(/\D/g, '');
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `foodtrust:dev_owner:${normalized}`
  );
}

let inFlightEnrolment: Promise<DevAnonAuthResult> | null = null;
let inFlightOwnerHash: string | null = null;

function classifyAuthError(error: unknown): {
  status: DevAnonAuthStatus;
  errorSummary: string;
} {
  const msg =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : '';
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code).toLowerCase()
      : '';
  const statusNum =
    error && typeof error === 'object' && 'status' in error
      ? Number((error as { status: unknown }).status)
      : 0;

  if (
    code.includes('anonymous_provider_disabled') ||
    msg.includes('anonymous sign-ins are disabled')
  ) {
    return {
      status: 'provider_disabled',
      errorSummary: 'Anonymous sign-ins are disabled in Supabase Auth settings.',
    };
  }
  if (
    statusNum === 429 ||
    code.includes('rate_limit') ||
    msg.includes('rate limit')
  ) {
    return {
      status: 'rate_limited',
      errorSummary: 'Rate limit reached for anonymous sign-in.',
    };
  }
  if (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timeout') ||
    msg.includes('abort')
  ) {
    return {
      status: 'offline_or_unreachable',
      errorSummary: 'Supabase service is unreachable or offline.',
    };
  }
  return {
    status: 'error',
    errorSummary: 'Anonymous authentication failed.',
  };
}

async function readBinding(
  storage: DevAnonStorageAdapter
): Promise<DevAnonBinding | null> {
  try {
    const raw = await storage.getItem(DEV_ANON_BINDING_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as DevAnonBinding).ownerKeyHash === 'string' &&
      typeof (parsed as DevAnonBinding).supabaseUserId === 'string'
    ) {
      return parsed as DevAnonBinding;
    }
    return null;
  } catch {
    return null;
  }
}

async function runEnsureDevAnonSession(
  ownerKeyHash: string,
  deps: DevAnonAuthDependencies
): Promise<DevAnonAuthResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevAnonymousAuthEnabled();
  if (!enabled) {
    return {
      ok: false,
      status: 'disabled',
      userId: null,
      errorSummary: 'Development anonymous auth is disabled.',
    };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      status: 'unconfigured',
      userId: null,
      errorSummary: 'Supabase client is not configured.',
    };
  }

  const storage = deps.storage ?? defaultStorage;
  const existingBinding = await readBinding(storage);

  let sessionResult;
  try {
    sessionResult = await client.auth.getSession();
  } catch (err) {
    const classified = classifyAuthError(err);
    return {
      ok: false,
      status: classified.status,
      userId: null,
      errorSummary: classified.errorSummary,
    };
  }

  if (sessionResult.error) {
    const classified = classifyAuthError(sessionResult.error);
    return {
      ok: false,
      status: classified.status,
      userId: null,
      errorSummary: classified.errorSummary,
    };
  }

  const existingSession = sessionResult.data.session;
  if (existingSession?.user) {
    // Never overwrite or hijack a permanent authenticated session
    if (!existingSession.user.is_anonymous) {
      return {
        ok: false,
        status: 'permanent_session_preserved',
        userId: null,
        errorSummary: 'Permanent Supabase session preserved.',
      };
    }

    // Reject if this device already bound a different demo account
    if (
      existingBinding &&
      existingBinding.ownerKeyHash !== ownerKeyHash
    ) {
      return {
        ok: false,
        status: 'account_mismatch',
        userId: null,
        errorSummary: 'Existing anonymous session belongs to a different profile.',
      };
    }

    if (
      existingBinding &&
      existingBinding.supabaseUserId !== existingSession.user.id
    ) {
      return {
        ok: false,
        status: 'account_mismatch',
        userId: null,
        errorSummary: 'Existing anonymous session does not match bound owner.',
      };
    }

    if (!existingBinding) {
      await storage.setItem(
        DEV_ANON_BINDING_KEY,
        JSON.stringify({
          ownerKeyHash,
          supabaseUserId: existingSession.user.id,
          boundAt: new Date().toISOString(),
        } satisfies DevAnonBinding)
      );
    }

    return {
      ok: true,
      status: 'reused_session',
      userId: existingSession.user.id,
      errorSummary: null,
    };
  }

  // No active Supabase session:
  // If a prior binding exists, never silently replace a lost or expired identity.
  if (existingBinding) {
    return {
      ok: false,
      status: 'session_lost',
      userId: null,
      errorSummary: 'Previous anonymous session was lost or expired.',
    };
  }

  // Explicit first enrolment via anonymous sign-in
  try {
    const { data, error } = await client.auth.signInAnonymously();
    if (error || !data.user) {
      const classified = classifyAuthError(error);
      return {
        ok: false,
        status: classified.status,
        userId: null,
        errorSummary: classified.errorSummary,
      };
    }

    await storage.setItem(
      DEV_ANON_BINDING_KEY,
      JSON.stringify({
        ownerKeyHash,
        supabaseUserId: data.user.id,
        boundAt: new Date().toISOString(),
      } satisfies DevAnonBinding)
    );

    return {
      ok: true,
      status: 'enrolled',
      userId: data.user.id,
      errorSummary: null,
    };
  } catch (err) {
    const classified = classifyAuthError(err);
    return {
      ok: false,
      status: classified.status,
      userId: null,
      errorSummary: classified.errorSummary,
    };
  }
}

/**
 * Ensures a development-only anonymous Supabase session after successful demo OTP.
 * Deduplicates concurrent calls and never exposes phone numbers, tokens, or IDs in logs.
 */
export async function ensureDevAnonSessionAfterDemoOtp(
  mobileNumber: string,
  deps: DevAnonAuthDependencies = {}
): Promise<DevAnonAuthResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevAnonymousAuthEnabled();
  if (!enabled) {
    return {
      ok: false,
      status: 'disabled',
      userId: null,
      errorSummary: 'Development anonymous auth is disabled.',
    };
  }

  const hashFn = deps.hashOwnerKey ?? defaultHashOwnerKey;
  const ownerKeyHash = await hashFn(mobileNumber);

  if (inFlightEnrolment && inFlightOwnerHash === ownerKeyHash) {
    return inFlightEnrolment;
  }

  if (inFlightEnrolment && inFlightOwnerHash !== ownerKeyHash) {
    await inFlightEnrolment.catch(() => {});
  }

  inFlightOwnerHash = ownerKeyHash;
  inFlightEnrolment = runEnsureDevAnonSession(ownerKeyHash, deps).finally(() => {
    inFlightEnrolment = null;
    inFlightOwnerHash = null;
  });

  return inFlightEnrolment;
}

/**
 * Signs out only an anonymous development session.
 * Never signs out permanent users, and preserves binding unless clearBinding=true.
 */
export async function signOutDevAnonSession(
  options: { clearBinding?: boolean } = {},
  deps: DevAnonAuthDependencies = {}
): Promise<void> {
  const storage = deps.storage ?? defaultStorage;
  if (options.clearBinding) {
    await storage.deleteItem(DEV_ANON_BINDING_KEY);
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) return;

  try {
    const { data } = await client.auth.getSession();
    if (data.session?.user?.is_anonymous) {
      await client.auth.signOut();
    }
  } catch {
    // Never block local sign-out or offline flows
  }
}

/**
 * Development-only read-only session smoke test.
 * Performs `select('id').limit(1)` on `ft_profiles` and logs only sanitised status.
 */
export async function runDevAnonSessionSmokeTest(
  deps: Pick<DevAnonAuthDependencies, 'client' | 'isEnabled'> = {}
): Promise<DevAnonSmokeTestResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevAnonymousAuthEnabled();
  if (!enabled) {
    return {
      ok: false,
      status: 'disabled',
      message: '[Supabase][B04] Smoke test skipped: dev anonymous auth disabled.',
    };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      status: 'unconfigured',
      message: '[Supabase][B04] Smoke test skipped: client not configured.',
    };
  }

  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr || !sessionData.session) {
      return {
        ok: false,
        status: 'no_session',
        message: '[Supabase][B04] Smoke test failed: no active session.',
      };
    }

    const { error } = await client.from('ft_profiles').select('id').limit(1);
    if (error) {
      return {
        ok: false,
        status: 'error',
        message: '[Supabase][B04] Smoke test failed: query rejected.',
      };
    }

    const msg = '[Supabase][B04] Smoke test passed.';
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(msg);
    }
    return {
      ok: true,
      status: 'passed',
      message: msg,
    };
  } catch {
    return {
      ok: false,
      status: 'error',
      message: '[Supabase][B04] Smoke test failed: network or client error.',
    };
  }
}

export function resetDevAnonAuthForTests(): void {
  inFlightEnrolment = null;
  inFlightOwnerHash = null;
}

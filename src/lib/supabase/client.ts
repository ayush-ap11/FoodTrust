import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createClient,
  processLock,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import 'react-native-url-polyfill/auto';
import { getSupabaseEnvironment } from '../../config/environment';

let singletonClient: SupabaseClient | null = null;
let appStateSubscription: ReturnType<typeof AppState.addEventListener> | null = null;

/**
 * Registers a single AppState listener to manage Supabase auth token auto-refresh.
 * Safe to call repeatedly — duplicate listeners are prevented.
 */
export function registerSupabaseAppStateListener(): () => void {
  if (appStateSubscription) {
    return cleanupSupabaseAppStateListener;
  }

  appStateSubscription = AppState.addEventListener(
    'change',
    (state: AppStateStatus) => {
      if (!singletonClient) return;
      if (state === 'active') {
        void singletonClient.auth.startAutoRefresh();
      } else {
        void singletonClient.auth.stopAutoRefresh();
      }
    }
  );

  return cleanupSupabaseAppStateListener;
}

export function cleanupSupabaseAppStateListener(): void {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
}

export function hasActiveSupabaseAppStateListener(): boolean {
  return appStateSubscription !== null;
}

/**
 * Returns the lazily initialised singleton Supabase client, or null if
 * environment configuration is missing or invalid (preserving offline-first startup).
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (singletonClient) {
    return singletonClient;
  }

  const env = getSupabaseEnvironment();
  if (!env.isValid || !env.url || !env.publishableKey) {
    return null;
  }

  const useAsyncStorage =
    Platform.OS !== 'web' || typeof window !== 'undefined';

  singletonClient = createClient(env.url, env.publishableKey, {
    auth: {
      ...(useAsyncStorage ? { storage: AsyncStorage } : {}),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      lock: processLock,
    },
  });

  if (Platform.OS !== 'web') {
    registerSupabaseAppStateListener();
  }

  return singletonClient;
}

/**
 * Test-only reset helper for isolated singleton verification.
 */
export function resetSupabaseClientForTests(): void {
  cleanupSupabaseAppStateListener();
  singletonClient = null;
}

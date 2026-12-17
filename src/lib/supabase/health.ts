import {
  getSupabaseEnvironment,
  type SupabaseEnvironmentResult,
} from '../../config/environment';
import type { SupabaseHealthReport } from './types';

export interface HealthCheckOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  envOverride?: SupabaseEnvironmentResult;
  logInDev?: boolean;
}

const DEFAULT_TIMEOUT_MS = 5000;

function devLog(enabled: boolean, message: string): void {
  if (!enabled) return;
  const isDev =
    typeof __DEV__ !== 'undefined'
      ? __DEV__
      : process.env.NODE_ENV !== 'production';
  if (isDev) {
    console.info(message);
  }
}

/**
 * Performs a read-only connectivity check against Supabase Auth settings
 * without requiring any application tables or user session.
 * Never logs or returns credentials, URLs, or raw headers.
 */
export async function checkSupabaseConnectivity(
  options: HealthCheckOptions = {}
): Promise<SupabaseHealthReport> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = fetch,
    envOverride,
    logInDev = true,
  } = options;

  const env = envOverride ?? getSupabaseEnvironment();
  if (!env.isValid || !env.url || !env.publishableKey) {
    const msg = `[Supabase] Configuration invalid (${env.errors.join(', ')})`;
    devLog(logInDev, msg);
    return {
      ok: false,
      state: 'invalid_config',
      statusCode: null,
      latencyMs: null,
      messages: [msg],
      errorSummary: `Configuration error: ${env.errors.join(', ')}`,
    };
  }

  const messages: string[] = ['[Supabase] Configuration valid'];
  devLog(logInDev, '[Supabase] Configuration valid');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();

  try {
    const endpoint = `${env.url.replace(/\/+$/, '')}/auth/v1/settings`;
    const response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: {
        apikey: env.publishableKey,
      },
      signal: controller.signal,
    });

    const latencyMs = Date.now() - start;

    if (response.status === 401 || response.status === 403) {
      const errMsg = '[Supabase] Publishable key rejected by server';
      devLog(logInDev, errMsg);
      return {
        ok: false,
        state: 'invalid_credentials',
        statusCode: response.status,
        latencyMs,
        messages: [...messages, '[Supabase] Service reachable', errMsg],
        errorSummary: `Publishable key rejected (HTTP ${response.status})`,
      };
    }

    if (!response.ok) {
      const errMsg = `[Supabase] Unexpected HTTP status ${response.status}`;
      devLog(logInDev, errMsg);
      return {
        ok: false,
        state: 'offline_or_unreachable',
        statusCode: response.status,
        latencyMs,
        messages: [...messages, errMsg],
        errorSummary: `HTTP ${response.status}`,
      };
    }

    messages.push('[Supabase] Service reachable', '[Supabase] Connection successful');
    devLog(logInDev, '[Supabase] Service reachable');
    devLog(logInDev, '[Supabase] Connection successful');

    return {
      ok: true,
      state: 'connected',
      statusCode: response.status,
      latencyMs,
      messages,
      errorSummary: null,
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.message.toLowerCase().includes('abort'));

    const state = isAbort ? 'timeout' : 'offline_or_unreachable';
    const summary = isAbort
      ? `Connection timed out after ${timeoutMs}ms`
      : 'Network unreachable or offline';
    const logLine = `[Supabase] ${summary}`;
    devLog(logInDev, logLine);

    return {
      ok: false,
      state,
      statusCode: null,
      latencyMs,
      messages: [...messages, logLine],
      errorSummary: summary,
    };
  } finally {
    clearTimeout(timer);
  }
}

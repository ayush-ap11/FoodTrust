import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

// Stub React Native & AsyncStorage for Node test environment
let appStateListenerCount = 0;
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android' },
      AppState: {
        addEventListener: () => {
          appStateListenerCount += 1;
          return {
            remove: () => {
              appStateListenerCount = Math.max(0, appStateListenerCount - 1);
            },
          };
        },
      },
    };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      default: {
        getItem: async () => null,
        setItem: async () => {},
        removeItem: async () => {},
      },
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  validateSupabaseEnv,
} = require('../../.tmp-test/config/environment.js');
const {
  cleanupSupabaseAppStateListener,
  getSupabaseClient,
  hasActiveSupabaseAppStateListener,
  registerSupabaseAppStateListener,
  resetSupabaseClientForTests,
} = require('../../.tmp-test/lib/supabase/client.js');
const {
  checkSupabaseConnectivity,
} = require('../../.tmp-test/lib/supabase/health.js');

test('validateSupabaseEnv rejects missing, placeholder, invalid URL, and secret keys', () => {
  const missing = validateSupabaseEnv(undefined, undefined);
  assert.equal(missing.isValid, false);
  assert.deepEqual(missing.errors, ['missing_url', 'missing_key']);

  const badUrl = validateSupabaseEnv('not-a-url', 'sb_publishable_12345678901234567890');
  assert.equal(badUrl.isValid, false);
  assert.ok(badUrl.errors.includes('invalid_url'));

  const placeholder = validateSupabaseEnv(
    'https://your-project.supabase.co',
    '<replace_me_with_publishable_key>'
  );
  assert.equal(placeholder.isValid, false);
  assert.ok(placeholder.errors.includes('placeholder_url'));
  assert.ok(placeholder.errors.includes('placeholder_key'));

  const secretKey = validateSupabaseEnv(
    'https://abcdefghijklmnopqrst.supabase.co',
    'sb_secret_12345678901234567890123456'
  );
  assert.equal(secretKey.isValid, false);
  assert.ok(secretKey.errors.includes('secret_key_disallowed'));

  const valid = validateSupabaseEnv(
    'https://abcdefghijklmnopqrst.supabase.co',
    'sb_publishable_12345678901234567890'
  );
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, []);
});

test('getSupabaseClient returns null when unconfigured and singleton when configured without duplicate listeners', () => {
  const prevUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  try {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    resetSupabaseClientForTests();
    assert.equal(getSupabaseClient(), null);

    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abcdefghijklmnopqrst.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
      'sb_publishable_12345678901234567890';
    resetSupabaseClientForTests();
    appStateListenerCount = 0;

    const c1 = getSupabaseClient();
    const c2 = getSupabaseClient();
    assert.ok(c1 !== null);
    assert.equal(c1, c2);
    assert.equal(hasActiveSupabaseAppStateListener(), true);
    assert.equal(appStateListenerCount, 1);

    // Calling register repeatedly does not add duplicate listeners
    registerSupabaseAppStateListener();
    registerSupabaseAppStateListener();
    assert.equal(appStateListenerCount, 1);

    cleanupSupabaseAppStateListener();
    assert.equal(hasActiveSupabaseAppStateListener(), false);
    assert.equal(appStateListenerCount, 0);
  } finally {
    resetSupabaseClientForTests();
    if (prevUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test('checkSupabaseConnectivity handles invalid config, 200 OK, 401 rejected key, timeout, and offline without exposing secrets', async () => {
  const secretToken = 'sb_publishable_SECRET_DO_NOT_LEAK_12345';
  const validEnv = {
    isValid: true,
    url: 'https://abcdefghijklmnopqrst.supabase.co',
    publishableKey: secretToken,
    errors: [],
  };

  const invalidReport = await checkSupabaseConnectivity({
    envOverride: { isValid: false, url: null, publishableKey: null, errors: ['missing_url'] },
    logInDev: false,
  });
  assert.equal(invalidReport.ok, false);
  assert.equal(invalidReport.state, 'invalid_config');

  const okReport = await checkSupabaseConnectivity({
    envOverride: validEnv,
    logInDev: false,
    fetchImpl: async () => new Response(JSON.stringify({ external: {} }), { status: 200 }),
  });
  assert.equal(okReport.ok, true);
  assert.equal(okReport.state, 'connected');
  assert.deepEqual(okReport.messages, [
    '[Supabase] Configuration valid',
    '[Supabase] Service reachable',
    '[Supabase] Connection successful',
  ]);

  const badKeyReport = await checkSupabaseConnectivity({
    envOverride: validEnv,
    logInDev: false,
    fetchImpl: async () => new Response('Unauthorized', { status: 401 }),
  });
  assert.equal(badKeyReport.ok, false);
  assert.equal(badKeyReport.state, 'invalid_credentials');
  assert.equal(JSON.stringify(badKeyReport).includes(secretToken), false);

  const timeoutReport = await checkSupabaseConnectivity({
    envOverride: validEnv,
    timeoutMs: 20,
    logInDev: false,
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          reject(err);
        });
      }),
  });
  assert.equal(timeoutReport.ok, false);
  assert.equal(timeoutReport.state, 'timeout');

  const offlineReport = await checkSupabaseConnectivity({
    envOverride: validEnv,
    logInDev: false,
    fetchImpl: async () => {
      throw new Error('Network request failed');
    },
  });
  assert.equal(offlineReport.ok, false);
  assert.equal(offlineReport.state, 'offline_or_unreachable');
  assert.equal(JSON.stringify(offlineReport).includes('abcdefghijklmnopqrst'), false);
});

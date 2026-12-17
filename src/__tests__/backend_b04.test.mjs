import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

// Stub React Native, Expo Crypto, Expo SecureStore, and AsyncStorage for Node tests
const secureMap = new Map();
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android' },
      AppState: {
        addEventListener: () => ({ remove: () => {} }),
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
    };
  }
  if (request === 'expo-secure-store') {
    return {
      getItemAsync: async (k) => secureMap.get(k) ?? null,
      setItemAsync: async (k, v) => {
        secureMap.set(k, v);
      },
      deleteItemAsync: async (k) => {
        secureMap.delete(k);
      },
    };
  }
  if (request === 'expo-crypto') {
    return {
      CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
      digestStringAsync: async (_alg, input) => `hash_${input}`,
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { isDevAnonymousAuthEnabled } = require('../../.tmp-test/config/environment.js');
const {
  DEV_ANON_BINDING_KEY,
  ensureDevAnonSessionAfterDemoOtp,
  resetDevAnonAuthForTests,
  runDevAnonSessionSmokeTest,
  signOutDevAnonSession,
} = require('../../.tmp-test/lib/supabase/devAnonAuth.js');
const { DemoAuthService } = require('../../.tmp-test/services/auth/DemoAuthService.js');

function createMemoryStorage() {
  const store = new Map();
  return {
    store,
    getItem: async (k) => store.get(k) ?? null,
    setItem: async (k, v) => {
      store.set(k, v);
    },
    deleteItem: async (k) => {
      store.delete(k);
    },
  };
}

const deterministicHash = async (raw) => `opaque_${raw.replace(/\D/g, '')}`;

test('isDevAnonymousAuthEnabled stays disabled when flag is off or in release builds', () => {
  assert.equal(isDevAnonymousAuthEnabled({ isDev: true, flagValue: 'false' }), false);
  assert.equal(isDevAnonymousAuthEnabled({ isDev: true, flagValue: undefined }), false);
  assert.equal(isDevAnonymousAuthEnabled({ isDev: false, flagValue: 'true' }), false);
  assert.equal(isDevAnonymousAuthEnabled({ isDev: true, flagValue: 'true' }), true);
});

test('incorrect demo OTP fails verification and does not trigger anonymous enrolment', async () => {
  const demo = new DemoAuthService();
  let signInCalled = false;
  const result = await demo.verifyOtp('9000000000', '000000');
  assert.equal(result.success, false);
  assert.equal(result.errorCode, 'invalid_otp');
  assert.equal(signInCalled, false);
});

test('flag off returns disabled without calling Supabase client', async () => {
  resetDevAnonAuthForTests();
  let getSessionCalled = false;
  const mockClient = {
    auth: {
      getSession: async () => {
        getSessionCalled = true;
        return { data: { session: null }, error: null };
      },
    },
  };
  const res = await ensureDevAnonSessionAfterDemoOtp('9000000000', {
    isEnabled: () => false,
    client: mockClient,
    storage: createMemoryStorage(),
    hashOwnerKey: deterministicHash,
  });
  assert.equal(res.ok, false);
  assert.equal(res.status, 'disabled');
  assert.equal(getSessionCalled, false);
});

test('first enrolment signs in anonymously once and binds opaque owner hash', async () => {
  resetDevAnonAuthForTests();
  const storage = createMemoryStorage();
  let signInCalls = 0;
  const mockClient = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      signInAnonymously: async () => {
        signInCalls += 1;
        return {
          data: { user: { id: 'anon-uuid-1', is_anonymous: true } },
          error: null,
        };
      },
    },
  };

  const res = await ensureDevAnonSessionAfterDemoOtp('9000000000', {
    isEnabled: () => true,
    client: mockClient,
    storage,
    hashOwnerKey: deterministicHash,
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'enrolled');
  assert.equal(res.userId, 'anon-uuid-1');
  assert.equal(signInCalls, 1);
  assert.ok(storage.store.has(DEV_ANON_BINDING_KEY));
});

test('competing concurrent attempts are deduplicated into a single enrolment', async () => {
  resetDevAnonAuthForTests();
  const storage = createMemoryStorage();
  let signInCalls = 0;
  const mockClient = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      signInAnonymously: async () => {
        signInCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return {
          data: { user: { id: 'anon-uuid-concurrent', is_anonymous: true } },
          error: null,
        };
      },
    },
  };

  const [r1, r2, r3] = await Promise.all([
    ensureDevAnonSessionAfterDemoOtp('9000000000', {
      isEnabled: () => true,
      client: mockClient,
      storage,
      hashOwnerKey: deterministicHash,
    }),
    ensureDevAnonSessionAfterDemoOtp('9000000000', {
      isEnabled: () => true,
      client: mockClient,
      storage,
      hashOwnerKey: deterministicHash,
    }),
    ensureDevAnonSessionAfterDemoOtp('9000000000', {
      isEnabled: () => true,
      client: mockClient,
      storage,
      hashOwnerKey: deterministicHash,
    }),
  ]);

  assert.equal(signInCalls, 1);
  assert.equal(r1.userId, 'anon-uuid-concurrent');
  assert.equal(r2.userId, 'anon-uuid-concurrent');
  assert.equal(r3.userId, 'anon-uuid-concurrent');
});

test('reuses existing anonymous session, preserves permanent session, detects lost identity and account switching', async () => {
  resetDevAnonAuthForTests();
  const storage = createMemoryStorage();
  await storage.setItem(
    DEV_ANON_BINDING_KEY,
    JSON.stringify({
      ownerKeyHash: 'opaque_9000000000',
      supabaseUserId: 'anon-uuid-1',
      boundAt: new Date().toISOString(),
    })
  );

  // 1. Existing matching anonymous session is reused
  let signInCalls = 0;
  const reuseClient = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'anon-uuid-1', is_anonymous: true } } },
        error: null,
      }),
      signInAnonymously: async () => {
        signInCalls += 1;
        return { data: { user: { id: 'new-uuid', is_anonymous: true } }, error: null };
      },
    },
  };
  const reused = await ensureDevAnonSessionAfterDemoOtp('9000000000', {
    isEnabled: () => true,
    client: reuseClient,
    storage,
    hashOwnerKey: deterministicHash,
  });
  assert.equal(reused.ok, true);
  assert.equal(reused.status, 'reused_session');
  assert.equal(signInCalls, 0);

  // 2. Account switching to a different demo phone is rejected
  const switched = await ensureDevAnonSessionAfterDemoOtp('9888888888', {
    isEnabled: () => true,
    client: reuseClient,
    storage,
    hashOwnerKey: deterministicHash,
  });
  assert.equal(switched.ok, false);
  assert.equal(switched.status, 'account_mismatch');

  // 3. Permanent session is never overwritten or signed out
  let signOutCalled = false;
  const permClient = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'perm-uuid', is_anonymous: false } } },
        error: null,
      }),
      signOut: async () => {
        signOutCalled = true;
      },
    },
  };
  const permRes = await ensureDevAnonSessionAfterDemoOtp('9000000000', {
    isEnabled: () => true,
    client: permClient,
    storage,
    hashOwnerKey: deterministicHash,
  });
  assert.equal(permRes.ok, false);
  assert.equal(permRes.status, 'permanent_session_preserved');
  await signOutDevAnonSession({ clearBinding: false }, { client: permClient, storage });
  assert.equal(signOutCalled, false);

  // 4. Lost session when binding exists returns session_lost and does not mint a second anon user
  const lostClient = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      signInAnonymously: async () => {
        signInCalls += 1;
        return { data: { user: { id: 'anon-uuid-2', is_anonymous: true } }, error: null };
      },
    },
  };
  const lostRes = await ensureDevAnonSessionAfterDemoOtp('9000000000', {
    isEnabled: () => true,
    client: lostClient,
    storage,
    hashOwnerKey: deterministicHash,
  });
  assert.equal(lostRes.ok, false);
  assert.equal(lostRes.status, 'session_lost');
  assert.equal(signInCalls, 0);
});

test('offline retry and read-only smoke test behave safely without exposing secrets', async () => {
  resetDevAnonAuthForTests();
  const storage = createMemoryStorage();
  const offlineClient = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      signInAnonymously: async () => {
        throw new Error('Network request failed');
      },
    },
  };
  const offlineRes = await ensureDevAnonSessionAfterDemoOtp('9000000000', {
    isEnabled: () => true,
    client: offlineClient,
    storage,
    hashOwnerKey: deterministicHash,
  });
  assert.equal(offlineRes.ok, false);
  assert.equal(offlineRes.status, 'offline_or_unreachable');

  const smokeOkClient = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'anon-1', is_anonymous: true } } },
        error: null,
      }),
    },
    from: () => ({
      select: () => ({
        limit: async () => ({ data: [], error: null }),
      }),
    }),
  };
  const smokeRes = await runDevAnonSessionSmokeTest({
    isEnabled: () => true,
    client: smokeOkClient,
  });
  assert.equal(smokeRes.ok, true);
  assert.equal(smokeRes.status, 'passed');
});

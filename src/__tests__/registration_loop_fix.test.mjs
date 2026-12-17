import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const { deepEqualIgnoringKeys } = require('../../.tmp-test/utils/stateEquality.js');

test('deepEqualIgnoringKeys ignores volatile updatedAt while detecting real nested registration edits', () => {
  const base = {
    schemaVersion: 1,
    profileId: 'ft_1',
    businessId: 'ft_1',
    registrationType: 'FSSAI_REGISTRATION',
    verificationStatus: 'DRAFT',
    fssai: {
      fssaiNumber: '12345678901234',
      registeredBusinessName: 'Ganesh Snacks',
      registeredPremisesAddress: 'MG Road, Pune',
      licenceCategory: 'FSSAI_REGISTRATION',
      issueDate: '15/01/2024',
      validityType: 'dated',
      validityDate: '15/01/2029',
      officialStatus: 'active',
      documentId: null,
    },
    lastStep: 'fssai-details',
    updatedAt: '2026-12-01T10:00:00.000Z',
    completedAt: null,
  };

  const sameWithNewTimestamp = {
    ...base,
    fssai: { ...base.fssai },
    updatedAt: '2026-12-01T10:05:00.000Z',
  };
  assert.equal(deepEqualIgnoringKeys(base, sameWithNewTimestamp), true);

  const changedDate = {
    ...base,
    fssai: { ...base.fssai, validityDate: '15/01/2030' },
  };
  assert.equal(deepEqualIgnoringKeys(base, changedDate), false);

  const changedStep = {
    ...base,
    lastStep: 'document-review',
  };
  assert.equal(deepEqualIgnoringKeys(base, changedStep), false);
});

test('stable updateRegistration pattern prevents infinite focus loop and skips redundant persistence', async () => {
  let state = null;
  let ref = null;
  let saveCalls = 0;
  let syncCalls = 0;
  let renderCount = 0;

  const initialRecord = {
    schemaVersion: 1,
    profileId: 'ft_1',
    businessId: 'ft_1',
    registrationType: 'FSSAI_REGISTRATION',
    verificationStatus: 'DRAFT',
    fssai: {
      fssaiNumber: '',
      registeredBusinessName: '',
      registeredPremisesAddress: '',
      licenceCategory: 'FSSAI_REGISTRATION',
      issueDate: '',
      validityType: 'unknown',
      validityDate: '',
      officialStatus: 'unknown',
      documentId: null,
    },
    lastStep: 'registration-status',
    updatedAt: '2026-12-01T10:00:00.000Z',
    completedAt: null,
  };

  // Mimics the fixed updateRegistration in useFoodTrust.tsx (stable [] callback + ref + equality guard)
  const updateRegistration = async (updater, step) => {
    const existing = ref;
    const base = existing ?? initialRecord;
    const next = updater(base);
    const withStep = { ...next, lastStep: step ?? next.lastStep };
    if (existing !== null && deepEqualIgnoringKeys(existing, withStep)) {
      return;
    }
    ref = withStep;
    state = withStep;
    renderCount += 1;
    saveCalls += 1;
    syncCalls += 1;
  };

  // Simulate opening fssai-details and focus effect running
  await updateRegistration((prev) => ({ ...prev, lastStep: 'fssai-details' }), 'fssai-details');
  assert.equal(renderCount, 1);
  assert.equal(saveCalls, 1);
  assert.equal(syncCalls, 1);

  // Repeated screen focus / returning from preview / selecting same step must be a no-op
  for (let i = 0; i < 10; i++) {
    await updateRegistration((prev) => ({ ...prev, lastStep: 'fssai-details' }), 'fssai-details');
  }
  assert.equal(renderCount, 1);
  assert.equal(saveCalls, 1);
  assert.equal(syncCalls, 1);

  // Selecting an issue date updates once; selecting the same date again is a no-op
  await updateRegistration(
    (prev) => ({ ...prev, fssai: { ...prev.fssai, issueDate: '10/02/2025' } }),
    'fssai-details'
  );
  await updateRegistration(
    (prev) => ({ ...prev, fssai: { ...prev.fssai, issueDate: '10/02/2025' } }),
    'fssai-details'
  );
  assert.equal(renderCount, 2);
  assert.equal(state.fssai.issueDate, '10/02/2025');

  // Changing validity mode and expiry date updates once
  await updateRegistration(
    (prev) => ({
      ...prev,
      fssai: { ...prev.fssai, validityType: 'dated', validityDate: '10/02/2030' },
    }),
    'fssai-details'
  );
  assert.equal(renderCount, 3);
  assert.equal(state.fssai.validityType, 'dated');
});

test('useFoodTrust.tsx updateRegistration and updatePremisesAssessment use stable refs and zero state deps', async () => {
  const fs = require('node:fs');
  const src = fs.readFileSync('src/hooks/useFoodTrust.tsx', 'utf8');
  assert.match(src, /const updateRegistration = useCallback\([\s\S]*?deepEqualIgnoringKeys\(existing, withStep\)[\s\S]*?\[\]\s*\);/);
  assert.match(src, /const updatePremisesAssessment = useCallback\([\s\S]*?deepEqualIgnoringKeys\(existing, withMeta\)[\s\S]*?\[\]\s*\);/);
});

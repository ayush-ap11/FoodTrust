/**
 * FoodTrust B09.2 — Opt-in Live Development Integration Test Harness
 *
 * Usage (PowerShell):
 *   $env:RUN_LIVE_SUPABASE_WRITE_TEST="true"; node scripts/b092_live_integration_test.mjs
 *
 * Uses synthetic data and two isolated anonymous test identities.
 * Never logs credentials, tokens, URLs, or personal information.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

if (process.env.RUN_LIVE_SUPABASE_WRITE_TEST !== 'true') {
  console.log(
    'Live write test skipped. To run against your dev Supabase project after applying B09.2 SQL:\n' +
      '  $env:RUN_LIVE_SUPABASE_WRITE_TEST="true"; node scripts/b092_live_integration_test.mjs'
  );
  process.exit(0);
}

const envLines = fs.readFileSync('.env.local', 'utf8').split(/\r?\n/);
const env = {};
for (const line of envLines) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2].trim();
}

const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local');
  process.exit(1);
}

const clientA = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const clientB = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

try {
  // 1. Two isolated anonymous test identities
  const authA = await clientA.auth.signInAnonymously();
  assert.ok(!authA.error && authA.data.user?.id, 'Anonymous sign-in A failed');
  const uidA = authA.data.user.id;

  const authB = await clientB.auth.signInAnonymously();
  assert.ok(!authB.error && authB.data.user?.id, 'Anonymous sign-in B failed');

  const suffix = Date.now();
  const localProfileId = `ft_live_${suffix}`;

  // 2. Profile creation & editing (duplicate prevention)
  const pIns = await clientA
    .from('ft_profiles')
    .insert({ owner_id: uidA, local_id: localProfileId, full_name: 'Synthetic Owner', locale: 'en', adult_confirmed: true, is_completed: true })
    .select('id')
    .single();
  assert.ok(!pIns.error && pIns.data?.id, `Profile insert failed: ${pIns.error?.code ?? pIns.error?.message}`);
  const cloudProfileId = pIns.data.id;

  const pUpd = await clientA
    .from('ft_profiles')
    .update({ full_name: 'Synthetic Owner Edited' })
    .eq('id', cloudProfileId)
    .eq('owner_id', uidA)
    .select('id')
    .single();
  assert.ok(!pUpd.error && pUpd.data?.id === cloudProfileId, 'Profile edit failed');

  // 3. Business creation + selections RPC
  const bIns = await clientA
    .from('ft_businesses')
    .insert({ owner_id: uidA, profile_id: cloudProfileId, local_id: localProfileId, name: 'Synthetic Snacks', establishment_type: 'permanent_shop', pin: '411001' })
    .select('id')
    .single();
  assert.ok(!bIns.error && bIns.data?.id, `Business insert failed: ${bIns.error?.code ?? bIns.error?.message}`);
  const cloudBusinessId = bIns.data.id;

  const selRpc = await clientA.rpc('ft_sync_business_selections_v1', {
    p_business_id: cloudBusinessId,
    p_categories: [{ category_id: 'vada_pav_snacks', is_primary: true, custom_label: null }],
    p_foods: [{ food_id: 'fried_food', custom_label: '' }],
  });
  assert.ok(!selRpc.error, `Selection RPC failed: ${selRpc.error?.code ?? selRpc.error?.message}`);

  // 4. Registration sync
  const rIns = await clientA
    .from('ft_registrations')
    .insert({ owner_id: uidA, business_id: cloudBusinessId, declaration: 'NOT_REGISTERED', client_status: 'NOT_PROVIDED' })
    .select('id')
    .single();
  assert.ok(!rIns.error && rIns.data?.id, `Registration insert failed: ${rIns.error?.code ?? rIns.error?.message}`);
  const cloudRegId = rIns.data.id;

  // 5. Dummy PDF upload + ft_documents metadata
  const pdfUuid = crypto.randomUUID().toLowerCase();
  const pdfPath = `${uidA}/${cloudBusinessId}/${pdfUuid}.pdf`;
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
  const pdfUp = await clientA.storage.from('registration-documents').upload(pdfPath, pdfBytes.buffer, { contentType: 'application/pdf', upsert: false });
  assert.ok(!pdfUp.error, `PDF upload failed: ${pdfUp.error?.message}`);

  const docIns = await clientA
    .from('ft_documents')
    .insert({
      owner_id: uidA,
      business_id: cloudBusinessId,
      local_id: `doc_live_${suffix}`,
      kind: 'fssai_certificate',
      registration_id: cloudRegId,
      original_name: null,
      client_status: 'SAVED_LOCALLY',
      metadata: { synthetic: true },
      bucket: 'registration-documents',
      object_path: pdfPath,
      mime: 'application/pdf',
      size_bytes: pdfBytes.byteLength,
    })
    .select('id')
    .single();
  assert.ok(!docIns.error && docIns.data?.id, `ft_documents insert failed: ${docIns.error?.code ?? docIns.error?.message}`);

  // 6. Shared assessment creation + dummy JPEG upload + ft_evidence metadata
  const aIns = await clientA
    .from('ft_assessments')
    .insert({ owner_id: uidA, business_id: cloudBusinessId, local_id: `assess_live_${suffix}`, state: 'draft' })
    .select('id')
    .single();
  assert.ok(!aIns.error && aIns.data?.id, `Assessment insert failed: ${aIns.error?.code ?? aIns.error?.message}`);
  const cloudAssessmentId = aIns.data.id;

  const jpgUuid = crypto.randomUUID().toLowerCase();
  const jpgPath = `${uidA}/${cloudBusinessId}/${cloudAssessmentId}/${jpgUuid}.jpg`;
  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9]);
  const jpgSha = crypto.createHash('sha256').update(jpgBytes).digest('hex');
  const jpgUp = await clientA.storage.from('premises-evidence').upload(jpgPath, jpgBytes.buffer, { contentType: 'image/jpeg', upsert: false });
  assert.ok(!jpgUp.error, `JPEG upload failed: ${jpgUp.error?.message}`);

  const evIns = await clientA
    .from('ft_evidence')
    .insert({
      owner_id: uidA,
      business_id: cloudBusinessId,
      local_id: `photo_live_${suffix}`,
      assessment_id: cloudAssessmentId,
      requirement_id: 'SHOP_EXTERIOR',
      response: 'captured',
      requirement_status: 'captured',
      evidence_status: 'SAVED_LOCALLY',
      bucket: 'premises-evidence',
      object_path: jpgPath,
      captured_at: new Date().toISOString(),
      location_status: 'unavailable',
      sha256: jpgSha,
      metadata: { synthetic: true },
    })
    .select('id')
    .single();
  assert.ok(!evIns.error && evIns.data?.id, `ft_evidence insert failed: ${evIns.error?.code ?? evIns.error?.message}`);

  // 7. Questionnaire sync reusing exact same cloudAssessmentId
  const qRpc = await clientA.rpc('ft_sync_questionnaire_v1', {
    p_business_id: cloudBusinessId,
    p_assessment_id: cloudAssessmentId,
    p_questionnaire_version: '1',
    p_state: 'in_progress',
    p_current_question: 'q_handwash',
    p_applicable_ids: ['q_handwash'],
    p_completed_categories: [],
    p_linked_evidence_ids: [`photo_live_${suffix}`],
    p_completed_at: null,
    p_answers: [
      { question_id: 'q_handwash', answer: { selectedOptionIds: ['yes'] }, question_version: 1, answered_at: new Date().toISOString(), active: true },
    ],
  });
  assert.ok(!qRpc.error, `Questionnaire RPC failed: ${qRpc.error?.code ?? qRpc.error?.message}`);

  // 8. Account isolation: User B cannot read User A's records
  const bReadProfile = await clientB.from('ft_profiles').select('id').eq('id', cloudProfileId);
  assert.equal((bReadProfile.data ?? []).length, 0, 'User B should not see User A profile');

  const bReadDocs = await clientB.from('ft_documents').select('id').eq('id', docIns.data.id);
  assert.equal((bReadDocs.data ?? []).length, 0, 'User B should not see User A document');

  const bReadEvidence = await clientB.from('ft_evidence').select('id').eq('id', evIns.data.id);
  assert.equal((bReadEvidence.data ?? []).length, 0, 'User B should not see User A evidence');

  console.log('LIVE_B092_INTEGRATION_PASS');
} finally {
  await clientA.auth.signOut().catch(() => {});
  await clientB.auth.signOut().catch(() => {});
}

/**
 * Optional single-command database deployment script for FoodTrust Examination Modules (B10.1 -> B10.5).
 * Reads private credentials ONLY from process.env.SUPABASE_DB_URL or .env.db.local (never EXPO_PUBLIC_*).
 * Usage:
 *   node scripts/deploy-exam-db.mjs --dry-run
 *   node scripts/deploy-exam-db.mjs --apply
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = new Set(process.argv.slice(2));
const isApply = args.has('--apply');
const isDryRun = args.has('--dry-run') || !isApply;

function loadPrivateDbUrl() {
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL.trim();
  const envFile = resolve('.env.db.local');
  if (!existsSync(envFile)) return '';
  const lines = readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('SUPABASE_DB_URL=')) {
      return trimmed.slice('SUPABASE_DB_URL='.length).trim().replace(/^["']|["']$/g, '');
    }
  }
  return '';
}

function collectOrderedSqlFiles() {
  const files = [];
  files.push(resolve('supabase/b101/01_exam_question_bank.sql'));
  const seedPartsDir = resolve('supabase/b101/seed_parts');
  if (existsSync(seedPartsDir)) {
    const parts = readdirSync(seedPartsDir)
      .filter((f) => f.endsWith('.sql') && f !== '99_verify_all.sql')
      .sort();
    for (const p of parts) {
      files.push(resolve(seedPartsDir, p));
    }
  }
  files.push(resolve('supabase/b102/01_exam_sessions.sql'));
  files.push(resolve('supabase/b102/02_exam_selection_engine.sql'));
  files.push(resolve('supabase/b104/01_exam_responses.sql'));
  files.push(resolve('supabase/b104/02_exam_response_operations.sql'));
  files.push(resolve('supabase/b105/01_exam_evaluation.sql'));
  files.push(resolve('supabase/b111/01_exam_integrity_events.sql'));
  files.push(resolve('supabase/b112/01_exam_face_integrity_events.sql'));
  files.push(resolve('supabase/b12/01_rating_engine.sql'));
  files.push(resolve('supabase/b13/01_certificate_system.sql'));
  files.push(resolve('supabase/b143/01_premises_mandatory_five.sql'));
  return files;
}

const verifyFiles = [
  resolve('supabase/b101/seed_parts/99_verify_all.sql'),
  resolve('supabase/b102/03_verify_exam_sessions.sql'),
  resolve('supabase/b104/03_verify_exam_responses.sql'),
  resolve('supabase/b105/02_verify_exam_evaluation.sql'),
  resolve('supabase/b111/02_verify_exam_integrity.sql'),
  resolve('supabase/b112/02_verify_exam_face_integrity.sql'),
  resolve('supabase/b12/02_verify_rating_engine.sql'),
  resolve('supabase/b13/02_verify_certificate_system.sql'),
  resolve('supabase/b143/02_verify_premises_mandatory_five.sql'),
];

const migrationFiles = collectOrderedSqlFiles();
for (const f of [...migrationFiles, ...verifyFiles]) {
  if (!existsSync(f)) {
    console.error(`Missing required SQL file: ${f}`);
    process.exit(1);
  }
}

console.log(`FoodTrust Exam DB Deploy (${isDryRun ? 'DRY-RUN / PREFLIGHT' : 'APPLY'})`);
console.log(`Discovered ${migrationFiles.length} ordered SQL migrations and ${verifyFiles.length} verification scripts.`);

if (isDryRun) {
  migrationFiles.forEach((f, idx) => console.log(`  [${idx + 1}] ${f}`));
  console.log('Dry-run preflight passed. Re-run with --apply and SUPABASE_DB_URL in .env.db.local to execute.');
  process.exit(0);
}

const dbUrl = loadPrivateDbUrl();
if (!dbUrl) {
  console.error('SUPABASE_DB_URL is not set in environment or .env.db.local.');
  process.exit(1);
}

let pgMod;
try {
  // eslint-disable-next-line import/no-unresolved
  pgMod = await import('pg');
} catch {
  console.error('Optional dependency "pg" is not installed. Run: npm install --no-save pg');
  process.exit(1);
}

const { Client } = pgMod.default ?? pgMod;
const client = new Client({ connectionString: dbUrl });
await client.connect();

try {
  for (const file of migrationFiles) {
    const sql = readFileSync(file, 'utf8');
    console.log(`Executing: ${file}`);
    await client.query(sql);
  }
  for (const vFile of verifyFiles) {
    const vSql = readFileSync(vFile, 'utf8');
    const res = await client.query(vSql);
    console.log(`Verification (${vFile}):`);
    for (const row of res.rows) {
      console.log(`  [${row.status ?? 'INFO'}] ${row.check_name ?? JSON.stringify(row)}`);
      if (row.status === 'FAIL') {
        throw new Error(`Verification failed in ${vFile}: ${JSON.stringify(row)}`);
      }
    }
  }
  console.log('All examination migrations and verifications succeeded.');
} finally {
  await client.end();
}

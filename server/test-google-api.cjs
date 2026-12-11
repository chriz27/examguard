/**
 * ExamGuard — Isolated Test Suite: Google Service Account (Fase 1)
 * Menjalankan seluruh pengujian pada database SQLite terisolasi di folder temp.
 * Jalankan: node --experimental-sqlite server/test-google-api.cjs
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-google-api-'));
const dbPath = path.join(tmpDir, 'isolated-google-api.db');
process.env.EXAMGUARD_DB_PATH = dbPath;

const { dbApi } = require('./db.cjs');
const googleSA = require('./google-service-account.cjs');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
  }
}

(async () => {
  console.log(`\nExamGuard Google API Isolated Suite — Fase 1 (DB: ${dbPath})\n`);

  // Generate pasangan kunci RSA 2048-bit sintetis untuk uji lokal tanpa menyentuh server Google
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const validSaJson = {
    type: 'service_account',
    project_id: 'examguard-test-12345',
    private_key_id: 'testkey001',
    private_key: privateKey,
    client_email: 'examguard-bot@examguard-test-12345.iam.gserviceaccount.com',
    client_id: '123456789012345678901',
  };

  await test('Validasi JSON Service Account menolak OAuth Client JSON, email non-SA, & private key rusak', () => {
    const r1 = googleSA.validateServiceAccountJson({ web: { client_id: 'abc' } });
    assert.strictEqual(r1.valid, false);

    const r2 = googleSA.validateServiceAccountJson({ ...validSaJson, client_email: 'admin@gmail.com' });
    assert.strictEqual(r2.valid, false);

    const r3 = googleSA.validateServiceAccountJson({ ...validSaJson, private_key: '-----BEGIN PRIVATE KEY-----\nRUSAK\n-----END PRIVATE KEY-----' });
    assert.strictEqual(r3.valid, false);

    const r4 = googleSA.validateServiceAccountJson(validSaJson);
    assert.strictEqual(r4.valid, true);
    assert.strictEqual(r4.data.project_id, 'examguard-test-12345');
    assert.strictEqual(r4.data.client_email, validSaJson.client_email);
  });

  await test('Penandatanganan JWT RS256 valid secara kriptografis (terverifikasi dengan public key)', () => {
    const jwt = googleSA.createServiceAccountJwt(validSaJson);
    const parts = jwt.split('.');
    assert.strictEqual(parts.length, 3, 'JWT harus terdiri dari 3 segmen');

    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    assert.strictEqual(header.alg, 'RS256');
    assert.strictEqual(payload.iss, validSaJson.client_email);
    assert.strictEqual(payload.aud, googleSA.GOOGLE_OAUTH_TOKEN_URL);
    assert.ok(payload.scope.includes('forms.body.readonly'));
    assert.ok(payload.scope.includes('forms.responses.readonly'));
    assert.ok(payload.scope.includes('spreadsheets'));

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const ok = verifier.verify(publicKey, Buffer.from(parts[2], 'base64url'));
    assert.strictEqual(ok, true, 'Signature RS256 harus valid');
  });

  await test('Penyimpanan SA di DB menyembunyikan private_key dari getInstitution() & menyamarkan di DB Browser', () => {
    const inst = dbApi.saveGoogleServiceAccount(validSaJson);
    assert.strictEqual(inst.google_sa_project_id, 'examguard-test-12345');
    assert.strictEqual(inst.google_sa_client_email, validSaJson.client_email);
    assert.strictEqual(inst.google_sa_has_key, true);
    assert.strictEqual(inst.google_sa_private_key, undefined, 'private_key tidak boleh bocor ke getInstitution()');
    assert.strictEqual(inst.google_sheets_api_key, '', 'API Key lama harus kosong');

    const secret = dbApi.getGoogleServiceAccountSecret();
    assert.strictEqual(secret.private_key, privateKey.trim());

    const browser = dbApi.getAdminDbBrowserRows({ table: 'institution', page: 1, limit: 10 });
    assert.strictEqual(browser.success, true);
    assert.strictEqual(browser.rows[0].google_sa_private_key, '••••••••', 'DB Browser wajib menyamarkan google_sa_private_key');
  });

  await test('Penukaran token OAuth2 memakai cache memori (tidak menembak Google berulang dalam 50 menit)', async () => {
    let fetchCalls = 0;
    const mockFetch = async (url, opts) => {
      fetchCalls++;
      assert.strictEqual(url, googleSA.GOOGLE_OAUTH_TOKEN_URL);
      assert.strictEqual(opts.method, 'POST');
      return {
        ok: true,
        status: 200,
        json: async () => ({ access_token: `ya29.mock-token-${fetchCalls}`, expires_in: 3600 }),
      };
    };

    googleSA.clearServiceAccountTokenCache();
    const secret = dbApi.getGoogleServiceAccountSecret();
    const t1 = await googleSA.getServiceAccountAccessToken(secret, { fetchImpl: mockFetch });
    const t2 = await googleSA.getServiceAccountAccessToken(secret, { fetchImpl: mockFetch });
    assert.strictEqual(t1, 'ya29.mock-token-1');
    assert.strictEqual(t2, 'ya29.mock-token-1');
    assert.strictEqual(fetchCalls, 1, 'Panggilan kedua harus menggunakan cache token');

    const t3 = await googleSA.getServiceAccountAccessToken(secret, { fetchImpl: mockFetch, forceRefresh: true });
    assert.strictEqual(t3, 'ya29.mock-token-2');
    assert.strictEqual(fetchCalls, 2, 'forceRefresh harus menukar token baru');
  });

  await test('Aktifkan status terverifikasi & hapus kredensial membersihkan DB secara tuntas', () => {
    const nowIso = new Date().toISOString();
    const activeInst = dbApi.setGoogleServiceAccountStatus({ enabled: true, verified: true, verified_at: nowIso });
    assert.strictEqual(activeInst.google_sa_enabled, true);
    assert.strictEqual(activeInst.google_sa_verified, true);
    assert.strictEqual(activeInst.google_sa_verified_at, nowIso);

    const clearedInst = dbApi.clearGoogleServiceAccount();
    assert.strictEqual(clearedInst.google_sa_project_id, '');
    assert.strictEqual(clearedInst.google_sa_client_email, '');
    assert.strictEqual(clearedInst.google_sa_has_key, false);
    assert.strictEqual(clearedInst.google_sa_enabled, false);
    assert.strictEqual(clearedInst.google_sa_verified, false);
  });

  console.log(`\nRingkasan Fase 1: ${passed} lulus, ${failed} gagal.\n`);
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  process.exit(failed > 0 ? 1 : 0);
})();

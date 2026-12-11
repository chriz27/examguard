#!/usr/bin/env node
/**
 * ExamGuard Stage 5 Isolated Automated Test Suite
 *
 * Menguji pada database SQLite terisolasi (EXAMGUARD_DB_PATH di temp dir):
 * A. Google SSO Server-Side Verification & Reset Integrity:
 *    1. Admin OAuth verify di server menolak token palsu / salah aud dan menyimpan email terverifikasi untuk token sah
 *    2. Admin SSO login cocok dengan email terverifikasi server dan menolak email lain
 *    3. Student Google link memverifikasi token di server, menolak duplikasi email lintas peserta (409), dan menolak email tidak cocok (403)
 *    4. Student SSO login menemukan peserta aktif & konsisten setelah login ulang
 *    5. Reset SSO memutus tautan Google, membersihkan presence, dan menjaga email profil
 * B. Multi-Sample GPS Stability & Hysteresis Engine:
 *    6. Akurasi sangat buruk (±5000m) tidak boleh meloloskan jarak jauh (anti false-pass) -> status 'inconclusive'
 *    7. Hysteresis: setelah masuk radius 100m, drift kecil 115m (< exitRadius 125m) tetap 'inside'
 *    8. Satu lonjakan GPS jauh (500m) tidak mengusir peserta yang sudah di dalam (status 'inconclusive', passed tetap true)
 *    9. Perpindahan nyata di luar radius (3 sampel berturut-turut + melewati gracePeriodMs) -> 'confirmed_outside' (passed: false)
 *   10. Permission denied (code 1) -> 'permission_denied' (passed: false)
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-stage5-'));
const testDbPath = path.join(tmpDir, 'isolated-stage5.db');
process.env.EXAMGUARD_DB_PATH = testDbPath;

const { db, dbApi, setCustomGoogleVerifier } = require('./db.cjs');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
    failed++;
  }
}

async function main() {
  console.log(`\nExamGuard Stage 5 Isolated Suite (DB: ${testDbPath})\n`);

  // Mock verifier deterministik untuk pengujian offline
  const tokenRegistry = {
    'valid-admin-token': {
      aud: 'test-client-id.apps.googleusercontent.com',
      sub: 'sub-admin-001',
      email: 'admin.resmi@sekolah.sch.id',
      name: 'Super Admin Resmi',
      email_verified: true,
    },
    'wrong-aud-token': {
      aud: 'other-app.apps.googleusercontent.com',
      sub: 'sub-bad-001',
      email: 'admin.resmi@sekolah.sch.id',
      name: 'Wrong Aud',
      email_verified: true,
    },
    'other-email-token': {
      aud: 'test-client-id.apps.googleusercontent.com',
      sub: 'sub-other-002',
      email: 'penyusup@gmail.com',
      name: 'Penyusup',
      email_verified: true,
    },
    'student-a-token': {
      aud: 'test-client-id.apps.googleusercontent.com',
      sub: 'sub-stu-a',
      email: 'andi.s5@sekolah.sch.id',
      name: 'Andi S5',
      email_verified: true,
    },
    'student-b-token': {
      aud: 'test-client-id.apps.googleusercontent.com',
      sub: 'sub-stu-b',
      email: 'budi.s5@sekolah.sch.id',
      name: 'Budi S5',
      email_verified: true,
    },
  };

  setCustomGoogleVerifier(async ({ idToken, accessToken, expectedClientId }) => {
    const key = idToken || accessToken;
    const entry = tokenRegistry[key];
    if (!entry) {
      return { success: false, statusCode: 401, message: 'Token Google tidak valid.' };
    }
    if (expectedClientId && entry.aud !== expectedClientId) {
      return { success: false, statusCode: 401, message: 'Token Google tidak cocok dengan Client ID aplikasi ini.' };
    }
    if (!entry.email_verified) {
      return { success: false, statusCode: 401, message: 'Email Google belum terverifikasi.' };
    }
    return { success: true, profile: { ...entry } };
  });

  // Siapkan 2 peserta uji
  const stuARes = dbApi.addStudent({
    nama: 'Andi Stage 5',
    nisn: '0055001101',
    nis: '5501',
    nomor_ujian: '05-001',
    kelas: 'XII IPA 1',
    tingkat: 12,
    email: 'andi.s5@sekolah.sch.id',
    jenis_kelamin: 'L',
  });
  assert.strictEqual(stuARes.success, true);
  const stuA = stuARes.user;

  const stuBRes = dbApi.addStudent({
    nama: 'Budi Stage 5',
    nisn: '0055001102',
    nis: '5502',
    nomor_ujian: '05-002',
    kelas: 'XII IPA 1',
    tingkat: 12,
    email: '',
    jenis_kelamin: 'L',
  });
  assert.strictEqual(stuBRes.success, true);
  const stuB = stuBRes.user;

  console.log('Bagian A — Verifikasi Google SSO Server-Side & Reset SSO:');

  await runTest('Admin OAuth verify di server menolak token salah aud dan menyimpan email terverifikasi untuk token sah', async () => {
    const badRes = await dbApi.verifyAndSaveAdminGoogleOAuth({
      accessToken: 'wrong-aud-token',
      clientId: 'test-client-id.apps.googleusercontent.com',
    });
    assert.strictEqual(badRes.success, false);
    assert.strictEqual(badRes.statusCode, 401);

    const okRes = await dbApi.verifyAndSaveAdminGoogleOAuth({
      accessToken: 'valid-admin-token',
      clientId: 'test-client-id.apps.googleusercontent.com',
    });
    assert.strictEqual(okRes.success, true);
    assert.strictEqual(okRes.verifiedEmail, 'admin.resmi@sekolah.sch.id');
    assert.strictEqual(okRes.institution.google_oauth_verified, true);
    assert.strictEqual(okRes.institution.google_oauth_verified_email, 'admin.resmi@sekolah.sch.id');
  });

  await runTest('Admin SSO login menerima email terverifikasi server & menolak email lain', async () => {
    const denied = await dbApi.verifyAndLoginGoogle({
      idToken: 'other-email-token',
      mode: 'admin',
    });
    assert.strictEqual(denied.success, false);
    assert.strictEqual(denied.statusCode, 403);

    const ok = await dbApi.verifyAndLoginGoogle({
      idToken: 'valid-admin-token',
      mode: 'admin',
    });
    assert.strictEqual(ok.success, true);
    assert.strictEqual(ok.user.role, 'admin');
    assert.strictEqual(ok.verifiedEmail, 'admin.resmi@sekolah.sch.id');
  });

  await runTest('Student Google link memverifikasi token di server, menolak email tidak cocok (403) & duplikat lintas peserta (409)', async () => {
    // Email tidak cocok dengan email terdaftar stuA -> 403
    const mismatch = await dbApi.verifyAndLinkStudentGoogle({
      userId: stuA.id,
      idToken: 'other-email-token',
    });
    assert.strictEqual(mismatch.success, false);
    assert.strictEqual(mismatch.statusCode, 403);

    // Email cocok -> berhasil & google_linked = true di DB
    const linkedA = await dbApi.verifyAndLinkStudentGoogle({
      userId: stuA.id,
      idToken: 'student-a-token',
    });
    assert.strictEqual(linkedA.success, true);
    assert.strictEqual(linkedA.user.google_linked, true);
    assert.strictEqual(linkedA.user.google_email, 'andi.s5@sekolah.sch.id');

    // stuB mencoba menautkan email yang sudah dipakai stuA -> 409 Conflict
    const dup = await dbApi.verifyAndLinkStudentGoogle({
      userId: stuB.id,
      accessToken: 'student-a-token',
    });
    assert.strictEqual(dup.success, false);
    assert.strictEqual(dup.statusCode, 409);
  });

  await runTest('Student SSO login konsisten mengembalikan peserta terverifikasi & Reset SSO membersihkan tautan + presence', async () => {
    const loginRes = await dbApi.verifyAndLoginGoogle({
      accessToken: 'student-a-token',
      mode: 'student',
    });
    assert.strictEqual(loginRes.success, true);
    assert.strictEqual(loginRes.user.id, stuA.id);
    assert.strictEqual(loginRes.user.google_linked, true);

    // Catat presence aktif lalu jalankan Reset SSO
    dbApi.pingPresence({
      sessionKey: 'tab-stu-a-sso',
      userId: stuA.id,
      role: 'student',
      currentView: 'portal',
    });
    assert.strictEqual(dbApi.getPresenceSummary().uniqueOnlineStudents, 1);

    const afterReset = dbApi.resetStudentSSO(stuA.id);
    assert.strictEqual(afterReset.google_linked, false);
    assert.strictEqual(afterReset.google_email, null);
    assert.strictEqual(afterReset.email, 'andi.s5@sekolah.sch.id', 'Email profil harus tetap terjaga');
    assert.strictEqual(dbApi.getPresenceSummary().uniqueOnlineStudents, 0, 'Presence peserta harus dibersihkan saat Reset SSO');
  });

  console.log('\nBagian B — Stabilitas GPS Multi-Sampel & Hysteresis:');

  const gpsModUrl = pathToFileURL(path.resolve(__dirname, '..', 'src', 'utils', 'gpsStability.js')).href;
  const { createGpsStabilityState, evaluateGpsSample, evaluateGpsError } = await import(gpsModUrl);

  const school = { lat: -6.200000, lng: 106.800000 };
  // ~111m per 0.001 derajat lintang
  const insidePoint = { lat: -6.200300, lng: 106.800000 }; // ~33m
  const edgeDriftPoint = { lat: -6.201030, lng: 106.800000 }; // ~115m (di antara 100m enter & 125m exit)
  const farOutsidePoint = { lat: -6.204500, lng: 106.800000 }; // ~500m

  await runTest('Akurasi buruk (±5000m) pada jarak jauh tidak boleh meloloskan peserta (anti false-pass)', async () => {
    let state = createGpsStabilityState({ maxRadiusMeters: 100 });
    state = evaluateGpsSample(state, { ...farOutsidePoint, accuracy: 5000, timestamp: 1000 }, school);
    assert.strictEqual(state.status, 'inconclusive');
    assert.strictEqual(state.passed, false, 'Akurasi ±5000m pada jarak 500m tidak boleh lulus');
  });

  await runTest('Hysteresis: setelah masuk radius 100m, drift kecil 115m (< exitRadius 125m) tetap valid', async () => {
    let state = createGpsStabilityState({ maxRadiusMeters: 100 });
    state = evaluateGpsSample(state, { ...insidePoint, accuracy: 15, timestamp: 1000 }, school);
    assert.strictEqual(state.status, 'inside');
    assert.strictEqual(state.passed, true);

    state = evaluateGpsSample(state, { ...edgeDriftPoint, accuracy: 15, timestamp: 5000 }, school);
    assert.strictEqual(state.status, 'inside', 'Drift 115m masih di bawah ambang keluar 125m');
    assert.strictEqual(state.passed, true);
  });

  await runTest('Satu lonjakan GPS jauh (500m) tidak mengusir peserta yang sudah di dalam radius', async () => {
    let state = createGpsStabilityState({ maxRadiusMeters: 100, requiredOutsideSamples: 3, gracePeriodMs: 20000 });
    state = evaluateGpsSample(state, { ...insidePoint, accuracy: 12, timestamp: 1000 }, school);
    assert.strictEqual(state.passed, true);

    // Lonjakan GPS tiba-tiba 500m
    state = evaluateGpsSample(state, { ...farOutsidePoint, accuracy: 20, timestamp: 6000 }, school);
    assert.strictEqual(state.status, 'inconclusive');
    assert.strictEqual(state.passed, true, 'Satu lonjakan GPS tidak boleh mengusir peserta');

    // Kembali normal ke dalam radius -> counter direset
    state = evaluateGpsSample(state, { ...insidePoint, accuracy: 12, timestamp: 11000 }, school);
    assert.strictEqual(state.status, 'inside');
    assert.strictEqual(state.consecutiveOutsideCount, 0);
  });

  await runTest('Perpindahan nyata keluar radius (3 sampel akurat berturut-turut melewati grace period) -> confirmed_outside', async () => {
    let state = createGpsStabilityState({ maxRadiusMeters: 100, requiredOutsideSamples: 3, gracePeriodMs: 20000 });
    state = evaluateGpsSample(state, { ...insidePoint, accuracy: 12, timestamp: 1000 }, school);
    assert.strictEqual(state.passed, true);

    state = evaluateGpsSample(state, { ...farOutsidePoint, accuracy: 15, timestamp: 10000 }, school);
    assert.strictEqual(state.status, 'inconclusive');
    assert.strictEqual(state.passed, true);

    state = evaluateGpsSample(state, { ...farOutsidePoint, accuracy: 15, timestamp: 20000 }, school);
    assert.strictEqual(state.status, 'inconclusive');
    assert.strictEqual(state.passed, true);

    // Sampel ke-3 pada t=32000 (elapsed 22s >= 20s grace) -> terkonfirmasi di luar
    state = evaluateGpsSample(state, { ...farOutsidePoint, accuracy: 15, timestamp: 32000 }, school);
    assert.strictEqual(state.status, 'confirmed_outside');
    assert.strictEqual(state.passed, false);
  });

  await runTest('Izin GPS ditolak (error code 1) langsung menghasilkan status permission_denied', async () => {
    let state = createGpsStabilityState({ maxRadiusMeters: 100 });
    state = evaluateGpsSample(state, { ...insidePoint, accuracy: 12, timestamp: 1000 }, school);
    state = evaluateGpsError(state, 1, 'User denied Geolocation', 5000);
    assert.strictEqual(state.status, 'permission_denied');
    assert.strictEqual(state.passed, false);
  });

  console.log(`\nRingkasan Tahap 5: ${passed} lulus, ${failed} gagal.\n`);

  setCustomGoogleVerifier(null);
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {}
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

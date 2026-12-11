#!/usr/bin/env node
/**
 * ExamGuard Stage 6 Isolated Automated Test Suite
 *
 * Menguji pada database SQLite terisolasi (EXAMGUARD_DB_PATH di temp dir):
 * 1. Whitelist tabel penjelajah database baca-saja (hanya tabel diizinkan yang terdaftar)
 * 2. Penolakan tabel di luar whitelist & upaya injeksi nama tabel (status 400)
 * 3. Penyamaran field sensitif pada tabel users, institution, dan exam_sessions
 * 4. Pagination & clamping halaman pada penjelajah database baca-saja
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-stage6-'));
const testDbPath = path.join(tmpDir, 'isolated-stage6.db');
process.env.EXAMGUARD_DB_PATH = testDbPath;

const { dbApi } = require('./db.cjs');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
    failed++;
  }
}

console.log(`\nExamGuard Stage 6 Isolated Suite (DB: ${testDbPath})\n`);

// Isi data uji dengan field sensitif
dbApi.updateInstitution({
  ...dbApi.getInstitution(),
  google_client_secret: 'GOCSPX-secret-rahasia-123',
  recaptcha_secret_key: 'recaptcha-secret-xyz',
  ngrok_authtoken: 'ngrok-token-rahasia',
  google_sheets_api_key: 'AIzaSy-secret-key',
});

for (let i = 1; i <= 15; i++) {
  dbApi.addStudent({
    nama: `Peserta DB Browser ${i}`,
    nisn: `00660010${String(i).padStart(2, '0')}`,
    nis: `66${String(i).padStart(2, '0')}`,
    nomor_ujian: `06-${String(i).padStart(3, '0')}`,
    kelas: 'XII IPA 1',
    tingkat: 12,
    jenis_kelamin: 'L',
  });
}

dbApi.saveExamSession({
  id: 'exam-stage6-1',
  subject: 'Biologi',
  title: 'Ujian Stage 6',
  grade_level: 12,
  exam_token: 'RAHASIA',
  finish_token: 'SELESAI',
});

runTest('Whitelist tabel penjelajah database baca-saja hanya memuat tabel resmi', () => {
  const tables = dbApi.getAdminDbBrowserTables();
  assert.ok(Array.isArray(tables) && tables.length === 10);
  const names = tables.map((t) => t.name);
  assert.ok(names.includes('users') && names.includes('institution') && names.includes('exam_sessions'));
  assert.ok(!names.includes('auth_sessions'), 'Tabel auth_sessions tidak boleh terbuka di DB browser');
  assert.ok(!names.includes('sqlite_master'));
});

runTest('Menolak tabel di luar whitelist & upaya injeksi nama tabel (400)', () => {
  for (const badTable of ['sqlite_master', 'auth_sessions', 'users; DROP TABLE users;--', '', 'unknown_table']) {
    const res = dbApi.getAdminDbBrowserRows({ table: badTable, page: 1, limit: 10 });
    assert.strictEqual(res.success, false, `Tabel "${badTable}" harus ditolak`);
    assert.strictEqual(res.statusCode, 400);
  }
});

runTest('Field sensitif pada institution, users, dan exam_sessions disamarkan otomatis', () => {
  const instRes = dbApi.getAdminDbBrowserRows({ table: 'institution', page: 1, limit: 5 });
  assert.strictEqual(instRes.success, true);
  assert.strictEqual(instRes.rows[0].google_client_secret, '••••••••');
  assert.strictEqual(instRes.rows[0].recaptcha_secret_key, '••••••••');
  assert.strictEqual(instRes.rows[0].ngrok_authtoken, '••••••••');
  assert.strictEqual(instRes.rows[0].google_sheets_api_key, '••••••••');

  const usersRes = dbApi.getAdminDbBrowserRows({ table: 'users', page: 1, limit: 5 });
  assert.strictEqual(usersRes.success, true);
  assert.ok(usersRes.rows.every((r) => r.password === '••••••••' || r.password === ''), 'Password wajib disamarkan');

  const examRes = dbApi.getAdminDbBrowserRows({ table: 'exam_sessions', page: 1, limit: 5 });
  assert.strictEqual(examRes.success, true);
  assert.strictEqual(examRes.rows[0].exam_token, '••••••••');
  assert.strictEqual(examRes.rows[0].finish_token, '••••••••');
});

runTest('Pagination & clamping halaman bekerja konsisten pada tabel users', () => {
  const p1 = dbApi.getAdminDbBrowserRows({ table: 'users', page: 1, limit: 5 });
  assert.strictEqual(p1.success, true);
  assert.strictEqual(p1.rows.length, 5);
  assert.ok(p1.pagination.total >= 15);
  assert.ok(p1.pagination.totalPages >= 3);

  const clamped = dbApi.getAdminDbBrowserRows({ table: 'users', page: 999, limit: 5 });
  assert.strictEqual(clamped.pagination.page, clamped.pagination.totalPages, 'Halaman melebihi batas harus di-clamp ke halaman terakhir');
});

console.log(`\nRingkasan Tahap 6: ${passed} lulus, ${failed} gagal.\n`);

try {
  fs.rmSync(tmpDir, { recursive: true, force: true });
} catch {}

process.exit(failed > 0 ? 1 : 0);

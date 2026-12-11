#!/usr/bin/env node
/**
 * ExamGuard Stage 4 Isolated Automated Test Suite
 *
 * Menguji pada database SQLite terisolasi (EXAMGUARD_DB_PATH di temp dir):
 * 1. Deduplikasi multi-tab: 2 tab dari 1 peserta aktif = 1 peserta online unik
 * 2. Akun peserta nonaktif tidak dihitung sebagai peserta online
 * 3. Logout eksplisit menghapus presence seketika
 * 4. Heartbeat basi (> 75 detik) otomatis dianggap offline
 * 5. Idle timeout server-side: peserta di portal (> 15 menit) -> expired,
 *    peserta di halaman exam (iframe GForm, > 25 menit) -> tetap aktif (tidak false-logout),
 *    admin/proktor (> 30 menit) -> expired
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-stage4-'));
const testDbPath = path.join(tmpDir, 'isolated-stage4.db');
process.env.EXAMGUARD_DB_PATH = testDbPath;

const { db, dbApi } = require('./db.cjs');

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

console.log(`\nExamGuard Stage 4 Isolated Suite (DB: ${testDbPath})\n`);

// Siapkan 2 peserta (1 aktif, 1 nonaktif) + 1 sesi ujian
const activeStudentRes = dbApi.addStudent({
  nama: 'Peserta Aktif Presence',
  nisn: '0044001122',
  nis: '4401',
  nomor_ujian: '01-044-001',
  kelas: 'XII IPA 1',
  tingkat: 12,
  ruang: 'Ruang 01',
  jenis_kelamin: 'L',
  is_active: true,
});
assert.strictEqual(activeStudentRes.success, true);
const activeStudent = activeStudentRes.user;

const inactiveStudentRes = dbApi.addStudent({
  nama: 'Peserta Nonaktif Presence',
  nisn: '0044001123',
  nis: '4402',
  nomor_ujian: '01-044-002',
  kelas: 'XII IPA 1',
  tingkat: 12,
  ruang: 'Ruang 01',
  jenis_kelamin: 'P',
  is_active: false,
});
assert.strictEqual(inactiveStudentRes.success, true);
const inactiveStudent = inactiveStudentRes.user;
// Pastikan status nonaktif tersimpan di DB
db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(inactiveStudent.id);

const exam = dbApi.saveExamSession({
  id: 'exam-stage4-1',
  title: 'Ujian Presence Stage 4',
  subject: 'Informatika',
  grade_level: 12,
  duration_minutes: 90,
  is_active: true,
});

runTest('Multi-tab 1 peserta aktif dihitung 1 online unik & peserta nonaktif dikecualikan', () => {
  const nowIso = new Date().toISOString();
  dbApi.pingPresence({
    sessionKey: 'tab-active-1',
    userId: activeStudent.id,
    role: 'student',
    currentView: 'portal',
    examSessionId: null,
    lastActivityAt: nowIso,
  });
  dbApi.pingPresence({
    sessionKey: 'tab-active-2',
    userId: activeStudent.id,
    role: 'student',
    currentView: 'exam',
    examSessionId: exam.id,
    lastActivityAt: nowIso,
  });
  // Peserta nonaktif mengirim ping -> tidak boleh muncul di daftar online aktif
  dbApi.pingPresence({
    sessionKey: 'tab-inactive-1',
    userId: inactiveStudent.id,
    role: 'student',
    currentView: 'portal',
    examSessionId: null,
    lastActivityAt: nowIso,
  });

  const summary = dbApi.getPresenceSummary();
  assert.strictEqual(summary.uniqueOnlineStudents, 1, 'Multi-tab 1 peserta aktif harus dihitung 1');
  assert.deepStrictEqual(summary.onlineStudentIds, [activeStudent.id]);
  assert.ok(Array.isArray(summary.onlineByExam[exam.id]) && summary.onlineByExam[exam.id].length === 1, 'Peserta pada sesi exam harus terhitung 1');
});

runTest('Logout eksplisit menghapus presence seketika (per tab dan seluruh sesi user)', () => {
  dbApi.removePresence({ sessionKey: 'tab-active-1' });
  let summary = dbApi.getPresenceSummary();
  assert.strictEqual(summary.uniqueOnlineStudents, 1, 'Masih ada tab-active-2 yang online');

  dbApi.removePresence({ userId: activeStudent.id });
  summary = dbApi.getPresenceSummary();
  assert.strictEqual(summary.uniqueOnlineStudents, 0, 'Setelah logout user, online unik harus 0');
});

runTest('Heartbeat basi (> 75 detik) otomatis dianggap offline', () => {
  const nowIso = new Date().toISOString();
  dbApi.pingPresence({
    sessionKey: 'tab-stale-1',
    userId: activeStudent.id,
    role: 'student',
    currentView: 'portal',
    lastActivityAt: nowIso,
  });
  assert.strictEqual(dbApi.getPresenceSummary().uniqueOnlineStudents, 1);

  // Mundurkan last_heartbeat_at menjadi 90 detik lalu (epoch ms)
  const staleMs = Date.now() - 90 * 1000;
  db.prepare('UPDATE user_presence SET last_heartbeat_at = ? WHERE session_key = ?')
    .run(staleMs, 'tab-stale-1');

  const summary = dbApi.getPresenceSummary();
  assert.strictEqual(summary.uniqueOnlineStudents, 0, 'Heartbeat > 75 detik harus otomatis offline');
});

runTest('Idle timeout server-side: portal peserta > 15 menit -> expired, halaman exam -> kebal false-logout', () => {
  // 1. Peserta di halaman exam dengan lastActivityAt 25 menit lalu TIDAK boleh expired
  const twentyFiveMinAgo = new Date(Date.now() - 25 * 60 * 1000).toISOString();
  const examRes = dbApi.pingPresence({
    sessionKey: 'tab-exam-safe',
    userId: activeStudent.id,
    role: 'student',
    currentView: 'exam',
    examSessionId: exam.id,
    lastActivityAt: twentyFiveMinAgo,
  });
  assert.strictEqual(examRes.expired, false, 'Peserta sedang ujian iframe tidak boleh kena false idle logout');
  assert.strictEqual(dbApi.getPresenceSummary().uniqueOnlineStudents, 1);

  // 2. Peserta di halaman portal dengan lastActivityAt 16 menit lalu HARUS expired
  const sixteenMinAgo = new Date(Date.now() - 16 * 60 * 1000).toISOString();
  const portalRes = dbApi.pingPresence({
    sessionKey: 'tab-portal-idle',
    userId: activeStudent.id,
    role: 'student',
    currentView: 'portal',
    examSessionId: null,
    lastActivityAt: sixteenMinAgo,
  });
  assert.strictEqual(portalRes.expired, true, 'Peserta idle > 15 menit di portal harus expired');
  assert.strictEqual(portalRes.reason, 'idle_timeout');
  assert.strictEqual(portalRes.idleLimitMinutes, 15);
});

runTest('Idle timeout server-side: admin/proktor idle > 30 menit -> expired', () => {
  const adminUser = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  assert.ok(adminUser && adminUser.id, 'Akun admin default harus tersedia');

  const twentyMinAgo = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const stillActive = dbApi.pingPresence({
    sessionKey: 'tab-admin-1',
    userId: adminUser.id,
    role: 'admin',
    currentView: 'admin',
    lastActivityAt: twentyMinAgo,
  });
  assert.strictEqual(stillActive.expired, false, 'Admin idle 20 menit (< 30 menit) masih aktif');

  const thirtyOneMinAgo = new Date(Date.now() - 31 * 60 * 1000).toISOString();
  const expiredRes = dbApi.pingPresence({
    sessionKey: 'tab-admin-1',
    userId: adminUser.id,
    role: 'admin',
    currentView: 'admin',
    lastActivityAt: thirtyOneMinAgo,
  });
  assert.strictEqual(expiredRes.expired, true, 'Admin idle > 30 menit harus expired');
  assert.strictEqual(expiredRes.idleLimitMinutes, 30);
});

console.log(`\nRingkasan Tahap 4: ${passed} lulus, ${failed} gagal.\n`);

try {
  fs.rmSync(tmpDir, { recursive: true, force: true });
} catch {}

process.exit(failed > 0 ? 1 : 0);

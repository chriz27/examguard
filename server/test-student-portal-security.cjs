'use strict';
/**
 * ExamGuard Isolated Regression Suite — Audit Portal Peserta (Step 1–6)
 * Menguji keamanan sesi, QR login, Device Lock, ganti password server-side,
 * anti-bypass LOCKED, anti-manipulasi timer heartbeat, dan max_violations = 0.
 *
 * TIDAK menyentuh examguard.db operasional (isolasi via EXAMGUARD_DB_PATH di os.tmpdir).
 * Jalankan: node --experimental-sqlite server/test-student-portal-security.cjs
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-student-sec-'));
const dbPath = path.join(tmpDir, 'isolated-student-sec.db');
process.env.EXAMGUARD_DB_PATH = dbPath;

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

console.log(`\nExamGuard Student Portal Security & Integrity Suite (DB: ${dbPath})\n`);

try {
  // Seed peserta uji & sesi ujian
  const addRes = dbApi.addStudent({
    nama: 'Peserta Audit Keamanan',
    nisn: '0099887766',
    nis: '2026001',
    nomor_ujian: 'UJ-001',
    kelas: '9A',
    tingkat: 9,
    ruang: 'Ruang 01',
    email: 'peserta.audit@sekolah.sch.id',
    is_active: true,
    is_verified: true,
  });
  assert.equal(addRes.success, true);
  const stu = addRes.user;

  const unverifiedRes = dbApi.addStudent({
    nama: 'Peserta Belum Verifikasi',
    nisn: '0099887700',
    nis: '2026002',
    nomor_ujian: 'UJ-002',
    kelas: '9A',
    tingkat: 9,
    ruang: 'Ruang 01',
    is_active: true,
    is_verified: false,
  });
  assert.equal(unverifiedRes.success, true);

  const exam = dbApi.saveExamSession({
    id: 'EX-SEC-01',
    subject: 'Matematika',
    title: 'Uji Keamanan Portal Peserta',
    grade_level: 9,
    gform_base_url: 'https://docs.google.com/forms/d/e/1FAIpQLSecTest/viewform',
    exam_token: 'AMANAA',
    finish_token: 'TUTUPA',
    duration_minutes: 60,
    is_active: true,
  });

  runTest('Login kredensial menerbitkan token sesi, menyembunyikan password/login_token, & menolak akun belum terverifikasi', () => {
    const okLogin = dbApi.authenticateCredentials('0099887766', '2026001', 'DEV-A');
    assert.equal(okLogin.ok, true);
    assert.ok(okLogin.token && okLogin.token.length >= 32, 'Token sesi wajib diterbitkan');
    assert.equal(okLogin.user.password, '', 'Password tidak boleh dikirim ke peserta');
    assert.equal(okLogin.user.login_token, '', 'login_token tidak boleh dikirim ke peserta');

    const resolved = dbApi.resolveAuthSession(okLogin.token);
    assert.equal(resolved.role, 'student');
    assert.equal(resolved.userId, stu.id);

    const badPass = dbApi.authenticateCredentials('0099887766', 'SALAH', 'DEV-A');
    assert.equal(badPass.ok, false);

    const unvLogin = dbApi.authenticateCredentials('0099887700', '2026002', 'DEV-A');
    assert.equal(unvLogin.ok, false);
    assert.equal(unvLogin.statusCode, 403);

    dbApi.revokeAuthSession(okLogin.token);
    assert.equal(dbApi.resolveAuthSession(okLogin.token), null, 'Token wajib tidak berlaku setelah logout');
  });

  runTest('Device Lock di server menolak perangkat berbeda saat lock_device_enabled aktif', () => {
    dbApi.saveUser({ ...stu, active_device_id: 'DEV-LOCKED-1' });
    const blocked = dbApi.authenticateCredentials('0099887766', '2026001', 'DEV-OTHER-2');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, 'DEVICE_LOCKED');

    const allowed = dbApi.authenticateCredentials('0099887766', '2026001', 'DEV-LOCKED-1');
    assert.equal(allowed.ok, true);
  });

  runTest('QR Login hanya menerima login_token rahasia & menolak fallback NISN/username', () => {
    const fakeQrNisn = dbApi.authenticateQrToken('0099887766', 'DEV-LOCKED-1');
    assert.equal(fakeQrNisn.ok, false, 'NISN tidak boleh bisa dipakai sebagai token QR');

    const realQr = dbApi.authenticateQrToken(stu.login_token, 'DEV-LOCKED-1');
    assert.equal(realQr.ok, true);
    assert.ok(realQr.token);
  });

  runTest('Ganti kata sandi peserta server-side memvalidasi sandi lama & menyimpan sandi baru di SQLite', () => {
    const wrongOld = dbApi.changeStudentPasswordServer(stu.id, 'SALAH123', 'Baru@2026');
    assert.equal(wrongOld.success, false);

    const tooShort = dbApi.changeStudentPasswordServer(stu.id, '2026001', '123');
    assert.equal(tooShort.success, false);

    const changed = dbApi.changeStudentPasswordServer(stu.id, '2026001', 'Baru@2026');
    assert.equal(changed.success, true);
    assert.equal(changed.user.password, '', 'Respons ganti sandi tidak boleh mengembalikan password plaintext');

    const loginNew = dbApi.authenticateCredentials('0099887766', 'Baru@2026', 'DEV-LOCKED-1');
    assert.equal(loginNew.ok, true, 'Login dengan sandi baru wajib berhasil');
  });

  runTest('finishExamAttempt menolak penyelesaian (403) jika status attempt masih LOCKED', () => {
    const started = dbApi.startExamAttempt(stu.id, exam.id, { examToken: 'AMANAA', bypassSchedule: true });
    assert.equal(started.success, true);

    dbApi.saveAttempt({
      ...started.attempt,
      status: 'LOCKED',
      violation_count: 3,
      last_violation_reason: 'Keluar fullscreen 3x',
    });

    const finLocked = dbApi.finishExamAttempt(stu.id, exam.id, { attemptRevision: 1 });
    assert.equal(finLocked.success, false);
    assert.equal(finLocked.statusCode, 403);
  });

  runTest('Heartbeat menolak manipulasi waktu mundur ke 0 (anti-tamper timer)', () => {
    dbApi.proctorUnlockAttempt(stu.id, exam.id);
    const hb1 = dbApi.updateAttemptHeartbeat(stu.id, exam.id, 120, 25, 1);
    assert.ok(hb1.time_spent_seconds >= 120);

    const hbTamper = dbApi.updateAttemptHeartbeat(stu.id, exam.id, 0, 25, 1);
    assert.ok(hbTamper.time_spent_seconds >= 120, 'time_spent_seconds tidak boleh turun kembali ke 0');
  });

  runTest('max_violations = 0 (Mode Bebas / Unlimited) tidak diubah menjadi 3', () => {
    const inst = dbApi.getInstitution();
    dbApi.updateInstitution({ ...inst, max_violations: 0 });
    const refreshed = dbApi.getInstitution();
    assert.equal(refreshed.max_violations, 0, 'max_violations 0 harus tetap 0');
  });

  runTest('pingPresence dengan idleElapsedMs kebal terhadap selisih jam klien-server (clock skew)', () => {
    const nowMs = Date.now();
    // Simulasikan jam klien tertinggal 25 menit (lastActivityAt jauh di masa lalu), tetapi idleElapsedMs baru 30 detik
    const resOk = dbApi.pingPresence({
      userId: stu.id,
      role: 'student',
      sessionKey: 'tab-skew-1',
      currentView: 'portal',
      lastActivityAt: nowMs - (25 * 60 * 1000),
      idleElapsedMs: 30 * 1000,
      nowMs,
    });
    assert.equal(resOk.success, true);
    assert.equal(resOk.expired, false);

    // Jika idleElapsedMs benar-benar melewati batas 15 menit di portal -> expired
    const resExpired = dbApi.pingPresence({
      userId: stu.id,
      role: 'student',
      sessionKey: 'tab-skew-1',
      currentView: 'portal',
      lastActivityAt: nowMs,
      idleElapsedMs: 16 * 60 * 1000,
      nowMs,
    });
    assert.equal(resExpired.expired, true);
    assert.equal(resExpired.reason, 'idle_timeout');

    // Jika sedang di halaman exam, tetap kebal walau idleElapsedMs besar
    const resExam = dbApi.pingPresence({
      userId: stu.id,
      role: 'student',
      sessionKey: 'tab-skew-2',
      currentView: 'exam',
      examSessionId: exam.id,
      lastActivityAt: nowMs - (30 * 60 * 1000),
      idleElapsedMs: 30 * 60 * 1000,
      nowMs,
    });
    assert.equal(resExam.success, true);
    assert.equal(resExam.expired, false);
  });

  runTest('Pengumuman Login Peserta default OFF, teks standar sesuai, & pemotongan maks 150 karakter Unicode', () => {
    const inst = dbApi.getInstitution();
    assert.equal(inst.login_announcement_enabled, false, 'Default pengumuman login harus OFF');
    assert.equal(
      inst.login_announcement_text,
      'Pastikan gunakan aplikasi browser resmi dari playstore atau app store dan jangan gunakan atau non-aktifkan VPN.'
    );

    const longWithEmoji = '📢 ' + 'A'.repeat(170);
    const updated = dbApi.updateInstitution({
      ...inst,
      login_announcement_enabled: true,
      login_announcement_text: longWithEmoji,
    });
    assert.equal(updated.login_announcement_enabled, true);
    assert.equal(Array.from(updated.login_announcement_text).length, 150, 'Teks pengumuman harus terpotong tepat 150 karakter Unicode');
    assert.ok(updated.login_announcement_text.startsWith('📢 '), 'Emoji di awal harus tetap utuh');
  });

  runTest('Validasi sesi boot (resolveAuthSession) menolak token kosong/palsu dan menerima token aktif', () => {
    assert.equal(dbApi.resolveAuthSession(''), null);
    assert.equal(dbApi.resolveAuthSession('token-palsu-123'), null);
    const tok = dbApi.createAuthSession(stu.id);
    const sess = dbApi.resolveAuthSession(tok);
    assert.ok(sess && sess.userId === stu.id && sess.role === 'student');
    dbApi.revokeAuthSession(tok);
    assert.equal(dbApi.resolveAuthSession(tok), null);
  });

  console.log(`\nRingkasan Uji Portal Peserta & Admin: ${passed} lulus, ${failed} gagal.\n`);
  process.exitCode = failed > 0 ? 1 : 0;
} finally {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch { }
}

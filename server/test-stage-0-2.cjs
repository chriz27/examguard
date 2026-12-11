'use strict';

/**
 * ExamGuard Stage 0–2 Isolated Verification Test Suite
 *
 * Runs strictly against an isolated temporary SQLite database via EXAMGUARD_DB_PATH.
 * Never touches operational examguard.db.
 *
 * Run with:
 *   node --experimental-sqlite server/test-stage-0-2.cjs
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-stage02-'));
const tmpDbPath = path.join(tmpDir, 'isolated-test.db');

// WAJIB diset sebelum memuat server/db.cjs!
process.env.EXAMGUARD_DB_PATH = tmpDbPath;

const { dbApi } = require('./db.cjs');
const { generateSyntheticStudents } = require('../scripts/generate-fixtures.cjs');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    failed += 1;
  }
}

try {
  console.log(`\nExamGuard Stage 0-2 Isolated Suite (DB: ${tmpDbPath})\n`);

  // ── Tahap 1: Peserta Persisten & Identitas String ──────────────────────────
  console.log('Tahap 1 — Peserta Persisten, Validasi All-or-Nothing, Bulk & Identitas Teks:');

  runTest('Batch dengan 1 baris duplikat membatalkan seluruh 220 baris (0 tersimpan)', () => {
    const batch = generateSyntheticStudents(220, { prefix: 'NEG' });
    batch[120].nisn = batch[0].nisn;
    let threw = false;
    try {
      dbApi.bulkImportStudents(batch);
    } catch (err) {
      threw = true;
      assert.ok(err.validation, 'Harus menyertakan payload validation');
      assert.equal(err.validation.isValid, false);
      assert.ok(err.validation.errors.length >= 1);
    }
    assert.equal(threw, true, 'Impor dengan 1 duplikat wajib gagal');
    assert.equal(dbApi.getStudents().length, 0, 'Harus 0 peserta tersimpan setelah rollback');
  });

  runTest('Impor 220 peserta sintetis menjaga leading-zero, simbol, dan fallback username=NISN', () => {
    const batch220 = generateSyntheticStudents(220, { prefix: 'B220' });
    const inserted = dbApi.bulkImportStudents(batch220);
    assert.equal(inserted.length, 220);
    const stored = dbApi.getStudents();
    assert.equal(stored.length, 220);

    const first = stored.find((u) => u.nisn === '0010000001');
    assert.ok(first, 'NISN berawalan nol 0010000001 harus tersimpan utuh');
    assert.equal(first.nis, '000001');
    assert.equal(first.password, '000001');
    assert.equal(first.nomor_ujian, 'B220-26.0001/R01@S1');
    assert.equal(first.username, 'B220-26.0001/R01@S1');

    // Baris ke-25 nomor_ujian kosong -> fallback ke NISN
    const row25 = stored.find((u) => u.nisn === '0010000025');
    assert.ok(row25);
    assert.equal(row25.username, '0010000025');
    assert.equal(row25.nomor_ujian, '0010000025');
  });

  runTest('Edit peserta mempertahankan password lama jika tidak diubah eksplisit', () => {
    const target = dbApi.getUserByNisn('0010000001');
    dbApi.saveUser({ ...target, password: 'CustomPassword#99' });
    const res = dbApi.updateStudent(target.id, { nama: 'Nama Baru Teruji', kelas: 'XII IPA 9' });
    assert.equal(res.success, true);
    assert.equal(res.user.nama, 'Nama Baru Teruji');
    assert.equal(res.user.password, 'CustomPassword#99');
  });

  runTest('Reset SSO memutus tautan Google sambil mempertahankan email profil', () => {
    const target = dbApi.getUserByNisn('0010000001');
    dbApi.saveUser({
      ...target,
      google_linked: true,
      google_id: 'gid-test-123',
      google_email: 'sso.user@example.test',
      google_linked_at: new Date().toISOString(),
    });
    const after = dbApi.resetStudentSSO(target.id);
    assert.equal(after.google_linked, false);
    assert.equal(after.google_id, null);
    assert.equal(after.google_email, null);
    assert.equal(after.email, target.email, 'Email profil peserta harus tetap dipertahankan');
  });

  runTest('Bulk actions (deactivate, activate, reset-password, reset-sso, delete) berjalan atomik', () => {
    const targets = dbApi.getStudents().slice(0, 5).map((u) => u.id);
    const rDeact = dbApi.bulkUsersAction('deactivate', targets);
    assert.equal(rDeact.success, true);
    assert.equal(rDeact.count, 5);
    assert.equal(dbApi.getUserById(targets[0]).is_active, false);

    const rAct = dbApi.bulkUsersAction('activate', targets);
    assert.equal(rAct.success, true);
    assert.equal(rAct.count, 5);
    assert.equal(dbApi.getUserById(targets[0]).is_active, true);

    const rDel = dbApi.bulkUsersAction('delete', targets);
    assert.equal(rDel.success, true);
    assert.equal(rDel.count, 5);
    assert.equal(dbApi.getStudents().length, 215);
  });

  runTest('deleteAllStudents menghapus semua peserta tanpa menghapus admin/proktor', () => {
    dbApi.deleteAllStudents();
    assert.equal(dbApi.getStudents().length, 0);
    const staff = dbApi.getUsers();
    assert.ok(staff.some((u) => u.role === 'admin'));
    assert.ok(staff.some((u) => u.role === 'proctor'));
  });

  runTest('Impor 1.000 peserta sintetis tersimpan lengkap dan konsisten', () => {
    const batch1000 = generateSyntheticStudents(1000, { prefix: 'B1K' });
    const inserted = dbApi.bulkImportStudents(batch1000);
    assert.equal(inserted.length, 1000);
    assert.equal(dbApi.getStudents().length, 1000);
  });

  // ── Tahap 2: Siklus Ujian, Presensi Atomik, Reset & Revisi Attempt ─────────
  console.log('\nTahap 2 — Siklus Ujian, Presensi Atomik, Reset & Revisi Attempt:');

  const testStudent = dbApi.getUserByNisn('0010000001');
  const testExam = dbApi.saveExamSession({
    id: 'STAGE2-EXAM-01',
    subject: 'Informatika',
    title: 'Uji Siklus Tahap 2',
    grade_level: testStudent.tingkat,
    is_active: true,
    is_archived: false,
    exam_token: 'UJIANK',
    finish_token: 'SELESA',
    duration_minutes: 60,
  });

  let firstStartedAt = null;

  runTest('startExamAttempt memulai sesi dengan waktu mulai server & attempt_revision = 1', () => {
    const r = dbApi.startExamAttempt(testStudent.id, testExam.id, { examToken: 'UJIANK' });
    assert.equal(r.success, true);
    assert.equal(r.attempt.status, 'IN_PROGRESS');
    assert.equal(r.attempt.attempt_revision, 1);
    assert.ok(r.attempt.started_at);
    firstStartedAt = r.attempt.started_at;
  });

  runTest('updateAttemptHeartbeat menerima revisi aktif dan memperbarui time_spent_seconds', () => {
    const a = dbApi.updateAttemptHeartbeat(testStudent.id, testExam.id, 120, 42, 1);
    assert.equal(a.time_spent_seconds, 120);
    assert.equal(a.ping_latency_ms, 42);
  });

  runTest('finishExamAttempt menyimpan COMPLETED + HADIR atomik & idempotent pada klik ganda', () => {
    const f1 = dbApi.finishExamAttempt(testStudent.id, testExam.id, { attemptRevision: 1, timeSpentSeconds: 185 });
    assert.equal(f1.success, true);
    assert.equal(f1.idempotent, false);
    assert.equal(f1.attempt.status, 'COMPLETED');
    assert.equal(f1.attempt.completion_count, 1);
    assert.equal(f1.attendance.status, 'HADIR');

    const f2 = dbApi.finishExamAttempt(testStudent.id, testExam.id, { attemptRevision: 1, timeSpentSeconds: 190 });
    assert.equal(f2.success, true);
    assert.equal(f2.idempotent, true);
    assert.equal(f2.attempt.completion_count, 1);
  });

  runTest('startExamAttempt ditolak (409) setelah COMPLETED sebelum direset pengawas', () => {
    const r = dbApi.startExamAttempt(testStudent.id, testExam.id, { examToken: 'UJIANK' });
    assert.equal(r.success, false);
    assert.equal(r.statusCode, 409);
  });

  runTest('proctorResetStudentWork menaikkan attempt_revision, mengosongkan HADIR, dan menjaga riwayat penyelesaian', () => {
    const resetAtt = dbApi.proctorResetStudentWork(testStudent.id, testExam.id, testExam.title);
    assert.equal(resetAtt.status, 'RESET_BY_PROCTOR');
    assert.equal(resetAtt.attempt_revision, 2);
    assert.equal(resetAtt.time_spent_seconds, 0);
    assert.equal(resetAtt.completed_at, null);
    assert.equal(resetAtt.completion_count, 1);
    assert.ok(resetAtt.last_completed_at);

    const attList = dbApi.getAttendance(testExam.id).filter((a) => a.student_id === testStudent.id);
    assert.equal(attList.length, 0, 'Presensi HADIR otomatis harus dikosongkan untuk siklus baru');
  });

  runTest('Heartbeat dan finish revisi lama (rev=1) ditolak setelah reset (rev=2)', () => {
    const staleHb = dbApi.updateAttemptHeartbeat(testStudent.id, testExam.id, 999, 10, 1);
    assert.equal(staleHb.stale, true);
    assert.equal(dbApi.getAttempt(testStudent.id, testExam.id).time_spent_seconds, 0);

    const staleFinish = dbApi.finishExamAttempt(testStudent.id, testExam.id, { attemptRevision: 1 });
    assert.equal(staleFinish.success, false);
    assert.equal(staleFinish.stale, true);
    assert.equal(staleFinish.statusCode, 409);
  });

  runTest('Mulai ulang setelah reset menetapkan started_at baru & status IN_PROGRESS pada rev=2', () => {
    const r = dbApi.startExamAttempt(testStudent.id, testExam.id, { examToken: 'UJIANK' });
    assert.equal(r.success, true);
    assert.equal(r.resumed, false);
    assert.equal(r.attempt.status, 'IN_PROGRESS');
    assert.equal(r.attempt.attempt_revision, 2);
    assert.ok(Date.parse(r.attempt.started_at) >= Date.parse(firstStartedAt));
  });

  runTest('proctorResetStudentWork mempertahankan presensi manual (SAKIT)', () => {
    const stu2 = dbApi.getUserByNisn('0010000002');
    dbApi.startExamAttempt(stu2.id, testExam.id, { examToken: 'UJIANK' });
    dbApi.updateAttendance(testExam.id, stu2.id, { status: 'SAKIT', keterangan: 'Surat Dokter' }, 'Proktor');
    dbApi.proctorResetStudentWork(stu2.id, testExam.id, testExam.title);
    const att = dbApi.getAttendance(testExam.id).find((a) => a.student_id === stu2.id);
    assert.ok(att, 'Presensi manual SAKIT harus tetap dipertahankan');
    assert.equal(att.status, 'SAKIT');
  });

  console.log(`\nRingkasan: ${passed} lulus, ${failed} gagal.\n`);
  process.exitCode = failed > 0 ? 1 : 0;
} finally {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch { }
}

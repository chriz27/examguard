'use strict';

/**
 * ExamGuard Stage 3 Isolated Verification Test Suite
 *
 * Tests Stage 3 token rules (uppercase A-Z, max 10 chars), hidden token protection,
 * cross-exam token rejection, default/override finish_token_lead_minutes (including 0),
 * and bulk exam archive/restore/delete against an isolated temporary SQLite DB.
 *
 * Run with:
 *   node --experimental-sqlite server/test-stage-3.cjs
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-stage3-'));
const tmpDbPath = path.join(tmpDir, 'isolated-stage3.db');

process.env.EXAMGUARD_DB_PATH = tmpDbPath;

const { dbApi } = require('./db.cjs');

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
  console.log(`\nExamGuard Stage 3 Isolated Suite (DB: ${tmpDbPath})\n`);

  const studentRes = dbApi.addStudent({
    nama: 'Peserta Uji Tahap 3',
    nisn: '0099887766',
    nis: '003344',
    nomor_ujian: 'T3-001',
    kelas: 'XII IPA 1',
    tingkat: 12,
    jenis_kelamin: 'L',
  });
  assert.equal(studentRes.success, true);
  const student = studentRes.user;

  runTest('Validasi token: menerima huruf besar A-Z (6 & 10 karakter), menolak angka/simbol/>10', () => {
    const ok6 = dbApi.saveExamSession({
      id: 'EX-A',
      subject: 'Matematika',
      title: 'Ujian A',
      grade_level: 12,
      exam_token: 'ABCDEF',
      finish_token: 'ABCDEFGHIJ',
      auto_show_start_token: false,
      duration_minutes: 60,
    });
    assert.equal(ok6.exam_token, 'ABCDEF');
    assert.equal(ok6.finish_token, 'ABCDEFGHIJ');
    assert.equal(ok6.auto_show_start_token, false);

    assert.throws(() => {
      dbApi.saveExamSession({ id: 'EX-BAD-NUM', title: 'Bad Num', grade_level: 12, exam_token: '123456' });
    }, /huruf besar/i);

    assert.throws(() => {
      dbApi.saveExamSession({ id: 'EX-BAD-LEN', title: 'Bad Len', grade_level: 12, exam_token: 'ABCDEFGHIJK' });
    }, /maksimal 10/i);
  });

  const examB = dbApi.saveExamSession({
    id: 'EX-B',
    subject: 'Fisika',
    title: 'Ujian B',
    grade_level: 12,
    exam_token: 'FISIKA',
    finish_token: 'SELESAIB',
    auto_show_start_token: true,
    duration_minutes: 60,
  });

  runTest('Penyembunyian token aman: daftar soal peserta tidak membocorkan token mulai manual & token selesai', () => {
    const forStudent = dbApi.getExamSessions('student');
    const stA = forStudent.find((e) => e.id === 'EX-A');
    const stB = forStudent.find((e) => e.id === 'EX-B');

    assert.equal(stA.exam_token, '', 'Token mulai manual tidak boleh bocor ke peserta');
    assert.equal(stA.has_exam_token, true);
    assert.equal(stA.finish_token, '', 'Token selesai tidak boleh bocor ke peserta');
    assert.equal(stA.has_finish_token, true);

    assert.equal(stB.exam_token, 'FISIKA', 'Token mulai auto_show boleh tampil');
    assert.equal(stB.finish_token, '', 'Token selesai tetap tersembunyi');

    const forAdmin = dbApi.getExamSessions('admin');
    assert.equal(forAdmin.find((e) => e.id === 'EX-A').exam_token, 'ABCDEF');
    assert.equal(forAdmin.find((e) => e.id === 'EX-A').finish_token, 'ABCDEFGHIJ');
  });

  runTest('Validasi token di server: tolak kosong, tolak token ujian lain, terima token benar', () => {
    const emptyRes = dbApi.startExamAttempt(student.id, 'EX-A', { examToken: '' });
    assert.equal(emptyRes.success, false);
    assert.equal(emptyRes.statusCode, 403);

    const wrongExamRes = dbApi.startExamAttempt(student.id, 'EX-A', { examToken: examB.exam_token });
    assert.equal(wrongExamRes.success, false);
    assert.equal(wrongExamRes.statusCode, 403);

    const okRes = dbApi.startExamAttempt(student.id, 'EX-A', { examToken: 'abcdef' });
    assert.equal(okRes.success, true);
    assert.equal(okRes.attempt.status, 'IN_PROGRESS');
  });

  runTest('Default waktu token selesai 0 menit tetap 0 & override per soal konsisten', () => {
    const inst0 = dbApi.updateInstitution({ finish_token_lead_minutes: 0 });
    assert.equal(inst0.finish_token_lead_minutes, 0, 'Nilai 0 menit pada instansi harus tetap 0');

    // EX-A finish_token_lead_minutes = null -> ikut bawaan (0 menit), sisa 60 mnt -> belum rilis
    const ftHidden = dbApi.getFinishTokenForStudent('EX-A', student.id);
    assert.equal(ftHidden.leadMinutes, 0);
    assert.equal(ftHidden.released, false);
    assert.equal(ftHidden.token, '');

    // Override EX-A ke 60 menit -> langsung rilis pada durasi 60 menit
    dbApi.saveExamSession({ ...dbApi.getExamSessionById('EX-A'), finish_token_lead_minutes: 60 });
    const ftReleased = dbApi.getFinishTokenForStudent('EX-A', student.id);
    assert.equal(ftReleased.leadMinutes, 60);
    assert.equal(ftReleased.released, true);
    assert.equal(ftReleased.token, 'ABCDEFGHIJ');

    // Override EX-A ke 0 menit eksplisit -> kembali tersembunyi
    dbApi.saveExamSession({ ...dbApi.getExamSessionById('EX-A'), finish_token_lead_minutes: 0 });
    const ftZero = dbApi.getFinishTokenForStudent('EX-A', student.id);
    assert.equal(ftZero.leadMinutes, 0);
    assert.equal(ftZero.released, false);
    assert.equal(ftZero.token, '');
  });

  runTest('Aksi massal bank soal: archive, restore, dan delete bekerja atomik', () => {
    const rArch = dbApi.bulkExamSessionsAction('archive', ['EX-A', 'EX-B']);
    assert.equal(rArch.success, true);
    assert.equal(rArch.count, 2);
    assert.equal(dbApi.getExamSessionById('EX-A').is_archived, true);

    const rRest = dbApi.bulkExamSessionsAction('restore', ['EX-A']);
    assert.equal(rRest.success, true);
    assert.equal(dbApi.getExamSessionById('EX-A').is_archived, false);

    const rDel = dbApi.bulkExamSessionsAction('delete', ['EX-A', 'EX-B']);
    assert.equal(rDel.success, true);
    assert.equal(rDel.count, 2);
    assert.equal(dbApi.getExamSessionById('EX-A'), null);
  });

  runTest('Persistensi finish_token, grade_level=0, & guard require_gform_submit_verify lintas aksi', () => {
    const created = dbApi.saveExamSession({
      id: 'EX-PERSIST',
      subject: 'Bahasa Indonesia',
      title: 'Uji Persistensi Token',
      grade_level: 0,
      gform_base_url: 'https://docs.google.com/forms/d/e/1FAIpQLScTest/viewform',
      gform_api_id: '',
      require_gform_submit_verify: true,
      valid_question_count: 25,
      exam_token: 'MULAIX',
      finish_token: 'SELESA',
      auto_show_start_token: false,
      finish_token_lead_minutes: 5,
      score_max: 25,
      score_weight: 100,
      score_formula: 'linear',
    });
    assert.equal(created.grade_level, 0, 'grade_level 0 tidak boleh berubah menjadi 12');
    assert.equal(created.finish_token, 'SELESA', 'finish_token harus tersimpan');
    assert.equal(created.require_gform_submit_verify, false, 'require_gform_submit_verify wajib false jika gform_api_id kosong');

    // Toggle aktif, arsip, & pulihkan tidak boleh menghapus finish_token
    dbApi.toggleExamActive('EX-PERSIST');
    dbApi.archiveExamSession('EX-PERSIST');
    dbApi.restoreExamFromArchive('EX-PERSIST');

    const forAdmin = dbApi.getExamSessions('admin').find((e) => e.id === 'EX-PERSIST');
    const forStudent = dbApi.getExamSessions('student').find((e) => e.id === 'EX-PERSIST');
    assert.equal(forAdmin.finish_token, 'SELESA', 'Admin wajib tetap menerima finish_token utuh');
    assert.equal(forAdmin.exam_token, 'MULAIX', 'Admin wajib tetap menerima exam_token utuh');
    assert.equal(forStudent.finish_token, '', 'Peserta tidak boleh melihat finish_token mentah');
    assert.equal(forStudent.exam_token, '', 'Peserta tidak boleh melihat exam_token tersembunyi');
  });

  console.log(`\nRingkasan Tahap 3: ${passed} lulus, ${failed} gagal.\n`);
  process.exitCode = failed > 0 ? 1 : 0;
} finally {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch { }
}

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

  console.log('\nBagian B — Fase 2 (Google Forms API v1, Cache 20s, & Verifikasi Submit):');

  await test('extractGoogleFormId menerima URL editor & menolak URL responder (/forms/d/e/...)', () => {
    const ok1 = googleSA.extractGoogleFormId('https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit#responses');
    assert.strictEqual(ok1.ok, true);
    assert.strictEqual(ok1.formId, '1AbCdEfGhIjKlMnOpQrStUvWxYz123456');

    const ok2 = googleSA.extractGoogleFormId('1AbCdEfGhIjKlMnOpQrStUvWxYz123456');
    assert.strictEqual(ok2.ok, true);

    const bad = googleSA.extractGoogleFormId('https://docs.google.com/forms/d/e/1FAIpQLSeDummyResponderId123456/viewform');
    assert.strictEqual(bad.ok, false);
    assert.strictEqual(bad.isResponderUrl, true);
  });

  await test('validateGoogleForm membaca judul, jumlah soal, mode Quiz, & responderUri dari Forms API', async () => {
    dbApi.saveGoogleServiceAccount(validSaJson);
    dbApi.setGoogleServiceAccountStatus({ enabled: true, verified: true, verified_at: new Date().toISOString() });
    googleSA.clearServiceAccountTokenCache();

    const mockFetch = async (url) => {
      if (url === googleSA.GOOGLE_OAUTH_TOKEN_URL) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.forms-token', expires_in: 3600 }) };
      }
      if (url.includes('/v1/forms/1FormTestValidId123456')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            formId: '1FormTestValidId123456',
            info: { title: 'UTS Matematika Kelas 9' },
            settings: { quizSettings: { isQuiz: true } },
            responderUri: 'https://docs.google.com/forms/d/e/1FAIpQLSeValid/viewform',
            items: [
              { itemId: '0', questionItem: { question: { questionId: 'qIdentitas' } } },
              { itemId: '1', questionItem: { question: { questionId: 'q1', grading: { pointValue: 15, correctAnswers: { answers: [{ value: 'A' }] } } } } },
              { itemId: '2', questionItem: { question: { questionId: 'q2', grading: { pointValue: 25, correctAnswers: { answers: [{ value: 'B' }] } } } } },
              { itemId: '3', textItem: {} },
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: { code: 404, message: 'Not Found' } }) };
    };

    const meta = await googleSA.validateGoogleForm(dbApi.getGoogleServiceAccountSecret(), 'https://docs.google.com/forms/d/1FormTestValidId123456/edit', { fetchImpl: mockFetch });
    assert.strictEqual(meta.title, 'UTS Matematika Kelas 9');
    assert.strictEqual(meta.questionCount, 3);
    assert.strictEqual(meta.validQuestionCount, 2, 'validQuestionCount hanya menghitung soal yang punya nilai > 0 DAN kunci jawaban');
    assert.strictEqual(meta.isQuiz, true);
    assert.strictEqual(meta.maxScore, 40, 'maxScore harus menjumlahkan seluruh grading.pointValue');
    assert.strictEqual(meta.responderUri, 'https://docs.google.com/forms/d/e/1FAIpQLSeValid/viewform');
  });

  await test('fetchGoogleFormResponses menggunakan Server Cache 20s (anti-burst 1.000 peserta) & applyGoogleFormResponses menandai submit + skor', async () => {
    const s1Res = dbApi.addStudent({ nama: 'Budi', nisn: '0099887766', nis: '7701', kelas: '9A', tingkat: 9, email: 'budi@sekolah.sch.id' });
    const s2Res = dbApi.addStudent({ nama: 'Siti', nisn: '0011223344', nis: '7702', kelas: '9A', tingkat: 9, email: 'siti@sekolah.sch.id' });
    assert.strictEqual(s1Res.success, true, s1Res.message || 'Gagal tambah s1');
    assert.strictEqual(s2Res.success, true, s2Res.message || 'Gagal tambah s2');
    const s1 = s1Res.user;
    const s2 = s2Res.user;
    const exam = dbApi.saveExamSession({
      title: 'UTS IPA',
      subject: 'IPA',
      grade_level: 9,
      gform_base_url: 'https://docs.google.com/forms/d/e/1FAIpQLSeValid/viewform',
      gform_api_id: '1FormRespCacheTest12345',
      require_gform_submit_verify: true,
      score_max: 100,
    });
    dbApi.startExamAttempt(s1.id, exam.id, { bypassSchedule: true });
    dbApi.startExamAttempt(s2.id, exam.id, { bypassSchedule: true });

    assert.strictEqual(dbApi.hasStudentSubmittedGForm(s1.id, exam.id), false);

    let apiHits = 0;
    const mockFetch = async (url) => {
      if (url === googleSA.GOOGLE_OAUTH_TOKEN_URL) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.resp-token', expires_in: 3600 }) };
      }
      apiHits++;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          responses: [
            {
              responseId: 'resp-1',
              respondentEmail: 'budi@sekolah.sch.id',
              lastSubmittedTime: '2026-12-12T01:00:00Z',
              totalScore: 85,
            },
            {
              responseId: 'resp-2',
              respondentEmail: '',
              lastSubmittedTime: '2026-12-12T01:02:00Z',
              totalScore: 92,
              answers: { qNisn: { textAnswers: { answers: [{ value: '0011223344' }] } } },
            },
          ],
        }),
      };
    };

    googleSA.clearFormResponseCache();
    const secret = dbApi.getGoogleServiceAccountSecret();
    const f1 = await googleSA.fetchGoogleFormResponses(secret, exam.gform_api_id, { fetchImpl: mockFetch, ttlMs: 20_000 });
    const f2 = await googleSA.fetchGoogleFormResponses(secret, exam.gform_api_id, { fetchImpl: mockFetch, ttlMs: 20_000 });
    assert.strictEqual(f1.fromCache, false);
    assert.strictEqual(f2.fromCache, true);
    assert.strictEqual(apiHits, 1, 'Panggilan kedua dalam 20 detik wajib dilayani cache server');

    const applied = dbApi.applyGoogleFormResponses(exam.id, f1.responses, { syncScores: true });
    assert.strictEqual(applied.matchedStudents, 2);
    assert.strictEqual(applied.updatedScores, 2);
    assert.strictEqual(dbApi.hasStudentSubmittedGForm(s1.id, exam.id), true);
    assert.strictEqual(dbApi.hasStudentSubmittedGForm(s2.id, exam.id), true);
    const savedScores = dbApi.getScores(exam.id);
    assert.strictEqual(savedScores.length, 2);
  });

  console.log('\nBagian C — Fase 3 (Google Sheets API v4 Private: Metadata Tab, Push Rekap, & Fetch Peserta):');

  await test('extractSpreadsheetId & getSpreadsheetMetadata membaca daftar tab Spreadsheet private', async () => {
    const ex = googleSA.extractSpreadsheetId('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0');
    assert.strictEqual(ex.ok, true);
    assert.strictEqual(ex.spreadsheetId, '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');

    const mockFetch = async (url) => {
      if (url === googleSA.GOOGLE_OAUTH_TOKEN_URL) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.sheets-token', expires_in: 3600 }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          properties: { title: 'Rekap Ujian Sekolah 2026' },
          sheets: [
            { properties: { sheetId: 0, title: 'Form Responses 1', gridProperties: { rowCount: 1000 } } },
            { properties: { sheetId: 123, title: 'Data_Peserta', gridProperties: { rowCount: 500 } } },
          ],
        }),
      };
    };

    const meta = await googleSA.getSpreadsheetMetadata(dbApi.getGoogleServiceAccountSecret(), ex.spreadsheetId, { fetchImpl: mockFetch });
    assert.strictEqual(meta.title, 'Rekap Ujian Sekolah 2026');
    assert.strictEqual(meta.sheets.length, 2);
    assert.strictEqual(meta.sheets[1].title, 'Data_Peserta');
  });

  await test('buildExamRecapSheetRows & pushRecapToGoogleSheet membuat tab baru & menjaga leading-zero NISN', async () => {
    const exams = dbApi.getExamSessions();
    const targetExam = exams.find((e) => e.title === 'UTS IPA');
    assert.ok(targetExam, 'Exam UTS IPA harus ada');

    const recap = dbApi.buildExamRecapSheetRows(targetExam.id);
    assert.strictEqual(recap.success, true);
    assert.strictEqual(recap.rows.length, 3, '1 header + 2 siswa kelas 9');
    const budiRow = recap.rows.find((r) => r[3] === 'Budi');
    assert.ok(budiRow, 'Baris Budi harus ada');
    assert.strictEqual(budiRow[2], "'0099887766", 'NISN wajib berawalan apostrof agar leading-zero terjaga di Sheets');
    assert.strictEqual(budiRow[8], 'YA', 'Status Submit GForm harus YA');

    let createdSheetCalled = false;
    let putRowsCount = 0;
    const mockFetch = async (url, opts = {}) => {
      if (url === googleSA.GOOGLE_OAUTH_TOKEN_URL) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.sheets-push', expires_in: 3600 }) };
      }
      if (opts.method === 'GET' && url.includes('fields=properties.title')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ properties: { title: 'Buku Nilai' }, sheets: [{ properties: { sheetId: 0, title: 'Sheet1' } }] }),
        };
      }
      if (opts.method === 'POST' && url.includes(':batchUpdate')) {
        createdSheetCalled = true;
        return { ok: true, status: 200, json: async () => ({ replies: [{}] }) };
      }
      if (opts.method === 'PUT' && url.includes('valueInputOption=USER_ENTERED')) {
        const parsed = JSON.parse(opts.body);
        putRowsCount = parsed.values.length;
        return { ok: true, status: 200, json: async () => ({ updatedRows: putRowsCount }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const pushed = await googleSA.pushRecapToGoogleSheet(
      dbApi.getGoogleServiceAccountSecret(),
      { spreadsheetUrl: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms', sheetTitle: 'Rekap_IPA', rows: recap.rows },
      { fetchImpl: mockFetch }
    );
    assert.strictEqual(createdSheetCalled, true);
    assert.strictEqual(pushed.createdTab, true);
    assert.strictEqual(pushed.sheetTitle, 'Rekap_IPA');
    assert.strictEqual(putRowsCount, 3);
  });

  await test('fetchStudentsFromGoogleSheet membaca FORMATTED_VALUE dan mengembalikan CSV leading-zero utuh', async () => {
    const mockFetch = async (url) => {
      if (url === googleSA.GOOGLE_OAUTH_TOKEN_URL) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.sheets-stu', expires_in: 3600 }) };
      }
      if (url.includes('fields=properties.title')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ properties: { title: 'Master Siswa TU' }, sheets: [{ properties: { sheetId: 0, title: 'Siswa' } }] }),
        };
      }
      assert.ok(url.includes('valueRenderOption=FORMATTED_VALUE'), 'Harus memakai FORMATTED_VALUE untuk menjaga leading-zero');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          values: [
            ['nama', 'nomor_ujian', 'nisn', 'nis', 'jenis_kelamin', 'agama', 'kelas', 'tingkat', 'ruang', 'email'],
            ['Ahmad, S.Pd', '001-01', '0058291021', '7801', 'L', 'Islam', '9A', '9', 'R1', 'ahmad@sekolah.sch.id'],
          ],
        }),
      };
    };

    const fetched = await googleSA.fetchStudentsFromGoogleSheet(
      dbApi.getGoogleServiceAccountSecret(),
      { spreadsheetUrl: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms', sheetTitle: 'Siswa' },
      { fetchImpl: mockFetch }
    );
    assert.strictEqual(fetched.rowCount, 1);
    assert.ok(fetched.csvText.includes('"Ahmad, S.Pd",001-01,0058291021,7801'));
  });

  await test('validateGoogleSpreadsheet mendeteksi posisi kolom dinamis & memilih kolom PERTAMA saat ada header ganda', async () => {
    const mockFetch = async (url) => {
      if (url === googleSA.GOOGLE_OAUTH_TOKEN_URL) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.sheets-val', expires_in: 3600 }) };
      }
      if (url.includes('fields=properties.title')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            properties: { title: 'Respon IPA' },
            sheets: [{ properties: { sheetId: 0, title: 'Form Responses 1' } }],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          values: [
            ['Score', 'Timestamp', 'Email Address', 'Nama', 'Email Address', 'Score'],
            ['25 / 25', '2026-12-13 10:00:00', 'budi@sekolah.sch.id', 'Budi', 'lain@gmail.com', '0 / 25'],
          ],
        }),
      };
    };

    const val = await googleSA.validateGoogleSpreadsheet(
      dbApi.getGoogleServiceAccountSecret(),
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
      { fetchImpl: mockFetch }
    );
    assert.strictEqual(val.isHeaderValid, true);
    assert.strictEqual(val.detectedColumns.score.col, 'A', 'Score harus mengambil kolom pertama (A), bukan F');
    assert.strictEqual(val.detectedColumns.timestamp.col, 'B');
    assert.strictEqual(val.detectedColumns.email.col, 'C', 'Email harus mengambil kolom pertama (C), bukan E');
    assert.strictEqual(val.missingColumns.length, 0);
  });

  console.log(`\nRingkasan Google API Suite (Fase 1, 2, & 3): ${passed} lulus, ${failed} gagal.\n`);
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  process.exit(failed > 0 ? 1 : 0);
})();

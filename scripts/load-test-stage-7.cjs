#!/usr/bin/env node
/**
 * ExamGuard Stage 7 — Uji Beban Sintetis Bertahap (100 -> 250 -> 500 -> 1.000 Peserta)
 *
 * - Menguji HANYA terhadap server lokal ExamGuard (server/production.cjs) dan DB SQLite terisolasi
 *   di folder sementara (EXAMGUARD_DB_PATH). TIDAK menyentuh examguard.db operasional dan
 *   TIDAK pernah mengirim trafik ke Google Form.
 * - Mengukur: latensi p50 / p95 / p99, throughput (req/s), error HTTP, RSS memory,
 *   serta integritas data akhir (0 hilang, 0 duplikat attempt/presensi).
 *
 * Cara jalan:
 *   node --experimental-sqlite scripts/load-test-stage-7.cjs
 */

'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const PORT = 5987;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const STAGES = [100, 250, 500, 1000];
const MAX_CONCURRENT_SOCKETS = 80; // Batasi in-flight per batch agar tidak kehabisan ephemeral port Windows

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'examguard-stage7-load-'));
const testDbPath = path.join(tmpDir, 'isolated-stage7.db');
process.env.EXAMGUARD_DB_PATH = testDbPath;

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(1));
}

async function runPooled(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function timedFetch(urlPath, options = {}) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${BASE_URL}${urlPath}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    const ms = performance.now() - t0;
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { ok: res.ok, status: res.status, ms, json };
  } catch (err) {
    return { ok: false, status: 0, ms: performance.now() - t0, error: err.message };
  }
}

async function waitForServerReady(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const r = await timedFetch('/api/db/institution');
    if (r.ok) return true;
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error('Server produksi gagal siap dalam 15 detik.');
}

async function main() {
  console.log(`\n========================================================================`);
  console.log(`  ExamGuard Stage 7 — Uji Beban Bertahap 100 -> 250 -> 500 -> 1.000`);
  console.log(`  Isolated DB : ${testDbPath}`);
  console.log(`  Target      : ${BASE_URL} (origin lokal, TANPA Google Form)`);
  console.log(`========================================================================\n`);

  // 1. Seed 1.000 peserta sintetis & 1 sesi ujian aktif langsung ke DB terisolasi
  const { db, dbApi } = require('../server/db.cjs');
  const tSeed = performance.now();
  const synthStudents = [];
  for (let i = 1; i <= 1000; i++) {
    const pad = String(i).padStart(4, '0');
    synthStudents.push({
      nama: `Peserta LoadTest ${pad}`,
      nisn: `007700${pad}`,
      nis: `77${pad}`,
      nomor_ujian: `07-001-${pad}`,
      kelas: `XII IPA ${((i - 1) % 10) + 1}`,
      tingkat: 12,
      ruang: `Ruang ${String(((i - 1) % 25) + 1).padStart(2, '0')}`,
      jenis_kelamin: i % 2 === 0 ? 'P' : 'L',
    });
  }
  const importRes = dbApi.bulkImportStudents(synthStudents);
  const allStudents = dbApi.getUsers().filter((u) => u.role === 'student');
  assert.strictEqual(allStudents.length, 1000, 'Harus ada tepat 1.000 peserta sintetis');
  const adminUser = dbApi.getUsers().find((u) => u.role === 'admin');
  const adminToken = dbApi.createAuthSession(adminUser.id);
  const studentTokenMap = new Map();
  for (const stu of allStudents) {
    studentTokenMap.set(stu.id, dbApi.createAuthSession(stu.id));
  }

  const exam = dbApi.saveExamSession({
    id: 'exam-load-stage7',
    subject: 'Simulasi Beban 1000',
    title: 'Uji Kapasitas Tahap 7',
    grade_level: 12,
    exam_token: 'UJIANTUJUH',
    finish_token: 'SELESAITJH',
    auto_show_start_token: true,
    duration_minutes: 90,
    is_active: true,
  });
  console.log(`[Seed] 1.000 peserta sintetis & 1 sesi ujian siap dalam ${(performance.now() - tSeed).toFixed(0)} ms (imported=${importRes.length}).\n`);

  // 2. Jalankan server/production.cjs sebagai proses terpisah menunjuk DB terisolasi
  const serverProc = spawn(process.execPath, ['--experimental-sqlite', path.resolve(__dirname, '..', 'server', 'production.cjs')], {
    env: {
      ...process.env,
      PORT: String(PORT),
      EXAMGUARD_DB_PATH: testDbPath,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  serverProc.stderr.on('data', (chunk) => { serverLogs += chunk.toString(); });

  try {
    await waitForServerReady();
    console.log(`[Server] server/production.cjs aktif di ${BASE_URL}\n`);

    const summaryTable = [];

    for (const stageCount of STAGES) {
      // Reset attempts, attendance, presence sebelum tiap gelombang agar terukur bersih
      db.prepare('DELETE FROM student_attempts').run();
      db.prepare('DELETE FROM exam_attendance').run();
      db.prepare('DELETE FROM user_presence').run();

      const cohort = allStudents.slice(0, stageCount);
      const tWaveStart = performance.now();
      const allLatencies = [];
      let errorCount = 0;

      // A. Mulai ujian serentak + presence ping
      const startResults = await runPooled(cohort, MAX_CONCURRENT_SOCKETS, async (stu, idx) => {
        const stuToken = studentTokenMap.get(stu.id);
        const r1 = await timedFetch(`/api/db/attempts/${encodeURIComponent(stu.id)}/${encodeURIComponent(exam.id)}/start`, {
          method: 'POST',
          headers: { 'X-Auth-Token': stuToken },
          body: JSON.stringify({ examToken: 'UJIANTUJUH' }),
        });
        const r2 = await timedFetch('/api/db/presence/ping', {
          method: 'POST',
          headers: { 'X-Auth-Token': stuToken },
          body: JSON.stringify({
            sessionKey: `load-tab-${stageCount}-${idx}`,
            userId: stu.id,
            role: 'student',
            currentView: 'exam',
            examSessionId: exam.id,
            lastActivityAt: Date.now(),
          }),
        });
        return [r1, r2];
      });
      startResults.flat().forEach((r) => {
        allLatencies.push(r.ms);
        if (!r.ok) errorCount++;
      });

      // B. Heartbeat serentak + student-state ringan + pembacaan dashboard pengawas paralel
      const proctorReadPromise = Promise.all([
        timedFetch('/api/db/presence', { headers: { 'X-Auth-Token': adminToken } }),
        timedFetch('/api/db/attempts', { headers: { 'X-Auth-Token': adminToken } }),
      ]);

      const hbResults = await runPooled(cohort, MAX_CONCURRENT_SOCKETS, async (stu) => {
        const stuToken = studentTokenMap.get(stu.id);
        const r1 = await timedFetch(`/api/db/attempts/${encodeURIComponent(stu.id)}/${encodeURIComponent(exam.id)}/heartbeat`, {
          method: 'PUT',
          headers: { 'X-Auth-Token': stuToken },
          body: JSON.stringify({ timeSpentSeconds: 120, latencyMs: 25, attemptRevision: 1 }),
        });
        const r2 = await timedFetch(`/api/db/student-state/${encodeURIComponent(stu.id)}`, {
          headers: { 'X-Auth-Token': stuToken },
        });
        return [r1, r2];
      });
      const proctorReads = await proctorReadPromise;

      [...hbResults.flat(), ...proctorReads].forEach((r) => {
        allLatencies.push(r.ms);
        if (!r.ok) errorCount++;
      });

      // Verifikasi unique online students = stageCount
      const presenceSummary = proctorReads[0].json;
      assert.strictEqual(
        presenceSummary?.uniqueOnlineStudents,
        stageCount,
        `Presence unik tahap ${stageCount} harus ${stageCount}, terbaca ${presenceSummary?.uniqueOnlineStudents}`
      );

      // C. 90% finish serentak, 10% di-reset pengawas bersamaan
      const resetCutoff = Math.floor(stageCount * 0.9);
      const finishCohort = cohort.slice(0, resetCutoff);
      const resetCohort = cohort.slice(resetCutoff);

      const [finResults, rstResults] = await Promise.all([
        runPooled(finishCohort, MAX_CONCURRENT_SOCKETS, async (stu) =>
          timedFetch(`/api/db/attempts/${encodeURIComponent(stu.id)}/${encodeURIComponent(exam.id)}/finish`, {
            method: 'POST',
            headers: { 'X-Auth-Token': studentTokenMap.get(stu.id) },
            body: JSON.stringify({ timeSpentSeconds: 300, attemptRevision: 1 }),
          })
        ),
        runPooled(resetCohort, Math.min(20, MAX_CONCURRENT_SOCKETS), async (stu) =>
          timedFetch(`/api/db/attempts/${encodeURIComponent(stu.id)}/${encodeURIComponent(exam.id)}/reset-work`, {
            method: 'PUT',
            headers: { 'X-Auth-Token': adminToken },
            body: JSON.stringify({}),
          })
        ),
      ]);

      [...finResults, ...rstResults].forEach((r) => {
        allLatencies.push(r.ms);
        if (!r.ok) errorCount++;
      });

      const totalWaveMs = performance.now() - tWaveStart;
      allLatencies.sort((a, b) => a - b);

      // Verifikasi integritas data di SQLite setelah gelombang selesai
      const dbAttemptsCount = db.prepare('SELECT COUNT(*) AS c FROM student_attempts').get().c;
      const dbCompletedCount = db.prepare("SELECT COUNT(*) AS c FROM student_attempts WHERE status = 'COMPLETED'").get().c;
      const dbResetCount = db.prepare("SELECT COUNT(*) AS c FROM student_attempts WHERE status = 'RESET_BY_PROCTOR'").get().c;
      const dbHadirCount = db.prepare("SELECT COUNT(*) AS c FROM exam_attendance WHERE status = 'HADIR'").get().c;

      assert.strictEqual(dbAttemptsCount, stageCount, `Total attempt tahap ${stageCount} harus tepat ${stageCount}`);
      assert.strictEqual(dbCompletedCount, finishCohort.length, `Total COMPLETED tahap ${stageCount} harus ${finishCohort.length}`);
      assert.strictEqual(dbResetCount, resetCohort.length, `Total RESET_BY_PROCTOR tahap ${stageCount} harus ${resetCohort.length}`);
      assert.strictEqual(dbHadirCount, finishCohort.length, `Total presensi HADIR tahap ${stageCount} harus ${finishCohort.length}`);

      const totalReqs = allLatencies.length;
      const rps = Number(((totalReqs / totalWaveMs) * 1000).toFixed(1));
      const rssMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

      const row = {
        clients: stageCount,
        requests: totalReqs,
        errors: errorCount,
        p50_ms: percentile(allLatencies, 50),
        p95_ms: percentile(allLatencies, 95),
        p99_ms: percentile(allLatencies, 99),
        rps,
        duration_s: Number((totalWaveMs / 1000).toFixed(2)),
        rss_mb: rssMb,
      };
      summaryTable.push(row);

      console.log(
        `  [PASS] ${String(stageCount).padStart(4)} klien | ${String(totalReqs).padStart(4)} req | ` +
        `err=${errorCount} | p50=${row.p50_ms}ms p95=${row.p95_ms}ms p99=${row.p99_ms}ms | ` +
        `${row.rps} req/s | ${row.duration_s}s | integritas=100%`
      );
      assert.strictEqual(errorCount, 0, `Tahap ${stageCount} tidak boleh memiliki error HTTP`);
    }

    console.log('\nRingkasan Tahap 7: Seluruh gelombang 100 -> 250 -> 500 -> 1.000 klien LULUS (0 error, 0 data hilang, 0 duplikat).\n');
  } finally {
    serverProc.kill();
    await new Promise((res) => setTimeout(res, 300));
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
    if (serverLogs.trim()) {
      console.error('[Server stderr]:', serverLogs.trim());
    }
  }
}

main().catch((err) => {
  console.error('\n[FAIL] Uji Beban Tahap 7 gagal:', err.message);
  process.exit(1);
});

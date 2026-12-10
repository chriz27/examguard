'use strict';

/**
 * ExamGuard Stage 0 — Read-Only Baseline & Safe Backup Utility
 *
 * Usage:
 *   node --experimental-sqlite scripts/db-baseline.cjs
 *   node --experimental-sqlite scripts/db-baseline.cjs --db path/to/examguard.db
 *   node --experimental-sqlite scripts/db-baseline.cjs --backup
 *   node --experimental-sqlite scripts/db-baseline.cjs --backup --backup-dir backups/pre-stage-0-2
 *
 * Never mutates the target database. Prints aggregate counts only (no PII).
 */

const fs = require('node:fs');
const path = require('node:path');

function parseArgs(argv) {
  const args = { dbPath: null, backup: false, backupDir: null };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--db' && argv[i + 1]) {
      args.dbPath = path.resolve(argv[++i]);
    } else if (token === '--backup') {
      args.backup = true;
    } else if (token === '--backup-dir' && argv[i + 1]) {
      args.backupDir = path.resolve(argv[++i]);
    }
  }
  if (!args.dbPath) {
    args.dbPath = process.env.EXAMGUARD_DB_PATH
      ? path.resolve(process.env.EXAMGUARD_DB_PATH)
      : path.resolve(__dirname, '..', 'examguard.db');
  }
  return args;
}

function openReadOnlySqlite(dbPath) {
  try {
    const { DatabaseSync } = require('node:sqlite');
    return new DatabaseSync(dbPath, { open: true, readOnly: true });
  } catch (e1) {
    try {
      const Database = require('better-sqlite3');
      return new Database(dbPath, { readonly: true, fileMustExist: true });
    } catch (e2) {
      throw new Error(
        `Tidak dapat membuka SQLite secara read-only. Jalankan dengan "node --experimental-sqlite".\n` +
        `node:sqlite: ${e1.message}\nbetter-sqlite3: ${e2.message}`
      );
    }
  }
}

function backupDatabaseFiles(dbPath, backupDir) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetDir = backupDir || path.resolve(__dirname, '..', 'backups', `baseline-${stamp}`);
  fs.mkdirSync(targetDir, { recursive: true });
  const copied = [];
  for (const suffix of ['', '-wal', '-shm']) {
    const src = `${dbPath}${suffix}`;
    if (fs.existsSync(src)) {
      const dest = path.join(targetDir, path.basename(src));
      fs.copyFileSync(src, dest);
      copied.push(dest);
    }
  }
  return { targetDir, copied };
}

function tableExists(db, tableName) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
    .get(tableName);
  return Boolean(row);
}

function collectBaseline(dbPath) {
  if (!fs.existsSync(dbPath)) {
    return { exists: false, dbPath };
  }
  const db = openReadOnlySqlite(dbPath);
  try {
    const summary = {
      exists: true,
      dbPath,
      fileSizeBytes: fs.statSync(dbPath).size,
      capturedAt: new Date().toISOString(),
      users: {},
      attempts: {},
      attendance: {},
      examSessions: {},
    };

    if (tableExists(db, 'users')) {
      const roleCounts = db.prepare('SELECT role, COUNT(*) AS cnt FROM users GROUP BY role').all();
      summary.users.byRole = Object.fromEntries(roleCounts.map(r => [r.role, Number(r.cnt)]));
      summary.users.total = Object.values(summary.users.byRole).reduce((a, b) => a + b, 0);
      summary.users.students = summary.users.byRole.student || 0;
      summary.users.uniqueUsernames = Number(db.prepare("SELECT COUNT(DISTINCT LOWER(TRIM(username))) AS cnt FROM users WHERE TRIM(COALESCE(username,'')) != ''").get().cnt);
      summary.users.emptyUsernames = Number(db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE TRIM(COALESCE(username,'')) = ''").get().cnt);
      summary.users.uniqueStudentNisn = Number(db.prepare("SELECT COUNT(DISTINCT LOWER(TRIM(nisn))) AS cnt FROM users WHERE role='student' AND TRIM(COALESCE(nisn,'')) != ''").get().cnt);
      summary.users.uniqueStudentNomorUjian = Number(db.prepare("SELECT COUNT(DISTINCT LOWER(TRIM(nomor_ujian))) AS cnt FROM users WHERE role='student' AND TRIM(COALESCE(nomor_ujian,'')) != ''").get().cnt);
      summary.users.activeStudents = Number(db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role='student' AND is_active=1").get().cnt);
      summary.users.verifiedStudents = Number(db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role='student' AND is_verified=1").get().cnt);
      summary.users.googleLinkedStudents = Number(db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role='student' AND google_linked=1").get().cnt);
    }

    if (tableExists(db, 'exam_sessions')) {
      summary.examSessions.total = Number(db.prepare('SELECT COUNT(*) AS cnt FROM exam_sessions').get().cnt);
      summary.examSessions.active = Number(db.prepare('SELECT COUNT(*) AS cnt FROM exam_sessions WHERE is_active=1 AND is_archived=0').get().cnt);
      summary.examSessions.archived = Number(db.prepare('SELECT COUNT(*) AS cnt FROM exam_sessions WHERE is_archived=1').get().cnt);
    }

    if (tableExists(db, 'student_attempts')) {
      const statusRows = db.prepare('SELECT status, COUNT(*) AS cnt FROM student_attempts GROUP BY status').all();
      summary.attempts.byStatus = Object.fromEntries(statusRows.map(r => [r.status, Number(r.cnt)]));
      summary.attempts.total = Object.values(summary.attempts.byStatus).reduce((a, b) => a + b, 0);
    }

    if (tableExists(db, 'exam_attendance')) {
      const attRows = db.prepare('SELECT status, COUNT(*) AS cnt FROM exam_attendance GROUP BY status').all();
      summary.attendance.byStatus = Object.fromEntries(attRows.map(r => [r.status, Number(r.cnt)]));
      summary.attendance.total = Object.values(summary.attendance.byStatus).reduce((a, b) => a + b, 0);
    }

    return summary;
  } finally {
    if (typeof db.close === 'function') db.close();
  }
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  if (args.backup) {
    if (!fs.existsSync(args.dbPath)) {
      console.error(`[Backup] File database tidak ditemukan: ${args.dbPath}`);
      process.exit(1);
    }
    const res = backupDatabaseFiles(args.dbPath, args.backupDir);
    console.log(JSON.stringify({ action: 'backup', ...res }, null, 2));
  }
  const baseline = collectBaseline(args.dbPath);
  console.log(JSON.stringify(baseline, null, 2));
}

module.exports = { collectBaseline, backupDatabaseFiles };

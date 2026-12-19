/**
 * ExamGuard SQLite Database Engine
 * File: server/db.cjs
 *
 * Menyediakan semua operasi database menggunakan better-sqlite3 (synchronous, ACID).
 * Diimpor oleh vite.config.js (Node.js context, bukan browser).
 *
 * Skema Relasional:
 *   institution       (single-row config)
 *   users             (admin, proctor, student)
 *   exam_sessions     (sesi ujian & bank soal)
 *   student_attempts  → FK users(id) CASCADE, FK exam_sessions(id) CASCADE
 *   exam_attendance   → FK users(id) CASCADE, FK exam_sessions(id) CASCADE
 *   berita_acara_config  (single-row config)
 *   app_mode_config   (single-row config)
 *   system_error_logs (audit trail)
 */

'use strict';

const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');
const { validateParticipants } = require('./participant-validation.cjs');
const { verifyGoogleCredential, setCustomGoogleVerifier } = require('./google-sso.cjs');

const DB_PATH = process.env.EXAMGUARD_DB_PATH || path.resolve(__dirname, '..', 'examguard.db');

// ─── Bootstrap ───────────────────────────────────────────────────────────────
let rawDb;
let engineName = '';

// 1. Coba Node.js 22+ built-in node:sqlite (Zero-install, Zero-compiler, bawaan Node 22+)
try {
  const { DatabaseSync } = require('node:sqlite');
  rawDb = new DatabaseSync(DB_PATH);
  engineName = 'Node.js Built-in SQLite (' + process.version + ')';
} catch (e1) {
  // 2. Fallback ke better-sqlite3 jika Node < 22
  try {
    const Database = require('better-sqlite3');
    rawDb = new Database(DB_PATH);
    engineName = 'better-sqlite3';
  } catch (e2) {
    console.error('\n[ExamGuard DB] Tidak dapat memuat engine SQLite.');
    if (e1.message && e1.message.includes('No such built-in module')) {
      console.error('Penyebab: Node.js ' + process.version + ' memerlukan flag --experimental-sqlite.');
      console.error('Solusi: Jalankan perintah melalui npm agar flag aktif otomatis:');
      console.error('  -> npm run dev');
      console.error('  -> npm run test:db');
    } else {
      console.error('Error node:sqlite:', e1.message);
      console.error('Error better-sqlite3:', e2.message);
    }
    process.exit(1);
  }
}

console.log(`[ExamGuard DB] Terhubung menggunakan ${engineName}`);

// Ekstrak nama-nama parameter yang dideklarasikan dalam SQL (contoh: @id, @nama, :status)
function extractNamedParams(sql) {
  // Hapus string literal '...' agar karakter @, :, $ di dalam teks tidak dianggap parameter
  const cleanSql = sql.replace(/'(?:''|[^'])*'/g, '');
  const matches = cleanSql.match(/[@:$][a-zA-Z0-9_]+/g);
  return matches ? [...new Set(matches)] : [];
}

// Bind parameter hanya untuk nama yang tepat sesuai ekspektasi SQL (mencegah "Unknown named parameter")
function bindNamedParams(expectedParams, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const bound = {};
  for (const param of expectedParams) {
    const cleanKey = param.slice(1);
    let val = undefined;
    if (input[param] !== undefined) val = input[param];
    else if (input[cleanKey] !== undefined) val = input[cleanKey];
    else if (input['@' + cleanKey] !== undefined) val = input['@' + cleanKey];
    else if (input[':' + cleanKey] !== undefined) val = input[':' + cleanKey];
    else if (input['$' + cleanKey] !== undefined) val = input['$' + cleanKey];
    else val = null;

    if (val === undefined || val === null) {
      val = null;
    } else if (typeof val === 'boolean') {
      val = val ? 1 : 0;
    }
    bound[param] = val;
  }
  return bound;
}

function normalizeArgs(args) {
  return args.map(a => (a === undefined ? null : (typeof a === 'boolean' ? (a ? 1 : 0) : a)));
}

// Wrapper seragam (bekerja transparan di node:sqlite maupun better-sqlite3)
const db = {
  exec(sql) {
    return rawDb.exec(sql);
  },
  prepare(sql) {
    const rawStmt = rawDb.prepare(sql);
    const expectedNamed = extractNamedParams(sql);
    const hasNamed = expectedNamed.length > 0;

    return {
      run(...args) {
        if (hasNamed && args.length === 1 && typeof args[0] === 'object' && !Array.isArray(args[0]) && args[0] !== null) {
          return rawStmt.run(bindNamedParams(expectedNamed, args[0]));
        }
        return rawStmt.run(...normalizeArgs(args));
      },
      get(...args) {
        if (hasNamed && args.length === 1 && typeof args[0] === 'object' && !Array.isArray(args[0]) && args[0] !== null) {
          return rawStmt.get(bindNamedParams(expectedNamed, args[0]));
        }
        return rawStmt.get(...normalizeArgs(args));
      },
      all(...args) {
        if (hasNamed && args.length === 1 && typeof args[0] === 'object' && !Array.isArray(args[0]) && args[0] !== null) {
          return rawStmt.all(bindNamedParams(expectedNamed, args[0]));
        }
        return rawStmt.all(...normalizeArgs(args));
      },
    };
  },
  transaction(fn) {
    if (typeof rawDb.transaction === 'function') {
      return rawDb.transaction(fn);
    }
    return (...args) => {
      rawDb.exec('BEGIN');
      try {
        const result = fn(...args);
        rawDb.exec('COMMIT');
        return result;
      } catch (err) {
        rawDb.exec('ROLLBACK');
        throw err;
      }
    };
  },
  pragma(str) {
    if (typeof rawDb.pragma === 'function') return rawDb.pragma(str);
    return rawDb.exec(`PRAGMA ${str};`);
  },
};

// Aktifkan WAL mode & busy_timeout untuk performa & konkurensi hingga 1.000 peserta (Tahap 7)
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA temp_store = MEMORY;');
db.exec('PRAGMA cache_size = -16000;');

// ─── Schema DDL ──────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS institution (
    id              TEXT PRIMARY KEY DEFAULT 'singleton',
    name            TEXT NOT NULL DEFAULT 'Institusi Pendidikan',
    npsn            TEXT NOT NULL DEFAULT '00000000',
    logo_url        TEXT,
    education_level TEXT NOT NULL DEFAULT 'SMA',
    allowed_grades  TEXT NOT NULL DEFAULT '[10,11,12]',
    idle_timeout_minutes INTEGER NOT NULL DEFAULT 30,
    gps_enabled     INTEGER NOT NULL DEFAULT 1,
    center_lat      REAL NOT NULL DEFAULT -6.2088,
    center_lng      REAL NOT NULL DEFAULT 106.8456,
    max_radius_meters INTEGER NOT NULL DEFAULT 200,
    gmaps_url       TEXT DEFAULT 'https://maps.google.com/?q=-6.2088,106.8456',
    auth_method     TEXT NOT NULL DEFAULT 'CREDENTIALS_ONLY' CHECK(auth_method IN ('SSO_ONLY','CREDENTIALS_ONLY','BOTH')),
    google_oauth_enabled INTEGER NOT NULL DEFAULT 0,
    google_client_id     TEXT DEFAULT '',
    google_client_secret TEXT DEFAULT '',
    recaptcha_enabled    INTEGER NOT NULL DEFAULT 0,
    recaptcha_site_key   TEXT DEFAULT '',
    recaptcha_secret_key TEXT DEFAULT '',
    recaptcha_version    TEXT NOT NULL DEFAULT 'v2' CHECK(recaptcha_version IN ('v2','v3')),
    finish_token_lead_minutes INTEGER NOT NULL DEFAULT 10,
    browser_permissions TEXT NOT NULL DEFAULT '{}',
    google_oauth_verified INTEGER NOT NULL DEFAULT 0,
    google_oauth_verified_email TEXT DEFAULT '',
    google_oauth_verified_at TEXT DEFAULT '',
    lock_device_enabled INTEGER NOT NULL DEFAULT 1,
    ngrok_authtoken     TEXT DEFAULT '',
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id              TEXT PRIMARY KEY,
    username        TEXT NOT NULL UNIQUE,
    password        TEXT NOT NULL,
    nama            TEXT NOT NULL,
    email           TEXT NOT NULL DEFAULT '',
    role            TEXT NOT NULL CHECK(role IN ('admin','proctor','student')),
    nisn            TEXT NOT NULL DEFAULT '',
    nis             TEXT NOT NULL DEFAULT '',
    nomor_ujian     TEXT NOT NULL DEFAULT '',
    jenis_kelamin   TEXT NOT NULL DEFAULT 'L' CHECK(jenis_kelamin IN ('L','P','')),
    agama           TEXT NOT NULL DEFAULT 'Islam',
    kelas           TEXT NOT NULL DEFAULT '',
    tingkat         INTEGER NOT NULL DEFAULT 0,
    ruang           TEXT NOT NULL DEFAULT 'Ruang 01',
    is_active       INTEGER NOT NULL DEFAULT 1,
    is_verified     INTEGER NOT NULL DEFAULT 1,
    google_linked   INTEGER NOT NULL DEFAULT 0,
    google_id       TEXT,
    google_email    TEXT,
    google_linked_at TEXT,
    active_device_id TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_users_role     ON users(role);
  CREATE INDEX IF NOT EXISTS idx_users_nisn     ON users(nisn);
  CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

  CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash      TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    expires_at      INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires ON auth_sessions(expires_at);

  CREATE TABLE IF NOT EXISTS exam_sessions (
    id              TEXT PRIMARY KEY,
    subject         TEXT NOT NULL DEFAULT 'Mata Pelajaran Umum',
    title           TEXT NOT NULL,
    session_group   TEXT NOT NULL DEFAULT 'Asesmen Tengah Semester (ATS)',
    description     TEXT NOT NULL DEFAULT '',
    grade_level     INTEGER NOT NULL DEFAULT 12,
    is_active       INTEGER NOT NULL DEFAULT 1,
    is_archived     INTEGER NOT NULL DEFAULT 0,
    gform_base_url  TEXT NOT NULL DEFAULT '',
    respon_base_url TEXT NOT NULL DEFAULT '',
    exam_token      TEXT NOT NULL DEFAULT '',
    finish_token    TEXT NOT NULL DEFAULT '',
    start_time      TEXT NOT NULL DEFAULT '',
    end_time        TEXT NOT NULL DEFAULT '',
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_exam_sessions_active   ON exam_sessions(is_active);
  CREATE INDEX IF NOT EXISTS idx_exam_sessions_archived ON exam_sessions(is_archived);

  CREATE TABLE IF NOT EXISTS student_attempts (
    id                   TEXT PRIMARY KEY,
    student_id           TEXT NOT NULL,
    student_name         TEXT NOT NULL DEFAULT '',
    student_nisn         TEXT NOT NULL DEFAULT '',
    student_kelas        TEXT NOT NULL DEFAULT '',
    student_tingkat      INTEGER NOT NULL DEFAULT 0,
    exam_session_id      TEXT NOT NULL,
    exam_title           TEXT NOT NULL DEFAULT '',
    status               TEXT NOT NULL DEFAULT 'IN_PROGRESS'
                         CHECK(status IN ('IN_PROGRESS','COMPLETED','LOCKED','RESET_BY_PROCTOR','UNLOCKED')),
    violation_count      INTEGER NOT NULL DEFAULT 0,
    time_spent_seconds   INTEGER NOT NULL DEFAULT 0,
    last_violation_reason TEXT NOT NULL DEFAULT '',
    ping_latency_ms      INTEGER,
    last_ping_at         TEXT,
    started_at           TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at         TEXT,
    reset_at             TEXT,
    unlocked_at          TEXT,
    updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
    is_proctor_action    INTEGER NOT NULL DEFAULT 0,
    is_reset_violations  INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (student_id)      REFERENCES users(id)          ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (exam_session_id) REFERENCES exam_sessions(id)  ON DELETE CASCADE ON UPDATE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_unique
    ON student_attempts(student_id, exam_session_id);
  CREATE INDEX IF NOT EXISTS idx_attempts_student   ON student_attempts(student_id);
  CREATE INDEX IF NOT EXISTS idx_attempts_exam      ON student_attempts(exam_session_id);
  CREATE INDEX IF NOT EXISTS idx_attempts_status    ON student_attempts(status);
  CREATE INDEX IF NOT EXISTS idx_attempts_updated   ON student_attempts(updated_at DESC);

  CREATE TABLE IF NOT EXISTS exam_attendance (
    id              TEXT PRIMARY KEY,
    exam_session_id TEXT NOT NULL,
    student_id      TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'HADIR'
                    CHECK(status IN ('HADIR','SAKIT','IZIN','ALPHA','DISPENSASI')),
    keterangan      TEXT NOT NULL DEFAULT '',
    updated_by      TEXT NOT NULL DEFAULT 'Proktor',
    updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (exam_session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (student_id)      REFERENCES users(id)         ON DELETE CASCADE ON UPDATE CASCADE,
    UNIQUE(exam_session_id, student_id)
  );

  CREATE INDEX IF NOT EXISTS idx_attendance_session ON exam_attendance(exam_session_id);
  CREATE INDEX IF NOT EXISTS idx_attendance_student ON exam_attendance(student_id);

  CREATE TABLE IF NOT EXISTS berita_acara_config (
    id                  TEXT PRIMARY KEY DEFAULT 'singleton',
    instansi_pusat      TEXT NOT NULL DEFAULT '',
    alamat              TEXT NOT NULL DEFAULT '',
    kepala_sekolah_nama TEXT NOT NULL DEFAULT '',
    kepala_sekolah_nip  TEXT NOT NULL DEFAULT '',
    proktor_nama        TEXT NOT NULL DEFAULT '',
    proktor_nip         TEXT NOT NULL DEFAULT '',
    pengawas_nama       TEXT NOT NULL DEFAULT '',
    pengawas_nip        TEXT NOT NULL DEFAULT '',
    catatan_pelaksanaan TEXT NOT NULL DEFAULT 'Pelaksanaan ujian berlangsung dengan tertib, aman, dan terkendali sesuai tata tertib yang berlaku.',
    paper_size          TEXT NOT NULL DEFAULT 'A4' CHECK(paper_size IN ('A4','F4','LETTER')),
    margin_preset       TEXT NOT NULL DEFAULT 'standard',
    margin_top          INTEGER NOT NULL DEFAULT 15,
    margin_right        INTEGER NOT NULL DEFAULT 15,
    margin_bottom       INTEGER NOT NULL DEFAULT 15,
    margin_left         INTEGER NOT NULL DEFAULT 15,
    updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS app_mode_config (
    id                   TEXT PRIMARY KEY DEFAULT 'singleton',
    app_mode             TEXT NOT NULL DEFAULT 'production' CHECK(app_mode IN ('production','simulation')),
    bypass_gps           INTEGER NOT NULL DEFAULT 0,
    bypass_media         INTEGER NOT NULL DEFAULT 0,
    bypass_audio         INTEGER NOT NULL DEFAULT 0,
    bypass_notifications INTEGER NOT NULL DEFAULT 0,
    bypass_fullscreen    INTEGER NOT NULL DEFAULT 0,
    bypass_cookies_check INTEGER NOT NULL DEFAULT 0,
    bypass_google_sso    INTEGER NOT NULL DEFAULT 0,
    mock_gps_lat         REAL,
    mock_gps_lng         REAL,
    signature            TEXT NOT NULL DEFAULT '',
    updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS system_error_logs (
    id          TEXT PRIMARY KEY,
    timestamp   TEXT NOT NULL DEFAULT (datetime('now')),
    source      TEXT NOT NULL DEFAULT 'Sistem',
    level       TEXT NOT NULL DEFAULT 'error' CHECK(level IN ('error','warning','info')),
    message     TEXT NOT NULL DEFAULT '',
    details     TEXT NOT NULL DEFAULT '',
    solution    TEXT NOT NULL DEFAULT '',
    user_agent  TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS active_broadcast (
    id            TEXT PRIMARY KEY DEFAULT 'singleton',
    message       TEXT NOT NULL DEFAULT '',
    scheduled_at  TEXT DEFAULT NULL,
    broadcast_id  TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_bypass_pin (
    id            TEXT PRIMARY KEY DEFAULT 'singleton',
    current_pin   TEXT NOT NULL DEFAULT '000000',
    generated_at  TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at    TEXT NOT NULL DEFAULT (datetime('now', '+10 minutes')),
    usage_count   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS exam_scores (
    id                 TEXT PRIMARY KEY,
    exam_session_id    TEXT NOT NULL,
    student_id         TEXT,
    student_email      TEXT NOT NULL DEFAULT '',
    score_raw          REAL DEFAULT 0,
    score_max          REAL DEFAULT 100,
    score_final        REAL DEFAULT 0,
    submission_time    TEXT DEFAULT '',
    source             TEXT NOT NULL DEFAULT 'gform' CHECK(source IN ('gform','manual','import')),
    status             TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','locked_hidden','locked_published')),
    pulled_at          TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at         TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (exam_session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id)      REFERENCES users(id)         ON DELETE SET NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_unique  ON exam_scores(exam_session_id, student_email);
  CREATE INDEX IF NOT EXISTS idx_scores_session ON exam_scores(exam_session_id);
  CREATE INDEX IF NOT EXISTS idx_scores_student ON exam_scores(student_id);

  CREATE INDEX IF NOT EXISTS idx_error_logs_timestamp ON system_error_logs(timestamp DESC);
  CREATE INDEX IF NOT EXISTS idx_error_logs_level     ON system_error_logs(level);
`);

// Migration: Tambahkan kolom google_oauth_verified jika belum ada di tabel institution
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_oauth_verified INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_oauth_verified_email TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_oauth_verified_at TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN lock_device_enabled INTEGER NOT NULL DEFAULT 1;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN ngrok_authtoken TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE users ADD COLUMN login_token TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`CREATE INDEX IF NOT EXISTS idx_users_login_token ON users(login_token);`);
} catch (_) {}

// Migration v1.4
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sheets_api_key TEXT DEFAULT '';`);
} catch (_) {}
// Migration Google Service Account (Forms API v1 & Sheets API v4)
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sa_project_id TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sa_client_email TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sa_private_key TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sa_enabled INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sa_verified INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_sa_verified_at TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN google_oauth_verified_origin TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN recaptcha_verified_origin TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN max_violations INTEGER NOT NULL DEFAULT 3;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN score_max REAL NOT NULL DEFAULT 100;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN score_weight REAL NOT NULL DEFAULT 100;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN score_formula TEXT NOT NULL DEFAULT 'linear';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN score_status TEXT NOT NULL DEFAULT 'draft';`);
} catch (_) {}

// Migration Stage 2: attempt_revision & riwayat penyelesaian
try {
  rawDb.exec(`ALTER TABLE student_attempts ADD COLUMN attempt_revision INTEGER NOT NULL DEFAULT 1;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE student_attempts ADD COLUMN completion_count INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE student_attempts ADD COLUMN last_completed_at TEXT;`);
} catch (_) {}
// Migration Fase 2 Google Forms API v1
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN gform_api_id TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN require_gform_submit_verify INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN valid_question_count INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE student_attempts ADD COLUMN gform_submitted INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE student_attempts ADD COLUMN gform_submitted_at TEXT DEFAULT '';`);
} catch (_) {}

// Migration Stage 3: auto_show_start_token & override finish_token_lead_minutes per soal
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN auto_show_start_token INTEGER NOT NULL DEFAULT 1;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE exam_sessions ADD COLUMN finish_token_lead_minutes INTEGER DEFAULT NULL;`);
} catch (_) {}

// Migration Stage 4: student_idle_timeout_minutes (default 15m) & tabel user_presence
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN student_idle_timeout_minutes INTEGER NOT NULL DEFAULT 15;`);
} catch (_) {}
// Migration Google Cloud Fraud Defense: project_id & file verifikasi domain
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN recaptcha_project_id TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN recaptcha_verify_filename TEXT DEFAULT '';`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN recaptcha_verify_content TEXT DEFAULT '';`);
} catch (_) {}
// Migration Pengumuman Login Peserta (default OFF + teks standar maks 150 karakter)
const DEFAULT_LOGIN_ANNOUNCEMENT_TEXT = 'Pastikan gunakan aplikasi browser resmi dari playstore atau app store dan jangan gunakan atau non-aktifkan VPN.';
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN login_announcement_enabled INTEGER NOT NULL DEFAULT 0;`);
} catch (_) {}
try {
  rawDb.exec(`ALTER TABLE institution ADD COLUMN login_announcement_text TEXT NOT NULL DEFAULT 'Pastikan gunakan aplikasi browser resmi dari playstore atau app store dan jangan gunakan atau non-aktifkan VPN.';`);
} catch (_) {}
try {
  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS user_presence (
      session_key      TEXT PRIMARY KEY,
      user_id          TEXT NOT NULL,
      role             TEXT NOT NULL DEFAULT 'student',
      current_view     TEXT NOT NULL DEFAULT 'portal',
      exam_session_id  TEXT DEFAULT NULL,
      last_heartbeat_at INTEGER NOT NULL,
      last_activity_at  INTEGER NOT NULL,
      updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_presence_user ON user_presence(user_id);
    CREATE INDEX IF NOT EXISTS idx_presence_hb   ON user_presence(last_heartbeat_at);
  `);
} catch (_) {}

// ─── Seed Data Default ────────────────────────────────────────────────────────
function seedDefaultData() {
  // Pastikan semua peserta memiliki login_token unik otomatis
  try {
    const studentsWithoutToken = db.prepare("SELECT id, nisn, nomor_ujian FROM users WHERE (login_token IS NULL OR login_token = '') AND role='student'").all();
    if (studentsWithoutToken && studentsWithoutToken.length > 0) {
      const updateTokenStmt = db.prepare("UPDATE users SET login_token=? WHERE id=?");
      for (const s of studentsWithoutToken) {
        const seed = (s.nomor_ujian || s.nisn || s.id || 'STD').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
        const r1 = Math.random().toString(36).substring(2, 10).toUpperCase();
        const r2 = Math.random().toString(36).substring(2, 10).toUpperCase();
        updateTokenStmt.run(`EGTOK-${seed}-${r1}-${r2}`, s.id);
      }
    }
  } catch (_) {}
  // Seed institution jika belum ada
  const instRow = db.prepare("SELECT id FROM institution WHERE id='singleton'").get();
  if (!instRow) {
    db.prepare(`
      INSERT INTO institution (id, name, npsn, education_level, allowed_grades, browser_permissions)
      VALUES ('singleton', 'SMA Negeri 1 Nusantara', '20104829', 'SMA', '[10,11,12]',
        '{"location_gps":true,"notifications":true,"sound_audio":true,"fullscreen":true,"google_sso":false,"block_clipboard":true,"camera_webcam":true,"cookies_iframe":true}')
    `).run();
  }

  // Seed berita_acara_config jika belum ada
  const baRow = db.prepare("SELECT id FROM berita_acara_config WHERE id='singleton'").get();
  if (!baRow) {
    db.prepare("INSERT INTO berita_acara_config (id) VALUES ('singleton')").run();
  }

  // Seed app_mode_config jika belum ada
  const amRow = db.prepare("SELECT id FROM app_mode_config WHERE id='singleton'").get();
  if (!amRow) {
    db.prepare("INSERT INTO app_mode_config (id, signature) VALUES ('singleton', 'eg_sig_production')").run();
  }

  // Seed akun admin & proctor jika belum ada
  const adminRow = db.prepare("SELECT id FROM users WHERE username='admin'").get();
  if (!adminRow) {
    db.prepare(`
      INSERT INTO users (id, username, password, nama, email, role, is_active, is_verified)
      VALUES ('ADMIN-SUPER-01', 'admin', 'admin', 'Super Admin', 'admin@examguard.sch.id', 'admin', 1, 1)
    `).run();
  }

  const proctorRow = db.prepare("SELECT id FROM users WHERE username='proktor'").get();
  if (!proctorRow) {
    db.prepare(`
      INSERT INTO users (id, username, password, nama, email, role, is_active, is_verified)
      VALUES ('PROCTOR-01', 'proktor', 'proktor', 'Proktor Ujian', 'proktor@examguard.sch.id', 'proctor', 1, 1)
    `).run();
  }

  // Seed active_broadcast jika belum ada
  const bcastRow = db.prepare("SELECT id FROM active_broadcast WHERE id='singleton'").get();
  if (!bcastRow) {
    db.prepare("INSERT INTO active_broadcast (id, message, broadcast_id) VALUES ('singleton', '', '')").run();
  }
}

seedDefaultData();

// ─── Helper ──────────────────────────────────────────────────────────────────
function boolToInt(v) { return v ? 1 : 0; }
function intToBool(v) { return v === 1 || v === true; }
function parseJson(v, fallback) {
  if (v === null || v === undefined) return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch { return fallback; }
}
function safeStr(v, fallback = '') { return v !== null && v !== undefined ? String(v) : fallback; }

// Konversi row SQLite ke objek JS (integer/bool, JSON parsing)
function rowToInstitution(r) {
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    npsn: r.npsn,
    logo_url: r.logo_url || null,
    education_level: r.education_level,
    allowed_grades: parseJson(r.allowed_grades, [10, 11, 12]),
    idle_timeout_minutes: (r.idle_timeout_minutes !== undefined && r.idle_timeout_minutes !== null && r.idle_timeout_minutes !== '') ? Math.max(1, Number(r.idle_timeout_minutes)) : 30,
    student_idle_timeout_minutes: (r.student_idle_timeout_minutes !== undefined && r.student_idle_timeout_minutes !== null && r.student_idle_timeout_minutes !== '') ? Math.max(1, Number(r.student_idle_timeout_minutes)) : 15,
    gps_enabled: intToBool(r.gps_enabled),
    center_lat: r.center_lat,
    center_lng: r.center_lng,
    max_radius_meters: r.max_radius_meters,
    gmaps_url: r.gmaps_url,
    auth_method: r.auth_method,
    google_oauth_enabled: intToBool(r.google_oauth_enabled),
    google_client_id: r.google_client_id || '',
    google_client_secret: r.google_client_secret || '',
    recaptcha_enabled: intToBool(r.recaptcha_enabled),
    recaptcha_site_key: r.recaptcha_site_key || '',
    recaptcha_secret_key: r.recaptcha_secret_key || '',
    recaptcha_version: r.recaptcha_version,
    lock_device_enabled: r.lock_device_enabled !== 0,
    ngrok_authtoken: r.ngrok_authtoken || '',
    finish_token_lead_minutes: (r.finish_token_lead_minutes !== undefined && r.finish_token_lead_minutes !== null && r.finish_token_lead_minutes !== '') ? Math.max(0, Number(r.finish_token_lead_minutes)) : 10,
    browser_permissions: parseJson(r.browser_permissions, {}),
    google_oauth_verified: intToBool(r.google_oauth_verified),
    google_oauth_verified_email: r.google_oauth_verified_email || '',
    google_oauth_verified_at: r.google_oauth_verified_at || '',
    google_oauth_verified_origin: r.google_oauth_verified_origin || '',
    recaptcha_verified_origin: r.recaptcha_verified_origin || '',
    google_sheets_api_key: '',
    google_sa_project_id: r.google_sa_project_id || '',
    google_sa_client_email: r.google_sa_client_email || '',
    google_sa_has_key: Boolean(r.google_sa_private_key && String(r.google_sa_private_key).trim()),
    google_sa_enabled: intToBool(r.google_sa_enabled),
    google_sa_verified: intToBool(r.google_sa_verified),
    google_sa_verified_at: r.google_sa_verified_at || '',
    recaptcha_project_id: r.recaptcha_project_id || '',
    recaptcha_verify_filename: r.recaptcha_verify_filename || '',
    recaptcha_verify_content: r.recaptcha_verify_content || '',
    login_announcement_enabled: intToBool(r.login_announcement_enabled),
    login_announcement_text: (r.login_announcement_text !== undefined && r.login_announcement_text !== null)
      ? String(r.login_announcement_text)
      : DEFAULT_LOGIN_ANNOUNCEMENT_TEXT,
    max_violations: (r.max_violations !== undefined && r.max_violations !== null && r.max_violations !== '') ? Math.max(0, Number(r.max_violations)) : 3,
    updated_at: r.updated_at,
  };
}

function rowToUser(r) {
  if (!r) return null;
  return {
    id: r.id,
    username: r.username,
    password: r.password,
    nama: r.nama,
    email: r.email,
    role: r.role,
    nisn: r.nisn,
    nis: r.nis,
    nomor_ujian: r.nomor_ujian,
    jenis_kelamin: r.jenis_kelamin,
    agama: r.agama,
    kelas: r.kelas,
    tingkat: r.tingkat,
    ruang: r.ruang,
    is_active: intToBool(r.is_active),
    is_verified: intToBool(r.is_verified),
    google_linked: intToBool(r.google_linked),
    google_id: r.google_id || null,
    google_email: r.google_email || null,
    google_linked_at: r.google_linked_at || null,
    active_device_id: r.active_device_id || null,
    login_token: r.login_token || '',
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function rowToExamSession(r) {
  if (!r) return null;
  return {
    id: r.id,
    subject: r.subject,
    title: r.title,
    session_group: r.session_group,
    description: r.description,
    grade_level: r.grade_level,
    is_active: intToBool(r.is_active),
    is_archived: intToBool(r.is_archived),
    gform_base_url: r.gform_base_url,
    respon_base_url: r.respon_base_url,
    gform_api_id: r.gform_api_id || '',
    require_gform_submit_verify: intToBool(r.require_gform_submit_verify),
    valid_question_count: Math.max(0, Number(r.valid_question_count) || 0),
    exam_token: r.exam_token,
    finish_token: r.finish_token,
    start_time: r.start_time,
    end_time: r.end_time,
    duration_minutes: r.duration_minutes,
    auto_show_start_token: r.auto_show_start_token !== 0,
    finish_token_lead_minutes: (r.finish_token_lead_minutes !== undefined && r.finish_token_lead_minutes !== null && r.finish_token_lead_minutes !== '') ? Math.max(0, Number(r.finish_token_lead_minutes)) : null,
    has_exam_token: Boolean(r.exam_token && String(r.exam_token).trim() !== ''),
    has_finish_token: Boolean(r.finish_token && String(r.finish_token).trim() !== ''),
    score_max: Number(r.score_max !== undefined && r.score_max !== null ? r.score_max : 100),
    score_weight: Number(r.score_weight !== undefined && r.score_weight !== null ? r.score_weight : 100),
    score_formula: r.score_formula || 'linear',
    score_status: r.score_status || 'draft',
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function rowToScore(r) {
  if (!r) return null;
  return {
    id: r.id,
    exam_session_id: r.exam_session_id,
    student_id: r.student_id || null,
    student_email: r.student_email || '',
    score_raw: Number(r.score_raw || 0),
    score_max: Number(r.score_max || 100),
    score_final: Number(r.score_final || 0),
    submission_time: r.submission_time || '',
    source: r.source || 'gform',
    status: r.status || 'draft',
    pulled_at: r.pulled_at || '',
    updated_at: r.updated_at || '',
  };
}

function rowToAttempt(r) {
  if (!r) return null;
  return {
    id: r.id,
    student_id: r.student_id,
    student_name: r.student_name,
    student_nisn: r.student_nisn,
    student_kelas: r.student_kelas,
    student_tingkat: r.student_tingkat,
    exam_session_id: r.exam_session_id,
    exam_title: r.exam_title,
    status: r.status,
    violation_count: r.violation_count,
    time_spent_seconds: r.time_spent_seconds,
    last_violation_reason: r.last_violation_reason,
    ping_latency_ms: r.ping_latency_ms,
    last_ping_at: r.last_ping_at,
    started_at: r.started_at,
    completed_at: r.completed_at,
    reset_at: r.reset_at,
    unlocked_at: r.unlocked_at,
    updated_at: r.updated_at,
    is_proctor_action: intToBool(r.is_proctor_action),
    is_reset_violations: intToBool(r.is_reset_violations),
    attempt_revision: Number(r.attempt_revision) || 1,
    completion_count: Number(r.completion_count) || 0,
    last_completed_at: r.last_completed_at || null,
    gform_submitted: intToBool(r.gform_submitted),
    gform_submitted_at: r.gform_submitted_at || '',
  };
}

function rowToAttendance(r) {
  if (!r) return null;
  return {
    id: r.id,
    exam_session_id: r.exam_session_id,
    student_id: r.student_id,
    status: r.status,
    keterangan: r.keterangan,
    updated_by: r.updated_by,
    updated_at: r.updated_at,
  };
}

function rowToErrorLog(r) {
  if (!r) return null;
  return {
    id: r.id,
    timestamp: r.timestamp,
    source: r.source,
    level: r.level,
    message: r.message,
    details: r.details,
    solution: r.solution,
    userAgent: r.user_agent,
  };
}

// ─── UUID ─────────────────────────────────────────────────────────────────────
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

// ─── Prepared Statements (singleton cache) ────────────────────────────────────
const stmts = {
  // Institution
  getInstitution:    db.prepare("SELECT * FROM institution WHERE id='singleton'"),
  upsertInstitution: db.prepare(`
    INSERT INTO institution (id,name,npsn,logo_url,education_level,allowed_grades,
      idle_timeout_minutes,gps_enabled,center_lat,center_lng,max_radius_meters,
      gmaps_url,auth_method,google_oauth_enabled,google_client_id,google_client_secret,
      recaptcha_enabled,recaptcha_site_key,recaptcha_secret_key,recaptcha_version,
      finish_token_lead_minutes,browser_permissions,google_oauth_verified,google_oauth_verified_email,google_oauth_verified_at,lock_device_enabled,ngrok_authtoken,google_sheets_api_key,max_violations,updated_at)
    VALUES (@id,@name,@npsn,@logo_url,@education_level,@allowed_grades,
      @idle_timeout_minutes,@gps_enabled,@center_lat,@center_lng,@max_radius_meters,
      @gmaps_url,@auth_method,@google_oauth_enabled,@google_client_id,@google_client_secret,
      @recaptcha_enabled,@recaptcha_site_key,@recaptcha_secret_key,@recaptcha_version,
      @finish_token_lead_minutes,@browser_permissions,@google_oauth_verified,@google_oauth_verified_email,@google_oauth_verified_at,@lock_device_enabled,@ngrok_authtoken,@google_sheets_api_key,@max_violations,@updated_at)
    ON CONFLICT(id) DO UPDATE SET
      name=excluded.name,npsn=excluded.npsn,logo_url=excluded.logo_url,
      education_level=excluded.education_level,allowed_grades=excluded.allowed_grades,
      idle_timeout_minutes=excluded.idle_timeout_minutes,gps_enabled=excluded.gps_enabled,
      center_lat=excluded.center_lat,center_lng=excluded.center_lng,
      max_radius_meters=excluded.max_radius_meters,gmaps_url=excluded.gmaps_url,
      auth_method=excluded.auth_method,google_oauth_enabled=excluded.google_oauth_enabled,
      google_client_id=excluded.google_client_id,google_client_secret=excluded.google_client_secret,
      recaptcha_enabled=excluded.recaptcha_enabled,recaptcha_site_key=excluded.recaptcha_site_key,
      recaptcha_secret_key=excluded.recaptcha_secret_key,recaptcha_version=excluded.recaptcha_version,
      finish_token_lead_minutes=excluded.finish_token_lead_minutes,
      browser_permissions=excluded.browser_permissions,
      google_oauth_verified=excluded.google_oauth_verified,
      google_oauth_verified_email=excluded.google_oauth_verified_email,
      google_oauth_verified_at=excluded.google_oauth_verified_at,
      lock_device_enabled=excluded.lock_device_enabled,
      ngrok_authtoken=excluded.ngrok_authtoken,
      google_sheets_api_key=excluded.google_sheets_api_key,
      max_violations=excluded.max_violations,
      updated_at=excluded.updated_at
  `),

  // Users
  getAllUsers:       db.prepare('SELECT * FROM users ORDER BY role ASC, nama ASC'),
  getUserById:      db.prepare('SELECT * FROM users WHERE id=?'),
  getUserByUsername:db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE OR nisn=? COLLATE NOCASE OR nomor_ujian=? COLLATE NOCASE OR (login_token=? AND login_token != '')"),
  getUserByLoginToken: db.prepare("SELECT * FROM users WHERE login_token=? AND login_token != ''"),
  getUserByNisn:    db.prepare('SELECT * FROM users WHERE nisn=?'),
  getUserByEmail:   db.prepare('SELECT * FROM users WHERE email=? OR google_email=?'),
  getStudents:      db.prepare("SELECT * FROM users WHERE role='student' ORDER BY nama ASC"),
  insertUser: db.prepare(`
    INSERT INTO users (id,username,password,nama,email,role,nisn,nis,nomor_ujian,
      jenis_kelamin,agama,kelas,tingkat,ruang,is_active,is_verified,
      google_linked,google_id,google_email,google_linked_at,active_device_id,login_token,updated_at)
    VALUES (@id,@username,@password,@nama,@email,@role,@nisn,@nis,@nomor_ujian,
      @jenis_kelamin,@agama,@kelas,@tingkat,@ruang,@is_active,@is_verified,
      @google_linked,@google_id,@google_email,@google_linked_at,@active_device_id,@login_token,@updated_at)
  `),
  updateUser: db.prepare(`
    UPDATE users SET
      username=@username,password=@password,nama=@nama,email=@email,role=@role,
      nisn=@nisn,nis=@nis,nomor_ujian=@nomor_ujian,jenis_kelamin=@jenis_kelamin,
      agama=@agama,kelas=@kelas,tingkat=@tingkat,ruang=@ruang,
      is_active=@is_active,is_verified=@is_verified,
      google_linked=@google_linked,google_id=@google_id,google_email=@google_email,
      google_linked_at=@google_linked_at,active_device_id=@active_device_id,
      login_token=@login_token,
      updated_at=@updated_at
    WHERE id=@id
  `),
  deleteUser:         db.prepare('DELETE FROM users WHERE id=?'),
  deleteAllStudents:  db.prepare("DELETE FROM users WHERE role='student'"),
  checkNisnDup:       db.prepare('SELECT id FROM users WHERE nisn=? AND id!=?'),
  checkUsernameDup:   db.prepare('SELECT id FROM users WHERE username=? AND id!=?'),
  checkEmailDup:      db.prepare('SELECT id FROM users WHERE email=? AND id!=?'),

  // Exam Sessions
  getAllExamSessions:    db.prepare('SELECT * FROM exam_sessions ORDER BY created_at DESC'),
  getActiveExamSessions:db.prepare("SELECT * FROM exam_sessions WHERE is_active=1 AND is_archived=0 ORDER BY created_at DESC"),
  getArchivedExams:     db.prepare("SELECT * FROM exam_sessions WHERE is_archived=1 ORDER BY created_at DESC"),
  getExamSessionById:   db.prepare('SELECT * FROM exam_sessions WHERE id=?'),
  insertExamSession: db.prepare(`
    INSERT INTO exam_sessions (id,subject,title,session_group,description,grade_level,
      is_active,is_archived,gform_base_url,respon_base_url,gform_api_id,require_gform_submit_verify,valid_question_count,
      exam_token,finish_token,start_time,end_time,duration_minutes,auto_show_start_token,finish_token_lead_minutes,
      score_max,score_weight,score_formula,score_status,created_at,updated_at)
    VALUES (@id,@subject,@title,@session_group,@description,@grade_level,
      @is_active,@is_archived,@gform_base_url,@respon_base_url,@gform_api_id,@require_gform_submit_verify,@valid_question_count,
      @exam_token,@finish_token,@start_time,@end_time,@duration_minutes,@auto_show_start_token,@finish_token_lead_minutes,
      @score_max,@score_weight,@score_formula,@score_status,@created_at,@updated_at)
  `),
  updateExamSession: db.prepare(`
    UPDATE exam_sessions SET
      subject=@subject,title=@title,session_group=@session_group,description=@description,
      grade_level=@grade_level,is_active=@is_active,is_archived=@is_archived,
      gform_base_url=@gform_base_url,respon_base_url=@respon_base_url,
      gform_api_id=@gform_api_id,require_gform_submit_verify=@require_gform_submit_verify,valid_question_count=@valid_question_count,
      exam_token=@exam_token,finish_token=@finish_token,
      start_time=@start_time,end_time=@end_time,duration_minutes=@duration_minutes,
      auto_show_start_token=@auto_show_start_token,finish_token_lead_minutes=@finish_token_lead_minutes,
      score_max=@score_max,score_weight=@score_weight,score_formula=@score_formula,score_status=@score_status,
      updated_at=@updated_at
    WHERE id=@id
  `),
  deleteExamSession:  db.prepare('DELETE FROM exam_sessions WHERE id=?'),

  // Student Attempts
  getAllAttempts:      db.prepare('SELECT * FROM student_attempts ORDER BY updated_at DESC'),
  getAttemptsByStudent:    db.prepare('SELECT * FROM student_attempts WHERE student_id=?'),
  getAttemptsBySession:    db.prepare('SELECT * FROM student_attempts WHERE exam_session_id=?'),
  getAttemptByStudentExam: db.prepare('SELECT * FROM student_attempts WHERE student_id=? AND exam_session_id=?'),
  getAttemptById:          db.prepare('SELECT * FROM student_attempts WHERE id=?'),
  upsertAttempt: db.prepare(`
    INSERT INTO student_attempts
      (id,student_id,student_name,student_nisn,student_kelas,student_tingkat,
       exam_session_id,exam_title,status,violation_count,time_spent_seconds,
       last_violation_reason,ping_latency_ms,last_ping_at,started_at,completed_at,
       reset_at,unlocked_at,updated_at,is_proctor_action,is_reset_violations)
    VALUES
      (@id,@student_id,@student_name,@student_nisn,@student_kelas,@student_tingkat,
       @exam_session_id,@exam_title,@status,@violation_count,@time_spent_seconds,
       @last_violation_reason,@ping_latency_ms,@last_ping_at,@started_at,@completed_at,
       @reset_at,@unlocked_at,@updated_at,@is_proctor_action,@is_reset_violations)
    ON CONFLICT(student_id, exam_session_id) DO UPDATE SET
      status=excluded.status,
      violation_count=CASE
        WHEN excluded.is_reset_violations=1 THEN excluded.violation_count
        ELSE MAX(student_attempts.violation_count, excluded.violation_count)
      END,
      time_spent_seconds=excluded.time_spent_seconds,
      last_violation_reason=excluded.last_violation_reason,
      ping_latency_ms=excluded.ping_latency_ms,
      last_ping_at=excluded.last_ping_at,
      completed_at=excluded.completed_at,
      reset_at=excluded.reset_at,
      unlocked_at=excluded.unlocked_at,
      updated_at=excluded.updated_at,
      is_proctor_action=excluded.is_proctor_action,
      is_reset_violations=excluded.is_reset_violations,
      student_name=excluded.student_name,
      student_nisn=excluded.student_nisn,
      student_kelas=excluded.student_kelas,
      student_tingkat=excluded.student_tingkat,
      exam_title=excluded.exam_title
  `),
  deleteAttempt:          db.prepare('DELETE FROM student_attempts WHERE id=?'),
  deleteAttemptByStudentExam: db.prepare('DELETE FROM student_attempts WHERE student_id=? AND exam_session_id=?'),
  updateAttemptStatus: db.prepare(`
    UPDATE student_attempts SET status=@status,updated_at=@updated_at,
      is_proctor_action=@is_proctor_action WHERE id=@id
  `),
  updateAttemptTime: db.prepare(`
    UPDATE student_attempts SET time_spent_seconds=@time_spent_seconds, updated_at=@updated_at WHERE id=@id
  `),
  updateAttemptPing: db.prepare(`
    UPDATE student_attempts SET ping_latency_ms=@ping_latency_ms, last_ping_at=@last_ping_at WHERE id=@id
  `),

  // Attendance
  getAllAttendance:            db.prepare('SELECT * FROM exam_attendance ORDER BY updated_at DESC'),
  getAttendanceBySession:     db.prepare('SELECT * FROM exam_attendance WHERE exam_session_id=?'),
  getAttendanceByStudentExam: db.prepare('SELECT * FROM exam_attendance WHERE student_id=? AND exam_session_id=?'),
  upsertAttendance: db.prepare(`
    INSERT INTO exam_attendance (id, exam_session_id, student_id, status, keterangan, updated_by, updated_at)
    VALUES (@id, @exam_session_id, @student_id, @status, @keterangan, @updated_by, @updated_at)
    ON CONFLICT(exam_session_id, student_id) DO UPDATE SET
      status=excluded.status, keterangan=excluded.keterangan,
      updated_by=excluded.updated_by, updated_at=excluded.updated_at
  `),
  deleteAttendanceByStudentExam: db.prepare('DELETE FROM exam_attendance WHERE student_id=? AND exam_session_id=?'),

  // Berita Acara
  getBeritaAcara:    db.prepare("SELECT * FROM berita_acara_config WHERE id='singleton'"),
  upsertBeritaAcara: db.prepare(`
    INSERT INTO berita_acara_config
      (id,instansi_pusat,alamat,kepala_sekolah_nama,kepala_sekolah_nip,proktor_nama,proktor_nip,
       pengawas_nama,pengawas_nip,catatan_pelaksanaan,paper_size,margin_preset,
       margin_top,margin_right,margin_bottom,margin_left,updated_at)
    VALUES ('singleton',@instansi_pusat,@alamat,@kepala_sekolah_nama,@kepala_sekolah_nip,
      @proktor_nama,@proktor_nip,@pengawas_nama,@pengawas_nip,@catatan_pelaksanaan,
      @paper_size,@margin_preset,@margin_top,@margin_right,@margin_bottom,@margin_left,@updated_at)
    ON CONFLICT(id) DO UPDATE SET
      instansi_pusat=excluded.instansi_pusat,alamat=excluded.alamat,
      kepala_sekolah_nama=excluded.kepala_sekolah_nama,kepala_sekolah_nip=excluded.kepala_sekolah_nip,
      proktor_nama=excluded.proktor_nama,proktor_nip=excluded.proktor_nip,
      pengawas_nama=excluded.pengawas_nama,pengawas_nip=excluded.pengawas_nip,
      catatan_pelaksanaan=excluded.catatan_pelaksanaan,paper_size=excluded.paper_size,
      margin_preset=excluded.margin_preset,margin_top=excluded.margin_top,
      margin_right=excluded.margin_right,margin_bottom=excluded.margin_bottom,
      margin_left=excluded.margin_left,updated_at=excluded.updated_at
  `),

  // App Mode Config
  getAppMode:    db.prepare("SELECT * FROM app_mode_config WHERE id='singleton'"),
  upsertAppMode: db.prepare(`
    INSERT INTO app_mode_config
      (id,app_mode,bypass_gps,bypass_media,bypass_audio,bypass_notifications,
       bypass_fullscreen,bypass_cookies_check,bypass_google_sso,mock_gps_lat,mock_gps_lng,
       signature,updated_at)
    VALUES ('singleton',@app_mode,@bypass_gps,@bypass_media,@bypass_audio,@bypass_notifications,
      @bypass_fullscreen,@bypass_cookies_check,@bypass_google_sso,@mock_gps_lat,@mock_gps_lng,
      @signature,@updated_at)
    ON CONFLICT(id) DO UPDATE SET
      app_mode=excluded.app_mode,bypass_gps=excluded.bypass_gps,bypass_media=excluded.bypass_media,
      bypass_audio=excluded.bypass_audio,bypass_notifications=excluded.bypass_notifications,
      bypass_fullscreen=excluded.bypass_fullscreen,bypass_cookies_check=excluded.bypass_cookies_check,
      bypass_google_sso=excluded.bypass_google_sso,mock_gps_lat=excluded.mock_gps_lat,
      mock_gps_lng=excluded.mock_gps_lng,signature=excluded.signature,updated_at=excluded.updated_at
  `),

  // System Error Logs
  getAllLogs:    db.prepare('SELECT * FROM system_error_logs ORDER BY timestamp DESC LIMIT 150'),
  insertLog:    db.prepare(`
    INSERT INTO system_error_logs (id,timestamp,source,level,message,details,solution,user_agent)
    VALUES (@id,@timestamp,@source,@level,@message,@details,@solution,@user_agent)
  `),
  clearLogs:    db.prepare('DELETE FROM system_error_logs'),

  // Active Broadcast
  getActiveBroadcast: db.prepare("SELECT * FROM active_broadcast WHERE id='singleton'"),
  upsertActiveBroadcast: db.prepare(`
    INSERT INTO active_broadcast (id, message, scheduled_at, broadcast_id, updated_at)
    VALUES ('singleton', @message, @scheduled_at, @broadcast_id, @updated_at)
    ON CONFLICT(id) DO UPDATE SET
      message=excluded.message,
      scheduled_at=excluded.scheduled_at,
      broadcast_id=excluded.broadcast_id,
      updated_at=excluded.updated_at
  `),
  clearActiveBroadcast: db.prepare(`
    UPDATE active_broadcast SET message='', scheduled_at=NULL, broadcast_id='', updated_at=datetime('now') WHERE id='singleton'
  `),

  // Admin Bypass PIN (v1.4)
  getBypassPin: db.prepare("SELECT * FROM admin_bypass_pin WHERE id='singleton'"),
  upsertBypassPin: db.prepare(`
    INSERT INTO admin_bypass_pin (id, current_pin, generated_at, expires_at, usage_count)
    VALUES ('singleton', @current_pin, @generated_at, @expires_at, @usage_count)
    ON CONFLICT(id) DO UPDATE SET
      current_pin=excluded.current_pin,
      generated_at=excluded.generated_at,
      expires_at=excluded.expires_at,
      usage_count=excluded.usage_count
  `),
  incrementBypassPinUsage: db.prepare(`
    UPDATE admin_bypass_pin SET usage_count = usage_count + 1 WHERE id='singleton'
  `),

  // Exam Scores (v1.4)
  getAllScores: db.prepare('SELECT * FROM exam_scores ORDER BY updated_at DESC'),
  getScoresBySession: db.prepare('SELECT * FROM exam_scores WHERE exam_session_id=? ORDER BY student_email ASC'),
  getScoreByStudentSession: db.prepare('SELECT * FROM exam_scores WHERE student_id=? AND exam_session_id=?'),
  getScoreByEmailSession: db.prepare('SELECT * FROM exam_scores WHERE student_email=? AND exam_session_id=?'),
  getApprovedScoresByStudent: db.prepare(`
    SELECT s.*, e.title as exam_title, e.subject as exam_subject, e.session_group as exam_group
    FROM exam_scores s
    JOIN exam_sessions e ON s.exam_session_id = e.id
    WHERE s.student_id=? AND s.status='locked_published'
    ORDER BY s.updated_at DESC
  `),
  upsertScore: db.prepare(`
    INSERT INTO exam_scores (id, exam_session_id, student_id, student_email, score_raw, score_max, score_final, submission_time, source, status, pulled_at, updated_at)
    VALUES (@id, @exam_session_id, @student_id, @student_email, @score_raw, @score_max, @score_final, @submission_time, @source, @status, @pulled_at, @updated_at)
    ON CONFLICT(exam_session_id, student_email) DO UPDATE SET
      student_id=COALESCE(excluded.student_id, exam_scores.student_id),
      score_raw=excluded.score_raw,
      score_max=excluded.score_max,
      score_final=excluded.score_final,
      submission_time=excluded.submission_time,
      source=excluded.source,
      status=excluded.status,
      pulled_at=excluded.pulled_at,
      updated_at=excluded.updated_at
  `),
  updateScoreStatusBySession: db.prepare(`
    UPDATE exam_scores SET status=@status, updated_at=datetime('now') WHERE exam_session_id=@exam_session_id
  `),
  deleteScore: db.prepare('DELETE FROM exam_scores WHERE id=?'),
  deleteScoresBySession: db.prepare('DELETE FROM exam_scores WHERE exam_session_id=?'),
};

// ─── API Handler Functions ────────────────────────────────────────────────────
// Semua fungsi ini dipanggil oleh HTTP handler di vite.config.js
// dan mengembalikan plain JS objects.

const dbApi = {

  // ── Institution ──────────────────────────────────────────────────────────
  getInstitution() {
    return rowToInstitution(stmts.getInstitution.get());
  },

  updateInstitution(data) {
    const now = new Date().toISOString();
    const current = this.getInstitution() || {};
    const bp = typeof data.browser_permissions === 'string'
      ? data.browser_permissions
      : JSON.stringify({ ...parseJson(current.browser_permissions, {}), ...(data.browser_permissions || {}) });
    const ag = data.allowed_grades !== undefined
      ? (typeof data.allowed_grades === 'string' ? data.allowed_grades : JSON.stringify(data.allowed_grades))
      : JSON.stringify(current.allowed_grades || [10, 11, 12]);

    stmts.upsertInstitution.run({
      id: 'singleton',
      name: safeStr(data.name, current.name || 'Institusi Pendidikan'),
      npsn: safeStr(data.npsn, current.npsn || '00000000').replace(/[^a-zA-Z0-9]/g, '').toUpperCase(),
      logo_url: data.logo_url !== undefined ? data.logo_url : (current.logo_url || null),
      education_level: safeStr(data.education_level, current.education_level || 'SMA'),
      allowed_grades: ag,
      idle_timeout_minutes: data.idle_timeout_minutes !== undefined ? Math.max(1, parseInt(data.idle_timeout_minutes, 10) || 30) : (current.idle_timeout_minutes || 30),
      gps_enabled: boolToInt(data.gps_enabled !== undefined ? data.gps_enabled : current.gps_enabled),
      center_lat: data.center_lat !== undefined ? data.center_lat : (current.center_lat || -6.2088),
      center_lng: data.center_lng !== undefined ? data.center_lng : (current.center_lng || 106.8456),
      max_radius_meters: data.max_radius_meters !== undefined ? data.max_radius_meters : (current.max_radius_meters || 200),
      gmaps_url: safeStr(data.gmaps_url, current.gmaps_url || ''),
      auth_method: safeStr(data.auth_method, current.auth_method || 'CREDENTIALS_ONLY'),
      google_oauth_enabled: boolToInt(data.google_oauth_enabled !== undefined ? data.google_oauth_enabled : current.google_oauth_enabled),
      google_client_id: safeStr(data.google_client_id, current.google_client_id || ''),
      google_client_secret: safeStr(data.google_client_secret, current.google_client_secret || ''),
      recaptcha_enabled: boolToInt(data.recaptcha_enabled !== undefined ? data.recaptcha_enabled : current.recaptcha_enabled),
      recaptcha_site_key: safeStr(data.recaptcha_site_key, current.recaptcha_site_key || ''),
      recaptcha_secret_key: safeStr(data.recaptcha_secret_key, current.recaptcha_secret_key || ''),
      recaptcha_version: safeStr(data.recaptcha_version, current.recaptcha_version || 'v2'),
      finish_token_lead_minutes: (data.finish_token_lead_minutes !== undefined && data.finish_token_lead_minutes !== null && String(data.finish_token_lead_minutes).trim() !== '')
        ? Math.max(0, parseInt(data.finish_token_lead_minutes, 10) || 0)
        : (current.finish_token_lead_minutes !== undefined && current.finish_token_lead_minutes !== null ? Number(current.finish_token_lead_minutes) : 10),
      browser_permissions: bp,
      google_oauth_verified: boolToInt(data.google_oauth_verified !== undefined ? data.google_oauth_verified : current.google_oauth_verified),
      google_oauth_verified_email: safeStr(data.google_oauth_verified_email, current.google_oauth_verified_email || ''),
      google_oauth_verified_at: safeStr(data.google_oauth_verified_at, current.google_oauth_verified_at || ''),
      lock_device_enabled: boolToInt(data.lock_device_enabled !== undefined ? data.lock_device_enabled : (current.lock_device_enabled !== undefined ? current.lock_device_enabled : true)),
      ngrok_authtoken: safeStr(data.ngrok_authtoken, current.ngrok_authtoken || ''),
      google_sheets_api_key: safeStr(data.google_sheets_api_key, current.google_sheets_api_key || ''),
      max_violations: Number(data.max_violations !== undefined ? data.max_violations : (current.max_violations || 3)),
      updated_at: now,
    });
    if (data.student_idle_timeout_minutes !== undefined) {
      const sIdle = Math.max(1, parseInt(data.student_idle_timeout_minutes, 10) || 15);
      db.prepare("UPDATE institution SET student_idle_timeout_minutes = ? WHERE id = 'singleton'").run(sIdle);
    }
    if (data.recaptcha_project_id !== undefined) {
      db.prepare("UPDATE institution SET recaptcha_project_id = ? WHERE id = 'singleton'").run(String(data.recaptcha_project_id || '').trim());
    }
    if (data.recaptcha_verify_filename !== undefined) {
      const rawName = String(data.recaptcha_verify_filename || '').trim();
      const safeName = rawName && /^[a-zA-Z0-9._-]{4,120}\.(html|txt)$/i.test(rawName) && !rawName.includes('..') ? rawName : '';
      db.prepare("UPDATE institution SET recaptcha_verify_filename = ? WHERE id = 'singleton'").run(safeName);
    }
    if (data.recaptcha_verify_content !== undefined) {
      const safeContent = String(data.recaptcha_verify_content || '').slice(0, 16384);
      db.prepare("UPDATE institution SET recaptcha_verify_content = ? WHERE id = 'singleton'").run(safeContent);
    }
    if (data.google_oauth_verified_origin !== undefined) {
      db.prepare("UPDATE institution SET google_oauth_verified_origin = ? WHERE id = 'singleton'").run(String(data.google_oauth_verified_origin || '').trim());
    }
    if (data.recaptcha_verified_origin !== undefined) {
      db.prepare("UPDATE institution SET recaptcha_verified_origin = ? WHERE id = 'singleton'").run(String(data.recaptcha_verified_origin || '').trim());
    }
    if (data.login_announcement_enabled !== undefined) {
      db.prepare("UPDATE institution SET login_announcement_enabled = ? WHERE id = 'singleton'").run(boolToInt(data.login_announcement_enabled));
    }
    if (data.login_announcement_text !== undefined) {
      const clampedText = Array.from(String(data.login_announcement_text ?? '')).slice(0, 250).join('');
      db.prepare("UPDATE institution SET login_announcement_text = ? WHERE id = 'singleton'").run(clampedText);
    }
    return this.getInstitution();
  },

  // ── Users ─────────────────────────────────────────────────────────────────
  getUsers() {
    return stmts.getAllUsers.all().map(rowToUser);
  },

  getUserById(id) {
    return rowToUser(stmts.getUserById.get(id));
  },

  getUserByUsername(username) {
    if (!username) return null;
    const u = String(username).trim();
    return rowToUser(stmts.getUserByUsername.get(u, u, u, u));
  },

  getUserByLoginToken(token) {
    if (!token) return null;
    const t = String(token).trim();
    return rowToUser(stmts.getUserByLoginToken.get(t));
  },

  getUserByNisn(nisn) {
    return rowToUser(stmts.getUserByNisn.get(nisn));
  },

  getUserByEmail(email) {
    const em = email?.toLowerCase?.() || email;
    return rowToUser(stmts.getUserByEmail.get(em, em));
  },

  getStudents() {
    return stmts.getStudents.all().map(rowToUser);
  },

  saveUser(data) {
    const now = new Date().toISOString();
    const existing = data.id ? this.getUserById(data.id) : null;
    const generateStudentToken = (u) => {
      const seed = (u.nomor_ujian || u.nisn || u.id || 'STD').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
      const r1 = Math.random().toString(36).substring(2, 10).toUpperCase();
      const r2 = Math.random().toString(36).substring(2, 10).toUpperCase();
      return `EGTOK-${seed}-${r1}-${r2}`;
    };

    if (existing) {
      const isStudent = (data.role || existing.role) === 'student';
      stmts.updateUser.run({
        id: data.id,
        username: safeStr(data.username, existing.username),
        password: safeStr(data.password, existing.password),
        nama: safeStr(data.nama, existing.nama),
        email: safeStr(data.email, existing.email).toLowerCase(),
        role: safeStr(data.role, existing.role),
        nisn: safeStr(data.nisn, existing.nisn),
        nis: safeStr(data.nis, existing.nis),
        nomor_ujian: safeStr(data.nomor_ujian, existing.nomor_ujian),
        jenis_kelamin: safeStr(data.jenis_kelamin, existing.jenis_kelamin),
        agama: safeStr(data.agama, existing.agama),
        kelas: safeStr(data.kelas, existing.kelas),
        tingkat: data.tingkat !== undefined ? parseInt(data.tingkat, 10) : existing.tingkat,
        ruang: safeStr(data.ruang, existing.ruang),
        is_active: boolToInt(data.is_active !== undefined ? data.is_active : existing.is_active),
        is_verified: boolToInt(data.is_verified !== undefined ? data.is_verified : existing.is_verified),
        google_linked: boolToInt(data.google_linked !== undefined ? data.google_linked : existing.google_linked),
        google_id: data.google_id !== undefined ? data.google_id : existing.google_id,
        google_email: data.google_email !== undefined ? data.google_email : existing.google_email,
        google_linked_at: data.google_linked_at !== undefined ? data.google_linked_at : existing.google_linked_at,
        active_device_id: data.active_device_id !== undefined ? data.active_device_id : existing.active_device_id,
        login_token: safeStr(data.login_token, existing.login_token || (isStudent ? generateStudentToken(existing) : '')),
        updated_at: now,
      });
    } else {
      const id = data.id || generateUUID();
      const role = safeStr(data.role, 'student');
      const isStudent = role === 'student';
      stmts.insertUser.run({
        id,
        username: safeStr(data.username, id),
        password: safeStr(data.password, ''),
        nama: safeStr(data.nama, 'Pengguna Baru'),
        email: safeStr(data.email, `${id}@examguard.sch.id`).toLowerCase(),
        role,
        nisn: safeStr(data.nisn, ''),
        nis: safeStr(data.nis, ''),
        nomor_ujian: safeStr(data.nomor_ujian, ''),
        jenis_kelamin: data.jenis_kelamin === 'P' ? 'P' : 'L',
        agama: safeStr(data.agama, 'Islam'),
        kelas: safeStr(data.kelas, ''),
        tingkat: parseInt(data.tingkat, 10) || 0,
        ruang: safeStr(data.ruang, 'Ruang 01'),
        is_active: boolToInt(data.is_active !== undefined ? data.is_active : true),
        is_verified: boolToInt(data.is_verified !== undefined ? data.is_verified : true),
        google_linked: boolToInt(data.google_linked || false),
        google_id: data.google_id || null,
        google_email: data.google_email || null,
        google_linked_at: data.google_linked_at || null,
        active_device_id: data.active_device_id || null,
        login_token: safeStr(data.login_token, isStudent ? generateStudentToken(data) : ''),
        updated_at: now,
      });
    }
    return this.getUserById(data.id || data.username);
  },

  addStudent(data) {
    const validation = validateParticipants([data], this.getUsers());
    if (!validation.isValid) return { success: false, message: validation.errors[0].description, ...validation };
    data = validation.validStudents[0];
    const nisn = safeStr(data.nisn, '').trim();
    if (!nisn) return { success: false, message: 'NISN wajib diisi.' };

    // Validasi duplikasi
    const dupNisn = db.prepare('SELECT id,nama,kelas FROM users WHERE nisn=?').get(nisn);
    if (dupNisn) return { success: false, field: 'nisn', message: `NISN "${nisn}" sudah terdaftar atas nama "${dupNisn.nama}".` };

    const nomorUjian = safeStr(data.nomor_ujian, '').trim() || nisn;
    if (!/^[A-Za-z0-9@./-]+$/.test(nomorUjian)) return { success: false, field: 'nomor_ujian', message: 'Format No Ujian tidak valid.' };
    if (db.prepare('SELECT id FROM users WHERE LOWER(username)=LOWER(?) OR LOWER(nisn)=LOWER(?) OR LOWER(nomor_ujian)=LOWER(?)').get(nomorUjian, nomorUjian, nisn)) return { success: false, message: 'Identitas login sudah digunakan.' };
    const dupNoUjian = db.prepare('SELECT id,nama FROM users WHERE nomor_ujian=?').get(nomorUjian);
    if (dupNoUjian) return { success: false, field: 'nomor_ujian', message: `Nomor Ujian "${nomorUjian}" sudah digunakan.` };

    const rawNis = safeStr(data.nis, '').trim();
    if (!rawNis || rawNis === '-') return { success: false, field: 'nis', message: 'NIS wajib diisi untuk password default.' };
    if (rawNis && rawNis !== '-') {
      const dupNis = db.prepare("SELECT id,nama FROM users WHERE nis=? AND nis!='' AND nis!='-'").get(rawNis);
      if (dupNis) return { success: false, field: 'nis', message: `NIS "${rawNis}" sudah terdaftar atas nama "${dupNis.nama}".` };
    }

    const isVerified = data.is_verified !== false;
    const isActive   = isVerified ? (data.is_active !== false) : false;

    const newStudent = {
      id: generateUUID(),
      username: nomorUjian,
      password: rawNis,
      nama: safeStr(data.nama, `Siswa ${nisn}`).trim(),
      email: safeStr(data.email, `${nisn}@student.sch.id`).toLowerCase().trim(),
      role: 'student',
      nisn,
      nis: rawNis,
      nomor_ujian: nomorUjian,
      jenis_kelamin: data.jenis_kelamin === 'P' ? 'P' : 'L',
      agama: safeStr(data.agama, 'Islam').trim(),
      kelas: safeStr(data.kelas, '-').trim(),
      tingkat: parseInt(data.tingkat, 10) || 0,
      ruang: safeStr(data.ruang, 'Ruang 01').trim(),
      is_active: isActive,
      is_verified: isVerified,
      google_linked: false,
      google_id: null,
      google_email: null,
      google_linked_at: null,
      active_device_id: null,
    };

    this.saveUser(newStudent);
    return { success: true, user: this.getUserById(newStudent.id) };
  },

  updateStudent(id, data) {
    const user = this.getUserById(id);
    if (!user || user.role !== 'student') return { success: false, message: 'Peserta tidak ditemukan.' };
    const validation = validateParticipants([{ ...user, ...data }], this.getUsers().filter(other => other.id !== id));
    if (!validation.isValid) return { success: false, message: validation.errors[0].description, ...validation };
    data = { ...data, ...validation.validStudents[0] };

    const nisn = safeStr(data.nisn, user.nisn).trim();
    if (nisn !== user.nisn) {
      const dup = db.prepare('SELECT id,nama FROM users WHERE nisn=? AND id!=?').get(nisn, id);
      if (dup) return { success: false, field: 'nisn', message: `NISN "${nisn}" sudah digunakan oleh "${dup.nama}".` };
    }

    const isVerified = data.is_verified !== undefined ? Boolean(data.is_verified) : user.is_verified;
    const isActive   = isVerified ? (data.is_active !== undefined ? Boolean(data.is_active) : user.is_active) : false;

    // Jika email diubah, putus link SSO
    const newEmail = safeStr(data.email, user.email).toLowerCase().trim();
    const emailChanged = newEmail !== user.email;
    const resolvedPassword = (typeof data.password === 'string' && data.password.trim() !== '')
      ? data.password.trim()
      : user.password;

    this.saveUser({
      ...user,
      ...data,
      id,
      nisn,
      password: resolvedPassword,
      username: safeStr(data.nomor_ujian, user.nomor_ujian).trim() || nisn,
      is_active: isActive,
      is_verified: isVerified,
      email: newEmail,
      google_linked: emailChanged ? false : (data.google_linked !== undefined ? Boolean(data.google_linked) : user.google_linked),
      google_id: emailChanged ? null : (data.google_id !== undefined ? data.google_id : user.google_id),
      google_email: emailChanged ? null : (data.google_email !== undefined ? data.google_email : user.google_email),
      google_linked_at: emailChanged ? null : (data.google_linked_at !== undefined ? data.google_linked_at : user.google_linked_at),
    });

    return { success: true, user: this.getUserById(id), emailChanged };
  },

  deleteUser(id) {
    // CASCADE DELETE pada attempts & attendance sudah ditangani oleh FK di SQLite
    stmts.deleteUser.run(id);
    return true;
  },

  deleteAllStudents() {
    // CASCADE DELETE pada attempts & attendance sudah ditangani oleh FK di SQLite
    stmts.deleteAllStudents.run();
    return true;
  },

  toggleUserActive(id) {
    const user = this.getUserById(id);
    if (!user) return { success: false, message: 'Pengguna tidak ditemukan.' };
    if (!user.is_verified && !user.is_active) {
      return { success: false, message: 'Peserta belum terverifikasi! Verifikasi terlebih dahulu sebelum mengaktifkan.' };
    }
    const newActive = !user.is_active;
    const is_active = user.is_verified ? newActive : false;
    this.saveUser({ ...user, is_active });
    return { success: true, user: this.getUserById(id) };
  },

  toggleUserVerified(id) {
    const user = this.getUserById(id);
    if (!user) return { success: false, message: 'Pengguna tidak ditemukan.' };
    const newVerified = !user.is_verified;
    this.saveUser({ ...user, is_verified: newVerified, is_active: newVerified ? user.is_active : false });
    return { success: true, user: this.getUserById(id) };
  },

  resetUserDevice(id) {
    this.saveUser({ id, active_device_id: null });
    return this.getUserById(id);
  },

  resetStudentPassword(studentId) {
    const user = this.getUserById(studentId);
    if (!user) throw new Error('Data peserta tidak ditemukan.');
    const defaultPw = safeStr(user.nis || user.nisn, user.nisn).trim();
    this.saveUser({ id: studentId, password: defaultPw });
    return this.getUserById(studentId);
  },

  resetStudentSSO(studentId) {
    const user = this.getUserById(studentId);
    if (!user) throw new Error('Data peserta tidak ditemukan.');
    // Pertahankan email profil peserta; hanya putus tautan Google SSO & bersihkan sesi presence terkait
    if (!user.password) {
      this.saveUser({ id: studentId, google_linked: false, google_id: null, google_email: null, google_linked_at: null, password: safeStr(user.nis || user.nisn, '').trim() });
    } else {
      this.saveUser({ id: studentId, google_linked: false, google_id: null, google_email: null, google_linked_at: null });
    }
    try {
      db.prepare('DELETE FROM user_presence WHERE user_id = ?').run(String(studentId));
    } catch {}
    return this.getUserById(studentId);
  },

  // ── Tahap 5: Verifikasi Google SSO di Server (Admin & Peserta) ────────────
  async verifyAndLoginGoogle({ idToken = '', accessToken = '', mode = 'student' } = {}) {
    const inst = this.getInstitution() || {};
    const verified = await verifyGoogleCredential({
      idToken,
      accessToken,
      expectedClientId: inst.google_client_id || '',
    });
    if (!verified.success) {
      return { success: false, statusCode: verified.statusCode || 401, message: verified.message };
    }
    const { email, sub } = verified.profile;
    const nowIso = new Date().toISOString();

    if (mode === 'admin') {
      const verifiedAdminEmail = String(inst.google_oauth_verified_email || '').trim().toLowerCase();
      if (!inst.google_oauth_verified || !verifiedAdminEmail) {
        return {
          success: false,
          statusCode: 403,
          message: 'Google SSO Super Admin belum terverifikasi di server. Silakan verifikasi melalui Pengaturan Instansi.',
        };
      }
      if (email !== verifiedAdminEmail) {
        return {
          success: false,
          statusCode: 403,
          message: `Akses ditolak! Email Google (${email}) tidak cocok dengan email Super Admin terverifikasi (${verifiedAdminEmail}).`,
        };
      }
      const adminRow = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
      if (!adminRow) {
        return { success: false, statusCode: 404, message: 'Akun Super Admin tidak ditemukan di database.' };
      }
      const adminUser = rowToUser(adminRow);
      return { success: true, statusCode: 200, user: adminUser, verifiedEmail: email };
    }

    // Mode peserta: cari berdasarkan google_email atau email profil (case-insensitive)
    const studentRow = db.prepare(`
      SELECT * FROM users
      WHERE role = 'student'
        AND (LOWER(COALESCE(google_email, '')) = LOWER(?) OR LOWER(COALESCE(email, '')) = LOWER(?))
      LIMIT 1
    `).get(email, email);

    if (!studentRow) {
      return {
        success: false,
        statusCode: 404,
        message: `Akun Google "${email}" belum terdaftar di basis data peserta. Hubungi panitia/proktor.`,
      };
    }

    const stu = rowToUser(studentRow);
    if (!stu.is_active) {
      return { success: false, statusCode: 403, message: 'Akun peserta dinonaktifkan oleh pengawas/admin.' };
    }
    if (!stu.is_verified) {
      return { success: false, statusCode: 403, message: 'Akun peserta belum diverifikasi oleh admin.' };
    }

    // Pastikan email/sub Google tidak tertaut ke peserta lain
    const conflict = db.prepare(`
      SELECT id, nama FROM users
      WHERE role = 'student' AND id != ?
        AND (LOWER(COALESCE(google_email, '')) = LOWER(?) OR (google_id IS NOT NULL AND google_id = ?))
      LIMIT 1
    `).get(stu.id, email, sub);
    if (conflict) {
      return {
        success: false,
        statusCode: 409,
        message: `Akun Google "${email}" sudah tertaut ke peserta lain (${conflict.nama}).`,
      };
    }

    // Perbarui penautan terverifikasi di server
    db.prepare(`
      UPDATE users
      SET google_linked = 1,
          google_id = ?,
          google_email = ?,
          google_linked_at = COALESCE(google_linked_at, ?),
          updated_at = ?
      WHERE id = ?
    `).run(sub, email, nowIso, nowIso, stu.id);

    const updated = this.getUserById(stu.id);
    return { success: true, statusCode: 200, user: updated, verifiedEmail: email };
  },

  async verifyAndLinkStudentGoogle({ userId, idToken = '', accessToken = '' } = {}) {
    if (!userId) {
      return { success: false, statusCode: 400, message: 'ID peserta wajib disertakan.' };
    }
    const stu = this.getUserById(userId);
    if (!stu || stu.role !== 'student') {
      return { success: false, statusCode: 404, message: 'Data peserta tidak ditemukan.' };
    }
    if (!stu.is_active) {
      return { success: false, statusCode: 403, message: 'Akun peserta dinonaktifkan.' };
    }
    if (!stu.is_verified) {
      return { success: false, statusCode: 403, message: 'Akun peserta belum diverifikasi oleh panitia ujian sekolah.' };
    }

    const inst = this.getInstitution() || {};
    const verified = await verifyGoogleCredential({
      idToken,
      accessToken,
      expectedClientId: inst.google_client_id || '',
    });
    if (!verified.success) {
      return { success: false, statusCode: verified.statusCode || 401, message: verified.message };
    }

    const { email, sub } = verified.profile;
    const nowIso = new Date().toISOString();

    // Jika peserta sudah tertaut ke Google email lain, tolak kecuali sudah di-reset oleh admin
    if (stu.google_linked && stu.google_email && stu.google_email.trim().toLowerCase() !== email) {
      return {
        success: false,
        statusCode: 403,
        message: `Akun ini sudah tertaut ke "${stu.google_email}". Gunakan akun Google tersebut atau minta pengawas melakukan Reset SSO.`,
      };
    }

    // Jika peserta sudah punya email profil resmi di database (bukan placeholder), pastikan cocok
    const registeredEmail = String(stu.email || '').trim().toLowerCase();
    if (registeredEmail && registeredEmail !== '-' && registeredEmail !== 'student@gmail.com' && registeredEmail !== email) {
      return {
        success: false,
        statusCode: 403,
        message: `Email Google "${email}" tidak sesuai dengan email terdaftar Anda (${registeredEmail}).`,
      };
    }

    // Pastikan email/sub Google belum dipakai peserta lain
    const conflict = db.prepare(`
      SELECT id, nama FROM users
      WHERE role = 'student' AND id != ?
        AND (LOWER(COALESCE(google_email, '')) = LOWER(?) OR (google_id IS NOT NULL AND google_id = ?))
      LIMIT 1
    `).get(stu.id, email, sub);
    if (conflict) {
      return {
        success: false,
        statusCode: 409,
        message: `Akun Google "${email}" sudah tertaut dengan peserta lain (${conflict.nama}).`,
      };
    }

    db.prepare(`
      UPDATE users
      SET google_linked = 1,
          google_id = ?,
          google_email = ?,
          google_linked_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(sub, email, nowIso, nowIso, stu.id);

    const updated = this.getUserById(stu.id);
    return { success: true, statusCode: 200, user: updated, verifiedEmail: email };
  },

  async verifyAndSaveAdminGoogleOAuth({ idToken = '', accessToken = '', clientId = '', clientSecret = '' } = {}) {
    const inst = this.getInstitution() || {};
    const targetClientId = String(clientId || inst.google_client_id || '').trim();
    if (!targetClientId) {
      return { success: false, statusCode: 400, message: 'Google OAuth Client ID wajib diisi terlebih dahulu.' };
    }

    const verified = await verifyGoogleCredential({
      idToken,
      accessToken,
      expectedClientId: targetClientId,
    });
    if (!verified.success) {
      return { success: false, statusCode: verified.statusCode || 401, message: verified.message };
    }

    const nowIso = new Date().toISOString();
    const updatedInst = this.updateInstitution({
      ...inst,
      google_client_id: targetClientId,
      google_client_secret: clientSecret !== undefined && clientSecret !== '' ? clientSecret : inst.google_client_secret,
      google_oauth_enabled: true,
      google_oauth_verified: true,
      google_oauth_verified_email: verified.profile.email,
      google_oauth_verified_at: nowIso,
    });

    return {
      success: true,
      statusCode: 200,
      institution: updatedInst,
      verifiedEmail: verified.profile.email,
      verifiedName: verified.profile.name,
    };
  },

  bulkUsersAction(action, userIds = []) {
    const validActions = ['delete', 'activate', 'deactivate', 'reset-password', 'reset-sso'];
    if (!validActions.includes(action)) {
      return { success: false, message: `Aksi massal tidak dikenal: ${action}` };
    }
    const uniqueIds = [...new Set((Array.isArray(userIds) ? userIds : []).map(id => String(id || '').trim()).filter(Boolean))];
    if (uniqueIds.length === 0) {
      return { success: false, message: 'Tidak ada peserta yang dipilih.' };
    }

    const tx = db.transaction((ids) => {
      const affected = [];
      const skipped = [];
      for (const id of ids) {
        const user = this.getUserById(id);
        if (!user || user.role !== 'student') {
          skipped.push({ id, reason: 'Bukan akun peserta atau tidak ditemukan.' });
          continue;
        }
        if (action === 'delete') {
          this.deleteUser(id);
          affected.push(id);
        } else if (action === 'activate') {
          if (!user.is_verified) {
            skipped.push({ id, nama: user.nama, reason: 'Peserta belum terverifikasi.' });
            continue;
          }
          this.saveUser({ ...user, is_active: true });
          affected.push(id);
        } else if (action === 'deactivate') {
          this.saveUser({ ...user, is_active: false });
          affected.push(id);
        } else if (action === 'reset-password') {
          this.resetStudentPassword(id);
          affected.push(id);
        } else if (action === 'reset-sso') {
          this.resetStudentSSO(id);
          affected.push(id);
        }
      }
      return { affected, skipped };
    });

    const { affected, skipped } = tx(uniqueIds);
    return {
      success: true,
      action,
      count: affected.length,
      affectedIds: affected,
      skipped,
      users: this.getUsers(),
    };
  },

  resetStudentLoginToken(studentId) {
    const user = this.getUserById(studentId);
    if (!user) throw new Error('Data peserta tidak ditemukan.');
    const seed = (user.nomor_ujian || user.nisn || user.id || 'STD').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
    const r1 = Math.random().toString(36).substring(2, 10).toUpperCase();
    const r2 = Math.random().toString(36).substring(2, 10).toUpperCase();
    const newToken = `EGTOK-${seed}-${r1}-${r2}`;
    this.saveUser({ id: studentId, login_token: newToken });
    return this.getUserById(studentId);
  },

  updateAdminProfile(userId, { username, email, password, nama }) {
    let user = this.getUserById(userId);
    if (!user && (userId === 'PROCTOR-01' || userId === 'proktor-1')) {
      const pRow = db.prepare("SELECT * FROM users WHERE role = 'proctor' LIMIT 1").get();
      if (pRow) user = this.rowToUser(pRow);
    }
    if (!user && (userId === 'ADMIN-SUPER-01' || userId === 'admin-1')) {
      const aRow = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
      if (aRow) user = this.rowToUser(aRow);
    }
    if (!user || (user.role !== 'admin' && user.role !== 'proctor')) {
      return { success: false, message: 'Akun pengawas/administrator tidak ditemukan.' };
    }
    const targetId = user.id;
    if (username && username.trim().toLowerCase() !== user.username.toLowerCase()) {
      const dup = db.prepare('SELECT id FROM users WHERE username=? AND id!=?').get(username.trim().toLowerCase(), targetId);
      if (dup) return { success: false, message: `Username "${username}" sudah digunakan oleh akun lain.` };
    }
    this.saveUser({
      ...user,
      id: targetId,
      username: username ? username.trim() : user.username,
      email: email ? email.trim() : user.email,
      password: password || user.password,
      nama: nama ? nama.trim() : user.nama,
    });
    return { success: true, user: this.getUserById(targetId) };
  },

  // Validasi import massal
  validateImportStudents(list) {
    return validateParticipants(list, this.getUsers());
  },

  bulkImportStudents(validList) {
    const insert = db.transaction((students) => {
      const validation = validateParticipants(students, this.getUsers());
      if (!validation.isValid) {
        const error = new Error('Impor dibatalkan: terdapat data tidak valid atau duplikat.');
        error.validation = validation;
        throw error;
      }
      return validation.validStudents.map(data => {
        const result = this.addStudent(data);
        if (!result.success) throw new Error(result.message || 'Gagal menyimpan peserta; seluruh impor dibatalkan.');
        return result.user;
      });
    });
    return insert(validList);
  },

  // ── Exam Sessions ─────────────────────────────────────────────────────────
  sanitizeExamSessionForRole(exam, callerRole = null) {
    if (!exam) return null;
    if (callerRole === 'admin' || callerRole === 'proctor') return exam;
    const hideStart = exam.auto_show_start_token === false;
    return {
      ...exam,
      exam_token: hideStart ? '' : exam.exam_token,
      finish_token: '',
    };
  },

  getExamSessions(callerRole = 'admin') {
    const list = stmts.getAllExamSessions.all().map(rowToExamSession);
    if (callerRole === 'admin' || callerRole === 'proctor') return list;
    return list.map((e) => this.sanitizeExamSessionForRole(e, callerRole));
  },

  getActiveExamSessions() {
    return stmts.getActiveExamSessions.all().map(rowToExamSession);
  },

  getArchivedExams() {
    return stmts.getArchivedExams.all().map(rowToExamSession);
  },

  getExamSessionById(id) {
    return rowToExamSession(stmts.getExamSessionById.get(id));
  },

  saveExamSession(data) {
    const now = new Date().toISOString();
    const id = data.id || generateUUID();
    const existing = this.getExamSessionById(id);

    // Validasi Token Tahap 3 (Catatan Pengguna: Wajib HURUF BESAR A-Z, maks 10 karakter;
    // token lama pada ujian aktif tidak dimigrasi otomatis jika tidak diubah).
    const rawExamToken = data.exam_token !== undefined ? safeStr(data.exam_token, '').trim().toUpperCase() : (existing?.exam_token || '');
    const rawFinishToken = data.finish_token !== undefined ? safeStr(data.finish_token, '').trim().toUpperCase() : (existing?.finish_token || '');
    const isUnchangedLegacyExamToken = Boolean(existing && rawExamToken === existing.exam_token);
    const isUnchangedLegacyFinishToken = Boolean(existing && rawFinishToken === existing.finish_token);

    if (rawExamToken !== '' && !isUnchangedLegacyExamToken && !/^[A-Z]{1,10}$/.test(rawExamToken)) {
      const err = new Error('Token mulai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.');
      err.statusCode = 422;
      throw err;
    }
    if (rawFinishToken !== '' && !isUnchangedLegacyFinishToken && !/^[A-Z]{1,10}$/.test(rawFinishToken)) {
      const err = new Error('Token selesai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.');
      err.statusCode = 422;
      throw err;
    }

    // Override finish_token_lead_minutes per soal: null = Gunakan bawaan, 0 = tetap 0
    let leadOverride = existing ? existing.finish_token_lead_minutes : null;
    if (data.finish_token_lead_minutes !== undefined) {
      if (data.finish_token_lead_minutes === null || String(data.finish_token_lead_minutes).trim() === '') {
        leadOverride = null;
      } else {
        const parsedLead = parseInt(String(data.finish_token_lead_minutes), 10);
        leadOverride = Number.isNaN(parsedLead) ? null : Math.max(0, parsedLead);
      }
    }

    const autoShowStart = data.auto_show_start_token !== undefined
      ? Boolean(data.auto_show_start_token)
      : (existing ? existing.auto_show_start_token !== false : true);

    const parsedGrade = parseInt(data.grade_level, 10);
    const safeGradeLevel = Number.isNaN(parsedGrade)
      ? (existing ? Number(existing.grade_level) : 12)
      : parsedGrade;

    const nextApiId = data.gform_api_id !== undefined
      ? safeStr(data.gform_api_id, '').trim()
      : (existing?.gform_api_id || '');
    const nextRequireVerify = nextApiId
      ? (data.require_gform_submit_verify !== undefined
          ? boolToInt(data.require_gform_submit_verify)
          : boolToInt(existing?.require_gform_submit_verify || false))
      : 0;
    const nextValidQ = data.valid_question_count !== undefined
      ? Math.max(0, parseInt(data.valid_question_count, 10) || 0)
      : Math.max(0, Number(existing?.valid_question_count) || 0);

    const payload = {
      id,
      subject: safeStr(data.subject, 'Mata Pelajaran Umum').trim(),
      title: safeStr(data.title, '').trim(),
      session_group: safeStr(data.session_group, 'Asesmen Tengah Semester (ATS)').trim(),
      description: safeStr(data.description, '').trim(),
      grade_level: safeGradeLevel,
      is_active: boolToInt(data.is_active !== undefined ? data.is_active : true),
      is_archived: boolToInt(data.is_archived || false),
      gform_base_url: safeStr(data.gform_base_url, '').trim(),
      respon_base_url: safeStr(data.respon_base_url, '').trim(),
      gform_api_id: nextApiId,
      require_gform_submit_verify: nextRequireVerify,
      valid_question_count: nextValidQ,
      exam_token: rawExamToken,
      finish_token: rawFinishToken,
      start_time: safeStr(data.start_time, '').trim(),
      end_time: safeStr(data.end_time, '').trim(),
      duration_minutes: parseInt(data.duration_minutes, 10) || 60,
      auto_show_start_token: boolToInt(autoShowStart),
      finish_token_lead_minutes: leadOverride,
      score_max: Number(data.score_max !== undefined && data.score_max !== null ? data.score_max : (existing?.score_max || 100)),
      score_weight: Number(data.score_weight !== undefined && data.score_weight !== null ? data.score_weight : (existing?.score_weight || 100)),
      score_formula: safeStr(data.score_formula, existing?.score_formula || 'linear').trim(),
      score_status: safeStr(data.score_status, existing?.score_status || 'draft').trim(),
      created_at: existing ? existing.created_at : (data.created_at || now),
      updated_at: now,
    };

    if (existing) {
      stmts.updateExamSession.run(payload);
    } else {
      stmts.insertExamSession.run(payload);
    }
    // Hitung ulang score_final seluruh skor sesi (jika masih draft) agar selalu sinkron dengan Skor Max & Bobot terbaru
    if ((payload.score_status || 'draft') === 'draft') {
      this.recalculateExamScores(id);
    }
    return this.getExamSessionById(id);
  },

  bulkExamSessionsAction(action, examIds = []) {
    const validActions = ['archive', 'restore', 'delete'];
    if (!validActions.includes(action)) {
      return { success: false, message: `Aksi massal soal tidak dikenal: ${action}` };
    }
    const uniqueIds = [...new Set((Array.isArray(examIds) ? examIds : []).map((id) => String(id || '').trim()).filter(Boolean))];
    if (uniqueIds.length === 0) {
      return { success: false, message: 'Tidak ada soal yang dipilih.' };
    }
    const tx = db.transaction((ids) => {
      let count = 0;
      for (const eid of ids) {
        const exam = this.getExamSessionById(eid);
        if (!exam) continue;
        if (action === 'archive') {
          this.archiveExamSession(eid);
          count += 1;
        } else if (action === 'restore') {
          this.restoreExamFromArchive(eid);
          count += 1;
        } else if (action === 'delete') {
          this.deleteExamSession(eid);
          count += 1;
        }
      }
      return count;
    });
    const count = tx(uniqueIds);
    return { success: true, action, count, examSessions: this.getExamSessions('admin') };
  },

  // Tahap 3: Rilis token selesai berdasar waktu server (mendukung override per soal & nilai 0 menit)
  getFinishTokenForStudent(examSessionId, studentId) {
    const exam = this.getExamSessionById(examSessionId);
    if (!exam || !exam.finish_token) {
      return { token: '', released: false, leadMinutes: 0, remainingSeconds: null };
    }
    const inst = this.getInstitution();
    const defaultLead = (inst && inst.finish_token_lead_minutes !== undefined && inst.finish_token_lead_minutes !== null)
      ? Math.max(0, Number(inst.finish_token_lead_minutes))
      : 10;
    const effectiveLead = (exam.finish_token_lead_minutes !== undefined && exam.finish_token_lead_minutes !== null)
      ? Math.max(0, Number(exam.finish_token_lead_minutes))
      : defaultLead;

    const attempt = studentId ? this.getAttempt(studentId, examSessionId) : null;
    if (!attempt || !['IN_PROGRESS', 'UNLOCKED'].includes(attempt.status)) {
      return { token: '', released: false, leadMinutes: effectiveLead, remainingSeconds: null };
    }

    const durationSec = Math.max(1, Number(exam.duration_minutes) || 60) * 60;
    const startedMs = attempt.started_at ? Date.parse(attempt.started_at) : NaN;
    const elapsedByClock = !Number.isNaN(startedMs) ? Math.max(0, Math.floor((Date.now() - startedMs) / 1000)) : 0;
    const elapsed = Math.max(elapsedByClock, Number(attempt.time_spent_seconds) || 0);
    let remainingSec = Math.max(0, durationSec - elapsed);

    if (exam.end_time) {
      const endMs = Date.parse(exam.end_time);
      if (!Number.isNaN(endMs)) {
        const untilEnd = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
        remainingSec = Math.min(remainingSec, untilEnd);
      }
    }

    const released = remainingSec <= effectiveLead * 60;
    return {
      token: released ? exam.finish_token : '',
      released,
      leadMinutes: effectiveLead,
      remainingSeconds: remainingSec,
    };
  },

  deleteExamSession(id) {
    // CASCADE DELETE pada attempts & attendance sudah ditangani FK SQLite
    stmts.deleteExamSession.run(id);
    return true;
  },

  archiveExamSession(id) {
    const exam = this.getExamSessionById(id);
    if (!exam) return null;
    return this.saveExamSession({ ...exam, is_archived: true, is_active: false });
  },

  restoreExamFromArchive(id) {
    const exam = this.getExamSessionById(id);
    if (!exam) return null;
    return this.saveExamSession({ ...exam, is_archived: false, is_active: true });
  },

  toggleExamActive(id) {
    const exam = this.getExamSessionById(id);
    if (!exam) return null;
    return this.saveExamSession({ ...exam, is_active: !exam.is_active });
  },

  // ── Student Attempts ──────────────────────────────────────────────────────
  getAttempts() {
    return stmts.getAllAttempts.all().map(rowToAttempt);
  },

  getAttemptsBySession(examSessionId) {
    return stmts.getAttemptsBySession.all(examSessionId).map(rowToAttempt);
  },

  getAttempt(studentId, examSessionId) {
    if (examSessionId) {
      return rowToAttempt(stmts.getAttemptByStudentExam.get(studentId, examSessionId));
    }
    return rowToAttempt(stmts.getAttemptsByStudent.all(studentId)[0] || null);
  },

  saveAttempt(data) {
    const now = new Date().toISOString();
    const existing = data.student_id && data.exam_session_id
      ? this.getAttempt(data.student_id, data.exam_session_id)
      : (data.id ? rowToAttempt(stmts.getAttemptById.get(data.id)) : null);

    // Validasi: student dan exam_session harus ada
    const studentRow = data.student_id ? stmts.getUserById.get(data.student_id) : null;
    if (!studentRow) return null;
    const examRow = data.exam_session_id ? stmts.getExamSessionById.get(data.exam_session_id) : null;
    if (!examRow) return null;

    const isProctorAction = Boolean(data.is_proctor_action || false);
    const isResetViolations = Boolean(data.is_reset_violations || false);

    // Tahap 2: Tolak mutasi non-proktor terhadap sesi yang sudah COMPLETED, RESET_BY_PROCTOR, atau revisi usang
    if (!isProctorAction && existing) {
      const expectedRev = Number(existing.attempt_revision) || 1;
      const clientRev = data.attempt_revision !== undefined && data.attempt_revision !== null
        ? Number(data.attempt_revision)
        : null;
      if (
        (clientRev !== null && clientRev !== expectedRev) ||
        existing.status === 'COMPLETED' ||
        existing.status === 'RESET_BY_PROCTOR'
      ) {
        return { stale: true, attempt: existing, message: 'Perubahan ditolak karena sesi ujian telah selesai atau direset oleh pengawas.' };
      }
    }

    const payload = {
      id: data.id || (existing?.id) || generateUUID(),
      student_id: data.student_id,
      student_name: safeStr(data.student_name, studentRow.nama),
      student_nisn: safeStr(data.student_nisn, studentRow.nisn),
      student_kelas: safeStr(data.student_kelas, studentRow.kelas),
      student_tingkat: data.student_tingkat !== undefined ? data.student_tingkat : (studentRow.tingkat || 0),
      exam_session_id: data.exam_session_id,
      exam_title: safeStr(data.exam_title, examRow.title),
      status: safeStr(data.status, existing?.status || 'IN_PROGRESS'),
      violation_count: data.violation_count !== undefined ? parseInt(data.violation_count, 10) : (existing?.violation_count || 0),
      time_spent_seconds: data.time_spent_seconds !== undefined ? parseInt(data.time_spent_seconds, 10) : (existing?.time_spent_seconds || 0),
      last_violation_reason: safeStr(data.last_violation_reason, existing?.last_violation_reason || ''),
      ping_latency_ms: data.ping_latency_ms !== undefined ? data.ping_latency_ms : (existing?.ping_latency_ms || null),
      last_ping_at: data.last_ping_at !== undefined ? data.last_ping_at : (existing?.last_ping_at || null),
      started_at: existing?.started_at || data.started_at || now,
      completed_at: data.completed_at !== undefined ? data.completed_at : (existing?.completed_at || null),
      reset_at: data.reset_at !== undefined ? data.reset_at : (existing?.reset_at || null),
      unlocked_at: data.unlocked_at !== undefined ? data.unlocked_at : (existing?.unlocked_at || null),
      updated_at: now,
      is_proctor_action: boolToInt(isProctorAction),
      is_reset_violations: boolToInt(isResetViolations),
    };

    stmts.upsertAttempt.run(payload);
    return this.getAttempt(data.student_id, data.exam_session_id);
  },

  deleteAttempt(studentId, examSessionId) {
    stmts.deleteAttemptByStudentExam.run(studentId, examSessionId);
    return true;
  },

  updateAttemptTime(studentId, examSessionId, timeSpentSeconds, attemptRevision = null) {
    const attempt = this.getAttempt(studentId, examSessionId);
    if (!attempt) return null;
    const expectedRev = Number(attempt.attempt_revision) || 1;
    if (
      (attemptRevision !== null && attemptRevision !== undefined && Number(attemptRevision) !== expectedRev) ||
      attempt.status === 'COMPLETED' ||
      attempt.status === 'RESET_BY_PROCTOR'
    ) {
      return { stale: true, attempt, message: 'Sesi ujian telah diperbarui atau direset oleh pengawas.' };
    }
    const prevSpent = Number(attempt.time_spent_seconds) || 0;
    const elapsedServer = attempt.started_at ? Math.max(0, Math.floor((Date.now() - new Date(attempt.started_at).getTime()) / 1000)) : 0;
    const safeSpent = Math.max(prevSpent, elapsedServer, Math.max(0, Number(timeSpentSeconds) || 0));
    stmts.updateAttemptTime.run({ id: attempt.id, time_spent_seconds: safeSpent, updated_at: new Date().toISOString() });
    return this.getAttempt(studentId, examSessionId);
  },

  updateAttemptPing(attemptId, latencyMs) {
    stmts.updateAttemptPing.run({ id: attemptId, ping_latency_ms: Math.round(latencyMs), last_ping_at: new Date().toISOString() });
    return rowToAttempt(stmts.getAttemptById.get(attemptId));
  },

  updateAttemptHeartbeat(studentId, examSessionId, timeSpentSeconds, latencyMs, attemptRevision = null) {
    const attempt = this.getAttempt(studentId, examSessionId);
    if (!attempt) return null;
    const expectedRev = Number(attempt.attempt_revision) || 1;
    if (
      (attemptRevision !== null && attemptRevision !== undefined && Number(attemptRevision) !== expectedRev) ||
      attempt.status === 'COMPLETED' ||
      attempt.status === 'RESET_BY_PROCTOR'
    ) {
      return { stale: true, attempt, message: 'Heartbeat ditolak karena sesi ujian telah selesai atau direset oleh pengawas.' };
    }
    const now = new Date().toISOString();
    const prevSpent = Number(attempt.time_spent_seconds) || 0;
    const elapsedServer = attempt.started_at ? Math.max(0, Math.floor((Date.now() - new Date(attempt.started_at).getTime()) / 1000)) : 0;
    const reqSpent = timeSpentSeconds !== undefined && timeSpentSeconds !== null ? Math.max(0, Number(timeSpentSeconds) || 0) : prevSpent;
    const timeSpent = Math.max(prevSpent, elapsedServer, reqSpent);
    const ping = latencyMs !== undefined && latencyMs !== null ? Math.round(Number(latencyMs)) : attempt.ping_latency_ms;
    db.prepare(`
      UPDATE student_attempts
      SET time_spent_seconds = ?,
          ping_latency_ms = ?,
          last_ping_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(timeSpent, ping, now, now, attempt.id);
    return this.getAttempt(studentId, examSessionId);
  },

  // Tahap 2: Aksi server khusus — Mulai / Lanjut Ujian
  startExamAttempt(studentId, examSessionId, options = {}) {
    const student = this.getUserById(studentId);
    if (!student || student.role !== 'student') {
      return { success: false, statusCode: 404, message: 'Akun peserta tidak ditemukan.' };
    }
    if (!student.is_active) {
      return { success: false, statusCode: 403, message: 'Akun peserta dinonaktifkan.' };
    }
    if (!student.is_verified) {
      return { success: false, statusCode: 403, message: 'Akun peserta belum diverifikasi panitia.' };
    }

    const exam = this.getExamSessionById(examSessionId);
    if (!exam) {
      return { success: false, statusCode: 404, message: 'Sesi ujian tidak ditemukan.' };
    }
    if (!exam.is_active || exam.is_archived) {
      return { success: false, statusCode: 403, message: 'Sesi ujian tidak aktif atau sudah diarsipkan.' };
    }
    if (Number(exam.grade_level) > 0 && Number(student.tingkat) > 0 && Number(exam.grade_level) !== Number(student.tingkat)) {
      return { success: false, statusCode: 403, message: 'Sesi ujian ini bukan untuk tingkat kelas Anda.' };
    }

    // Validasi jadwal berdasarkan waktu server (kecuali simulasi/bypass eksplisit)
    const nowMs = Date.now();
    if (!options.bypassSchedule) {
      if (exam.start_time) {
        const startMs = Date.parse(exam.start_time);
        if (!Number.isNaN(startMs) && nowMs < startMs) {
          return { success: false, statusCode: 403, message: 'Ujian belum dimulai sesuai jadwal server.' };
        }
      }
      if (exam.end_time) {
        const endMs = Date.parse(exam.end_time);
        if (!Number.isNaN(endMs) && nowMs > endMs) {
          return { success: false, statusCode: 403, message: 'Waktu pelaksanaan ujian telah berakhir.' };
        }
      }
    }

    // Validasi token mulai di server (Tahap 3: jika soal memiliki token mulai, wajib cocok dan menolak token ujian lain)
    const expectedExamToken = safeStr(exam.exam_token, '').trim();
    if (expectedExamToken !== '' && !options.skipTokenCheck) {
      const providedToken = safeStr(options.examToken, '').trim();
      if (!providedToken) {
        return { success: false, statusCode: 403, message: 'Token mulai ujian wajib dimasukkan sebelum membuka soal.' };
      }
      if (providedToken.toUpperCase() !== expectedExamToken.toUpperCase()) {
        return { success: false, statusCode: 403, message: 'Token mulai ujian salah atau milik sesi ujian lain.' };
      }
    }

    const now = new Date().toISOString();
    const existing = this.getAttempt(studentId, examSessionId);

    if (existing) {
      if (existing.status === 'COMPLETED') {
        return {
          success: false,
          statusCode: 409,
          attempt: existing,
          message: 'Ujian sudah selesai dikerjakan. Hubungi pengawas untuk reset jika perlu mengerjakan ulang.',
        };
      }
      if (existing.status === 'LOCKED') {
        return {
          success: false,
          statusCode: 409,
          attempt: existing,
          message: 'Sesi ujian sedang terkunci akibat pelanggaran. Hubungi pengawas untuk membuka kunci.',
        };
      }
      if (existing.status === 'RESET_BY_PROCTOR') {
        db.prepare(`
          UPDATE student_attempts
          SET status = 'IN_PROGRESS',
              violation_count = 0,
              time_spent_seconds = 0,
              last_violation_reason = '',
              started_at = ?,
              completed_at = NULL,
              updated_at = ?,
              is_proctor_action = 0,
              is_reset_violations = 0,
              student_name = ?,
              student_nisn = ?,
              student_kelas = ?,
              student_tingkat = ?,
              exam_title = ?
          WHERE id = ?
        `).run(now, now, student.nama, student.nisn, student.kelas, student.tingkat || 0, exam.title, existing.id);
        return { success: true, statusCode: 200, resumed: false, attempt: this.getAttempt(studentId, examSessionId) };
      }
      // Lanjut ujian (IN_PROGRESS / UNLOCKED) — pertahankan started_at siklus aktif
      db.prepare(`
        UPDATE student_attempts
        SET status = 'IN_PROGRESS',
            updated_at = ?
        WHERE id = ?
      `).run(now, existing.id);
      return { success: true, statusCode: 200, resumed: true, attempt: this.getAttempt(studentId, examSessionId) };
    }

    const newId = generateUUID();
    db.prepare(`
      INSERT INTO student_attempts
        (id, student_id, student_name, student_nisn, student_kelas, student_tingkat,
         exam_session_id, exam_title, status, violation_count, time_spent_seconds,
         last_violation_reason, ping_latency_ms, last_ping_at, started_at, completed_at,
         reset_at, unlocked_at, updated_at, is_proctor_action, is_reset_violations,
         attempt_revision, completion_count, last_completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS', 0, 0, '', NULL, NULL, ?, NULL, NULL, NULL, ?, 0, 0, 1, 0, NULL)
    `).run(
      newId, studentId, student.nama, student.nisn, student.kelas, student.tingkat || 0,
      examSessionId, exam.title, now, now
    );

    return { success: true, statusCode: 200, resumed: false, attempt: this.getAttempt(studentId, examSessionId) };
  },

  // Tahap 2: Aksi server khusus — Selesai Ujian & Presensi HADIR dalam 1 transaksi atomik (idempotent)
  finishExamAttempt(studentId, examSessionId, options = {}) {
    const tx = db.transaction(() => {
      const student = this.getUserById(studentId);
      if (!student) {
        return { success: false, statusCode: 404, message: 'Akun peserta tidak ditemukan.' };
      }
      const exam = this.getExamSessionById(examSessionId);
      if (!exam) {
        return { success: false, statusCode: 404, message: 'Sesi ujian tidak ditemukan.' };
      }

      const existing = this.getAttempt(studentId, examSessionId);
      if (!existing) {
        return { success: false, statusCode: 404, message: 'Data pengerjaan ujian tidak ditemukan.' };
      }

      const expectedRev = Number(existing.attempt_revision) || 1;
      const clientRev = options.attemptRevision !== undefined && options.attemptRevision !== null
        ? Number(options.attemptRevision)
        : null;

      if (clientRev !== null && clientRev !== expectedRev) {
        return {
          success: false,
          statusCode: 409,
          stale: true,
          attempt: existing,
          message: 'Sesi ujian sudah direset oleh pengawas. Penyelesaian dari sesi lama ditolak.',
        };
      }

      if (existing.status === 'RESET_BY_PROCTOR') {
        return {
          success: false,
          statusCode: 409,
          stale: true,
          attempt: existing,
          message: 'Pekerjaan telah direset pengawas sebelum selesai disimpan.',
        };
      }

      if (existing.status === 'LOCKED') {
        return {
          success: false,
          statusCode: 403,
          attempt: existing,
          message: 'Layar ujian sedang terkunci. Minta pengawas membuka kunci terlebih dahulu sebelum menyelesaikan ujian.',
        };
      }

      // Idempotent untuk klik ganda / retry jaringan pada revisi yang sama
      if (existing.status === 'COMPLETED') {
        let attRecord = rowToAttendance(stmts.getAttendanceByStudentExam.get(studentId, examSessionId));
        if (!attRecord) {
          attRecord = this.updateAttendance(examSessionId, studentId, { status: 'HADIR', keterangan: 'Selesai Ujian' }, 'Sistem Peserta');
        }
        return { success: true, statusCode: 200, idempotent: true, attempt: existing, attendance: attRecord };
      }

      const now = new Date().toISOString();
      const timeSpent = options.timeSpentSeconds !== undefined && options.timeSpentSeconds !== null
        ? Math.max(Number(existing.time_spent_seconds) || 0, Number(options.timeSpentSeconds) || 0)
        : (Number(existing.time_spent_seconds) || 0);

      db.prepare(`
        UPDATE student_attempts
        SET status = 'COMPLETED',
            time_spent_seconds = ?,
            completed_at = ?,
            completion_count = COALESCE(completion_count, 0) + 1,
            last_completed_at = ?,
            updated_at = ?,
            is_proctor_action = 0
        WHERE id = ?
      `).run(timeSpent, now, now, now, existing.id);

      const attRecord = this.updateAttendance(
        examSessionId,
        studentId,
        { status: 'HADIR', keterangan: 'Selesai Ujian' },
        'Sistem Peserta'
      );

      return {
        success: true,
        statusCode: 200,
        idempotent: false,
        attempt: this.getAttempt(studentId, examSessionId),
        attendance: attRecord,
      };
    });

    return tx();
  },

  // Aksi Pengawas: Unlock
  proctorUnlockAttempt(studentId, examSessionId) {
    const now = new Date().toISOString();
    const attempt = this.getAttempt(studentId, examSessionId);
    if (attempt) {
      return this.saveAttempt({
        ...attempt,
        status: 'IN_PROGRESS',
        violation_count: 0,
        last_violation_reason: '',
        unlocked_at: now,
        is_proctor_action: true,
        is_reset_violations: true,
      });
    }
    return null;
  },

  // Aksi Pengawas: Reset pelanggaran
  proctorResetViolations(studentId, examSessionId) {
    const attempt = this.getAttempt(studentId, examSessionId);
    if (attempt) {
      const updates = { ...attempt, violation_count: 0, last_violation_reason: '', is_reset_violations: true };
      if (attempt.status === 'LOCKED') {
        updates.status = 'IN_PROGRESS';
        updates.unlocked_at = new Date().toISOString();
        updates.is_proctor_action = true;
      }
      return this.saveAttempt(updates);
    }
    return null;
  },

  // Aksi Pengawas: Reset pekerjaan (kerjakan ulang) — naikkan revisi attempt & kosongkan HADIR siklus lama
  proctorResetStudentWork(studentId, examSessionId, examTitle = '') {
    const tx = db.transaction(() => {
      const now = new Date().toISOString();
      const student = this.getUserById(studentId);
      const exam = this.getExamSessionById(examSessionId);
      if (!student || !exam) return null;

      const existing = this.getAttempt(studentId, examSessionId);
      if (existing) {
        const nextRevision = (Number(existing.attempt_revision) || 1) + 1;
        const lastCompleted = existing.last_completed_at || existing.completed_at || null;
        db.prepare(`
          UPDATE student_attempts
          SET status = 'RESET_BY_PROCTOR',
              violation_count = 0,
              time_spent_seconds = 0,
              last_violation_reason = '',
              completed_at = NULL,
              reset_at = ?,
              updated_at = ?,
              is_proctor_action = 1,
              is_reset_violations = 1,
              attempt_revision = ?,
              last_completed_at = ?,
              exam_title = ?
          WHERE id = ?
        `).run(now, now, nextRevision, lastCompleted, examTitle || existing.exam_title || exam.title, existing.id);
      } else {
        const newId = generateUUID();
        db.prepare(`
          INSERT INTO student_attempts
            (id, student_id, student_name, student_nisn, student_kelas, student_tingkat,
             exam_session_id, exam_title, status, violation_count, time_spent_seconds,
             last_violation_reason, started_at, completed_at, reset_at, updated_at,
             is_proctor_action, is_reset_violations, attempt_revision, completion_count, last_completed_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RESET_BY_PROCTOR', 0, 0, '', ?, NULL, ?, ?, 1, 1, 2, 0, NULL)
        `).run(
          newId, studentId, student.nama, student.nisn, student.kelas, student.tingkat || 0,
          examSessionId, examTitle || exam.title, now, now, now
        );
      }

      // Kebijakan Tahap 2: kosongkan presensi HADIR otomatis untuk siklus baru,
      // pertahankan presensi manual SAKIT/IZIN/ALPHA/DISPENSASI.
      const existingAtt = stmts.getAttendanceByStudentExam.get(studentId, examSessionId);
      if (existingAtt && existingAtt.status === 'HADIR') {
        stmts.deleteAttendanceByStudentExam.run(studentId, examSessionId);
      }

      return this.getAttempt(studentId, examSessionId);
    });
    return tx();
  },

  // Aksi Pengawas: Set selesai
  proctorSetAttemptCompleted(studentId, examSessionId, examTitle = '') {
    const now = new Date().toISOString();
    const student = this.getUserById(studentId);
    const existing = this.getAttempt(studentId, examSessionId);
    const result = this.saveAttempt({
      ...(existing || {}),
      student_id: studentId,
      exam_session_id: examSessionId,
      exam_title: examTitle || existing?.exam_title || '',
      student_name: student?.nama || '',
      student_nisn: student?.nisn || '',
      student_kelas: student?.kelas || '',
      student_tingkat: student?.tingkat || 0,
      status: 'COMPLETED',
      completed_at: now,
      is_proctor_action: true,
    });
    // Catat ke presensi sebagai HADIR
    if (student) {
      this.updateAttendance(examSessionId, studentId, { status: 'HADIR', keterangan: 'Selesai (Diatur Pengawas)' }, 'Pengawas');
    }
    return result;
  },

  // Aksi Pengawas: Hapus attempt (kembali ke "Belum Masuk")
  proctorSetAttemptNotStarted(studentId, examSessionId) {
    this.deleteAttempt(studentId, examSessionId);
    // Hapus presensi juga
    stmts.deleteAttendanceByStudentExam.run(studentId, examSessionId);
    return true;
  },

  // Bulk proctor actions
  proctorBulkReset(studentIds, examSessionId, examTitle) {
    const tx = db.transaction((ids) => {
      let count = 0;
      ids.forEach(sid => { if (this.proctorResetStudentWork(sid, examSessionId, examTitle)) count++; });
      return count;
    });
    return tx(studentIds);
  },

  proctorBulkComplete(studentIds, examSessionId, examTitle) {
    const tx = db.transaction((ids) => {
      let count = 0;
      ids.forEach(sid => { if (this.proctorSetAttemptCompleted(sid, examSessionId, examTitle)) count++; });
      return count;
    });
    return tx(studentIds);
  },

  proctorBulkNotStarted(studentIds, examSessionId) {
    const tx = db.transaction((ids) => {
      let count = 0;
      ids.forEach(sid => { if (this.proctorSetAttemptNotStarted(sid, examSessionId)) count++; });
      return count;
    });
    return tx(studentIds);
  },

  // ── Exam Attendance ───────────────────────────────────────────────────────
  getAttendance(examSessionId = null) {
    if (examSessionId) return stmts.getAttendanceBySession.all(examSessionId).map(rowToAttendance);
    return stmts.getAllAttendance.all().map(rowToAttendance);
  },

  updateAttendance(examSessionId, studentId, data, updatedBy = 'Proktor') {
    const existing = stmts.getAttendanceByStudentExam.get(studentId, examSessionId);
    stmts.upsertAttendance.run({
      id: existing?.id || generateUUID(),
      exam_session_id: examSessionId,
      student_id: studentId,
      status: safeStr(data.status, 'HADIR'),
      keterangan: safeStr(data.keterangan, '').trim(),
      updated_by: safeStr(updatedBy, 'Proktor'),
      updated_at: new Date().toISOString(),
    });
    return rowToAttendance(stmts.getAttendanceByStudentExam.get(studentId, examSessionId));
  },

  removeAttendance(examSessionId, studentId) {
    stmts.deleteAttendanceByStudentExam.run(studentId, examSessionId);
    return true;
  },

  // ── Berita Acara Config ───────────────────────────────────────────────────
  getBeritaAcaraConfig() {
    const r = stmts.getBeritaAcara.get();
    if (!r) return {};
    return {
      instansi_pusat: r.instansi_pusat,
      alamat: r.alamat,
      kepala_sekolah_nama: r.kepala_sekolah_nama,
      kepala_sekolah_nip: r.kepala_sekolah_nip,
      proktor_nama: r.proktor_nama,
      proktor_nip: r.proktor_nip,
      pengawas_nama: r.pengawas_nama,
      pengawas_nip: r.pengawas_nip,
      catatan_pelaksanaan: r.catatan_pelaksanaan,
      paper_size: r.paper_size,
      margin_preset: r.margin_preset,
      margin_top: r.margin_top,
      margin_right: r.margin_right,
      margin_bottom: r.margin_bottom,
      margin_left: r.margin_left,
      updated_at: r.updated_at,
    };
  },

  saveBeritaAcaraConfig(data) {
    const current = this.getBeritaAcaraConfig();
    stmts.upsertBeritaAcara.run({
      instansi_pusat:      safeStr(data.instansi_pusat,      current.instansi_pusat || ''),
      alamat:              safeStr(data.alamat,              current.alamat || ''),
      kepala_sekolah_nama: safeStr(data.kepala_sekolah_nama, current.kepala_sekolah_nama || ''),
      kepala_sekolah_nip:  safeStr(data.kepala_sekolah_nip,  current.kepala_sekolah_nip || ''),
      proktor_nama:        safeStr(data.proktor_nama,        current.proktor_nama || ''),
      proktor_nip:         safeStr(data.proktor_nip,         current.proktor_nip || ''),
      pengawas_nama:       safeStr(data.pengawas_nama,       current.pengawas_nama || ''),
      pengawas_nip:        safeStr(data.pengawas_nip,        current.pengawas_nip || ''),
      catatan_pelaksanaan: safeStr(data.catatan_pelaksanaan, current.catatan_pelaksanaan || ''),
      paper_size:          safeStr(data.paper_size,          current.paper_size || 'A4'),
      margin_preset:       safeStr(data.margin_preset,       current.margin_preset || 'standard'),
      margin_top:          data.margin_top    !== undefined ? data.margin_top    : (current.margin_top    || 15),
      margin_right:        data.margin_right  !== undefined ? data.margin_right  : (current.margin_right  || 15),
      margin_bottom:       data.margin_bottom !== undefined ? data.margin_bottom : (current.margin_bottom || 15),
      margin_left:         data.margin_left   !== undefined ? data.margin_left   : (current.margin_left   || 15),
      updated_at: new Date().toISOString(),
    });
    return this.getBeritaAcaraConfig();
  },

  // ── App Mode Config ───────────────────────────────────────────────────────
  getAppModeConfig() {
    const r = stmts.getAppMode.get();
    if (!r) return { app_mode: 'production' };
    const isSimulation = r.app_mode === 'simulation';
    return {
      app_mode: r.app_mode,
      bypass_gps:           isSimulation ? intToBool(r.bypass_gps)           : false,
      bypass_media:         isSimulation ? intToBool(r.bypass_media)         : false,
      bypass_audio:         isSimulation ? intToBool(r.bypass_audio)         : false,
      bypass_notifications: isSimulation ? intToBool(r.bypass_notifications) : false,
      bypass_fullscreen:    isSimulation ? intToBool(r.bypass_fullscreen)    : false,
      bypass_cookies_check: isSimulation ? intToBool(r.bypass_cookies_check) : false,
      bypass_google_sso:    isSimulation ? intToBool(r.bypass_google_sso)    : false,
      mock_gps_coords: isSimulation && r.mock_gps_lat ? { lat: r.mock_gps_lat, lng: r.mock_gps_lng } : null,
      signature: r.signature,
      updated_at: r.updated_at,
    };
  },

  saveAppModeConfig(data, callerRole = null) {
    const current = this.getAppModeConfig();
    const requestedMode = safeStr(data.app_mode, current.app_mode);

    // Hanya admin yang boleh mengaktifkan simulation mode
    if (requestedMode === 'simulation' && current.app_mode === 'production') {
      if (callerRole !== 'admin') {
        return { success: false, message: 'Hanya Super Admin yang dapat mengaktifkan Mode Simulasi.' };
      }
    }

    const isProduction = requestedMode === 'production';
    const isSwitchingToSimulation = requestedMode === 'simulation' && current.app_mode === 'production';
    const defaultGps = isSwitchingToSimulation ? 1 : boolToInt(current.bypass_gps !== undefined ? current.bypass_gps : 1);
    const defaultSso = isSwitchingToSimulation ? 1 : boolToInt(current.bypass_google_sso !== undefined ? current.bypass_google_sso : 1);
    const mockCoords = data.mock_gps_coords || current.mock_gps_coords || { lat: -6.2088, lng: 106.8456 };

    stmts.upsertAppMode.run({
      app_mode:             isProduction ? 'production' : 'simulation',
      bypass_gps:           isProduction ? 0 : (data.bypass_gps           !== undefined ? boolToInt(data.bypass_gps)           : defaultGps),
      bypass_media:         isProduction ? 0 : (data.bypass_media         !== undefined ? boolToInt(data.bypass_media)         : boolToInt(current.bypass_media)),
      bypass_audio:         isProduction ? 0 : (data.bypass_audio         !== undefined ? boolToInt(data.bypass_audio)         : boolToInt(current.bypass_audio)),
      bypass_notifications: isProduction ? 0 : (data.bypass_notifications !== undefined ? boolToInt(data.bypass_notifications) : boolToInt(current.bypass_notifications)),
      bypass_fullscreen:    isProduction ? 0 : (data.bypass_fullscreen    !== undefined ? boolToInt(data.bypass_fullscreen)    : boolToInt(current.bypass_fullscreen)),
      bypass_cookies_check: isProduction ? 0 : (data.bypass_cookies_check !== undefined ? boolToInt(data.bypass_cookies_check) : boolToInt(current.bypass_cookies_check)),
      bypass_google_sso:    isProduction ? 0 : (data.bypass_google_sso    !== undefined ? boolToInt(data.bypass_google_sso)    : defaultSso),
      mock_gps_lat:  isProduction ? null : (mockCoords.lat || null),
      mock_gps_lng:  isProduction ? null : (mockCoords.lng || null),
      signature: data.signature || (isProduction ? 'eg_sig_production' : 'eg_sig_simulation'),
      updated_at: new Date().toISOString(),
    });
    return { success: true, config: this.getAppModeConfig() };
  },

  // ── System Error Logs ─────────────────────────────────────────────────────
  getSystemErrorLogs() {
    return stmts.getAllLogs.all().map(rowToErrorLog);
  },

  addSystemErrorLog(entry) {
    const log = {
      id: generateUUID(),
      timestamp: new Date().toISOString(),
      source: safeStr(entry.source, 'Sistem'),
      level: safeStr(entry.level, 'error'),
      message: safeStr(entry.message, 'Terjadi kesalahan sistem'),
      details: safeStr(entry.details, ''),
      solution: safeStr(entry.solution, ''),
      user_agent: safeStr(entry.userAgent || entry.user_agent, ''),
    };
    stmts.insertLog.run(log);
    // Batasi 150 log terbaru
    db.prepare('DELETE FROM system_error_logs WHERE id NOT IN (SELECT id FROM system_error_logs ORDER BY timestamp DESC LIMIT 150)').run();
    return rowToErrorLog(db.prepare('SELECT * FROM system_error_logs WHERE id=?').get(log.id));
  },

  clearSystemErrorLogs() {
    stmts.clearLogs.run();
    return true;
  },

  // ── Active Broadcast (Siaran Cepat Peserta & Pengawas) ────────────────────
  getActiveBroadcast() {
    try {
      const row = stmts.getActiveBroadcast.get();
      if (!row) return { id: 'singleton', message: '', scheduled_at: null, broadcast_id: '' };
      return {
        id: row.id || 'singleton',
        message: row.message || '',
        scheduled_at: row.scheduled_at || null,
        broadcast_id: row.broadcast_id || '',
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    } catch {
      return { id: 'singleton', message: '', scheduled_at: null, broadcast_id: '' };
    }
  },

  saveBroadcast(data) {
    const msg = String(data?.message || '').slice(0, 100).trim();
    const sched = data?.scheduled_at || null;
    const bId = data?.broadcast_id || ('bc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
    const now = new Date().toISOString();
    stmts.upsertActiveBroadcast.run({
      message: msg,
      scheduled_at: sched,
      broadcast_id: bId,
      updated_at: now,
    });
    const updated = this.getActiveBroadcast();
    broadcast('broadcast_updated', { broadcast: updated });
    return updated;
  },

  clearBroadcast() {
    stmts.clearActiveBroadcast.run();
    const empty = { id: 'singleton', message: '', scheduled_at: null, broadcast_id: '' };
    broadcast('broadcast_updated', { broadcast: empty });
    return empty;
  },

  // ── Admin Bypass PIN (v1.4) ───────────────────────────────────────────────
  getOrGenerateBypassPin(forceRegenerate = false) {
    const now = new Date();
    if (!forceRegenerate) {
      const row = stmts.getBypassPin.get();
      if (row && row.current_pin && row.expires_at) {
        const expiresAt = new Date(row.expires_at);
        if (expiresAt > now) {
          const remainingSeconds = Math.max(0, Math.round((expiresAt - now) / 1000));
          return {
            success: true,
            pin: row.current_pin,
            expires_at: row.expires_at,
            remaining_seconds: remainingSeconds,
            usage_count: row.usage_count || 0,
          };
        }
      }
    }

    // Generate PIN 6 digit baru
    const newPin = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    const generatedAt = now.toISOString();

    stmts.upsertBypassPin.run({
      current_pin: newPin,
      generated_at: generatedAt,
      expires_at: expiresAt,
      usage_count: 0,
    });

    return {
      success: true,
      pin: newPin,
      expires_at: expiresAt,
      remaining_seconds: 600,
      usage_count: 0,
    };
  },

  validateBypassPin(pin, purpose = 'unlock', studentId = null, examSessionId = null) {
    if (purpose !== 'unlock') {
      return { success: false, message: 'PIN Pengawas hanya berlaku untuk membuka kunci layar & reset pelanggaran ujian (bypass GPS dinonaktifkan).' };
    }
    const inputPin = String(pin || '').trim();
    if (!inputPin || inputPin.length !== 6) {
      return { success: false, message: 'PIN harus terdiri dari 6 digit angka.' };
    }

    const currentInfo = this.getOrGenerateBypassPin();
    if (inputPin !== currentInfo.pin) {
      return { success: false, message: 'PIN Akses Khusus salah atau telah kedaluwarsa.' };
    }

    // PIN Valid! Increment usage count
    stmts.incrementBypassPinUsage.run();

    // Buka kunci ujian & reset pelanggaran otomatis di database (berlaku untuk semua mapel/soal selama 10 menit)
    if (studentId && examSessionId) {
      try {
        this.proctorUnlockAttempt(studentId, examSessionId);
      } catch (_) {}
    }

    return {
      success: true,
      message: 'PIN berhasil diverifikasi! Layar dibuka dan pelanggaran direset.',
      purpose: 'unlock',
      verified_at: new Date().toISOString(),
    };
  },

  // ── Exam Scores (v1.4) ────────────────────────────────────────────────────
  getScores(examSessionId = null) {
    if (examSessionId) {
      return stmts.getScoresBySession.all(examSessionId).map(rowToScore);
    }
    return stmts.getAllScores.all().map(rowToScore);
  },

  getStudentApprovedScores(studentId) {
    if (!studentId) return [];
    return stmts.getApprovedScoresByStudent.all(studentId).map(r => ({
      ...rowToScore(r),
      exam_title: r.exam_title || '',
      exam_subject: r.exam_subject || '',
      exam_group: r.exam_group || '',
    }));
  },

  saveScore(data) {
    const id = data.id || generateUUID();
    const now = new Date().toISOString();
    const session = data.exam_session_id ? this.getExamSessionById(data.exam_session_id) : null;
    const scoreMax = Math.max(1, Number(data.score_max || session?.score_max || 100) || 100);
    const scoreWeight = Math.max(1, Number(data.score_weight || session?.score_weight || 100) || 100);
    const formula = String(data.score_formula || session?.score_formula || 'linear').toLowerCase();
    const rawScore = Number(data.score_raw || 0);

    // Hitung calculated score (format 00.00, maks 100)
    let finalScore = formula === 'raw'
      ? rawScore
      : (rawScore / scoreMax) * scoreWeight;
    if (data.score_final !== undefined && data.score_final !== null && data.score_final !== '') {
      finalScore = Number(data.score_final);
    }
    finalScore = Math.max(0, Math.min(100, Math.round(finalScore * 100) / 100));

    const payload = {
      id,
      exam_session_id: data.exam_session_id,
      student_id: data.student_id || null,
      student_email: String(data.student_email || '').trim().toLowerCase(),
      score_raw: rawScore,
      score_max: scoreMax,
      score_final: finalScore,
      submission_time: data.submission_time || now,
      source: data.source || 'manual',
      status: data.status || 'draft',
      pulled_at: data.pulled_at || now,
      updated_at: now,
    };

    stmts.upsertScore.run(payload);
    const saved = db.prepare('SELECT * FROM exam_scores WHERE id=?').get(id) ||
                  stmts.getScoreByEmailSession.get(payload.student_email, payload.exam_session_id);
    return rowToScore(saved);
  },

  recalculateExamScores(examSessionId) {
    const session = this.getExamSessionById(examSessionId);
    if (!session) return 0;
    const scoreMax = Math.max(1, Number(session.score_max) || 100);
    const scoreWeight = Math.max(1, Math.min(100, Number(session.score_weight) || 100));
    const formula = String(session.score_formula || 'linear').toLowerCase();
    const rows = stmts.getScoresBySession.all(examSessionId);
    const updStmt = db.prepare('UPDATE exam_scores SET score_max = ?, score_final = ?, updated_at = ? WHERE id = ?');
    const now = new Date().toISOString();
    let count = 0;
    for (const r of rows) {
      const rawScore = Number(r.score_raw || 0);
      let finalScore = formula === 'raw' ? rawScore : (rawScore / scoreMax) * scoreWeight;
      finalScore = Math.max(0, Math.min(100, Math.round(finalScore * 100) / 100));
      updStmt.run(scoreMax, finalScore, now, r.id);
      count++;
    }
    return count;
  },

  updateSessionScoreStatus(examSessionId, status) {
    if (!['draft', 'locked_hidden', 'locked_published'].includes(status)) {
      throw new Error('Status nilai tidak valid.');
    }
    stmts.updateScoreStatusBySession.run({ exam_session_id: examSessionId, status });
    const exam = this.getExamSessionById(examSessionId);
    if (exam) {
      this.saveExamSession({ ...exam, score_status: status });
    }
    return { success: true, examSessionId, status };
  },

  deleteScore(id) {
    stmts.deleteScore.run(id);
    return true;
  },

  deleteScoresBySession(examSessionId) {
    stmts.deleteScoresBySession.run(examSessionId);
    return true;
  },

  // ── Presence & Server Idle Expiry (Tahap 4) ───────────────────────────────
  // Heartbeat otomatis (~20s ber-jitter) terpisah dari last_activity_at (interaksi nyata).
  // Offline threshold = 75 detik; tab ganda dideduplikasi berdasarkan user_id.
  pingPresence({ userId, role = 'student', sessionKey, currentView = 'portal', examSessionId = null, lastActivityAt = null, idleElapsedMs = null, nowMs = Date.now() }) {
    if (!userId || !sessionKey) {
      return { success: false, message: 'userId dan sessionKey wajib diisi.' };
    }
    const inst = this.getInstitution() || {};
    const staffIdleMin = Math.max(1, Number(inst.idle_timeout_minutes) || 30);
    const studentIdleMin = Math.max(1, Number(inst.student_idle_timeout_minutes) || 15);
    const limitMinutes = role === 'student' ? studentIdleMin : staffIdleMin;
    const limitMs = limitMinutes * 60 * 1000;

    let parsedActivity = Number(lastActivityAt);
    if (!Number.isFinite(parsedActivity) || parsedActivity <= 0) {
      if (typeof lastActivityAt === 'string' && lastActivityAt.trim()) {
        const ms = Date.parse(lastActivityAt);
        parsedActivity = Number.isFinite(ms) ? ms : 0;
      } else {
        parsedActivity = 0;
      }
    }
    const activityTs = parsedActivity > 0 ? parsedActivity : nowMs;
    const view = String(currentView || 'portal');
    const parsedIdleElapsed = idleElapsedMs !== null && idleElapsedMs !== undefined && Number.isFinite(Number(idleElapsedMs)) && Number(idleElapsedMs) >= 0
      ? Number(idleElapsedMs)
      : Math.max(0, nowMs - activityTs);

    // Kebijakan idle terpisah pada halaman soal (iframe Google Form lintas-domain):
    // jangan tandai idle saat peserta sedang membuka halaman soal ('exam').
    if (view !== 'exam' && parsedIdleElapsed >= limitMs) {
      db.prepare('DELETE FROM user_presence WHERE session_key = ?').run(String(sessionKey));
      return {
        success: false,
        expired: true,
        reason: 'idle_timeout',
        idleLimitMinutes: limitMinutes,
        message: `Sesi berakhir otomatis karena tidak ada aktivitas selama ${limitMinutes} menit.`,
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    db.prepare(`
      INSERT INTO user_presence (session_key, user_id, role, current_view, exam_session_id, last_heartbeat_at, last_activity_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_key) DO UPDATE SET
        user_id = excluded.user_id,
        role = excluded.role,
        current_view = excluded.current_view,
        exam_session_id = excluded.exam_session_id,
        last_heartbeat_at = excluded.last_heartbeat_at,
        last_activity_at = excluded.last_activity_at,
        updated_at = excluded.updated_at
    `).run(String(sessionKey), String(userId), String(role), view, examSessionId || null, nowMs, activityTs, nowIso);

    return { success: true, expired: false, idleLimitMinutes: limitMinutes, serverTime: nowMs };
  },

  removePresence({ userId = null, sessionKey = null } = {}) {
    if (sessionKey) {
      db.prepare('DELETE FROM user_presence WHERE session_key = ?').run(String(sessionKey));
    } else if (userId) {
      db.prepare('DELETE FROM user_presence WHERE user_id = ?').run(String(userId));
    }
    return { success: true };
  },

  getPresenceSummary({ nowMs = Date.now(), offlineThresholdSec = 75 } = {}) {
    const cutoff = nowMs - (offlineThresholdSec * 1000);
    // Bersihkan sesi yang sudah lewat batas offline (75 detik)
    db.prepare('DELETE FROM user_presence WHERE last_heartbeat_at < ?').run(cutoff);
    // Hanya hitung akun yang masih ada & berstatus aktif (akun nonaktif dikecualikan)
    const rows = db.prepare(`
      SELECT p.*
      FROM user_presence p
      INNER JOIN users u ON u.id = p.user_id
      WHERE p.last_heartbeat_at >= ?
        AND (u.is_active IS NULL OR u.is_active != 0)
    `).all(cutoff);

    const byUser = {};
    const onlineStudentIds = new Set();
    const onlineInExamIds = new Set();
    const onlineByExam = {};

    for (const r of rows) {
      const uid = String(r.user_id);
      const prev = byUser[uid];
      const isExamView = r.current_view === 'exam';
      if (!prev) {
        byUser[uid] = {
          user_id: uid,
          role: r.role,
          current_view: r.current_view,
          exam_session_id: r.exam_session_id || null,
          last_heartbeat_at: r.last_heartbeat_at,
          last_activity_at: r.last_activity_at,
          tab_count: 1,
        };
      } else {
        prev.tab_count += 1;
        prev.last_heartbeat_at = Math.max(prev.last_heartbeat_at, r.last_heartbeat_at);
        prev.last_activity_at = Math.max(prev.last_activity_at, r.last_activity_at);
        if (isExamView) {
          prev.current_view = 'exam';
          if (r.exam_session_id) prev.exam_session_id = r.exam_session_id;
        }
      }

      if (r.role === 'student') {
        onlineStudentIds.add(uid);
        if (isExamView) {
          onlineInExamIds.add(uid);
          if (r.exam_session_id) {
            if (!onlineByExam[r.exam_session_id]) onlineByExam[r.exam_session_id] = new Set();
            onlineByExam[r.exam_session_id].add(uid);
          }
        }
      }
    }

    const byExamSerialized = {};
    for (const [eid, set] of Object.entries(onlineByExam)) {
      byExamSerialized[eid] = [...set];
    }

    return {
      serverTime: nowMs,
      offlineThresholdSeconds: offlineThresholdSec,
      uniqueOnlineStudents: onlineStudentIds.size,
      onlineStudentIds: [...onlineStudentIds],
      onlineInExamIds: [...onlineInExamIds],
      onlineByExam: byExamSerialized,
      users: byUser,
    };
  },

  // ── Full System Data (Backup/Restore) ─────────────────────────────────────
  getFullSystemData() {
    return {
      institution:        this.getInstitution(),
      users:              this.getUsers(),
      exam_sessions:      this.getExamSessions(),
      student_attempts:   this.getAttempts(),
      exam_attendance:    this.getAttendance(),
      berita_acara_config: this.getBeritaAcaraConfig(),
      app_mode_config:    this.getAppModeConfig(),
      system_error_logs:  this.getSystemErrorLogs(),
      exported_at:        new Date().toISOString(),
    };
  },

  restoreAllData(data) {
    const tx = db.transaction(() => {
      if (data.institution) this.updateInstitution(data.institution);
      if (data.berita_acara_config) this.saveBeritaAcaraConfig(data.berita_acara_config);
      if (data.app_mode_config) this.saveAppModeConfig(data.app_mode_config, 'admin');
      if (Array.isArray(data.users)) {
        // Bersihkan peserta lama, sisakan admin & proctor
        db.prepare("DELETE FROM users WHERE role='student'").run();
        data.users.filter(u => u.role === 'student').forEach(u => {
          try { this.addStudent(u); } catch {}
        });
        // Update admin & proctor
        data.users.filter(u => u.role !== 'student').forEach(u => {
          try { this.saveUser(u); } catch {}
        });
      }
      if (Array.isArray(data.exam_sessions)) {
        // Bersihkan sesi lama
        db.prepare('DELETE FROM exam_sessions').run();
        data.exam_sessions.forEach(e => { try { this.saveExamSession(e); } catch {} });
      }
      if (Array.isArray(data.student_attempts)) {
        db.prepare('DELETE FROM student_attempts').run();
        data.student_attempts.forEach(a => { try { this.saveAttempt(a); } catch {} });
      }
      if (Array.isArray(data.exam_attendance)) {
        db.prepare('DELETE FROM exam_attendance').run();
        data.exam_attendance.forEach(a => {
          try { this.updateAttendance(a.exam_session_id, a.student_id, a, a.updated_by); } catch {}
        });
      }
      if (Array.isArray(data.system_error_logs)) {
        stmts.clearLogs.run();
        data.system_error_logs.forEach(l => { try { this.addSystemErrorLog(l); } catch {} });
      }
    });
    tx();
    return this.getFullSystemData();
  },

  // ── Tahap 7: Endpoint Ringan Status Peserta (Hanya Data Milik Sendiri) ────
  getStudentLightweightState(studentId) {
    const cleanId = String(studentId || '').trim();
    if (!cleanId) return { studentId: '', attempts: [], attendance: [], activeBroadcast: null, serverTime: Date.now() };
    const attempts = db
      .prepare('SELECT * FROM student_attempts WHERE student_id = ? ORDER BY updated_at DESC')
      .all(cleanId)
      .map(rowToAttempt);
    const attendance = db
      .prepare('SELECT * FROM exam_attendance WHERE student_id = ? ORDER BY updated_at DESC')
      .all(cleanId)
      .map(rowToAttendance);
    return {
      studentId: cleanId,
      attempts,
      attendance,
      activeBroadcast: this.getActiveBroadcast ? this.getActiveBroadcast() : null,
      serverTime: Date.now(),
    };
  },

  // ── Penjelajah Database Baca-Saja Khusus Admin (Tahap 6) ──────────────────
  // Whitelist tabel eksplisit, pagination, penyamaran field sensitif, tanpa SQL bebas.
  getAdminDbBrowserTables() {
    const whitelist = [
      { name: 'institution', label: 'Instansi & Pengaturan' },
      { name: 'users', label: 'Pengguna & Peserta' },
      { name: 'exam_sessions', label: 'Bank Soal & Sesi Ujian' },
      { name: 'student_attempts', label: 'Pengerjaan Ujian' },
      { name: 'exam_attendance', label: 'Presensi Ujian' },
      { name: 'exam_scores', label: 'Rekap Nilai' },
      { name: 'user_presence', label: 'Presence Online' },
      { name: 'berita_acara_config', label: 'Konfigurasi Berita Acara' },
      { name: 'app_mode_config', label: 'Mode Aplikasi' },
      { name: 'system_error_logs', label: 'Log Error Sistem' },
    ];
    return whitelist.map((t) => {
      let count = 0;
      try {
        const row = db.prepare(`SELECT COUNT(*) AS cnt FROM "${t.name}"`).get();
        count = Number(row?.cnt || 0);
      } catch {
        count = 0;
      }
      return { name: t.name, label: t.label, count };
    });
  },

  getAdminDbBrowserRows({ table, page = 1, limit = 25 } = {}) {
    const allowedTables = new Set([
      'institution',
      'users',
      'exam_sessions',
      'student_attempts',
      'exam_attendance',
      'exam_scores',
      'user_presence',
      'berita_acara_config',
      'app_mode_config',
      'system_error_logs',
    ]);
    const cleanTable = String(table || '').trim();
    if (!allowedTables.has(cleanTable)) {
      return { success: false, statusCode: 400, message: `Tabel "${cleanTable}" tidak diizinkan pada penjelajah database baca-saja.` };
    }

    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const safePage = Math.max(1, Number(page) || 1);
    const totalRow = db.prepare(`SELECT COUNT(*) AS cnt FROM "${cleanTable}"`).get();
    const total = Number(totalRow?.cnt || 0);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const clampedPage = Math.min(safePage, totalPages);
    const offset = (clampedPage - 1) * safeLimit;

    const colInfos = db.prepare(`PRAGMA table_info("${cleanTable}")`).all();
    const columns = colInfos.map((c) => c.name);
    const rawRows = db.prepare(`SELECT * FROM "${cleanTable}" LIMIT ? OFFSET ?`).all(safeLimit, offset);

    const sensitiveFields = new Set([
      'password',
      'google_client_secret',
      'recaptcha_secret_key',
      'ngrok_authtoken',
      'cloudflare_tunnel_token',
      'google_sheets_api_key',
      'google_sa_private_key',
      'login_token',
      'token_hash',
      'signature',
      'google_id',
      'exam_token',
      'finish_token',
    ]);

    const maskedRows = rawRows.map((row) => {
      const out = {};
      for (const col of columns) {
        const val = row[col];
        if (sensitiveFields.has(col)) {
          out[col] = val !== null && val !== undefined && String(val).trim() !== '' ? '••••••••' : '';
        } else if (typeof val === 'string' && val.length > 240) {
          out[col] = val.slice(0, 240) + '…';
        } else {
          out[col] = val;
        }
      }
      return out;
    });

    return {
      success: true,
      table: cleanTable,
      columns,
      rows: maskedRows,
      pagination: {
        page: clampedPage,
        limit: safeLimit,
        total,
        totalPages,
      },
      maskedFields: [...sensitiveFields].filter((f) => columns.includes(f)),
    };
  },

  // ── Google Service Account (Forms API v1 & Sheets API v4) ─────────────────
  getGoogleServiceAccountSecret() {
    const row = stmts.getInstitution.get();
    if (!row) {
      return {
        project_id: '',
        client_email: '',
        private_key: '',
        enabled: false,
        verified: false,
        verified_at: '',
      };
    }
    return {
      project_id: row.google_sa_project_id || '',
      client_email: row.google_sa_client_email || '',
      private_key: row.google_sa_private_key || '',
      enabled: intToBool(row.google_sa_enabled),
      verified: intToBool(row.google_sa_verified),
      verified_at: row.google_sa_verified_at || '',
    };
  },

  saveGoogleServiceAccount({ project_id, client_email, private_key }) {
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE institution SET
        google_sa_project_id = ?,
        google_sa_client_email = ?,
        google_sa_private_key = ?,
        google_sa_enabled = 0,
        google_sa_verified = 0,
        google_sa_verified_at = '',
        google_sheets_api_key = '',
        updated_at = ?
      WHERE id = 'singleton'
    `).run(
      String(project_id || '').trim(),
      String(client_email || '').trim().toLowerCase(),
      String(private_key || '').replace(/\\n/g, '\n').trim(),
      now
    );
    return this.getInstitution();
  },

  setGoogleServiceAccountStatus({ enabled, verified, verified_at }) {
    const now = new Date().toISOString();
    const cur = this.getGoogleServiceAccountSecret();
    const nextEnabled = enabled !== undefined ? boolToInt(enabled) : boolToInt(cur.enabled);
    const nextVerified = verified !== undefined ? boolToInt(verified) : boolToInt(cur.verified);
    const nextVerifiedAt = verified_at !== undefined ? String(verified_at || '') : (cur.verified_at || '');
    db.prepare(`
      UPDATE institution SET
        google_sa_enabled = ?,
        google_sa_verified = ?,
        google_sa_verified_at = ?,
        updated_at = ?
      WHERE id = 'singleton'
    `).run(nextEnabled, nextVerified, nextVerifiedAt, now);
    return this.getInstitution();
  },

  clearGoogleServiceAccount() {
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE institution SET
        google_sa_project_id = '',
        google_sa_client_email = '',
        google_sa_private_key = '',
        google_sa_enabled = 0,
        google_sa_verified = 0,
        google_sa_verified_at = '',
        google_sheets_api_key = '',
        updated_at = ?
      WHERE id = 'singleton'
    `).run(now);
    return this.getInstitution();
  },

  // ── Google Forms API v1: Sinkronisasi Respon & Verifikasi Submit Nyata ────
  hasStudentSubmittedGForm(studentId, examSessionId) {
    const row = db.prepare('SELECT gform_submitted, gform_submitted_at FROM student_attempts WHERE student_id = ? AND exam_session_id = ?')
      .get(studentId, examSessionId);
    return Boolean(row && row.gform_submitted === 1);
  },

  applyGoogleFormResponses(examSessionId, responses = [], options = {}) {
    const exam = this.getExamSessionById(examSessionId);
    if (!exam) return { success: false, error: 'Sesi ujian tidak ditemukan.' };
    const syncScores = options.syncScores !== false;
    const canWriteScores = syncScores && (exam.score_status || 'draft') === 'draft';

    const students = this.getUsers().filter((u) => u.role === 'student');
    const byEmail = new Map();
    const byIdentity = new Map();
    for (const s of students) {
      if (s.google_email) byEmail.set(String(s.google_email).trim().toLowerCase(), s);
      if (s.email) byEmail.set(String(s.email).trim().toLowerCase(), s);
      if (s.nisn && String(s.nisn).trim().length >= 4) byIdentity.set(String(s.nisn).trim().toLowerCase(), s);
      if (s.nomor_ujian && String(s.nomor_ujian).trim().length >= 4) byIdentity.set(String(s.nomor_ujian).trim().toLowerCase(), s);
    }

    const markAttemptStmt = db.prepare(`
      UPDATE student_attempts
      SET gform_submitted = 1, gform_submitted_at = ?
      WHERE student_id = ? AND exam_session_id = ?
    `);

    const submittedStudentIds = new Set();
    let matchedStudents = 0;
    let updatedScores = 0;

    for (const resp of (Array.isArray(responses) ? responses : [])) {
      const email = String(resp.respondentEmail || '').trim().toLowerCase();
      let matchedUser = email ? byEmail.get(email) : null;

      if (!matchedUser && Array.isArray(resp.textValues)) {
        for (const tv of resp.textValues) {
          const clean = String(tv || '').trim().toLowerCase();
          if (clean.length >= 4 && byIdentity.has(clean)) {
            matchedUser = byIdentity.get(clean);
            break;
          }
        }
      }

      const subTime = String(resp.lastSubmittedTime || resp.createTime || new Date().toISOString());
      if (matchedUser) {
        if (!submittedStudentIds.has(matchedUser.id)) {
          submittedStudentIds.add(matchedUser.id);
          matchedStudents++;
        }
        markAttemptStmt.run(subTime, matchedUser.id, examSessionId);
      }

      if (canWriteScores) {
        const scoreEmail = email || matchedUser?.google_email || matchedUser?.email || matchedUser?.nisn || resp.responseId || '';
        const rawScoreVal = (resp.totalScore !== null && resp.totalScore !== undefined && !Number.isNaN(Number(resp.totalScore)))
          ? Number(resp.totalScore)
          : 0;
        if (scoreEmail) {
          this.saveScore({
            exam_session_id: examSessionId,
            student_id: matchedUser ? matchedUser.id : null,
            student_email: scoreEmail,
            score_raw: rawScoreVal,
            score_max: exam.score_max || 100,
            submission_time: subTime,
            source: 'gform',
            status: exam.score_status || 'draft',
          });
          updatedScores++;
        }
      }
    }

    return {
      success: true,
      totalResponses: Array.isArray(responses) ? responses.length : 0,
      matchedStudents,
      updatedScores,
      submittedStudentIds: [...submittedStudentIds],
      scores: canWriteScores ? this.getScores(examSessionId) : undefined,
    };
  },

  // ── Google Sheets API v4 (Fase 3): Susun Tabel Rekap Lengkap untuk Push ──
  buildExamRecapSheetRows(examSessionId) {
    const exam = this.getExamSessionById(examSessionId);
    if (!exam) return { success: false, error: 'Sesi ujian tidak ditemukan.' };

    const allStudents = this.getUsers()
      .filter((u) => u.role === 'student')
      .filter((u) => !exam.grade_level || Number(exam.grade_level) === 0 || Number(u.tingkat) === Number(exam.grade_level))
      .sort((a, b) => String(a.kelas || '').localeCompare(String(b.kelas || '')) || String(a.nama || '').localeCompare(String(b.nama || '')));

    const attempts = this.getAttempts().filter((a) => a.exam_session_id === examSessionId);
    const attdList = this.getAttendance(examSessionId);
    const scoreList = this.getScores(examSessionId);

    const attemptByStudent = new Map(attempts.map((a) => [a.student_id, a]));
    const attdByStudent = new Map(attdList.map((a) => [a.student_id, a]));
    const scoreByStudent = new Map();
    const scoreByEmail = new Map();
    for (const sc of scoreList) {
      if (sc.student_id) scoreByStudent.set(sc.student_id, sc);
      if (sc.student_email) scoreByEmail.set(String(sc.student_email).trim().toLowerCase(), sc);
    }

    const header = [
      'No',
      'No. Ujian',
      'NISN',
      'Nama Peserta',
      'Kelas',
      'Ruang',
      'Presensi',
      'Status Ujian',
      'Submit GForm',
      'Waktu Mulai',
      'Waktu Selesai',
      'Durasi (Menit)',
      'Pelanggaran',
      'Skor Mentah',
      'Nilai Akhir',
    ];

    const rows = [header];
    allStudents.forEach((st, idx) => {
      const att = attemptByStudent.get(st.id);
      const attd = attdByStudent.get(st.id);
      const sc = scoreByStudent.get(st.id)
        || (st.google_email ? scoreByEmail.get(String(st.google_email).trim().toLowerCase()) : null)
        || (st.email ? scoreByEmail.get(String(st.email).trim().toLowerCase()) : null);

      const durMin = att && att.time_spent_seconds ? Math.round((Number(att.time_spent_seconds) / 60) * 10) / 10 : 0;
      // Prefix apostrof untuk No. Ujian & NISN agar Google Sheets mempertahankan leading-zero (USER_ENTERED)
      const safeNoUjian = st.nomor_ujian ? `'${st.nomor_ujian}` : '';
      const safeNisn = st.nisn ? `'${st.nisn}` : '';

      rows.push([
        idx + 1,
        safeNoUjian,
        safeNisn,
        st.nama || '',
        st.kelas || '',
        st.ruang || '',
        attd?.status || (att?.status === 'COMPLETED' ? 'HADIR' : 'BELUM'),
        att?.status || 'NOT_STARTED',
        att?.gform_submitted ? 'YA' : '-',
        att?.started_at || '',
        att?.completed_at || '',
        durMin,
        att?.violation_count || 0,
        sc !== undefined && sc !== null ? Number(sc.score_raw || 0) : '',
        sc !== undefined && sc !== null ? Number(sc.score_final || 0) : '',
      ]);
    });

    return {
      success: true,
      exam,
      defaultSheetTitle: `Rekap_${(exam.subject || exam.title || 'Ujian').slice(0, 40)}`,
      rows,
    };
  },

  // ── Autentikasi Sesi & Sanitasi Berbasis Peran (Step 2 Security Hardening) ──
  createAuthSession(userId) {
    if (!userId) return '';
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const nowSec = Math.floor(Date.now() / 1000);
    const expiresAt = nowSec + 12 * 3600;
    try {
      db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(nowSec);
      db.prepare('INSERT OR REPLACE INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(tokenHash, String(userId), expiresAt);
    } catch { }
    return rawToken;
  },

  resolveAuthSession(rawToken) {
    const clean = String(rawToken || '').trim();
    if (!clean) return null;
    try {
      const tokenHash = crypto.createHash('sha256').update(clean).digest('hex');
      const nowSec = Math.floor(Date.now() / 1000);
      const row = db.prepare('SELECT user_id, expires_at FROM auth_sessions WHERE token_hash = ? AND expires_at > ? LIMIT 1').get(tokenHash, nowSec);
      if (!row || !row.user_id) return null;
      const user = this.getUserById(row.user_id);
      if (!user || !user.is_active) return null;
      return { userId: user.id, role: user.role, user };
    } catch {
      return null;
    }
  },

  revokeAuthSession(rawToken) {
    const clean = String(rawToken || '').trim();
    if (!clean) return true;
    try {
      const tokenHash = crypto.createHash('sha256').update(clean).digest('hex');
      db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash);
    } catch { }
    return true;
  },

  sanitizeUserForCaller(user, callerRole = null) {
    if (!user) return null;
    if (callerRole === 'admin' || callerRole === 'proctor') {
      return user;
    }
    return {
      ...user,
      password: '',
      login_token: '',
    };
  },

  authenticateCredentials(username, password, deviceId = '') {
    const trimmed = String(username || '').trim();
    const rawPass = String(password || '');
    if (!trimmed || !rawPass) {
      return { ok: false, statusCode: 400, error: 'Nama pengguna dan kata sandi wajib diisi.' };
    }
    const row = db.prepare(
      "SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR (role = 'student' AND ? <> '' AND (nisn = ? OR nomor_ujian = ?)) ORDER BY LOWER(username) = LOWER(?) DESC LIMIT 1"
    ).get(trimmed, trimmed, trimmed, trimmed, trimmed);
    const user = rowToUser(row);
    if (!user) {
      return { ok: false, statusCode: 401, error: 'Nama pengguna atau password salah.' };
    }
    const expectedPw = user.password || (user.role === 'admin' ? 'admin' : user.role === 'proctor' ? 'proktor' : (user.nis || user.nisn || '123456'));
    if (rawPass !== String(expectedPw)) {
      return { ok: false, statusCode: 401, error: 'Nama pengguna atau password salah.' };
    }
    if (!user.is_active) {
      return { ok: false, statusCode: 403, error: 'Akun Anda dinonaktifkan oleh pihak sekolah. Hubungi proctor/admin.' };
    }
    if (user.role === 'student' && !user.is_verified) {
      return { ok: false, statusCode: 403, error: 'Akun Anda belum diverifikasi oleh panitia ujian sekolah.' };
    }

    const inst = this.getInstitution() || {};
    const cleanDeviceId = String(deviceId || '').trim();
    if (user.role === 'student' && inst.lock_device_enabled !== false && cleanDeviceId) {
      if (user.active_device_id && user.active_device_id !== cleanDeviceId) {
        return {
          ok: false,
          statusCode: 403,
          code: 'DEVICE_LOCKED',
          error: `Akun terkunci di perangkat lain (${user.active_device_id}). Sesuai kebijakan sekolah, akun Anda terikat pada 1 perangkat. Silakan temui pengawas ujian untuk "Reset Login Perangkat".`,
        };
      }
    }

    const token = this.createAuthSession(user.id);
    return {
      ok: true,
      success: true,
      statusCode: 200,
      token,
      role: user.role,
      user: this.sanitizeUserForCaller(user, user.role),
    };
  },

  authenticateQrToken(loginToken, deviceId = '') {
    const cleanToken = String(loginToken || '').trim();
    if (!cleanToken) {
      return { ok: false, statusCode: 400, error: 'Token QR Code tidak valid.' };
    }
    const row = db.prepare("SELECT * FROM users WHERE login_token = ? AND role = 'student' LIMIT 1").get(cleanToken);
    const user = rowToUser(row);
    if (!user) {
      return { ok: false, statusCode: 401, error: 'QR Code / Token kartu ujian tidak dikenali oleh sistem.' };
    }
    if (!user.is_active) {
      return { ok: false, statusCode: 403, error: 'Akun peserta Anda dinonaktifkan oleh pihak sekolah.' };
    }
    if (!user.is_verified) {
      return { ok: false, statusCode: 403, error: 'Akun peserta Anda belum diverifikasi oleh panitia ujian sekolah.' };
    }
    const inst = this.getInstitution() || {};
    const cleanDeviceId = String(deviceId || '').trim();
    if (inst.lock_device_enabled !== false && cleanDeviceId) {
      if (user.active_device_id && user.active_device_id !== cleanDeviceId) {
        return {
          ok: false,
          statusCode: 403,
          code: 'DEVICE_LOCKED',
          error: `Akun terkunci di perangkat lain (${user.active_device_id}). Silakan lapor pengawas ujian untuk "Reset Login Perangkat".`,
        };
      }
    }
    const token = this.createAuthSession(user.id);
    return {
      ok: true,
      success: true,
      statusCode: 200,
      token,
      role: user.role,
      user: this.sanitizeUserForCaller(user, user.role),
    };
  },

  changeStudentPasswordServer(studentId, oldPassword, newPassword) {
    const user = this.getUserById(studentId);
    if (!user || user.role !== 'student') {
      return { success: false, statusCode: 404, message: 'Data peserta tidak ditemukan.' };
    }
    const expected = String(user.password || user.nis || user.nisn || '123456');
    if (String(oldPassword || '') !== expected) {
      return { success: false, statusCode: 400, message: 'Kata sandi saat ini tidak cocok. Silakan periksa kembali.' };
    }
    const cleanNew = String(newPassword || '').trim();
    if (cleanNew.length < 6) {
      return { success: false, statusCode: 400, message: 'Kata sandi baru minimal 6 karakter.' };
    }
    const nowIso = new Date().toISOString();
    db.prepare('UPDATE users SET password = ?, updated_at = ? WHERE id = ?').run(cleanNew, nowIso, studentId);
    const updated = this.getUserById(studentId);
    return {
      success: true,
      statusCode: 200,
      message: 'Kata sandi berhasil diperbarui.',
      user: this.sanitizeUserForCaller(updated, 'student'),
    };
  },

  // ── Migrate dari .examguard-db.json (one-time) ────────────────────────────
  migrateFromJsonFile(jsonPath) {
    if (!fs.existsSync(jsonPath)) return { success: false, message: 'File JSON tidak ditemukan.' };
    try {
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      this.restoreAllData({
        institution:         raw.institution,
        berita_acara_config: raw.beritaAcaraConfig,
        app_mode_config:     raw.appModeConfig,
        users:               raw.users,
        exam_sessions:       raw.examSessions,
        student_attempts:    raw.attempts,
        exam_attendance:     raw.attendance,
        system_error_logs:   raw.systemErrorLogs,
      });
      return { success: true, message: 'Migrasi dari JSON berhasil.' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  },
};

// ─── WebSocket Broadcast ─────────────────────────────────────────────────────
let wssRef = null;
function setWss(wss) { wssRef = wss; }

function broadcast(event, data) {
  if (!wssRef) return;
  const msg = JSON.stringify({ event, data, timestamp: Date.now() });
  wssRef.clients.forEach(client => {
    if (client.readyState === 1) { // OPEN
      try { client.send(msg); } catch {}
    }
  });
}

module.exports = { db, dbApi, setWss, broadcast, generateUUID, setCustomGoogleVerifier };

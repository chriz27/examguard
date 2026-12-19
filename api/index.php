<?php
/**
 * ExamGuard Enterprise SQLite REST API Bridge (PHP PDO)
 * File: api/index.php
 * 
 * Pengembang: Fandi dari Jawa tech
 * Versi     : 1.0 (Production Ready)
 * 
 * Jembatan database enterprise untuk shared hosting cPanel & Apache/Nginx.
 * Mengakses SQLite langsung via PHP PDO tanpa dependensi library eksternal.
 */

// 1. Matikan error display langsung di response (Cegah info disclosure), log ke error server
ini_set('display_errors', 0);
ini_set('log_errors', 1);
error_reporting(E_ALL);

// 2. Enterprise Security & CORS Headers
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Auth-Token');

// Preflight CORS handler
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// 3. Resolusi Path Database SQLite (mendukung EXAMGUARD_DB_PATH untuk pengujian terisolasi)
$envDbPath = getenv('EXAMGUARD_DB_PATH');
if ($envDbPath !== false && trim($envDbPath) !== '') {
    $dbPath = trim($envDbPath);
} else {
    $dbPaths = [
        __DIR__ . '/../../examguard.db',
        __DIR__ . '/../examguard.db',
        __DIR__ . '/examguard.db',
        dirname($_SERVER['DOCUMENT_ROOT']) . '/examguard.db',
        $_SERVER['DOCUMENT_ROOT'] . '/examguard.db'
    ];

    $dbPath = null;
    foreach ($dbPaths as $path) {
        if (file_exists($path)) {
            $dbPath = realpath($path);
            break;
        }
    }

    if (!$dbPath) {
        // Jika belum ada, gunakan lokasi default di folder induk atau direktori saat ini
        $defaultCandidate = dirname(__DIR__) . '/examguard.db';
        if (!is_writable(dirname($defaultCandidate))) {
            $defaultCandidate = __DIR__ . '/examguard.db';
        }
        $dbPath = $defaultCandidate;
    }
}

try {
    $pdo = new PDO('sqlite:' . $dbPath);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    // Optimasi Konkurensi & Integritas SQLite
    $pdo->exec('PRAGMA foreign_keys = ON;');
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA synchronous = NORMAL;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Gagal membuka database SQLite: ' . $e->getMessage()]);
    exit;
}

// 4. Inisialisasi Skema Tabel Otomatis Jika Belum Ada
function initDatabaseSchema(PDO $pdo) {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS institution (
            id TEXT PRIMARY KEY DEFAULT 'singleton',
            name TEXT NOT NULL DEFAULT 'Institusi Pendidikan',
            npsn TEXT NOT NULL DEFAULT '00000000',
            logo_url TEXT,
            education_level TEXT NOT NULL DEFAULT 'SMA',
            allowed_grades TEXT NOT NULL DEFAULT '[10,11,12]',
            idle_timeout_minutes INTEGER NOT NULL DEFAULT 30,
            gps_enabled INTEGER NOT NULL DEFAULT 1,
            center_lat REAL NOT NULL DEFAULT -6.2088,
            center_lng REAL NOT NULL DEFAULT 106.8456,
            max_radius_meters INTEGER NOT NULL DEFAULT 200,
            gmaps_url TEXT DEFAULT 'https://maps.google.com/?q=-6.2088,106.8456',
            auth_method TEXT NOT NULL DEFAULT 'CREDENTIALS_ONLY' CHECK(auth_method IN ('SSO_ONLY','CREDENTIALS_ONLY','BOTH')),
            google_oauth_enabled INTEGER NOT NULL DEFAULT 0,
            google_client_id TEXT DEFAULT '',
            google_client_secret TEXT DEFAULT '',
            recaptcha_enabled INTEGER NOT NULL DEFAULT 0,
            recaptcha_site_key TEXT DEFAULT '',
            recaptcha_secret_key TEXT DEFAULT '',
            recaptcha_version TEXT NOT NULL DEFAULT 'v2' CHECK(recaptcha_version IN ('v2','v3')),
            finish_token_lead_minutes INTEGER NOT NULL DEFAULT 10,
            browser_permissions TEXT NOT NULL DEFAULT '{}',
            google_oauth_verified INTEGER NOT NULL DEFAULT 0,
            google_oauth_verified_email TEXT DEFAULT '',
            google_oauth_verified_at TEXT DEFAULT '',
            lock_device_enabled INTEGER NOT NULL DEFAULT 1,
            ngrok_authtoken TEXT DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            nama TEXT NOT NULL,
            email TEXT NOT NULL DEFAULT '',
            role TEXT NOT NULL CHECK(role IN ('admin','proctor','student')),
            nisn TEXT NOT NULL DEFAULT '',
            nis TEXT NOT NULL DEFAULT '',
            nomor_ujian TEXT NOT NULL DEFAULT '',
            jenis_kelamin TEXT NOT NULL DEFAULT 'L' CHECK(jenis_kelamin IN ('L','P','')),
            agama TEXT NOT NULL DEFAULT 'Islam',
            kelas TEXT NOT NULL DEFAULT '',
            tingkat INTEGER NOT NULL DEFAULT 0,
            ruang TEXT NOT NULL DEFAULT 'Ruang 01',
            is_active INTEGER NOT NULL DEFAULT 1,
            is_verified INTEGER NOT NULL DEFAULT 1,
            google_linked INTEGER NOT NULL DEFAULT 0,
            google_id TEXT,
            google_email TEXT,
            google_linked_at TEXT,
            active_device_id TEXT,
            login_token TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS exam_sessions (
            id TEXT PRIMARY KEY,
            subject TEXT NOT NULL DEFAULT 'Mata Pelajaran Umum',
            title TEXT NOT NULL,
            session_group TEXT NOT NULL DEFAULT 'Asesmen Tengah Semester (ATS)',
            description TEXT NOT NULL DEFAULT '',
            grade_level INTEGER NOT NULL DEFAULT 12,
            is_active INTEGER NOT NULL DEFAULT 1,
            is_archived INTEGER NOT NULL DEFAULT 0,
            gform_base_url TEXT NOT NULL DEFAULT '',
            respon_base_url TEXT NOT NULL DEFAULT '',
            exam_token TEXT NOT NULL DEFAULT '',
            finish_token TEXT NOT NULL DEFAULT '',
            start_time TEXT NOT NULL DEFAULT '',
            end_time TEXT NOT NULL DEFAULT '',
            duration_minutes INTEGER NOT NULL DEFAULT 60,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS student_attempts (
            id TEXT PRIMARY KEY,
            student_id TEXT NOT NULL,
            student_name TEXT NOT NULL DEFAULT '',
            student_nisn TEXT NOT NULL DEFAULT '',
            student_kelas TEXT NOT NULL DEFAULT '',
            student_tingkat INTEGER NOT NULL DEFAULT 0,
            exam_session_id TEXT NOT NULL,
            exam_title TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK(status IN ('IN_PROGRESS','COMPLETED','LOCKED','RESET_BY_PROCTOR','UNLOCKED')),
            violation_count INTEGER NOT NULL DEFAULT 0,
            time_spent_seconds INTEGER NOT NULL DEFAULT 0,
            last_violation_reason TEXT NOT NULL DEFAULT '',
            ping_latency_ms INTEGER,
            last_ping_at TEXT,
            started_at TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at TEXT,
            reset_at TEXT,
            unlocked_at TEXT,
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            is_proctor_action INTEGER NOT NULL DEFAULT 0,
            is_reset_violations INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (exam_session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE
        );

        CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_unique ON student_attempts(student_id, exam_session_id);
        CREATE INDEX IF NOT EXISTS idx_attempts_student ON student_attempts(student_id);
        CREATE INDEX IF NOT EXISTS idx_attempts_exam ON student_attempts(exam_session_id);
        CREATE INDEX IF NOT EXISTS idx_attempts_status ON student_attempts(status);
        CREATE INDEX IF NOT EXISTS idx_attempts_updated ON student_attempts(updated_at DESC);

        CREATE TABLE IF NOT EXISTS exam_attendance (
            id TEXT PRIMARY KEY,
            exam_session_id TEXT NOT NULL,
            student_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'HADIR' CHECK(status IN ('HADIR','SAKIT','IZIN','ALPHA','DISPENSASI')),
            keterangan TEXT NOT NULL DEFAULT '',
            updated_by TEXT NOT NULL DEFAULT 'Proktor',
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (exam_session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
            UNIQUE(exam_session_id, student_id)
        );
        CREATE INDEX IF NOT EXISTS idx_attendance_session ON exam_attendance(exam_session_id);
        CREATE INDEX IF NOT EXISTS idx_attendance_student ON exam_attendance(student_id);

        CREATE TABLE IF NOT EXISTS berita_acara_config (
            id TEXT PRIMARY KEY DEFAULT 'singleton',
            instansi_pusat TEXT NOT NULL DEFAULT '',
            alamat TEXT NOT NULL DEFAULT '',
            kepala_sekolah_nama TEXT NOT NULL DEFAULT '',
            kepala_sekolah_nip TEXT NOT NULL DEFAULT '',
            proktor_nama TEXT NOT NULL DEFAULT '',
            proktor_nip TEXT NOT NULL DEFAULT '',
            pengawas_nama TEXT NOT NULL DEFAULT '',
            pengawas_nip TEXT NOT NULL DEFAULT '',
            catatan_pelaksanaan TEXT NOT NULL DEFAULT 'Pelaksanaan ujian berlangsung dengan tertib, aman, dan terkendali sesuai tata tertib yang berlaku.',
            paper_size TEXT NOT NULL DEFAULT 'A4' CHECK(paper_size IN ('A4','F4','LETTER')),
            margin_preset TEXT NOT NULL DEFAULT 'standard',
            margin_top INTEGER NOT NULL DEFAULT 15,
            margin_right INTEGER NOT NULL DEFAULT 15,
            margin_bottom INTEGER NOT NULL DEFAULT 15,
            margin_left INTEGER NOT NULL DEFAULT 15,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS app_mode_config (
            id TEXT PRIMARY KEY DEFAULT 'singleton',
            app_mode TEXT NOT NULL DEFAULT 'production' CHECK(app_mode IN ('production','simulation')),
            bypass_gps INTEGER NOT NULL DEFAULT 0,
            bypass_media INTEGER NOT NULL DEFAULT 0,
            bypass_audio INTEGER NOT NULL DEFAULT 0,
            bypass_notifications INTEGER NOT NULL DEFAULT 0,
            bypass_fullscreen INTEGER NOT NULL DEFAULT 0,
            bypass_cookies_check INTEGER NOT NULL DEFAULT 0,
            bypass_google_sso INTEGER NOT NULL DEFAULT 0,
            mock_gps_lat REAL,
            mock_gps_lng REAL,
            signature TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS system_error_logs (
            id TEXT PRIMARY KEY,
            timestamp TEXT NOT NULL DEFAULT (datetime('now')),
            source TEXT NOT NULL DEFAULT 'Sistem',
            level TEXT NOT NULL DEFAULT 'error' CHECK(level IN ('error','warning','info')),
            message TEXT NOT NULL DEFAULT '',
            details TEXT NOT NULL DEFAULT '',
            solution TEXT NOT NULL DEFAULT '',
            user_agent TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS active_broadcast (
            id TEXT PRIMARY KEY DEFAULT 'singleton',
            message TEXT NOT NULL DEFAULT '',
            scheduled_at TEXT DEFAULT NULL,
            broadcast_id TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS admin_bypass_pin (
            id TEXT PRIMARY KEY DEFAULT 'singleton',
            current_pin TEXT NOT NULL DEFAULT '000000',
            generated_at TEXT NOT NULL DEFAULT (datetime('now')),
            expires_at TEXT NOT NULL DEFAULT (datetime('now', '+10 minutes')),
            usage_count INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS exam_scores (
            id TEXT PRIMARY KEY,
            exam_session_id TEXT NOT NULL,
            student_id TEXT,
            student_email TEXT NOT NULL DEFAULT '',
            score_raw REAL DEFAULT 0,
            score_max REAL DEFAULT 100,
            score_final REAL DEFAULT 0,
            submission_time TEXT DEFAULT '',
            source TEXT NOT NULL DEFAULT 'gform' CHECK(source IN ('gform','manual','import')),
            status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','locked_hidden','locked_published')),
            pulled_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (exam_session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
            FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_unique ON exam_scores(exam_session_id, student_email);
        CREATE INDEX IF NOT EXISTS idx_scores_session ON exam_scores(exam_session_id);
        CREATE INDEX IF NOT EXISTS idx_scores_student ON exam_scores(student_id);
    ");

    // Pastikan singleton configs memiliki row awal
    $inst = $pdo->query("SELECT id FROM institution WHERE id = 'singleton'")->fetch();
    if (!$inst) {
        $pdo->exec("INSERT INTO institution (id, name, npsn) VALUES ('singleton', 'Institusi Pendidikan ExamGuard', '20104829')");
    }

    $appMode = $pdo->query("SELECT id FROM app_mode_config WHERE id = 'singleton'")->fetch();
    if (!$appMode) {
        $pdo->exec("INSERT INTO app_mode_config (id, app_mode) VALUES ('singleton', 'production')");
    }

    $beritaAcara = $pdo->query("SELECT id FROM berita_acara_config WHERE id = 'singleton'")->fetch();
    if (!$beritaAcara) {
        $pdo->exec("INSERT INTO berita_acara_config (id) VALUES ('singleton')");
    }

    $bcast = $pdo->query("SELECT id FROM active_broadcast WHERE id = 'singleton'")->fetch();
    if (!$bcast) {
        $pdo->exec("INSERT INTO active_broadcast (id, message, broadcast_id) VALUES ('singleton', '', '')");
    }

    try {
        $pdo->exec("ALTER TABLE institution ADD COLUMN ngrok_authtoken TEXT DEFAULT ''");
    } catch (Exception $e) {}

    // Migration v1.4
    try {
        $pdo->exec("ALTER TABLE institution ADD COLUMN google_sheets_api_key TEXT DEFAULT ''");
    } catch (Exception $e) {}
    // Migration Google Service Account (Forms API v1 & Sheets API v4)
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_sa_project_id TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_sa_client_email TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_sa_private_key TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_sa_enabled INTEGER NOT NULL DEFAULT 0"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_sa_verified INTEGER NOT NULL DEFAULT 0"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_sa_verified_at TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN google_oauth_verified_origin TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN recaptcha_verified_origin TEXT DEFAULT ''"); } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE institution ADD COLUMN max_violations INTEGER NOT NULL DEFAULT 3");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN score_max REAL NOT NULL DEFAULT 100");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN score_weight REAL NOT NULL DEFAULT 100");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN score_formula TEXT NOT NULL DEFAULT 'linear'");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN score_status TEXT NOT NULL DEFAULT 'draft'");
    } catch (Exception $e) {}

    // Migration Stage 2: attempt_revision & riwayat penyelesaian
    try {
        $pdo->exec("ALTER TABLE student_attempts ADD COLUMN attempt_revision INTEGER NOT NULL DEFAULT 1");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE student_attempts ADD COLUMN completion_count INTEGER NOT NULL DEFAULT 0");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE student_attempts ADD COLUMN last_completed_at TEXT");
    } catch (Exception $e) {}
    // Migration Fase 2 Google Forms API v1
    try { $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN gform_api_id TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN require_gform_submit_verify INTEGER NOT NULL DEFAULT 0"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN valid_question_count INTEGER NOT NULL DEFAULT 0"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE student_attempts ADD COLUMN gform_submitted INTEGER NOT NULL DEFAULT 0"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE student_attempts ADD COLUMN gform_submitted_at TEXT DEFAULT ''"); } catch (Exception $e) {}

    // Migration Stage 3: auto_show_start_token & override finish_token_lead_minutes per soal
    try {
        $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN auto_show_start_token INTEGER NOT NULL DEFAULT 1");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE exam_sessions ADD COLUMN finish_token_lead_minutes INTEGER DEFAULT NULL");
    } catch (Exception $e) {}

    // Migration Stage 4: student_idle_timeout_minutes & tabel user_presence
    try {
        $pdo->exec("ALTER TABLE institution ADD COLUMN student_idle_timeout_minutes INTEGER NOT NULL DEFAULT 15");
    } catch (Exception $e) {}
    // Migration Google Cloud Fraud Defense: project_id & file verifikasi domain
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN recaptcha_project_id TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN recaptcha_verify_filename TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN recaptcha_verify_content TEXT DEFAULT ''"); } catch (Exception $e) {}
    // Migration Pengumuman Login Peserta (default OFF + teks standar maks 150 karakter)
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN login_announcement_enabled INTEGER NOT NULL DEFAULT 0"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE institution ADD COLUMN login_announcement_text TEXT NOT NULL DEFAULT 'Pastikan gunakan aplikasi browser resmi dari playstore atau app store dan jangan gunakan atau non-aktifkan VPN.'"); } catch (Exception $e) {}
    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS user_presence (
                session_key TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                current_view TEXT NOT NULL DEFAULT 'portal',
                exam_session_id TEXT DEFAULT NULL,
                last_heartbeat_at INTEGER NOT NULL,
                last_activity_at INTEGER NOT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE INDEX IF NOT EXISTS idx_presence_user ON user_presence(user_id);
            CREATE INDEX IF NOT EXISTS idx_presence_hb ON user_presence(last_heartbeat_at);
        ");
    } catch (Exception $e) {}

    // Default admin jika tabel user kosong
    $userCount = $pdo->query("SELECT count(*) as cnt FROM users")->fetch()['cnt'];
    if ($userCount == 0) {
        $stmt = $pdo->prepare("INSERT INTO users (id, username, password, nama, email, role, is_active, is_verified) VALUES (?, ?, ?, ?, ?, ?, 1, 1)");
        $stmt->execute(['admin-1', 'admin', 'admin123', 'Super Admin ExamGuard', 'admin@examguard.local', 'admin']);
        $stmt->execute(['proktor-1', 'proktor', 'proktor', 'Proktor Utama', 'proktor@examguard.local', 'proctor']);
    }

    // Auto-repair proktor role & account jika belum ada atau role salah ('proktor' -> 'proctor')
    try {
        $pUser = $pdo->query("SELECT id, role FROM users WHERE username = 'proktor'")->fetch();
        if (!$pUser) {
            $pStmt = $pdo->prepare("INSERT INTO users (id, username, password, nama, email, role, is_active, is_verified) VALUES (?, ?, ?, ?, ?, ?, 1, 1)");
            $pStmt->execute(['proktor-1', 'proktor', 'proktor', 'Proktor Utama', 'proktor@examguard.local', 'proctor']);
        } else if ($pUser['role'] !== 'proctor') {
            $pdo->exec("UPDATE users SET role = 'proctor' WHERE username = 'proktor'");
        }
    } catch (Exception $e) {
    }
}

initDatabaseSchema($pdo);

// 5. Helpers Format Data
function intToBool($val) {
    return (bool)($val == 1 || $val === true || $val === '1');
}

function parseJsonArray($val, $fallback = []) {
    if (empty($val)) return $fallback;
    $res = json_decode($val, true);
    return is_array($res) ? $res : $fallback;
}

function rowToInstitution($r) {
    if (!$r) return null;
    return [
        'id' => $r['id'],
        'name' => $r['name'],
        'npsn' => $r['npsn'],
        'logo_url' => $r['logo_url'],
        'education_level' => $r['education_level'],
        'allowed_grades' => parseJsonArray($r['allowed_grades'], [10, 11, 12]),
        'idle_timeout_minutes' => (isset($r['idle_timeout_minutes']) && $r['idle_timeout_minutes'] !== '') ? max(1, (int)$r['idle_timeout_minutes']) : 30,
        'student_idle_timeout_minutes' => (isset($r['student_idle_timeout_minutes']) && $r['student_idle_timeout_minutes'] !== '') ? max(1, (int)$r['student_idle_timeout_minutes']) : 15,
        'gps_enabled' => intToBool($r['gps_enabled']),
        'center_lat' => (float)$r['center_lat'],
        'center_lng' => (float)$r['center_lng'],
        'max_radius_meters' => (int)$r['max_radius_meters'],
        'gmaps_url' => $r['gmaps_url'],
        'auth_method' => $r['auth_method'],
        'google_oauth_enabled' => intToBool($r['google_oauth_enabled']),
        'google_client_id' => $r['google_client_id'] ?? '',
        'google_client_secret' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? ($r['google_client_secret'] ?? '') : '',
        'recaptcha_enabled' => intToBool($r['recaptcha_enabled']),
        'recaptcha_site_key' => $r['recaptcha_site_key'] ?? '',
        'recaptcha_secret_key' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? ($r['recaptcha_secret_key'] ?? '') : '',
        'recaptcha_version' => $r['recaptcha_version'] ?? 'v2',
        'finish_token_lead_minutes' => (isset($r['finish_token_lead_minutes']) && $r['finish_token_lead_minutes'] !== '') ? max(0, (int)$r['finish_token_lead_minutes']) : 10,
        'browser_permissions' => parseJsonArray($r['browser_permissions'], []),
        'google_oauth_verified' => intToBool($r['google_oauth_verified'] ?? 0),
        'google_oauth_verified_email' => $r['google_oauth_verified_email'] ?? '',
        'google_oauth_verified_at' => $r['google_oauth_verified_at'] ?? '',
        'google_oauth_verified_origin' => $r['google_oauth_verified_origin'] ?? '',
        'recaptcha_verified_origin' => $r['recaptcha_verified_origin'] ?? '',
        'lock_device_enabled' => intToBool($r['lock_device_enabled'] ?? 1),
        'ngrok_authtoken' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? ($r['ngrok_authtoken'] ?? '') : '',
        'google_sheets_api_key' => '',
        'google_sa_project_id' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? ($r['google_sa_project_id'] ?? '') : '',
        'google_sa_client_email' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? ($r['google_sa_client_email'] ?? '') : '',
        'google_sa_has_key' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? (!empty(trim((string)($r['google_sa_private_key'] ?? '')))) : false,
        'google_sa_enabled' => intToBool($r['google_sa_enabled'] ?? 0),
        'google_sa_verified' => intToBool($r['google_sa_verified'] ?? 0),
        'google_sa_verified_at' => (($GLOBALS['callerRole'] ?? null) === 'admin') ? ($r['google_sa_verified_at'] ?? '') : '',
        'recaptcha_project_id' => $r['recaptcha_project_id'] ?? '',
        'recaptcha_verify_filename' => $r['recaptcha_verify_filename'] ?? '',
        'recaptcha_verify_content' => $r['recaptcha_verify_content'] ?? '',
        'login_announcement_enabled' => intToBool($r['login_announcement_enabled'] ?? 0),
        'login_announcement_text' => array_key_exists('login_announcement_text', $r) && $r['login_announcement_text'] !== null
            ? (string)$r['login_announcement_text']
            : 'Pastikan gunakan aplikasi browser resmi dari playstore atau app store dan jangan gunakan atau non-aktifkan VPN.',
        'max_violations' => (int)($r['max_violations'] ?? 3),
        'updated_at' => $r['updated_at']
    ];
}

function rowToUser($r) {
    if (!$r) return null;
    return [
        'id' => $r['id'],
        'username' => $r['username'],
        'password' => $r['role'] === 'student' ? $r['password'] : '',
        'nama' => $r['nama'],
        'email' => $r['email'] ?? '',
        'role' => $r['role'],
        'nisn' => $r['nisn'] ?? '',
        'nis' => $r['nis'] ?? '',
        'nomor_ujian' => $r['nomor_ujian'] ?? '',
        'jenis_kelamin' => $r['jenis_kelamin'] ?? 'L',
        'agama' => $r['agama'] ?? 'Islam',
        'kelas' => $r['kelas'] ?? '',
        'tingkat' => (int)($r['tingkat'] ?? 0),
        'ruang' => $r['ruang'] ?? 'Ruang 01',
        'is_active' => intToBool($r['is_active']),
        'is_verified' => intToBool($r['is_verified']),
        'google_linked' => intToBool($r['google_linked']),
        'google_id' => $r['google_id'] ?? null,
        'google_email' => $r['google_email'] ?? null,
        'google_linked_at' => $r['google_linked_at'] ?? null,
        'active_device_id' => $r['active_device_id'] ?? null,
        'login_token' => $r['login_token'] ?? '',
        'created_at' => $r['created_at'],
        'updated_at' => $r['updated_at']
    ];
}

function rowToExamSession($r) {
    if (!$r) return null;
    return [
        'id' => $r['id'],
        'subject' => $r['subject'],
        'title' => $r['title'],
        'session_group' => $r['session_group'],
        'description' => $r['description'] ?? '',
        'grade_level' => (int)$r['grade_level'],
        'is_active' => intToBool($r['is_active']),
        'is_archived' => intToBool($r['is_archived']),
        'gform_base_url' => $r['gform_base_url'] ?? '',
        'respon_base_url' => $r['respon_base_url'] ?? '',
        'gform_api_id' => $r['gform_api_id'] ?? '',
        'require_gform_submit_verify' => intToBool($r['require_gform_submit_verify'] ?? 0),
        'valid_question_count' => max(0, (int)($r['valid_question_count'] ?? 0)),
        'exam_token' => $r['exam_token'] ?? '',
        'finish_token' => $r['finish_token'] ?? '',
        'start_time' => $r['start_time'] ?? '',
        'end_time' => $r['end_time'] ?? '',
        'duration_minutes' => (int)($r['duration_minutes'] ?? 60),
        'auto_show_start_token' => !isset($r['auto_show_start_token']) || intToBool($r['auto_show_start_token']),
        'finish_token_lead_minutes' => (isset($r['finish_token_lead_minutes']) && $r['finish_token_lead_minutes'] !== '') ? max(0, (int)$r['finish_token_lead_minutes']) : null,
        'has_exam_token' => trim((string)($r['exam_token'] ?? '')) !== '',
        'has_finish_token' => trim((string)($r['finish_token'] ?? '')) !== '',
        'score_max' => (float)($r['score_max'] ?? 100),
        'score_weight' => (float)($r['score_weight'] ?? 100),
        'score_formula' => $r['score_formula'] ?? 'linear',
        'score_status' => $r['score_status'] ?? 'draft',
        'created_at' => $r['created_at'],
        'updated_at' => $r['updated_at']
    ];
}

function rowToScore($r) {
    if (!$r) return null;
    return [
        'id' => $r['id'],
        'exam_session_id' => $r['exam_session_id'],
        'student_id' => $r['student_id'] ?? null,
        'student_email' => $r['student_email'] ?? '',
        'score_raw' => (float)($r['score_raw'] ?? 0),
        'score_max' => (float)($r['score_max'] ?? 100),
        'score_final' => (float)($r['score_final'] ?? 0),
        'submission_time' => $r['submission_time'] ?? '',
        'source' => $r['source'] ?? 'gform',
        'status' => $r['status'] ?? 'draft',
        'pulled_at' => $r['pulled_at'] ?? '',
        'updated_at' => $r['updated_at'] ?? ''
    ];
}

function rowToAttempt($r) {
    if (!$r) return null;
    return [
        'id' => $r['id'],
        'student_id' => $r['student_id'],
        'student_name' => $r['student_name'] ?? '',
        'student_nisn' => $r['student_nisn'] ?? '',
        'student_kelas' => $r['student_kelas'] ?? '',
        'student_tingkat' => (int)($r['student_tingkat'] ?? 0),
        'exam_session_id' => $r['exam_session_id'],
        'exam_title' => $r['exam_title'] ?? '',
        'status' => $r['status'],
        'violation_count' => (int)($r['violation_count'] ?? 0),
        'time_spent_seconds' => (int)($r['time_spent_seconds'] ?? 0),
        'last_violation_reason' => $r['last_violation_reason'] ?? '',
        'ping_latency_ms' => $r['ping_latency_ms'] !== null ? (int)$r['ping_latency_ms'] : null,
        'last_ping_at' => $r['last_ping_at'],
        'started_at' => $r['started_at'],
        'completed_at' => $r['completed_at'],
        'reset_at' => $r['reset_at'],
        'unlocked_at' => $r['unlocked_at'],
        'updated_at' => $r['updated_at'],
        'is_proctor_action' => intToBool($r['is_proctor_action'] ?? 0),
        'is_reset_violations' => intToBool($r['is_reset_violations'] ?? 0),
        'attempt_revision' => (int)($r['attempt_revision'] ?? 1),
        'completion_count' => (int)($r['completion_count'] ?? 0),
        'last_completed_at' => $r['last_completed_at'] ?? null,
        'gform_submitted' => intToBool($r['gform_submitted'] ?? 0),
        'gform_submitted_at' => $r['gform_submitted_at'] ?? ''
    ];
}

function generateStudentLoginTokenPhp($seed = '') {
    $clean = preg_replace('/[^a-zA-Z0-9]/', '', (string)$seed);
    $s = strtoupper(substr($clean !== '' ? $clean : 'STD', -6));
    $r1 = strtoupper(bin2hex(random_bytes(4)));
    $r2 = strtoupper(bin2hex(random_bytes(4)));
    return "EGTOK-{$s}-{$r1}-{$r2}";
}

// Validasi peserta paritas 1:1 dengan server/participant-validation.cjs
function validateParticipantsPhp($list, $existing = []) {
    $fieldLabels = [
        'nama' => 'Nama Lengkap',
        'nisn' => 'NISN',
        'nis' => 'NIS',
        'nomor_ujian' => 'No. Ujian',
        'username' => 'Username',
        'email' => 'Email',
        'jenis_kelamin' => 'Jenis Kelamin',
    ];
    $errors = [];
    $validStudents = [];
    $invalidRows = [];
    $seen = [];
    $fields = ['nisn', 'nis', 'nomor_ujian', 'username'];
    $occupied = ['nisn' => [], 'nis' => [], 'nomor_ujian' => [], 'username' => []];
    $aliases = [];

    foreach ($existing as $user) {
        foreach ($fields as $f) {
            $k = strtolower(trim((string)($user[$f] ?? '')));
            if ($k !== '') $occupied[$f][$k] = $user;
        }
        foreach (['username', 'nisn', 'nomor_ujian'] as $f) {
            $k = strtolower(trim((string)($user[$f] ?? '')));
            if ($k !== '') $aliases[$k] = $user;
        }
    }

    if (!is_array($list) || count($list) === 0) {
        return [
            'isValid' => false,
            'errors' => [['rowNumber' => 0, 'field' => 'students', 'fieldLabel' => 'Daftar Peserta', 'description' => 'Daftar peserta kosong.']],
            'validStudents' => [],
            'total' => 0,
            'validCount' => 0,
            'invalidCount' => 0,
        ];
    }

    foreach (array_values($list) as $index => $input) {
        $row = is_array($input) ? $input : [];
        $rowNumber = (isset($row['rowNumber']) && is_int($row['rowNumber']) && $row['rowNumber'] > 0) ? $row['rowNumber'] : ($index + 1);

        $rawGender = strtoupper(trim((string)($row['jenis_kelamin'] ?? '')));
        $resolvedGender = $rawGender === '' ? 'L' : $rawGender;

        $nisn = trim((string)($row['nisn'] ?? ''));
        $nis = trim((string)($row['nis'] ?? ''));
        $rawNoUjian = trim((string)($row['nomor_ujian'] ?? ''));
        $nomorUjian = $rawNoUjian !== '' ? $rawNoUjian : $nisn;

        $normalized = array_merge($row, [
            'nama' => trim((string)($row['nama'] ?? '')),
            'nisn' => $nisn,
            'nis' => $nis,
            'nomor_ujian' => $nomorUjian,
            'username' => $nomorUjian,
            'email' => strtolower(trim((string)($row['email'] ?? ''))),
            'jenis_kelamin' => $resolvedGender,
            'agama' => trim((string)($row['agama'] ?? '')) !== '' ? trim((string)$row['agama']) : 'Islam',
            'kelas' => trim((string)($row['kelas'] ?? '')),
            'ruang' => trim((string)($row['ruang'] ?? '')) !== '' ? trim((string)$row['ruang']) : 'Ruang 01',
            'tingkat' => (isset($row['tingkat']) && trim((string)$row['tingkat']) !== '' && is_numeric($row['tingkat'])) ? (int)$row['tingkat'] : 0,
        ]);

        $before = count($errors);
        $fail = function ($field, $description, $conflictWith = '') use (&$errors, &$invalidRows, $index, $rowNumber, $normalized, $fieldLabels) {
            $invalidRows[$index] = true;
            $errors[] = [
                'rowNumber' => $rowNumber,
                'nama' => $normalized['nama'] !== '' ? $normalized['nama'] : '(Tanpa Nama)',
                'field' => $field,
                'fieldLabel' => $fieldLabels[$field] ?? $field,
                'value' => $normalized[$field] ?? '',
                'conflictWith' => $conflictWith,
                'description' => $description,
            ];
        };

        foreach (['nisn', 'nis', 'nomor_ujian'] as $f) {
            if (array_key_exists($f, $row) && $row[$f] !== null && !is_string($row[$f])) {
                $fail($f, ($fieldLabels[$f] ?? $f) . ' wajib berupa teks (string) agar angka berawalan nol tidak hilang.');
            }
        }

        foreach (['nama', 'nisn', 'nis'] as $f) {
            if ($normalized[$f] === '' || $normalized[$f] === '-') {
                $fail($f, ($fieldLabels[$f] ?? $f) . ' wajib diisi.', 'Kolom Kosong');
            }
        }

        if ($normalized['username'] === '') {
            $fail('username', 'Username login kosong (No. Ujian dan NISN tidak boleh sama-sama kosong).', 'Kolom Kosong');
        }

        if ($normalized['nomor_ujian'] !== '' && !preg_match('/^[A-Za-z0-9@.\/-]+$/', $normalized['nomor_ujian'])) {
            $fail('nomor_ujian', 'No. Ujian hanya boleh berisi huruf, angka, dan simbol - . / @ tanpa spasi.');
        }

        if ($normalized['email'] !== '' && !filter_var($normalized['email'], FILTER_VALIDATE_EMAIL)) {
            $fail('email', 'Format alamat email tidak valid.');
        }

        if ($rawGender !== '' && !in_array($rawGender, ['L', 'P'], true)) {
            $fail('jenis_kelamin', 'Jenis kelamin harus L atau P.');
        }

        foreach ($fields as $f) {
            $valKey = strtolower(trim((string)($normalized[$f] ?? '')));
            if ($valKey === '') continue;
            $identity = $f . ':' . $valKey;
            if (isset($seen[$identity])) {
                if ($seen[$identity]['index'] !== $index) {
                    $fail($f, ($fieldLabels[$f] ?? $f) . ' duplikat dengan baris ' . $seen[$identity]['rowNumber'] . '.', 'Baris ' . $seen[$identity]['rowNumber'] . ' dalam file');
                }
            } else {
                $seen[$identity] = ['index' => $index, 'rowNumber' => $rowNumber];
            }
            $conflict = ($f === 'nis') ? ($occupied[$f][$valKey] ?? null) : ($aliases[$valKey] ?? null);
            if ($conflict) {
                $ownerLabel = (!empty($conflict['role']) && $conflict['role'] !== 'student')
                    ? 'Akun staf "' . ($conflict['nama'] ?: $conflict['username']) . '" (' . $conflict['role'] . ')'
                    : 'Peserta "' . ($conflict['nama'] ?: ($conflict['username'] ?: 'akun lain')) . '"';
                $fail($f, ($fieldLabels[$f] ?? $f) . ' "' . $normalized[$f] . '" sudah digunakan oleh ' . $ownerLabel . '.', $ownerLabel);
            }
        }

        $loginKeys = array_unique(array_filter([
            strtolower($normalized['nisn']),
            strtolower($normalized['nomor_ujian']),
            strtolower($normalized['username']),
        ], fn($v) => $v !== ''));
        foreach ($loginKeys as $lk) {
            $identity = 'login:' . $lk;
            if (isset($seen[$identity]) && $seen[$identity]['index'] !== $index) {
                $fail('nomor_ujian', 'Identitas login bertabrakan dengan baris ' . $seen[$identity]['rowNumber'] . '.', 'Baris ' . $seen[$identity]['rowNumber'] . ' dalam file');
            } else {
                $seen[$identity] = ['index' => $index, 'rowNumber' => $rowNumber];
            }
        }

        if (count($errors) === $before) {
            $validStudents[] = $normalized;
        }
    }

    return [
        'isValid' => count($errors) === 0,
        'errors' => $errors,
        'validStudents' => $validStudents,
        'total' => count($list),
        'validCount' => count($validStudents),
        'invalidCount' => count($invalidRows),
    ];
}

function rowToAttendance($r) {
    if (!$r) return null;
    return [
        'id' => $r['id'],
        'exam_session_id' => $r['exam_session_id'],
        'student_id' => $r['student_id'],
        'status' => $r['status'],
        'keterangan' => $r['keterangan'] ?? '',
        'updated_by' => $r['updated_by'] ?? 'Proktor',
        'updated_at' => $r['updated_at']
    ];
}

// 6. Parsing Request & Router
$method = $_SERVER['REQUEST_METHOD'];
$rawUri = $_SERVER['REQUEST_URI'];

// Buang query string
$pathOnly = parse_url($rawUri, PHP_URL_PATH);

// Ekstrak endpoint relatif terhadap /api/db/ atau /api/
$endpoint = '';
if (isset($_GET['endpoint'])) {
    $endpoint = trim($_GET['endpoint'], '/');
} elseif (preg_match('#/api/db/(.*)$#', $pathOnly, $m)) {
    $endpoint = trim($m[1], '/');
} elseif (preg_match('#/api/(.*)$#', $pathOnly, $m)) {
    $endpoint = trim($m[1], '/');
}

$segments = $endpoint !== '' ? explode('/', $endpoint) : [];
$body = json_decode(file_get_contents('php://input'), true) ?: [];

// ── Autentikasi: role HANYA berasal dari sesi di server ─────
$pdo->exec("CREATE TABLE IF NOT EXISTS auth_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)");
$authToken = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? (($endpoint === 'presence/logout' && !empty($body['authToken'])) ? (string)$body['authToken'] : '');
$callerRole = null;
if ($authToken !== '') {
    $st = $pdo->prepare("SELECT u.id, u.role FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1");
    $st->execute([hash('sha256', $authToken), time()]);
    $me = $st->fetch();
    $callerRole = $me['role'] ?? null;
}
$callerId = $callerRole ? $me['id'] : null;

// Saring respons untuk siswa dan pengunjung tanpa login
function scopeData($d) {
    global $callerRole, $callerId;
    if ($callerRole === 'admin' || $callerRole === 'proctor' || !is_array($d)) return $d;
    foreach ($d as $k => $v) $d[$k] = scopeData($v);
    if (array_key_exists('finish_token', $d)) $d['finish_token'] = '';
    if (array_key_exists('exam_token', $d) && array_key_exists('auto_show_start_token', $d) && $d['auto_show_start_token'] === false) {
        $d['exam_token'] = '';
    }
    if (array_key_exists('password', $d)) $d['password'] = '';
    foreach (['users' => 'id', 'attempts' => 'student_id', 'student_attempts' => 'student_id', 'attendance' => 'student_id'] as $list => $col) {
        if (isset($d[$list]) && is_array($d[$list])) {
            $d[$list] = array_values(array_filter($d[$list], fn($r) => $callerId && ($r[$col] ?? null) === $callerId));
        }
    }
    // Daftar polos (GET /attempts, GET /attendance)
    if (isset($d[0]['student_id'])) $d = array_values(array_filter($d, fn($r) => $callerId && ($r['student_id'] ?? null) === $callerId));
    if (!$callerId) {
        foreach (['examSessions', 'exam_sessions', 'logs', 'beritaAcara', 'berita_acara'] as $list) if (isset($d[$list])) $d[$list] = [];
    }
    return $d;
}

function sendJson($data, $code = 200) {
    $data = scopeData($data);
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Router Utama
try {
    if ($endpoint === 'auth/login' && $method === 'POST') {
        $username = trim((string)($body['username'] ?? ''));
        $password = (string)($body['password'] ?? '');
        $deviceId = trim((string)($body['deviceId'] ?? ($body['device_id'] ?? '')));
        $st = $pdo->prepare("SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR (role = 'student' AND ? <> '' AND (nisn = ? OR nomor_ujian = ?)) ORDER BY LOWER(username) = LOWER(?) DESC LIMIT 1");
        $st->execute([$username, $username, $username, $username, $username]);
        $u = $st->fetch();
        $stored = $u ? (string)$u['password'] : '';
        $isHash = !empty(password_get_info($stored)['algo']);
        $ok = $password !== '' && $stored !== '' && ($isHash ? password_verify($password, $stored) : hash_equals($stored, $password));
        if (!$ok || !intToBool($u['is_active'])) {
            sleep(1);
            sendJson(['error' => 'Nama pengguna atau password salah, atau akun nonaktif.'], 401);
        }
        if ($u['role'] === 'student' && !intToBool($u['is_verified'])) {
            sendJson(['error' => 'Akun Anda belum diverifikasi oleh panitia ujian sekolah.'], 403);
        }
        if ($u['role'] === 'student' && $deviceId !== '') {
            $instRow = $pdo->query("SELECT lock_device_enabled FROM institution WHERE id = 'singleton'")->fetch();
            $lockEnabled = !$instRow || !isset($instRow['lock_device_enabled']) || intToBool($instRow['lock_device_enabled']);
            if ($lockEnabled && !empty($u['active_device_id']) && (string)$u['active_device_id'] !== $deviceId) {
                sendJson(['code' => 'DEVICE_LOCKED', 'error' => "Akun terkunci di perangkat lain ({$u['active_device_id']}). Sesuai kebijakan sekolah, akun Anda terikat pada 1 perangkat. Silakan temui pengawas ujian untuk \"Reset Login Perangkat\"."], 403);
            }
        }
        // Password staf lama (teks polos) otomatis di-hash saat login pertama
        if (!$isHash && $u['role'] !== 'student') {
            $pdo->prepare("UPDATE users SET password = ? WHERE id = ?")->execute([password_hash($password, PASSWORD_DEFAULT), $u['id']]);
        }
        $token = bin2hex(random_bytes(32));
        $pdo->prepare("DELETE FROM auth_sessions WHERE expires_at <= ?")->execute([time()]);
        $pdo->prepare("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")->execute([hash('sha256', $token), $u['id'], time() + 12 * 3600]);
        $safeUser = rowToUser($u);
        $safeUser['password'] = '';
        if ($u['role'] === 'student') $safeUser['login_token'] = '';
        sendJson(['success' => true, 'ok' => true, 'token' => $token, 'role' => $u['role'], 'user' => $safeUser]);
    }
    if ($endpoint === 'auth/qr-login' && $method === 'POST') {
        $loginToken = trim((string)($body['loginToken'] ?? ($body['token'] ?? '')));
        $deviceId = trim((string)($body['deviceId'] ?? ($body['device_id'] ?? '')));
        if ($loginToken === '') {
            sendJson(['ok' => false, 'error' => 'Token QR Code tidak valid.'], 400);
        }
        $st = $pdo->prepare("SELECT * FROM users WHERE login_token = ? AND role = 'student' LIMIT 1");
        $st->execute([$loginToken]);
        $u = $st->fetch();
        if (!$u) {
            sleep(1);
            sendJson(['ok' => false, 'error' => 'QR Code / Token kartu ujian tidak dikenali oleh sistem.'], 401);
        }
        if (!intToBool($u['is_active'])) {
            sendJson(['ok' => false, 'error' => 'Akun peserta Anda dinonaktifkan oleh pihak sekolah.'], 403);
        }
        if (!intToBool($u['is_verified'])) {
            sendJson(['ok' => false, 'error' => 'Akun peserta Anda belum diverifikasi oleh panitia ujian sekolah.'], 403);
        }
        if ($deviceId !== '') {
            $instRow = $pdo->query("SELECT lock_device_enabled FROM institution WHERE id = 'singleton'")->fetch();
            $lockEnabled = !$instRow || !isset($instRow['lock_device_enabled']) || intToBool($instRow['lock_device_enabled']);
            if ($lockEnabled && !empty($u['active_device_id']) && (string)$u['active_device_id'] !== $deviceId) {
                sendJson(['ok' => false, 'code' => 'DEVICE_LOCKED', 'error' => "Akun terkunci di perangkat lain ({$u['active_device_id']}). Silakan lapor pengawas ujian untuk \"Reset Login Perangkat\"."], 403);
            }
        }
        $token = bin2hex(random_bytes(32));
        $pdo->prepare("DELETE FROM auth_sessions WHERE expires_at <= ?")->execute([time()]);
        $pdo->prepare("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")->execute([hash('sha256', $token), $u['id'], time() + 12 * 3600]);
        $safeUser = rowToUser($u);
        $safeUser['password'] = '';
        $safeUser['login_token'] = '';
        sendJson(['success' => true, 'ok' => true, 'token' => $token, 'role' => $u['role'], 'user' => $safeUser]);
    }
    if ($endpoint === 'auth/logout' && $method === 'POST') {
        $pdo->prepare("DELETE FROM auth_sessions WHERE token_hash = ?")->execute([hash('sha256', $authToken)]);
        sendJson(['success' => true]);
    }

    // Helper verifikasi kredensial Google di sisi server (Tahap 5)
    $verifyGoogleCredentialServer = function ($idToken, $accessToken, $expectedClientId = '') {
        $idToken = trim((string)$idToken);
        $accessToken = trim((string)$accessToken);
        $expectedClientId = trim((string)$expectedClientId);

        if ($idToken === '' && $accessToken === '') {
            return ['success' => false, 'statusCode' => 400, 'message' => 'Token kredensial Google (idToken atau accessToken) wajib dikirim untuk verifikasi server.'];
        }

        $httpGetJson = function ($url, $headers = []) {
            if (function_exists('curl_init')) {
                $ch = curl_init($url);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_TIMEOUT, 12);
                curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
                if (!empty($headers)) curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
                $raw = curl_exec($ch);
                $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                $err = curl_error($ch);
                curl_close($ch);
                if ($raw === false) return ['ok' => false, 'status' => 502, 'data' => [], 'error' => $err ?: 'Koneksi ke Google gagal'];
                return ['ok' => ($code >= 200 && $code < 300), 'status' => $code, 'data' => json_decode($raw, true) ?: []];
            }
            $headerStr = !empty($headers) ? (implode("\r\n", $headers) . "\r\n") : '';
            $ctx = stream_context_create(['http' => ['method' => 'GET', 'timeout' => 12, 'ignore_errors' => true, 'header' => $headerStr]]);
            $raw = @file_get_contents($url, false, $ctx);
            if ($raw === false) return ['ok' => false, 'status' => 502, 'data' => [], 'error' => 'Koneksi ke server Google gagal'];
            $code = 200;
            $respHeaders = function_exists('http_get_last_response_headers') ? http_get_last_response_headers() : [];
            if (!empty($respHeaders[0]) && preg_match('/\s(\d{3})\s/', $respHeaders[0], $m)) {
                $code = (int)$m[1];
            }
            return ['ok' => ($code >= 200 && $code < 300), 'status' => $code, 'data' => json_decode($raw, true) ?: []];
        };

        if ($idToken !== '') {
            $res = $httpGetJson('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken));
            $data = $res['data'];
            if (!$res['ok'] || !empty($data['error'])) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'Verifikasi ID Token Google gagal: ' . ($data['error_description'] ?? $data['error'] ?? 'Token tidak valid.')];
            }
            if ($expectedClientId !== '' && trim((string)($data['aud'] ?? '')) !== $expectedClientId) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'ID Token Google tidak cocok dengan Client ID aplikasi ini.'];
            }
            $iss = trim((string)($data['iss'] ?? ''));
            if ($iss !== '' && !in_array($iss, ['accounts.google.com', 'https://accounts.google.com'], true)) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'Issuer token Google tidak sah.'];
            }
            $expSec = (int)($data['exp'] ?? 0);
            if ($expSec > 0 && $expSec < time() - 30) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'Token Google sudah kedaluwarsa. Silakan login Google ulang.'];
            }
            $emailVerified = ($data['email_verified'] ?? false) === true || strtolower((string)($data['email_verified'] ?? '')) === 'true';
            if (!$emailVerified || empty($data['email']) || empty($data['sub'])) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'Email akun Google belum terverifikasi.'];
            }
            return [
                'success' => true,
                'profile' => [
                    'sub' => (string)$data['sub'],
                    'email' => strtolower(trim((string)$data['email'])),
                    'name' => (string)($data['name'] ?? ''),
                    'picture' => (string)($data['picture'] ?? ''),
                    'email_verified' => true,
                ],
            ];
        }

        if ($expectedClientId !== '') {
            $infoRes = $httpGetJson('https://oauth2.googleapis.com/tokeninfo?access_token=' . urlencode($accessToken));
            $infoData = $infoRes['data'];
            if (!$infoRes['ok'] || !empty($infoData['error'])) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'Access Token Google tidak valid atau sudah kedaluwarsa.'];
            }
            $tokenAud = trim((string)($infoData['aud'] ?? $infoData['azp'] ?? ''));
            if ($tokenAud !== '' && $tokenAud !== $expectedClientId) {
                return ['success' => false, 'statusCode' => 401, 'message' => 'Access Token Google bukan untuk Client ID aplikasi ini.'];
            }
        }

        $uRes = $httpGetJson('https://www.googleapis.com/oauth2/v3/userinfo', ['Authorization: Bearer ' . $accessToken]);
        $uData = $uRes['data'];
        if (!$uRes['ok'] || empty($uData['email']) || empty($uData['sub'])) {
            return ['success' => false, 'statusCode' => 401, 'message' => 'Gagal memverifikasi profil akun Google dari server.'];
        }
        $emailVerified = ($uData['email_verified'] ?? false) === true || strtolower((string)($uData['email_verified'] ?? '')) === 'true';
        if (!$emailVerified) {
            return ['success' => false, 'statusCode' => 401, 'message' => 'Email akun Google belum terverifikasi.'];
        }
        return [
            'success' => true,
            'profile' => [
                'sub' => (string)$uData['sub'],
                'email' => strtolower(trim((string)$uData['email'])),
                'name' => (string)($uData['name'] ?? ''),
                'picture' => (string)($uData['picture'] ?? ''),
                'email_verified' => true,
            ],
        ];
    };

    if ($endpoint === 'auth/google-login' && $method === 'POST') {
        $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
        $inst = $instRow ? rowToInstitution($instRow) : [];
        $verified = $verifyGoogleCredentialServer(
            $body['idToken'] ?? $body['id_token'] ?? '',
            $body['accessToken'] ?? $body['access_token'] ?? '',
            $inst['google_client_id'] ?? ''
        );
        if (!$verified['success']) {
            sendJson(['success' => false, 'message' => $verified['message']], $verified['statusCode'] ?? 401);
        }
        $email = $verified['profile']['email'];
        $sub = $verified['profile']['sub'];
        $mode = (string)($body['mode'] ?? 'student');

        if ($mode === 'admin') {
            $verifiedAdminEmail = strtolower(trim((string)($inst['google_oauth_verified_email'] ?? '')));
            if (empty($inst['google_oauth_verified']) || $verifiedAdminEmail === '') {
                sendJson(['success' => false, 'message' => 'Google SSO Super Admin belum terverifikasi di server.'], 403);
            }
            if ($email !== $verifiedAdminEmail) {
                sendJson(['success' => false, 'message' => "Akses ditolak! Email Google ($email) tidak cocok dengan email Super Admin terverifikasi ($verifiedAdminEmail)."], 403);
            }
            $adminRow = $pdo->query("SELECT * FROM users WHERE role = 'admin' LIMIT 1")->fetch();
            if (!$adminRow) sendJson(['success' => false, 'message' => 'Akun Super Admin tidak ditemukan.'], 404);
            $token = bin2hex(random_bytes(32));
            $pdo->prepare("DELETE FROM auth_sessions WHERE expires_at <= ?")->execute([time()]);
            $pdo->prepare("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")->execute([hash('sha256', $token), $adminRow['id'], time() + 12 * 3600]);
            sendJson(['success' => true, 'user' => rowToUser($adminRow), 'token' => $token, 'verifiedEmail' => $email]);
        }

        $st = $pdo->prepare("SELECT * FROM users WHERE role = 'student' AND (LOWER(COALESCE(google_email, '')) = LOWER(?) OR LOWER(COALESCE(email, '')) = LOWER(?)) LIMIT 1");
        $st->execute([$email, $email]);
        $stuRow = $st->fetch();
        if (!$stuRow) {
            sendJson(['success' => false, 'message' => "Akun Google \"$email\" belum terdaftar di basis data peserta. Hubungi panitia/proktor."], 404);
        }
        if (!intToBool($stuRow['is_active'])) sendJson(['success' => false, 'message' => 'Akun peserta dinonaktifkan oleh pengawas/admin.'], 403);
        if (!intToBool($stuRow['is_verified'])) sendJson(['success' => false, 'message' => 'Akun peserta belum diverifikasi oleh admin.'], 403);

        $cf = $pdo->prepare("SELECT id, nama FROM users WHERE role = 'student' AND id != ? AND (LOWER(COALESCE(google_email, '')) = LOWER(?) OR (google_id IS NOT NULL AND google_id = ?)) LIMIT 1");
        $cf->execute([$stuRow['id'], $email, $sub]);
        $conflict = $cf->fetch();
        if ($conflict) {
            sendJson(['success' => false, 'message' => "Akun Google \"$email\" sudah tertaut ke peserta lain ({$conflict['nama']})."], 409);
        }

        $pdo->prepare("UPDATE users SET google_linked = 1, google_id = ?, google_email = ?, google_linked_at = COALESCE(google_linked_at, datetime('now')), updated_at = datetime('now') WHERE id = ?")
            ->execute([$sub, $email, $stuRow['id']]);
        $updated = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($stuRow['id']))->fetch();
        $token = bin2hex(random_bytes(32));
        $pdo->prepare("DELETE FROM auth_sessions WHERE expires_at <= ?")->execute([time()]);
        $pdo->prepare("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")->execute([hash('sha256', $token), $stuRow['id'], time() + 12 * 3600]);
        sendJson(['success' => true, 'user' => rowToUser($updated), 'token' => $token, 'verifiedEmail' => $email]);
    }

    if ($endpoint === 'auth/google-link' && $method === 'POST') {
        if (!$callerRole) {
            sendJson(['success' => false, 'message' => 'Autentikasi diperlukan untuk menautkan akun Google.'], 401);
        }
        $targetUserId = trim((string)($body['userId'] ?? $body['user_id'] ?? ''));
        if ($callerRole === 'student' && $callerId) {
            $targetUserId = (string)$callerId;
        }
        if ($targetUserId === '') {
            sendJson(['success' => false, 'message' => 'ID peserta wajib disertakan.'], 400);
        }
        $st = $pdo->prepare("SELECT * FROM users WHERE id = ? AND role = 'student' LIMIT 1");
        $st->execute([$targetUserId]);
        $stuRow = $st->fetch();
        if (!$stuRow) sendJson(['success' => false, 'message' => 'Data peserta tidak ditemukan.'], 404);
        if (!intToBool($stuRow['is_active'])) sendJson(['success' => false, 'message' => 'Akun peserta dinonaktifkan.'], 403);
        if (!intToBool($stuRow['is_verified'])) sendJson(['success' => false, 'message' => 'Akun peserta belum diverifikasi oleh panitia ujian sekolah.'], 403);

        $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
        $inst = $instRow ? rowToInstitution($instRow) : [];
        $verified = $verifyGoogleCredentialServer(
            $body['idToken'] ?? $body['id_token'] ?? '',
            $body['accessToken'] ?? $body['access_token'] ?? '',
            $inst['google_client_id'] ?? ''
        );
        if (!$verified['success']) {
            sendJson(['success' => false, 'message' => $verified['message']], $verified['statusCode'] ?? 401);
        }
        $email = $verified['profile']['email'];
        $sub = $verified['profile']['sub'];

        if (intToBool($stuRow['google_linked']) && !empty($stuRow['google_email']) && strtolower(trim((string)$stuRow['google_email'])) !== $email) {
            sendJson(['success' => false, 'message' => "Akun ini sudah tertaut ke \"{$stuRow['google_email']}\". Gunakan akun Google tersebut atau minta pengawas melakukan Reset SSO."], 403);
        }
        $regEmail = strtolower(trim((string)($stuRow['email'] ?? '')));
        if ($regEmail !== '' && $regEmail !== '-' && $regEmail !== 'student@gmail.com' && $regEmail !== $email) {
            sendJson(['success' => false, 'message' => "Email Google \"$email\" tidak sesuai dengan email terdaftar Anda ($regEmail)."], 403);
        }
        $cf = $pdo->prepare("SELECT id, nama FROM users WHERE role = 'student' AND id != ? AND (LOWER(COALESCE(google_email, '')) = LOWER(?) OR (google_id IS NOT NULL AND google_id = ?)) LIMIT 1");
        $cf->execute([$stuRow['id'], $email, $sub]);
        $conflict = $cf->fetch();
        if ($conflict) {
            sendJson(['success' => false, 'message' => "Akun Google \"$email\" sudah tertaut dengan peserta lain ({$conflict['nama']})."], 409);
        }

        $pdo->prepare("UPDATE users SET google_linked = 1, google_id = ?, google_email = ?, google_linked_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")
            ->execute([$sub, $email, $stuRow['id']]);
        $updated = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($stuRow['id']))->fetch();
        sendJson(['success' => true, 'user' => rowToUser($updated), 'verifiedEmail' => $email]);
    }

    if ($endpoint === 'auth/google-admin-verify' && $method === 'POST') {
        if ($callerRole !== 'admin') {
            sendJson(['success' => false, 'error' => 'Akses Ditolak: Hanya Super Admin yang dapat memverifikasi Google OAuth.'], 403);
        }
        $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
        $inst = $instRow ? rowToInstitution($instRow) : [];
        $targetClientId = trim((string)($body['clientId'] ?? $body['google_client_id'] ?? $inst['google_client_id'] ?? ''));
        if ($targetClientId === '') {
            sendJson(['success' => false, 'message' => 'Google OAuth Client ID wajib diisi terlebih dahulu.'], 400);
        }
        $verified = $verifyGoogleCredentialServer(
            $body['idToken'] ?? $body['id_token'] ?? '',
            $body['accessToken'] ?? $body['access_token'] ?? '',
            $targetClientId
        );
        if (!$verified['success']) {
            sendJson(['success' => false, 'message' => $verified['message']], $verified['statusCode'] ?? 401);
        }
        $clientSecret = isset($body['clientSecret']) && $body['clientSecret'] !== ''
            ? (string)$body['clientSecret']
            : (isset($body['google_client_secret']) && $body['google_client_secret'] !== '' ? (string)$body['google_client_secret'] : (string)($inst['google_client_secret'] ?? ''));

        $pdo->prepare("UPDATE institution SET google_client_id = ?, google_client_secret = ?, google_oauth_enabled = 1, google_oauth_verified = 1, google_oauth_verified_email = ?, google_oauth_verified_at = datetime('now'), updated_at = datetime('now') WHERE id = 'singleton'")
            ->execute([$targetClientId, $clientSecret, $verified['profile']['email']]);
        $freshInst = rowToInstitution($pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch());
        sendJson([
            'success' => true,
            'institution' => $freshInst,
            'verifiedEmail' => $verified['profile']['email'],
            'verifiedName' => $verified['profile']['name'],
        ]);
    }

    if ($endpoint === 'auth/me' && $method === 'GET') {
        if ($callerRole === null || !$callerId) {
            sendJson(['authenticated' => false, 'message' => 'Sesi tidak valid atau telah berakhir.'], 401);
        }
        $stMe = $pdo->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
        $stMe->execute([$callerId]);
        $uMe = $stMe->fetch();
        if (!$uMe) {
            sendJson(['authenticated' => false, 'message' => 'Akun pengguna tidak ditemukan.'], 401);
        }
        $userOut = rowToUser($uMe);
        if ($callerRole === 'student') unset($userOut['password']);
        sendJson([
            'authenticated' => true,
            'role' => $callerRole,
            'userId' => $callerId,
            'user' => $userOut,
        ]);
    }

    // ── Tolak secara default, buka per role ──
    $s0 = $segments[0] ?? '';
    $s1 = urldecode($segments[1] ?? '');
    $s2 = urldecode($segments[2] ?? '');
    $sub = $segments[3] ?? '';
    $isGet = $method === 'GET';
    $allowed = $callerRole === 'admin' || $method === 'OPTIONS'
        || ($isGet && in_array($endpoint, ['snapshot', 'institution', 'app-mode', 'broadcast'], true));

    if (!$allowed && $callerRole === 'proctor') {
        $allowed = ($isGet && $endpoint !== 'backup')
            || in_array($s0, ['attempts', 'attendance', 'berita-acara', 'broadcast', 'bypass-pin', 'presence'], true)
            || ($endpoint === 'logs' && $method === 'POST')
            || ($endpoint === 'users/bulk' && $method === 'POST' && ($body['action'] ?? '') !== 'delete')
            || ($s0 === 'users' && in_array($s2, ['toggle-active', 'toggle-verified', 'reset-device', 'reset-password', 'reset-sso', 'reset-token'], true));
    }

    if (!$allowed && $callerRole === 'student') {
        $self = $s1 === $callerId;
        if ($isGet) {
            $allowed = in_array($endpoint, ['attempts', 'attendance', 'exam-sessions'], true)
                || (($s0 === 'users' || $s0 === 'attempts' || $s0 === 'student-state') && $self)
                || ($s0 === 'scores' && $s1 === 'student' && $s2 === $callerId)
                || ($s0 === 'exam-sessions' && $s2 === 'finish-token');
        } elseif ($method === 'POST' && in_array($endpoint, ['presence/ping', 'presence/logout'], true)) {
            $allowed = true;
            $body['userId'] = $callerId;
            $body['role'] = 'student';
        } elseif ($method === 'POST' && $s0 === 'attempts' && $self && in_array($sub, ['start', 'finish'], true)) {
            $allowed = true;
        } elseif ($method === 'POST' && ($endpoint === 'attempts' || $endpoint === 'attendance')) {
            $allowed = ($body['student_id'] ?? '') === $callerId;
            if ($allowed && $endpoint === 'attempts') {
                // Siswa tidak boleh membuka kunci sendiri, mengurangi pelanggaran, atau menimpa sesi selesai/reset
                $st = $pdo->prepare("SELECT status, violation_count, attempt_revision FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
                $st->execute([$callerId, $body['exam_session_id'] ?? '']);
                $old = $st->fetch();
                if ($old) {
                    $expectedRev = (int)($old['attempt_revision'] ?? 1);
                    $clientRev = isset($body['attempt_revision']) ? (int)$body['attempt_revision'] : (isset($body['attemptRevision']) ? (int)$body['attemptRevision'] : null);
                    if (($clientRev !== null && $clientRev !== $expectedRev) || in_array($old['status'], ['COMPLETED', 'RESET_BY_PROCTOR'], true)) {
                        $fullOld = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
                        $fullOld->execute([$callerId, $body['exam_session_id'] ?? '']);
                        sendJson(['success' => false, 'stale' => true, 'attempt' => rowToAttempt($fullOld->fetch()), 'error' => 'Sesi ujian telah selesai atau direset oleh pengawas.', 'message' => 'Sesi ujian telah selesai atau direset oleh pengawas.'], 409);
                    }
                    if ($old['status'] === 'LOCKED') $body['status'] = 'LOCKED';
                    elseif (($body['status'] ?? '') === 'UNLOCKED') $body['status'] = $old['status'] ?? 'IN_PROGRESS';
                    $body['violation_count'] = max((int)$old['violation_count'], (int)($body['violation_count'] ?? 0));
                }
                unset($body['started_at'], $body['id']);
            }
        } elseif ($method === 'PUT' && $s0 === 'attempts') {
            $allowed = $self && in_array($sub, ['heartbeat', 'update-time'], true);
        } elseif ($method === 'PUT' && $s0 === 'users') {
            if ($self && $s2 === 'change-password') {
                $allowed = true;
            } else {
                $allowed = $self && $s2 === '';
                // Hanya kolom perangkat dan akun Google; kolom lain dibuang
                $body = array_intersect_key($body ?? [], array_flip(['active_device_id', 'google_email', 'google_name', 'google_picture']));
            }
        } elseif ($method === 'POST' && $endpoint === 'bypass-pin/validate') {
            $allowed = true;
            $body['studentId'] = $callerId;
        } elseif ($method === 'POST' && $endpoint === 'logs') {
            $allowed = true;
        }
    }

    if (!$allowed) {
        sendJson(['error' => 'Akses ditolak.'], $callerRole ? 403 : 401);
    }

    // Token selesai hanya dikirim saat jendela rilis tiba (dihitung dari jam server; dukung override per soal & 0 menit)
    if ($s0 === 'exam-sessions' && $s2 === 'finish-token' && $isGet) {
        $instLeadRaw = $pdo->query("SELECT finish_token_lead_minutes FROM institution LIMIT 1")->fetchColumn();
        $defaultLead = ($instLeadRaw !== false && $instLeadRaw !== null && $instLeadRaw !== '') ? max(0, (int)$instLeadRaw) : 10;

        $st = $pdo->prepare("SELECT e.finish_token, e.duration_minutes, e.end_time, e.finish_token_lead_minutes, a.started_at, a.time_spent_seconds
            FROM exam_sessions e JOIN student_attempts a ON a.exam_session_id = e.id
            WHERE e.id = ? AND a.student_id = ? AND a.status IN ('IN_PROGRESS','UNLOCKED')");
        $st->execute([$s1, $callerId]);
        $rowFt = $st->fetch();
        if (!$rowFt || trim((string)$rowFt['finish_token']) === '') {
            echo json_encode(['token' => '', 'released' => false, 'leadMinutes' => $defaultLead, 'remainingSeconds' => null]);
            exit;
        }
        $effectiveLead = ($rowFt['finish_token_lead_minutes'] !== null && $rowFt['finish_token_lead_minutes'] !== '')
            ? max(0, (int)$rowFt['finish_token_lead_minutes'])
            : $defaultLead;
        $durationSec = max(1, (int)($rowFt['duration_minutes'] ?? 60)) * 60;
        $startedTs = !empty($rowFt['started_at']) ? strtotime($rowFt['started_at']) : false;
        $elapsedByClock = $startedTs !== false ? max(0, time() - $startedTs) : 0;
        $elapsed = max($elapsedByClock, (int)($rowFt['time_spent_seconds'] ?? 0));
        $remainingSec = max(0, $durationSec - $elapsed);
        if (!empty($rowFt['end_time'])) {
            $endTs = strtotime($rowFt['end_time']);
            if ($endTs !== false) {
                $remainingSec = min($remainingSec, max(0, $endTs - time()));
            }
        }
        $released = $remainingSec <= ($effectiveLead * 60);
        echo json_encode([
            'token' => $released ? (string)$rowFt['finish_token'] : '',
            'released' => $released,
            'leadMinutes' => $effectiveLead,
            'remainingSeconds' => $remainingSec,
        ]);
        exit;
    }

    // Password kosong tidak boleh menimpa password lama
    if (($body['password'] ?? null) === '') unset($body['password']);

    // Semua perubahan pada akun staf (admin/proktor) wajib oleh admin
    if (($segments[0] ?? '') === 'users' && $method !== 'GET') {
        $isStaff = ($body['role'] ?? 'student') !== 'student' || ($segments[2] ?? '') === 'update-admin';
        $st = $pdo->prepare("SELECT 1 FROM users WHERE role <> 'student' AND (id = ? OR LOWER(username) = LOWER(?))");
        $targets = [[$segments[1] ?? '', trim((string)($body['username'] ?? ''))]];
        foreach (($body['students'] ?? []) as $s) $targets[] = ['', trim((string)($s['username'] ?? ''))];
        foreach ($targets as $t) {
            if ($isStaff) break;
            $st->execute([urldecode($t[0]), $t[1]]);
            $isStaff = (bool)$st->fetchColumn();
        }
        if ($isStaff) {
            if ($callerRole !== 'admin') sendJson(['error' => 'Akses Ditolak: Login sebagai Super Admin diperlukan.'], 403);
            if (!empty($body['password'])) $body['password'] = password_hash($body['password'], PASSWORD_DEFAULT);
        }
    }

    // ── /snapshot ──────────────────────────────────────────────
    if ($endpoint === 'snapshot' && $method === 'GET') {
        $inst = rowToInstitution($pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch());
        $users = array_map('rowToUser', $pdo->query("SELECT * FROM users ORDER BY nama ASC")->fetchAll());
        $exams = array_map('rowToExamSession', $pdo->query("SELECT * FROM exam_sessions ORDER BY created_at DESC")->fetchAll());
        $attempts = array_map('rowToAttempt', $pdo->query("SELECT * FROM student_attempts ORDER BY updated_at DESC")->fetchAll());
        $attendance = array_map('rowToAttendance', $pdo->query("SELECT * FROM exam_attendance")->fetchAll());
        
        $appModeRow = $pdo->query("SELECT * FROM app_mode_config WHERE id = 'singleton'")->fetch();
        $isSim = ($appModeRow['app_mode'] ?? 'production') === 'simulation';
        $appMode = [
            'app_mode' => $appModeRow['app_mode'] ?? 'production',
            'bypass_gps' => $isSim ? intToBool($appModeRow['bypass_gps'] ?? 0) : false,
            'bypass_media' => $isSim ? intToBool($appModeRow['bypass_media'] ?? 0) : false,
            'bypass_audio' => $isSim ? intToBool($appModeRow['bypass_audio'] ?? 0) : false,
            'bypass_notifications' => $isSim ? intToBool($appModeRow['bypass_notifications'] ?? 0) : false,
            'bypass_fullscreen' => $isSim ? intToBool($appModeRow['bypass_fullscreen'] ?? 0) : false,
            'bypass_cookies_check' => $isSim ? intToBool($appModeRow['bypass_cookies_check'] ?? 0) : false,
            'bypass_google_sso' => $isSim ? intToBool($appModeRow['bypass_google_sso'] ?? 0) : false,
            'mock_gps_coords' => ($isSim && !empty($appModeRow['mock_gps_lat'])) ? ['lat' => (float)$appModeRow['mock_gps_lat'], 'lng' => (float)$appModeRow['mock_gps_lng']] : null,
            'signature' => $appModeRow['signature'] ?? '',
            'updated_at' => $appModeRow['updated_at'] ?? date('Y-m-d H:i:s')
        ];

        $baRow = $pdo->query("SELECT * FROM berita_acara_config WHERE id = 'singleton'")->fetch();
        $logs = $pdo->query("SELECT * FROM system_error_logs ORDER BY timestamp DESC LIMIT 200")->fetchAll();
        $bcastRow = $pdo->query("SELECT * FROM active_broadcast WHERE id = 'singleton'")->fetch();

        sendJson([
            'institution' => $inst,
            'users' => $users,
            'examSessions' => $exams,
            'attempts' => $attempts,
            'attendance' => $attendance,
            'appModeConfig' => $appMode,
            'beritaAcaraConfig' => $baRow ?: [],
            'systemErrorLogs' => $logs,
            'activeBroadcast' => $bcastRow ?: null
        ]);
    }

    // ── /institution ───────────────────────────────────────────
    if ($endpoint === 'institution') {
        if ($method === 'GET') {
            $row = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            sendJson(rowToInstitution($row));
        }
        if ($method === 'POST' || $method === 'PUT') {
            if ($callerRole !== 'admin') {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang diizinkan mengubah konfigurasi instansi.'], 403);
            }
            $allowedGrades = isset($body['allowed_grades']) ? (is_array($body['allowed_grades']) ? json_encode($body['allowed_grades']) : $body['allowed_grades']) : '[10,11,12]';
            $browserPerms = isset($body['browser_permissions']) ? (is_array($body['browser_permissions']) ? json_encode($body['browser_permissions']) : $body['browser_permissions']) : '{}';

            $sql = "UPDATE institution SET 
                name = COALESCE(:name, name),
                npsn = COALESCE(:npsn, npsn),
                logo_url = :logo_url,
                education_level = COALESCE(:education_level, education_level),
                allowed_grades = :allowed_grades,
                idle_timeout_minutes = COALESCE(:idle_timeout_minutes, idle_timeout_minutes),
                gps_enabled = COALESCE(:gps_enabled, gps_enabled),
                center_lat = COALESCE(:center_lat, center_lat),
                center_lng = COALESCE(:center_lng, center_lng),
                max_radius_meters = COALESCE(:max_radius_meters, max_radius_meters),
                gmaps_url = COALESCE(:gmaps_url, gmaps_url),
                auth_method = COALESCE(:auth_method, auth_method),
                google_oauth_enabled = COALESCE(:google_oauth_enabled, google_oauth_enabled),
                google_client_id = COALESCE(:google_client_id, google_client_id),
                google_client_secret = COALESCE(:google_client_secret, google_client_secret),
                recaptcha_enabled = COALESCE(:recaptcha_enabled, recaptcha_enabled),
                recaptcha_site_key = COALESCE(:recaptcha_site_key, recaptcha_site_key),
                recaptcha_secret_key = COALESCE(:recaptcha_secret_key, recaptcha_secret_key),
                recaptcha_version = COALESCE(:recaptcha_version, recaptcha_version),
                finish_token_lead_minutes = COALESCE(:finish_token_lead_minutes, finish_token_lead_minutes),
                browser_permissions = :browser_permissions,
                google_oauth_verified = COALESCE(:google_oauth_verified, google_oauth_verified),
                google_oauth_verified_email = COALESCE(:google_oauth_verified_email, google_oauth_verified_email),
                google_oauth_verified_at = COALESCE(:google_oauth_verified_at, google_oauth_verified_at),
                lock_device_enabled = COALESCE(:lock_device_enabled, lock_device_enabled),
                ngrok_authtoken = COALESCE(:ngrok_authtoken, ngrok_authtoken),
                google_sheets_api_key = COALESCE(:google_sheets_api_key, google_sheets_api_key),
                max_violations = COALESCE(:max_violations, max_violations),
                updated_at = datetime('now')
            WHERE id = 'singleton'";

            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                ':name' => $body['name'] ?? null,
                ':npsn' => $body['npsn'] ?? null,
                ':logo_url' => $body['logo_url'] ?? null,
                ':education_level' => $body['education_level'] ?? null,
                ':allowed_grades' => $allowedGrades,
                ':idle_timeout_minutes' => isset($body['idle_timeout_minutes']) ? (int)$body['idle_timeout_minutes'] : null,
                ':gps_enabled' => isset($body['gps_enabled']) ? ($body['gps_enabled'] ? 1 : 0) : null,
                ':center_lat' => isset($body['center_lat']) ? (float)$body['center_lat'] : null,
                ':center_lng' => isset($body['center_lng']) ? (float)$body['center_lng'] : null,
                ':max_radius_meters' => isset($body['max_radius_meters']) ? (int)$body['max_radius_meters'] : null,
                ':gmaps_url' => $body['gmaps_url'] ?? null,
                ':auth_method' => $body['auth_method'] ?? null,
                ':google_oauth_enabled' => isset($body['google_oauth_enabled']) ? ($body['google_oauth_enabled'] ? 1 : 0) : null,
                ':google_client_id' => $body['google_client_id'] ?? null,
                ':google_client_secret' => array_key_exists('google_client_secret', $body) ? (string)$body['google_client_secret'] : null,
                ':recaptcha_enabled' => isset($body['recaptcha_enabled']) ? ($body['recaptcha_enabled'] ? 1 : 0) : null,
                ':recaptcha_site_key' => $body['recaptcha_site_key'] ?? null,
                ':recaptcha_secret_key' => array_key_exists('recaptcha_secret_key', $body) ? (string)$body['recaptcha_secret_key'] : null,
                ':recaptcha_version' => $body['recaptcha_version'] ?? null,
                ':finish_token_lead_minutes' => isset($body['finish_token_lead_minutes']) ? (int)$body['finish_token_lead_minutes'] : null,
                ':browser_permissions' => $browserPerms,
                ':google_oauth_verified' => isset($body['google_oauth_verified']) ? ($body['google_oauth_verified'] ? 1 : 0) : null,
                ':google_oauth_verified_email' => $body['google_oauth_verified_email'] ?? null,
                ':google_oauth_verified_at' => $body['google_oauth_verified_at'] ?? null,
                ':lock_device_enabled' => isset($body['lock_device_enabled']) ? ($body['lock_device_enabled'] ? 1 : 0) : null,
                ':ngrok_authtoken' => isset($body['ngrok_authtoken']) ? $body['ngrok_authtoken'] : null,
                ':google_sheets_api_key' => isset($body['google_sheets_api_key']) ? $body['google_sheets_api_key'] : null,
                ':max_violations' => isset($body['max_violations']) ? (int)$body['max_violations'] : null,
            ]);
            if (array_key_exists('recaptcha_project_id', $body)) {
                $pdo->prepare("UPDATE institution SET recaptcha_project_id = ? WHERE id = 'singleton'")->execute([trim((string)$body['recaptcha_project_id'])]);
            }
            if (array_key_exists('recaptcha_verify_filename', $body)) {
                $rawFn = trim((string)$body['recaptcha_verify_filename']);
                $safeFn = ($rawFn !== '' && preg_match('/^[a-zA-Z0-9._-]{4,120}\.(html|txt)$/i', $rawFn) && strpos($rawFn, '..') === false) ? $rawFn : '';
                $pdo->prepare("UPDATE institution SET recaptcha_verify_filename = ? WHERE id = 'singleton'")->execute([$safeFn]);
            }
            if (array_key_exists('recaptcha_verify_content', $body)) {
                $safeContent = substr((string)$body['recaptcha_verify_content'], 0, 16384);
                $pdo->prepare("UPDATE institution SET recaptcha_verify_content = ? WHERE id = 'singleton'")->execute([$safeContent]);
            }
            if (array_key_exists('google_oauth_verified_origin', $body)) {
                $pdo->prepare("UPDATE institution SET google_oauth_verified_origin = ? WHERE id = 'singleton'")->execute([trim((string)$body['google_oauth_verified_origin'])]);
            }
            if (array_key_exists('recaptcha_verified_origin', $body)) {
                $pdo->prepare("UPDATE institution SET recaptcha_verified_origin = ? WHERE id = 'singleton'")->execute([trim((string)$body['recaptcha_verified_origin'])]);
            }
            // Sinkronkan file verifikasi domain Fraud Defense ke root web directory jika writable
            if (array_key_exists('recaptcha_verify_filename', $body) || array_key_exists('recaptcha_verify_content', $body)) {
                $curFd = $pdo->query("SELECT recaptcha_verify_filename, recaptcha_verify_content FROM institution WHERE id = 'singleton'")->fetch();
                $fn = trim((string)($curFd['recaptcha_verify_filename'] ?? ''));
                $ct = (string)($curFd['recaptcha_verify_content'] ?? '');
                $rootDir = dirname(__DIR__);
                if ($fn !== '' && $ct !== '' && preg_match('/^[a-zA-Z0-9._-]{4,120}\.(html|txt)$/i', $fn) && strpos($fn, '..') === false && is_writable($rootDir)) {
                    @file_put_contents($rootDir . DIRECTORY_SEPARATOR . $fn, $ct);
                }
            }
            if (isset($body['student_idle_timeout_minutes'])) {
                $pdo->prepare("UPDATE institution SET student_idle_timeout_minutes = ? WHERE id = 'singleton'")
                    ->execute([max(1, (int)$body['student_idle_timeout_minutes'])]);
            }
            if (array_key_exists('login_announcement_enabled', $body)) {
                $pdo->prepare("UPDATE institution SET login_announcement_enabled = ? WHERE id = 'singleton'")
                    ->execute([$body['login_announcement_enabled'] ? 1 : 0]);
            }
            if (array_key_exists('login_announcement_text', $body)) {
                $rawAnn = (string)($body['login_announcement_text'] ?? '');
                $clampedAnn = function_exists('mb_substr') ? mb_substr($rawAnn, 0, 250, 'UTF-8') : substr($rawAnn, 0, 250);
                $pdo->prepare("UPDATE institution SET login_announcement_text = ? WHERE id = 'singleton'")
                    ->execute([$clampedAnn]);
            }

            $row = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            sendJson(rowToInstitution($row));
        }
    }

    // ── /users ─────────────────────────────────────────────────
    if ($endpoint === 'users' && $method === 'GET') {
        $rows = $pdo->query("SELECT * FROM users ORDER BY nama ASC")->fetchAll();
        sendJson(array_map('rowToUser', $rows));
    }

    if ($endpoint === 'users' && $method === 'POST') {
        $role = $body['role'] ?? 'student';
        if ($role === 'student') {
            $existingUsers = $pdo->query("SELECT * FROM users")->fetchAll();
            $val = validateParticipantsPhp([$body], $existingUsers);
            if (!$val['isValid']) {
                sendJson(array_merge(['success' => false, 'message' => $val['errors'][0]['description'] ?? 'Data peserta tidak valid.', 'field' => $val['errors'][0]['field'] ?? null], $val), 422);
            }
            $s = $val['validStudents'][0];
            $id = !empty($body['id']) ? (string)$body['id'] : ('std-' . bin2hex(random_bytes(8)));
            $isVerified = isset($body['is_verified']) ? ($body['is_verified'] ? 1 : 0) : 1;
            $isActive = $isVerified ? (isset($body['is_active']) ? ($body['is_active'] ? 1 : 0) : 1) : 0;
            $loginToken = !empty($body['login_token']) ? (string)$body['login_token'] : generateStudentLoginTokenPhp($s['nomor_ujian'] ?: $s['nisn']);

            $stmt = $pdo->prepare("INSERT INTO users (
                id, username, password, nama, email, role, nisn, nis, nomor_ujian, jenis_kelamin,
                agama, kelas, tingkat, ruang, is_active, is_verified, active_device_id, login_token
            ) VALUES (
                :id, :username, :password, :nama, :email, 'student', :nisn, :nis, :nomor_ujian, :jenis_kelamin,
                :agama, :kelas, :tingkat, :ruang, :is_active, :is_verified, :active_device_id, :login_token
            )");
            $stmt->execute([
                ':id' => $id,
                ':username' => $s['username'],
                ':password' => $s['nis'],
                ':nama' => $s['nama'],
                ':email' => $s['email'],
                ':nisn' => $s['nisn'],
                ':nis' => $s['nis'],
                ':nomor_ujian' => $s['nomor_ujian'],
                ':jenis_kelamin' => $s['jenis_kelamin'],
                ':agama' => $s['agama'],
                ':kelas' => $s['kelas'],
                ':tingkat' => (int)$s['tingkat'],
                ':ruang' => $s['ruang'],
                ':is_active' => $isActive,
                ':is_verified' => $isVerified,
                ':active_device_id' => $body['active_device_id'] ?? null,
                ':login_token' => $loginToken,
            ]);
            $saved = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($id))->fetch();
            sendJson(['success' => true, 'user' => rowToUser($saved)]);
        }

        $id = $body['id'] ?? ('usr-' . bin2hex(random_bytes(6)));
        $stmt = $pdo->prepare("INSERT INTO users (
            id, username, password, nama, email, role, nisn, nis, nomor_ujian, jenis_kelamin,
            agama, kelas, tingkat, ruang, is_active, is_verified, active_device_id, login_token
        ) VALUES (
            :id, :username, :password, :nama, :email, :role, :nisn, :nis, :nomor_ujian, :jenis_kelamin,
            :agama, :kelas, :tingkat, :ruang, :is_active, :is_verified, :active_device_id, :login_token
        )");
        
        $stmt->execute([
            ':id' => $id,
            ':username' => trim((string)($body['username'] ?? '')),
            ':password' => $body['password'] ?? '',
            ':nama' => $body['nama'] ?? 'Pengguna Baru',
            ':email' => $body['email'] ?? '',
            ':role' => $role,
            ':nisn' => $body['nisn'] ?? '',
            ':nis' => $body['nis'] ?? '',
            ':nomor_ujian' => $body['nomor_ujian'] ?? '',
            ':jenis_kelamin' => $body['jenis_kelamin'] ?? 'L',
            ':agama' => $body['agama'] ?? 'Islam',
            ':kelas' => $body['kelas'] ?? '',
            ':tingkat' => (int)($body['tingkat'] ?? 0),
            ':ruang' => $body['ruang'] ?? 'Ruang 01',
            ':is_active' => isset($body['is_active']) ? ($body['is_active'] ? 1 : 0) : 1,
            ':is_verified' => isset($body['is_verified']) ? ($body['is_verified'] ? 1 : 0) : 1,
            ':active_device_id' => $body['active_device_id'] ?? null,
            ':login_token' => $body['login_token'] ?? ''
        ]);

        $saved = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($id))->fetch();
        sendJson(['success' => true, 'user' => rowToUser($saved)]);
    }

    // /users/delete-all-students
    if ($endpoint === 'users/delete-all-students' && $method === 'DELETE') {
        if ($callerRole !== 'admin') {
            sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat menghapus seluruh data peserta.'], 403);
        }
        $pdo->exec("DELETE FROM users WHERE role = 'student'");
        sendJson(['success' => true]);
    }

    // /users/bulk (Aksi massal peserta Tahap 1)
    if ($endpoint === 'users/bulk' && $method === 'POST') {
        $action = (string)($body['action'] ?? '');
        $validActions = ['delete', 'activate', 'deactivate', 'reset-password', 'reset-sso'];
        if (!in_array($action, $validActions, true)) {
            sendJson(['success' => false, 'message' => "Aksi massal tidak dikenal: {$action}"], 400);
        }
        if ($action === 'delete' && $callerRole !== 'admin') {
            sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat menghapus peserta secara massal.'], 403);
        }
        $rawIds = $body['userIds'] ?? ($body['studentIds'] ?? []);
        $uniqueIds = array_values(array_unique(array_filter(array_map(fn($x) => trim((string)$x), is_array($rawIds) ? $rawIds : []))));
        if (count($uniqueIds) === 0) {
            sendJson(['success' => false, 'message' => 'Tidak ada peserta yang dipilih.'], 400);
        }

        $pdo->beginTransaction();
        $affected = [];
        $skipped = [];
        $stFind = $pdo->prepare("SELECT * FROM users WHERE id = ?");
        foreach ($uniqueIds as $uid) {
            $stFind->execute([$uid]);
            $u = $stFind->fetch();
            if (!$u || $u['role'] !== 'student') {
                $skipped[] = ['id' => $uid, 'reason' => 'Bukan akun peserta atau tidak ditemukan.'];
                continue;
            }
            if ($action === 'delete') {
                $pdo->prepare("DELETE FROM users WHERE id = ?")->execute([$uid]);
                $affected[] = $uid;
            } elseif ($action === 'activate') {
                if (!intToBool($u['is_verified'])) {
                    $skipped[] = ['id' => $uid, 'nama' => $u['nama'], 'reason' => 'Peserta belum terverifikasi.'];
                    continue;
                }
                $pdo->prepare("UPDATE users SET is_active = 1, updated_at = datetime('now') WHERE id = ?")->execute([$uid]);
                $affected[] = $uid;
            } elseif ($action === 'deactivate') {
                $pdo->prepare("UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE id = ?")->execute([$uid]);
                $affected[] = $uid;
            } elseif ($action === 'reset-password') {
                $defPw = trim((string)($u['nis'] ?: $u['nisn']));
                $pdo->prepare("UPDATE users SET password = ?, updated_at = datetime('now') WHERE id = ?")->execute([$defPw, $uid]);
                $affected[] = $uid;
            } elseif ($action === 'reset-sso') {
                $pdo->prepare("UPDATE users SET google_linked = 0, google_id = NULL, google_email = NULL, google_linked_at = NULL, updated_at = datetime('now') WHERE id = ?")->execute([$uid]);
                $pdo->prepare("DELETE FROM auth_sessions WHERE user_id = ?")->execute([$uid]);
                $pdo->prepare("DELETE FROM user_presence WHERE user_id = ?")->execute([$uid]);
                $affected[] = $uid;
            }
        }
        $pdo->commit();
        $allUsers = array_map('rowToUser', $pdo->query("SELECT * FROM users ORDER BY nama ASC")->fetchAll());
        sendJson([
            'success' => true,
            'action' => $action,
            'count' => count($affected),
            'affectedIds' => $affected,
            'skipped' => $skipped,
            'users' => $allUsers,
        ]);
    }

    // /users/by-email/:email
    if (count($segments) === 3 && $segments[0] === 'users' && $segments[1] === 'by-email' && $method === 'GET') {
        $email = urldecode($segments[2]);
        $stmt = $pdo->prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(google_email) = LOWER(?) LIMIT 1");
        $stmt->execute([$email, $email]);
        $u = $stmt->fetch();
        if (!$u) {
            sendJson(['error' => 'Peserta dengan email tersebut tidak ditemukan di database.'], 404);
        }
        sendJson(rowToUser($u));
    }

    // /users/import (Validasi ketat + Transaksi All-or-Nothing tanpa upsert diam-diam)
    if ($endpoint === 'users/import' && $method === 'POST') {
        $students = is_array($body['students'] ?? null) ? $body['students'] : [];
        $validateOnly = !empty($body['validate_only']);
        $existingUsers = $pdo->query("SELECT * FROM users")->fetchAll();

        if ($validateOnly) {
            sendJson(validateParticipantsPhp($students, $existingUsers));
        }

        $pdo->beginTransaction();
        $existingInTx = $pdo->query("SELECT * FROM users")->fetchAll();
        $validation = validateParticipantsPhp($students, $existingInTx);
        if (!$validation['isValid']) {
            $pdo->rollBack();
            sendJson(array_merge([
                'success' => false,
                'message' => 'Impor dibatalkan: terdapat data tidak valid atau duplikat.',
            ], $validation), 422);
        }

        $importedUsers = [];
        $stmt = $pdo->prepare("INSERT INTO users (
            id, username, password, nama, email, role, nisn, nis, nomor_ujian, jenis_kelamin,
            agama, kelas, tingkat, ruang, is_active, is_verified, login_token
        ) VALUES (?, ?, ?, ?, ?, 'student', ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)");

        foreach ($validation['validStudents'] as $s) {
            $uid = 'std-' . bin2hex(random_bytes(8));
            $loginToken = generateStudentLoginTokenPhp($s['nomor_ujian'] ?: $s['nisn']);
            $stmt->execute([
                $uid,
                $s['username'],
                $s['nis'],
                $s['nama'],
                $s['email'],
                $s['nisn'],
                $s['nis'],
                $s['nomor_ujian'],
                $s['jenis_kelamin'],
                $s['agama'],
                $s['kelas'],
                (int)$s['tingkat'],
                $s['ruang'],
                $loginToken,
            ]);
            $savedRow = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($uid))->fetch();
            $importedUsers[] = rowToUser($savedRow);
        }
        $pdo->commit();

        sendJson(['success' => true, 'count' => count($importedUsers), 'users' => $importedUsers]);
    }

    // /users/:id and subactions
    if (count($segments) >= 2 && $segments[0] === 'users') {
        $userId = urldecode($segments[1]);
        $sub = $segments[2] ?? '';

        if ($method === 'GET' && empty($sub)) {
            $stmt = $pdo->prepare("SELECT * FROM users WHERE id = ?");
            $stmt->execute([$userId]);
            $u = $stmt->fetch();
            if (!$u) sendJson(['error' => 'User tidak ditemukan.'], 404);
            sendJson(rowToUser($u));
        }

        if ($method === 'DELETE' && empty($sub)) {
            $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
            $stmt->execute([$userId]);
            sendJson(['success' => true]);
        }

        if ($method === 'PUT') {
            if ($sub === 'toggle-active') {
                $stmt = $pdo->prepare("UPDATE users SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$userId]);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            if ($sub === 'toggle-verified') {
                $stmt = $pdo->prepare("UPDATE users SET is_verified = CASE WHEN is_verified = 1 THEN 0 ELSE 1 END, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$userId]);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            if ($sub === 'reset-device') {
                $stmt = $pdo->prepare("UPDATE users SET active_device_id = NULL, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$userId]);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            if ($sub === 'change-password') {
                $stU = $pdo->prepare("SELECT * FROM users WHERE id = ? AND role = 'student' LIMIT 1");
                $stU->execute([$userId]);
                $uRow = $stU->fetch();
                if (!$uRow) sendJson(['success' => false, 'message' => 'Data peserta tidak ditemukan.'], 404);
                $oldPw = (string)($body['oldPassword'] ?? ($body['old_password'] ?? ''));
                $newPw = trim((string)($body['newPassword'] ?? ($body['new_password'] ?? '')));
                $stored = (string)($uRow['password'] ?: ($uRow['nis'] ?: ($uRow['nisn'] ?: '123456')));
                $isHash = !empty(password_get_info($stored)['algo']);
                $oldOk = $oldPw !== '' && ($isHash ? password_verify($oldPw, $stored) : hash_equals($stored, $oldPw));
                if (!$oldOk) {
                    sendJson(['success' => false, 'message' => 'Kata sandi saat ini tidak cocok. Silakan periksa kembali.'], 400);
                }
                if (strlen($newPw) < 6) {
                    sendJson(['success' => false, 'message' => 'Kata sandi baru minimal 6 karakter.'], 400);
                }
                $pdo->prepare("UPDATE users SET password = ?, updated_at = datetime('now') WHERE id = ?")->execute([$newPw, $userId]);
                $uFresh = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                $safeU = rowToUser($uFresh);
                $safeU['password'] = '';
                $safeU['login_token'] = '';
                sendJson(['success' => true, 'message' => 'Kata sandi berhasil diperbarui.', 'user' => $safeU]);
            }

            if ($sub === 'reset-password') {
                $stmt = $pdo->prepare("UPDATE users SET password = CASE WHEN nis IS NOT NULL AND TRIM(nis) != '' THEN TRIM(nis) WHEN nisn IS NOT NULL AND TRIM(nisn) != '' THEN TRIM(nisn) ELSE '123456' END, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$userId]);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            if ($sub === 'reset-sso') {
                // Pertahankan email profil peserta; putus tautan Google SSO & bersihkan sesi terkait
                $stmt = $pdo->prepare("UPDATE users SET google_linked = 0, google_id = NULL, google_email = NULL, google_linked_at = NULL, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$userId]);
                $pdo->prepare("DELETE FROM auth_sessions WHERE user_id = ?")->execute([$userId]);
                $pdo->prepare("DELETE FROM user_presence WHERE user_id = ?")->execute([$userId]);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            if ($sub === 'reset-token') {
                $stmt = $pdo->prepare("UPDATE users SET login_token = NULL, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$userId]);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            if ($sub === 'update-admin') {
                if ($callerRole !== 'admin') {
                    sendJson(['error' => 'Akses Ditolak: Proktor tidak diizinkan mengubah akun administrator.'], 403);
                }
                $targetId = $userId;
                $stmtCheck = $pdo->prepare("SELECT id FROM users WHERE id = ?");
                $stmtCheck->execute([$userId]);
                if (!$stmtCheck->fetch()) {
                    if ($userId === 'PROCTOR-01' || ($body['username'] ?? '') === 'proktor') {
                        $pRow = $pdo->query("SELECT id FROM users WHERE role = 'proctor' LIMIT 1")->fetch();
                        if ($pRow) $targetId = $pRow['id'];
                    } else if ($userId === 'ADMIN-SUPER-01' || ($body['username'] ?? '') === 'admin') {
                        $aRow = $pdo->query("SELECT id FROM users WHERE role = 'admin' LIMIT 1")->fetch();
                        if ($aRow) $targetId = $aRow['id'];
                    }
                }

                $sql = "UPDATE users SET nama = COALESCE(:nama, nama), username = COALESCE(:username, username), updated_at = datetime('now')";
                if (!empty($body['password'])) {
                    $sql .= ", password = :password";
                }
                if (!empty($body['email'])) {
                    $sql .= ", email = :email";
                }
                $sql .= " WHERE id = :id";
                $stmt = $pdo->prepare($sql);
                $params = [
                    ':id' => $targetId,
                    ':nama' => $body['nama'] ?? null,
                    ':username' => $body['username'] ?? null
                ];
                if (!empty($body['password'])) {
                    $params[':password'] = $body['password'];
                }
                if (!empty($body['email'])) {
                    $params[':email'] = $body['email'];
                }
                $stmt->execute($params);
                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($targetId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u)]);
            }

            // General student update
            if (empty($sub)) {
                $curStmt = $pdo->prepare("SELECT * FROM users WHERE id = ?");
                $curStmt->execute([$userId]);
                $curUser = $curStmt->fetch();
                if (!$curUser) {
                    sendJson(['success' => false, 'message' => 'Peserta tidak ditemukan.'], 404);
                }

                // Validasi penuh jika admin mengedit profil peserta (bukan sekadar update perangkat mandiri siswa)
                if ($callerRole === 'admin' && $curUser['role'] === 'student') {
                    $merged = array_merge($curUser, $body);
                    $others = $pdo->prepare("SELECT * FROM users WHERE id != ?");
                    $others->execute([$userId]);
                    $val = validateParticipantsPhp([$merged], $others->fetchAll());
                    if (!$val['isValid']) {
                        sendJson(array_merge(['success' => false, 'message' => $val['errors'][0]['description'] ?? 'Data peserta tidak valid.', 'field' => $val['errors'][0]['field'] ?? null], $val), 422);
                    }
                    $v = $val['validStudents'][0];
                    $body['nama'] = $v['nama'];
                    $body['nisn'] = $v['nisn'];
                    $body['nis'] = $v['nis'];
                    $body['nomor_ujian'] = $v['nomor_ujian'];
                    $body['username'] = $v['username'];
                    $body['email'] = $v['email'];
                    $body['jenis_kelamin'] = $v['jenis_kelamin'];
                    $body['agama'] = $v['agama'];
                    $body['kelas'] = $v['kelas'];
                    $body['tingkat'] = $v['tingkat'];
                    $body['ruang'] = $v['ruang'];
                }

                $newEmail = array_key_exists('email', $body) ? strtolower(trim((string)$body['email'])) : ($curUser['email'] ?? '');
                $emailChanged = $newEmail !== strtolower(trim((string)($curUser['email'] ?? '')));

                $stmt = $pdo->prepare("UPDATE users SET 
                    nama = COALESCE(:nama, nama),
                    username = COALESCE(:username, username),
                    password = COALESCE(:password, password),
                    email = :email,
                    nisn = COALESCE(:nisn, nisn),
                    nis = COALESCE(:nis, nis),
                    nomor_ujian = COALESCE(:nomor_ujian, nomor_ujian),
                    kelas = COALESCE(:kelas, kelas),
                    tingkat = COALESCE(:tingkat, tingkat),
                    ruang = COALESCE(:ruang, ruang),
                    jenis_kelamin = COALESCE(:jenis_kelamin, jenis_kelamin),
                    agama = COALESCE(:agama, agama),
                    active_device_id = :active_device_id,
                    login_token = COALESCE(:login_token, login_token),
                    google_linked = :google_linked,
                    google_id = :google_id,
                    google_email = :google_email,
                    google_linked_at = :google_linked_at,
                    updated_at = datetime('now')
                WHERE id = :id");

                $stmt->execute([
                    ':id' => $userId,
                    ':nama' => $body['nama'] ?? null,
                    ':username' => $body['username'] ?? null,
                    ':password' => (isset($body['password']) && trim((string)$body['password']) !== '') ? trim((string)$body['password']) : null,
                    ':email' => $newEmail,
                    ':nisn' => $body['nisn'] ?? null,
                    ':nis' => $body['nis'] ?? null,
                    ':nomor_ujian' => $body['nomor_ujian'] ?? null,
                    ':kelas' => $body['kelas'] ?? null,
                    ':tingkat' => isset($body['tingkat']) ? (int)$body['tingkat'] : null,
                    ':ruang' => $body['ruang'] ?? null,
                    ':jenis_kelamin' => $body['jenis_kelamin'] ?? null,
                    ':agama' => $body['agama'] ?? null,
                    ':active_device_id' => array_key_exists('active_device_id', $body) ? $body['active_device_id'] : $curUser['active_device_id'],
                    ':login_token' => $body['login_token'] ?? null,
                    ':google_linked' => $emailChanged ? 0 : (isset($body['google_linked']) ? ($body['google_linked'] ? 1 : 0) : (int)$curUser['google_linked']),
                    ':google_id' => $emailChanged ? null : (array_key_exists('google_id', $body) ? $body['google_id'] : $curUser['google_id']),
                    ':google_email' => $emailChanged ? null : (array_key_exists('google_email', $body) ? $body['google_email'] : $curUser['google_email']),
                    ':google_linked_at' => $emailChanged ? null : (array_key_exists('google_linked_at', $body) ? $body['google_linked_at'] : $curUser['google_linked_at']),
                ]);

                $u = $pdo->query("SELECT * FROM users WHERE id = " . $pdo->quote($userId))->fetch();
                sendJson(['success' => true, 'user' => rowToUser($u), 'emailChanged' => $emailChanged]);
            }
        }
    }

    // ── /exam-sessions ─────────────────────────────────────────
    if ($endpoint === 'exam-sessions' && $method === 'GET') {
        $rows = $pdo->query("SELECT * FROM exam_sessions ORDER BY created_at DESC")->fetchAll();
        sendJson(array_map('rowToExamSession', $rows));
    }

    if ($endpoint === 'exam-sessions' && $method === 'POST') {
        $id = $body['id'] ?? ('exam-' . bin2hex(random_bytes(6)));
        $isArchived = isset($body['is_archived']) ? ($body['is_archived'] ? 1 : 0) : 0;
        $isActive = isset($body['is_active']) ? ($body['is_active'] ? 1 : 0) : 1;

        $checkStmt = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
        $checkStmt->execute([$id]);
        $existing = $checkStmt->fetch();

        $rawExamToken = array_key_exists('exam_token', $body) ? strtoupper(trim((string)$body['exam_token'])) : ($existing['exam_token'] ?? '');
        $rawFinishToken = array_key_exists('finish_token', $body) ? strtoupper(trim((string)$body['finish_token'])) : ($existing['finish_token'] ?? '');
        $unchangedExamToken = $existing && $rawExamToken === (string)$existing['exam_token'];
        $unchangedFinishToken = $existing && $rawFinishToken === (string)$existing['finish_token'];

        if ($rawExamToken !== '' && !$unchangedExamToken && !preg_match('/^[A-Z]{1,10}$/', $rawExamToken)) {
            sendJson(['success' => false, 'error' => 'Token mulai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.', 'message' => 'Token mulai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.'], 422);
        }
        if ($rawFinishToken !== '' && !$unchangedFinishToken && !preg_match('/^[A-Z]{1,10}$/', $rawFinishToken)) {
            sendJson(['success' => false, 'error' => 'Token selesai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.', 'message' => 'Token selesai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.'], 422);
        }

        $autoShowStart = array_key_exists('auto_show_start_token', $body)
            ? ($body['auto_show_start_token'] ? 1 : 0)
            : ($existing && isset($existing['auto_show_start_token']) ? (int)$existing['auto_show_start_token'] : 1);

        $leadOverride = $existing && array_key_exists('finish_token_lead_minutes', $existing) ? $existing['finish_token_lead_minutes'] : null;
        if (array_key_exists('finish_token_lead_minutes', $body)) {
            if ($body['finish_token_lead_minutes'] === null || trim((string)$body['finish_token_lead_minutes']) === '') {
                $leadOverride = null;
            } else {
                $leadOverride = max(0, (int)$body['finish_token_lead_minutes']);
            }
        }

        if ($existing) {
            $stmt = $pdo->prepare("UPDATE exam_sessions SET
                subject = :subject,
                title = :title,
                session_group = :session_group,
                description = :description,
                grade_level = :grade_level,
                is_active = :is_active,
                is_archived = :is_archived,
                gform_base_url = :gform_base_url,
                respon_base_url = :respon_base_url,
                exam_token = :exam_token,
                finish_token = :finish_token,
                start_time = :start_time,
                end_time = :end_time,
                duration_minutes = :duration_minutes,
                auto_show_start_token = :auto_show_start_token,
                finish_token_lead_minutes = :finish_token_lead_minutes,
                score_max = :score_max,
                score_weight = :score_weight,
                score_formula = :score_formula,
                score_status = :score_status,
                updated_at = datetime('now')
            WHERE id = :id");
        } else {
            $stmt = $pdo->prepare("INSERT INTO exam_sessions (
                id, subject, title, session_group, description, grade_level, is_active, is_archived,
                gform_base_url, respon_base_url, exam_token, finish_token, start_time, end_time, duration_minutes,
                auto_show_start_token, finish_token_lead_minutes,
                score_max, score_weight, score_formula, score_status, created_at, updated_at
            ) VALUES (
                :id, :subject, :title, :session_group, :description, :grade_level, :is_active, :is_archived,
                :gform_base_url, :respon_base_url, :exam_token, :finish_token, :start_time, :end_time, :duration_minutes,
                :auto_show_start_token, :finish_token_lead_minutes,
                :score_max, :score_weight, :score_formula, :score_status, datetime('now'), datetime('now')
            )");
        }

        $stmt->execute([
            ':id' => $id,
            ':subject' => $body['subject'] ?? 'Mata Pelajaran Umum',
            ':title' => $body['title'] ?? 'Ujian Baru',
            ':session_group' => $body['session_group'] ?? 'Asesmen Tengah Semester (ATS)',
            ':description' => $body['description'] ?? '',
            ':grade_level' => (int)($body['grade_level'] ?? 12),
            ':is_active' => $isActive,
            ':is_archived' => $isArchived,
            ':gform_base_url' => $body['gform_base_url'] ?? '',
            ':respon_base_url' => $body['respon_base_url'] ?? '',
            ':exam_token' => $rawExamToken,
            ':finish_token' => $rawFinishToken,
            ':start_time' => $body['start_time'] ?? '',
            ':end_time' => $body['end_time'] ?? '',
            ':duration_minutes' => (int)($body['duration_minutes'] ?? 60),
            ':auto_show_start_token' => $autoShowStart,
            ':finish_token_lead_minutes' => $leadOverride,
            ':score_max' => (float)($body['score_max'] ?? ($existing['score_max'] ?? 100)),
            ':score_weight' => (float)($body['score_weight'] ?? ($existing['score_weight'] ?? 100)),
            ':score_formula' => $body['score_formula'] ?? ($existing['score_formula'] ?? 'linear'),
            ':score_status' => $body['score_status'] ?? ($existing['score_status'] ?? 'draft')
        ]);

        $nextApiId = array_key_exists('gform_api_id', $body) ? trim((string)$body['gform_api_id']) : ($existing['gform_api_id'] ?? '');
        $nextReqVerify = array_key_exists('require_gform_submit_verify', $body) ? ($body['require_gform_submit_verify'] ? 1 : 0) : (int)($existing['require_gform_submit_verify'] ?? 0);
        $nextValidQ = array_key_exists('valid_question_count', $body) ? max(0, (int)$body['valid_question_count']) : max(0, (int)($existing['valid_question_count'] ?? 0));
        $pdo->prepare("UPDATE exam_sessions SET gform_api_id = ?, require_gform_submit_verify = ?, valid_question_count = ? WHERE id = ?")->execute([$nextApiId, $nextReqVerify, $nextValidQ, $id]);

        $saved = $pdo->query("SELECT * FROM exam_sessions WHERE id = " . $pdo->quote($id))->fetch();
        sendJson(['success' => true, 'exam' => rowToExamSession($saved)]);
    }

    if ($endpoint === 'exam-sessions/bulk' && $method === 'POST') {
        $action = (string)($body['action'] ?? '');
        $examIds = array_values(array_unique(array_filter(array_map(fn($x) => trim((string)$x), is_array($body['examIds'] ?? null) ? $body['examIds'] : []))));
        if (!in_array($action, ['archive', 'restore', 'delete'], true) || count($examIds) === 0) {
            sendJson(['success' => false, 'message' => 'Aksi massal atau daftar soal tidak valid.'], 400);
        }
        $pdo->beginTransaction();
        $count = 0;
        foreach ($examIds as $eid) {
            if ($action === 'archive') {
                $st = $pdo->prepare("UPDATE exam_sessions SET is_archived = 1, is_active = 0, updated_at = datetime('now') WHERE id = ?");
                $st->execute([$eid]);
                $count += $st->rowCount();
            } elseif ($action === 'restore') {
                $st = $pdo->prepare("UPDATE exam_sessions SET is_archived = 0, is_active = 1, updated_at = datetime('now') WHERE id = ?");
                $st->execute([$eid]);
                $count += $st->rowCount();
            } elseif ($action === 'delete') {
                $st = $pdo->prepare("DELETE FROM exam_sessions WHERE id = ?");
                $st->execute([$eid]);
                $count += $st->rowCount();
            }
        }
        $pdo->commit();
        $rows = array_map('rowToExamSession', $pdo->query("SELECT * FROM exam_sessions ORDER BY created_at DESC")->fetchAll());
        sendJson(['success' => true, 'action' => $action, 'count' => $count, 'examSessions' => $rows]);
    }

    if (count($segments) >= 2 && $segments[0] === 'exam-sessions') {
        $examId = urldecode($segments[1]);
        $sub = $segments[2] ?? '';

        if ($method === 'GET' && empty($sub)) {
            $stmt = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
            $stmt->execute([$examId]);
            $ex = $stmt->fetch();
            if (!$ex) sendJson(['error' => 'Sesi ujian tidak ditemukan.'], 404);
            sendJson(rowToExamSession($ex));
        }

        if ($method === 'DELETE' && empty($sub)) {
            $stmt = $pdo->prepare("DELETE FROM exam_sessions WHERE id = ?");
            $stmt->execute([$examId]);
            sendJson(['success' => true]);
        }

        if ($method === 'PUT') {
            if ($sub === 'archive') {
                $stmt = $pdo->prepare("UPDATE exam_sessions SET is_archived = 1, is_active = 0, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$examId]);
                $ex = $pdo->query("SELECT * FROM exam_sessions WHERE id = " . $pdo->quote($examId))->fetch();
                sendJson(['success' => true, 'exam' => rowToExamSession($ex)]);
            }

            if ($sub === 'restore') {
                $stmt = $pdo->prepare("UPDATE exam_sessions SET is_archived = 0, is_active = 1, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$examId]);
                $ex = $pdo->query("SELECT * FROM exam_sessions WHERE id = " . $pdo->quote($examId))->fetch();
                sendJson(['success' => true, 'exam' => rowToExamSession($ex)]);
            }

            if ($sub === 'toggle-active') {
                $stmt = $pdo->prepare("UPDATE exam_sessions SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END, updated_at = datetime('now') WHERE id = ?");
                $stmt->execute([$examId]);
                $ex = $pdo->query("SELECT * FROM exam_sessions WHERE id = " . $pdo->quote($examId))->fetch();
                sendJson(['success' => true, 'exam' => rowToExamSession($ex)]);
            }

            if (empty($sub)) {
                $check = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
                $check->execute([$examId]);
                $cur = $check->fetch();
                if (!$cur) {
                    sendJson(['error' => 'Sesi ujian tidak ditemukan.'], 404);
                }

                $newExamToken = array_key_exists('exam_token', $body) ? strtoupper(trim((string)$body['exam_token'])) : ($cur['exam_token'] ?? '');
                $newFinishToken = array_key_exists('finish_token', $body) ? strtoupper(trim((string)$body['finish_token'])) : ($cur['finish_token'] ?? '');
                if ($newExamToken !== '' && $newExamToken !== strtoupper(trim((string)($cur['exam_token'] ?? ''))) && !preg_match('/^[A-Z]{1,10}$/', $newExamToken)) {
                    sendJson(['success' => false, 'error' => 'Token mulai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.', 'message' => 'Token mulai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.'], 422);
                }
                if ($newFinishToken !== '' && $newFinishToken !== strtoupper(trim((string)($cur['finish_token'] ?? ''))) && !preg_match('/^[A-Z]{1,10}$/', $newFinishToken)) {
                    sendJson(['success' => false, 'error' => 'Token selesai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.', 'message' => 'Token selesai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.'], 422);
                }

                $autoShowStart = array_key_exists('auto_show_start_token', $body)
                    ? ($body['auto_show_start_token'] ? 1 : 0)
                    : (isset($cur['auto_show_start_token']) ? (int)$cur['auto_show_start_token'] : 1);

                $leadOverride = array_key_exists('finish_token_lead_minutes', $cur) ? $cur['finish_token_lead_minutes'] : null;
                if (array_key_exists('finish_token_lead_minutes', $body)) {
                    if ($body['finish_token_lead_minutes'] === null || trim((string)$body['finish_token_lead_minutes']) === '') {
                        $leadOverride = null;
                    } else {
                        $leadOverride = max(0, (int)$body['finish_token_lead_minutes']);
                    }
                }

                $nextApiId = array_key_exists('gform_api_id', $body) ? trim((string)$body['gform_api_id']) : ($cur['gform_api_id'] ?? '');
                $nextReqVerify = $nextApiId !== ''
                    ? (array_key_exists('require_gform_submit_verify', $body) ? ($body['require_gform_submit_verify'] ? 1 : 0) : (int)($cur['require_gform_submit_verify'] ?? 0))
                    : 0;
                $nextValidQ = array_key_exists('valid_question_count', $body) ? max(0, (int)$body['valid_question_count']) : max(0, (int)($cur['valid_question_count'] ?? 0));
                $nextScoreMax = array_key_exists('score_max', $body) ? max(1, (float)$body['score_max']) : max(1, (float)($cur['score_max'] ?? 100));
                $nextScoreWeight = array_key_exists('score_weight', $body) ? max(1, min(100, (float)$body['score_weight'])) : max(1, min(100, (float)($cur['score_weight'] ?? 100)));
                $nextScoreFormula = array_key_exists('score_formula', $body) ? trim((string)$body['score_formula']) : ($cur['score_formula'] ?? 'linear');
                $nextScoreStatus = array_key_exists('score_status', $body) ? trim((string)$body['score_status']) : ($cur['score_status'] ?? 'draft');

                $stmt = $pdo->prepare("UPDATE exam_sessions SET 
                    subject = :subject,
                    title = :title,
                    session_group = :session_group,
                    description = :description,
                    grade_level = :grade_level,
                    is_active = :is_active,
                    is_archived = :is_archived,
                    gform_base_url = :gform_base_url,
                    respon_base_url = :respon_base_url,
                    gform_api_id = :gform_api_id,
                    require_gform_submit_verify = :require_gform_submit_verify,
                    valid_question_count = :valid_question_count,
                    exam_token = :exam_token,
                    finish_token = :finish_token,
                    start_time = :start_time,
                    end_time = :end_time,
                    duration_minutes = :duration_minutes,
                    auto_show_start_token = :auto_show_start_token,
                    finish_token_lead_minutes = :finish_token_lead_minutes,
                    score_max = :score_max,
                    score_weight = :score_weight,
                    score_formula = :score_formula,
                    score_status = :score_status,
                    updated_at = datetime('now')
                WHERE id = :id");

                $stmt->execute([
                    ':id' => $examId,
                    ':subject' => array_key_exists('subject', $body) ? trim((string)$body['subject']) : $cur['subject'],
                    ':title' => array_key_exists('title', $body) ? trim((string)$body['title']) : $cur['title'],
                    ':session_group' => array_key_exists('session_group', $body) ? trim((string)$body['session_group']) : $cur['session_group'],
                    ':description' => array_key_exists('description', $body) ? trim((string)$body['description']) : ($cur['description'] ?? ''),
                    ':grade_level' => array_key_exists('grade_level', $body) ? (int)$body['grade_level'] : (int)$cur['grade_level'],
                    ':is_active' => array_key_exists('is_active', $body) ? ($body['is_active'] ? 1 : 0) : (int)$cur['is_active'],
                    ':is_archived' => array_key_exists('is_archived', $body) ? ($body['is_archived'] ? 1 : 0) : (int)$cur['is_archived'],
                    ':gform_base_url' => array_key_exists('gform_base_url', $body) ? trim((string)$body['gform_base_url']) : ($cur['gform_base_url'] ?? ''),
                    ':respon_base_url' => array_key_exists('respon_base_url', $body) ? trim((string)$body['respon_base_url']) : ($cur['respon_base_url'] ?? ''),
                    ':gform_api_id' => $nextApiId,
                    ':require_gform_submit_verify' => $nextReqVerify,
                    ':valid_question_count' => $nextValidQ,
                    ':exam_token' => $newExamToken,
                    ':finish_token' => $newFinishToken,
                    ':start_time' => array_key_exists('start_time', $body) ? trim((string)$body['start_time']) : ($cur['start_time'] ?? ''),
                    ':end_time' => array_key_exists('end_time', $body) ? trim((string)$body['end_time']) : ($cur['end_time'] ?? ''),
                    ':duration_minutes' => array_key_exists('duration_minutes', $body) ? (int)$body['duration_minutes'] : (int)$cur['duration_minutes'],
                    ':auto_show_start_token' => $autoShowStart,
                    ':finish_token_lead_minutes' => $leadOverride,
                    ':score_max' => $nextScoreMax,
                    ':score_weight' => $nextScoreWeight,
                    ':score_formula' => $nextScoreFormula,
                    ':score_status' => $nextScoreStatus,
                ]);

                // Hitung ulang score_final untuk sesi yang masih berstatus draft
                if ($nextScoreStatus === 'draft') {
                    $scRows = $pdo->prepare("SELECT id, score_raw FROM exam_scores WHERE exam_session_id = ?");
                    $scRows->execute([$examId]);
                    $updSc = $pdo->prepare("UPDATE exam_scores SET score_final = ?, score_max = ?, updated_at = datetime('now') WHERE id = ?");
                    foreach ($scRows->fetchAll() as $sr) {
                        $raw = (float)($sr['score_raw'] ?? 0);
                        $final = $nextScoreFormula === 'raw'
                            ? min(100, round($raw, 2))
                            : round(($raw / max(1, $nextScoreMax)) * $nextScoreWeight, 2);
                        $updSc->execute([$final, $nextScoreMax, $sr['id']]);
                    }
                }

                $ex = $pdo->query("SELECT * FROM exam_sessions WHERE id = " . $pdo->quote($examId))->fetch();
                sendJson(['success' => true, 'exam' => rowToExamSession($ex)]);
            }
        }
    }

    // ── /attempts ──────────────────────────────────────────────
    if ($endpoint === 'attempts' && $method === 'GET') {
        $rows = $pdo->query("SELECT * FROM student_attempts ORDER BY updated_at DESC")->fetchAll();
        sendJson(array_map('rowToAttempt', $rows));
    }

    if ($endpoint === 'attempts' && $method === 'POST') {
        $id = $body['id'] ?? ('att-' . bin2hex(random_bytes(6)));
        $stmt = $pdo->prepare("INSERT INTO student_attempts (
            id, student_id, student_name, student_nisn, student_kelas, student_tingkat,
            exam_session_id, exam_title, status, violation_count, time_spent_seconds,
            last_violation_reason, ping_latency_ms, last_ping_at, started_at
        ) VALUES (
            :id, :student_id, :student_name, :student_nisn, :student_kelas, :student_tingkat,
            :exam_session_id, :exam_title, :status, :violation_count, :time_spent_seconds,
            :last_violation_reason, :ping_latency_ms, :last_ping_at, COALESCE(:started_at, datetime('now'))
        ) ON CONFLICT(student_id, exam_session_id) DO UPDATE SET
            status = excluded.status,
            violation_count = excluded.violation_count,
            time_spent_seconds = excluded.time_spent_seconds,
            last_violation_reason = excluded.last_violation_reason,
            ping_latency_ms = excluded.ping_latency_ms,
            last_ping_at = excluded.last_ping_at,
            updated_at = datetime('now')
        ");

        $stmt->execute([
            ':id' => $id,
            ':student_id' => $body['student_id'],
            ':student_name' => $body['student_name'] ?? '',
            ':student_nisn' => $body['student_nisn'] ?? '',
            ':student_kelas' => $body['student_kelas'] ?? '',
            ':student_tingkat' => (int)($body['student_tingkat'] ?? 0),
            ':exam_session_id' => $body['exam_session_id'],
            ':exam_title' => $body['exam_title'] ?? '',
            ':status' => $body['status'] ?? 'IN_PROGRESS',
            ':violation_count' => (int)($body['violation_count'] ?? 0),
            ':time_spent_seconds' => (int)($body['time_spent_seconds'] ?? 0),
            ':last_violation_reason' => $body['last_violation_reason'] ?? '',
            ':ping_latency_ms' => isset($body['ping_latency_ms']) ? (int)$body['ping_latency_ms'] : null,
            ':last_ping_at' => $body['last_ping_at'] ?? date('Y-m-d H:i:s'),
            ':started_at' => $body['started_at'] ?? null,
        ]);

        $stmt2 = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
        $stmt2->execute([$body['student_id'], $body['exam_session_id']]);
        $row = $stmt2->fetch();
        sendJson(rowToAttempt($row));
    }

    if ($endpoint === 'attempts/bulk' && $method === 'POST') {
        $action = $body['action'] ?? '';
        $sIds = $body['studentIds'] ?? [];
        $eId = $body['examSessionId'] ?? '';
        $count = 0;

        if (!empty($sIds) && !empty($eId)) {
            $inClause = implode(',', array_map([$pdo, 'quote'], $sIds));
            if ($action === 'reset') {
                $pdo->beginTransaction();
                $stmt = $pdo->prepare("UPDATE student_attempts SET
                    status = 'RESET_BY_PROCTOR',
                    violation_count = 0,
                    time_spent_seconds = 0,
                    last_violation_reason = '',
                    completed_at = NULL,
                    last_completed_at = COALESCE(last_completed_at, completed_at),
                    attempt_revision = COALESCE(attempt_revision, 1) + 1,
                    reset_at = datetime('now'),
                    is_proctor_action = 1,
                    is_reset_violations = 1,
                    updated_at = datetime('now')
                    WHERE exam_session_id = ? AND student_id IN ($inClause)");
                $stmt->execute([$eId]);
                $count = $stmt->rowCount();
                // Kosongkan presensi HADIR otomatis untuk siklus baru; pertahankan SAKIT/IZIN/ALPHA/DISPENSASI
                $pdo->prepare("DELETE FROM exam_attendance WHERE exam_session_id = ? AND status = 'HADIR' AND student_id IN ($inClause)")->execute([$eId]);
                $pdo->commit();
            } elseif ($action === 'complete') {
                $stmt = $pdo->prepare("UPDATE student_attempts SET status = 'COMPLETED', completed_at = datetime('now'), completion_count = COALESCE(completion_count, 0) + 1, last_completed_at = datetime('now'), is_proctor_action = 1, updated_at = datetime('now') WHERE exam_session_id = ? AND student_id IN ($inClause)");
                $stmt->execute([$eId]);
                $count = $stmt->rowCount();
            } elseif ($action === 'not-started') {
                $stmt = $pdo->prepare("DELETE FROM student_attempts WHERE exam_session_id = ? AND student_id IN ($inClause)");
                $stmt->execute([$eId]);
                $count = $stmt->rowCount();
                $pdo->prepare("DELETE FROM exam_attendance WHERE exam_session_id = ? AND student_id IN ($inClause)")->execute([$eId]);
            }
        }
        sendJson(['success' => true, 'count' => $count]);
    }

    // /attempts/:studentId/:examId/...
    if (count($segments) >= 3 && $segments[0] === 'attempts') {
        $studentId = urldecode($segments[1]);
        $examId = urldecode($segments[2]);
        $sub = $segments[3] ?? '';

        if ($method === 'GET' && empty($sub)) {
            $stmt = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
            $stmt->execute([$studentId, $examId]);
            $a = $stmt->fetch();
            sendJson($a ? rowToAttempt($a) : null);
        }

        if ($method === 'POST' && $sub === 'start') {
            $stU = $pdo->prepare("SELECT * FROM users WHERE id = ?");
            $stU->execute([$studentId]);
            $student = $stU->fetch();
            if (!$student || $student['role'] !== 'student') {
                sendJson(['success' => false, 'message' => 'Akun peserta tidak ditemukan.'], 404);
            }
            if (!intToBool($student['is_active'])) {
                sendJson(['success' => false, 'message' => 'Akun peserta dinonaktifkan.'], 403);
            }
            if (!intToBool($student['is_verified'])) {
                sendJson(['success' => false, 'message' => 'Akun peserta belum diverifikasi panitia.'], 403);
            }

            $stE = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
            $stE->execute([$examId]);
            $exam = $stE->fetch();
            if (!$exam) {
                sendJson(['success' => false, 'message' => 'Sesi ujian tidak ditemukan.'], 404);
            }
            if (!intToBool($exam['is_active']) || intToBool($exam['is_archived'])) {
                sendJson(['success' => false, 'message' => 'Sesi ujian tidak aktif atau sudah diarsipkan.'], 403);
            }
            if ((int)$exam['grade_level'] > 0 && (int)$student['tingkat'] > 0 && (int)$exam['grade_level'] !== (int)$student['tingkat']) {
                sendJson(['success' => false, 'message' => 'Sesi ujian ini bukan untuk tingkat kelas Anda.'], 403);
            }

            $modeRow = $pdo->query("SELECT app_mode FROM app_mode_config WHERE id = 'singleton'")->fetch();
            $isServerSimMode = $modeRow && ($modeRow['app_mode'] ?? 'production') === 'simulation';

            if (!$isServerSimMode) {
                $nowTs = time();
                if (!empty($exam['start_time'])) {
                    $startTs = strtotime($exam['start_time']);
                    if ($startTs !== false && $nowTs < $startTs) {
                        sendJson(['success' => false, 'message' => 'Ujian belum dimulai sesuai jadwal server.'], 403);
                    }
                }
                if (!empty($exam['end_time'])) {
                    $endTs = strtotime($exam['end_time']);
                    if ($endTs !== false && $nowTs > $endTs) {
                        sendJson(['success' => false, 'message' => 'Waktu pelaksanaan ujian telah berakhir.'], 403);
                    }
                }
            }

            $expectedToken = trim((string)($exam['exam_token'] ?? ''));
            if ($expectedToken !== '') {
                $reqToken = trim((string)($body['examToken'] ?? ($body['exam_token'] ?? '')));
                if ($reqToken === '') {
                    sendJson(['success' => false, 'message' => 'Token mulai ujian wajib dimasukkan sebelum membuka soal.'], 403);
                }
                if (strtoupper($reqToken) !== strtoupper($expectedToken)) {
                    sendJson(['success' => false, 'message' => 'Token mulai ujian salah atau milik sesi ujian lain.'], 403);
                }
            }

            $nowIso = gmdate('Y-m-d\TH:i:s.000\Z');
            $stA = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
            $stA->execute([$studentId, $examId]);
            $existing = $stA->fetch();

            if ($existing) {
                if ($existing['status'] === 'COMPLETED') {
                    sendJson(['success' => false, 'attempt' => rowToAttempt($existing), 'message' => 'Ujian sudah selesai dikerjakan. Hubungi pengawas untuk reset jika perlu mengerjakan ulang.'], 409);
                }
                if ($existing['status'] === 'LOCKED') {
                    sendJson(['success' => false, 'attempt' => rowToAttempt($existing), 'message' => 'Sesi ujian sedang terkunci akibat pelanggaran. Hubungi pengawas untuk membuka kunci.'], 409);
                }
                if ($existing['status'] === 'RESET_BY_PROCTOR') {
                    $pdo->prepare("UPDATE student_attempts SET
                        status = 'IN_PROGRESS',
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
                        WHERE id = ?")->execute([
                        $nowIso, $nowIso, $student['nama'], $student['nisn'], $student['kelas'],
                        (int)$student['tingkat'], $exam['title'], $existing['id']
                    ]);
                    $stA->execute([$studentId, $examId]);
                    sendJson(['success' => true, 'resumed' => false, 'attempt' => rowToAttempt($stA->fetch())]);
                }
                $pdo->prepare("UPDATE student_attempts SET status = 'IN_PROGRESS', updated_at = ? WHERE id = ?")->execute([$nowIso, $existing['id']]);
                $stA->execute([$studentId, $examId]);
                sendJson(['success' => true, 'resumed' => true, 'attempt' => rowToAttempt($stA->fetch())]);
            }

            $newId = 'att-' . bin2hex(random_bytes(8));
            $pdo->prepare("INSERT INTO student_attempts (
                id, student_id, student_name, student_nisn, student_kelas, student_tingkat,
                exam_session_id, exam_title, status, violation_count, time_spent_seconds,
                last_violation_reason, started_at, completed_at, updated_at,
                is_proctor_action, is_reset_violations, attempt_revision, completion_count, last_completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS', 0, 0, '', ?, NULL, ?, 0, 0, 1, 0, NULL)")->execute([
                $newId, $studentId, $student['nama'], $student['nisn'], $student['kelas'],
                (int)$student['tingkat'], $examId, $exam['title'], $nowIso, $nowIso
            ]);
            $stA->execute([$studentId, $examId]);
            sendJson(['success' => true, 'resumed' => false, 'attempt' => rowToAttempt($stA->fetch())]);
        }

        if ($method === 'POST' && $sub === 'finish') {
            $pdo->beginTransaction();
            $stA = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
            $stA->execute([$studentId, $examId]);
            $existing = $stA->fetch();
            if (!$existing) {
                $pdo->rollBack();
                sendJson(['success' => false, 'message' => 'Data pengerjaan ujian tidak ditemukan.'], 404);
            }

            $expectedRev = (int)($existing['attempt_revision'] ?? 1);
            $clientRev = isset($body['attemptRevision']) ? (int)$body['attemptRevision'] : (isset($body['attempt_revision']) ? (int)$body['attempt_revision'] : null);
            if ($clientRev !== null && $clientRev !== $expectedRev) {
                $pdo->rollBack();
                sendJson(['success' => false, 'stale' => true, 'attempt' => rowToAttempt($existing), 'message' => 'Sesi ujian sudah direset oleh pengawas. Penyelesaian dari sesi lama ditolak.'], 409);
            }
            if ($existing['status'] === 'RESET_BY_PROCTOR') {
                $pdo->rollBack();
                sendJson(['success' => false, 'stale' => true, 'attempt' => rowToAttempt($existing), 'message' => 'Pekerjaan telah direset pengawas sebelum selesai disimpan.'], 409);
            }
            if ($existing['status'] === 'LOCKED') {
                $pdo->rollBack();
                sendJson(['success' => false, 'attempt' => rowToAttempt($existing), 'message' => 'Layar ujian sedang terkunci. Minta pengawas membuka kunci terlebih dahulu sebelum menyelesaikan ujian.'], 403);
            }

            $stAtt = $pdo->prepare("SELECT * FROM exam_attendance WHERE exam_session_id = ? AND student_id = ?");
            if ($existing['status'] === 'COMPLETED') {
                $stAtt->execute([$examId, $studentId]);
                $attRow = $stAtt->fetch();
                if (!$attRow) {
                    $attId = 'attd-' . bin2hex(random_bytes(8));
                    $pdo->prepare("INSERT INTO exam_attendance (id, exam_session_id, student_id, status, keterangan, updated_by, updated_at)
                        VALUES (?, ?, ?, 'HADIR', 'Selesai Ujian', 'Sistem Peserta', datetime('now'))
                        ON CONFLICT(exam_session_id, student_id) DO UPDATE SET status='HADIR', keterangan='Selesai Ujian', updated_by='Sistem Peserta', updated_at=datetime('now')")->execute([$attId, $examId, $studentId]);
                    $stAtt->execute([$examId, $studentId]);
                    $attRow = $stAtt->fetch();
                }
                $pdo->commit();
                sendJson(['success' => true, 'idempotent' => true, 'attempt' => rowToAttempt($existing), 'attendance' => rowToAttendance($attRow)]);
            }

            $nowIso = gmdate('Y-m-d\TH:i:s.000\Z');
            $reqTime = isset($body['timeSpentSeconds']) ? (int)$body['timeSpentSeconds'] : (isset($body['time_spent_seconds']) ? (int)$body['time_spent_seconds'] : (int)$existing['time_spent_seconds']);
            $finalTime = max((int)$existing['time_spent_seconds'], $reqTime);

            $pdo->prepare("UPDATE student_attempts SET
                status = 'COMPLETED',
                time_spent_seconds = ?,
                completed_at = ?,
                completion_count = COALESCE(completion_count, 0) + 1,
                last_completed_at = ?,
                updated_at = ?,
                is_proctor_action = 0
                WHERE id = ?")->execute([$finalTime, $nowIso, $nowIso, $nowIso, $existing['id']]);

            $attId = 'attd-' . bin2hex(random_bytes(8));
            $pdo->prepare("INSERT INTO exam_attendance (id, exam_session_id, student_id, status, keterangan, updated_by, updated_at)
                VALUES (?, ?, ?, 'HADIR', 'Selesai Ujian', 'Sistem Peserta', ?)
                ON CONFLICT(exam_session_id, student_id) DO UPDATE SET
                    status = 'HADIR',
                    keterangan = 'Selesai Ujian',
                    updated_by = 'Sistem Peserta',
                    updated_at = excluded.updated_at")->execute([$attId, $examId, $studentId, $nowIso]);

            $stA->execute([$studentId, $examId]);
            $savedAttempt = $stA->fetch();
            $stAtt->execute([$examId, $studentId]);
            $savedAtt = $stAtt->fetch();
            $pdo->commit();

            sendJson(['success' => true, 'idempotent' => false, 'attempt' => rowToAttempt($savedAttempt), 'attendance' => rowToAttendance($savedAtt)]);
        }

        if ($method === 'DELETE' && empty($sub)) {
            $stmt = $pdo->prepare("DELETE FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
            $stmt->execute([$studentId, $examId]);
            $pdo->prepare("DELETE FROM exam_attendance WHERE student_id = ? AND exam_session_id = ?")->execute([$studentId, $examId]);
            sendJson(['success' => true]);
        }

        if ($method === 'PUT') {
            if ($sub === 'unlock') {
                $stmt = $pdo->prepare("UPDATE student_attempts SET status = 'IN_PROGRESS', violation_count = 0, last_violation_reason = '', unlocked_at = datetime('now'), is_proctor_action = 1, is_reset_violations = 1, updated_at = datetime('now') WHERE student_id = ? AND exam_session_id = ?");
                $stmt->execute([$studentId, $examId]);
            } elseif ($sub === 'reset-violations') {
                $stmt = $pdo->prepare("UPDATE student_attempts SET violation_count = 0, last_violation_reason = '', is_reset_violations = 1, status = CASE WHEN status = 'LOCKED' THEN 'IN_PROGRESS' ELSE status END, updated_at = datetime('now') WHERE student_id = ? AND exam_session_id = ?");
                $stmt->execute([$studentId, $examId]);
            } elseif ($sub === 'reset-work') {
                $pdo->beginTransaction();
                $stCheck = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
                $stCheck->execute([$studentId, $examId]);
                $ex = $stCheck->fetch();
                if ($ex) {
                    $stmt = $pdo->prepare("UPDATE student_attempts SET
                        status = 'RESET_BY_PROCTOR',
                        violation_count = 0,
                        time_spent_seconds = 0,
                        last_violation_reason = '',
                        completed_at = NULL,
                        last_completed_at = COALESCE(last_completed_at, completed_at),
                        attempt_revision = COALESCE(attempt_revision, 1) + 1,
                        reset_at = datetime('now'),
                        is_proctor_action = 1,
                        is_reset_violations = 1,
                        updated_at = datetime('now')
                        WHERE student_id = ? AND exam_session_id = ?");
                    $stmt->execute([$studentId, $examId]);
                }
                // Kosongkan presensi HADIR otomatis untuk siklus baru; pertahankan SAKIT/IZIN/ALPHA/DISPENSASI
                $pdo->prepare("DELETE FROM exam_attendance WHERE exam_session_id = ? AND student_id = ? AND status = 'HADIR'")->execute([$examId, $studentId]);
                $pdo->commit();
            } elseif ($sub === 'complete') {
                $pdo->beginTransaction();
                $stmt = $pdo->prepare("UPDATE student_attempts SET status = 'COMPLETED', completed_at = datetime('now'), completion_count = COALESCE(completion_count, 0) + 1, last_completed_at = datetime('now'), is_proctor_action = 1, updated_at = datetime('now') WHERE student_id = ? AND exam_session_id = ?");
                $stmt->execute([$studentId, $examId]);
                $attId = 'attd-' . bin2hex(random_bytes(8));
                $pdo->prepare("INSERT INTO exam_attendance (id, exam_session_id, student_id, status, keterangan, updated_by, updated_at)
                    VALUES (?, ?, ?, 'HADIR', 'Selesai (Diatur Pengawas)', 'Pengawas', datetime('now'))
                    ON CONFLICT(exam_session_id, student_id) DO UPDATE SET status='HADIR', keterangan='Selesai (Diatur Pengawas)', updated_by='Pengawas', updated_at=datetime('now')")->execute([$attId, $examId, $studentId]);
                $pdo->commit();
            } elseif ($sub === 'update-time' || $sub === 'heartbeat') {
                $stCur = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
                $stCur->execute([$studentId, $examId]);
                $curA = $stCur->fetch();
                if ($curA) {
                    $expectedRev = (int)($curA['attempt_revision'] ?? 1);
                    $clientRev = isset($body['attemptRevision']) ? (int)$body['attemptRevision'] : (isset($body['attempt_revision']) ? (int)$body['attempt_revision'] : null);
                    if (($clientRev !== null && $clientRev !== $expectedRev) || in_array($curA['status'], ['COMPLETED', 'RESET_BY_PROCTOR'], true)) {
                        sendJson(['success' => false, 'stale' => true, 'attempt' => rowToAttempt($curA), 'message' => 'Heartbeat ditolak karena sesi ujian telah selesai atau direset oleh pengawas.'], 409);
                    }
                    $curSpent = (int)($curA['time_spent_seconds'] ?? 0);
                    $elapsedSrv = !empty($curA['started_at']) ? max(0, time() - (int)strtotime($curA['started_at'])) : 0;
                    $reqSpent = isset($body['timeSpentSeconds']) ? max(0, (int)$body['timeSpentSeconds']) : (isset($body['time_spent_seconds']) ? max(0, (int)$body['time_spent_seconds']) : $curSpent);
                    $timeVal = max($curSpent, $elapsedSrv, $reqSpent);
                    if ($sub === 'update-time') {
                        $pdo->prepare("UPDATE student_attempts SET time_spent_seconds = ?, updated_at = datetime('now') WHERE id = ?")->execute([$timeVal, $curA['id']]);
                    } else {
                        $latVal = isset($body['latencyMs']) ? (int)$body['latencyMs'] : (isset($body['ping_latency_ms']) ? (int)$body['ping_latency_ms'] : ($curA['ping_latency_ms'] !== null ? (int)$curA['ping_latency_ms'] : null));
                        $pdo->prepare("UPDATE student_attempts SET time_spent_seconds = ?, ping_latency_ms = ?, last_ping_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")->execute([$timeVal, $latVal, $curA['id']]);
                    }
                }
            }

            $stmt2 = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? AND exam_session_id = ?");
            $stmt2->execute([$studentId, $examId]);
            $a = $stmt2->fetch();
            sendJson(['success' => true, 'attempt' => rowToAttempt($a)]);
        }
    }

    // ── /attendance ────────────────────────────────────────────
    if ($endpoint === 'attendance' && $method === 'GET') {
        $sessionId = $_GET['exam_session_id'] ?? null;
        if ($sessionId) {
            $stmt = $pdo->prepare("SELECT * FROM exam_attendance WHERE exam_session_id = ?");
            $stmt->execute([$sessionId]);
            $rows = $stmt->fetchAll();
        } else {
            $rows = $pdo->query("SELECT * FROM exam_attendance")->fetchAll();
        }
        sendJson(array_map('rowToAttendance', $rows));
    }

    if ($endpoint === 'attendance' && $method === 'POST') {
        $id = $body['id'] ?? ('attd-' . bin2hex(random_bytes(6)));
        $stmt = $pdo->prepare("INSERT INTO exam_attendance (
            id, exam_session_id, student_id, status, keterangan, updated_by
        ) VALUES (
            :id, :exam_session_id, :student_id, :status, :keterangan, :updated_by
        ) ON CONFLICT(exam_session_id, student_id) DO UPDATE SET
            status = excluded.status,
            keterangan = excluded.keterangan,
            updated_by = excluded.updated_by,
            updated_at = datetime('now')
        ");

        $stmt->execute([
            ':id' => $id,
            ':exam_session_id' => $body['exam_session_id'],
            ':student_id' => $body['student_id'],
            ':status' => $body['status'] ?? 'HADIR',
            ':keterangan' => $body['keterangan'] ?? '',
            ':updated_by' => $body['updated_by'] ?? 'Proktor'
        ]);

        $stmt2 = $pdo->prepare("SELECT * FROM exam_attendance WHERE exam_session_id = ? AND student_id = ?");
        $stmt2->execute([$body['exam_session_id'], $body['student_id']]);
        $row = $stmt2->fetch();
        sendJson(['success' => true, 'record' => rowToAttendance($row)]);
    }

    if (count($segments) === 3 && $segments[0] === 'attendance' && $method === 'DELETE') {
        $examId = urldecode($segments[1]);
        $studentId = urldecode($segments[2]);
        $stmt = $pdo->prepare("DELETE FROM exam_attendance WHERE exam_session_id = ? AND student_id = ?");
        $stmt->execute([$examId, $studentId]);
        sendJson(['success' => true]);
    }

    // ── /berita-acara ──────────────────────────────────────────
    if ($endpoint === 'berita-acara') {
        if ($method === 'GET') {
            $row = $pdo->query("SELECT * FROM berita_acara_config WHERE id = 'singleton'")->fetch();
            sendJson($row ?: []);
        }
        if ($method === 'POST' || $method === 'PUT') {
            $stmt = $pdo->prepare("UPDATE berita_acara_config SET 
                instansi_pusat = COALESCE(:instansi_pusat, instansi_pusat),
                alamat = COALESCE(:alamat, alamat),
                kepala_sekolah_nama = COALESCE(:kepala_sekolah_nama, kepala_sekolah_nama),
                kepala_sekolah_nip = COALESCE(:kepala_sekolah_nip, kepala_sekolah_nip),
                proktor_nama = COALESCE(:proktor_nama, proktor_nama),
                proktor_nip = COALESCE(:proktor_nip, proktor_nip),
                pengawas_nama = COALESCE(:pengawas_nama, pengawas_nama),
                pengawas_nip = COALESCE(:pengawas_nip, pengawas_nip),
                catatan_pelaksanaan = COALESCE(:catatan_pelaksanaan, catatan_pelaksanaan),
                paper_size = COALESCE(:paper_size, paper_size),
                margin_preset = COALESCE(:margin_preset, margin_preset),
                margin_top = COALESCE(:margin_top, margin_top),
                margin_right = COALESCE(:margin_right, margin_right),
                margin_bottom = COALESCE(:margin_bottom, margin_bottom),
                margin_left = COALESCE(:margin_left, margin_left),
                updated_at = datetime('now')
            WHERE id = 'singleton'");

            $stmt->execute([
                ':instansi_pusat' => $body['instansi_pusat'] ?? null,
                ':alamat' => $body['alamat'] ?? null,
                ':kepala_sekolah_nama' => $body['kepala_sekolah_nama'] ?? null,
                ':kepala_sekolah_nip' => $body['kepala_sekolah_nip'] ?? null,
                ':proktor_nama' => $body['proktor_nama'] ?? null,
                ':proktor_nip' => $body['proktor_nip'] ?? null,
                ':pengawas_nama' => $body['pengawas_nama'] ?? null,
                ':pengawas_nip' => $body['pengawas_nip'] ?? null,
                ':catatan_pelaksanaan' => $body['catatan_pelaksanaan'] ?? null,
                ':paper_size' => $body['paper_size'] ?? null,
                ':margin_preset' => $body['margin_preset'] ?? null,
                ':margin_top' => isset($body['margin_top']) ? (int)$body['margin_top'] : null,
                ':margin_right' => isset($body['margin_right']) ? (int)$body['margin_right'] : null,
                ':margin_bottom' => isset($body['margin_bottom']) ? (int)$body['margin_bottom'] : null,
                ':margin_left' => isset($body['margin_left']) ? (int)$body['margin_left'] : null,
            ]);

            $row = $pdo->query("SELECT * FROM berita_acara_config WHERE id = 'singleton'")->fetch();
            sendJson($row ?: []);
        }
    }

    // ── /app-mode ──────────────────────────────────────────────
    if ($endpoint === 'app-mode') {
        if ($method === 'GET') {
            $r = $pdo->query("SELECT * FROM app_mode_config WHERE id = 'singleton'")->fetch();
            $isSim = ($r['app_mode'] ?? 'production') === 'simulation';
            sendJson([
                'app_mode' => $r['app_mode'] ?? 'production',
                'bypass_gps' => $isSim ? intToBool($r['bypass_gps'] ?? 0) : false,
                'bypass_media' => $isSim ? intToBool($r['bypass_media'] ?? 0) : false,
                'bypass_audio' => $isSim ? intToBool($r['bypass_audio'] ?? 0) : false,
                'bypass_notifications' => $isSim ? intToBool($r['bypass_notifications'] ?? 0) : false,
                'bypass_fullscreen' => $isSim ? intToBool($r['bypass_fullscreen'] ?? 0) : false,
                'bypass_cookies_check' => $isSim ? intToBool($r['bypass_cookies_check'] ?? 0) : false,
                'bypass_google_sso' => $isSim ? intToBool($r['bypass_google_sso'] ?? 0) : false,
                'mock_gps_coords' => ($isSim && !empty($r['mock_gps_lat'])) ? ['lat' => (float)$r['mock_gps_lat'], 'lng' => (float)$r['mock_gps_lng']] : null,
                'signature' => $r['signature'] ?? '',
                'updated_at' => $r['updated_at'] ?? date('Y-m-d H:i:s')
            ]);
        }

        if ($method === 'POST' || $method === 'PUT') {
            if ($callerRole !== 'admin') {
                sendJson(['error' => 'Hanya Super Admin yang diizinkan mengubah konfigurasi mode aplikasi.'], 403);
            }

            $appMode = ($body['app_mode'] ?? 'production') === 'simulation' ? 'simulation' : 'production';
            $isSim = $appMode === 'simulation';

            $mockLat = null;
            $mockLng = null;
            if ($isSim && isset($body['mock_gps_coords'])) {
                $mockLat = (float)($body['mock_gps_coords']['lat'] ?? 0);
                $mockLng = (float)($body['mock_gps_coords']['lng'] ?? 0);
            }

            $stmt = $pdo->prepare("UPDATE app_mode_config SET 
                app_mode = :app_mode,
                bypass_gps = :bypass_gps,
                bypass_media = :bypass_media,
                bypass_audio = :bypass_audio,
                bypass_notifications = :bypass_notifications,
                bypass_fullscreen = :bypass_fullscreen,
                bypass_cookies_check = :bypass_cookies_check,
                bypass_google_sso = :bypass_google_sso,
                mock_gps_lat = :mock_gps_lat,
                mock_gps_lng = :mock_gps_lng,
                signature = :signature,
                updated_at = datetime('now')
            WHERE id = 'singleton'");

            $stmt->execute([
                ':app_mode' => $appMode,
                ':bypass_gps' => ($isSim && !empty($body['bypass_gps'])) ? 1 : 0,
                ':bypass_media' => ($isSim && !empty($body['bypass_media'])) ? 1 : 0,
                ':bypass_audio' => ($isSim && !empty($body['bypass_audio'])) ? 1 : 0,
                ':bypass_notifications' => ($isSim && !empty($body['bypass_notifications'])) ? 1 : 0,
                ':bypass_fullscreen' => ($isSim && !empty($body['bypass_fullscreen'])) ? 1 : 0,
                ':bypass_cookies_check' => ($isSim && !empty($body['bypass_cookies_check'])) ? 1 : 0,
                ':bypass_google_sso' => ($isSim && !empty($body['bypass_google_sso'])) ? 1 : 0,
                ':mock_gps_lat' => $mockLat,
                ':mock_gps_lng' => $mockLng,
                ':signature' => $body['signature'] ?? ''
            ]);

            sendJson(['success' => true, 'config' => $body]);
        }
    }

    // ── /logs ──────────────────────────────────────────────────
    if ($endpoint === 'logs') {
        if ($method === 'GET') {
            $rows = $pdo->query("SELECT * FROM system_error_logs ORDER BY timestamp DESC LIMIT 200")->fetchAll();
            sendJson($rows);
        }
        if ($method === 'POST') {
            $id = 'log-' . bin2hex(random_bytes(6));
            $stmt = $pdo->prepare("INSERT INTO system_error_logs (id, source, level, message, details, solution, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $id,
                $body['source'] ?? 'Sistem',
                $body['level'] ?? 'error',
                $body['message'] ?? '',
                is_array($body['details'] ?? null) ? json_encode($body['details']) : ($body['details'] ?? ''),
                $body['solution'] ?? '',
                $_SERVER['HTTP_USER_AGENT'] ?? ''
            ]);
            sendJson(['success' => true, 'id' => $id]);
        }
        if ($method === 'DELETE') {
            $pdo->exec("DELETE FROM system_error_logs");
            sendJson(['success' => true]);
        }
    }

    // ── /presence (Tahap 4: Presence Unik & Kedaluwarsa Idle di Server) ────
    $buildPresenceSummary = function () use ($pdo) {
        $nowMs = (int)round(microtime(true) * 1000);
        $offlineThresholdSec = 75;
        $cutoff = $nowMs - ($offlineThresholdSec * 1000);
        $pdo->prepare("DELETE FROM user_presence WHERE last_heartbeat_at < ?")->execute([$cutoff]);
        $st = $pdo->prepare("
            SELECT p.*
            FROM user_presence p
            INNER JOIN users u ON u.id = p.user_id
            WHERE p.last_heartbeat_at >= ?
              AND (u.is_active IS NULL OR u.is_active != 0)
        ");
        $st->execute([$cutoff]);
        $rows = $st->fetchAll();

        $byUser = [];
        $onlineStudentIds = [];
        $onlineInExamIds = [];
        $onlineByExam = [];

        foreach ($rows as $r) {
            $uid = (string)$r['user_id'];
            $isExamView = ($r['current_view'] ?? '') === 'exam';
            if (!isset($byUser[$uid])) {
                $byUser[$uid] = [
                    'user_id' => $uid,
                    'role' => $r['role'],
                    'current_view' => $r['current_view'],
                    'exam_session_id' => $r['exam_session_id'] ?: null,
                    'last_heartbeat_at' => (int)$r['last_heartbeat_at'],
                    'last_activity_at' => (int)$r['last_activity_at'],
                    'tab_count' => 1,
                ];
            } else {
                $byUser[$uid]['tab_count'] += 1;
                $byUser[$uid]['last_heartbeat_at'] = max($byUser[$uid]['last_heartbeat_at'], (int)$r['last_heartbeat_at']);
                $byUser[$uid]['last_activity_at'] = max($byUser[$uid]['last_activity_at'], (int)$r['last_activity_at']);
                if ($isExamView) {
                    $byUser[$uid]['current_view'] = 'exam';
                    if (!empty($r['exam_session_id'])) $byUser[$uid]['exam_session_id'] = $r['exam_session_id'];
                }
            }
            if ($r['role'] === 'student') {
                $onlineStudentIds[$uid] = true;
                if ($isExamView) {
                    $onlineInExamIds[$uid] = true;
                    if (!empty($r['exam_session_id'])) {
                        $onlineByExam[$r['exam_session_id']][$uid] = true;
                    }
                }
            }
        }
        $byExamOut = [];
        foreach ($onlineByExam as $eid => $map) {
            $byExamOut[$eid] = array_keys($map);
        }
        return [
            'serverTime' => $nowMs,
            'offlineThresholdSeconds' => $offlineThresholdSec,
            'uniqueOnlineStudents' => count($onlineStudentIds),
            'onlineStudentIds' => array_keys($onlineStudentIds),
            'onlineInExamIds' => array_keys($onlineInExamIds),
            'onlineByExam' => $byExamOut,
            'users' => $byUser,
        ];
    };

    // ── /student-state/:studentId (Tahap 7: Status ringan milik peserta sendiri) ──
    if ($s0 === 'student-state' && $s1 !== '' && $method === 'GET') {
        $targetStudentId = $callerRole === 'student' ? (string)$callerId : (string)$s1;
        $stAtt = $pdo->prepare("SELECT * FROM student_attempts WHERE student_id = ? ORDER BY updated_at DESC");
        $stAtt->execute([$targetStudentId]);
        $attemptsList = array_map('rowToAttempt', $stAtt->fetchAll());

        $stPres = $pdo->prepare("SELECT * FROM exam_attendance WHERE student_id = ? ORDER BY updated_at DESC");
        $stPres->execute([$targetStudentId]);
        $attendanceList = array_map('rowToAttendance', $stPres->fetchAll());

        $bcRow = $pdo->query("SELECT * FROM active_broadcast WHERE id = 'singleton' LIMIT 1")->fetch();
        sendJson([
            'studentId' => $targetStudentId,
            'attempts' => $attemptsList,
            'attendance' => $attendanceList,
            'activeBroadcast' => $bcRow ?: null,
            'serverTime' => (int)round(microtime(true) * 1000),
        ]);
    }

    // ── /admin/db-browser/* (Tahap 6: Penjelajah Database Baca-Saja Khusus Admin) ──
    if (($endpoint === 'admin/db-browser/tables' || $endpoint === 'admin/db-browser/rows') && $method === 'GET') {
        if ($callerRole !== 'admin') {
            sendJson(['error' => 'Akses Ditolak: Penjelajah database baca-saja hanya untuk Super Admin.'], 403);
        }
        $whitelistMeta = [
            ['name' => 'institution', 'label' => 'Instansi & Pengaturan'],
            ['name' => 'users', 'label' => 'Pengguna & Peserta'],
            ['name' => 'exam_sessions', 'label' => 'Bank Soal & Sesi Ujian'],
            ['name' => 'student_attempts', 'label' => 'Pengerjaan Ujian'],
            ['name' => 'exam_attendance', 'label' => 'Presensi Ujian'],
            ['name' => 'exam_scores', 'label' => 'Rekap Nilai'],
            ['name' => 'user_presence', 'label' => 'Presence Online'],
            ['name' => 'berita_acara_config', 'label' => 'Konfigurasi Berita Acara'],
            ['name' => 'app_mode_config', 'label' => 'Mode Aplikasi'],
            ['name' => 'system_error_logs', 'label' => 'Log Error Sistem'],
        ];
        $allowedNames = array_column($whitelistMeta, 'name');

        if ($endpoint === 'admin/db-browser/tables') {
            $out = [];
            foreach ($whitelistMeta as $t) {
                $cnt = 0;
                try {
                    $r = $pdo->query('SELECT COUNT(*) AS cnt FROM "' . $t['name'] . '"')->fetch();
                    $cnt = (int)($r['cnt'] ?? 0);
                } catch (Throwable $e) {
                    $cnt = 0;
                }
                $out[] = ['name' => $t['name'], 'label' => $t['label'], 'count' => $cnt];
            }
            sendJson(['success' => true, 'tables' => $out]);
        }

        $cleanTable = trim((string)($_GET['table'] ?? ''));
        if (!in_array($cleanTable, $allowedNames, true)) {
            sendJson(['success' => false, 'message' => "Tabel \"$cleanTable\" tidak diizinkan pada penjelajah database baca-saja."], 400);
        }
        $safeLimit = min(100, max(1, (int)($_GET['limit'] ?? 25)));
        $safePage = max(1, (int)($_GET['page'] ?? 1));
        $totalRow = $pdo->query('SELECT COUNT(*) AS cnt FROM "' . $cleanTable . '"')->fetch();
        $total = (int)($totalRow['cnt'] ?? 0);
        $totalPages = max(1, (int)ceil($total / $safeLimit));
        $clampedPage = min($safePage, $totalPages);
        $offset = ($clampedPage - 1) * $safeLimit;

        $colInfos = $pdo->query('PRAGMA table_info("' . $cleanTable . '")')->fetchAll();
        $columns = array_map(function ($c) { return $c['name']; }, $colInfos);
        $st = $pdo->prepare('SELECT * FROM "' . $cleanTable . '" LIMIT ? OFFSET ?');
        $st->bindValue(1, $safeLimit, PDO::PARAM_INT);
        $st->bindValue(2, $offset, PDO::PARAM_INT);
        $st->execute();
        $rawRows = $st->fetchAll();

        $sensitiveFields = [
            'password', 'google_client_secret', 'recaptcha_secret_key',
            'ngrok_authtoken', 'cloudflare_tunnel_token', 'google_sheets_api_key', 'google_sa_private_key',
            'login_token', 'token_hash', 'signature', 'google_id',
            'exam_token', 'finish_token',
        ];
        $maskedRows = [];
        foreach ($rawRows as $row) {
            $item = [];
            foreach ($columns as $col) {
                $val = $row[$col] ?? null;
                if (in_array($col, $sensitiveFields, true)) {
                    $item[$col] = ($val !== null && trim((string)$val) !== '') ? '••••••••' : '';
                } elseif (is_string($val) && strlen($val) > 240) {
                    $item[$col] = substr($val, 0, 240) . '…';
                } else {
                    $item[$col] = $val;
                }
            }
            $maskedRows[] = $item;
        }
        sendJson([
            'success' => true,
            'table' => $cleanTable,
            'columns' => $columns,
            'rows' => $maskedRows,
            'pagination' => [
                'page' => $clampedPage,
                'limit' => $safeLimit,
                'total' => $total,
                'totalPages' => $totalPages,
            ],
            'maskedFields' => array_values(array_intersect($sensitiveFields, $columns)),
        ]);
    }

    if ($endpoint === 'presence' && $method === 'GET') {
        sendJson($buildPresenceSummary());
    }
    if ($endpoint === 'presence/ping' && $method === 'POST') {
        $uid = trim((string)($body['userId'] ?? ($body['user_id'] ?? ($callerId ?? ''))));
        $sKey = trim((string)($body['sessionKey'] ?? ($body['session_key'] ?? '')));
        $role = trim((string)($body['role'] ?? ($callerRole ?? 'student')));
        $view = trim((string)($body['currentView'] ?? ($body['current_view'] ?? 'portal')));
        $examId = $body['examSessionId'] ?? ($body['exam_session_id'] ?? null);
        if ($uid === '' || $sKey === '') {
            sendJson(['success' => false, 'message' => 'userId dan sessionKey wajib diisi.'], 400);
        }
        $nowMs = (int)round(microtime(true) * 1000);
        $instRow = $pdo->query("SELECT idle_timeout_minutes, student_idle_timeout_minutes FROM institution WHERE id = 'singleton'")->fetch();
        $staffIdle = max(1, (int)($instRow['idle_timeout_minutes'] ?? 30));
        $studentIdle = max(1, (int)($instRow['student_idle_timeout_minutes'] ?? 15));
        $limitMin = $role === 'student' ? $studentIdle : $staffIdle;
        $actTs = (int)($body['lastActivityAt'] ?? ($body['last_activity_at'] ?? $nowMs));
        if ($actTs <= 0) $actTs = $nowMs;
        $hasIdleElapsed = array_key_exists('idleElapsedMs', $body) || array_key_exists('idle_elapsed_ms', $body);
        $rawIdleElapsed = $hasIdleElapsed ? (float)($body['idleElapsedMs'] ?? ($body['idle_elapsed_ms'] ?? -1)) : -1;
        $elapsedIdleMs = ($hasIdleElapsed && $rawIdleElapsed >= 0) ? $rawIdleElapsed : max(0, $nowMs - $actTs);

        // Pisahkan kebijakan idle halaman soal (iframe Google Form lintas-domain)
        if ($view !== 'exam' && $elapsedIdleMs >= ($limitMin * 60 * 1000)) {
            $pdo->prepare("DELETE FROM user_presence WHERE session_key = ?")->execute([$sKey]);
            if ($authToken !== '') {
                $pdo->prepare("DELETE FROM auth_sessions WHERE token_hash = ?")->execute([hash('sha256', $authToken)]);
            }
            sendJson([
                'success' => false,
                'expired' => true,
                'reason' => 'idle_timeout',
                'idleLimitMinutes' => $limitMin,
                'message' => "Sesi berakhir otomatis karena tidak ada aktivitas selama {$limitMin} menit.",
            ], 401);
        }

        $pdo->prepare("INSERT INTO user_presence (session_key, user_id, role, current_view, exam_session_id, last_heartbeat_at, last_activity_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(session_key) DO UPDATE SET
                user_id = excluded.user_id,
                role = excluded.role,
                current_view = excluded.current_view,
                exam_session_id = excluded.exam_session_id,
                last_heartbeat_at = excluded.last_heartbeat_at,
                last_activity_at = excluded.last_activity_at,
                updated_at = datetime('now')")->execute([$sKey, $uid, $role, $view, $examId ?: null, $nowMs, $actTs]);
        sendJson(['success' => true, 'expired' => false, 'idleLimitMinutes' => $limitMin, 'serverTime' => $nowMs]);
    }
    if ($endpoint === 'presence/logout' && $method === 'POST') {
        $uid = trim((string)($body['userId'] ?? ($body['user_id'] ?? ($callerId ?? ''))));
        $sKey = trim((string)($body['sessionKey'] ?? ($body['session_key'] ?? '')));
        if ($sKey !== '') {
            $pdo->prepare("DELETE FROM user_presence WHERE session_key = ?")->execute([$sKey]);
        } elseif ($uid !== '') {
            $pdo->prepare("DELETE FROM user_presence WHERE user_id = ?")->execute([$uid]);
        }
        sendJson(['success' => true]);
    }

    // ── /broadcast (Siaran Cepat Peserta & Pengawas) ───────────
    if ($endpoint === 'broadcast') {
        if ($method === 'GET') {
            $row = $pdo->query("SELECT * FROM active_broadcast WHERE id = 'singleton'")->fetch();
            sendJson($row ?: [
                'id' => 'singleton',
                'message' => '',
                'scheduled_at' => null,
                'broadcast_id' => '',
                'created_at' => date('Y-m-d H:i:s'),
                'updated_at' => date('Y-m-d H:i:s')
            ]);
        }
        if ($method === 'POST' || $method === 'PUT') {
            $msg = trim($body['message'] ?? '');
            if (mb_strlen($msg) > 100) {
                $msg = mb_substr($msg, 0, 100);
            }
            $sched = !empty($body['scheduled_at']) ? $body['scheduled_at'] : null;
            $broadcastId = !empty($body['broadcast_id']) ? $body['broadcast_id'] : ('bc_' . time() . '_' . substr(md5(uniqid()), 0, 6));

            $stmt = $pdo->prepare("INSERT INTO active_broadcast (id, message, scheduled_at, broadcast_id, updated_at) 
                VALUES ('singleton', :message, :scheduled_at, :broadcast_id, datetime('now'))
                ON CONFLICT(id) DO UPDATE SET 
                    message = :message, 
                    scheduled_at = :scheduled_at, 
                    broadcast_id = :broadcast_id, 
                    updated_at = datetime('now')");
            $stmt->execute([
                ':message' => $msg,
                ':scheduled_at' => $sched,
                ':broadcast_id' => $broadcastId
            ]);

            $saved = $pdo->query("SELECT * FROM active_broadcast WHERE id = 'singleton'")->fetch();
            sendJson(['success' => true, 'broadcast' => $saved]);
        }
        if ($method === 'DELETE') {
            $pdo->exec("UPDATE active_broadcast SET message = '', scheduled_at = NULL, broadcast_id = '', updated_at = datetime('now') WHERE id = 'singleton'");
            sendJson(['success' => true]);
        }
    }

    // ── /bypass-pin (v1.4 PIN Akses Khusus Proktor) ───────────
    if ($endpoint === 'bypass-pin') {
        if ($method === 'GET') {
            $regenerate = !empty($_GET['regenerate']) && $_GET['regenerate'] === '1';
            $now = time();
            if (!$regenerate) {
                $row = $pdo->query("SELECT * FROM admin_bypass_pin WHERE id = 'singleton'")->fetch();
                if ($row && !empty($row['current_pin']) && !empty($row['expires_at'])) {
                    $expiresTime = strtotime($row['expires_at']);
                    if ($expiresTime > $now) {
                        $remainingSeconds = max(0, $expiresTime - $now);
                        sendJson([
                            'success' => true,
                            'pin' => $row['current_pin'],
                            'expires_at' => $row['expires_at'],
                            'remaining_seconds' => $remainingSeconds,
                            'usage_count' => (int)($row['usage_count'] ?? 0)
                        ]);
                    }
                }
            }

            // Generate PIN 6 digit baru
            $newPin = (string)random_int(100000, 999999);
            $expiresAt = date('Y-m-d H:i:s', $now + (10 * 60));
            $generatedAt = date('Y-m-d H:i:s', $now);

            $stmt = $pdo->prepare("INSERT INTO admin_bypass_pin (id, current_pin, generated_at, expires_at, usage_count)
                VALUES ('singleton', :pin, :gen, :exp, 0)
                ON CONFLICT(id) DO UPDATE SET
                    current_pin = :pin,
                    generated_at = :gen,
                    expires_at = :exp,
                    usage_count = 0");
            $stmt->execute([':pin' => $newPin, ':gen' => $generatedAt, ':exp' => $expiresAt]);

            sendJson([
                'success' => true,
                'pin' => $newPin,
                'expires_at' => $expiresAt,
                'remaining_seconds' => 600,
                'usage_count' => 0
            ]);
        }
    }

    if ($endpoint === 'bypass-pin/validate' && $method === 'POST') {
        $pin = trim($body['pin'] ?? '');
        $purpose = $body['purpose'] ?? 'unlock';
        $studentId = $body['studentId'] ?? null;
        $examSessionId = $body['examSessionId'] ?? null;

        if ($purpose !== 'unlock') {
            sendJson(['success' => false, 'message' => 'PIN Pengawas hanya berlaku untuk membuka kunci layar & reset pelanggaran ujian (bypass GPS dinonaktifkan).'], 400);
        }
        if (empty($pin) || strlen($pin) !== 6) {
            sendJson(['success' => false, 'message' => 'PIN harus terdiri dari 6 digit angka.'], 400);
        }

        $row = $pdo->query("SELECT * FROM admin_bypass_pin WHERE id = 'singleton'")->fetch();
        $now = time();
        if (!$row || empty($row['current_pin']) || strtotime($row['expires_at']) <= $now || $row['current_pin'] !== $pin) {
            sendJson(['success' => false, 'message' => 'PIN Akses Khusus salah atau telah kedaluwarsa.'], 400);
        }

        // Increment usage count
        $pdo->exec("UPDATE admin_bypass_pin SET usage_count = usage_count + 1 WHERE id = 'singleton'");

        // Jika unlock ujian, reset pelanggaran & aktifkan IN_PROGRESS (paritas dengan Node)
        if ($purpose === 'unlock' && $studentId && $examSessionId) {
            $stmtUnlock = $pdo->prepare("UPDATE student_attempts SET status = 'IN_PROGRESS', violation_count = 0, last_violation_reason = '', unlocked_at = datetime('now'), updated_at = datetime('now'), is_proctor_action = 1, is_reset_violations = 1 WHERE student_id = ? AND exam_session_id = ?");
            $stmtUnlock->execute([$studentId, $examSessionId]);
        }

        sendJson([
            'success' => true,
            'message' => 'PIN berhasil diverifikasi!',
            'purpose' => $purpose,
            'verified_at' => date('Y-m-d H:i:s')
        ]);
    }

    // ── /scores & Google API (Forms / Sheets / Service Account) ──
    if (
        strpos($endpoint, 'scores') === 0 ||
        strpos($endpoint, 'google-sa/') === 0 ||
        strpos($endpoint, 'google-forms/') === 0 ||
        strpos($endpoint, 'google-sheets/') === 0
    ) {
        // GET /scores/student/:studentId
        if (preg_match('#^scores/student/([^/]+)$#', $endpoint, $sm)) {
            $studentId = urldecode($sm[1]);
            $stmt = $pdo->prepare("SELECT s.*, e.title as exam_title, e.subject as exam_subject, e.session_group as exam_group
                FROM exam_scores s
                JOIN exam_sessions e ON s.exam_session_id = e.id
                WHERE s.student_id = ? AND s.status = 'locked_published'
                ORDER BY s.updated_at DESC");
            $stmt->execute([$studentId]);
            $rows = $stmt->fetchAll();
            $result = array_map(function($r) {
                $sc = rowToScore($r);
                $sc['exam_title'] = $r['exam_title'] ?? '';
                $sc['exam_subject'] = $r['exam_subject'] ?? '';
                $sc['exam_group'] = $r['exam_group'] ?? '';
                return $sc;
            }, $rows);
            sendJson($result);
        }

        // PUT /scores/status/:examSessionId
        if (preg_match('#^scores/status/([^/]+)$#', $endpoint, $sm) && ($method === 'PUT' || $method === 'POST')) {
            $sessionId = urldecode($sm[1]);
            $status = $body['status'] ?? 'draft';
            if (!in_array($status, ['draft', 'locked_hidden', 'locked_published'])) {
                sendJson(['error' => 'Status nilai tidak valid.'], 400);
            }
            $stmt = $pdo->prepare("UPDATE exam_scores SET status = ?, updated_at = datetime('now') WHERE exam_session_id = ?");
            $stmt->execute([$status, $sessionId]);
            $stmtExam = $pdo->prepare("UPDATE exam_sessions SET score_status = ?, updated_at = datetime('now') WHERE id = ?");
            $stmtExam->execute([$status, $sessionId]);
            sendJson(['success' => true, 'examSessionId' => $sessionId, 'status' => $status]);
        }

        // Helper Google Service Account (JWT RS256) untuk Google Forms API v1 & Google Sheets API v4
        $egBase64Url = function($data) {
            return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
        };

        $egValidateGoogleSA = function($raw) {
            $obj = is_string($raw) ? json_decode(trim($raw), true) : $raw;
            if (!is_array($obj)) {
                return ['valid' => false, 'error' => 'Format file bukan JSON yang valid.'];
            }
            if (($obj['type'] ?? '') !== 'service_account') {
                return ['valid' => false, 'error' => 'Tipe kredensial tidak sesuai. Wajib file JSON Service Account ("type": "service_account").'];
            }
            $projectId = trim((string)($obj['project_id'] ?? ''));
            $clientEmail = strtolower(trim((string)($obj['client_email'] ?? '')));
            $privateKey = trim(str_replace('\\n', "\n", (string)($obj['private_key'] ?? '')));
            if ($projectId === '') {
                return ['valid' => false, 'error' => 'Field "project_id" tidak ditemukan di dalam file JSON.'];
            }
            if ($clientEmail === '' || substr($clientEmail, -20) !== '.gserviceaccount.com') {
                return ['valid' => false, 'error' => 'Field "client_email" harus berupa email Service Account (*.gserviceaccount.com).'];
            }
            if ($privateKey === '' || strpos($privateKey, '-----BEGIN') === false || strpos($privateKey, 'PRIVATE KEY-----') === false) {
                return ['valid' => false, 'error' => 'Field "private_key" bukan format kunci privat PEM yang sah.'];
            }
            if (!function_exists('openssl_sign')) {
                return ['valid' => false, 'error' => 'Ekstensi PHP OpenSSL belum aktif di server hosting.'];
            }
            $sig = '';
            $ok = @openssl_sign('examguard-sa-key-check', $sig, $privateKey, OPENSSL_ALGO_SHA256);
            if (!$ok) {
                return ['valid' => false, 'error' => 'Private key RSA tidak valid atau rusak.'];
            }
            return [
                'valid' => true,
                'data' => [
                    'project_id' => $projectId,
                    'client_email' => $clientEmail,
                    'private_key' => $privateKey,
                ],
            ];
        };

        $egGetGoogleSAToken = function($instRow, $scopes = null) use ($egBase64Url) {
            $clientEmail = strtolower(trim((string)($instRow['google_sa_client_email'] ?? '')));
            $privateKey = trim(str_replace('\\n', "\n", (string)($instRow['google_sa_private_key'] ?? '')));
            if ($clientEmail === '' || $privateKey === '') {
                return ['ok' => false, 'error' => 'Google Service Account belum dikonfigurasi. Unggah file JSON Service Account di Pengaturan → Pengaturan Google.'];
            }
            if (!function_exists('openssl_sign')) {
                return ['ok' => false, 'error' => 'Ekstensi PHP OpenSSL belum aktif di server hosting.'];
            }
            $scopeList = is_array($scopes) && count($scopes) > 0 ? $scopes : [
                'https://www.googleapis.com/auth/forms.body.readonly',
                'https://www.googleapis.com/auth/forms.responses.readonly',
                'https://www.googleapis.com/auth/spreadsheets',
            ];
            $now = time();
            $header = $egBase64Url(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
            $claim = $egBase64Url(json_encode([
                'iss' => $clientEmail,
                'scope' => implode(' ', $scopeList),
                'aud' => 'https://oauth2.googleapis.com/token',
                'iat' => $now,
                'exp' => $now + 3600,
            ]));
            $signingInput = $header . '.' . $claim;
            $signature = '';
            if (!@openssl_sign($signingInput, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
                return ['ok' => false, 'error' => 'Gagal menandatangani JWT Service Account.'];
            }
            $assertion = $signingInput . '.' . $egBase64Url($signature);
            $postFields = http_build_query([
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $assertion,
            ]);

            $raw = false;
            if (function_exists('curl_init')) {
                $ch = curl_init('https://oauth2.googleapis.com/token');
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_POSTFIELDS, $postFields);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_TIMEOUT, 15);
                curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/x-www-form-urlencoded']);
                $raw = curl_exec($ch);
                curl_close($ch);
            } else {
                $ctx = stream_context_create([
                    'http' => [
                        'method' => 'POST',
                        'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
                        'content' => $postFields,
                        'timeout' => 15,
                        'ignore_errors' => true,
                    ],
                ]);
                $raw = @file_get_contents('https://oauth2.googleapis.com/token', false, $ctx);
            }
            if ($raw === false) {
                return ['ok' => false, 'error' => 'Gagal menghubungi server autentikasi Google OAuth2.'];
            }
            $data = json_decode($raw, true);
            if (!is_array($data) || empty($data['access_token'])) {
                $msg = $data['error_description'] ?? $data['error'] ?? 'Token tidak diterima';
                return ['ok' => false, 'error' => 'Gagal autentikasi Google Service Account: ' . $msg];
            }
            return ['ok' => true, 'access_token' => $data['access_token']];
        };

        // POST /google-sa/upload (Unggah & Validasi 1 File Service Account JSON)
        if ($endpoint === 'google-sa/upload' && $method === 'POST') {
            if (($GLOBALS['callerRole'] ?? null) === 'proctor' || (($GLOBALS['callerRole'] ?? null) !== null && ($GLOBALS['callerRole'] ?? null) !== 'admin')) {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat mengunggah Google Service Account.'], 403);
            }
            $rawJson = $body['serviceAccountJson'] ?? ($body['json'] ?? $body);
            $check = $egValidateGoogleSA($rawJson);
            if (!$check['valid']) {
                sendJson(['success' => false, 'error' => $check['error']], 400);
            }
            $nowIso = date('c');
            $stmtSa = $pdo->prepare("UPDATE institution SET google_sa_project_id = ?, google_sa_client_email = ?, google_sa_private_key = ?, google_sa_enabled = 0, google_sa_verified = 0, google_sa_verified_at = '', google_sheets_api_key = '', updated_at = ? WHERE id = 'singleton'");
            $stmtSa->execute([$check['data']['project_id'], $check['data']['client_email'], $check['data']['private_key'], $nowIso]);
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            sendJson(['success' => true, 'institution' => rowToInstitution($instRow)]);
        }

        // POST /google-sa/test (Uji Penukaran Token Nyata ke Google OAuth2 & Aktifkan)
        if ($endpoint === 'google-sa/test' && $method === 'POST') {
            if (($GLOBALS['callerRole'] ?? null) === 'proctor' || (($GLOBALS['callerRole'] ?? null) !== null && ($GLOBALS['callerRole'] ?? null) !== 'admin')) {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat menguji Google Service Account.'], 403);
            }
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $tok = $egGetGoogleSAToken($instRow);
            if (!$tok['ok']) {
                sendJson(['success' => false, 'error' => $tok['error']], 400);
            }
            $nowIso = date('c');
            $stmtSa = $pdo->prepare("UPDATE institution SET google_sa_enabled = 1, google_sa_verified = 1, google_sa_verified_at = ?, updated_at = ? WHERE id = 'singleton'");
            $stmtSa->execute([$nowIso, $nowIso]);
            $updated = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            sendJson(['success' => true, 'verified_at' => $nowIso, 'institution' => rowToInstitution($updated)]);
        }

        // POST /google-sa/check-apis (Cek status Enable/Disable Google Forms API & Google Sheets API)
        if ($endpoint === 'google-sa/check-apis' && $method === 'POST') {
            if (($GLOBALS['callerRole'] ?? null) !== 'admin') {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat mengecek status Google API.'], 403);
            }
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $tok = $egGetGoogleSAToken($instRow, [
                'https://www.googleapis.com/auth/forms.body.readonly',
                'https://www.googleapis.com/auth/spreadsheets',
            ]);
            if (!$tok['ok']) {
                sendJson(['success' => false, 'error' => $tok['error']], 400);
            }
            $projectId = trim((string)($instRow['google_sa_project_id'] ?? ''));
            $probeFn = function($name, $serviceId, $probeUrl) use ($egHttpGetBearer, $tok, $projectId) {
                $enableUrl = $projectId !== ''
                    ? 'https://console.cloud.google.com/apis/library/' . $serviceId . '?project=' . rawurlencode($projectId)
                    : 'https://console.cloud.google.com/apis/library/' . $serviceId;
                $res = $egHttpGetBearer($probeUrl, $tok['access_token']);
                if ($res['raw'] === false) {
                    return ['name' => $name, 'serviceId' => $serviceId, 'enabled' => false, 'status' => 'error', 'message' => "Gagal menghubungi {$name}.", 'detail' => '', 'enableUrl' => $enableUrl];
                }
                $data = json_decode($res['raw'], true) ?: [];
                $code = (int)($data['error']['code'] ?? $res['code'] ?? 0);
                $rawMsg = trim((string)($data['error']['message'] ?? ''));
                $lower = strtolower($rawMsg);
                $isDisabled = $code === 403 && (strpos($lower, 'has not been used') !== false || strpos($lower, 'is disabled') !== false || strpos($lower, 'service_disabled') !== false || strpos($lower, 'accessnotconfigured') !== false);
                if ($isDisabled) {
                    return ['name' => $name, 'serviceId' => $serviceId, 'enabled' => false, 'status' => 'disabled', 'message' => "{$name} belum diaktifkan (Disabled) di Google Cloud Console.", 'detail' => $rawMsg, 'enableUrl' => $enableUrl];
                }
                if ($code === 404 || $code === 400 || ($code >= 200 && $code < 300)) {
                    return ['name' => $name, 'serviceId' => $serviceId, 'enabled' => true, 'status' => 'enabled', 'message' => "{$name} aktif dan merespons normal.", 'detail' => '', 'enableUrl' => $enableUrl];
                }
                return ['name' => $name, 'serviceId' => $serviceId, 'enabled' => false, 'status' => 'error', 'message' => "{$name} mengembalikan HTTP {$code}: " . ($rawMsg !== '' ? $rawMsg : 'Tidak dapat diverifikasi.'), 'detail' => $rawMsg, 'enableUrl' => $enableUrl];
            };
            $formsApi = $probeFn('Google Forms API', 'forms.googleapis.com', 'https://forms.googleapis.com/v1/forms/__examguard_api_probe__');
            $sheetsApi = $probeFn('Google Sheets API', 'sheets.googleapis.com', 'https://sheets.googleapis.com/v4/spreadsheets/__examguard_api_probe__?fields=spreadsheetId');
            sendJson([
                'success' => true,
                'projectId' => $projectId,
                'formsApi' => $formsApi,
                'sheetsApi' => $sheetsApi,
                'allEnabled' => (bool)($formsApi['enabled'] && $sheetsApi['enabled']),
                'checkedAt' => gmdate('c'),
            ]);
        }

        // DELETE /google-sa (Hapus Kredensial Service Account)
        if ($endpoint === 'google-sa' && $method === 'DELETE') {
            if (($GLOBALS['callerRole'] ?? null) === 'proctor' || (($GLOBALS['callerRole'] ?? null) !== null && ($GLOBALS['callerRole'] ?? null) !== 'admin')) {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat menghapus Google Service Account.'], 403);
            }
            $nowIso = date('c');
            $stmtSa = $pdo->prepare("UPDATE institution SET google_sa_project_id = '', google_sa_client_email = '', google_sa_private_key = '', google_sa_enabled = 0, google_sa_verified = 0, google_sa_verified_at = '', google_sheets_api_key = '', updated_at = ? WHERE id = 'singleton'");
            $stmtSa->execute([$nowIso]);
            $updated = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            sendJson(['success' => true, 'institution' => rowToInstitution($updated)]);
        }

        // Helper Ekstraksi Form ID & Fetch Google Forms API v1 (Fase 2)
        $egExtractFormId = function($raw) {
            $input = trim((string)$raw);
            if ($input === '') return ['ok' => false, 'error' => 'URL Editor Google Form atau Form ID belum diisi.'];
            if (preg_match('/\/forms\/d\/e\//i', $input) || preg_match('/^1FAIpQL/i', $input)) {
                return ['ok' => false, 'error' => 'Link yang ditempel adalah link publik siswa (/forms/d/e/...). Google Forms API membutuhkan link editor (/forms/d/<FORM_ID>/edit) yang sudah dibagikan ke email bot Service Account.'];
            }
            if (preg_match('/\/forms\/d\/([a-zA-Z0-9_-]{15,})/', $input, $m)) {
                return ['ok' => true, 'formId' => $m[1]];
            }
            if (preg_match('/^[a-zA-Z0-9_-]{15,120}$/', $input)) {
                return ['ok' => true, 'formId' => $input];
            }
            return ['ok' => false, 'error' => 'Format Google Form ID / URL Editor tidak dikenali. Gunakan link editor https://docs.google.com/forms/d/<FORM_ID>/edit.'];
        };

        $egHttpGetBearer = function($url, $token) {
            if (function_exists('curl_init')) {
                $ch = curl_init($url);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_TIMEOUT, 15);
                curl_setopt($ch, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $token]);
                $raw = curl_exec($ch);
                $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                return ['raw' => $raw, 'code' => $code];
            }
            $ctx = stream_context_create(['http' => ['timeout' => 15, 'ignore_errors' => true, 'header' => "Authorization: Bearer {$token}\r\n"]]);
            $raw = @file_get_contents($url, false, $ctx);
            $code = 200;
            $respH = function_exists('http_get_last_response_headers') ? http_get_last_response_headers() : [];
            if (!empty($respH[0]) && preg_match('/\s(\d{3})\s/', $respH[0], $m)) $code = (int)$m[1];
            return ['raw' => $raw, 'code' => $code];
        };

        // POST /google-forms/validate (Validasi Form via Forms API v1)
        if ($endpoint === 'google-forms/validate' && $method === 'POST') {
            if (($GLOBALS['callerRole'] ?? null) === 'proctor' || (($GLOBALS['callerRole'] ?? null) !== null && ($GLOBALS['callerRole'] ?? null) !== 'admin')) {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat memvalidasi Google Form.'], 403);
            }
            $ex = $egExtractFormId($body['formUrl'] ?? ($body['formId'] ?? ($body['gform_api_id'] ?? '')));
            if (!$ex['ok']) sendJson(['success' => false, 'error' => $ex['error']], 400);
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $tok = $egGetGoogleSAToken($instRow, ['https://www.googleapis.com/auth/forms.body.readonly']);
            if (!$tok['ok']) sendJson(['success' => false, 'error' => $tok['error']], 400);

            $formId = $ex['formId'];
            $res = $egHttpGetBearer('https://forms.googleapis.com/v1/forms/' . rawurlencode($formId), $tok['access_token']);
            if ($res['raw'] === false) sendJson(['success' => false, 'error' => 'Gagal menghubungi Google Forms API.'], 502);
            $data = json_decode($res['raw'], true) ?: [];
            if ($res['code'] >= 400 || !empty($data['error'])) {
                $code = (int)($data['error']['code'] ?? $res['code'] ?? 400);
                if ($code === 403 || $code === 404) {
                    sendJson(['success' => false, 'error' => 'Akses Google Form ditolak (HTTP ' . $code . '). Pastikan Google Form sudah dibagikan (Kolaborator/Editor) ke email bot: ' . ($instRow['google_sa_client_email'] ?? '')], 400);
                }
                sendJson(['success' => false, 'error' => 'Google Forms API: ' . ($data['error']['message'] ?? ('HTTP ' . $code))], 400);
            }
            $items = is_array($data['items'] ?? null) ? $data['items'] : [];
            $qCount = 0;
            $validQCount = 0;
            $maxScore = 0;
            $checkQ = function($q) use (&$qCount, &$validQCount, &$maxScore) {
                if (!is_array($q)) return;
                $qCount++;
                $pts = (float)($q['grading']['pointValue'] ?? 0);
                $ans = $q['grading']['correctAnswers']['answers'] ?? null;
                $hasKey = is_array($ans) && count($ans) > 0;
                if ($pts > 0) {
                    $maxScore += $pts;
                    if ($hasKey) $validQCount++;
                }
            };
            foreach ($items as $it) {
                if (!is_array($it)) continue;
                if (isset($it['questionItem']['question'])) {
                    $checkQ($it['questionItem']['question']);
                } elseif (is_array($it['questionGroupItem']['questions'] ?? null)) {
                    foreach ($it['questionGroupItem']['questions'] as $q) {
                        $checkQ($q);
                    }
                }
            }
            sendJson([
                'success' => true,
                'formId' => $formId,
                'title' => trim((string)($data['info']['title'] ?? ($data['info']['documentTitle'] ?? 'Tanpa Judul'))),
                'questionCount' => $qCount,
                'validQuestionCount' => $validQCount,
                'totalItems' => count($items),
                'isQuiz' => !empty($data['settings']['quizSettings']['isQuiz']),
                'maxScore' => $maxScore,
                'responderUri' => trim((string)($data['responderUri'] ?? '')),
            ]);
        }

        // POST /google-forms/sync-responses (Tarik Respon & Skor via Forms API v1 + Cache 20s)
        if ($endpoint === 'google-forms/sync-responses' && $method === 'POST') {
            $examSessionId = trim((string)($body['examSessionId'] ?? ($body['exam_session_id'] ?? '')));
            $stEx = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
            $stEx->execute([$examSessionId]);
            $exam = $stEx->fetch();
            if (!$exam) sendJson(['error' => 'Sesi ujian tidak ditemukan.'], 404);

            $targetForm = trim((string)($body['formUrl'] ?? ($body['formId'] ?? ($exam['gform_api_id'] ?? ''))));
            $ex = $egExtractFormId($targetForm);
            if (!$ex['ok']) sendJson(['success' => false, 'error' => $ex['error']], 400);
            $formId = $ex['formId'];

            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $forceRefresh = !empty($body['forceRefresh']);
            $cacheFile = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'eg_gform_cache_' . md5($formId) . '.json';
            $responses = null;
            $fromCache = false;
            $fetchedAt = date('c');

            if (!$forceRefresh && file_exists($cacheFile) && (time() - filemtime($cacheFile) < 20)) {
                $cached = json_decode((string)@file_get_contents($cacheFile), true);
                if (is_array($cached) && is_array($cached['responses'] ?? null)) {
                    $responses = $cached['responses'];
                    $fetchedAt = $cached['fetchedAt'] ?? $fetchedAt;
                    $fromCache = true;
                }
            }

            if ($responses === null) {
                $tok = $egGetGoogleSAToken($instRow, ['https://www.googleapis.com/auth/forms.responses.readonly']);
                if (!$tok['ok']) sendJson(['success' => false, 'error' => $tok['error']], 400);
                $responses = [];
                $pageToken = '';
                $guard = 0;
                while ($guard < 15) {
                    $guard++;
                    $qs = $pageToken !== '' ? ('?pageSize=500&pageToken=' . rawurlencode($pageToken)) : '?pageSize=500';
                    $res = $egHttpGetBearer('https://forms.googleapis.com/v1/forms/' . rawurlencode($formId) . '/responses' . $qs, $tok['access_token']);
                    if ($res['raw'] === false) sendJson(['success' => false, 'error' => 'Gagal menghubungi Google Forms API.'], 502);
                    $data = json_decode($res['raw'], true) ?: [];
                    if ($res['code'] >= 400 || !empty($data['error'])) {
                        $code = (int)($data['error']['code'] ?? $res['code'] ?? 400);
                        if ($code === 403 || $code === 404) {
                            sendJson(['success' => false, 'error' => 'Akses respon Google Form ditolak. Pastikan Google Form dibagikan ke email bot: ' . ($instRow['google_sa_client_email'] ?? '')], 400);
                        }
                        sendJson(['success' => false, 'error' => 'Google Forms API: ' . ($data['error']['message'] ?? ('HTTP ' . $code))], 400);
                    }
                    foreach (($data['responses'] ?? []) as $r) {
                        $textVals = [];
                        if (is_array($r['answers'] ?? null)) {
                            foreach ($r['answers'] as $ans) {
                                foreach (($ans['textAnswers']['answers'] ?? []) as $tv) {
                                    $sv = trim((string)($tv['value'] ?? ''));
                                    if ($sv !== '') $textVals[] = $sv;
                                }
                            }
                        }
                        $responses[] = [
                            'responseId' => (string)($r['responseId'] ?? ''),
                            'respondentEmail' => strtolower(trim((string)($r['respondentEmail'] ?? ''))),
                            'lastSubmittedTime' => (string)($r['lastSubmittedTime'] ?? ($r['createTime'] ?? '')),
                            'totalScore' => isset($r['totalScore']) ? (float)$r['totalScore'] : null,
                            'textValues' => $textVals,
                        ];
                    }
                    if (!empty($data['nextPageToken'])) {
                        $pageToken = (string)$data['nextPageToken'];
                    } else {
                        break;
                    }
                }
                @file_put_contents($cacheFile, json_encode(['fetchedAt' => $fetchedAt, 'responses' => $responses]));
            }

            $syncScores = !array_key_exists('syncScores', $body) || !empty($body['syncScores']);
            $canWriteScores = $syncScores && (($exam['score_status'] ?? 'draft') === 'draft');

            $students = $pdo->query("SELECT * FROM users WHERE role = 'student'")->fetchAll();
            $byEmail = [];
            $byIdentity = [];
            foreach ($students as $st) {
                if (!empty($st['google_email'])) $byEmail[strtolower(trim($st['google_email']))] = $st;
                if (!empty($st['email'])) $byEmail[strtolower(trim($st['email']))] = $st;
                if (!empty($st['nisn']) && strlen(trim($st['nisn'])) >= 4) $byIdentity[strtolower(trim($st['nisn']))] = $st;
                if (!empty($st['nomor_ujian']) && strlen(trim($st['nomor_ujian'])) >= 4) $byIdentity[strtolower(trim($st['nomor_ujian']))] = $st;
            }

            $markStmt = $pdo->prepare("UPDATE student_attempts SET gform_submitted = 1, gform_submitted_at = ? WHERE student_id = ? AND exam_session_id = ?");
            $matchedIds = [];
            $updatedScores = 0;
            $scoreMax = (float)($exam['score_max'] ?? 100);
            $scoreWeight = (float)($exam['score_weight'] ?? 100);
            if ($scoreMax <= 0) $scoreMax = 100;

            foreach ($responses as $resp) {
                $email = $resp['respondentEmail'];
                $matched = ($email !== '' && isset($byEmail[$email])) ? $byEmail[$email] : null;
                if (!$matched) {
                    foreach ($resp['textValues'] as $tv) {
                        $clean = strtolower(trim($tv));
                        if (strlen($clean) >= 4 && isset($byIdentity[$clean])) {
                            $matched = $byIdentity[$clean];
                            break;
                        }
                    }
                }
                $subTime = $resp['lastSubmittedTime'] ?: date('c');
                if ($matched) {
                    $matchedIds[$matched['id']] = true;
                    $markStmt->execute([$subTime, $matched['id'], $examSessionId]);
                }
                if ($canWriteScores && $resp['totalScore'] !== null) {
                    $scoreEmail = $email ?: ($matched['google_email'] ?? ($matched['email'] ?? ($matched['nisn'] ?? $resp['responseId'])));
                    if ($scoreEmail !== '') {
                        $rawScore = (float)$resp['totalScore'];
                        $finalScore = round(($rawScore / $scoreMax) * $scoreWeight, 2);
                        $scoreId = 'scr-' . bin2hex(random_bytes(6));
                        $pdo->prepare("INSERT INTO exam_scores (id, exam_session_id, student_id, student_email, score_raw, score_max, score_final, submission_time, source, status, pulled_at, updated_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'gform', ?, datetime('now'), datetime('now'))
                            ON CONFLICT(exam_session_id, student_email) DO UPDATE SET
                                student_id = COALESCE(excluded.student_id, exam_scores.student_id),
                                score_raw = excluded.score_raw,
                                score_max = excluded.score_max,
                                score_final = excluded.score_final,
                                submission_time = excluded.submission_time,
                                source = 'gform',
                                pulled_at = datetime('now'),
                                updated_at = datetime('now')")
                            ->execute([$scoreId, $examSessionId, $matched ? $matched['id'] : null, $scoreEmail, $rawScore, $scoreMax, $finalScore, $subTime, $exam['score_status'] ?? 'draft']);
                        $updatedScores++;
                    }
                }
            }

            $allScores = [];
            if ($canWriteScores) {
                $stSc = $pdo->prepare("SELECT * FROM exam_scores WHERE exam_session_id = ? ORDER BY updated_at DESC");
                $stSc->execute([$examSessionId]);
                $allScores = array_map('rowToScore', $stSc->fetchAll());
            }

            sendJson([
                'success' => true,
                'formId' => $formId,
                'fromCache' => $fromCache,
                'fetchedAt' => $fetchedAt,
                'totalResponses' => count($responses),
                'matchedStudents' => count($matchedIds),
                'updatedScores' => $updatedScores,
                'submittedStudentIds' => array_keys($matchedIds),
                'scores' => $canWriteScores ? $allScores : null,
            ]);
        }

        // Helper Google Sheets API v4 (Fase 3)
        $egExtractSheetId = function($raw) {
            $input = trim((string)$raw);
            if ($input === '') return ['ok' => false, 'error' => 'URL atau ID Google Spreadsheet belum diisi.'];
            if (preg_match('/\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,})/', $input, $m)) return ['ok' => true, 'spreadsheetId' => $m[1]];
            if (preg_match('/^[a-zA-Z0-9_-]{20,120}$/', $input)) return ['ok' => true, 'spreadsheetId' => $input];
            return ['ok' => false, 'error' => 'Format URL / ID Google Spreadsheet tidak valid.'];
        };

        $egHttpJsonBearer = function($method, $url, $token, $payload = null) {
            $jsonBody = $payload !== null ? json_encode($payload) : null;
            if (function_exists('curl_init')) {
                $ch = curl_init($url);
                curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_TIMEOUT, 20);
                $hdrs = ['Authorization: Bearer ' . $token];
                if ($jsonBody !== null) {
                    $hdrs[] = 'Content-Type: application/json';
                    curl_setopt($ch, CURLOPT_POSTFIELDS, $jsonBody);
                }
                curl_setopt($ch, CURLOPT_HTTPHEADER, $hdrs);
                $raw = curl_exec($ch);
                $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                return ['raw' => $raw, 'code' => $code];
            }
            $hdrStr = "Authorization: Bearer {$token}\r\n";
            $httpOpts = ['method' => $method, 'timeout' => 20, 'ignore_errors' => true];
            if ($jsonBody !== null) {
                $hdrStr .= "Content-Type: application/json\r\n";
                $httpOpts['content'] = $jsonBody;
            }
            $httpOpts['header'] = $hdrStr;
            $raw = @file_get_contents($url, false, stream_context_create(['http' => $httpOpts]));
            $code = 200;
            $respH = function_exists('http_get_last_response_headers') ? http_get_last_response_headers() : [];
            if (!empty($respH[0]) && preg_match('/\s(\d{3})\s/', $respH[0], $m)) $code = (int)$m[1];
            return ['raw' => $raw, 'code' => $code];
        };

        $egFetchSheetMeta = function($instRow, $rawUrl) use ($egExtractSheetId, $egGetGoogleSAToken, $egHttpGetBearer) {
            $ex = $egExtractSheetId($rawUrl);
            if (!$ex['ok']) return ['ok' => false, 'error' => $ex['error']];
            $tok = $egGetGoogleSAToken($instRow, ['https://www.googleapis.com/auth/spreadsheets']);
            if (!$tok['ok']) return ['ok' => false, 'error' => $tok['error']];
            $sid = $ex['spreadsheetId'];
            $res = $egHttpGetBearer('https://sheets.googleapis.com/v4/spreadsheets/' . rawurlencode($sid) . '?fields=properties.title,sheets.properties(sheetId,title,gridProperties)', $tok['access_token']);
            if ($res['raw'] === false) return ['ok' => false, 'error' => 'Gagal menghubungi Google Sheets API.'];
            $data = json_decode($res['raw'], true) ?: [];
            if ($res['code'] >= 400 || !empty($data['error'])) {
                $code = (int)($data['error']['code'] ?? $res['code'] ?? 400);
                $rawMsg = trim((string)($data['error']['message'] ?? ''));
                $lowerMsg = strtolower($rawMsg);
                if (strpos($lowerMsg, 'has not been used') !== false || strpos($lowerMsg, 'is disabled') !== false || strpos($lowerMsg, 'service_disabled') !== false) {
                    return ['ok' => false, 'error' => 'Google Sheets API belum diaktifkan di Google Cloud Console! Buka APIs & Services → Library → cari "Google Sheets API" → klik Enable, lalu coba lagi dalam 1–2 menit. (Detail Google: ' . $rawMsg . ')'];
                }
                if ($code === 403 || $code === 404) {
                    return ['ok' => false, 'error' => 'Akses Spreadsheet ditolak (HTTP ' . $code . '). Pastikan file Spreadsheet sudah dibagikan (Share) ke email bot: ' . ($instRow['google_sa_client_email'] ?? '') . ($rawMsg !== '' ? ' — Detail Google: ' . $rawMsg : '')];
                }
                return ['ok' => false, 'error' => 'Google Sheets API: ' . ($rawMsg !== '' ? $rawMsg : ('HTTP ' . $code))];
            }
            $sheets = [];
            foreach (($data['sheets'] ?? []) as $s) {
                $sheets[] = [
                    'sheetId' => $s['properties']['sheetId'] ?? 0,
                    'title' => (string)($s['properties']['title'] ?? 'Sheet1'),
                    'rowCount' => $s['properties']['gridProperties']['rowCount'] ?? 0,
                ];
            }
            return [
                'ok' => true,
                'access_token' => $tok['access_token'],
                'spreadsheetId' => $sid,
                'title' => (string)($data['properties']['title'] ?? 'Tanpa Judul'),
                'sheets' => $sheets,
            ];
        };

        // POST /google-sheets/validate (Validasi Koneksi & Header Kolom Spreadsheet — Ambil Kolom Pertama)
        if ($endpoint === 'google-sheets/validate' && $method === 'POST') {
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $meta = $egFetchSheetMeta($instRow, $body['spreadsheetUrl'] ?? ($body['url'] ?? ''));
            if (!$meta['ok']) sendJson(['success' => false, 'error' => $meta['error']], 400);

            $preferredTab = $meta['sheets'][0]['title'] ?? 'Sheet1';
            foreach ($meta['sheets'] as $sh) {
                if (preg_match('/form\s*responses|jawaban\s*formulir/i', $sh['title'])) {
                    $preferredTab = $sh['title'];
                    break;
                }
            }
            $range = rawurlencode("'" . str_replace("'", "''", $preferredTab) . "'!A1:Z2");
            $res = $egHttpGetBearer('https://sheets.googleapis.com/v4/spreadsheets/' . rawurlencode($meta['spreadsheetId']) . '/values/' . $range . '?valueRenderOption=FORMATTED_VALUE', $meta['access_token']);
            if ($res['raw'] === false) sendJson(['success' => false, 'error' => 'Gagal membaca baris header Spreadsheet.'], 502);
            $data = json_decode($res['raw'], true) ?: [];
            if ($res['code'] >= 400 || !empty($data['error'])) {
                sendJson(['success' => false, 'error' => 'Google Sheets API: ' . ($data['error']['message'] ?? ('HTTP ' . $res['code']))], 400);
            }
            $rawHeaders = array_map(function($h) { return trim((string)$h); }, $data['values'][0] ?? []);
            $colLetter = function($idx) {
                $n = (int)$idx;
                $let = '';
                while ($n >= 0) {
                    $let = chr(($n % 26) + 65) . $let;
                    $n = intdiv($n, 26) - 1;
                }
                return $let;
            };
            $emailIdx = -1; $tsIdx = -1; $scoreIdx = -1;
            foreach ($rawHeaders as $idx => $rh) {
                $lh = strtolower($rh);
                if ($emailIdx === -1 && (strpos($lh, 'email') !== false || strpos($lh, 'surel') !== false || strpos($lh, 'username') !== false)) $emailIdx = $idx;
                if ($tsIdx === -1 && (strpos($lh, 'timestamp') !== false || strpos($lh, 'waktu') !== false || strpos($lh, 'tanggal') !== false)) $tsIdx = $idx;
                if ($scoreIdx === -1 && (strpos($lh, 'score') !== false || strpos($lh, 'skor') !== false || strpos($lh, 'total point') !== false || strpos($lh, 'nilai') !== false || strpos($lh, 'poin') !== false)) $scoreIdx = $idx;
            }
            $detected = [
                'email' => $emailIdx >= 0 ? ['index' => $emailIdx, 'col' => $colLetter($emailIdx), 'header' => $rawHeaders[$emailIdx]] : null,
                'timestamp' => $tsIdx >= 0 ? ['index' => $tsIdx, 'col' => $colLetter($tsIdx), 'header' => $rawHeaders[$tsIdx]] : null,
                'score' => $scoreIdx >= 0 ? ['index' => $scoreIdx, 'col' => $colLetter($scoreIdx), 'header' => $rawHeaders[$scoreIdx]] : null,
            ];
            $missing = [];
            if (!$detected['email']) $missing[] = 'Email Address';
            if (!$detected['timestamp']) $missing[] = 'Timestamp';
            if (!$detected['score']) $missing[] = 'Score / Skor';

            sendJson([
                'success' => true,
                'spreadsheetId' => $meta['spreadsheetId'],
                'title' => $meta['title'],
                'sheetTitle' => $preferredTab,
                'sheetCount' => count($meta['sheets']),
                'headersCount' => count($rawHeaders),
                'detectedColumns' => $detected,
                'missingColumns' => $missing,
                'isHeaderValid' => ($detected['email'] !== null && $detected['score'] !== null),
            ]);
        }

        // POST /google-sheets/metadata (Daftar Tab Spreadsheet Private)
        if ($endpoint === 'google-sheets/metadata' && $method === 'POST') {
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $meta = $egFetchSheetMeta($instRow, $body['spreadsheetUrl'] ?? ($body['url'] ?? ''));
            if (!$meta['ok']) sendJson(['success' => false, 'error' => $meta['error']], 400);
            sendJson(['success' => true, 'spreadsheetId' => $meta['spreadsheetId'], 'title' => $meta['title'], 'sheets' => $meta['sheets']]);
        }

        // POST /google-sheets/push-recap (Kirim Rekap Nilai, Presensi, Durasi & Pelanggaran ke Spreadsheet)
        if ($endpoint === 'google-sheets/push-recap' && $method === 'POST') {
            $examSessionId = trim((string)($body['examSessionId'] ?? ($body['exam_session_id'] ?? '')));
            $stEx = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
            $stEx->execute([$examSessionId]);
            $exam = $stEx->fetch();
            if (!$exam) sendJson(['success' => false, 'error' => 'Sesi ujian tidak ditemukan.'], 404);

            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $targetUrl = trim((string)($body['spreadsheetUrl'] ?? ($body['url'] ?? ($exam['respon_base_url'] ?? ''))));
            $meta = $egFetchSheetMeta($instRow, $targetUrl);
            if (!$meta['ok']) sendJson(['success' => false, 'error' => $meta['error']], 400);

            $rawTitle = trim((string)($body['sheetTitle'] ?? ('Rekap_' . substr($exam['subject'] ?: ($exam['title'] ?: 'Ujian'), 0, 40))));
            $cleanTitle = trim(preg_replace('/\s+/', ' ', preg_replace('/[\\\\\/?*\[\]:]/', ' ', $rawTitle)));
            if ($cleanTitle === '') $cleanTitle = 'Rekap_ExamGuard';
            $cleanTitle = substr($cleanTitle, 0, 80);

            $existingTab = null;
            foreach ($meta['sheets'] as $sh) {
                if (strtolower($sh['title']) === strtolower($cleanTitle)) {
                    $existingTab = $sh['title'];
                    break;
                }
            }
            $finalTitle = $existingTab ?: $cleanTitle;
            $createdTab = false;

            if (!$existingTab) {
                $addRes = $egHttpJsonBearer('POST', 'https://sheets.googleapis.com/v4/spreadsheets/' . rawurlencode($meta['spreadsheetId']) . ':batchUpdate', $meta['access_token'], [
                    'requests' => [['addSheet' => ['properties' => ['title' => $finalTitle]]]],
                ]);
                $addData = json_decode((string)$addRes['raw'], true) ?: [];
                if ($addRes['code'] >= 400 || !empty($addData['error'])) {
                    sendJson(['success' => false, 'error' => 'Gagal membuat tab "' . $finalTitle . '". Pastikan email bot (' . ($instRow['google_sa_client_email'] ?? '') . ') diberi izin Editor.'], 400);
                }
                $createdTab = true;
            } else {
                $clearRange = rawurlencode("'" . str_replace("'", "''", $finalTitle) . "'!A:Z");
                $egHttpJsonBearer('POST', 'https://sheets.googleapis.com/v4/spreadsheets/' . rawurlencode($meta['spreadsheetId']) . '/values/' . $clearRange . ':clear', $meta['access_token'], new stdClass());
            }

            $gradeLevel = (int)($exam['grade_level'] ?? 0);
            if ($gradeLevel > 0) {
                $stStu = $pdo->prepare("SELECT * FROM users WHERE role = 'student' AND tingkat = ? ORDER BY kelas ASC, nama ASC");
                $stStu->execute([$gradeLevel]);
                $students = $stStu->fetchAll();
            } else {
                $students = $pdo->query("SELECT * FROM users WHERE role = 'student' ORDER BY kelas ASC, nama ASC")->fetchAll();
            }

            $stAtt = $pdo->prepare("SELECT * FROM student_attempts WHERE exam_session_id = ?");
            $stAtt->execute([$examSessionId]);
            $attByStu = [];
            foreach ($stAtt->fetchAll() as $a) $attByStu[$a['student_id']] = $a;

            $stAttd = $pdo->prepare("SELECT * FROM exam_attendance WHERE exam_session_id = ?");
            $stAttd->execute([$examSessionId]);
            $attdByStu = [];
            foreach ($stAttd->fetchAll() as $a) $attdByStu[$a['student_id']] = $a;

            $stSc = $pdo->prepare("SELECT * FROM exam_scores WHERE exam_session_id = ?");
            $stSc->execute([$examSessionId]);
            $scByStu = [];
            $scByEmail = [];
            foreach ($stSc->fetchAll() as $sc) {
                if (!empty($sc['student_id'])) $scByStu[$sc['student_id']] = $sc;
                if (!empty($sc['student_email'])) $scByEmail[strtolower(trim($sc['student_email']))] = $sc;
            }

            $rows = [[
                'No', 'No. Ujian', 'NISN', 'Nama Peserta', 'Kelas', 'Ruang',
                'Presensi', 'Status Ujian', 'Submit GForm', 'Waktu Mulai', 'Waktu Selesai',
                'Durasi (Menit)', 'Pelanggaran', 'Skor Mentah', 'Nilai Akhir',
            ]];
            foreach ($students as $idx => $st) {
                $att = $attByStu[$st['id']] ?? null;
                $attd = $attdByStu[$st['id']] ?? null;
                $sc = $scByStu[$st['id']] ?? null;
                if (!$sc && !empty($st['google_email'])) $sc = $scByEmail[strtolower(trim($st['google_email']))] ?? null;
                if (!$sc && !empty($st['email'])) $sc = $scByEmail[strtolower(trim($st['email']))] ?? null;

                $durMin = ($att && !empty($att['time_spent_seconds'])) ? round(((float)$att['time_spent_seconds']) / 60, 1) : 0;
                $rows[] = [
                    $idx + 1,
                    !empty($st['nomor_ujian']) ? ("'" . $st['nomor_ujian']) : '',
                    !empty($st['nisn']) ? ("'" . $st['nisn']) : '',
                    $st['nama'] ?? '',
                    $st['kelas'] ?? '',
                    $st['ruang'] ?? '',
                    $attd['status'] ?? (($att && ($att['status'] ?? '') === 'COMPLETED') ? 'HADIR' : 'BELUM'),
                    $att['status'] ?? 'NOT_STARTED',
                    ($att && !empty($att['gform_submitted'])) ? 'YA' : '-',
                    $att['started_at'] ?? '',
                    $att['completed_at'] ?? '',
                    $durMin,
                    $att ? (int)($att['violation_count'] ?? 0) : 0,
                    $sc ? (float)($sc['score_raw'] ?? 0) : '',
                    $sc ? (float)($sc['score_final'] ?? 0) : '',
                ];
            }

            $writeRange = rawurlencode("'" . str_replace("'", "''", $finalTitle) . "'!A1");
            $writeRes = $egHttpJsonBearer('PUT', 'https://sheets.googleapis.com/v4/spreadsheets/' . rawurlencode($meta['spreadsheetId']) . '/values/' . $writeRange . '?valueInputOption=USER_ENTERED', $meta['access_token'], [
                'majorDimension' => 'ROWS',
                'values' => $rows,
            ]);
            $writeData = json_decode((string)$writeRes['raw'], true) ?: [];
            if ($writeRes['code'] >= 400 || !empty($writeData['error'])) {
                sendJson(['success' => false, 'error' => 'Gagal menulis rekap: ' . ($writeData['error']['message'] ?? 'Pastikan email bot memiliki izin Editor.')], 400);
            }

            sendJson([
                'success' => true,
                'spreadsheetId' => $meta['spreadsheetId'],
                'spreadsheetTitle' => $meta['title'],
                'sheetTitle' => $finalTitle,
                'createdTab' => $createdTab,
                'updatedRows' => $writeData['updatedRows'] ?? count($rows),
                'totalStudents' => max(0, count($rows) - 1),
            ]);
        }

        // POST /google-sheets/fetch-students (Tarik Master Peserta dari Google Sheet Private)
        if ($endpoint === 'google-sheets/fetch-students' && $method === 'POST') {
            if (($GLOBALS['callerRole'] ?? null) === 'proctor' || (($GLOBALS['callerRole'] ?? null) !== null && ($GLOBALS['callerRole'] ?? null) !== 'admin')) {
                sendJson(['error' => 'Akses Ditolak: Hanya Super Admin yang dapat mengimpor peserta dari Google Sheet.'], 403);
            }
            $instRow = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $meta = $egFetchSheetMeta($instRow, $body['spreadsheetUrl'] ?? ($body['url'] ?? ''));
            if (!$meta['ok']) sendJson(['success' => false, 'error' => $meta['error']], 400);

            $reqTab = trim((string)($body['sheetTitle'] ?? ''));
            $chosenTab = $meta['sheets'][0]['title'] ?? 'Sheet1';
            foreach ($meta['sheets'] as $sh) {
                if ($reqTab !== '' && $sh['title'] === $reqTab) {
                    $chosenTab = $sh['title'];
                    break;
                }
            }
            $range = rawurlencode("'" . str_replace("'", "''", $chosenTab) . "'!A1:Z2500");
            $res = $egHttpGetBearer('https://sheets.googleapis.com/v4/spreadsheets/' . rawurlencode($meta['spreadsheetId']) . '/values/' . $range . '?valueRenderOption=FORMATTED_VALUE', $meta['access_token']);
            if ($res['raw'] === false) sendJson(['success' => false, 'error' => 'Gagal membaca data Google Sheet.'], 502);
            $data = json_decode($res['raw'], true) ?: [];
            if ($res['code'] >= 400 || !empty($data['error'])) {
                sendJson(['success' => false, 'error' => 'Google Sheets API: ' . ($data['error']['message'] ?? ('HTTP ' . $res['code']))], 400);
            }

            $csvLines = [];
            foreach (($data['values'] ?? []) as $row) {
                if (!is_array($row)) continue;
                $hasContent = false;
                $escaped = [];
                foreach ($row as $cell) {
                    $s = trim((string)$cell);
                    if ($s !== '') $hasContent = true;
                    if (strpos($s, ',') !== false || strpos($s, '"') !== false || strpos($s, "\n") !== false) {
                        $s = '"' . str_replace('"', '""', $s) . '"';
                    }
                    $escaped[] = $s;
                }
                if ($hasContent) $csvLines[] = implode(',', $escaped);
            }

            sendJson([
                'success' => true,
                'spreadsheetId' => $meta['spreadsheetId'],
                'spreadsheetTitle' => $meta['title'],
                'sheetTitle' => $chosenTab,
                'sheets' => $meta['sheets'],
                'rowCount' => max(0, count($csvLines) - 1),
                'csvText' => implode("\n", $csvLines),
            ]);
        }

        // POST /scores/pull (Tarik data Google Sheets API v4 via Service Account Private)
        if ($endpoint === 'scores/pull' && $method === 'POST') {
            $examSessionId = $body['examSessionId'] ?? '';
            $stmtExam = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
            $stmtExam->execute([$examSessionId]);
            $exam = $stmtExam->fetch();
            if (!$exam) {
                sendJson(['error' => 'Sesi ujian tidak ditemukan.'], 404);
            }
            if (($exam['score_status'] ?? 'draft') !== 'draft') {
                sendJson(['error' => 'Status nilai ujian sudah dikunci. Ubah status ke Draf untuk menarik ulang data.'], 400);
            }

            $inst = $pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch();
            $saTok = $egGetGoogleSAToken($inst);
            if (!$saTok['ok']) {
                sendJson(['error' => $saTok['error']], 400);
            }

            $targetUrl = trim($body['spreadsheetUrl'] ?? ($exam['respon_base_url'] ?? ''));
            preg_match('/[-\w]{25,}/', $targetUrl, $idMatch);
            $spreadsheetId = $idMatch[0] ?? $targetUrl;
            if (empty($spreadsheetId)) {
                sendJson(['error' => 'ID Spreadsheet / URL Respon Google Sheet tidak valid.'], 400);
            }

            $range = urlencode($body['range'] ?? 'Form Responses 1!A1:Z500');
            $sheetsApiUrl = "https://sheets.googleapis.com/v4/spreadsheets/{$spreadsheetId}/values/{$range}";

            $jsonResponse = false;
            if (function_exists('curl_init')) {
                $ch = curl_init($sheetsApiUrl);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_TIMEOUT, 15);
                curl_setopt($ch, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $saTok['access_token']]);
                $jsonResponse = curl_exec($ch);
                curl_close($ch);
            } else {
                $ctx = stream_context_create([
                    'http' => [
                        'timeout' => 15,
                        'ignore_errors' => true,
                        'header' => "Authorization: Bearer {$saTok['access_token']}\r\n",
                    ],
                ]);
                $jsonResponse = @file_get_contents($sheetsApiUrl, false, $ctx);
            }
            if ($jsonResponse === false) {
                sendJson(['error' => 'Gagal menghubungi server Google Sheets API.'], 500);
            }

            $gData = json_decode($jsonResponse, true);
            if (!empty($gData['error'])) {
                $errCode = (int)($gData['error']['code'] ?? 400);
                $botEmail = $inst['google_sa_client_email'] ?? '';
                if ($errCode === 403 || $errCode === 404) {
                    sendJson(['error' => 'Akses Spreadsheet ditolak. Pastikan file Spreadsheet sudah dibagikan (Share) ke email bot: ' . $botEmail], 403);
                }
                sendJson(['error' => 'Google Sheets API: ' . ($gData['error']['message'] ?? 'Error')], 400);
            }

            $rows = $gData['values'] ?? [];
            if (count($rows) < 2) {
                sendJson(['success' => true, 'count' => 0, 'message' => 'Tidak ada baris data respon pada spreadsheet.']);
            }

            $headers = array_map(function($h) { return strtolower(trim((string)$h)); }, $rows[0]);
            $emailColIdx = -1;
            $scoreColIdx = -1;
            $timestampColIdx = -1;

            foreach ($headers as $idx => $h) {
                if ($emailColIdx === -1 && (strpos($h, 'email') !== false || strpos($h, 'surel') !== false || strpos($h, 'username') !== false)) {
                    $emailColIdx = $idx;
                }
                if ($scoreColIdx === -1 && (strpos($h, 'score') !== false || strpos($h, 'skor') !== false || strpos($h, 'total point') !== false || strpos($h, 'nilai') !== false || strpos($h, 'poin') !== false)) {
                    $scoreColIdx = $idx;
                }
                if ($timestampColIdx === -1 && (strpos($h, 'timestamp') !== false || strpos($h, 'waktu') !== false || strpos($h, 'tanggal') !== false)) {
                    $timestampColIdx = $idx;
                }
            }

            if ($emailColIdx === -1) {
                sendJson(['error' => 'Kolom Email tidak ditemukan pada baris header sheet.'], 400);
            }

            $hasOAuth = !empty(trim($inst['google_client_id'] ?? ''));
            $allUsers = $pdo->query("SELECT * FROM users WHERE role = 'student'")->fetchAll();
            $stmtExisting = $pdo->prepare("SELECT student_id, student_email FROM exam_scores WHERE exam_session_id = ?");
            $stmtExisting->execute([$examSessionId]);
            $existingRows = $stmtExisting->fetchAll();
            $existingStudentEmailMap = [];
            foreach ($existingRows as $er) {
                if (!empty($er['student_id'])) {
                    $existingStudentEmailMap[$er['student_id']] = strtolower(trim((string)($er['student_email'] ?? '')));
                }
            }
            $matchedCount = 0;
            $updatedCount = 0;

            $stmtUpsert = $pdo->prepare("INSERT INTO exam_scores (
                id, exam_session_id, student_id, student_email, score_raw, score_max, score_final, submission_time, source, status, pulled_at, updated_at
            ) VALUES (
                :id, :exam_session_id, :student_id, :student_email, :score_raw, :score_max, :score_final, :submission_time, :source, :status, datetime('now'), datetime('now')
            ) ON CONFLICT(exam_session_id, student_email) DO UPDATE SET
                student_id = COALESCE(excluded.student_id, exam_scores.student_id),
                score_raw = excluded.score_raw,
                score_max = excluded.score_max,
                score_final = excluded.score_final,
                submission_time = excluded.submission_time,
                source = excluded.source,
                status = excluded.status,
                pulled_at = excluded.pulled_at,
                updated_at = excluded.updated_at");

            $scoreMax = (float)($exam['score_max'] ?? 100);
            if ($scoreMax <= 0) $scoreMax = 100;
            $scoreWeight = (float)($exam['score_weight'] ?? 100);
            if ($scoreWeight <= 0) $scoreWeight = 100;
            $scoreFormula = strtolower((string)($exam['score_formula'] ?? 'linear'));

            for ($i = 1; $i < count($rows); $i++) {
                $row = $rows[$i];
                $email = strtolower(trim((string)($row[$emailColIdx] ?? '')));
                if (empty($email)) continue;

                // Prioritas 1: Email SSO Google tertaut; Alternatif: Email data peserta walau SSO belum aktif
                $matchedUser = null;
                foreach ($allUsers as $u) {
                    if (!empty($u['google_email']) && strtolower(trim($u['google_email'])) === $email) {
                        $matchedUser = $u;
                        break;
                    }
                }
                if (!$matchedUser) {
                    foreach ($allUsers as $u) {
                        if (!empty($u['email']) && strtolower(trim($u['email'])) === $email) {
                            $matchedUser = $u;
                            break;
                        }
                    }
                }

                // Immutability: jika siswa sudah memiliki rekaman nilai di sesi ini dengan email berbeda, jangan timpa
                if ($matchedUser && isset($existingStudentEmailMap[$matchedUser['id']]) && $existingStudentEmailMap[$matchedUser['id']] !== $email) {
                    continue;
                }

                $rawScore = 0;
                $detectedMax = $scoreMax;
                if ($scoreColIdx !== -1 && isset($row[$scoreColIdx])) {
                    $scoreStr = trim(str_replace(',', '.', (string)$row[$scoreColIdx]));
                    if (preg_match('/([0-9.]+)\s*\/\s*([0-9.]+)/', $scoreStr, $sm)) {
                        $rawScore = (float)$sm[1];
                        $sheetMax = (float)$sm[2];
                        if ($sheetMax > 0) $detectedMax = $sheetMax;
                    } elseif (preg_match('/[0-9.]+/', $scoreStr, $pm)) {
                        $rawScore = (float)$pm[0];
                    }
                }

                $finalScore = ($scoreFormula === 'raw') ? $rawScore : (($rawScore / max(1, $detectedMax)) * $scoreWeight);
                $finalScore = max(0, min(100, round($finalScore, 2)));

                $subTime = ($timestampColIdx !== -1 && isset($row[$timestampColIdx])) ? (string)$row[$timestampColIdx] : date('Y-m-d H:i:s');
                $scoreId = 'sc_' . bin2hex(random_bytes(8));

                $stmtUpsert->execute([
                    ':id' => $scoreId,
                    ':exam_session_id' => $examSessionId,
                    ':student_id' => $matchedUser ? $matchedUser['id'] : null,
                    ':student_email' => $email,
                    ':score_raw' => $rawScore,
                    ':score_max' => $detectedMax,
                    ':score_final' => $finalScore,
                    ':submission_time' => $subTime,
                    ':source' => 'gform',
                    ':status' => $exam['score_status'] ?? 'draft'
                ]);

                if ($matchedUser) $matchedCount++;
                $updatedCount++;
            }

            $stmtFetch = $pdo->prepare("SELECT * FROM exam_scores WHERE exam_session_id = ? ORDER BY student_email ASC");
            $stmtFetch->execute([$examSessionId]);
            $scores = array_map('rowToScore', $stmtFetch->fetchAll());

            sendJson([
                'success' => true,
                'totalRows' => count($rows) - 1,
                'processed' => $updatedCount,
                'matchedStudents' => $matchedCount,
                'scores' => $scores
            ]);
        }

        // GET /scores?exam_session_id=xxx
        if ($method === 'GET') {
            $sessionId = $_GET['exam_session_id'] ?? null;
            if ($sessionId) {
                $stmt = $pdo->prepare("SELECT * FROM exam_scores WHERE exam_session_id = ? ORDER BY student_email ASC");
                $stmt->execute([$sessionId]);
                sendJson(array_map('rowToScore', $stmt->fetchAll()));
            } else {
                $rows = $pdo->query("SELECT * FROM exam_scores ORDER BY updated_at DESC")->fetchAll();
                sendJson(array_map('rowToScore', $rows));
            }
        }

        // POST /scores (Input manual)
        if ($method === 'POST') {
            $id = $body['id'] ?? ('sc_' . bin2hex(random_bytes(8)));
            $sessionId = $body['exam_session_id'] ?? '';
            $stmtExam = $pdo->prepare("SELECT * FROM exam_sessions WHERE id = ?");
            $stmtExam->execute([$sessionId]);
            $exam = $stmtExam->fetch();

            $scoreMax = (float)($body['score_max'] ?? ($exam['score_max'] ?? 100));
            if ($scoreMax <= 0) $scoreMax = 100;
            $scoreWeight = (float)($body['score_weight'] ?? ($exam['score_weight'] ?? 100));
            if ($scoreWeight <= 0) $scoreWeight = 100;
            $scoreFormula = strtolower((string)($body['score_formula'] ?? ($exam['score_formula'] ?? 'linear')));
            $rawScore = (float)($body['score_raw'] ?? 0);
            $finalScore = isset($body['score_final']) && $body['score_final'] !== '' && $body['score_final'] !== null
                ? (float)$body['score_final']
                : (($scoreFormula === 'raw') ? $rawScore : (($rawScore / $scoreMax) * $scoreWeight));
            $finalScore = max(0, min(100, round($finalScore, 2)));

            $stmt = $pdo->prepare("INSERT INTO exam_scores (
                id, exam_session_id, student_id, student_email, score_raw, score_max, score_final, submission_time, source, status, pulled_at, updated_at
            ) VALUES (
                :id, :exam_session_id, :student_id, :student_email, :score_raw, :score_max, :score_final, :submission_time, :source, :status, datetime('now'), datetime('now')
            ) ON CONFLICT(exam_session_id, student_email) DO UPDATE SET
                student_id = COALESCE(excluded.student_id, exam_scores.student_id),
                score_raw = excluded.score_raw,
                score_max = excluded.score_max,
                score_final = excluded.score_final,
                submission_time = excluded.submission_time,
                source = excluded.source,
                status = excluded.status,
                updated_at = datetime('now')");

            $stmt->execute([
                ':id' => $id,
                ':exam_session_id' => $sessionId,
                ':student_id' => $body['student_id'] ?? null,
                ':student_email' => strtolower(trim((string)($body['student_email'] ?? ''))),
                ':score_raw' => $rawScore,
                ':score_max' => $scoreMax,
                ':score_final' => $finalScore,
                ':submission_time' => $body['submission_time'] ?? date('Y-m-d H:i:s'),
                ':source' => $body['source'] ?? 'manual',
                ':status' => $body['status'] ?? 'draft'
            ]);

            $saved = $pdo->query("SELECT * FROM exam_scores WHERE id = " . $pdo->quote($id))->fetch();
            sendJson(['success' => true, 'score' => rowToScore($saved)]);
        }

        // DELETE /scores/:id
        if ($method === 'DELETE') {
            $scoreId = urldecode(end($segments));
            $stmt = $pdo->prepare("DELETE FROM exam_scores WHERE id = ?");
            $stmt->execute([$scoreId]);
            sendJson(['success' => true]);
        }
    }

    // ── /tunnel/status (Ngrok Cloud Tunnel Status) ─────────────
    if ($endpoint === 'tunnel/status' || $endpoint === 'tunnel') {
        $publicUrl = null;
        $proto = 'https';
        $tunnels = [];
        
        if (function_exists('curl_init')) {
            $ch = curl_init('http://127.0.0.1:4040/api/tunnels');
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 1);
            curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 1);
            $response = @curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($httpCode === 200 && !empty($response)) {
                $data = json_decode($response, true);
                $tunnels = $data['tunnels'] ?? [];
                foreach ($tunnels as $t) {
                    if (!empty($t['public_url'])) {
                        $publicUrl = $t['public_url'];
                        $proto = $t['proto'] ?? 'https';
                        if (str_starts_with($publicUrl, 'https://')) {
                            break;
                        }
                    }
                }
            }
        }

        sendJson([
            'success' => true,
            'active' => !empty($publicUrl),
            'public_url' => $publicUrl,
            'proto' => $proto,
            'tunnels' => $tunnels,
            'message' => !empty($publicUrl) ? 'Ngrok tunnel aktif.' : 'Ngrok tunnel tidak terdeteksi atau tidak aktif di port 4040.'
        ]);
    }

    // ── /backup & /restore ─────────────────────────────────────
    if ($endpoint === 'backup' && $method === 'GET') {
        if ($callerRole !== 'admin') {
            sendJson(['error' => 'Akses Ditolak: Fitur Backup hanya dapat diakses oleh Super Admin.'], 403);
        }
        $inst = rowToInstitution($pdo->query("SELECT * FROM institution WHERE id = 'singleton'")->fetch());
        $users = array_map('rowToUser', $pdo->query("SELECT * FROM users ORDER BY nama ASC")->fetchAll());
        $exams = array_map('rowToExamSession', $pdo->query("SELECT * FROM exam_sessions ORDER BY created_at DESC")->fetchAll());
        $attempts = array_map('rowToAttempt', $pdo->query("SELECT * FROM student_attempts ORDER BY updated_at DESC")->fetchAll());
        $attendance = array_map('rowToAttendance', $pdo->query("SELECT * FROM exam_attendance")->fetchAll());
        $baRow = $pdo->query("SELECT * FROM berita_acara_config WHERE id = 'singleton'")->fetch();
        $appModeRow = $pdo->query("SELECT * FROM app_mode_config WHERE id = 'singleton'")->fetch();
        $logs = $pdo->query("SELECT * FROM system_error_logs ORDER BY timestamp DESC LIMIT 500")->fetchAll();

        sendJson([
            'institution' => $inst,
            'users' => $users,
            'examSessions' => $exams,
            'attempts' => $attempts,
            'attendance' => $attendance,
            'appModeConfig' => $appModeRow,
            'beritaAcaraConfig' => $baRow,
            'systemErrorLogs' => $logs,
            'backup_timestamp' => date('c'),
            'generator' => 'ExamGuard Enterprise v2.0.0'
        ]);
    }

    // ── /system/auto-update (1-Klik GitHub & Upload ZIP Verifikasi Meta — Khusus Super Admin Terautentikasi) ──
    if ($endpoint === 'system/auto-update' && $method === 'POST') {
        if ($callerRole !== 'admin') {
            sendJson(['error' => 'Akses Ditolak: Hanya Super Admin terautentikasi yang berwenang memperbarui sistem.'], 403);
        }

        if (!class_exists('ZipArchive')) {
            sendJson(['error' => 'Ekstensi PHP ZipArchive belum aktif di server cPanel Anda. Harap aktifkan ekstensi "zip" melalui menu "Select PHP Version" > "Extensions" di cPanel.'], 500);
        }

        $rootDir = realpath(__DIR__ . '/..');
        $tmpDir = sys_get_temp_dir() . '/examguard_update_' . time() . '_' . mt_rand(1000, 9999);
        if (!is_dir($tmpDir)) {
            mkdir($tmpDir, 0755, true);
        }
        $zipFilePath = $tmpDir . '/package.zip';

        // 1. Terima berkas paket: Upload Multipart, JSON Base64, atau Unduh dari GitHub
        if (!empty($_FILES['package_file']['tmp_name'])) {
            if (!move_uploaded_file($_FILES['package_file']['tmp_name'], $zipFilePath)) {
                sendJson(['error' => 'Gagal memproses file unggahan paket pembaruan.'], 500);
            }
        } elseif (!empty($body['package_base64'])) {
            $bin = base64_decode($body['package_base64']);
            if (!$bin) {
                sendJson(['error' => 'Format paket base64 tidak valid.'], 400);
            }
            file_put_contents($zipFilePath, $bin);
        } elseif (!empty($body['download_url'])) {
            $downloadUrl = trim((string)$body['download_url']);
            // Whitelist domain GitHub resmi (anti-SSRF)
            $parsedDl = parse_url($downloadUrl);
            $dlScheme = strtolower((string)($parsedDl['scheme'] ?? ''));
            $dlHost = strtolower((string)($parsedDl['host'] ?? ''));
            $allowedHosts = ['github.com', 'api.github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com'];
            if ($dlScheme !== 'https' || !in_array($dlHost, $allowedHosts, true)) {
                @rmdir($tmpDir);
                sendJson(['error' => 'URL unduhan ditolak demi keamanan. Hanya URL HTTPS resmi GitHub Releases yang diizinkan.'], 400);
            }
            
            // Download via cURL dengan dukungan follow-location yang aman untuk server cPanel (open_basedir & SSL)
            if (function_exists('curl_init')) {
                $currUrl = $downloadUrl;
                $redirects = 0;
                $execRes = false;
                $httpCode = 0;

                $openBasedir = ini_get('open_basedir');
                if (empty($openBasedir)) {
                    $ch = curl_init($downloadUrl);
                    $fp = fopen($zipFilePath, 'wb');
                    curl_setopt($ch, CURLOPT_FILE, $fp);
                    curl_setopt($ch, CURLOPT_HEADER, 0);
                    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
                    curl_setopt($ch, CURLOPT_MAXREDIRS, 5);
                    curl_setopt($ch, CURLOPT_USERAGENT, 'ExamGuard-AutoUpdater/1.3.0');
                    curl_setopt($ch, CURLOPT_TIMEOUT, 300);
                    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                    curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 2);
                    $execRes = curl_exec($ch);
                    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                    curl_close($ch);
                    fclose($fp);
                } else {
                    // Manual follow-location untuk server cPanel dengan open_basedir aktif
                    while ($redirects < 6) {
                        $ch = curl_init($currUrl);
                        curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
                        curl_setopt($ch, CURLOPT_HEADER, 1);
                        curl_setopt($ch, CURLOPT_USERAGENT, 'ExamGuard-AutoUpdater/1.3.0');
                        curl_setopt($ch, CURLOPT_TIMEOUT, 300);
                        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 2);
                        $resp = curl_exec($ch);
                        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                        $headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
                        curl_close($ch);

                        if ($httpCode == 301 || $httpCode == 302 || $httpCode == 307 || $httpCode == 308) {
                            $header = substr($resp, 0, $headerSize);
                            if (preg_match('/Location:\s*([^\r\n]+)/i', $header, $m)) {
                                $currUrl = trim($m[1]);
                                $redirects++;
                                continue;
                            }
                        }

                        if ($httpCode >= 200 && $httpCode < 300) {
                            file_put_contents($zipFilePath, substr($resp, $headerSize));
                            $execRes = true;
                        }
                        break;
                    }
                }

                if (!$execRes || $httpCode >= 400 || !file_exists($zipFilePath) || filesize($zipFilePath) < 1000) {
                    @unlink($zipFilePath);
                    sendJson(['error' => "Gagal mengunduh paket dari GitHub (HTTP $httpCode). Pastikan rilis GitHub memiliki aset ZIP rilis produksi (bukan source code zip) dan server cPanel terhubung ke internet."], 500);
                }
            } else {
                $opts = [
                    'http' => [
                        'method' => 'GET',
                        'header' => "User-Agent: ExamGuard-AutoUpdater/1.3.0\r\n",
                        'follow_location' => 1,
                        'timeout' => 300
                    ],
                    'ssl' => [
                        'verify_peer' => false,
                        'verify_peer_name' => false
                    ]
                ];
                $ctx = stream_context_create($opts);
                $content = @file_get_contents($downloadUrl, false, $ctx);
                if ($content === false || strlen($content) < 1000) {
                    sendJson(['error' => 'Gagal mengunduh paket pembaruan dari URL yang diberikan.'], 500);
                }
                file_put_contents($zipFilePath, $content);
            }
        } else {
            sendJson(['error' => 'Parameter tidak valid. Diperlukan download_url atau unggahan berkas paket pembaruan.'], 400);
        }

        // 2. Buka ZIP & Verifikasi Integritas
        $zip = new ZipArchive();
        $openRes = $zip->open($zipFilePath);
        if ($openRes !== true) {
            @unlink($zipFilePath);
            @rmdir($tmpDir);
            sendJson(['error' => "Berkas paket ZIP tidak dapat dibuka atau korup (Kode error: $openRes)."], 400);
        }

        // 3. KEAMANAN MUTLAK: Pastikan TIDAK ADA file database SQLite (.db/.sqlite) maupun path traversal (../) dalam ZIP
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $entryName = $zip->getNameIndex($i);
            $lower = strtolower($entryName);
            if (strpos($entryName, '..') !== false || str_starts_with($entryName, '/') || str_starts_with($entryName, '\\')) {
                $zip->close();
                @unlink($zipFilePath);
                @rmdir($tmpDir);
                sendJson(['error' => 'BATAL DEMI KEAMANAN: Paket pembaruan mengandung path tidak valid (traversal).'], 400);
            }
            if (str_ends_with($lower, '.db') || str_ends_with($lower, '.db-wal') || str_ends_with($lower, '.db-shm') || str_ends_with($lower, '.sqlite') || str_ends_with($lower, '.sqlite3') || str_contains($lower, 'examguard.db')) {
                $zip->close();
                @unlink($zipFilePath);
                @rmdir($tmpDir);
                sendJson(['error' => 'BATAL DEMI KEAMANAN: Paket pembaruan memuat berkas database (.db/.sqlite) yang berpotensi menimpa data siswa dan nilai ujian!'], 400);
            }
        }

        // 4. Verifikasi Berkas Meta (manifest.json) & Pastikan Paket Memuat Kompilasi Frontend
        $manifestEntryName = null;
        $manifestContent = null;
        $hasIndexHtml = false;
        $hasAssets = false;

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if ($name === 'manifest.json' || str_ends_with($name, '/manifest.json')) {
                $manifestEntryName = $name;
                $manifestContent = $zip->getFromIndex($i);
            }
            if ($name === 'index.html' || str_ends_with($name, '/index.html')) {
                $hasIndexHtml = true;
            }
            if (str_contains($name, 'assets/') || str_contains($name, 'assets\\')) {
                $hasAssets = true;
            }
        }

        if (!$manifestContent) {
            $zip->close();
            @unlink($zipFilePath);
            @rmdir($tmpDir);
            sendJson(['error' => 'Verifikasi Gagal: Berkas meta manifest.json tidak ditemukan di dalam paket rilis.'], 400);
        }

        if (!$hasIndexHtml || !$hasAssets) {
            $zip->close();
            @unlink($zipFilePath);
            @rmdir($tmpDir);
            sendJson([
                'error' => 'Verifikasi Gagal: Paket ZIP ini tidak memuat kompilasi frontend (index.html dan folder assets tidak ditemukan). Harap gunakan paket rilis ZIP kompilasi (examguard-v2.0.0-cpanel.zip) dari GitHub Releases.'
            ], 400);
        }

        $manifest = json_decode($manifestContent, true);
        if (!$manifest || !in_array($manifest['name'] ?? '', ['ExamGuard', 'exampguard', 'Examguard'])) {
            $zip->close();
            @unlink($zipFilePath);
            @rmdir($tmpDir);
            sendJson(['error' => 'Verifikasi Gagal: Meta file menunjukkan paket ini bukan rilis resmi ExamGuard.'], 400);
        }

        $newVersion = $manifest['version'] ?? '2.0.0';

        // 5. Ekstraksi Berkas ke Root Aplikasi (Tangani flat zip maupun folder wrapper seperti dist/ atau ExamGuard/)
        $prefix = '';
        if ($manifestEntryName !== 'manifest.json') {
            $prefix = substr($manifestEntryName, 0, strrpos($manifestEntryName, 'manifest.json'));
        }

        $extractedFiles = 0;
        if (empty($prefix)) {
            $extractRes = $zip->extractTo($rootDir);
            $extractedFiles = $zip->numFiles;
        } else {
            $extractRes = true;
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $entryName = $zip->getNameIndex($i);
                if (str_starts_with($entryName, $prefix)) {
                    $relPath = substr($entryName, strlen($prefix));
                    if (empty($relPath) || str_ends_with($relPath, '/')) {
                        if (!empty($relPath)) {
                            @mkdir($rootDir . '/' . $relPath, 0755, true);
                        }
                        continue;
                    }
                    $destPath = $rootDir . '/' . $relPath;
                    $destDir = dirname($destPath);
                    if (!is_dir($destDir)) {
                        @mkdir($destDir, 0755, true);
                    }
                    $stream = $zip->getStream($entryName);
                    if ($stream) {
                        $outFp = fopen($destPath, 'wb');
                        if ($outFp) {
                            stream_copy_to_stream($stream, $outFp);
                            fclose($outFp);
                            $extractedFiles++;
                        }
                        fclose($stream);
                    }
                }
            }
        }

        $zip->close();
        @unlink($zipFilePath);
        @rmdir($tmpDir);

        if (!$extractRes) {
            sendJson(['error' => 'Gagal mengekstrak berkas ke folder server. Pastikan folder subdomain memiliki izin tulis (chmod 755).'], 500);
        }

        // 6. Jalankan Migrasi Database Otomatis jika ada perubahan skema
        try {
            initDatabaseSchema($pdo);
        } catch (Exception $mErr) {}

        // Sinkronisasi otomatis api/index.php ke public/api/index.php jika folder public ada di server
        if (file_exists($rootDir . '/public/api/index.php') && file_exists($rootDir . '/api/index.php')) {
            @copy($rootDir . '/api/index.php', $rootDir . '/public/api/index.php');
        }

        sendJson([
            'success' => true,
            'message' => "Pembaruan ExamGuard ke versi $newVersion berhasil dipasang dengan sukses!",
            'version' => $newVersion,
            'manifest' => $manifest,
            'extracted_files_count' => $extractedFiles,
            'updated_at' => date('c')
        ]);
    }

    if ($endpoint === 'restore' && $method === 'POST') {
        if ($callerRole !== 'admin') {
            sendJson(['error' => 'Hanya Super Admin yang dapat memulihkan data.'], 403);
        }

        $pdo->beginTransaction();
        // Restore users
        if (!empty($body['users']) && is_array($body['users'])) {
            $pdo->exec("DELETE FROM users WHERE role = 'student'");
            $uStmt = $pdo->prepare("INSERT INTO users (
                id, username, password, nama, email, role, nisn, nis, nomor_ujian, jenis_kelamin, agama, kelas, tingkat, ruang, is_active, is_verified
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            foreach ($body['users'] as $u) {
                if (($u['role'] ?? 'student') !== 'student') continue; // Pertahankan akun admin aktif
                $uStmt->execute([
                    $u['id'], $u['username'], $u['password'] ?? '123456', $u['nama'], $u['email'] ?? '',
                    $u['role'] ?? 'student', $u['nisn'] ?? '', $u['nis'] ?? '', $u['nomor_ujian'] ?? '',
                    $u['jenis_kelamin'] ?? 'L', $u['agama'] ?? 'Islam', $u['kelas'] ?? '', (int)($u['tingkat'] ?? 0),
                    $u['ruang'] ?? 'Ruang 01', !empty($u['is_active']) ? 1 : 0, !empty($u['is_verified']) ? 1 : 0
                ]);
            }
        }

        // Restore exam sessions
        if (!empty($body['examSessions']) && is_array($body['examSessions'])) {
            $pdo->exec("DELETE FROM exam_sessions");
            $eStmt = $pdo->prepare("INSERT INTO exam_sessions (
                id, subject, title, session_group, description, grade_level, is_active, is_archived,
                gform_base_url, respon_base_url, gform_api_id, require_gform_submit_verify, valid_question_count,
                exam_token, finish_token, auto_show_start_token, finish_token_lead_minutes,
                score_max, score_weight, score_formula, score_status,
                start_time, end_time, duration_minutes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            foreach ($body['examSessions'] as $e) {
                $leadVal = (array_key_exists('finish_token_lead_minutes', $e) && $e['finish_token_lead_minutes'] !== null && trim((string)$e['finish_token_lead_minutes']) !== '')
                    ? max(0, (int)$e['finish_token_lead_minutes'])
                    : null;
                $eStmt->execute([
                    $e['id'], $e['subject'], $e['title'], $e['session_group'] ?? 'ATS', $e['description'] ?? '',
                    isset($e['grade_level']) ? (int)$e['grade_level'] : 12, !empty($e['is_active']) ? 1 : 0, !empty($e['is_archived']) ? 1 : 0,
                    $e['gform_base_url'] ?? '', $e['respon_base_url'] ?? '', $e['gform_api_id'] ?? '',
                    !empty($e['require_gform_submit_verify']) ? 1 : 0, max(0, (int)($e['valid_question_count'] ?? 0)),
                    $e['exam_token'] ?? '', $e['finish_token'] ?? '',
                    array_key_exists('auto_show_start_token', $e) ? (!empty($e['auto_show_start_token']) ? 1 : 0) : 1,
                    $leadVal,
                    max(1, (float)($e['score_max'] ?? 100)),
                    max(1, min(100, (float)($e['score_weight'] ?? 100))),
                    $e['score_formula'] ?? 'linear',
                    $e['score_status'] ?? 'draft',
                    $e['start_time'] ?? '', $e['end_time'] ?? '', (int)($e['duration_minutes'] ?? 60)
                ]);
            }
        }

        $pdo->commit();
        sendJson(['success' => true]);
    }

    // Default 404
    sendJson(['error' => "Endpoint tidak ditemukan: $method /api/db/$endpoint"], 404);

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    sendJson(['error' => $e->getMessage()], 500);
}

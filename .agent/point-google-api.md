# ExamGuard — Roadmap & Pelacak Progres Integrasi Google Forms API & Google Sheets API

> **Tujuan File Ini:** Menjadi sumber kebenaran (*single source of truth*) dan checklist lintas-sesi / lintas-model AI untuk pengembangan integrasi **Google Forms API v1** dan **Google Sheets API v4** di ExamGuard.
>
> **Aturan Kerja Wajib (Antisipasi Pindah Agen / Model AI):**
> 1. **Selalu jaga paritas 4 backend:** `server/db.cjs`, `vite.config.js`, `server/production.cjs`, `api/index.php`, dan `public/api/index.php`.
> 2. **Jangan pernah menguji pada `examguard.db` operasional:** selalu gunakan `EXAMGUARD_DB_PATH` di folder temp terisolasi.
> 3. **Jangan pernah expose `private_key` Service Account ke frontend atau endpoint publik:** simpan hanya di database server, masking di Read-Only DB Browser, dan hanya kirim `client_email` + `project_id` + status aktif/terverifikasi ke Admin UI.
> 4. **Wajib Batch Polling + Server Cache (Skala 1.000 Peserta):** DILARANG memanggil Google Forms/Sheets API per-klik peserta; gunakan cache server-side (TTL 20–30 detik) agar aman di bawah kuota Google (~300 req/menit/project).
> 5. **Perbarui status checklist (`[ ]` → `[/]` → `[x]`) dan Catatan Progres** di file ini setiap selesai 1 fase.

---

## Keputusan Arsitektur yang Sudah Disetujui User

- [x] **Kredensial Tunggal (1 File Service Account JSON):** Menggunakan **1 file Service Account JSON** untuk **Google Forms API v1** DAN **Google Sheets API v4** sekaligus (read & write).
- [x] **Hapus Metode API Key Lama (Publik):** Pengaturan `google_sheets_api_key` lama (yang mengharuskan link Spreadsheet publik *"Anyone with the link"*) **dihapus** dari UI & alur validasi, digantikan sepenuhnya oleh Service Account agar Form & Spreadsheet sekolah tetap **Private** (cukup *Share* ke `client_email` Service Account).
- [x] **Tanpa Dependensi Berat:** Penandatanganan JWT RS256 untuk menukar Google OAuth2 Access Token (`https://oauth2.googleapis.com/token`) dibuat langsung menggunakan modul bawaan **Node.js `crypto`** (tanpa npm tambahan) dan **PHP `openssl_sign`** (tanpa Composer).
- [x] **UI Pengaturan:** `Google API Drive` sudah diganti menjadi **`Google API Form`** di `src/pages/admin/AdminDashboard.jsx`.

---

## Ringkasan Status Fase

| Fase | Nama Fase | Status | Catatan |
|---|---|---|---|
| **Fase 0** | Ganti label `Google API Drive` → `Google API Form` & buat `.agent/point-google-api.md` | **SELESAI** | Ikon & kartu `Google API Form` sudah terpasang di `AdminDashboard.jsx` |
| **Fase 1** | Fondasi 1 Service Account JSON (DB, JWT RS256 Node & PHP, UI Pengaturan, Hapus API Key Lama) | **SELESAI** | 5/5 test isolasi PASS, `php -l` 0 error, build 0 error, & live Test Koneksi Google OAuth2 sukses |
| **Fase 2** | Integrasi Google Forms API v1 (Validasi Form, Verifikasi Submit Nyata + Cache 20s, Tarik Skor Langsung) | **SELESAI** | 8/8 test isolasi PASS, `php -l` 0 error, build 0 error |
| **Fase 3** | Integrasi Google Sheets API v4 Private (Tarik Nilai + Pilih Tab, Push Rekap Nilai/Presensi/Pelanggaran, Sync Peserta dari Sheet) | **SELESAI** | 11/11 test isolasi PASS (Fase 1–3), `php -l` 0 error, build 0 error |

---

## Fase 1 — Fondasi Service Account JSON & Hapus API Key Lama

### 1.1 Skema Database & Keamanan (`server/db.cjs`, `api/index.php`, `public/api/index.php`)
- [x] Tambah kolom baru pada tabel `institution` (via migrasi `ALTER TABLE` idempotent):
  - `google_sa_project_id TEXT DEFAULT ''`
  - `google_sa_client_email TEXT DEFAULT ''`
  - `google_sa_private_key TEXT DEFAULT ''` *(rahasia — jangan pernah dikembalikan utuh ke client)*
  - `google_sa_enabled INTEGER DEFAULT 0`
  - `google_sa_verified INTEGER DEFAULT 0`
  - `google_sa_verified_at TEXT DEFAULT ''`
- [x] Pastikan `rowToInstitution` (Node & PHP):
  - **TIDAK** mengirim `google_sa_private_key` ke browser (cukup kirim boolean `google_sa_has_key: Boolean(r.google_sa_private_key)`).
  - Hanya kirim `google_sa_client_email`, `google_sa_project_id`, `google_sa_enabled`, `google_sa_verified`, `google_sa_verified_at` untuk role `admin`.
- [x] Tambahkan `google_sa_private_key` ke daftar `sensitiveFields` pada Read-Only DB Browser (`server/db.cjs` & `api/index.php` & `public/api/index.php`).
- [x] Hapus ketergantungan pada `google_sheets_api_key` di UI & handler (kolom DB lama dibiarkan kompatibel di migrasi lama agar tidak merusak SQLite existing, namun tidak dipakai lagi).

### 1.2 Mesin JWT RS256 & OAuth2 Token Cache (Node & PHP)
- [x] Buat modul **`server/google-service-account.cjs`**:
  - `validateServiceAccountJson(rawObj)`: validasi `type === 'service_account'`, `project_id`, `client_email` (`*.gserviceaccount.com`), `private_key` (PEM header `-----BEGIN PRIVATE KEY-----` & test sign dengan `crypto.createSign('RSA-SHA256')`).
  - `getServiceAccountAccessToken(saConfig, scopes)`: sign JWT RS256, tukar ke `https://oauth2.googleapis.com/token`, cache token di memori server selama ~50 menit (masa berlaku Google token 60 menit).
  - `testServiceAccountConnection(saConfig)`: uji penukaran token nyata ke Google OAuth2 dengan scope `forms.body.readonly`, `forms.responses.readonly`, dan `spreadsheets`.
- [x] Implementasi fungsi PHP setara di **`api/index.php`** & **`public/api/index.php`** menggunakan `openssl_sign(..., OPENSSL_ALGO_SHA256)` + `cURL` / `file_get_contents`.

### 1.3 Endpoint Backend Fase 1 (`vite.config.js`, `server/production.cjs`, `api/index.php`, `public/api/index.php`)
- [x] `POST /api/db/google-sa/upload` — terima JSON Service Account dari Admin, validasi struktur & RSA private key, simpan ke DB (reset `verified = 0`), kembalikan `client_email`, `project_id`, `google_sa_has_key: true`.
- [x] `POST /api/db/google-sa/test` — tukar JWT menjadi Access Token nyata ke Google OAuth2, jika sukses set `google_sa_verified = 1`, `google_sa_enabled = 1`, `google_sa_verified_at = now`.
- [x] `DELETE /api/db/google-sa` — hapus seluruh kredensial Service Account dari DB (`client_email`, `private_key`, `project_id`, `enabled=0`, `verified=0`).

### 1.4 UI Pengaturan Google & Penghapusan API Key Lama (`src/pages/admin/AdminDashboard.jsx`, `src/components/admin/GradeManagementTab.jsx`)
- [x] Di **Pengaturan → Pengaturan Google**:
  - Konsolidasikan **Google API Form** & **Google API Spreadsheet** agar berbagi 1 blok **Google Service Account (Form & Spreadsheet Private)**:
    - Upload File JSON Service Account (wajib verifikasi format & private key).
    - Tampilkan **Email Bot Service Account** (`client_email`) dengan tombol **Salin Email Bot** (untuk ditempel ke tombol *Share* di Google Form & Spreadsheet).
    - Tombol **Test Koneksi & Aktifkan**, **Hapus Kredensial (Trash2)**, badge **`Terverifikasi`** (sembunyikan jika belum terverifikasi), dan **Modal Panduan `(i)`** langkah membuat Service Account di Google Cloud Console + mengaktifkan *Google Forms API* & *Google Sheets API*.
  - **Hapus** form input lama `Google Sheets API Key (AIzaSy...)` dan pesan *"Siapa saja yang memiliki link dapat melihat"*.
- [x] Di **`src/components/admin/GradeManagementTab.jsx`**:
  - Ganti pengecekan `institution?.google_sheets_api_key?.trim()` menjadi `institution?.google_sa_verified && institution?.google_sa_enabled`.
- [x] Perbarui **`POST /api/db/scores/pull`** (di `vite.config.js`, `server/production.cjs`, `api/index.php`, `public/api/index.php`) agar memanggil Google Sheets API v4 menggunakan header `Authorization: Bearer <access_token>` dari Service Account (bukan `?key=...`).

### 1.5 Verifikasi Fase 1
- [x] Buat & jalankan **`server/test-google-api.cjs`** (DB terisolasi): **5 lulus, 0 gagal**.
  - Validasi JSON Service Account valid vs rusak vs bukan PEM RSA.
  - Pastikan `private_key` tidak pernah bocor di `getInstitution()` maupun Read-Only DB Browser.
  - Uji penyimpanan, test koneksi (mock token endpoint + cache 50m), dan hapus kredensial.
- [x] `php -l api/index.php` & `php -l public/api/index.php` (0 error/warning).
- [x] `npm.cmd run build` (0 error) + uji live **Test Koneksi & Aktifkan** di browser berhasil (`Terverifikasi`).

---

## Fase 2 — Integrasi Google Forms API v1

### 2.1 Backend Google Forms API (`server/google-service-account.cjs`, `vite.config.js`, `server/production.cjs`, `api/index.php`, `public/api/index.php`)
- [x] Helper ekstraksi **`formId`** dari URL Google Form (`/forms/d/<FORM_ID>/...` — menolak URL publik `/forms/d/e/1FAIpQL.../viewform` dengan pesan ramah).
- [x] `POST /api/db/google-forms/validate` — panggil `GET https://forms.googleapis.com/v1/forms/{formId}` (mengembalikan `formId`, `title`, `questionCount`, `isQuiz`, `responderUri`).
- [x] `POST /api/db/google-forms/sync-responses` (dengan **Server Cache TTL 20 detik** per `formId` di Node & PHP):
  - Panggil `GET https://forms.googleapis.com/v1/forms/{formId}/responses` (support pagination `nextPageToken`).
  - Cocokkan respon ke peserta berdasarkan `respondentEmail` (prioritas 1) atau jawaban field NISN/No. Ujian (prioritas 2).
  - Simpan status `gform_submitted = 1`, `gform_submitted_at`, dan `totalScore` ke SQLite lokal.
- [x] Opsi kebijakan per sesi ujian (`exam_sessions.require_gform_submit_verify INTEGER DEFAULT 0`):
  - Jika aktif, saat peserta klik **Selesai Ujian** (`finishExamAttempt`), server mengecek cache respon Form (TTL 20 detik). Jika belum terdeteksi submit di Google Form, tolak HTTP `409` (`GFORM_NOT_SUBMITTED`).

### 2.2 UI Bank Soal, Portal Peserta & Rekap Nilai
- [x] Modal **Tambah / Edit Bank Soal** (`AdminDashboard.jsx`):
  - Input opsional **Google Form ID / Link Editor** + tombol **Validasi Form** (tampilkan Judul, Jumlah Soal, Mode Quiz, dan otomatis isi URL `viewform` jika kosong).
  - Toggle **Wajib Verifikasi Submit Google Form** (anti-klik selesai palsu).
- [x] Tab **Rekap Nilai** (`GradeManagementTab.jsx`):
  - Tombol **Tarik dari Google Form** (langsung via Forms API v1 tanpa wajib membuat Spreadsheet terlebih dahulu).

### 2.3 Verifikasi Fase 2
- [x] Tambahkan & jalankan unit/integration test Fase 2 di `server/test-google-api.cjs` (**8 lulus, 0 gagal**).
- [x] `php -l` kedua file PHP (0 error) & `npm.cmd run build` (0 error).

---

## Fase 3 — Integrasi Google Sheets API v4 (Private Read & Write)

### 3.1 Upgrade Tarik Nilai Spreadsheet Private
- [x] `POST /api/db/google-sheets/metadata` — ambil daftar nama tab (`sheets[].properties.title`) dari Spreadsheet private agar admin dapat memilih Tab otomatis di modal Hubungkan Google Sheets.
- [x] `POST /api/db/scores/pull` — mendukung pilihan tab dinamis & autentikasi Bearer Service Account.

### 3.2 Push Rekap Nilai, Presensi & Pelanggaran ke Spreadsheet Sekolah
- [x] `POST /api/db/google-sheets/push-recap` — menulis laporan 15 kolom terstruktur ke Spreadsheet tujuan (membuat tab baru otomatis jika belum ada, membersihkan tab lama sebelum menulis ulang, menjaga leading-zero No. Ujian & NISN).
- [x] Tombol & Modal **Kirim Rekap ke Sheets** di `GradeManagementTab.jsx`.

### 3.3 Impor Master Peserta 1-Klik dari Google Sheet
- [x] `POST /api/db/google-sheets/fetch-students` — membaca baris peserta dari Google Sheet Private dengan `FORMATTED_VALUE` (menjaga leading-zero) lalu mengembalikan CSV ke modal **Import Peserta** agar tetap melalui **Preview & Validasi All-or-Nothing**.

### 3.4 Verifikasi Fase 3
- [x] Tambahkan & jalankan test Fase 3 di `server/test-google-api.cjs` (**11 lulus, 0 gagal** untuk Fase 1, 2, & 3).
- [x] `php -l` kedua file PHP (0 error) & `npm.cmd run build` (0 error, `9.27s`).

---

## Peta File Kunci (Referensi Cepat Agen)

| Komponen | File | Area Penting |
|---|---|---|
| Skema & DB Node | `server/db.cjs` | `ALTER TABLE institution`, `rowToInstitution`, `upsertInstitution`, `sensitiveFields` |
| Helper Google SA | `server/google-service-account.cjs` *(baru di Fase 1)* | Validasi JSON, JWT RS256, OAuth2 token cache, Forms & Sheets client |
| API Dev Node | `vite.config.js` | `/api/db/google-sa/*`, `/api/db/google-forms/*`, `/api/db/google-sheets/*`, `/api/db/scores/pull` |
| API Prod Node | `server/production.cjs` | Paritas penuh dengan `vite.config.js` |
| API PHP | `api/index.php` & `public/api/index.php` | Paritas penuh (keduanya harus selalu identik) |
| Service Frontend | `src/services/dbService.js` | Wrapper `fetch` endpoint Google SA, Forms, dan Sheets |
| UI Pengaturan & Bank Soal | `src/pages/admin/AdminDashboard.jsx` | SubAccordion Pengaturan Google (`L13587–L13754`), Modal Bank Soal (`L15747–L16196`) |
| UI Rekap Nilai | `src/components/admin/GradeManagementTab.jsx` | `handlePullDataFromSheets`, Modal Hubungkan Sheets, Tombol Tarik Form & Push Rekap |

---

## Log Progres

- **2026-12-12 (Fase 0 Selesai):**
  - Mengganti `Google API Drive` → `Google API Form` (ikon, deskripsi grup, dan subaccordion) di `src/pages/admin/AdminDashboard.jsx`.
  - Menyusun rencana integrasi di artifact `rencana_integrasi_google_form_sheets.md` dan mendapatkan persetujuan user untuk: (1) memakai 1 file Service Account JSON saja untuk Forms & Sheets dan menghapus API Key publik lama, (2) membuat file pelacak fase ini.
- **2026-12-12 (Fase 1 SELESAI & Terverifikasi Live):**
  - `server/test-google-api.cjs`: 5/5 PASS; `php -l` kedua file PHP 0 error; `npm.cmd run build` 0 error; uji live di browser berhasil menghubungkan Service Account `examguard@examguard-517411.iam.gserviceaccount.com` ke Google OAuth2 (badge `Terverifikasi`).
  - Siap memulai **Fase 2 (Google Forms API v1)**.
- **2026-12-12 (Fase 2 SELESAI & Terverifikasi):**
  - `server/test-google-api.cjs`: **8/8 PASS** (5 Fase 1 + 3 Fase 2), `php -l` 0 error, `npm.cmd run build` 0 error.
  - Perbaikan `source: 'gform'` pada `applyGoogleFormResponses` agar sesuai CHECK constraint `exam_scores`.
  - Siap memulai **Fase 3 (Google Sheets API v4 Private)**.
- **2026-12-12 (Fase 3 SELESAI & Terverifikasi — Seluruh Roadmap Google API Rampung 100%):**
  - `server/test-google-api.cjs`: **11/11 PASS** (Fase 1, 2, & 3), `php -l` kedua file PHP 0 error, `npm.cmd run build` 0 error (`9.27s`), server produksi aktif di `http://localhost:5173`.
  - Menambahkan `extractSpreadsheetId`, `getSpreadsheetMetadata`, `pushRecapToGoogleSheet`, `fetchStudentsFromGoogleSheet` di `server/google-service-account.cjs` dan `buildExamRecapSheetRows` di `server/db.cjs`.
  - Menambahkan 3 endpoint `/google-sheets/metadata`, `/google-sheets/push-recap`, dan `/google-sheets/fetch-students` secara paritas di `vite.config.js`, `server/production.cjs`, `api/index.php`, dan `public/api/index.php`.
  - Menambahkan pemilih Tab otomatis + tombol/modal **Kirim Rekap ke Sheets** di `GradeManagementTab.jsx` dan tombol **Dari Google Sheet** di modal Import Peserta `AdminDashboard.jsx`.
  - Memperluas uji isolasi `server/test-google-api.cjs` menjadi 11 skenario (Fase 1, 2, & 3).
  - Menambahkan `extractGoogleFormId`, `validateGoogleForm`, `fetchGoogleFormResponses` (cache 20s + pagination) di `server/google-service-account.cjs`.
  - Menambahkan kolom `exam_sessions.gform_api_id`, `exam_sessions.require_gform_submit_verify`, `student_attempts.gform_submitted`, `student_attempts.gform_submitted_at` + `applyGoogleFormResponses` secara paritas di `server/db.cjs`, `vite.config.js`, `server/production.cjs`, `api/index.php`, dan `public/api/index.php`.
  - Menambahkan UI Validasi Form & toggle Verifikasi Submit Nyata di Modal Bank Soal (`AdminDashboard.jsx`) serta tombol **Tarik dari Google Form** di Rekap Nilai (`GradeManagementTab.jsx`).
  - Memperluas uji isolasi `server/test-google-api.cjs` (total 8 skenario Fase 1 & 2).
  - Menambahkan `server/google-service-account.cjs` (validasi JSON, JWT RS256 via `crypto`, token cache 50 menit).
  - Menambahkan migrasi 6 kolom `google_sa_*`, masking `google_sa_private_key`, serta endpoint `/google-sa/upload`, `/google-sa/test`, `/google-sa` (DELETE), dan upgrade `/scores/pull` (Bearer token) secara paritas di `server/db.cjs`, `vite.config.js`, `server/production.cjs`, `api/index.php`, dan `public/api/index.php`.
  - Menghapus UI input `Google Sheets API Key` lama & menggabungkan **Google API Form & Spreadsheet (Service Account)** di `AdminDashboard.jsx` + memperbarui `GradeManagementTab.jsx` agar memakai akses Private (Share ke email bot).
  - Menambahkan suite uji terisolasi `server/test-google-api.cjs`.

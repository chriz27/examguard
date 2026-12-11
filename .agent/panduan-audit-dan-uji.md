# Panduan Reusable: Analisa, Audit & Pengujian ExamGuard (Tahap 0–7)

Dokumen ini adalah panduan standar yang dapat digunakan kembali setiap kali ada perubahan kode, sebelum rilis versi baru, atau saat melakukan audit berkala terhadap **Keamanan**, **Konsistensi Backend/Frontend**, **Integritas Data**, **Kecepatan Request & Kapasitas**, dan **Validasi** pada proyek ExamGuard.

> **Prinsip Utama Pengujian:**
> 1. **Jangan pernah menguji langsung pada `examguard.db` operasional.** Selalu gunakan variabel lingkungan `EXAMGUARD_DB_PATH` yang menunjuk ke file sementara.
> 2. **Jangan pernah mengirim trafik uji beban ke Google Form.** Uji beban hanya boleh menargetkan origin lokal/staging milik sendiri.
> 3. **Paritas Wajib 4 Jalur Backend:** Setiap perubahan skema/logika wajib sinkron di `server/db.cjs`, `vite.config.js`, `server/production.cjs`, `api/index.php`, dan `public/api/index.php`.
> 4. **Berbasis Bukti:** Jangan menandai fitur lulus tanpa output terminal atau uji nyata.

---

## 1. Perintah Cepat — Menjalankan Seluruh Suite Verifikasi

Jalankan seluruh perintah berikut di terminal PowerShell dari root proyek (`f:\laragon\www\guard\examguard`):

```powershell
# 1. Baseline read-only database operasional (opsional sebelum migrasi/ubah skema)
node --experimental-sqlite scripts/db-baseline.cjs

# 2. Suite uji otomatis terisolasi Tahap 0–6 (tidak menyentuh examguard.db operasional)
node --experimental-sqlite server/test-stage-0-2.cjs
node --experimental-sqlite server/test-stage-3.cjs
node --experimental-sqlite server/test-stage-4.cjs
node --experimental-sqlite server/test-stage-5.cjs
node --experimental-sqlite server/test-stage-6.cjs

# 3. Uji beban bertahap 100 -> 250 -> 500 -> 1.000 klien (origin lokal & DB terisolasi)
node --experimental-sqlite scripts/load-test-stage-7.cjs

# 4. Validasi sintaks kedua salinan backend PHP (wajib 0 error & 0 deprecation warning)
php -l api/index.php
php -l public/api/index.php

# 5. Verifikasi kesamaan 100% antara api/index.php dan public/api/index.php
(Get-FileHash api/index.php).Hash -eq (Get-FileHash public/api/index.php).Hash

# 6. Build produksi frontend (gunakan npm.cmd jika PowerShell ExecutionPolicy memblokir npm.ps1)
npm.cmd run build
```

**Kriteria Lulus Minimum:**
- Semua suite `test-stage-0-2` s.d. `test-stage-6`: **0 gagal** (total 38/38 PASS).
- `load-test-stage-7.cjs`: **0 error HTTP**, integritas data **100%** (0 hilang, 0 duplikat) pada 100, 250, 500, dan 1.000 klien.
- `php -l` kedua file: **No syntax errors detected** & **0 warning/deprecation**.
- Hash `api/index.php` dan `public/api/index.php`: **`True`**.
- `npm.cmd run build`: selesai dengan **0 error**.

---

## 2. Metodologi Analisa & Audit Per Tahap (Tahap 0–7)

### Tahap 0 — Baseline, Backup Aman & Fixture Sintetis
- **Tujuan:** Memastikan kondisi awal terukur sebelum menyentuh kode/database dan mencegah kebocoran PII.
- **Alat:**
  - `scripts/db-baseline.cjs`: audit read-only jumlah baris, versi skema, dan cadangan aman.
  - `scripts/generate-fixtures.cjs`: menghasilkan data sintetis 220 & 1.000 peserta dengan *leading-zero* (`0010000001`), simbol (`B220-26.0001/R01@S1`), dan variasi tingkat/ruang.
- **Yang Diaudit:** Urutan route spesifik (`/delete-all-students`, `/bulk`, `/import`) harus berada **sebelum** route berparameter (`/:id`) di `vite.config.js` dan `server/production.cjs`.

### Tahap 1 — Integritas Data Peserta, Validasi All-or-Nothing & Aksi Massal
- **Skrip Uji:** `server/test-stage-0-2.cjs` (Bagian Tahap 1).
- **Yang Diaudit:**
  - **Validasi:** Identitas (`nisn`, `nis`, `nomor_ujian`, `username`) wajib diperlakukan sebagai **teks murni** (tidak membuang angka `0` di depan, tidak menolak tanda baca/simbol).
  - **All-or-Nothing:** Jika 1 baris saja dalam batch impor duplikat/invalid, seluruh batch wajib dibatalkan (status `422` + detail baris error, 0 baris tersimpan).
  - **Edit & Reset:** Edit peserta tanpa mengisi password baru tidak boleh menimpa password lama. Reset SSO hanya memutus tautan Google sambil menjaga `email` profil.
  - **Ekspor/Impor XLSX:** Menggunakan codec teks murni (`src/utils/xlsxTextCodec.js`, `numFmtId="49"` + `inlineStr`) agar Excel tidak merusak NISN/Nomor Ujian menjadi notasi ilmiah.
  - **Aksi Massal & Pagination:** `POST /api/db/users/bulk` berjalan dalam 1 transaksi atomik; pagination tabel peserta (30/halaman) menjaga `currentPage <= totalPages` saat filter berubah atau data dihapus.

### Tahap 2 — Siklus Ujian, Presensi Atomik, Reset & Revisi Attempt
- **Skrip Uji:** `server/test-stage-0-2.cjs` (Bagian Tahap 2).
- **Yang Diaudit:**
  - **Transaksi Atomik & Idempotent:** `POST /attempts/:studentId/:examId/finish` menyimpan `COMPLETED` + presensi `HADIR` dalam 1 transaksi; klik ganda/retry tidak menduplikasi data.
  - **Perlindungan Revisi (`attempt_revision`):** `proctorResetStudentWork` menaikkan `attempt_revision`, mengosongkan presensi otomatis `HADIR`, **mempertahankan presensi manual** (`SAKIT`/`IZIN`/`ALPHA`/`DISPENSASI`), dan menyimpan `completion_count` & `last_completed_at`.
  - **Penolakan Sesi Basi (`409`):** Heartbeat, update-time, atau finish dari `attempt_revision` lama wajib ditolak dengan HTTP `409` dan memaksa layar peserta keluar ke beranda.

### Tahap 3 — Bank Soal, Keamanan Token & Rilis Berbasis Jam Server
- **Skrip Uji:** `server/test-stage-3.cjs`.
- **Yang Diaudit:**
  - **Format Token:** Wajib huruf besar `A–Z` saja (bukan angka/simbol), generator 6 huruf, manual maksimal 10 huruf (tetap kompatibel dengan token lama yang tidak diubah).
  - **Anti-Kebocoran Token:** Daftar soal yang dikirim ke peserta tidak boleh membocorkan token mulai manual (`auto_show_start_token = false`) maupun `finish_token`.
  - **Validasi Server:** Endpoint `/start` wajib memvalidasi token mulai di server (menolak kosong atau token milik ujian lain).
  - **Rilis Token Selesai:** Endpoint `GET /exam-sessions/:id/finish-token` dihitung dari jam server, menghormati nilai `0` menit (tepat waktu habis) serta override per soal.
  - **Aksi Massal Bank Soal:** `POST /api/db/exam-sessions/bulk` (`archive`, `restore`, `delete`) berjalan atomik.

### Tahap 4 — Presence Online Unik, Live Hub, Idle Auto-Logout & Alarm Blokir
- **Skrip Uji:** `server/test-stage-4.cjs`.
- **Yang Diaudit:**
  - **Deduplikasi Multi-Tab:** 1 akun membuka beberapa tab tetap dihitung **1 online unik** (`GET /api/db/presence`).
  - **Filter Akun Aktif:** Akun peserta nonaktif (`is_active = 0`) dikecualikan dari daftar online maupun Pantau Live Pengawas.
  - **Offline & Logout:** Logout membersihkan `user_presence` seketika (`POST /api/db/presence/logout` + `pagehide` `sendBeacon`); heartbeat > 75 detik otomatis dianggap offline.
  - **Idle Timeout Server-Side:** Default 15 menit (peserta) dan 30 menit (admin/proktor), langsung logout tanpa menunggu klik popup. Khusus peserta pada `currentView === 'exam'` **kebal dari false idle logout** (karena aktivitas terjadi di dalam iframe Google Form lintas-domain).
  - **Notifikasi & Suara Blokir:** Panel admin memunculkan banner merah + suara peringatan Web Audio API (dengan tombol bisukan) saat ada akun baru berstatus `LOCKED` di tab mana pun.

### Tahap 5 — Keamanan Google SSO Server-Side & Stabilitas GPS
- **Skrip Uji:** `server/test-stage-5.cjs`.
- **Yang Diaudit:**
  - **Verifikasi Token di Server:** `POST /api/db/auth/google-login`, `/google-link`, dan `/google-admin-verify` memverifikasi ID Token / Access Token langsung terhadap Google (`aud`, `iss`, `exp`, `email_verified`) — browser tidak boleh menetapkan status terverifikasi sendiri (tidak ada ketergantungan `sessionStorage` untuk SSO).
  - **Integritas Reset SSO:** Memutus tautan Google sekaligus menghapus `auth_sessions` (PHP) dan `user_presence` agar sesi lama tidak bisa digunakan kembali.
  - **Akun Wajib di Form:** Bar pengingat menampilkan akun Google terverifikasi tepat di atas iframe Google Form.
  - **Stabilitas GPS (`src/utils/gpsStability.js`):**
    - Batas akurasi maksimum (mencegah akurasi buruk ±5000m meloloskan jarak jauh secara palsu).
    - Hysteresis (`exitRadius > enterRadius`) mencegah status bolak-balik di tepi radius.
    - Satu lonjakan GPS jauh berstatus `inconclusive` dan **tidak mengusir peserta**; perpindahan nyata baru berstatus `confirmed_outside` setelah ≥ 3 sampel akurat berturut-turut melewati jeda toleransi.
    - Error kode `1` langsung dipisahkan sebagai `permission_denied`.

### Tahap 6 — Menu, Teks, Versi Dinamis & Penjelajah Database Baca-Saja
- **Skrip Uji:** `server/test-stage-6.cjs`.
- **Yang Diaudit:**
  - **Keamanan DB Browser (`ReadOnlyDbBrowserCard.jsx`):** Hanya Super Admin (`403` untuk proktor/peserta), hanya 10 tabel whitelist eksplisit (`auth_sessions` dan `sqlite_master` ditolak `400`), tanpa SQL bebas, pagination ter-clamp, dan penyamaran otomatis (`••••••••`) seluruh kolom sensitif (`password`, `google_client_secret`, `recaptcha_secret_key`, `ngrok_authtoken`, `google_sheets_api_key`, `exam_token`, `finish_token`, `google_id`, `login_token`).
  - **Konsistensi Versi & Tampilan:** `APP_VERSION` sinkron otomatis pada `document.title`, footer peserta, dan halaman Tentang (`JawaDev`). Penghitung pelanggaran (`0/N` atau `0/∞`) membaca `browser_permissions.max_violations` (termasuk `0` = tanpa batas).

### Tahap 7 — Kecepatan Request, Konkurensi SQLite & Kapasitas 1.000 Peserta
- **Skrip Uji:** `scripts/load-test-stage-7.cjs`.
- **Yang Diaudit:**
  - **SQLite Concurrency:** `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, `PRAGMA busy_timeout = 5000`, serta indeks pada `student_attempts`, `exam_attendance`, dan `user_presence` di Node maupun PHP.
  - **Reduksi Beban Trafik:** Heartbeat ujian 18–22 detik ber-jitter (ambang Pantau Live `<= 50 detik`), endpoint ringan `GET /api/db/student-state/:studentId` (peserta hanya menarik datanya sendiri), polling layar terkunci 4–5 detik, dan WebSocket same-origin `/ws` tanpa *full snapshot storm* saat connect.
  - **Target Metrik Uji Beban (100 → 250 → 500 → 1.000 klien):**
    - `err = 0` (0 HTTP error / 0 `SQLITE_BUSY`)
    - `integritas = 100%` (jumlah attempt, `COMPLETED`, `RESET_BY_PROCTOR`, `HADIR`, dan `uniqueOnlineStudents` tepat 100%)
    - Latensi p95 < 500 ms dan p99 < 1.000 ms pada 1.000 klien (referensi baseline lokal: `p50=52.2ms`, `p95=447.7ms`, `p99=628.6ms`, `672.7 req/s`).

---

## 3. Matriks Audit Cepat Berdasarkan Dimensi

| Dimensi Audit | Cara Mengecek | Indikator Lulus |
| :--- | :--- | :--- |
| **Keamanan** | Jalankan `test-stage-3`, `test-stage-5`, `test-stage-6` + cek ACL di `api/index.php` | Token tersembunyi di klien; SSO diverifikasi server; DB browser menolak non-admin & non-whitelist; field sensitif tersamarkan `••••••••`. |
| **Konsistensi** | Jalankan `test-stage-0-2`, `test-stage-4` + cek hash `api/index.php` vs `public/api/index.php` | Hash kedua PHP identik; `attempt_revision` menolak sesi lama (`409`); reset menjaga presensi manual & email profil; `COMPLETED` + `HADIR` atomik. |
| **Data** | Jalankan `db-baseline.cjs`, `test-stage-0-2`, `load-test-stage-7.cjs` | Leading-zero & simbol utuh; impor all-or-nothing rollback bersih; 1.000 peserta 0 hilang & 0 duplikat. |
| **Kecepatan Request** | Jalankan `load-test-stage-7.cjs` + inspeksi tab Network browser | 0 error hingga 1.000 klien; peserta hanya memanggil `/student-state/:id`, `/presence/ping`, dan `/heartbeat` tiap ~18–22 detik (tidak menarik `/snapshot` berulang). |
| **Validasi** | Jalankan seluruh suite + `php -l` + `npm.cmd run build` | Token hanya `A–Z` maks 10; GPS menolak akurasi buruk & kebal 1 lonjakan; `max_violations = 0` tidak mengunci; build & PHP lint 0 error. |

---

## 4. Checklist Uji Manual Browser (Sebelum Rilis / Deploy)

Lakukan verifikasi singkat berikut pada browser nyata (Chrome/Edge) dengan 1 tab Admin/Proktor dan 1–2 tab Peserta:

1. **Title & Versi:** Pastikan tab browser menampilkan `ExamGuard v1.4.0 - Sistem Pengawas Ujian Google Form • <Nama Sekolah>`, dan footer peserta menampilkan `ExamGuard v1.4.0 - Sistem Pengawas Ujian Google Form - Fandi JawaDev`.
2. **Menu Admin:** Cek pemisahan tab **Instansi** (Logo, Identitas, GPS) vs **Pengaturan** (Idle, Token, Device Lock, Tunnel, Google, Izin Browser, Panduan, dan buka **Penjelajah Isi Database Baca-Saja** → pastikan kolom `password`/secret tampil `••••••••`).
3. **Alur Peserta & Token:** Masuk sebagai peserta → cek tombol **Ubah Password** ada di bawah tabel identitas, klik **Lihat Nilai** memunculkan popup **Coming Soon**, tombol **Keluar** berwarna merah → mulai ujian dengan token huruf besar → pastikan bar **Akun Google wajib di Form** tampil di atas iframe Google Form.
4. **Alarm Akun Terblokir:** Pindah tab pada layar peserta hingga mencapai batas pelanggaran (`LOCKED`) → pastikan di tab Admin (meski sedang di tab Ringkasan/Peserta) muncul **banner peringatan merah + bunyi alarm** dan tombol **Buka Kontrol Pengawas** langsung memfilter peserta terkunci.
5. **Reset & Selesai:** Lakukan Reset Pengerjaan dari pengawas → pastikan layar ujian peserta keluar otomatis tanpa perlu refresh; lalu uji Selesai Ujian → pastikan status menjadi `COMPLETED` dan presensi otomatis tercatat `HADIR`.
6. **Paritas Hosting PHP (jika deploy ke cPanel/Laragon PHP):** Uji login admin, impor peserta, mulai/selesai ujian, presence, dan DB browser langsung melalui `api/index.php` untuk memastikan ekstensi PHP `pdo_sqlite` dan `curl` aktif.

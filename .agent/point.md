# Panduan perbaikan hasil audit ExamGuard — tahap 0–7

Dokumen serah-terima untuk AI agent. Baca sebelum mengubah kode. Ini mencatat rencana audit awal, tambahan pengguna, batas implementasi, dan kriteria penerimaan. Daftar pekerjaan bukan klaim bahwa pekerjaan sudah selesai.

## 1. Ruang lingkup dan aturan wajib

- Pengguna mengizinkan penyelesaian tahap **0–2 terlebih dahulu**, dengan memperhatikan seluruh tambahan audit. Tahap 3–7 tetap menjadi roadmap; jangan menganggap semua tahap telah diimplementasikan.
- Backend harus berperilaku sama: Node development (`vite.config.js`), Node production (`server/production.cjs`, `server/db.cjs`), dan PHP cPanel (`api/index.php` serta `public/api/index.php`). Kedua salinan PHP harus konsisten.
- Frontend utama: `src/services/dbService.js`, `src/services/storageService.js`, `src/pages/admin/AdminDashboard.jsx`, `src/pages/student/StudentPortal.jsx`.
- Pertahankan autentikasi, otorisasi admin/proktor/peserta, kepemilikan data, dan pembatasan akses yang ada. Flag di browser bukan bukti autentikasi atau verifikasi SSO.
- Jangan menguji impor, reset, migrasi, atau penghapusan terhadap database operasional. Gunakan data sintetis dan database terisolasi. Node mendukung `EXAMGUARD_DB_PATH`; tetapkan sebelum memuat `server/db.cjs`, karena pemuatan modul menjalankan bootstrap/schema/seed.
- Cadangkan database dan konfigurasi sebelum migrasi operasional. Jangan mengklaim backup/baseline lingkungan produksi sudah dilakukan bila baru menyiapkan alat atau pengujian lokal.
- Jangan commit, push, rilis, atau deploy tanpa instruksi pengguna. Jangan sertakan rahasia/database operasional dalam Git atau laporan.
- Tulis status berdasarkan bukti. Bedakan implementasi, pengujian otomatis, uji aplikasi nyata, dan uji beban. Penyimpanan 1.000 akun tidak membuktikan kapasitas 1.000 pengguna aktif.

## 2. Temuan awal yang harus ditutup

1. Impor 220 peserta terlihat berhasil tetapi tersisa satu setelah refresh: parser tidak mengirim username, cache membuat data lengkap sendiri, PHP melakukan upsert dengan username kosong sehingga baris dapat saling menimpa. Ini hipotesis kuat berdasarkan kode, bukan hasil inspeksi database operasional.
2. Impor/hapus mengubah cache dan langsung melaporkan sukses sebelum respons server. Kegagalan tersembunyi membuat data hilang/muncul kembali setelah refresh.
3. Polling mengirim daftar `attempts`, sedangkan storage memperlakukan event sebagai satu `attempt`. Reset memakai status generik, dan waktu mulai lama dapat dipertahankan setelah reset.
4. Portal selesai memanggil `updateStudentAttendance()` yang tidak tersedia; fungsi storage yang ada ialah `saveExamAttendance()`. Error ditelan dan status selesai tidak ditunggu.
5. Status SSO berbeda antara admin/peserta: PHP pembaruan akun mandiri membuang field Google. Solusi harus memverifikasi kredensial Google di server, bukan sekadar mengizinkan flag browser.
6. GPS sudah memiliki toleransi akurasi, tetapi satu hasil buruk/gagal dapat menggagalkan preflight.
7. Heartbeat frontend memakai `timeSpentSeconds`, PHP membaca `time_spent_seconds`; ada logika batas pelanggaran tetap 3 meski pengaturan/tampilan berbeda.

## 3. Tahap 0 — Pengamanan data dan kontrak backend

- Identifikasi backend aktif dan jalur deployment (Node lokal/production atau PHP cPanel).
- Sediakan backup database/config sebelum migrasi; catat baseline jumlah peserta, identitas unik, attempt, dan presensi tanpa membocorkan data pribadi.
- Samakan request/response dan penanganan error untuk validasi/impor, tambah/edit/hapus, mulai/selesai/reset/heartbeat, serta kontrak SSO. Implementasi penuh SSO berada di tahap 5.
- Kedua salinan PHP harus mengikuti perubahan yang sama.
- Siapkan fixture sintetis 220 dan 1.000 peserta termasuk identitas berawalan nol.
- Kriteria lolos: baseline dan reproduksi tersedia, pengujian terisolasi, tidak ada impor ulang/penghapusan data asli.

## 4. Tahap 1 — Peserta persisten dan identitas teks

### Identitas dan validasi

- NISN, NIS, nomor ujian dan token harus tetap string dari input/parser/API/database sampai ekspor. Jangan hilangkan nol di depan atau menghapus karakter diam-diam.
- **Username login = nomor ujian; bila kosong gunakan string NISN.** Nomor ujian boleh huruf/angka dan simbol `-`, `.`, `/`, `@`. Password default peserta baru = **NIS**. Jangan mengganti password lama otomatis.
- Bentuk username eksplisit di server. Tolak username kosong. Pisahkan tambah dan edit; impor tidak boleh melakukan upsert diam-diam.
- Cek duplikat di file dan database, termasuk akun staf serta benturan alias username/NISN/nomor ujian. Laporkan baris, field, dan alasan.
- Preview menampilkan jumlah valid, tidak valid/duplikat, serta detail. **Satu akun tidak valid membatalkan seluruh batch.** Preview dan commit harus memakai aturan yang sama.
- Validasi ulang saat commit dalam transaksi; kegagalan satu insert membatalkan seluruh transaksi. Jangan mengirim hanya subset baris valid untuk melewati kebijakan ini.

### Persistensi dan cache

- Tambah/edit/impor/hapus menunggu respons server sebelum sukses. Kegagalan jaringan/API harus terlihat dan tidak dianggap berhasil.
- Gunakan ID hasil server; ambil data otoritatif/selaraskan cache setelah operasi. Invalidasi cache setelah impor/hapus dan pergantian akun.
- Hapus satu/banyak/semua peserta tidak boleh muncul kembali setelah refresh/login ulang/restart.

### Unduhan dan manajemen peserta (tambahan pengguna)

- Tombol **Unduh Peserta** menghasilkan file Excel dengan kolom berurutan: **no, no ujian, nama, L/P, rombel, tingkat, email**.
- Template/ekspor sebaiknya XLSX dengan identitas bertipe teks. CSV boleh tetap didukung dengan petunjuk impor kolom sebagai teks; kutip CSV saja tidak menjamin nol di depan. Jangan gunakan formula `="..."` sebagai identitas utama. Jika memilih format Excel lain, jelaskan format sebenarnya dan verifikasi tipe teks serta keamanan sel.
- Filter **tingkat, ruang, status akun**.
- Pagination **20 peserta per halaman**; filter/perubahan data harus menjaga halaman tetap valid.
- Checkbox untuk aksi **cetak kartu, hapus, ubah status akun, reset password, reset SSO**. Definisikan pemilihan jelas terhadap filter/halaman dan tangani kegagalan server.

### Kriteria lolos tahap 1

- Impor 220 dan 1.000 peserta: jumlah/identitas sama setelah refresh, login ulang, restart.
- Batch dengan satu baris salah/duplikat menyimpan nol peserta dan menjelaskan kesalahannya.
- Duplikat tidak menimpa akun; tambah/edit/hapus gagal tidak menampilkan sukses.
- Identitas `0012345678` dan nomor ujian bersimbol tetap utuh pada ekspor/impor ulang.

## 5. Tahap 2 — Siklus ujian, reset dan presensi

- Buat aksi server khusus; jangan bergantung pada update status generik dari browser.
- **Mulai:** cek token, akses, jadwal, status, lalu waktu mulai dari server.
- **Selesai melalui tombol keluar soal:** simpan `COMPLETED` dan presensi `HADIR` dalam **satu transaksi**. Tunggu konfirmasi sebelum menutup halaman soal. Operasi harus idempotent untuk klik ganda/retry.
- **Setelah selesai:** server menolak mulai/lanjut sampai petugas berwenang melakukan reset.
- **Reset pekerjaan:** izinkan siklus baru, kosongkan waktu selesai, reset waktu/pelanggaran sesuai kebijakan; mulai berikutnya mendapat waktu mulai baru.
- Gunakan revisi/generasi attempt untuk menolak heartbeat/update browser lama setelah reset; validasi ini juga perlu pada penyelesaian dan mutasi attempt lain.
- Samakan event WebSocket dan polling, termasuk payload daftar versus satu attempt. Reset harus terlihat tanpa refresh manual.
- Bedakan keluar soal dengan logout akun, putus koneksi, atau browser tertutup; jangan menganggap semua itu otomatis aksi selesai.
- Rekomendasi audit: presensi selesai siklus baru dikosongkan setelah reset, tetapi riwayat penyelesaian lama dipertahankan agar jejak tidak hilang. Tetapkan perilaku konsisten dan uji.
- **Batas Google Form:** reset ExamGuard tidak menghapus respons Google Form; batas satu respons memerlukan kebijakan Form terpisah.
- Tambahan peserta: card soal menampilkan presensi **H, S, I, A, -** dengan label yang mudah dipahami.
- Kriteria lolos: selesai/kehadiran atomik, selesai bertahan setelah login ulang, reset realtime, waktu mulai baru, request lama ditolak, perilaku Node/PHP sama.

## 6. Tahap 3 — Token mulai/selesai dan pengaturan soal

- Token generator **6 huruf besar (`A–Z`)** (bukan angka — catatan pengguna), tetap string. Token manual maksimal **10 huruf besar (`A–Z`)**, divalidasi frontend/server.
- Token lama pada ujian aktif jangan dimigrasi otomatis; sediakan transisi kompatibel.
- Tombol **Sekarang** membaca waktu saat diklik dan menghitung waktu selesai sesuai durasi.
- Filter tabel soal menjadi **tingkat** tanpa menghapus data kelompok sesi.
- Hapus QR soal/reset perangkat hanya dari aksi tabel soal, bukan kartu peserta atau kontrol pengawas.
- Per soal: opsi token mulai ditampilkan otomatis atau dibagikan manual. Peserta tetap wajib memasukkan token benar.
- Validasi token di server; token tersembunyi tidak boleh bocor lewat daftar soal. Token selesai dirilis berdasar waktu server.
- Default waktu token selesai di Pengaturan → Sesi Ujian; override per soal dengan **Gunakan bawaan**. Nilai 0 menit harus tetap 0.
- Tambahan bank soal: checkbox **hapus/arsip massal**, statistik **total, aktif, arsip, hari ini, terjadwal, selesai**.
- Kriteria lolos: token ujian lain ditolak, penyembunyian aman, batas digit dan default/override konsisten.

## 7. Tahap 4 — Presence, Live Hub dan idle

- Presence berjalan di seluruh portal. Pisahkan online, sedang mengerjakan, dan interaksi pengguna; heartbeat otomatis bukan aktivitas pengguna.
- Jumlah peserta unik online pada Ringkasan, Pusat Kontrol Pengawas, dan detail pengawasan soal; indikator online di samping nama. Banyak tab tidak boleh menggandakan hitungan.
- Badge Live Hub merah saat menu Kontrol Pengawas aktif.
- Tambahan: Pantau di Kontrol Pengawas hanya menampilkan peserta dengan **akun aktif**.
- Idle default **admin/proktor 30 menit**, **peserta 15 menit**. Terapkan kedaluwarsa sesi di server; logout tidak menunggu konfirmasi popup.
- Usulan awal audit: heartbeat sekitar 20 detik dengan jitter, offline 60–90 detik; angka final harus mengikuti pengujian.
- Aktivitas pada iframe Google Form lintas domain tidak dapat dibaca bebas. Pisahkan kebijakan idle halaman soal agar peserta yang mengisi Form tidak terlogout keliru.
- Tambahan pengguna: berikan **notifikasi visual dan suara peringatan** di panel Admin/Pengawas apabila ada akun/peserta yang terblokir/terkunci (`LOCKED`).
- Kriteria lolos: logout membersihkan presence, koneksi putus menjadi offline, tab ganda dihitung sekali, pengisi Form aktif aman dari false idle.

## 8. Tahap 5 — SSO dan GPS

- Login/penautan Google memverifikasi kredensial di server. Admin/peserta memakai identitas terverifikasi yang sama dan tetap konsisten setelah refresh/login ulang.
- Reset SSO membersihkan penautan dan verifikasi sesi terkait; browser tidak boleh menetapkan sendiri status terverifikasi.
- Akun Google di iframe tidak dapat dijamin sama dengan SSO hanya lewat `authuser`/`login_hint`. Tampilkan akun yang wajib dipakai; gunakan email terverifikasi di Form dan, bila perlu, integrasi respons berizin. Penegakan mutlak memerlukan evaluasi arsitektur terpisah.
- GPS membedakan belum meyakinkan, izin ditolak, dan terkonfirmasi di luar radius. Gunakan beberapa sampel, lokasi valid terakhir, jeda toleransi, dan ambang masuk/keluar berbeda. Akurasi buruk meminta pemeriksaan ulang; pertahankan kebijakan lokasi dan bantuan pengawas.
- Kriteria lolos: satu lonjakan GPS tidak mengusir peserta, perpindahan nyata tetap terdeteksi, SSO admin/peserta konsisten.

## 9. Tahap 6 — Menu, teks dan tampilan

### Admin

- Menu **Ringkasan**; judul **Ringkasan Pemantauan Ujian**; subjudul **Ringkasan dari sesi ujian yang berlangsung dengan log aktifitas.**
- Menu **Soal Ujian GForm**; judul **Bank Soal Google Form**; subjudul **Bank soal yang di ujikan dengan Google Formulir**.
- Pengawas: **Pusat Kontrol Pengawas**; subjudul menjelaskan pantau, reset, dan presensi.
- Subjudul manajemen peserta mencakup tambah/hapus/edit, reset password/SSO, cetak kartu, verifikasi, aktivasi.
- Instansi hanya logo, identitas, lokasi sekolah.
- Pengaturan memuat kunci perangkat, sesi/idle, default token selesai, offline/online, Google beserta turunannya, izin browser, panduan pemasangan. Pindahkan tampilan tanpa mereset konfigurasi lama dan pertahankan hak admin/proktor serta tautan menu.
- Tambahan: card pembuka isi database bawaan aplikasi, seperti phpMyAdmin. Keputusan implementasi yang telah disampaikan: **khusus admin, baca-saja, tabel diizinkan secara eksplisit, pagination, field sensitif disamarkan, tanpa SQL bebas**.
- Tentang: **JawaDev**, versi/status rilis konsisten, subjudul menjelaskan aplikasi/versi/tim pengembang.
- Backup & Restore: **Cadangkan dan Pulihkan data sistem**.
- Navbar mode produksi/strict berbentuk ikon dengan tooltip dan label aksesibilitas.

### Peserta

- Penghitung pelanggaran `0/3`, `1/3`, `0/5` mengikuti batas yang sama dengan penegakan penguncian; hapus batas 3 yang dipatok bila bertentangan dengan konfigurasi.
- Footer: **ExamGuard [versi] - Sistem Pengawas Ujian Google Form - Fandi JawaDev**.
- **Tambahan pengguna:** `[versi]` dinamis tidak hanya pada footer, tetapi juga pada `document.title` (`<title>` tab browser).
- Tombol **Ubah Password** di bawah tabel identitas dalam card yang sama.
- Tombol **Lihat Nilai** menampilkan popup **Coming Soon**.
- Logout merah.
- Konfirmasi selesai: **Pastikan Anda sudah mengirim soal dengan menekan tombol "Kirim"/"Submit" pada soal google form.**
- Hapus kata **(navbar)** dari ketentuan token selesai.
- Perbaiki typo menjadi Peserta, Penjelasan, pengembang, ExamGuard.
- Versi saat audit terbaca 1.4.0; verifikasi kembali. Nomor versi rilis ditentukan saat rilis, disamakan pada package, konstanta aplikasi, footer, Tentang, paket deployment; jangan menaikkan versi sembarang.

## 10. Tahap 7 — Kapasitas 1.000 peserta dan kesiapan rilis

- Temuan awal: heartbeat 3 detik ≈333 request/detik untuk 1.000 peserta; polling fallback 10 detik; snapshot terkunci 1,5 detik; WebSocket port 5174 berisiko fallback pada HTTPS/proxy. Verifikasi ulang kode sebelum mengutip sebagai kondisi terbaru.
- Pisahkan presence/progres, kurangi heartbeat, gunakan jitter dan polling adaptif. Hindari snapshot/seluruh attempt untuk setiap peserta; gunakan data milik sendiri, delta, statistik agregat.
- Evaluasi WebSocket satu domain/port HTTPS pada Node; polling ringan sesuai batas PHP shared hosting. Pagination admin dan uji kontensi SQLite sebelum memutuskan migrasi database.
- Uji **100 → 250 → 500 → 1.000 klien sintetis**: login/mulai serentak, heartbeat, dashboard pengawas, selesai/reset bersamaan, reconnect, fallback tanpa WebSocket.
- Ukur latensi, error, CPU/RAM, antrean worker, kontensi database, kehilangan/duplikasi data. Uji hanya origin milik sendiri; **jangan membebani Google Form**.
- LAN butuh server/Wi-Fi/AP memadai dan internet untuk Form. VPS memberi kontrol lebih baik, tetap perlu uji. cPanel bergantung worker/CPU/I/O. Cloudflare proxy/tunnel memberi akses/HTTPS, bukan kapasitas origin otomatis.
- Kriteria lolos: hasil ukur terdokumentasi, tidak ada kehilangan/duplikasi data, regresi tahap 0–6 sesuai ruang lingkup rilis. Jangan menjanjikan 1.000 aktif tanpa bukti.

## 11. Status saat dokumen dibuat

- Branch terakhir diketahui: `fix/stage-0-2-participants-attempts`; verifikasi `git status` sebelum bekerja.
- **Implementasi Tahap 0–2 yang telah ditulis (belum di-commit):**
  - **Tahap 0:** Utilitas baseline/backup read-only (`scripts/db-baseline.cjs`), generator fixture sintetis 220 & 1.000 peserta (`scripts/generate-fixtures.cjs`), serta perbaikan urutan route `/api/db/users/delete-all-students` & `/api/db/users/bulk` di `vite.config.js`.
  - **Tahap 1:** Paritas validasi ketat string & transaksi impor all-or-nothing (`422` + detail error) serta aksi massal peserta (`POST /api/db/users/bulk`) pada Node (`server/participant-validation.cjs`, `server/db.cjs`, `vite.config.js`, `server/production.cjs`) dan kedua salinan PHP (`api/index.php` & `public/api/index.php` — 100% sinkron). `storageService.js`, `dbService.js`, dan `App.jsx` telah menunggu respons server pada hapus/toggle/reset/bulk dan membersihkan cache in-memory saat login/logout. Codec `.xlsx` OpenXML murni bertipe teks (`src/utils/xlsxTextCodec.js`) terpasang di `AdminDashboard.jsx` bersama tahap preview impor, tombol **Unduh Peserta** XLSX (`no, no ujian, nama, L/P, rombel, tingkat, email`), filter tingkat/ruang/status akun, pagination **30 data per halaman** (sesuai arahan pengguna), dan checkbox 5 aksi massal.
  - **Tahap 2:** Migrasi `attempt_revision`, `completion_count`, `last_completed_at`, endpoint khusus `POST /attempts/:studentId/:examId/start` dan `POST /attempts/:studentId/:examId/finish` (transaksi atomik `COMPLETED` + `HADIR`, idempotent), validasi `attempt_revision` (`409` pada heartbeat/mutasi lama) di Node & PHP, penyelarasan payload polling `{ attempts }` vs WS `{ attempt }`, reaksi realtime reset di layar soal `StudentPortal.jsx`, serta badge presensi (`H, S, I, A, -`) di card soal peserta.
  - **Skrip Uji Terisolasi:** `server/test-stage-0-2.cjs` disiapkan dengan `EXAMGUARD_DB_PATH` terisolasi (tidak menyentuh `examguard.db` operasional).
  - **Tahap 3 (terverifikasi uji otomatis & build):** Token wajib huruf besar `A–Z` (generator 6 huruf, manual maks 10 huruf, kompatibel token lama) di Node & PHP; tombol **"Sekarang"** otomatis hitung selesai; filter tabel soal menjadi **Tingkat** (tetap menyimpan `session_group`); tombol QR soal & reset perangkat dihapus hanya dari aksi tabel soal; opsi distribusi token mulai (`auto_show_start_token`) & penyembunyian aman token mulai manual serta token selesai pada daftar soal peserta; validasi wajib token mulai di `/start` & input modal `StudentPortal.jsx`; rilis token selesai berbasis jam server dengan default & override per soal ("Gunakan bawaan", termasuk nilai `0` menit); checkbox arsip/pulihkan/hapus massal (`POST /api/db/exam-sessions/bulk`) + 6 kartu statistik bank soal; skrip uji terisolasi `server/test-stage-3.cjs`.
  - **Tahap 4 (terverifikasi uji otomatis & build):** Tabel `user_presence` & migrasi `student_idle_timeout_minutes` (default 15 menit peserta, 30 menit admin/proktor) + endpoint `GET /api/db/presence`, `POST /api/db/presence/ping`, `POST /api/db/presence/logout` di Node & kedua salinan PHP (`api/index.php` & `public/api/index.php`, filter akun aktif via `INNER JOIN users`); modul `src/utils/presenceClient.js` (heartbeat 20s ±3s jitter, cleanup `pagehide` & logout); badge **Live Hub** merah saat aktif di `AdminSidebar.jsx`; tampilan peserta **online unik** (deduplikasi multi-tab, hanya akun aktif) pada Ringkasan, Pantau Live Pengawas, dan Detail Mapel; **notifikasi visual + suara peringatan (Web Audio API + toggle bisukan)** di panel admin/proktor saat ada akun peserta terblokir (`LOCKED`); idle auto-logout instan tanpa menunggu klik popup (dengan perlindungan bebas false-logout saat peserta di halaman soal iframe Google Form); skrip uji terisolasi `server/test-stage-4.cjs`.
  - **Tahap 5 (terverifikasi uji otomatis & build):** Verifikasi Google ID Token / Access Token di server (`server/google-sso.cjs`, `server/db.cjs`, `vite.config.js`, `server/production.cjs`, serta kedua salinan PHP `api/index.php` & `public/api/index.php`) melalui `POST /api/db/auth/google-login`, `POST /api/db/auth/google-link`, dan `POST /api/db/auth/google-admin-verify`; penghapusan ketergantungan flag `sessionStorage` SSO di `StudentPortal.jsx`; pembersihan `auth_sessions` & `user_presence` saat Reset SSO; perbaikan bug `onLogin` -> `onLoginSuccess` pada Super Admin SSO di `LoginPortal.jsx`; pengingat **Akun Google Wajib di Form** tepat di atas iframe Google Form; mesin stabilitas GPS multi-sampel & hysteresis (`src/utils/gpsStability.js`) dengan batas akurasi maksimum (anti false-pass), jeda toleransi, dan pembedaan status `inside`, `inconclusive`, `permission_denied`, `unavailable`, `confirmed_outside`; skrip uji terisolasi `server/test-stage-5.cjs`.
  - **Tahap 6 (terverifikasi uji otomatis & build):** Versi dinamis pada `document.title` (`src/App.jsx`) & `index.html`; pembaruan menu, judul & subjudul admin (`Ringkasan Pemantauan Ujian`, `Bank Soal Google Form`, `Pusat Kontrol Pengawas`, `Manajemen Peserta`, `Backup & Restore — Cadangkan dan Pulihkan data sistem`, `Tentang — JawaDev`); pemisahan menu **Instansi** (logo, identitas, lokasi GPS) vs **Pengaturan** (kunci perangkat, idle admin 30m / peserta 15m, default token selesai, offline/online tunnel, Google & turunannya, izin browser, panduan cPanel, serta **Card Pembuka Isi Database Baca-Saja** `ReadOnlyDbBrowserCard.jsx` dengan endpoint whitelist + pagination + penyamaran field sensitif di Node & kedua salinan PHP); ikon mode produksi/simulasi dengan tooltip & `aria-label`; sinkronisasi penghitung pelanggaran peserta (`0/N` / `0/∞`) dengan `browser_permissions.max_violations`; footer peserta dinamis `ExamGuard [versi] - Sistem Pengawas Ujian Google Form - Fandi JawaDev`; tombol **Ubah Password** di bawah tabel identitas dalam card yang sama; tombol **Lihat Nilai** menampilkan popup **Coming Soon**; tombol **Logout** berwarna merah; teks konfirmasi selesai diperbarui; perbaikan typo `Mengenkripsi`; skrip uji terisolasi `server/test-stage-6.cjs`.
  - **Tahap 7 (terverifikasi uji beban bertahap 100 → 250 → 500 → 1.000 klien & build):** Penyetelan SQLite konkurensi (`PRAGMA busy_timeout = 5000`, `temp_store = MEMORY`, `cache_size = -16000` di `server/db.cjs`, serta penambahan indeks `student_attempts` & `exam_attendance` di `api/index.php` & `public/api/index.php`); endpoint ringan khusus data peserta sendiri `GET /api/db/student-state/:studentId` di Node & kedua salinan PHP; pengurangan beban heartbeat ujian peserta dari 3 detik (+ restart 8 detik karena `pingMs`) menjadi **18–22 detik ber-jitter** (penurunan >10× beban tulis) dengan penyesuaian ambang Pantau Live Pengawas menjadi `<= 50 detik`; penggantian polling layar terkunci 1,5 detik snapshot penuh menjadi polling ringan `/student-state/:id` 4–5 detik; WebSocket same-origin `/ws` pada `server/production.cjs` (tanpa thundering-herd full snapshot saat connect) + backoff eksponensial ber-jitter & fallback polling adaptif di `src/services/dbService.js`; skrip uji beban sintetis bertahap 100 → 250 → 500 → 1.000 klien pada origin & DB terisolasi `scripts/load-test-stage-7.cjs`.
- **Status Verifikasi (Berbasis Bukti — Tahap 0 s.d. 7 Selesai):**
  - **Uji Otomatis Terisolasi (38/38 PASS):**
    - `node --experimental-sqlite server/test-stage-0-2.cjs` → **15/15 PASS**
    - `node --experimental-sqlite server/test-stage-3.cjs` → **5/5 PASS**
    - `node --experimental-sqlite server/test-stage-4.cjs` → **5/5 PASS**
    - `node --experimental-sqlite server/test-stage-5.cjs` → **9/9 PASS**
    - `node --experimental-sqlite server/test-stage-6.cjs` → **4/4 PASS**
  - **Uji Beban Sintetis Node + SQLite WAL (`node --experimental-sqlite scripts/load-test-stage-7.cjs` — 0 error, 100% integritas):**
    - **100 klien** (502 req): `p50=43.2ms`, `p95=116.5ms`, `p99=134.1ms`, `1093.5 req/s`, `0.46s`
    - **250 klien** (1.252 req): `p50=44.0ms`, `p95=153.1ms`, `p99=182.9ms`, `1253.9 req/s`, `1.00s`
    - **500 klien** (2.502 req): `p50=55.5ms`, `p95=224.4ms`, `p99=322.6ms`, `1002.5 req/s`, `2.50s`
    - **1.000 klien** (5.002 req): `p50=52.2ms`, `p95=447.7ms`, `p99=628.6ms`, `672.7 req/s`, `7.44s`
  - **Lint & Build:** `php -l api/index.php` & `php -l public/api/index.php` (**0 syntax error / 0 warning**), serta `npm.cmd run build` (**built in 8.22s, 0 error**).
  - **Catatan Kesiapan Rilis & Infrastruktur:** Hasil uji beban di atas terukur pada origin lokal Node.js (`server/production.cjs` + SQLite WAL). Untuk 1.000 peserta aktif nyata di sekolah, disarankan **VPS / server LAN dedicated (Node.js)** + jaringan Wi-Fi/AP & bandwidth internet memadai untuk Google Form; cPanel shared hosting tetap dibatasi jumlah worker/CPU/I/O paket hosting. Uji HTTP langsung pada PHP shared hosting dan uji manual browser akhir masih disarankan sebelum rilis. Belum ada commit/push/deploy.

# 🛡️ ExamGuard

**Pendamping ujian Google Forms untuk sekolah — dari pengaturan sesi hingga pemantauan peserta dan rekap nilai.**

**Versi kode: v1.4.0** · React 19 · Vite 6 · Tailwind CSS 4 · SQLite

[Mulai di sini](#mulai-di-sini) · [Pasang di cPanel](#pasang-di-cpanel) · [Jalankan lokal](#jalankan-lokal-untuk-pengembang) · [Rilis & unduhan](https://github.com/chriz27/examguard/releases)

ExamGuard membantu admin menyiapkan ujian dan pengawas memantau aktivitas peserta. Peserta membuka portal melalui peramban, tanpa memasang aplikasi dari Play Store atau App Store. Soal tetap dikerjakan melalui Google Forms, sehingga akses internet ke Google diperlukan.

> [!IMPORTANT]
> ExamGuard **bukan pengunci perangkat setingkat sistem operasi** dan tidak menjamin ujian bebas kecurangan. Deteksi perpindahan tab, layar penuh, lokasi, dan kemampuan lain bergantung pada peramban, perangkat, serta izin pengguna. Tetap lakukan pengawasan dan uji coba sebelum ujian sebenarnya.

## Daftar isi

- [Mulai di sini](#mulai-di-sini)
- [Fungsi utama](#fungsi-utama)
- [Pasang di cPanel](#pasang-di-cpanel)
- [Jalankan lokal untuk pengembang](#jalankan-lokal-untuk-pengembang)
- [Siapkan integrasi Google](#siapkan-integrasi-google)
- [Perbarui aplikasi dengan aman](#perbarui-aplikasi-dengan-aman)
- [Tanya jawab & pemecahan masalah](#tanya-jawab--pemecahan-masalah)
- [Dokumentasi lanjutan](#dokumentasi-lanjutan)
- [Kredit & lisensi](#kredit--lisensi)

## Mulai di sini

Pilih jalur sesuai kebutuhan Anda. **Pengguna cPanel tidak perlu memasang Node.js** jika menggunakan paket rilis yang sudah dikompilasi.

| Kebutuhan Anda | Jalur yang dipilih | Yang perlu disiapkan |
| --- | --- | --- |
| Memasang aplikasi pada hosting sekolah | [Pasang di cPanel](#pasang-di-cpanel) | Hosting PHP + SQLite, subdomain, HTTPS, paket rilis cPanel |
| Mencoba aplikasi atau mengembangkan kode | [Jalankan lokal](#jalankan-lokal-untuk-pengembang) | Git, Node.js, npm, koneksi internet |
| Menghubungkan Form dan Spreadsheet | [Integrasi Google](#siapkan-integrasi-google) | Akses pengaturan admin dan Google Cloud |
| Memperbarui instalasi yang sudah ada | [Panduan pembaruan](#perbarui-aplikasi-dengan-aman) | Cadangan data dan paket rilis yang sesuai |

**Perangkat peserta:** gunakan Chrome Android atau Chrome/Edge desktop versi terbaru sebagai titik awal pengujian. Untuk Safari iOS, uji alur ujian secara khusus karena perilaku layar penuh, izin sensor, dan audio dapat berbeda.

## Fungsi utama

| Untuk siapa? | Yang dapat dilakukan |
| --- | --- |
| **Admin** | Mengelola peserta, sesi ujian, jadwal, token, pengaturan instansi, serta integrasi Google |
| **Pengawas/proktor** | Memantau status peserta dan pelanggaran, membuka kunci, serta mengirim pengumuman |
| **Peserta** | Masuk ke portal, mengikuti ujian Google Forms, dan melihat nilai yang sudah diterbitkan |

Fitur pendukung mencakup pemeriksaan lokasi sesuai pengaturan, deteksi keluar layar penuh/perpindahan tab, pembatasan perangkat, login QR, serta rekap nilai dari Google Forms atau Google Sheets.

**Teknologi singkat:** antarmuka menggunakan React, Vite, dan Tailwind CSS. Jalur cPanel memakai API PHP; pengembangan lokal dan server Node.js memakai backend Node.js dengan WebSocket. Data aplikasi disimpan di SQLite, tanpa perlu membuat database MySQL terpisah.

## Pasang di cPanel

### 1. Periksa kebutuhan hosting

Siapkan:

- Subdomain khusus, misalnya `ujian.example.sch.id`, dengan folder web tersendiri.
- PHP **8.0 atau lebih baru**, sesuai metadata paket, dan ekstensi **PDO SQLite**.
- Server yang menjalankan aturan `.htaccess`, termasuk penulisan ulang URL (*rewrite*).
- Sertifikat HTTPS yang valid.
- Izin tulis untuk lokasi database SQLite. Untuk integrasi Google, server juga membutuhkan OpenSSL dan akses HTTPS keluar ke Google.

Jika ragu, minta penyedia hosting memeriksa persyaratan tersebut. Label “cPanel” saja belum memastikan semua ekstensi dan izin tersedia.

### 2. Unduh paket siap pakai

Buka **[halaman GitHub Releases](https://github.com/chriz27/examguard/releases)**, lalu pilih aset paket cPanel yang tercantum pada rilis tujuan.

> [!WARNING]
> Jangan gunakan arsip otomatis **Source code (zip)** untuk langsung dipasang di hosting. Gunakan paket cPanel yang sudah berisi hasil build, seperti `index.html`, `assets/`, `api/index.php`, `manifest.json`, dan `.htaccess`.

**Catatan versi:** kode proyek dan manifest saat ini menyatakan **v1.4.0**, tetapi skrip pembuat ZIP lokal masih menamai keluarannya `examguard-v1.3.0-cpanel.zip`. Ketersediaan aset rilis v1.4.0 belum diverifikasi di panduan ini. Cocokkan versi pada catatan rilis dan manifest paket; jangan menentukan versi hanya dari nama ZIP.

### 3. Unggah ke folder subdomain

1. Buat subdomain melalui menu **Domains/Subdomains** di cPanel dan catat **Document Root**-nya, yaitu folder tujuan situs.
2. Buka folder tersebut di **File Manager**, lalu unggah dan ekstrak paket cPanel.
3. Pastikan `index.html` berada langsung di folder tujuan, bukan di dalam folder tambahan hasil ekstraksi.
4. Aktifkan tampilan berkas tersembunyi di File Manager dan pastikan `.htaccess` ikut terunggah.
5. Hapus ZIP dari folder web setelah selesai.

Panduan ini memakai subdomain khusus. Pemasangan pada subfolder situs yang sudah ada dapat memerlukan penyesuaian routing dan bukan jalur awal yang disarankan.

### 4. Aktifkan HTTPS dan buka aplikasi

1. Buka **SSL/TLS Status** di cPanel, lalu jalankan **AutoSSL** jika tersedia.
2. Pastikan sertifikat subdomain sudah aktif, kemudian buka `https://ujian.example.sch.id`.
3. Izinkan akses lokasi atau kamera hanya saat fitur tersebut digunakan.

HTTPS diperlukan untuk akses sensor seperti lokasi dan kamera pada penggunaan melalui domain publik. HTTPS tidak otomatis mengaktifkan izin atau menjamin semua fitur tersedia di setiap perangkat.

### 5. Amankan akses pertama

1. Pada portal login, ketuk/klik logo sekolah **7 kali berurutan dengan cepat** untuk menampilkan formulir admin.
2. Gunakan akun awal sesuai backend pada instalasi Anda. Inisialisasi PHP dan Node.js saat ini memakai kata sandi admin awal yang berbeda; lihat sumber [inisialisasi PHP](api/index.php) atau [inisialisasi Node.js](server/db.cjs), atau konfirmasikan kepada pengelola instalasi. Data lama tidak otomatis memakai kredensial instalasi baru.
3. Segera ganti kata sandi akun bawaan melalui pengelolaan akun administrator. Jangan membuka portal kepada peserta sebelum langkah ini selesai.
4. Atur identitas instansi, lokasi, akun pengawas, dan data peserta.
5. Buat satu sesi percobaan dan uji bersama pengawas serta beberapa perangkat peserta sebelum ujian sebenarnya.

> [!TIP]
> Uji alur lengkap: masuk sebagai peserta → buka sesi → isi dan kirim Google Form → selesaikan ujian → periksa status dan nilai di panel admin. Gunakan data uji, bukan data peserta nyata.

## Jalankan lokal untuk pengembang

### Prasyarat

- **Git** untuk mengambil kode sumber.
- **Node.js 22.13+ pada seri 22 LTS** dan npm sebagai dasar lingkungan lokal. Backend menggunakan modul bawaan `node:sqlite`; skrip npm sudah menyertakan flag `--experimental-sqlite`.
- Koneksi internet untuk memasang dependensi dan mengakses Google Forms.

Jangan mengikuti persyaratan Node.js 18 dari dokumentasi lama. Fallback `better-sqlite3` ada di kode, tetapi paket tersebut tidak tercantum sebagai dependensi proyek.

### Ambil kode dan jalankan

```bash
git clone https://github.com/chriz27/examguard.git
cd examguard
npm install
npm run dev
```

Buka **http://localhost:5173**. Jika port tersebut terpakai, ikuti alamat yang ditampilkan terminal. WebSocket pengembangan memakai port **5174**, jadi pastikan port itu juga tersedia. Untuk menghentikan server, tekan **Ctrl+C** di terminal.

Pada Windows, jika PowerShell menolak menjalankan `npm.ps1`, gunakan `npm.cmd install` dan `npm.cmd run dev`.

### Build dan server produksi Node.js

Jalankan dari folder proyek:

```bash
npm run build
npm start
```

- `npm run build` menghasilkan berkas frontend di folder `dist/`.
- `npm start` menjalankan backend Node.js dan menyajikan hasil build; port default adalah **5173**, dapat diatur melalui variabel lingkungan `PORT`.
- Saat dipublikasikan, server Node.js tetap membutuhkan konfigurasi HTTPS, misalnya melalui reverse proxy. Server pengembangan bukan pengganti konfigurasi hosting produksi.

SQLite Node.js secara default disimpan sebagai `examguard.db` di root proyek. Variabel lingkungan `EXAMGUARD_DB_PATH` dapat menentukan lokasi lain, terutama untuk pengujian terisolasi. Jangan menjalankan `npm run db:reset` pada data operasional: perintah itu menghapus berkas database lokal.

**Membuat paket cPanel sendiri:** setelah build, skrip [make_cpanel_zip.ps1](scripts/make_cpanel_zip.ps1) dapat mengemas isi `dist/` melalui PowerShell. Periksa nama keluaran dan versi manifest terlebih dahulu karena penamaan skrip masih memakai v1.3.0. Jangan menyertakan database atau kredensial dalam paket distribusi.

## Siapkan integrasi Google

Integrasi berikut memiliki tujuan berbeda. Anda tidak perlu mengaktifkan semuanya hanya untuk mencoba portal.

| Integrasi | Digunakan untuk |
| --- | --- |
| **Google Service Account** | Mengakses Forms/Sheets dari server, memvalidasi Form, mengambil respons/nilai, dan bertukar data dengan Spreadsheet |
| **Google OAuth Client ID** | Mengaktifkan login menggunakan akun Google (SSO) |
| **Google reCAPTCHA** | Menambahkan pemeriksaan bot pada login |

### Forms dan Sheets: satu Service Account

1. Di **Google Cloud Console**, siapkan proyek dan aktifkan **Google Forms API** serta **Google Sheets API**.
2. Buat **Service Account**, lalu unduh kuncinya dalam format JSON.
3. Di panel admin, buka **Pengaturan Instansi → Pengaturan Google**, lalu unggah JSON pada bagian Service Account untuk Form dan Spreadsheet.
4. Salin **Email Bot Service Account**, kemudian bagikan Form/Spreadsheet yang diperlukan kepada email tersebut. Sesuaikan izin dengan tindakan: membaca data atau menulis rekap.
5. Klik **Test Koneksi & Aktifkan**. Setelah berhasil, lanjutkan validasi Form atau pengaturan Spreadsheet yang akan digunakan. Uji token yang berhasil belum memastikan bot dapat mengakses setiap dokumen.
6. Untuk **Validasi Form**, gunakan **Form ID atau tautan editor**, bukan tautan publik `/forms/d/e/.../viewform`. Tautan pengerjaan peserta berbeda dari ID yang dipakai API.

Form dan Spreadsheet tidak perlu dijadikan publik untuk akses bot. Kebijakan Google Workspace sekolah dapat membatasi pembagian akses; konfirmasikan kepada admin Workspace jika ditolak.

> [!CAUTION]
> JSON Service Account berisi **private key**. Jangan memasukkannya ke Git, membagikannya kepada peserta, atau menyimpannya di folder web yang dapat diunduh. Lindungi pula database dan cadangannya karena menyimpan kredensial server. Jika kunci terpapar, cabut/ganti melalui Google Cloud.

### Login Google dan reCAPTCHA

- **Login Google:** buat OAuth Client ID bertipe **Web application**, daftarkan origin domain pada **Authorized JavaScript origins**, lalu isi pengaturan SSO di aplikasi. File OAuth Client bukan pengganti JSON Service Account.
- **reCAPTCHA:** gunakan pasangan Site Key dan Secret Key yang sesuai domain serta mode yang dipilih. Perlakukan Secret Key sebagai rahasia server, bukan contoh yang dibagikan di dokumentasi.
- Login Google atau reCAPTCHA tidak membuat Google Forms dapat digunakan tanpa internet.

## Perbarui aplikasi dengan aman

1. Jadwalkan pembaruan **di luar waktu ujian**.
2. Buat cadangan database yang konsisten dan berkas konfigurasi penting; simpan di luar folder web publik. Jika menyalin SQLite secara manual, hentikan proses yang mengaksesnya terlebih dahulu dan perhatikan berkas pendamping `-wal`/`-shm` bila ada.
3. Buka **Pusat Pembaruan Sistem** di panel admin. Periksa pembaruan daring atau unggah paket cPanel sesuai rilis yang dituju.
4. Jika harus memakai File Manager, periksa isi ZIP sebelum ekstraksi dan jangan menimpa database atau konfigurasi privat.
5. Muat ulang aplikasi, periksa versi, lalu uji login, sesi, dan rekap nilai.

Database PHP dapat berada di lokasi berbeda tergantung struktur instalasi. Pastikan lokasi yang benar sebelum mencadangkan atau memperbarui. **Proteksi pembaruan bukan pengganti cadangan**, dan README ini tidak menjamin pembaruan bebas kehilangan data.

## Tanya jawab & pemecahan masalah

### Apakah perlu membuat database MySQL?

Tidak. Backend menggunakan SQLite dan melakukan inisialisasi skemanya. Hosting tetap harus menyediakan PDO SQLite dan izin tulis yang sesuai.

### Mengapa GPS atau kamera tidak dapat digunakan?

Periksa HTTPS, izin situs di peramban, izin lokasi/kamera pada perangkat, dan ketersediaan sensornya. Akses dari ponsel melalui alamat HTTP LAN tidak sama dengan akses `localhost` di komputer pengembang. Uji menggunakan domain HTTPS dan perangkat yang akan dipakai saat ujian.

### Mengapa refresh halaman menghasilkan 404?

Pada cPanel, pastikan `.htaccess` ada di folder web yang benar dan aturan rewrite dijalankan oleh server. Pada server Node.js, gunakan server produksi proyek setelah build, bukan sekadar membuka `dist/index.html` sebagai berkas lokal.

### Mengapa API gagal atau database tidak dapat dibuka?

Untuk cPanel, periksa versi PHP, PDO SQLite, izin direktori database, serta log error hosting. Untuk lokal, periksa versi Node.js dan jalankan melalui skrip npm. Jangan mengatasi masalah izin dengan membuka akses unduh publik ke database.

### Mengapa Form/Spreadsheet ditolak meski test koneksi berhasil?

Pastikan API sudah aktif, dokumen sudah dibagikan ke email bot yang benar, izin sesuai tindakan, dan ID dokumen benar. Untuk Form, jangan menukar ID editor dengan ID tautan publik. Periksa juga kebijakan Google Workspace.

### Apakah ujian dapat berjalan sepenuhnya tanpa internet?

Tidak untuk pengerjaan Google Forms dan sinkronisasi dengan layanan Google. Menjalankan server ExamGuard di jaringan lokal tidak membuat layanan Google tersedia secara offline.

## Dokumentasi lanjutan

- [Catatan dan roadmap integrasi Forms & Sheets](.agent/point-google-api.md) — rincian teknis serta status pengembangan, bukan hasil pengujian terbaru.
- [Panduan audit dan pengujian](.agent/panduan-audit-dan-uji.md) — gunakan database terisolasi, bukan database operasional.
- [Panduan penulisan dokumentasi](.agent/dokumentasi.md).
- [Manifest versi dan catatan perubahan](public/manifest.json) — metadata dalam repositori.
- [GitHub Releases](https://github.com/chriz27/examguard/releases) — catatan rilis dan aset unduhan yang tersedia.

## Kredit & lisensi

Dikembangkan oleh **Fandi dari Jawa tech** untuk mendukung pengelolaan asesmen digital sekolah.

[Dukung pengembang melalui Saweria](https://saweria.co/chriz27).

README sebelumnya menyebut lisensi MIT, tetapi berkas `LICENSE` proyek belum tersedia di root repositori saat dokumentasi ini diperbarui. Konfirmasikan ketentuan lisensi kepada pengelola sebelum mendistribusikan ulang.

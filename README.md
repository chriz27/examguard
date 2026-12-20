# 🛡️ ExamGuard v2.0.0

**Sistem Pengawas Ujian Google Forms Berbasis Web untuk Sekolah — Google Forms yang di lindungi oleh sistem keamanan anti-curang dan menjamin nilai tersimpan dan terekap otomatis.**

![Version](https://img.shields.io/badge/Version-v2.0.0-10b981?style=flat-square)
![Frontend](https://img.shields.io/badge/React_19_+_Vite_6-2563eb?style=flat-square)
![Backend](https://img.shields.io/badge/PHP_8+_&_Node.js_22-18181b?style=flat-square)
![Database](https://img.shields.io/badge/SQLite_WAL-f59e0b?style=flat-square)
![Load Tested](https://img.shields.io/badge/Load_Tested-1.000_Klien-059669?style=flat-square)

[✨ Fitur Utama v2.0.0](#-fitur-utama-v200) · [🚀 Pasang di cPanel](#-jalur-a-pasang-di-cpanel-hosting-sekolah) · [💻 Jalankan Lokal + Cloudflared](#-jalur-b-jalankan-di-komputer-lokal-nodejs--cloudflared) · [🔗 Integrasi Google API](#-siapkan-integrasi-google-forms--sheets) · [⚡ Update 1-Klik & Manual](#-perbarui-aplikasi-1-klik--manual-zip) · [❓ FAQ](#-tanya-jawab--solusi-cepat)

---

ExamGuard membantu **Admin** dan **Pengawas/Proktor** menyelenggarakan ujian berbasis **Google Forms** dengan lebih tertib, terpantau secara *real-time*, dan terintegrasi langsung dengan rekap nilai. Peserta cukup membuka portal melalui browser HP (Android/iPhone) atau Laptop — **tanpa perlu menginstal aplikasi tambahan**.

> [!IMPORTANT]
> ExamGuard berjalan di peramban web (*web-based exam browser*), bukan pengunci tingkat sistem operasi. Efektivitas layar penuh, sensor GPS, audio alarm, dan deteksi pindah tab bergantung pada perangkat, browser, serta izin yang diberikan peserta. Lakukan uji coba singkat sebelum ujian resmi.

---

## ✨ Fitur Utama v2.0.0

### 🔥 Pembaruan Besar di v2.0.0
1. **Sinkronisasi Privat Google Forms API v1 & Google Sheets API v4 (1 File JSON):**
   - Cukup unggah **1 file Service Account JSON** di Pengaturan Admin — Google Form dan Spreadsheet sekolah **tidak perlu dibuka publik**.
   - Dilengkapi tombol **Cek Koneksi API Form & Sheets** untuk langsung memeriksa apakah *Google Forms API* dan *Google Sheets API* sudah aktif di Google Cloud Console.
   - Validasi otomatis Google Form membaca **Jumlah Soal Valid**, **Skor Maksimal**, **Mode Quiz**, dan mengisi **URL Pengisian Peserta** secara otomatis.
2. **Tarik Nilai Otomatis & Kirim Rekap ke Sheets:**
   - Tarik skor langsung dari **Google Forms API** maupun **Google Sheets Respon/Jawaban** (mendukung deteksi nama tab otomatis & `gid=`).
   - Konversi skor otomatis ke skala 100 (`Linear` atau `Skor Mentah`), kolom **Jumlah (`Nilai masuk / Total peserta`)** berkode warna merah/hijau, serta kirim rekap lengkap kembali ke tab baru Google Sheets.
3. **Tampilkan Nilai Resmi ke Portal Peserta:**
   - Kontrol penerbitan nilai 3 tingkat: **Draf** → **Kunci (Hide)** → **Kunci (Terbit / Nilai Ditampilkan)** agar peserta dapat langsung melihat nilai resminya di Beranda Peserta.
4. **Pengumuman Login Peserta (Maks. 250 Karakter):**
   - Popup pengumuman kustom yang muncul 1x saat akses pertama halaman login peserta (default OFF, mendukung paragraf, emoji, dan daftar nomor).
5. **PIN Pengawas 10 Menit (Khusus Buka Gembok & Reset Pelanggaran):**
   - 1 PIN 6 digit berlaku 10 menit untuk semua mapel/soal, khusus untuk membuka kunci layar merah (*Red Screen*) dan mereset hitungan pelanggaran peserta.
6. **Keamanan & Skalabilitas Teruji 1.000 Klien:**
   - RBAC *default-deny* server-side (Node.js & PHP), sesi token server, validasi sesi saat boot, timer ujian otoritatif server, dan audit log error siap unduh (JSON).
   - Teruji beban bertahap **100 → 250 → 500 → 1.000 klien serentak** dengan **0 error, 0 data hilang, 0 duplikat** pada SQLite WAL Mode.

### 📋 Ringkasan Peran
| Peran | Kemampuan Utama |
| --- | --- |
| **Super Admin** | Kelola peserta (impor Excel/Sheets), bank soal GForm, jadwal, token, pengaturan sistem, integrasi Google, rekap nilai, backup/restore, penjelajah DB baca-saja, dan pembaruan 1-klik |
| **Proktor / Pengawas** | Pantau live peserta aktif per tingkat, buka kunci layar & reset pekerjaan, kelola presensi & berita acara, kirim siaran pengumuman, dan akses PIN Pengawas |
| **Peserta Ujian** | Login via No. Ujian/NISN, QR Kartu Ujian, atau Google SSO; cek kelayakan sistem otomatis; kerjakan GForm dalam mode layar penuh; lihat nilai resmi bila diterbitkan |

---

## 🧭 Mulai Cepat — Pilih Jalur Anda

| Kebutuhan Anda | Jalur yang Dipilih | Yang Perlu Disiapkan |
| --- | --- | --- |
| **Pasang di hosting web sekolah (paling praktis)** | [Jalur A: cPanel Hosting](#-jalur-a-pasang-di-cpanel-hosting-sekolah) | Subdomain, PHP 8.0+ (PDO SQLite & ZipArchive), HTTPS, file `examguard-v2.0.0-cpanel.zip` |
| **Jalankan di laptop/server lab + akses dari HP** | [Jalur B: Lokal Node.js + Cloudflared](#-jalur-b-jalankan-di-komputer-lokal-nodejs--cloudflared) | Node.js 22 LTS, Git, dan `cloudflared` (untuk HTTPS gratis) |
| **Tarik skor & verifikasi submit Google Form** | [Panduan Integrasi Google](#-siapkan-integrasi-google-forms--sheets) | Akun Google Cloud + 1 file Service Account JSON |
| **Update aplikasi dari versi sebelumnya** | [Panduan Update 1-Klik / ZIP](#-perbarui-aplikasi-1-klik--manual-zip) | Cadangan data (`Backup`) + akses GitHub Releases / file ZIP rilis |

---

## 🚀 Jalur A: Pasang di cPanel (Hosting Sekolah)

> **Tidak perlu Node.js!** Paket rilis cPanel sudah dikompilasi siap pakai.

### Langkah 1 — Siapkan Subdomain & Cek PHP
1. Buat subdomain baru di cPanel → **Domains**, misalnya `ujian.sekolah.sch.id`.
2. Pastikan versi **PHP 8.0 atau lebih baru** aktif dengan ekstensi **`pdo_sqlite`**, **`zip`**, **`openssl`**, dan **`curl`** (cek di menu *Select PHP Version* → *Extensions*).
3. Pastikan SSL **HTTPS** aktif di menu **SSL/TLS Status** (jalankan *AutoSSL* bila belum hijau).

### Langkah 2 — Unduh Paket Rilis cPanel
1. Buka **[GitHub Releases ExamGuard](https://github.com/chriz27/examguard/releases)**.
2. Unduh aset **`examguard-v2.0.0-cpanel.zip`**.

> [!WARNING]
> **Jangan** mengunduh tombol *"Source code (zip)"* untuk dipasang langsung ke cPanel, karena belum berisi hasil kompilasi frontend (`index.html` & `assets/`). Selalu gunakan file **`examguard-v2.0.0-cpanel.zip`**.

### Langkah 3 — Unggah & Ekstrak di File Manager
1. Buka **File Manager** → masuk ke folder *Document Root* subdomain Anda.
2. Klik **Upload**, pilih `examguard-v2.0.0-cpanel.zip`, lalu klik kanan → **Extract**.
3. Pastikan `index.html`, `manifest.json`, `.htaccess`, folder `assets/`, dan folder `api/` berada **langsung** di folder root subdomain (bukan di dalam subfolder tambahan).
4. Hapus file `.zip` setelah selesai diekstrak.

### Langkah 4 — Login Pertama & Amankan Akun Admin
1. Buka `https://ujian.sekolah.sch.id`.
2. Pada halaman login peserta, **ketuk/klik logo sekolah sebanyak 7 kali cepat** untuk membuka form login Administrator.
3. Login menggunakan akun default, lalu **segera ubah kata sandi** melalui menu **Akun Administrator**:
   - Backend PHP (cPanel): `admin` / `admin123` (Proktor: `proktor` / `proktor`)
   - Backend Node.js (Lokal): `admin` / `admin` (Proktor: `proktor` / `proktor`)

---

## 💻 Jalur B: Jalankan di Komputer Lokal (Node.js + Cloudflared)

Cocok untuk uji coba, pengembang, atau server lab sekolah mandiri.

### Prasyarat
- **Node.js 22 LTS** (v22.12+ — sudah memiliki SQLite bawaan `node:sqlite`, tanpa perlu kompilasi native C++).
- **Git** untuk menyalin kode sumber.

### 1. Instal & Jalankan Server Produksi
```bash
git clone https://github.com/chriz27/examguard.git
cd examguard
npm install
npm run build
npm start
```
*(Di PowerShell Windows, gunakan `npm.cmd install`, `npm.cmd run build`, lalu `npm.cmd start`.)*

Server aktif di **`http://localhost:5173`** (HTTP + WebSocket same-origin di `/ws`).

### 2. Mode Pengembangan (Hot Reload)
```bash
npm run dev
```

### 3. Akses HTTPS dari HP Menggunakan Cloudflared (Gratis)
Karena fitur **GPS, Kamera, dan Google SSO** membutuhkan **HTTPS** pada perangkat HP:
```bash
cloudflared tunnel --url http://localhost:5173
```
Jika perintah di atas mengalami *timeout* (beberapa ISP memblokir protokol QUIC/UDP), gunakan perintah alternatif HTTP/2 + IPv4:
```bash
cloudflared tunnel --protocol http2 --edge-ip-version 4 --url http://localhost:5173
```
Salin tautan `https://xxxx.trycloudflare.com` yang muncul di terminal dan tempelkan di **Pengaturan → Mode Offline & Online** untuk membuat QR Code Portal Siswa.

---

## 🔗 Siapkan Integrasi Google (Forms & Sheets)

Semua fitur Google bersifat opsional — aktifkan sesuai kebutuhan sekolah Anda.

### 1. Google Forms API & Google Sheets API (1 File Service Account JSON)
1. Buka [Google Cloud Console](https://console.cloud.google.com/) → buat atau pilih Project.
2. Masuk ke **APIs & Services → Library**, lalu aktifkan (**Enable**) kedua API ini:
   - **Google Forms API**
   - **Google Sheets API**
3. Masuk ke **IAM & Admin → Service Accounts → + Create Service Account** → beri nama (mis. `examguard-bot`) → **Done**.
4. Klik email Service Account yang baru dibuat → tab **Keys → Add Key → Create new key → JSON** (file `*.json` akan terunduh).
5. Di ExamGuard, buka **Pengaturan → Pengaturan Google → Google API Form & Spreadsheet**:
   - Klik **Upload JSON**, pilih file yang baru diunduh.
   - Klik **Cek Koneksi API Form & Sheets** untuk memastikan keduanya berstatus **Aktif (Enabled)**.
   - Klik **Test Koneksi & Aktifkan**.
6. Salin **Email Bot Service Account** (`...gserviceaccount.com`), lalu **Bagikan (Share)** Google Form (sebagai Kolaborator/Editor) dan Google Spreadsheet Respon (sebagai Editor) ke email bot tersebut.

> [!CAUTION]
> File JSON Service Account berisi **Private Key** rahasia. Jangan pernah mengunggah file ini ke GitHub atau membagikannya kepada pihak lain. ExamGuard menyimpannya secara aman di server dan otomatis menyamarkannya di Penjelajah Database.

### 2. Google OAuth 2.0 (Login SSO) & Google Cloud Fraud Defense
- Panduan langkah demi langkah (termasuk upload file JSON OAuth & file verifikasi domain Fraud Defense) sudah tersedia langsung lewat ikon **`(i)`** di menu **Pengaturan → Pengaturan Google**.

---

## ⚡ Perbarui Aplikasi (1-Klik & Manual ZIP)

ExamGuard v2.0.0 mendukung **3 cara pembaruan yang aman tanpa menimpa database SQLite sekolah (`examguard.db`)**:

### Cara 1 — 1-Klik Pembaruan Otomatis (Direkomendasikan untuk cPanel)
1. Cadangkan data terlebih dahulu melalui menu **Backup & Restore**.
2. Buka menu **Tentang → Pusat Pembaruan Sistem**.
3. Klik **Periksa Pembaruan Sekarang**.
4. Jika versi baru tersedia di GitHub Releases, klik **⚡ Pasang Pembaruan 1-Klik Otomatis**.
5. Server akan mengunduh aset resmi dari GitHub, memverifikasi `manifest.json`, memastikan tidak ada file `.db`/`.sqlite` atau path ilegal, lalu memperbarui berkas aplikasi secara aman.

### Cara 2 — Unggah Paket ZIP Manual
1. Unduh `examguard-v2.0.0-cpanel.zip` dari [GitHub Releases](https://github.com/chriz27/examguard/releases) (atau bangun sendiri secara lokal dengan `npm run build` lalu jalankan `scripts/make_cpanel_zip.ps1`).
2. Di menu **Tentang → Pusat Pembaruan Sistem → Unggah Paket Rilis ZIP Secara Manual**, pilih file ZIP tersebut lalu klik **Verifikasi & Pasang Pembaruan**.

### Cara 3 — Pembaruan Server Node.js / VPS
```bash
git pull origin main
npm install
npm run build
npm start
```

---

## 📦 Panduan Rilis GitHub (Untuk Pengelola Kode)

Repositori ini sudah dilengkapi GitHub Actions (`.github/workflows/build-release.yml`) yang membaca versi secara otomatis dari `package.json`:

1. Pastikan versi di `package.json`, `src/constants/appVersion.js`, `public/manifest.json`, dan `index.html` sudah sesuai (misal `2.0.0`).
2. Push kode ke branch `main`, lalu buat dan push tag versi:
   ```bash
   git add .
   git commit -m "release: ExamGuard v2.0.0"
   git push origin main
   git tag v2.0.0
   git push origin v2.0.0
   ```
3. GitHub Actions akan otomatis:
   - Menjalankan pengujian keamanan & regresi terisolasi.
   - Membangun frontend produksi (`npm run build`).
   - Mengemas **`examguard-v2.0.0-cpanel.zip`** bersih tanpa database lokal maupun file test.
   - Membuat **GitHub Release `v2.0.0`** dan melampirkan `examguard-v2.0.0-cpanel.zip` sehingga langsung terdeteksi oleh fitur **1-Klik Pembaruan** di seluruh instalasi ExamGuard sekolah!

---

## ❓ Tanya Jawab & Solusi Cepat

- **Apakah perlu membuat database MySQL di cPanel?**
  Tidak. ExamGuard menggunakan **SQLite (WAL Mode)** bawaan yang otomatis dibuat saat pertama kali diakses.
- **Saat peserta klik "Kirim" di Google Form muncul dialog konfirmasi email di HP Android?**
  Itu dialog keamanan bawaan Chrome saat Google Form merekam email. ExamGuard v2.0.0 otomatis memberikan **toleransi 15 detik tanpa alarm/pelanggaran** beserta pita tombol **Kembali Layar Penuh (15s)** dan pemulihan layar penuh otomatis setelah peserta menekan **Oke**.
- **Peserta tidak bisa mengirim Google Form (muncul "Coba buka di tab baru")?**
  Pastikan peserta **tidak memakai Mode Samaran (Incognito)** dan **mengizinkan Cookie Pihak Ketiga** di browser HP (atau matikan *Cegah Pelacakan Lintas Situs* di Safari iPhone).
- **Spreadsheet gagal sinkron (HTTP 403) padahal sudah di-Share sebagai Editor?**
  Buka **Pengaturan → Google API Form & Spreadsheet** lalu klik **Cek Koneksi API Form & Sheets**. Pastikan **Google Sheets API** sudah berstatus **Aktif (Enabled)** di Google Cloud Console.
- **Perintah `cloudflared tunnel --url http://localhost:5173` timeout?**
  Gunakan perintah alternatif: `cloudflared tunnel --protocol http2 --edge-ip-version 4 --url http://localhost:5173`.

---

## 📚 Dokumentasi Teknis & Audit
- [Panduan Audit, Keamanan & Uji Beban Tahap 0–7](.agent/panduan-audit-dan-uji.md)
- [Roadmap & Status Integrasi Google Forms & Sheets API](.agent/point-google-api.md)
- [Manifest Rilis & Changelog](public/manifest.json)

## 🤝 Kredit
Dikembangkan oleh **Fandi dari Jawa tech** untuk mendukung penyelenggaraan asesmen digital sekolah yang aman, ringan, dan terjangkau.

[![Saweria](https://img.shields.io/badge/Dukung_Pengembang-Saweria-f59e0b?style=flat-square)](https://saweria.co/chriz27)

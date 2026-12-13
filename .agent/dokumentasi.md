# Skill: Dokumentasi Kode yang Konsisten dan Ramah Pemula

## 1. Tujuan

Gunakan panduan ini untuk membuat atau memperbarui dokumentasi kode agar pengembang, termasuk pemula, dapat:

- Memahami tujuan fitur dan hubungan antarbagian kode.
- Menjalankan proyek serta memverifikasi perubahan.
- Menemukan sumber masalah dan merawat kode dengan aman.
- Mengembangkan fitur atau mengimplementasikan ulang perilaku yang sama berdasarkan kontrak yang jelas.

Dokumentasi harus mengikuti kode yang benar-benar ada. Jangan mengarang perilaku, nama fungsi, endpoint, konfigurasi, atau hasil pengujian.

## 2. Kapan Digunakan

Terapkan saat diminta mendokumentasikan proyek, modul, fungsi, komponen, API, skema data, atau alur fitur. Terapkan juga ketika perubahan kode membuat dokumentasi lama tidak lagi sesuai.

Jika permintaan hanya mencakup satu fitur, fokus pada fitur tersebut beserta dependensi langsungnya. Jangan memperluas pekerjaan menjadi dokumentasi seluruh proyek tanpa kebutuhan.

## 3. Aturan Utama

1. **Gunakan bahasa Indonesia yang sederhana.** Pertahankan nama identifier, route, field, dan perintah sesuai kode aslinya.
2. **Jelaskan tujuan sebelum detail.** Mulai dari masalah yang diselesaikan, lalu alur, kontrak, dan cara verifikasi.
3. **Jelaskan alasan keputusan.** Komentar dan dokumentasi harus membantu pembaca memahami batasan atau alasan, bukan sekadar mengulang sintaks.
4. **Gunakan istilah yang konsisten.** Sebut satu konsep dengan satu istilah. Jelaskan singkatan atau istilah teknis pada kemunculan pertama.
5. **Gunakan bukti dari kode.** Periksa implementasi, pemanggil, konfigurasi, dan pengujian yang relevan sebelum menyimpulkan perilaku.
6. **Pisahkan fakta dan ketidakpastian.** Tandai informasi yang belum diketahui sebagai `Perlu konfirmasi`, dan perilaku yang belum diuji sebagai `Belum diverifikasi`.
7. **Jaga lingkup perubahan.** Permintaan dokumentasi tidak otomatis mengizinkan perubahan logika, refaktor, dependensi, atau format seluruh file.
8. **Lindungi data sensitif.** Contoh memakai data sintetis; jangan menyalin token, password, private key, isi service account, atau data peserta nyata.
9. **Utamakan satu sumber penjelasan.** Dokumentasikan konsep bersama di satu tempat lalu tautkan dari dokumen lain agar penjelasan tidak saling bertentangan.
10. **Hindari dokumentasi berlebihan.** Jelaskan bagian yang membantu memahami dan merawat kode; jangan memberi komentar pada setiap baris.

## 4. Alur Kerja

### Langkah 1 — Tentukan cakupan dan pembaca

- Identifikasi fitur atau file yang diminta dan kebutuhan pembacanya.
- Jika tidak disebutkan, anggap pembaca adalah pengembang baru yang memahami dasar pemrograman tetapi belum mengenal proyek.
- Baca instruksi repositori dan dokumentasi yang sudah tersedia.
- Periksa perubahan lokal agar tidak menimpa pekerjaan yang sedang berlangsung.
- Pilih dokumen yang sudah ada untuk diperbarui sebelum membuat dokumen baru.

### Langkah 2 — Telusuri kode yang relevan

Cari dan baca seperlunya:

- Titik masuk: halaman, komponen, route, fungsi publik, atau perintah.
- Pemanggil dan dependensi langsung.
- Validasi input, otorisasi, pengolahan data, dan penanganan kegagalan.
- Penyimpanan data, konfigurasi, integrasi eksternal, dan pengujian terkait.

Catat alur dari tindakan pengguna atau request hingga hasil dan perubahan data. Jangan menyimpulkan perilaku hanya dari nama fungsi atau komentar lama.

### Langkah 3 — Susun peta singkat

Sebelum menulis detail, tentukan:

- Tujuan dan tanggung jawab modul.
- Lokasi implementasi utama.
- Input, output, dependensi, dan efek samping.
- Alur normal, kondisi khusus, dan kegagalan penting.
- Cara menjalankan atau memverifikasi perilaku.

Untuk alur sederhana, gunakan daftar bernomor. Gunakan diagram hanya jika hubungan antarbagian sulit dipahami lewat teks.

### Langkah 4 — Tulis pada tempat yang tepat

| Jenis informasi | Tempat yang disarankan |
| --- | --- |
| Gambaran proyek, prasyarat, cara mulai | README yang sudah tersedia |
| Alur fitur, kontrak API, dan panduan pengembangan | Dokumen Markdown sesuai struktur repositori |
| Kontrak fungsi publik atau fungsi yang rumit | JSDoc, PHPDoc, atau format bawaan bahasa |
| Alasan keputusan atau kondisi khusus lokal | Komentar dekat kode terkait |
| Nama konfigurasi dan contoh nilai aman | Dokumentasi konfigurasi atau file contoh yang sudah tersedia |

Ikuti konvensi folder dan nama file proyek. Jangan memindahkan dokumen atau membuat hierarki baru jika pembaruan pada dokumen yang ada sudah cukup.

### Langkah 5 — Periksa dan laporkan

- Cocokkan nama file, fungsi, endpoint, field, dan konfigurasi dengan implementasi.
- Pastikan tautan relatif dan referensi file menunjuk ke lokasi yang benar.
- Periksa prasyarat, direktori kerja, dan sintaks setiap perintah contoh.
- Tinjau diff untuk memastikan perubahan tetap sesuai cakupan.
- Lakukan verifikasi sesuai jenis perubahan pada Bagian 9.
- Laporkan dokumen yang dibuat atau diperbarui, cakupannya, serta hal yang belum diverifikasi.

## 5. Struktur Dokumen Modul atau Fitur

Gunakan kerangka berikut. Hapus bagian yang tidak relevan; jangan mengisi bagian hanya untuk memenuhi template.

```markdown
# Nama Modul atau Fitur

## Tujuan
Masalah yang diselesaikan, pengguna fitur, dan batas tanggung jawabnya.

## Prasyarat
Pengetahuan dasar, konfigurasi, atau layanan yang diperlukan.

## Lokasi Kode
Tautan relatif ke file utama beserta tanggung jawab singkat masing-masing.

## Istilah
Istilah khusus dan artinya, jika diperlukan.

## Alur Kerja
1. Pemicu awal dari pengguna atau sistem.
2. Validasi dan proses utama.
3. Hasil, perubahan data, atau respons kegagalan.

## Kontrak Input dan Output
Tipe, field wajib/opsional, nilai default, dan contoh minimal.

## Data dan Efek Samping
Data yang dibaca atau ditulis, transaksi, serta panggilan layanan eksternal.

## Kondisi Khusus dan Kegagalan
Pemicu, perilaku sistem, dan tindakan penanganan yang didukung.

## Cara Menggunakan
Contoh minimal dengan data sintetis dan hasil yang diharapkan.

## Cara Memverifikasi
Prasyarat, perintah atau langkah uji, dan indikator keberhasilan.
Pisahkan hasil yang diharapkan dari hasil yang benar-benar diamati.

## Panduan Pengembangan
Bagian yang perlu disesuaikan, aturan yang harus dipertahankan,
dan file terkait yang perlu diperiksa ketika perilaku berubah.

## Batasan dan Informasi yang Belum Diketahui
Batasan terkonfirmasi serta hal yang masih perlu konfirmasi.
```

## 6. Standar Komentar dan Dokumentasi Fungsi

Tambahkan dokumentasi pada fungsi publik atau fungsi yang memiliki kontrak, efek samping, atau kondisi khusus yang tidak terlihat jelas dari nama dan tipenya.

Jika relevan, jelaskan:

- Tujuan fungsi dalam satu kalimat.
- Parameter: tipe, makna, format, serta apakah wajib atau opsional.
- Nilai kembalian, termasuk hasil asinkron atau kemungkinan nilai kosong.
- Kegagalan: exception atau bentuk hasil gagal yang benar-benar digunakan.
- Efek samping: perubahan state, database, file, atau request jaringan.
- Ketentuan penting: satuan waktu, zona waktu, idempotensi, atau batas transaksi.

Gunakan JSDoc/PHPDoc sesuai bahasa dan kebiasaan proyek. Untuk kode yang sudah memiliki tipe eksplisit, hindari menyalin tipe tersebut ke komentar tanpa tambahan makna.

**Contoh ilustratif, bukan deskripsi fungsi yang dipastikan ada di proyek:**

```js
/**
 * Mengubah durasi dalam detik menjadi teks menit dan detik.
 * @param {number} totalSeconds - Bilangan bulat nonnegatif dalam satuan detik.
 * @returns {string} Durasi berformat MM:SS; menit dapat melebihi dua digit.
 * @throws {RangeError} Jika input bukan bilangan bulat nonnegatif.
 */
function formatDuration(totalSeconds) {
  if (!Number.isInteger(totalSeconds) || totalSeconds < 0) {
    throw new RangeError('Durasi harus berupa bilangan bulat nonnegatif.');
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
```

Komentar lokal harus menjelaskan alasan yang telah dipastikan. Misalnya, jelaskan bahwa identifier dipertahankan sebagai teks untuk menjaga angka nol di depan jika aturan tersebut memang diterapkan oleh kode.

Hindari komentar seperti `// Menambah satu` untuk `count += 1`, blok komentar mati, dan klaim tanpa bukti seperti “pasti aman” atau “mendukung semua kondisi”.

## 7. Standar Dokumentasi API, Data, dan Antarmuka

### API

Untuk setiap endpoint yang dibahas, tuliskan:

- Metode HTTP, path, tujuan, dan hak akses.
- Parameter path/query serta body: tipe, kewajiban, dan batas validasi.
- Contoh request dan respons dengan data sintetis.
- Status HTTP dan bentuk error berdasarkan implementasi.
- Efek samping, aturan retry, serta idempotensi bila relevan.

Bedakan kontrak yang memang sama dan perilaku yang berbeda antarruntime. Jangan menyatakan semua backend setara tanpa pemeriksaan.

### Data

Untuk tabel atau struktur yang dibahas, tuliskan field penting, tipe, arti, nilai default, relasi, batas keunikan, serta aturan penghapusan atau reset jika ada. Jelaskan format identifier, satuan waktu, dan zona waktu jika memengaruhi perilaku.

Jangan menyalin seluruh skema jika yang diperlukan hanya penjelasan beberapa field. Tautkan ke definisi skema sebagai sumber detail.

### Komponen antarmuka

Jelaskan tanggung jawab komponen, props penting, sumber state, event/callback, dan interaksi dengan layanan. Sertakan kondisi loading, kosong, gagal, dan pembatasan berdasarkan peran bila diterapkan.

## 8. Penerapan pada ExamGuard

Saat mendokumentasikan fitur ExamGuard, telusuri jalur yang relevan dari frontend hingga backend dan penyimpanan. Lokasi awal yang dapat diperiksa meliputi:

- `src/`: halaman, komponen, dan layanan frontend.
- `src/services/dbService.js`: layanan akses data dari frontend.
- `server/db.cjs`: implementasi penyimpanan pada backend Node.js.
- `vite.config.js`: konfigurasi pengembangan dan middleware terkait.
- `server/production.cjs`: server produksi Node.js.
- `api/index.php` dan `public/api/index.php`: implementasi atau salinan backend PHP.

Daftar ini adalah titik awal penelusuran. Verifikasi keberadaan dan tanggung jawab setiap file saat skill dijalankan; jangan menganggap semua fitur melewati semua file tersebut.

Untuk fitur yang tersedia pada beberapa jalur backend, catat lokasi implementasinya dan perbedaan yang ditemukan. Jika ada ketidaksesuaian, laporkan secara jelas tanpa mengubah logika hanya demi menyamakan dokumentasi.

Untuk instruksi pengujian proyek, periksa `.agent/panduan-audit-dan-uji.md` dan skrip aktual. Jangan menyalin jumlah pengujian, versi, atau klaim kelulusan lama sebagai hasil verifikasi terbaru.

## 9. Verifikasi Sesuai Perubahan

- **Markdown saja:** tinjau isi, format, tautan, contoh, dan kesesuaiannya dengan kode. Tidak perlu menjalankan seluruh suite aplikasi.
- **Komentar dalam kode:** pastikan komentar tidak merusak sintaks; perhatikan anotasi yang dibaca compiler, linter, atau alat build. Jalankan pemeriksaan yang relevan jika diperlukan.
- **Perintah contoh:** verifikasi terhadap konfigurasi dan skrip yang tersedia. Jalankan jika aman dan diperlukan; jika belum dijalankan, nyatakan demikian.
- **Langkah yang mengubah data atau memanggil layanan eksternal:** jelaskan efeknya dan gunakan lingkungan uji terisolasi sesuai panduan proyek. Jangan menjalankannya hanya untuk memvalidasi teks dokumentasi.

Jangan menyatakan build, pengujian, atau contoh berhasil apabila belum dijalankan dan hasilnya belum diamati.

## 10. Checklist Selesai

- [ ] Tujuan dan batas tanggung jawab dapat dipahami pengembang baru.
- [ ] Istilah teknis dijelaskan dan digunakan secara konsisten.
- [ ] Penjelasan sesuai implementasi yang diperiksa.
- [ ] Input, output, efek samping, dan kegagalan penting tercakup sesuai kebutuhan.
- [ ] Contoh minimal memakai data sintetis tanpa rahasia.
- [ ] Nama file, identifier, tautan, dan perintah sudah diperiksa.
- [ ] Cara verifikasi membedakan harapan dari hasil aktual.
- [ ] Panduan pengembangan menjelaskan aturan yang perlu dipertahankan.
- [ ] Penjelasan bersama ditautkan agar tidak diduplikasi.
- [ ] Tidak ada perubahan logika di luar permintaan.
- [ ] Ketidakpastian dan verifikasi yang belum dilakukan dinyatakan dengan jelas.

## 11. Contoh Instruksi Penggunaan

> Gunakan `.agent/dokumentasi.md` sebagai panduan untuk mendokumentasikan [nama fitur atau lokasi file]. Baca implementasi dan dependensi yang relevan, lalu perbarui dokumentasi yang sudah ada atau buat dokumen pada lokasi yang sesuai. Gunakan bahasa Indonesia sederhana, jelaskan alur, kontrak, dan cara verifikasi yang diperlukan, serta tandai hal yang belum diketahui. Pertahankan lingkup perubahan pada dokumentasi.

# Uji otomatis RaporKilat SD

Uji ini menjalankan kode server (`backend/`) di Node.js memakai emulator Google Apps Script (`emu.js`),
dengan data contoh lengkap (6 kelas, 156 siswa). Tidak perlu akun Google dan tidak menyentuh data sekolah.

| Berkas | Isi |
| --- | --- |
| `semua.js` | Menjalankan semuanya dan menulis ringkasan. Dipakai GitHub Actions. |
| `test.js` | Uji dasar: masuk, sesi, nilai, rapor, persetujuan, portal orang tua (sejak v1.7.0). |
| `test18.js` | Antrean simpan, deskripsi 1–3 TP, rapor beku, pemutakhiran dari v1.6/v1.7. |
| `test19.js` | Pemantauan galat, laporan harian, cek ekskul, pemutakhiran dari v1.8. |
| `test110.js` | Satu sumber rumus, remedial, catatan formatif, bobot, mapel per tingkat, label kokurikuler, pemutakhiran dari v1.9. |
| `test111.js` | Aturan remedial di leger & rapor, buku induk, surat pindah, ekspor e-Rapor, privasi & retensi, isi PDF teks, pemutakhiran dari v1.10. |
| `test114.js` | Superadmin (masuk, sesi, batas kelola akun, token Fonnte), demo superadmin, blast WA ber-batch & batas per peran, matriks notifikasi, antrean & percobaan ulang, CRM kontak (sinkron, tag, opt-out, gabung duplikat, interaksi), pemutakhiran dari v1.13. |
| `test115.js` | Kokurikuler: Daftar Tema (contoh, fase, hapus yang dipakai), kegiatan kelas & lintas kelas, kelompok + koordinator, hak nilai koordinator/wali/operator, kunci rapor, data besar, isi rapor & PDF, pemutakhiran dari v1.14. |
| `test116.js` | Tampilan rapor: kelompok & urutan mapel per tingkat (agama, KKA, mulok), kunci saat rapor diajukan, unggah gambar (validasi, ukuran, kolom lanjutan), hak akses TTD & stempel, rapor beku memakai TTD saat disetujui, portal orang tua, pengaturan cetak, jenis ekskul, PDF, pemutakhiran dari v1.14 & v1.15. |
| `test117.js` | Lupa sandi: permintaan reset (jawaban sama untuk email tak terdaftar, satu per akun, batas per jam), hak akses operator & superadmin, kapan permintaan hilang. |
| `test118.js` | Jawaban ikutan saat masuk/menyimpan (isi sama dengan bacaan terpisah, hak akses, aksi tulis & publik ditolak), jumlah panggilan cache, versi terbaru di dalam kunci. |
| `ui18.js` … `ui111.js` | Uji tampilan di Chromium (Playwright): aplikasi asli + server emulator. |
| `ui112.js` | Semua halaman tiap peran di HP 320 px, HP 375 px & komputer: tanpa gulir samping, tabel jadi kartu di HP, kolom nama grid nilai ramping. |
| `ui114.js` | Halaman Pesan, Kontak & Superadmin di HP 320/375 px & komputer, masuk superadmin, tur demo superadmin, alur blast guru, detail kontak, antrean kepala sekolah. |
| `ui115.js` | Halaman Data Kokurikuler (tema, kegiatan, kelompok), penilaian koordinator di HP, Kokurikuler Kelas wali, tabel kokurikuler di lembar rapor. |
| `ui116.js` | Halaman Tampilan Rapor (3 tab) di HP 320/375 px & komputer, ubah urutan & kelompok, unggah logo/TTD/stempel dengan buang latar putih, tata letak cetak + pratinjau & PDF contoh, TTD di rapor wali & portal orang tua, jenis ekskul. |
| `ui1162.js` | Data tidak hilang atau tertukar: absensi diketik cepat, antrean simpan setelah muat ulang & ganti akun, impor nilai dengan sel kosong, impor siswa (NIS/NISN), perubahan belum disimpan (TP, Rombel & Pengampu, Tampilan Rapor), pencarian di grid nilai, pilih semua di Persetujuan, keputusan di portal orang tua. |
| `ui117.js` | Semua ikon yang tampil ada di daftar font (semua halaman & peran), tombol Mode Demo & Pasang aplikasi tidak menutupi halaman masuk (320–1366 px), lupa sandi dari halaman masuk sampai operator mereset, dan server versi lama. |
| `ui1171.js` | Review & Persetujuan: di HP/tablet panel inspeksi terbuka sebagai jendela (setujui, kembalikan, uji petik, batal), di komputer tetap panel samping dan tombol Review tidak terpotong; tulisan "Mata pelajaran yang Anda ajar" di beranda guru. |
| `ui118.js` | Kecepatan dengan jeda jaringan buatan: masuk, Review, setujui, simpan siswa, dan kembali ke menu tidak menunggu lebih dari satu permintaan; rapor yang diajukan ulang tidak memakai isi lama; server versi lama; tombol Pasang aplikasi di header (320–1366 px, iPhone/Android). |
| `lama/` | Kode server versi lama, untuk menguji pemasangan versi baru di atas database lama. |

Menjalankan sendiri (perlu Node.js 20 atau lebih baru):

```bash
node build.js --cek          # app.min.js & backend/Hitung.gs sudah mutakhir?
node uji/semua.js            # semua uji backend (±1 menit)
npm install --no-save playwright@1.63.0 && npx playwright install chromium
node uji/semua.js --ui       # ditambah uji tampilan
```

Satu berkas saja: `node uji/test111.js`. Tangkapan layar uji tampilan disimpan di folder sementara sistem
(atau di `HASIL_UJI` bila diisi).

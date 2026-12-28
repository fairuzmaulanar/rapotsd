# RaporKilat SD — Frontend (PWA)

Rapor digital SD Kurikulum Merdeka: grid nilai TP & LM bergaya Excel dengan simpan otomatis,
nilai sumatif STS/SAS, deskripsi capaian otomatis, kokurikuler 8 dimensi profil lulusan,
alur ajukan → setujui → kunci, cetak rapor A4/F4 dengan QR verifikasi, portal orang tua, buku induk, dan ekspor e-Rapor.

- **Frontend**: HTML/CSS/JavaScript murni (tanpa build), dihosting di GitHub Pages, bisa dipasang sebagai aplikasi (PWA).
- **Backend**: Google Apps Script sebagai REST API JSON + Google Sheets sebagai database. Salinan kodenya ada di folder `backend/` (dipasang di Apps Script, bukan dijalankan dari GitHub). Tidak ada rahasia di dalamnya.
- **Administrasi** (sejak v1.11.0): PDF rapor berbasis teks, buku induk, surat keterangan pindah, ekspor nilai untuk e-Rapor, halaman privasi & retensi data kontak orang tua.
- **Tampilan rapi di HP & komputer** (v1.12.0–v1.13.0): tidak ada halaman yang melebar ke samping di HP, tabel daftar berubah jadi kartu di layar sempit, tombol panjang tidak terpotong, grid nilai menampilkan lebih banyak kolom nilai di HP, diuji sampai layar 320 px.
- **Komunikasi WhatsApp & CRM** (v1.14.0): menu **Pesan & Blast WA** dan **Kontak** untuk operator, kepala sekolah, dan guru (sesuai hak masing-masing). Pesan masuk antrean dan dikirim bertahap lewat Fonnte (batch 10/20/50, jeda acak), notifikasi otomatis per kejadian, cek nomor WA, tag, opt-out, catatan interaksi.
- **Superadmin** (v1.14.0): akun di atas operator dengan halaman masuk sendiri (`#/masuk-superadmin`). Mengelola akun operator, token Fonnte (disimpan di Script Properties, tampil tersamar), saklar & templat notifikasi, siapa yang boleh blast, dan pemicu antrean.
- **Kokurikuler lengkap** (v1.15.0): menu **Data Kokurikuler** untuk operator berisi **Daftar Tema** (7 contoh tema siap pakai, bisa ditambah/diubah, per fase A/B/C), **kegiatan lintas kelas** dalam satu fase, dan **kelompok** dengan guru **koordinator** yang menilai anggotanya lewat menu **Kokurikuler Kelompok**. Wali kelas tetap bisa membuat kegiatan per kelas (menu **Kokurikuler Kelas**) dan menulis catatan untuk siswanya. Rapor menampilkan tabel kokurikuler berisi nama kegiatan, tema, dimensi profil lulusan, dan deskripsi capaian. Data lama otomatis ditautkan saat `setupAppEnvironment()` dijalankan.
- **Lebih cepat & tombol pasang di header** (v1.18.0): panel **Review** kepala sekolah disiapkan lebih dulu di latar sehingga langsung tampil, halaman yang pernah dibuka tampil seketika lalu diperbarui di latar, dan masuk atau menyimpan cukup satu kali menunggu server (perlu kode server 1.18.0). Tombol **Pasang aplikasi** ada di header semua menu, dengan panduan untuk iPhone.
- **Review rapor di HP** (v1.17.1): di HP dan tablet, tombol **Review** kepala sekolah membuka panel inspeksi sebagai jendela dengan tombol setujui/kembalikan yang selalu terlihat (sebelumnya panel berada di bawah daftar). Beranda guru memakai tulisan **Mata pelajaran yang Anda ajar**. Ikon di kartu angka dan judul menu, yang sempat tampil sebagai tulisan di v1.17.0, kembali normal.
- **Lupa sandi & halaman masuk lebih ringan** (v1.17.0): guru yang lupa sandi mengirim permintaan dari halaman masuk, dan operator meresetnya di menu **Pengguna & Peran**. Font ikon hanya memuat ikon yang dipakai (±1,1 MB menjadi ±50 KB). Di HP, tombol **Mode Demo** dan **Pasang aplikasi** tidak lagi menutupi kartu masuk.
- **Peringatan belum disimpan** (v1.16.3): halaman **Rombel & Pengampu** dan **Tampilan Rapor** bertanya dulu sebelum perubahan yang belum disimpan dibuang, dan menyebut bagian mana yang belum disimpan.
- **Perbaikan data** (v1.16.2): absensi yang diketik cepat tersimpan semua; antrean simpan terikat pada pemiliknya (tidak terkirim dengan akun lain di komputer bersama) dan selalu mengirim nilai terakhir; impor nilai tidak menghapus nilai bila sel di file kosong; impor siswa tidak lagi mengisi NIS dengan NISN; TP yang belum disimpan ditanyakan dulu sebelum pindah halaman; hasil pencarian di grid nilai tetap tersaring saat mengisi.
- **Halaman depan & masuk baru** (v1.16.1): latar gedung sekolah (ilustrasi bawaan atau foto sekolah sendiri), kartu kaca, tab Guru & Staf / Orang Tua, dan panel **Mode Demo** di samping.
- **Tampilan rapor seperti e-Rapor** (v1.16.0): menu **Tampilan Rapor** untuk operator. Mapel di rapor dikelompokkan (Mata Pelajaran Wajib, Pilihan, Muatan Lokal; nama dan jumlah kelompok bisa diubah) dan diurutkan **per tingkat kelas**. Operator mengunggah **logo sekolah, logo daerah, gambar kop, tanda tangan kepala sekolah, dan stempel** (diperkecil dan dibuang latar putihnya di HP/komputer sebelum dikirim). TTD dan stempel hanya tercetak pada rapor yang sudah disetujui. Pengaturan cetak: margin, posisi TTD kepala sekolah (sebaris atau di tengah bawah), isi TTD, nama wali kelas, subjudul kelompok, jenis kop, nomor halaman pertama PDF. Ekstrakurikuler punya **jenis** (Pramuka, Olahraga, Seni, dll.) yang ikut ke rapor dan ekspor e-Rapor.
- **Uji otomatis** (sejak v1.10.0): `uji/` + GitHub Actions (`.github/workflows/uji.yml`). Setiap perubahan yang diunggah diuji otomatis; hasilnya tanda ✓/✗ di samping commit.

Panduan lengkap: **[PANDUAN-INSTALASI.md](PANDUAN-INSTALASI.md)**

## Konfigurasi
Satu-satunya pengaturan ada di `js/config.js`:
```js
window.CONFIG = { GAS_URL: 'https://script.google.com/macros/s/ID_DEPLOYMENT/exec' };
```
Jangan menaruh sandi, token, atau API key di repository ini — semua rahasia tersimpan di Script Properties backend.

## Struktur
```
index.html          kerangka aplikasi
manifest.json       identitas PWA
sw.js               service worker (cache berkas aplikasi; data API tidak di-cache di sini)
css/app.css         sistem desain & tampilan cetak
js/config.js        URL backend
js/app.min.js       SEMUA JavaScript aplikasi digabung & diperkecil (hasil `node build.js`) — inilah yang dimuat browser
build.js            penggabung file js/*.js → js/app.min.js
js/core.js          state, lapisan API (SWR, batch, antrean simpan offline), router, komponen UI
js/hitung-inti.js   SATU-SATUNYA sumber rumus NA, remedial & deskripsi (disalin apa adanya ke backend/Hitung.gs oleh build.js)
js/hitung.js        pembungkus rumus untuk tampilan
js/grid.js          komponen grid nilai bergaya spreadsheet
js/cetak.js         lembar rapor, leger, QR verifikasi
js/pages-*.js       halaman publik, guru, wali kelas, kepala sekolah, operator, orang tua
js/pages-koku.js    Data Kokurikuler (tema, kegiatan lintas kelas, kelompok) & penilaian koordinator kelompok
js/pages-tampilan.js  Tampilan Rapor: kelompok & urutan mapel per tingkat, logo/TTD/stempel, tata letak cetak (v1.16.0)
js/pages-arsip.js   buku induk, surat keterangan pindah, ekspor e-Rapor (.xlsx)
js/pdf-rapor.js     PDF berbasis teks (pdf-lib): rapor per siswa / ZIP sekelas, buku induk, surat
js/xlsx-lite.js     impor/ekspor .xlsx (dimuat saat diperlukan)
js/vendor/          JSZip, pdf-lib & pembuat QR (MIT) — tanpa CDN, dimuat saat diperlukan (lihat LISENSI.txt)
icons/              ikon aplikasi
backend/            kode Google Apps Script (dipecah per bagian; URUTAN.txt dipakai uji)
uji/                uji otomatis: emulator Apps Script, uji backend, uji tampilan (Playwright), uji/lama = kode versi lama untuk uji pemutakhiran
.github/workflows/  GitHub Actions: menjalankan uji/ setiap ada perubahan
```

## Memperbarui
Setelah mengubah file di `js/` (kecuali `config.js`), gabungkan ulang dulu (perlu Node.js):
```bash
node build.js          # js/app.min.js + salin rumus ke backend/Hitung.gs + daftar ikon di index.html
node uji/semua.js      # (disarankan) uji backend; tambahkan --ui untuk uji tampilan
git add .
git commit -m "Pembaruan"
git push
```
Naikkan `VERSI` di `sw.js` setiap merilis perubahan berkas `js/` atau `css/`.
Rumus nilai hanya diubah di `js/hitung-inti.js`. Uji otomatis gagal bila `backend/Hitung.gs` tidak sama persis atau `js/app.min.js` belum dibangun ulang.

## Standar web modern (v1.5)
Mengikuti panduan *Modern Web Guidance* dari tim Chrome:
- **Jendela modal** memakai `<dialog>` bawaan (`showModal()`): halaman di belakang otomatis tidak bisa disentuh, Esc/gestur kembali menutup, fokus kembali ke tombol pembuka. Pesan yang muncul saat jendela terbuka tampil **di dalam** jendela.
- **Notifikasi (toast)** di lapisan teratas (`popover`), punya tombol tutup; pesan galat tidak hilang sendiri. Pembaca layar diberi tahu lewat `ariaNotify()` / satu wilayah live.
- **Menu di HP** berperilaku sebagai dialog modal (fokus terkunci di menu, Esc menutup).
- **Tab** (Leger & Rapor, portal orang tua, detail rombel) memakai pola ARIA tabs + panah kiri/kanan.
- **Formulir masuk**: isian salah ditandai `aria-invalid` dan fokus langsung ke isian tersebut.
- **Ukuran teks** mengikuti pengaturan HP/OS (`<meta name="text-scale">`, ukuran huruf dalam `rem`).
- **Trusted Types**: semua penulisan HTML lewat kebijakan `raporkilat` di `js/core.js`. Saat menambah kode, render HTML **hanya** dengan `` mount(el, html`...`) `` — jangan `el.innerHTML = '...'` (akan ditolak browser).

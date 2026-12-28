# Panduan Instalasi RaporKilat SD

Aplikasi rapor digital SD Kurikulum Merdeka. Terdiri dari **dua bagian terpisah**:

| Bagian | Isi | Dipasang di |
|---|---|---|
| **Backend** (server & database) | 16 file `.gs` + `appsscript.json` di folder [`backend/`](backend/) | Google Apps Script + Google Sheets (akun Google sekolah) |
| **Frontend** (tampilan aplikasi) | isi ZIP `raporkilat-frontend.zip` | GitHub Pages (gratis) |

Urutan pemasangan: **Backend dulu** (untuk mendapatkan URL server), lalu **Frontend**.

Waktu yang dibutuhkan: ±30–45 menit untuk pertama kali.

---

## BAGIAN A — Memasang backend (Google Apps Script)

> Gunakan **akun Google milik sekolah** (bukan akun pribadi guru). Database rapor akan tersimpan di Google Drive akun ini.

### A1. Buat proyek Apps Script
1. Buka **https://script.google.com** → klik **Proyek baru** (New project).
2. Klik judul "Proyek tanpa judul" di kiri atas → ganti menjadi `RaporKilat SD Backend`.
3. Klik ikon roda gigi **Setelan Proyek** (Project Settings) di menu kiri → centang **"Tampilkan file manifes appsscript.json di editor"**.

### A2. Buat file kode
Kode server terdiri dari **16 file** di folder [`backend/`](backend/). Buat file dengan nama yang sama di Apps Script, satu per satu.
Untuk menyalin isi file di GitHub: buka filenya → klik ikon **Copy raw file** di kanan atas kode.

1. Kembali ke **Editor** (ikon `< >`).
2. Klik file yang sudah ada, **`Kode.gs`** → hapus semua isinya → tempel isi `backend/Kode.gs`. Bila namanya `Code.gs`, ganti dulu menjadi `Kode`.
3. Buat 15 file lainnya. Untuk tiap file: klik **+** di samping tulisan *File* → **Skrip** → ketik namanya **tanpa** `.gs` (mis. `Setup`) → Enter → hapus isi bawaannya → tempel isi file yang namanya sama.

   | File | Isi |
   |---|---|
   | `Setup` | Pemasangan awal, akun operator pertama |
   | `Inti` | Nomor versi, sesi masuk, keamanan |
   | `Db` | Baca/tulis Google Sheets |
   | `Hitung` | Rumus nilai & deskripsi |
   | `Master` | Pengguna, siswa, rombel, mapel, pengaturan |
   | `Nilai` | Buku nilai |
   | `Rapor` | Leger, rapor, persetujuan, portal orang tua |
   | `Kokurikuler` | Tema, kegiatan, kelompok kokurikuler |
   | `TampilanRapor` | Urutan mapel, logo, TTD, stempel |
   | `Migrasi` | Impor dari file lama |
   | `Notif` | Notifikasi & cadangan |
   | `Arsip` | Buku induk & surat pindah |
   | `Pesan` | Antrean WhatsApp, blast, kontak |
   | `Superadmin` | Akun superadmin |
   | `Dummy` | Data contoh untuk demo |

4. Klik file **`appsscript.json`** → hapus semua isinya → tempel isi `backend/appsscript.json`.
5. *(Opsional)* Di bagian atas **`Setup.gs`**, cari baris `var EMAIL_OPERATOR_AWAL = '';` dan isi email operator sekolah, misalnya `'operator@sdn1contoh.sch.id'`. Jika dikosongkan, akun operator pertama memakai email `operator@sekolah.id`.
6. Tekan **Ctrl+S** untuk menyimpan. Periksa daftar di kiri: harus ada 16 file `.gs` dan `appsscript.json`. Urutannya tidak berpengaruh.

> Satu file hanya untuk satu isi. Bila kode yang sama tertempel di dua file, Apps Script bisa memakai kode yang lama.

### A3. Jalankan setup (sekali saja)
1. Buka file **`Setup.gs`**. Di bilah atas editor, pilih fungsi **`setupAppEnvironment`** → klik **Jalankan** (Run).
2. Muncul permintaan izin → **Tinjau izin** → pilih akun sekolah → jika muncul "Google belum memverifikasi aplikasi ini", klik **Lanjutan** → **Buka RaporKilat SD Backend (tidak aman)** → **Izinkan**.
   *Aplikasi hanya meminta izin mengelola Google Spreadsheet — tidak meminta akses Gmail atau Drive lain.*
3. Buka **Log eksekusi** di bagian bawah. **Catat dua hal ini sekarang** (hanya tampil sekali):
   - 🔐 **AKSES DARURAT** — `email: darurat | sandi: ...` → simpan di tempat aman (untuk keadaan darurat bila operator lupa sandi).
   - 👤 **AKUN OPERATOR PERTAMA** — `email: ... | sandi: ...` → dipakai untuk masuk pertama kali.
4. Log juga menampilkan alamat spreadsheet **"🗃️ Database — RaporKilat SD"** yang dibuat otomatis di Google Drive.

> **Setup aman diulang.** Menjalankan `setupAppEnvironment` lagi tidak menghapus data dan tidak mengganti sandi.

> **Fungsi tidak ada di daftar?** Daftar fungsi hanya menampilkan isi file yang sedang dibuka. Buka dulu file yang memuatnya:
> `Setup.gs` untuk `setupAppEnvironment`, `isiDataDemo`, `resetAksesDarurat`, `bersihkanCache`;
> `Dummy.gs` untuk `isiDataDummy`, `aktifkanModeDemo`; `Superadmin.gs` untuk `resetSandiSuperadmin`.

### A4. (Opsional) Isi data demo untuk mencoba
Jalankan fungsi **`isiDataDemo`**. Log akan menampilkan sandi akun demo (`kepsek@demo.sch.id`, `wali4@demo.sch.id`, `wali5@demo.sch.id`, `pjok@demo.sch.id`, `pai@demo.sch.id`).
Untuk pemakaian sungguhan, sebaiknya **buat proyek Apps Script terpisah** tanpa data demo, atau nonaktifkan akun demo di menu *Pengguna & Peran*.

### A5. Deploy sebagai Web App
1. Klik tombol biru **Terapkan** (Deploy) → **Deployment baru** (New deployment).
2. Klik ikon roda gigi di samping "Pilih jenis" → pilih **Aplikasi web** (Web app).
3. Isi:
   - **Deskripsi**: `Versi 1`
   - **Jalankan sebagai** (Execute as): **Saya** (email Anda)
   - **Yang memiliki akses** (Who has access): **Siapa saja** (Anyone)
4. Klik **Terapkan** → salin **URL aplikasi web** yang berakhiran **`/exec`**.

**Uji URL:** buka `URL-ANDA/exec?action=ping` di browser. Harus tampil teks seperti
`{"success":true,"data":{"pong":true,...}}`. Jika muncul halaman login Google, ulangi A5 dan pastikan aksesnya **Siapa saja**.

> "Siapa saja" aman: setiap permintaan data tetap wajib membawa token sesi yang ditandatangani server. Tanpa login, server hanya melayani proses masuk, `ping`, verifikasi QR, dan nama sekolah.

---

## BAGIAN B — Memasang frontend di GitHub Pages

### B1. Siapkan folder
1. Unduh **`raporkilat-frontend.zip`** → klik kanan → **Extract All / Ekstrak Semua**.
2. Hasilnya folder **`raporkilat-frontend`**. Buka folder itu — Anda **harus langsung melihat** `index.html`, folder `css`, `js`, `icons`, serta `manifest.json` dan `sw.js`.

```
raporkilat-frontend\      ← INI folder proyek (tempat git init)
├── index.html
├── manifest.json
├── sw.js
├── README.md
├── PANDUAN-INSTALASI.md
├── css\app.css
├── icons\ (3 ikon)
└── js\ (config.js, core.js, … , vendor\)
```

> ⚠️ Jika setelah dibuka yang terlihat justru **satu folder lagi** bernama `raporkilat-frontend`, masuklah ke folder dalam itu. Folder yang benar adalah folder yang **langsung berisi `index.html`**.

### B2. Isi alamat server
Buka **`js/config.js`** dengan Notepad → ganti teks `https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT_ANDA/exec` dengan URL `/exec` dari langkah A5 → simpan.

```js
window.CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/AKfycb.../exec'
};
```
File ini **hanya** boleh berisi URL tersebut — jangan menaruh sandi, token, atau API key apa pun.

### B3. Install Git & buat akun GitHub (sekali seumur komputer)
1. Windows: unduh **https://git-scm.com/download/win** → instal dengan pilihan bawaan. Mac: buka Terminal → ketik `git --version`.
2. Daftar di **https://github.com** (username akan menjadi bagian alamat situs: `username.github.io`).
3. Buka **PowerShell** (Windows) atau **Terminal** (Mac), lalu jalankan:
```bash
git config --global user.name "Nama Anda"
git config --global user.email "email-akun-github@contoh.com"
```

### B4. Buat repository
Di github.com: tombol **+** → **New repository** → nama misalnya `rapor-sdn1` → pilih **Public** → **jangan** centang README/.gitignore/license → **Create repository**. Biarkan halaman itu terbuka.

### B5. Kirim (push) folder ke GitHub
1. Buka folder **`raporkilat-frontend`** di File Explorer → klik address bar → ketik `powershell` → Enter. PowerShell terbuka tepat di folder itu.
2. **Periksa dulu** dengan perintah:
```powershell
dir
```
   Baris yang muncul **wajib** memuat `index.html`. Jika yang muncul hanya satu folder, masuk dulu: `cd raporkilat-frontend`, lalu `dir` lagi.
3. Jalankan **satu per satu**:
```bash
git init
git add .
git commit -m "Upload pertama RaporKilat"
git branch -M main
git remote add origin https://github.com/USERNAME/rapor-sdn1.git
git push -u origin main
```
   (Ganti `USERNAME` dan `rapor-sdn1` sesuai milik Anda. Perhatikan **titik** di `git add .`)
4. Saat diminta **Password**, GitHub **tidak menerima sandi akun** — gunakan **Personal Access Token**:
   buka **https://github.com/settings/tokens** → *Generate new token (classic)* → centang **repo** → *Generate* → salin token `ghp_...` → tempel sebagai password.
   Saat menempel, **layar memang tidak menampilkan apa-apa** — itu normal, langsung tekan Enter.
5. Berhasil bila muncul `Writing objects: 100%` dan `* [new branch] main -> main`.

> Jangan memakai "Add file → Upload files" di web GitHub — cara itu merusak struktur folder `css/` dan `js/`.

### B6. Aktifkan GitHub Pages
Repository → **Settings** → **Pages** → *Source*: **Deploy from a branch** → *Branch*: **main** / **(root)** → **Save**. Centang **Enforce HTTPS**.
Tunggu 1–2 menit → muncul `Your site is live at https://USERNAME.github.io/rapor-sdn1/`.

### B7. Buka dan pasang aplikasi
- Buka alamat situs → klik **Masuk Guru / Staf** → masuk dengan akun operator dari langkah A3.
- Setelah masuk, ketuk tombol **Pasang aplikasi** di header (di HP berupa ikon di sebelah kiri foto profil). Di Android dan komputer muncul jendela pasang dari browser. Di iPhone muncul panduan: **Bagikan → Tambahkan ke Layar Utama**. Tombolnya hilang setelah aplikasi terpasang.

---

## BAGIAN C — Langkah pertama memakai aplikasi

| Urutan | Siapa | Menu | Yang dilakukan |
|---|---|---|---|
| 1 | Operator | **Profil, Periode & Predikat** | Lengkapi profil & kop sekolah, nama/NIP kepala sekolah. Periksa periode aktif dan isi **tanggal rapor**. |
| 2 | Operator | **Pengguna & Peran** | Tambah akun guru & kepala sekolah. Sandi awal tampil sekali — bagikan ke yang bersangkutan. |
| 3 | Operator | **Data Siswa** | Unduh *Template impor* → isi → *Impor Excel* (bisa juga dari ekspor Dapodik). Impor aman diulang, tidak membuat data ganda. |
| 4 | Operator | **Rombel & Pengampu** | Buat rombel, pilih wali kelas, isi anggota, atur guru pengampu, KKTP, bobot. |
| 5 | Guru | **Lingkup Materi & TP** | Tulis lingkup materi (LM) dan tujuan pembelajaran (TP) — bisa tempel dari Word/Excel. |
| 6 | Guru | **Grid Nilai TP & LM**, **Nilai Sumatif** | Isi nilai seperti di Excel (panah/Enter/Tab, Ctrl+V). Tersimpan otomatis. |
| 7 | Wali kelas | **Absensi, Ekskul & Catatan**, **Kokurikuler Kelas** | Lengkapi data non-akademik dan penilaian kokurikuler. Kegiatan lintas kelas diatur operator di **Data Kokurikuler** dan dinilai koordinator kelompok (lihat Bagian M). |
| 8 | Wali kelas | **Leger & Rapor** → *Status & pengajuan* | Periksa leger & pratinjau, lalu **Ajukan ke Kepala Sekolah**. |
| 9 | Kepala sekolah | **Review & Persetujuan** | Tinjau, uji petik rapor, lalu **Setujui** (konfirmasi sandi) atau **Kembalikan** dengan catatan. |
| 10 | Operator | **Status & Kunci Rapor** | Kunci rapor yang sudah disetujui. |
| 11 | Wali kelas | **Leger & Rapor** → *Pratinjau & cetak* | Cetak sekelas → di dialog cetak pilih **Simpan sebagai PDF** (A4 atau F4). |
| 12 | Operator | **Data Siswa** → *Buat PIN orang tua* | Cetak kartu PIN. Orang tua masuk ke **Portal Orang Tua** dengan NISN + PIN. |

**Pindah dari file rapor Excel lama:** unggah file `.xlsm`/`.xlsx` ke Google Drive akun yang sama → *Buka dengan Google Spreadsheet* → salin URL-nya → menu **Migrasi dari Excel/Sheets** → *Pindai* → *Simulasi* → *Jalankan*. File lama hanya dibaca, tidak diubah.

---

## BAGIAN D — Memperbarui aplikasi

### D1. Backend
1. Lihat file mana yang berubah. Untuk memperbarui ke 1.18.0:

   | Versi server Anda | File di `backend/` yang diganti |
   |---|---|
   | 1.17.0 | `Inti.gs`, `Kode.gs`, `Db.gs` |
   | 1.16.0 | `Inti.gs`, `Kode.gs`, `Db.gs`, `Master.gs` |
   | Sebelum 1.16.0, atau tidak yakin | Semua 16 file dan `appsscript.json`, lalu jalankan `setupAppEnvironment` |

   Versi server yang terpasang terlihat di `URL-ANDA/exec?action=ping`, pada bagian `"v"`.
2. Di editor Apps Script, buka tiap file itu → **Ctrl+A** → tempel isi yang baru → **Ctrl+S**.
3. **Terapkan → Kelola deployment → ikon pensil (Edit) → Versi: Versi baru → Terapkan.**
4. Buka lagi `URL-ANDA/exec?action=ping` dan pastikan nomor versinya sudah berubah.

URL `/exec` tetap sama, jadi `config.js` tidak perlu diubah. *Jangan* membuat "Deployment baru" untuk pembaruan — itu menghasilkan URL berbeda.

### D2. Pindah dari satu `Kode.gs` gabungan ke file terpisah (sekali saja)
Lakukan ini bila di editor hanya ada satu file `Kode.gs` yang sangat panjang (ribuan baris).
Data sekolah dan sandi tidak berubah, karena tersimpan di spreadsheet dan Script Properties.

1. Salin isi `Kode.gs` yang lama ke Notepad sebagai cadangan.
2. Buat 15 file lainnya seperti langkah **A2** nomor 3.
3. **Terakhir**, ganti seluruh isi `Kode.gs` dengan `backend/Kode.gs`, dan isi `appsscript.json` dengan `backend/appsscript.json`.
4. Simpan, lalu lanjutkan dengan **D1** nomor 3 dan 4. Aplikasi tetap memakai kode lama sampai versi baru diterapkan.
5. Bila sebelumnya memakai versi di bawah 1.16.0, jalankan juga `setupAppEnvironment` (di `Setup.gs`).

### D3. Frontend
Dari folder `raporkilat-frontend`:
Jika Anda mengubah file di `js/`, jalankan dulu `node build.js` (perlu Node.js dari nodejs.org) agar `js/app.min.js` ikut diperbarui.
```bash
git add .
git commit -m "Pembaruan"
git push
```
Jika Anda mengubah berkas di `js/` atau `css/`, naikkan juga nomor `VERSI` di baris atas `sw.js` (mis. `raporkilat-v1.0.1`) agar pengguna mendapat notifikasi **"Versi baru tersedia"**. Bila tampilan masih versi lama, tekan **Ctrl+Shift+R**.

---

## BAGIAN E — Keamanan & perawatan

- **Semua rahasia hanya di Script Properties** (Setelan Proyek → Properti skrip): `SESSION_SECRET`, hash sandi `PW_*`, PIN orang tua `PW_ortu_*`, status cabut-sesi `REV_*`. Tidak ada sandi atau token di kode, di spreadsheet, maupun di GitHub.
- Sandi disimpan sebagai *hash* bergaram (300 iterasi HMAC-SHA256). Setelah 5 kali salah, akun dikunci 15 menit.
- **Jangan berikan akses edit proyek Apps Script** ke orang lain selain admin TI sekolah. Spreadsheet database jangan dibagikan publik.
- Fungsi perawatan (jalankan dari editor Apps Script):

| Fungsi | Kegunaan |
|---|---|
| `cekKonfigurasi` | Memeriksa kelengkapan konfigurasi (rahasia ditampilkan tersamar). |
| `resetAksesDarurat` | Membuat sandi akses darurat baru (tampil sekali di log). |
| `rotasiSecretSesi` | Mengakhiri **semua** sesi login (semua pengguna harus masuk ulang). |
| `bersihkanCache` | Memaksa data dibaca ulang dari spreadsheet (mis. setelah mengedit sheet secara manual). |

- **Cadangan:** buka spreadsheet database → *File → Buat salinan* setiap akhir semester.
- Hindari mengedit sheet database secara manual. Jika terpaksa, jalankan `bersihkanCache` sesudahnya.

---

## BAGIAN F — Mengatasi masalah

| Gejala | Penyebab | Solusi |
|---|---|---|
| "URL server belum diisi" | `js/config.js` belum diubah | Isi `GAS_URL` (B2), lalu `git add . / commit / push`. |
| "Server mengembalikan respons tidak valid" | Web App tidak berakses *Siapa saja* | Kelola deployment → Edit → *Yang memiliki akses: Siapa saja*. |
| Situs GitHub 404 | `git init` dijalankan di folder yang salah | Pastikan `dir` menampilkan `index.html`, lalu push ulang dari folder itu (`git push -u origin main --force`). |
| Tampilan polos tanpa warna | Struktur folder rusak (upload via web) | Push ulang lewat terminal dari folder `raporkilat-frontend`. |
| Ikon tampil sebagai tulisan (mis. "dashboard") | Font ikon belum termuat (internet lambat) | Muat ulang halaman; setelah sekali termuat, ikon tersimpan di perangkat. |
| Perubahan di backend tidak berlaku | Belum membuat versi deployment baru | Kelola deployment → Edit → **Versi baru**. |
| "Server sedang sibuk" | Banyak guru menyimpan bersamaan | Tunggu beberapa detik — perubahan tetap di antrean dan dikirim ulang otomatis. |
| Lupa sandi operator | — | Masuk dengan akun **darurat** → *Pengguna & Peran* → reset sandi operator. Jika sandi darurat juga hilang, jalankan `resetAksesDarurat`. |

---

## Batasan yang perlu diketahui

- **Persetujuan & kode QR di aplikasi ini bukan Tanda Tangan Elektronik tersertifikasi (BSrE/PSrE).** Kode QR membuktikan rapor tercatat dan disetujui di sistem sekolah. Rapor kertas tetap ditandatangani basah dan dicap sesuai ketentuan.
- PDF dibuat lewat dialog cetak browser (*Simpan sebagai PDF*), sehingga hasilnya sama persis dengan cetakan kertas.
- Kuota Google Apps Script akun gratis cukup untuk satu sekolah SD (puluhan guru mengisi bersamaan). Satu proyek untuk satu sekolah.

---

## BAGIAN G — Notifikasi, WhatsApp, cadangan, dan PDF (versi 1.4)

### G1. Setelah memperbarui ke versi 1.4 (sekali saja)
1. Perbarui kode server (**BAGIAN D1**), termasuk **`appsscript.json`**. File `appsscript.json` sekarang meminta izin tambahan **mengirim email**.
2. Jalankan fungsi **`setupAppEnvironment`**. Fungsi ini menambahkan kolom baru (`telp` di Pengguna, `tgl_mutasi` & `ket_mutasi` di Siswa) dan pengaturan notifikasi. Saat diminta izin **"Kirim email atas nama Anda"**, pilih **Izinkan**. Data lama tidak berubah.
3. **Terapkan → Kelola deployment → Edit → Versi baru → Terapkan.**
4. Masuk sebagai operator → **Profil, Periode & Predikat** → kartu **Notifikasi rapor** → klik **Pakai alamat ini** → **Simpan** → **Kirim email uji ke saya**. Email akun operator harus alamat asli; alamat berakhiran `@sekolah.id` dan `@demo.sch.id` sengaja dilewati.
5. Pastikan setiap guru dan kepala sekolah memakai email asli di menu **Pengguna & Peran**, karena notifikasi dikirim ke email itu.

Email dikirim dari akun Google pemilik Apps Script. Kuota harian: ±100 penerima untuk akun Gmail biasa, ±1.500 untuk Google Workspace.

### G2. (Opsional) Notifikasi & blast WhatsApp lewat Fonnte (sejak v1.14.0)
1. Daftar di **fonnte.com**, hubungkan nomor WhatsApp sekolah, lalu salin **token** perangkat.
2. Buka aplikasi → halaman masuk → tautan **Masuk Superadmin**. Email dan sandi superadmin tertulis di **Log eksekusi** saat Anda menjalankan `setupAppEnvironment` (lupa sandi: jalankan fungsi `resetSandiSuperadmin` di editor, sandi baru muncul di log).
3. Di halaman **Pengaturan Global & WA**: tempel token → **Simpan token**. Token disimpan di Script Properties (bukan di spreadsheet atau GitHub) dan hanya tampil tersamar. Isi nomor Anda di **Kirim WhatsApp uji ke** lalu tekan **Kirim** untuk mencoba.
4. Kartu **Pemicu otomatis** harus menampilkan `prosesAntrianNotif` (dipasang otomatis oleh `setupAppEnvironment`; bila belum, tekan **Pasang semua**). Pemicu ini mengirim antrean pesan setiap 1 menit.
5. Atur **Saklar kanal**, **Notifikasi per kejadian** (kejadian mana yang dikirim lewat WA/email, beserta templatnya), dan **Hak kirim pesan massal (blast)**.
6. Isi **No. WhatsApp** tiap guru di menu **Pengguna & Peran** dan nomor orang tua di **Data Siswa**.

Guru hanya bisa mengirim ke orang tua siswa di kelasnya (maks. 3 blast per hari). Kepala sekolah dan operator bisa mengirim ke semua orang tua, staf, dan kontak. Kontak yang ditandai **opt-out** tidak pernah ikut blast.

### G3. Cadangan data
- Menu **Profil, Periode & Predikat** → kartu **Cadangan data**:
  - **Buat salinan di Google Drive**: salinan lengkap database di Drive pemilik Apps Script.
  - **Unduh cadangan (.json)**: arsip untuk disimpan di laptop.
- Cadangan otomatis mingguan: editor → **Pemicu → Tambahkan pemicu → `cadanganOtomatis` → Berbasis waktu → Pengatur waktu minggu**.
- Memulihkan dari salinan Drive: buka **Setelan Proyek → Properti skrip**, ganti nilai `SPREADSHEET_ID` dengan ID spreadsheet salinan, lalu jalankan `bersihkanCache`.

### G4. PDF rapor tanpa dialog cetak
- Wali kelas: **Leger & Rapor → Pratinjau & cetak** → **Unduh PDF** (satu siswa) atau **PDF per siswa (.zip)** (sekelas, ±1 detik per siswa).
- Orang tua: tombol **Unduh PDF rapor** di portal. Bila perangkat tidak mendukung, aplikasi otomatis membuka dialog cetak.
- Sejak v1.11.0 PDF berisi **teks** (bisa dicari dan disalin, ±10–20 KB per siswa). Bila pembuatan PDF teks gagal di perangkat tertentu, aplikasi otomatis memakai cara lama (gambar halaman). Logo dari situs lain hanya ikut tampil bila situs itu mengizinkan; logo yang disimpan di GitHub Pages yang sama selalu tampil.

### G5. Mutasi siswa
Menu **Data Siswa** → ubah siswa → **Status & mutasi**: Pindah sekolah, Keluar, atau Lulus, beserta tanggal dan keterangan. Siswa langsung keluar dari rombel tahun ajaran ini, sedangkan nilainya tetap tersimpan. Gunakan filter **Siswa mutasi** untuk melihat daftarnya.

---

## BAGIAN H — Pembaruan versi 1.5 (standar web modern)

Pembaruan ini **hanya frontend** — kode server dan spreadsheet **tidak perlu diubah**.

1. Salin isi ZIP perbaikan ke folder `raporkilat-frontend` (timpa berkas lama). ZIP tidak berisi `js/config.js`, jadi alamat server Anda tetap.
2. Unggah: `git add .` → `git commit -m "v1.5.0"` → `git push`.
3. Buka aplikasi, tunggu notifikasi **"Versi baru tersedia"**, lalu muat ulang (atau **Ctrl+Shift+R**).

Yang berubah bagi pengguna:
- Jendela (ganti sandi, tambah siswa, konfirmasi, dll.) bisa ditutup dengan **Esc** atau tombol kembali di HP. Jendela tanpa isian juga bisa ditutup dengan mengetuk di luar kotak; jendela berisi isian **tidak** tertutup bila tersentuh di luar, supaya ketikan tidak hilang.
- Pesan galat di pojok layar tetap tampil sampai ditutup (tombol ×).
- Menu di HP: tombol × di bagian atas menu, Esc juga menutup.
- Bila ukuran teks HP/komputer diperbesar di pengaturan, aplikasi ikut membesar tanpa terpotong.

**Bila Anda mengubah kode sendiri:** aplikasi kini mewajibkan *Trusted Types*. Menulis `elemen.innerHTML = '...'` langsung akan ditolak browser (muncul galat di Console). Gunakan `` mount(elemen, html`...`) `` seperti kode yang sudah ada.

---

## BAGIAN I — Data contoh lengkap untuk demo (versi 1.5.1)

Untuk presentasi atau pelatihan, aplikasi bisa diisi data contoh yang tampak nyata: 1 sekolah fiktif, kepala sekolah + 13 guru, 6 rombel (kelas 1A–6A), ±160 siswa, TP dan nilai semua mapel, absensi, ekskul, catatan wali, kokurikuler, rapor tengah semester yang sudah disetujui/dikunci, dan portal orang tua.

1. Di editor Apps Script, pilih fungsi **`isiDataDummy`** di daftar fungsi → **Jalankan**. Tunggu ±2–3 menit.
2. Buka **Log eksekusi**. Catat **sandi akun contoh** dan **NISN/PIN orang tua** — hanya tampil sekali.
3. Bila log menulis *"Jalankan isiDataDummy SEKALI LAGI"*, jalankan lagi — proses dilanjutkan, data tidak dihapus ulang.

**Perhatian:** semua data siswa, rombel, nilai, rapor, ekskul, dan audit yang ada **dihapus**. Sebelumnya dibuat salinan cadangan spreadsheet di Google Drive ("Cadangan sebelum data dummy — tanggal"). Akun operator Anda tidak dihapus. Akun contoh berakhiran `@demo.sch.id` dan tidak pernah dikirimi email.

Akun contoh: `kepsek@demo.sch.id`, `wali.1a@demo.sch.id` … `wali.6a@demo.sch.id`, `pai.1@`, `pai.2@`, `pjok@`, `bing@`, `pak@`, `pakat@`, `pah@demo.sch.id` — semuanya memakai sandi dari log.

Sebelum dipakai sungguhan, hapus data contoh: ganti profil sekolah, nonaktifkan/hapus akun `@demo.sch.id`, lalu impor siswa asli.

### Mode demo — masuk satu klik (versi 1.5.2)

Agar pengunjung bisa mencoba tanpa sandi, nyalakan **Mode demo**: masuk sebagai operator → **Profil, Periode & Predikat** → kartu **Mode demo** → **Aktif** → Simpan. (Atau jalankan `aktifkanModeDemo` di editor Apps Script.)

Halaman masuk lalu menampilkan tombol **Kepala Sekolah, Wali Kelas, Guru Bahasa Inggris, Guru PAI, Guru PJOK**, dan di portal orang tua tombol **Wali Murid**. Pengamannya:
- hanya akun contoh berakhiran `@demo.sch.id` yang bisa dibuka; peran **operator tidak pernah** tersedia lewat tombol demo;
- akun demo tidak bisa mengganti kata sandi;
- saat Mode demo dimatikan, tombol hilang dan semua sesi demo langsung berakhir.

**Matikan Mode demo sebelum sekolah memakai data asli.**

---

## BAGIAN J — Keamanan (versi 1.6.0)

Perlindungan yang sudah ada di aplikasi:
- **Tebak sandi dicegah:** 5 kali salah → akun dikunci 15 menit; terkunci 3× sehari → 1 jam. Percobaan serentak tidak bisa melewati batas.
- **Portal orang tua:** PIN baru 8 angka. Bila terdeteksi penebakan PIN massal (60 kali salah dalam 10 menit), portal orang tua ditutup 15 menit dan tercatat di Audit Log (`PORTAL_ORTU_DIKUNCI`).
- **Sesi langsung berakhir** bila akun dinonaktifkan, perannya dicabut, atau sandinya diganti — termasuk bila diubah langsung di spreadsheet.
- **Injeksi rumus:** teks yang diawali `=`, `+`, `-`, `@` disimpan sebagai teks biasa, tidak pernah menjadi rumus di Google Sheets.
- **XSS:** semua teks di-escape, ditambah CSP dan Trusted Types.
- **Clickjacking:** aplikasi menolak tampil di dalam iframe situs lain.
- **Mode demo** mati sendiri begitu ada akun guru atau rombel asli.
- **Migrasi** dari spreadsheet lama dikunci; pemilik akun Google menjalankan `izinkanMigrasi` di editor Apps Script (berlaku 2 jam).

Yang HARUS dijaga pemilik akun (tidak bisa diatur dari kode):
1. **Akun Google pemilik** Apps Script & spreadsheet: aktifkan **Verifikasi 2 Langkah**. Akun ini adalah kunci seluruh data.
2. **Spreadsheet database:** Bagikan → *Akses umum* = **Dibatasi**. Jangan dibagikan ke siapa pun.
3. **Proyek Apps Script:** jangan tambahkan editor lain. Siapa pun yang bisa mengedit skrip bisa membaca semua data.
4. **Akun GitHub:** aktifkan 2FA. Repositori berisi tampilan dan salinan kode server tanpa rahasia; jangan pernah menaruh sandi atau token di sana.
5. Bila curiga ada kebocoran: jalankan `rotasiSecretSesi` (semua orang keluar), reset sandi operator, buat ulang PIN orang tua.
6. Ganti PIN orang tua lama (6 angka) dengan PIN baru 8 angka saat pembagian rapor berikutnya.

## BAGIAN K — Penilaian (versi 1.10.0)

Setelah memperbarui kode server, jalankan **`setupAppEnvironment`** sekali lagi di editor Apps Script. Fungsi ini menambah kolom baru
(`Mapel.tingkat_kelas`, `BukuNilai.catatan`) dan pengaturan baru dengan nilai bawaan, tanpa mengubah data lama. KKA otomatis diatur untuk kelas 5–6.

- **Remedial per TP.** Di Grid Nilai, tombol **Remedial** menampilkan sel yang nilai awalnya di bawah KKTP. Nilai awal tetap tersimpan.
  Operator memilih aturannya di *Profil, Periode & Predikat → Aturan rapor*: nilai tertinggi dibatasi KKTP (bawaan), nilai tertinggi, atau rata-rata.
  Remedial tidak pernah menurunkan nilai.
- **Sumatif dan formatif.** Grid nilai hanya untuk asesmen sumatif. Umpan balik harian ditulis di **Catatan formatif** (panel kanan); catatan ini tidak masuk nilai atau rapor.
- **Bobot nilai akhir.** Pilihan siap pakai, misalnya *Sumatif TP + SAS (1 : 0 : 1)*. Operator bisa menjadikannya bawaan dan menerapkannya ke semua mapel-kelas sekaligus; kelas yang rapor akhirnya sedang diajukan atau terkunci dilewati.
- **Mapel per tingkat kelas.** Di *Mapel & Ekskul*, centang kelas tempat mapel diajarkan. Rombel baru hanya mendapat mapel yang sesuai tingkatnya.
- **Label capaian kokurikuler** bisa disesuaikan dengan panduan dinas (4 label). Capaian yang sudah diisi ikut berganti sesuai urutan.
- Pengaturan yang mengubah isi rapor (aturan remedial, label kokurikuler, deskripsi) terkunci selama ada rapor yang menunggu persetujuan. Rapor yang sudah disetujui tidak pernah berubah.

**Uji otomatis.** Folder `uji/` dan `.github/workflows/uji.yml` membuat GitHub menjalankan ±90 uji backend dan uji tampilan setiap kali ada perubahan.
Hasilnya terlihat di tab **Actions** repositori (✓ hijau = aman). Bila merah, buka jalannya lalu unduh *tangkapan-layar* untuk melihat bagian yang gagal.

---

## BAGIAN L — Administrasi & privasi (versi 1.11.0)

Setelah memperbarui kode server, jalankan **`setupAppEnvironment`** sekali lagi (menambah kolom `sekolah_tujuan` dan `no_surat_pindah`
di sheet Siswa, serta 3 pengaturan privasi), lalu **`pasangPemicuRutin`** (menambah pemicu bulanan `retensiBulanan`).

- **Ekspor e-Rapor.** *Leger & Rapor → Leger nilai → Ekspor e-Rapor* membuat satu file .xlsx: data siswa, rekap nilai, satu sheet per mapel
  (nilai akhir, predikat, capaian tertinggi & perlu bimbingan, TP tertinggi/terendah), ekstrakurikuler, ketidakhadiran, catatan wali kelas, dan kokurikuler.
  Bila rapor sudah disetujui, isinya diambil dari rapor resmi. Cocokkan baris di e-Rapor berdasarkan **NISN**.
- **PDF rapor berbasis teks.** Lebih kecil (±10–20 KB per siswa) dan teksnya bisa dicari. Rapor yang belum disetujui bertanda DRAF tipis.
- **Buku induk** (operator & kepala sekolah): menu *Administrasi → Buku Induk*. Identitas siswa & orang tua, riwayat nilai rapor akhir semester
  yang sudah disetujui (satu kolom per semester), dan data meninggalkan sekolah. Pratinjau, cetak, PDF satu siswa, atau PDF sekelas (.zip).
  Pilihan *Siswa mutasi* menampilkan siswa yang pindah, keluar, atau lulus. Nomor HP orang tua tidak dicetak.
- **Surat keterangan pindah/keluar.** *Data Siswa* → tombol dokumen di baris siswa berstatus pindah/keluar. Isi nomor surat dan sekolah tujuan
  (ikut tersimpan), pilih tanggal, dan bisa melampirkan riwayat nilai.
- **Privasi.** Halaman publik `#/privasi` menjelaskan data yang disimpan, tujuan, siapa yang bisa melihat, lama penyimpanan, hak orang tua,
  dan kontak sekolah (UU No. 27 Tahun 2022). Tautannya ada di halaman depan dan halaman masuk orang tua. Orang tua juga melihat pemberitahuan singkat
  sekali di portal.
- **Retensi data kontak.** *Profil, Periode & Predikat → Privasi & retensi data*: nomor HP orang tua dan PIN portal milik siswa yang sudah
  pindah/keluar/lulus lebih lama dari masa simpan (bawaan 12 bulan) bisa dihapus lewat tombol *Periksa*, atau otomatis tiap tanggal 2.
  Identitas, nilai, dan rapor tidak pernah dihapus (arsip sekolah).

---

## BAGIAN M — Kokurikuler (versi 1.15.0)

Setelah memperbarui kode server, jalankan **`setupAppEnvironment`** sekali lagi. Fungsi ini membuat sheet `TemaKoku` dan `KelompokKoku`,
mengisi 7 contoh tema, menambah kolom baru di sheet `Kegiatan` (tema, fase, lingkup), dan menautkan kegiatan lama ke Daftar Tema
(teks tema lama dijadikan tema baru bila belum ada). Capaian dan catatan yang sudah diisi tidak berubah.

- **Daftar Tema** (operator): menu *Kokurikuler → Data Kokurikuler → Daftar Tema*. Tema bisa untuk semua fase atau fase tertentu
  (A = kelas 1–2, B = kelas 3–4, C = kelas 5–6) dan punya saran dimensi profil lulusan. Tema yang sudah dipakai kegiatan tidak bisa dihapus, hanya dinonaktifkan.
- **Kegiatan per kelas** (wali kelas): menu *Kokurikuler Kelas*, seperti sebelumnya. Tema dipilih dari Daftar Tema sesuai fase kelas.
- **Kegiatan lintas kelas** (operator): satu kegiatan untuk beberapa kelas dalam satu fase, misalnya kelas 3 dan 4. Siswa dibagi ke
  **kelompok**, tiap kelompok punya satu guru **koordinator**. Satu siswa hanya bisa masuk satu kelompok per kegiatan.
- **Penilaian koordinator**: koordinator membuka menu *Kokurikuler → Nilai Kokurikuler Kelompok*, memilih capaian per dimensi untuk anggota
  kelompoknya (tersimpan otomatis). Wali kelas melihat capaian itu di *Kokurikuler Kelas* dan boleh menambah catatan untuk siswanya.
  Kelas yang rapornya sedang diajukan atau terkunci tidak bisa diubah.
- **Rapor**: bagian *B. Kokurikuler* berisi tabel *No · Kegiatan Kokurikuler · Deskripsi Capaian*, dengan nama tema dan dimensi di bawah nama kegiatan.
  Siswa yang tidak masuk kelompok kegiatan lintas kelas tidak mendapat baris kegiatan itu. Rapor yang sudah disetujui tidak berubah.

## BAGIAN N — Tampilan Rapor (versi 1.16.0)

Setelah memperbarui kode server, jalankan **`setupAppEnvironment`** sekali lagi. Fungsi ini membuat sheet `KelompokMapel`,
`MapelRapor`, dan `Aset`, mengisi 3 kelompok mapel bawaan (Mata Pelajaran Wajib, Mata Pelajaran Pilihan, Muatan Lokal),
menambah kolom `jenis` di sheet `Ekskul` (diisi otomatis dari nama ekskul), dan menambah pengaturan cetak bawaan.
Urutan mapel di rapor yang sudah ada tidak berubah sampai operator mengaturnya.

Menu baru untuk operator: **Administrasi → Tampilan Rapor**, berisi tiga tab dengan pratinjau rapor di sampingnya.

- **Urutan mapel**: pilih Kelas 1–6, atur kelompok tiap mapel dan naik/turunkan urutannya, lalu *Simpan untuk Kelas …* atau
  *Simpan & terapkan ke semua kelas*. Mapel agama tampil satu baris (siswa mendapat sesuai agamanya). Nama, jumlah (maksimal 12),
  dan urutan kelompok diubah di kartu *Kelompok mapel*. Leger dan ekspor e-Rapor ikut urutan ini. Selama ada rapor yang menunggu
  persetujuan kepala sekolah, urutan tingkat itu (dan kelompok mapel) tidak bisa diubah. Rapor yang sudah disetujui tidak berubah.
- **Logo, TTD & stempel**: unggah logo sekolah, logo daerah, gambar kop (opsional), tanda tangan kepala sekolah, dan stempel.
  Foto/pindaian di kertas putih sudah cukup: gambar diperkecil dan (untuk TTD & stempel) latar putihnya dibuang di perangkat sebelum dikirim.
  TTD dan stempel **hanya tercetak pada rapor yang sudah disetujui**, dan isinya hanya bisa dibuka operator, kepala sekolah, wali kelas,
  serta orang tua untuk rapor anaknya. Gambar lama tetap disimpan, jadi rapor yang sudah disetujui tetap memakai gambar saat disetujui.
  Bila nama kepala sekolah di Profil diganti, TTD baru tidak ditempel ke rapor lama yang ditandatangani kepala sekolah sebelumnya.
- **Tata letak cetak**: margin (5–40 mm), posisi TTD kepala sekolah (sebaris dengan orang tua & wali kelas, atau di tengah bawah
  "Mengetahui"), isi TTD (gambar TTD + stempel, TTD saja, atau kosong untuk tanda tangan basah), nama wali kelas (tampil atau dikosongkan),
  subjudul kelompok mapel (otomatis, selalu, tidak), dan kop (disusun dari profil sekolah atau gambar kop). Berlaku untuk cetak dan PDF.
  *Nomor halaman pertama* (bawaan 1) dipakai di PDF bila rapor dijilid di buku rapor: diisi 5, halaman tercetak "Hal. 5", "Hal. 6".
- **Jenis ekstrakurikuler**: di *Mapel & Ekskul*, tiap ekskul punya jenis (Pramuka, Olahraga, Beladiri, Seni Musik/Tari/Rupa/Peran,
  Keagamaan, Sains & Teknologi, Bahasa & Literasi, Lainnya). Jenis ikut ke data rapor dan lembar *Ekstrakurikuler* di ekspor e-Rapor.

---

## BAGIAN O — Lupa kata sandi (versi 1.17.0)

Fitur ini memerlukan kode server terbaru: ganti file yang disebut di **BAGIAN D1**, lalu
**Terapkan → Kelola deployment → Edit → Versi baru → Terapkan**. `setupAppEnvironment` tidak perlu dijalankan lagi.
Selama server belum diperbarui, tombolnya tetap tampil tetapi pengguna diminta menghubungi operator secara langsung.

1. Guru menekan **Lupa kata sandi?** di halaman masuk, mengetik email akunnya, lalu **Kirim permintaan**.
2. Operator melihat pemberitahuan di **Ringkasan & Progres** dan angka di menu **Pengguna & Peran**.
3. Operator memastikan permintaan memang dari orangnya, lalu menekan **Reset sandi** dan memberikan sandi baru. Tombol **Abaikan** menghapus permintaan tanpa mengubah sandi.

- Sandi tidak berubah sebelum operator meresetnya. Permintaan juga hilang sendiri bila pemiliknya berhasil masuk.
- Halaman masuk memberi jawaban yang sama untuk email yang tidak terdaftar, dan seluruh sekolah dibatasi 30 permintaan per jam.
- Permintaan dari akun operator hanya terlihat oleh superadmin bila sekolah sudah punya superadmin. Superadmin yang lupa sandi menjalankan `resetSandiSuperadmin` di editor Apps Script.

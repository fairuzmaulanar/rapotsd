# Backend RaporKilat SD (Google Apps Script)

File di folder ini adalah kode server, dipecah menjadi 16 file `.gs`.

- **Memasang**: buat file di editor Apps Script dengan nama dan isi yang sama seperti di folder ini, termasuk `appsscript.json`.
  Langkahnya ada di [PANDUAN-INSTALASI.md](../PANDUAN-INSTALASI.md), bagian A2.
- **Memperbarui**: ganti hanya file yang berubah, lalu buat versi baru di *Kelola deployment* (bagian D1).
- `Kode.gs` di sini hanya pintu masuk API, bukan kode lengkap. Jangan menempelkannya ke proyek yang masih memakai satu
  `Kode.gs` gabungan. Pindahkan dulu ke file terpisah (bagian D2).

Urutan file tidak berpengaruh. `URUTAN.txt` hanya dipakai uji otomatis untuk menggabungkan file.

Rumus nilai ada di `Hitung.gs`, di antara penanda `HITUNG-INTI MULAI` dan `HITUNG-INTI SELESAI`.
Bagian itu disalin otomatis dari `js/hitung-inti.js` oleh `node build.js`. Jangan mengubahnya di sini:
ubah `js/hitung-inti.js`, lalu jalankan `node build.js`. Uji otomatis gagal bila keduanya berbeda.

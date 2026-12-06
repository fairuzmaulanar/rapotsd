# Backend RaporKilat SD (Google Apps Script)

File di folder ini adalah kode server, dipecah per bagian. Isinya sama persis dengan `Kode.gs` gabungan di paket unduhan.

Cara memasang ke Apps Script (pilih salah satu):

1. **Satu file**: salin `Kode.gs` gabungan dari paket unduhan ke editor Apps Script (paling mudah).
2. **Banyak file**: buat file di editor Apps Script dengan nama dan isi yang sama seperti di folder ini.
   Urutan file tidak berpengaruh. `URUTAN.txt` hanya dipakai uji otomatis untuk menggabungkan file.

Rumus nilai ada di `Hitung.gs`, di antara penanda `HITUNG-INTI MULAI` dan `HITUNG-INTI SELESAI`.
Bagian itu disalin otomatis dari `js/hitung-inti.js` oleh `node build.js`. Jangan mengubahnya di sini:
ubah `js/hitung-inti.js`, lalu jalankan `node build.js`. Uji otomatis gagal bila keduanya berbeda.

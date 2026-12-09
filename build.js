/* ============================================================
   build.js — menggabungkan & memperkecil JavaScript aplikasi
   menjadi SATU file: js/app.min.js  (config.js tetap terpisah),
   dan (v1.10.0) menyalin rumus js/hitung-inti.js ke backend/Hitung.gs.

   Jalankan dari folder ini setiap kali mengubah file di js/:
       node build.js          → tulis js/app.min.js dan backend/Hitung.gs
       node build.js --cek    → hanya memeriksa keduanya sudah mutakhir (dipakai GitHub Actions)
   Perlu Node.js (nodejs.org, versi LTS). esbuild diunduh otomatis
   oleh npx pada pemakaian pertama (butuh internet).
   ============================================================ */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execSync } = require('child_process');
const DIR = __dirname;
const CEK = process.argv.includes('--cek');
const ESBUILD_VERSI = '0.28.2';   // dikunci agar hasil build sama di komputer mana pun
const URUTAN = ['core', 'hitung-inti', 'hitung', 'grid', 'cetak', 'pages-publik', 'pages-guru', 'pages-wali',
  'pages-kepsek', 'pages-operator', 'pages-koku', 'pages-tampilan', 'pages-ortu', 'pages-arsip', 'pdf-rapor', 'pages-pesan', 'pages-superadmin', 'app'];   // urutan penting, sama seperti dulu di index.html
const hasil = path.join(DIR, 'js', 'app.min.js');
let gagal = false;

/* 1. Rumus: salin blok HITUNG-INTI ke backend/Hitung.gs (bila folder backend ada) */
const MULAI = '/* ===== HITUNG-INTI MULAI', SELESAI = '/* ===== HITUNG-INTI SELESAI ===== */';
const inti = fs.readFileSync(path.join(DIR, 'js', 'hitung-inti.js'), 'utf8').trim();
if (!inti.startsWith(MULAI) || !inti.endsWith(SELESAI)) throw new Error('js/hitung-inti.js harus diawali penanda HITUNG-INTI MULAI dan diakhiri HITUNG-INTI SELESAI.');
const gsPath = path.join(DIR, 'backend', 'Hitung.gs');
if (fs.existsSync(gsPath)) {
  const gs = fs.readFileSync(gsPath, 'utf8');
  const a = gs.indexOf(MULAI), b = gs.indexOf(SELESAI);
  if (a < 0 || b < a) throw new Error('backend/Hitung.gs tidak punya penanda HITUNG-INTI MULAI/SELESAI.');
  const baru = gs.slice(0, a) + inti + gs.slice(b + SELESAI.length);
  if (baru !== gs) {
    if (CEK) { console.error('✗ backend/Hitung.gs berbeda dengan js/hitung-inti.js. Jalankan: node build.js'); gagal = true; }
    else { fs.writeFileSync(gsPath, baru); console.log('✔ backend/Hitung.gs diperbarui dari js/hitung-inti.js'); }
  } else console.log('✔ backend/Hitung.gs sudah sama dengan js/hitung-inti.js');
}

/* 2. Gabung & perkecil */
const isi = URUTAN.map(f => '/* ' + f + '.js */\n' + fs.readFileSync(path.join(DIR, 'js', f + '.js'), 'utf8')).join('\n;\n');
const sementara = path.join(CEK ? os.tmpdir() : path.join(DIR, 'js'), '_gabung.js');
const keluaran = CEK ? path.join(os.tmpdir(), 'app.min.cek.js') : hasil;
fs.writeFileSync(sementara, isi);
try {
  const esbuild = process.env.ESBUILD || `npx --yes esbuild@${ESBUILD_VERSI}`;
  execSync(`${esbuild} "${sementara}" --minify --charset=utf8 --legal-comments=none --outfile="${keluaran}"`, { stdio: 'inherit' });
} finally {
  fs.unlinkSync(sementara);
}
const kb = n => (n / 1024).toFixed(0) + ' KB';
if (CEK) {
  const sama = fs.existsSync(hasil) && fs.readFileSync(hasil, 'utf8') === fs.readFileSync(keluaran, 'utf8');
  if (sama) console.log('✔ js/app.min.js sudah sesuai dengan isi js/*.js');
  else { console.error('✗ js/app.min.js belum dibangun ulang dari js/*.js terbaru. Jalankan: node build.js'); gagal = true; }
  process.exit(gagal ? 1 : 0);
}
console.log('✔ js/app.min.js dibuat: ' + kb(fs.statSync(hasil).size) + ' (dari ' + kb(Buffer.byteLength(isi)) + ' sumber)');
console.log('  Ingat: naikkan VERSI di sw.js, lalu git add . / git commit / git push');

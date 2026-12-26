/* ============================================================
   build.js — menggabungkan & memperkecil JavaScript aplikasi
   menjadi SATU file: js/app.min.js  (config.js tetap terpisah),
   (v1.10.0) menyalin rumus js/hitung-inti.js ke backend/Hitung.gs,
   dan (v1.17.0) menulis daftar ikon yang dipakai ke index.html.

   Jalankan dari folder ini setiap kali mengubah file di js/:
       node build.js          → tulis js/app.min.js, backend/Hitung.gs, dan daftar ikon di index.html
       node build.js --cek    → hanya memeriksa ketiganya sudah mutakhir (dipakai GitHub Actions)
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

/* 2. Ikon: font Material Symbols lengkap ±1,1 MB, jadi Google hanya diminta mengirim ikon yang dipakai (±50 KB).
   Terbaca otomatis: ic('nama'), kosong('nama'), menu ['/alamat', 'nama', …], ikon: 'nama', dan <span class="ic"> di index.html.
   Ikon yang ditulis dengan cara lain didaftarkan di IKON_LAIN. Ikon yang terlewat ketahuan di uji/ui117.js. */
const IKON_LAIN = ['auto_awesome', 'folder_shared', 'qr_code_2', 'schedule', 'support_agent', 'translate', 'visibility_off', 'workspace_premium'];
function daftarIkon() {
  const nama = new Set(IKON_LAIN);
  URUTAN.forEach(f => {
    const s = fs.readFileSync(path.join(DIR, 'js', f + '.js'), 'utf8');
    for (const m of s.matchAll(/\b(?:ic|kosong)\(/g)) {
      let i = m.index + m[0].length, dalam = 0;   // hanya argumen pertama, termasuk pilihan a ? 'x' : 'y'
      const awal = i;
      for (; i < s.length; i++) { const c = s[i]; if ('([{'.includes(c)) dalam++; else if (')]}'.includes(c)) { if (!dalam) break; dalam--; } else if (c === ',' && !dalam) break; }
      for (const n of s.slice(awal, i).matchAll(/'([a-z][a-z0-9_]+)'/g)) nama.add(n[1]);
    }
    for (const m of s.matchAll(/\['\/[a-z-]+', '([a-z][a-z0-9_]+)'/g)) nama.add(m[1]);
    for (const m of s.matchAll(/\bikon: '([a-z][a-z0-9_]+)'/g)) nama.add(m[1]);
  });
  for (const m of fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').matchAll(/<span class="ic[^"]*"[^>]*>([a-z0-9_]+)<\/span>/g)) nama.add(m[1]);
  return [...nama].sort();
}
const htmlPath = path.join(DIR, 'index.html'), html = fs.readFileSync(htmlPath, 'utf8');
const POLA_IKON = /(family=Material\+Symbols\+Outlined:[^"&]+)(?:&icon_names=[^"&]*)?(&display=block)/;
if (!POLA_IKON.test(html)) throw new Error('Tautan font Material Symbols di index.html tidak ditemukan.');
const ikon = daftarIkon(), htmlBaru = html.replace(POLA_IKON, (_, a, b) => a + '&icon_names=' + ikon.join(',') + b);
if (htmlBaru !== html) {
  if (CEK) { console.error('✗ Daftar ikon di index.html belum mutakhir. Jalankan: node build.js'); gagal = true; }
  else { fs.writeFileSync(htmlPath, htmlBaru); console.log('✔ Daftar ikon di index.html diperbarui: ' + ikon.length + ' ikon'); }
} else console.log('✔ Daftar ikon di index.html sudah mutakhir: ' + ikon.length + ' ikon');

/* 3. Gabung & perkecil */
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

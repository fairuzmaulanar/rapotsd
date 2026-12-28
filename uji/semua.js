// Jalankan semua uji RaporKilat (dipakai GitHub Actions; bisa juga dijalankan sendiri dengan Node.js).
//   node uji/semua.js            → rumus satu sumber + semua uji backend (emulator Apps Script)
//   node uji/semua.js --ui       → ditambah uji tampilan di Chromium (perlu: npm i playwright && npx playwright install chromium)
//   node uji/semua.js --hanya-ui → hanya uji tampilan
// Kode backend yang diuji: folder backend/ (digabung sesuai backend/URUTAN.txt), atau berkas lain lewat KODE=/jalur/Kode.gs.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const AKAR = path.join(__dirname, '..');
const arg = process.argv.slice(2);
const UI = arg.includes('--ui') || arg.includes('--hanya-ui'), BACKEND = !arg.includes('--hanya-ui');
const hasil = [];

function langkah(nama, fn) {
  const t0 = Date.now();
  let ok = false, catatan = '';
  try { const r = fn(); ok = r.ok; catatan = r.catatan || ''; } catch (e) { catatan = e.message; }
  hasil.push({ nama, ok, catatan, dtk: ((Date.now() - t0) / 1000).toFixed(1) });
  console.log((ok ? '✔ ' : '✗ ') + nama + (catatan ? ' — ' + catatan : '') + ` (${hasil[hasil.length - 1].dtk} dtk)\n`);
}
function jalankan(berkas) {
  console.log('▶ node uji/' + berkas);
  const r = spawnSync(process.execPath, [path.join(__dirname, berkas)], { cwd: AKAR, stdio: 'inherit', env: process.env });
  return { ok: r.status === 0, catatan: r.status === 0 ? '' : 'kode keluar ' + r.status };
}

if (BACKEND) {
  langkah('Rumus satu sumber: js/hitung-inti.js sama persis dengan backend/Hitung.gs', () => {
    const inti = fs.readFileSync(path.join(AKAR, 'js', 'hitung-inti.js'), 'utf8').trim();
    const gs = fs.readFileSync(path.join(AKAR, 'backend', 'Hitung.gs'), 'utf8');
    return gs.includes(inti) ? { ok: true } : { ok: false, catatan: 'berbeda. Jalankan: node build.js' };
  });
  langkah('Daftar file backend/URUTAN.txt lengkap', () => {
    const daftar = fs.readFileSync(path.join(AKAR, 'backend', 'URUTAN.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
    const ada = fs.readdirSync(path.join(AKAR, 'backend')).filter(f => f.endsWith('.gs'));
    const kurang = ada.filter(f => !daftar.includes(f)), hilang = daftar.filter(f => !ada.includes(f));
    return { ok: !kurang.length && !hilang.length, catatan: [kurang.length ? 'tidak terdaftar: ' + kurang.join(', ') : '', hilang.length ? 'tidak ada: ' + hilang.join(', ') : ''].filter(Boolean).join('; ') };
  });
  ['test.js', 'test18.js', 'test19.js', 'test110.js', 'test111.js', 'test114.js', 'test115.js', 'test116.js', 'test117.js', 'test118.js'].forEach(f => langkah('Uji ' + f, () => jalankan(f)));
}
if (UI) ['ui18.js', 'ui19.js', 'ui110.js', 'ui111.js', 'ui112.js', 'ui114.js', 'ui115.js', 'ui116.js', 'ui1162.js', 'ui117.js', 'ui1171.js', 'ui118.js'].forEach(f => langkah('Uji tampilan ' + f, () => jalankan(f)));

const gagal = hasil.filter(h => !h.ok);
console.log('\n================ RINGKASAN ================');
hasil.forEach(h => console.log((h.ok ? '✔ ' : '✗ ') + h.nama + (h.catatan ? ' — ' + h.catatan : '')));
console.log(gagal.length ? `\n${gagal.length} dari ${hasil.length} langkah GAGAL.` : `\nSemua ${hasil.length} langkah lulus.`);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Uji RaporKilat\n\n| Langkah | Hasil | Waktu |\n| --- | --- | --- |\n' +
    hasil.map(h => `| ${h.nama} | ${h.ok ? '✅ lulus' : '❌ ' + (h.catatan || 'gagal')} | ${h.dtk} dtk |`).join('\n') + '\n');
}
process.exit(gagal.length ? 1 : 0);

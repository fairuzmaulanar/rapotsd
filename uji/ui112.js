// Uji tampilan v1.12.0–v1.13.0 di Chromium: semua halaman tiap peran di HP kecil (320 px), HP (375 px) & komputer (1366 px)
// tidak boleh melebar ke samping (tanpa gulir samping), tabel daftar tampil sebagai kartu di HP,
// petunjuk tombol keyboard disembunyikan di HP, dan tidak ada galat JavaScript.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui112');
const PORT = 8769, URL0 = `http://localhost:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const J = x => JSON.parse(JSON.stringify(x));
const pengguna = J(g.run("bacaTabel_('Pengguna')")), rombel = J(g.run("bacaTabel_('Rombel')"));
const punya = (u, p) => String(u.peran).includes(p);
const op = pengguna.find(u => punya(u, 'operator')), kep = pengguna.find(u => punya(u, 'kepsek'));
const R4 = rombel.find(r => r.nama === '4A'), wali = pengguna.find(u => u.id === R4.wali_id);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const ang = J(g.run(`bacaTabel_('Anggota').filter(function(a){return a.rombel_id==='${R4.id}'})`));
const sOrtu = J(g.run(`cariId_('Siswa','${ang[0].siswa_id}')`));
const sesi = (u, peran) => ({ token: tok(u, peran), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const PERAN = {
  operator: { s: sesi(op, ['operator']), r: ['/beranda', '/sekolah', '/pengguna', '/siswa', '/buku-induk', '/rombel', '/mapel', '/tampilan-rapor', '/data-koku', '/koku-kelompok', '/kunci', '/migrasi', '/persetujuan', '/monitoring', '/audit'] },
  wali: { s: sesi(wali, ['guru']), r: ['/beranda', '/tp', '/nilai', '/sumatif', '/deskripsi', '/kelas', '/kokurikuler', '/rapor'] },
  kepsek: { s: sesi(kep, ['kepsek']), r: ['/beranda', '/persetujuan', '/monitoring', '/audit'] },
  ortu: { s: { token: g.run(`buatSesi_({s:'${sOrtu.id}', r:['ortu'], n:'${sOrtu.nama}'}, 72)`), user: { id: sOrtu.id, nama: sOrtu.nama, peran: ['ortu'] } }, r: ['/portal'] },
  publik: { s: null, r: ['/', '/masuk', '/ortu', '/panduan', '/privasi'] },
};

const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]); if (f === '/') f = '/index.html';
  // config.js tidak ikut paket (milik sekolah) → uji memakai alamat tiruan; panggilan server dicegat di bawah
  if (f === '/js/config.js' && !fs.existsSync(path.join(APP, f))) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end("window.CONFIG={GAS_URL:'https://script.google.com/macros/s/UJI/exec'};"); }
  const p = path.join(APP, f);
  if (!p.startsWith(APP) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const ext = path.extname(p).slice(1);
  res.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' }[ext] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT);

(async () => {
  const browser = await chromium.launch();
  const galat = [], lulus = [];
  const cek = (k, nama, info = '') => (k ? lulus : galat).push(nama + (k || !info ? '' : ': ' + info));
  const UKURAN = { 'HP kecil': { width: 320, height: 700, hp: true }, HP: { width: 375, height: 780, hp: true }, Komputer: { width: 1366, height: 800 } };   // v1.13: + HP 320 px
  for (const [peran, cfg] of Object.entries(PERAN)) {
    for (const [nmUk, uk] of Object.entries(UKURAN)) {
      const ctx = await browser.newContext({ viewport: { width: uk.width, height: uk.height }, isMobile: !!uk.hp, hasTouch: !!uk.hp, serviceWorkers: 'block' });
      await ctx.addInitScript(s => { localStorage.setItem('rk:pasang-tutup', '1'); if (s && !localStorage.getItem('rk:sesi')) localStorage.setItem('rk:sesi', JSON.stringify(s)); }, cfg.s);
      await ctx.route('https://script.google.com/**', async route => {
        const body = JSON.parse(route.request().postData() || '{}');
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(g.req(body.action, body.data, body.token)) });
      });
      const page = await ctx.newPage();
      page.on('pageerror', e => galat.push(`${peran} ${nmUk}: pageerror ${e.message}`));
      const melebar = [];
      for (const r of cfg.r) {
        await page.goto(URL0 + '#' + r);
        await page.waitForTimeout(900);
        const lebar = await page.evaluate(() => document.documentElement.scrollWidth);
        if (lebar > uk.width + 1) melebar.push(`${r} (${lebar} px)`);
        if (uk.hp && r === '/audit' && peran === 'operator') {
          const kartu = await page.evaluate(() => { const td = document.querySelector('table.kartu-hp tbody td.k-judul'); return td && getComputedStyle(td).display === 'block' && getComputedStyle(td.closest('tr')).display === 'grid' && !!document.querySelector('table.kartu-hp td[data-label="Pengguna"]'); });
          cek(kartu, 'HP: tabel Audit Log tampil sebagai kartu berlabel');
          await page.screenshot({ path: path.join(OUT, 'audit-hp.png') });
        }
        if (uk.hp && r === '/nilai') {
          cek(!(await page.isVisible('.pintasan')), nmUk + ': petunjuk tombol keyboard di Grid Nilai disembunyikan');
          const lebarNama = await page.$eval('.sheet td.stk.s1', td => td.getBoundingClientRect().width);
          const kolomNilai = await page.$$eval('.sheet tbody tr:first-child td.cell', a => a.filter(td => td.getBoundingClientRect().right <= innerWidth).length);
          cek(lebarNama <= 110 && kolomNilai >= 3, nmUk + ': kolom nama ramping, minimal 3 kolom nilai terlihat', `nama ${Math.round(lebarNama)} px, ${kolomNilai} kolom`);
          await page.screenshot({ path: path.join(OUT, 'nilai-hp.png') });
        }
        if (uk.hp && r === '/portal') {
          const tab = await page.$$eval('[data-tab] button', a => a.every(b => b.getBoundingClientRect().right <= innerWidth));
          cek(tab, nmUk + ': tab portal orang tua tidak keluar layar');
        }
        if (!uk.hp && r === '/nilai') cek(await page.isVisible('.actionbar .pintasan'), 'Komputer: petunjuk tombol keyboard tetap tampil');
        if (!uk.hp && r === '/audit' && peran === 'operator') {
          cek(await page.evaluate(() => { const t = document.querySelector('table.kartu-hp thead'); return !!t && getComputedStyle(t).display === 'table-header-group'; }), 'Komputer: Audit Log tetap tabel biasa');
        }
      }
      cek(!melebar.length, `${peran} · ${nmUk}: ${cfg.r.length} halaman tanpa gulir samping`, melebar.join(', '));
      await ctx.close();
    }
  }
  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

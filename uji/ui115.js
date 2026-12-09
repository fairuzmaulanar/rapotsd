// Uji tampilan v1.15.0 di Chromium: Data Kokurikuler (operator), Nilai Kokurikuler Kelompok (guru koordinator),
// Kokurikuler Kelas (wali kelas) dengan kegiatan lintas kelas, dan tabel kokurikuler di lembar rapor.
// HP 320 px, HP 375 px & komputer: tanpa gulir samping, tanpa galat JavaScript; alur buat tema → kegiatan → kelompok → isi capaian.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui115');
const PORT = 8771, URL0 = `http://localhost:${PORT}/`;
const DSF = Number(process.env.DSF || 1);
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const J = x => JSON.parse(JSON.stringify(x));
const pengguna = J(g.run("bacaTabel_('Pengguna')")), rombel = J(g.run("bacaTabel_('Rombel')"));
const punya = (u, p) => String(u.peran).split(',').includes(p);
const op = pengguna.find(u => punya(u, 'operator'));
const pjok = pengguna.find(u => String(u.email).indexOf('pjok') === 0);
const R4 = rombel.find(r => r.nama === '4A'), R5 = rombel.find(r => r.nama === '5A'), wali = pengguna.find(u => u.id === R4.wali_id);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const sesi = (u, peran) => ({ token: tok(u, peran), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const PERAN = {
  operator: { s: sesi(op, ['operator']), r: ['/data-koku', '/koku-kelompok', '/kokurikuler'] },
  koordinator: { s: sesi(pjok, ['guru']), r: ['/koku-kelompok', '/beranda'] },
  wali: { s: sesi(wali, ['guru']), r: ['/kokurikuler', '/koku-kelompok'] },
};

const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]); if (f === '/') f = '/index.html';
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
  async function konteks(uk, s, ctxApp) {
    const ctx = await browser.newContext({ viewport: { width: uk.width, height: uk.height }, isMobile: !!uk.hp, hasTouch: !!uk.hp, serviceWorkers: 'block', deviceScaleFactor: DSF });
    await ctx.addInitScript(([s, c]) => {
      localStorage.setItem('rk:pasang-tutup', '1');
      if (s && !localStorage.getItem('rk:sesi')) localStorage.setItem('rk:sesi', JSON.stringify(s));
      if (c && !sessionStorage.getItem('uji:ctx')) { sessionStorage.setItem('uji:ctx', '1'); localStorage.setItem('rk:ctx:' + s.user.id, JSON.stringify(c)); }
    }, [s, ctxApp || null]);
    await ctx.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(g.req(body.action, body.data, body.token)) });
    });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => galat.push('pageerror ' + e.message));
    return { ctx, page };
  }
  const lebarOk = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  // 1. semua halaman kokurikuler tiap peran (termasuk 3 tab Data Kokurikuler), 3 ukuran layar, tanpa gulir samping
  const UKURAN = { 'HP kecil': { width: 320, height: 700, hp: true }, HP: { width: 375, height: 780, hp: true }, Komputer: { width: 1366, height: 800 } };
  for (const [peran, cfg] of Object.entries(PERAN)) {
    for (const [nmUk, uk] of Object.entries(UKURAN)) {
      const { ctx, page } = await konteks(uk, cfg.s);
      const melebar = [];
      for (const r of cfg.r) {
        await page.goto(URL0 + '#' + r);
        await page.waitForTimeout(900);
        const tabs = r === '/data-koku' ? ['tema', 'kegiatan', 'kelompok'] : [''];
        for (const t of tabs) {
          if (t) { await page.click(`[data-tabkoku] [data-v="${t}"]`); await page.waitForTimeout(400); }
          const lebar = await page.evaluate(() => document.documentElement.scrollWidth);
          if (lebar > uk.width + 1) melebar.push(`${r}${t ? ' · ' + t : ''} (${lebar} px)`);
          if (nmUk !== 'HP kecil' && (peran !== 'wali' || r === '/kokurikuler')) {
            await page.screenshot({ path: path.join(OUT, `${peran}${r.replace(/\//g, '-')}${t ? '-' + t : ''}-${nmUk === 'HP' ? 'hp' : 'komputer'}.png`), fullPage: true });
          }
        }
      }
      cek(!melebar.length, `${peran} · ${nmUk}: ${cfg.r.length} halaman tanpa gulir samping`, melebar.join(', '));
      await ctx.close();
    }
  }

  // 2. menu: koordinator punya grup Kokurikuler; wali bukan koordinator tidak; operator punya Data Kokurikuler
  {
    const cekMenu = async (s, harap, nama) => {
      const { ctx, page } = await konteks(UKURAN.Komputer, s);
      await page.goto(URL0 + '#/beranda'); await page.waitForTimeout(900);
      const nav = await page.$$eval('.side a.nav', a => a.map(x => x.getAttribute('href')));
      cek(harap(nav), nama, nav.join(', '));
      await ctx.close();
    };
    await cekMenu(PERAN.koordinator.s, n => n.includes('#/koku-kelompok') && !n.includes('#/data-koku'), 'menu koordinator: Nilai Kokurikuler Kelompok');
    await cekMenu(PERAN.wali.s, n => !n.includes('#/koku-kelompok') && n.includes('#/kokurikuler'), 'menu wali (bukan koordinator): hanya Kokurikuler Kelas');
    await cekMenu(PERAN.operator.s, n => n.includes('#/koku-kelompok') && n.includes('#/data-koku'), 'menu operator: Data Kokurikuler & Nilai Kelompok');
  }

  // 3. operator: tema baru → kegiatan lintas kelas Fase C → kelompok berisi siswa kelas 5A dengan koordinator
  {
    const { ctx, page } = await konteks(UKURAN.Komputer, PERAN.operator.s);
    await page.goto(URL0 + '#/data-koku'); await page.waitForSelector('[data-tema-baru]', { timeout: 10000 });
    await page.click('[data-tema-baru]');
    await page.fill('dialog.modal [name=nama]', 'Sains di Sekitarku');
    await page.uncheck('dialog.modal [name=fase][value=A]');
    await page.check('dialog.modal [name=dimensi_ids][value=dm_d3]'); await page.check('dialog.modal [name=dimensi_ids][value=dm_d4]');
    await page.click('dialog.modal .modal-f [data-i="1"]');
    await page.waitForTimeout(900);
    cek((await page.textContent('[data-isi]')).includes('Sains di Sekitarku'), 'tema baru tampil di Daftar Tema');
    const tm = J(g.run("bacaTabel_('TemaKoku')")).find(t => t.nama === 'Sains di Sekitarku');
    cek(tm && tm.fase === 'B,C' && tm.dimensi_ids === 'dm_d3,dm_d4', 'tema tersimpan dengan fase & dimensi saran', JSON.stringify(tm));

    await page.click('[data-tabkoku] [data-v="kegiatan"]');
    await page.waitForSelector('[data-keg-baru]');
    await page.click('[data-keg-baru]');
    await page.fill('dialog.modal [name=judul]', 'Pameran Sains Fase C');
    await page.selectOption('dialog.modal [name=fase]', 'C');
    await page.selectOption('dialog.modal [name=tema_id]', tm.id);
    const dimTercentang = await page.$$eval('dialog.modal [name=dimensi_ids]:checked', a => a.map(x => x.value));
    cek(dimTercentang.join() === 'dm_d3,dm_d4', 'memilih tema mencentang dimensi sarannya', dimTercentang.join());
    await page.click('dialog.modal .modal-f [data-i="1"]');
    await page.waitForTimeout(900);
    cek((await page.textContent('[data-isi]')).includes('Pameran Sains Fase C'), 'kegiatan lintas kelas tampil di tab Kegiatan');
    await page.screenshot({ path: path.join(OUT, 'operator-data-koku-kegiatan-baru-komputer.png'), fullPage: true });

    await page.click('button:has-text("Kelompok") >> nth=-1');
    await page.waitForTimeout(700);
    cek((await page.$eval('[data-pilih-keg]', s => s.options[s.selectedIndex].textContent)).includes('Pameran Sains Fase C'), 'tombol Kelompok membuka kegiatan itu di tab Kelompok');
    await page.click('[data-kel-baru]');
    await page.waitForSelector('dialog.modal [data-calon]');
    const kelas = await page.$$eval('dialog.modal [data-semua-rb]', a => a.map(x => x.dataset.semuaRb));
    cek(kelas.join() === '5A,6A', 'calon anggota hanya kelas Fase C', kelas.join());
    await page.selectOption('dialog.modal [name=koordinator_id]', pjok.id);
    await page.check('dialog.modal [data-semua-rb="5A"]');
    const jml = await page.textContent('dialog.modal [data-jml]');
    cek(/^\d+ dipilih$/.test(jml) && parseInt(jml) > 20, 'centang "Kelas 5A" memilih semua siswanya', jml);
    await page.screenshot({ path: path.join(OUT, 'operator-kelompok-form-komputer.png') });
    await page.click('dialog.modal .modal-f [data-i="1"]');
    await page.waitForTimeout(900);
    const isi = await page.textContent('[data-isi]');
    cek(isi.includes('Kelompok 1') && isi.includes(pjok.nama) && /siswa Fase C belum masuk kelompok/.test(isi), 'kartu kelompok + peringatan siswa 6A belum berkelompok', isi.slice(0, 200));
    await page.screenshot({ path: path.join(OUT, 'operator-data-koku-kelompok-komputer.png'), fullPage: true });
    await ctx.close();
  }

  // 4. koordinator (HP): pilih kelompok baru, isi capaian → tersimpan & narasi berubah
  {
    const { ctx, page } = await konteks(UKURAN.HP, PERAN.koordinator.s);
    await page.goto(URL0 + '#/koku-kelompok'); await page.waitForSelector('[data-pilih-kel]', { timeout: 10000 });
    const opsi = await page.$$eval('[data-pilih-kel] option', a => a.map(o => o.textContent));
    cek(opsi.length === 2 && opsi.some(o => o.includes('Pameran Sains Fase C')), 'koordinator melihat 2 kelompoknya', opsi.join(' | '));
    const id = await page.$eval('[data-pilih-kel]', s => [...s.options].find(o => o.textContent.includes('Pameran')).value);
    await page.selectOption('[data-pilih-kel]', id);
    await page.waitForSelector('tr[data-aid] select[data-d="dm_d3"]', { timeout: 10000 });
    const aid = await page.$eval('tr[data-aid]', tr => tr.dataset.aid);
    await page.selectOption(`tr[data-aid="${aid}"] select[data-d="dm_d3"]`, 'Sangat Baik');
    await page.waitForTimeout(400);
    cek((await page.textContent('[data-narasi]')).includes('sangat baik pada dimensi Penalaran Kritis'), 'pratinjau narasi ikut berubah');
    await page.waitForTimeout(1600);
    const keg = J(g.run("ringkasBlok_('Kegiatan', 8)")).find(k => k.judul === 'Pameran Sains Fase C');
    const nilai = J(g.run(`bacaBlok_('Kegiatan',['${keg.id}'])['${keg.id}'].nilai`));
    cek(nilai[aid] && nilai[aid].dm_d3 === 'Sangat Baik', 'capaian tersimpan otomatis di server', JSON.stringify(nilai[aid] || {}));
    cek(await lebarOk(page), 'tabel capaian tanpa gulir samping halaman di HP');
    await page.screenshot({ path: path.join(OUT, 'koordinator-isi-capaian-hp.png'), fullPage: true });
    await ctx.close();
  }

  // 5. wali kelas 4A: kegiatan lintas kelas tampil (capaian hanya-baca, catatan bisa); formulir kegiatan memakai Daftar Tema
  {
    const { ctx, page } = await konteks(UKURAN.Komputer, PERAN.wali.s);
    await page.goto(URL0 + '#/kokurikuler'); await page.waitForSelector('[data-pilih]', { timeout: 10000 });
    await page.click('[data-pilih]:has-text("Festival Pangan Lokal")');
    await page.waitForTimeout(400);
    const isi = await page.textContent('[data-isi]');
    cek(isi.includes('Lintas kelas') && isi.includes('Kelompok Umbi-umbian'), 'kegiatan lintas kelas tampil dengan nama kelompok');
    const dis = await page.$$eval('tr[data-aid] select[data-d]', a => a.every(s => s.disabled));
    const cat = await page.$$eval('tr[data-aid] input[data-d="_catatan"]', a => a.every(s => !s.disabled));
    cek(dis && cat, 'capaian hanya-baca untuk wali kelas, catatan bisa diisi');
    await page.screenshot({ path: path.join(OUT, 'wali-kokurikuler-lintas-komputer.png'), fullPage: true });
    await page.click('[data-baru]');
    await page.waitForSelector('dialog.modal [name=tema_id]');
    const tema = await page.$$eval('dialog.modal [name=tema_id] option', a => a.map(o => o.textContent));
    cek(tema.includes('Kearifan Lokal') && tema.includes('Sains di Sekitarku') && !tema.includes('Gaya Hidup Sehat'), 'pilihan tema sesuai fase kelas (Fase B)', tema.join(' | '));
    await page.click('dialog.modal [data-x]');
    // lembar rapor
    await page.goto(URL0 + '#/rapor'); await page.waitForSelector('[data-tab]', { timeout: 10000 });
    await page.click('[data-tab] [data-v="rapor"]');
    await page.waitForSelector('[data-stage] .paper', { timeout: 20000 });
    const lembar = await page.textContent('[data-stage] .paper');
    cek(/Kegiatan Kokurikuler/.test(lembar) && /Deskripsi Capaian/.test(lembar) && lembar.includes('Festival Pangan Lokal Fase B') && lembar.includes('Tema: Kearifan Lokal') && lembar.includes('Dimensi: Kewargaan'),
      'lembar rapor: tabel kokurikuler berisi kegiatan, tema, dimensi & deskripsi');
    await page.screenshot({ path: path.join(OUT, 'wali-rapor-kokurikuler-komputer.png'), fullPage: true });
    await ctx.close();
  }

  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

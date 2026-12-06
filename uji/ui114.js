// Uji tampilan v1.14.0 di Chromium: halaman Masuk Superadmin, Pengaturan Global & WA, Pesan & Blast WA, Kontak & CRM
// untuk superadmin, operator, kepala sekolah & wali kelas di HP 320 px, HP 375 px & komputer: tanpa gulir samping,
// tanpa galat JavaScript; alur masuk superadmin, tur demo superadmin, tulis blast, dan detail kontak.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui114');
const PORT = 8770, URL0 = `http://localhost:${PORT}/`;
const DSF = Number(process.env.DSF || 1);
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const J = x => JSON.parse(JSON.stringify(x));
const pengguna = J(g.run("bacaTabel_('Pengguna')")), rombel = J(g.run("bacaTabel_('Rombel')"));
const punya = (u, p) => String(u.peran).split(',').includes(p);
const op = pengguna.find(u => punya(u, 'operator')), kep = pengguna.find(u => punya(u, 'kepsek')), sa = pengguna.find(u => punya(u, 'superadmin'));
const R4 = rombel.find(r => r.nama === '4A'), wali = pengguna.find(u => u.id === R4.wali_id);
g.run(`setSandi_('${sa.id}', 'SandiSuper123'); delProp_('GANTI_${sa.id}')`);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const sesi = (u, peran) => ({ token: tok(u, peran), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const PERAN = {
  superadmin: { s: sesi(sa, ['superadmin']), r: ['/superadmin', '/pengguna', '/pesan', '/kontak', '/beranda', '/sekolah'] },
  operator: { s: sesi(op, ['operator']), r: ['/pesan', '/kontak', '/pengguna'] },
  kepsek: { s: sesi(kep, ['kepsek']), r: ['/pesan', '/kontak'] },
  wali: { s: sesi(wali, ['guru']), r: ['/pesan', '/kontak'] },
  publik: { s: null, r: ['/masuk-superadmin', '/masuk'] },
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
  async function konteks(uk, s) {
    const ctx = await browser.newContext({ viewport: { width: uk.width, height: uk.height }, isMobile: !!uk.hp, hasTouch: !!uk.hp, serviceWorkers: 'block', deviceScaleFactor: DSF });
    await ctx.addInitScript(s => { localStorage.setItem('rk:pasang-tutup', '1'); if (s && !localStorage.getItem('rk:sesi')) localStorage.setItem('rk:sesi', JSON.stringify(s)); }, s);
    await ctx.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(g.req(body.action, body.data, body.token)) });
    });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => galat.push('pageerror ' + e.message));
    return { ctx, page };
  }

  // 1. semua halaman baru tiap peran, 3 ukuran layar, tanpa gulir samping
  const UKURAN = { 'HP kecil': { width: 320, height: 700, hp: true }, HP: { width: 375, height: 780, hp: true }, Komputer: { width: 1366, height: 800 } };
  for (const [peran, cfg] of Object.entries(PERAN)) {
    for (const [nmUk, uk] of Object.entries(UKURAN)) {
      const { ctx, page } = await konteks(uk, cfg.s);
      const melebar = [];
      for (const r of cfg.r) {
        await page.goto(URL0 + '#' + r);
        await page.waitForTimeout(900);
        const lebar = await page.evaluate(() => document.documentElement.scrollWidth);
        if (lebar > uk.width + 1) melebar.push(`${r} (${lebar} px)`);
        if (nmUk === 'HP' && ['/superadmin', '/pesan', '/kontak', '/masuk-superadmin'].includes(r)) await page.screenshot({ path: path.join(OUT, `${peran}${r.replace(/\//g, '-')}-hp.png`), fullPage: true });
        if (nmUk === 'Komputer' && ['/superadmin', '/pesan', '/kontak'].includes(r) && peran === 'superadmin') await page.screenshot({ path: path.join(OUT, `${peran}${r.replace(/\//g, '-')}-komputer.png`), fullPage: true });
      }
      cek(!melebar.length, `${peran} · ${nmUk}: ${cfg.r.length} halaman tanpa gulir samping`, melebar.join(', '));
      await ctx.close();
    }
  }

  // 2. menu: superadmin punya kelompok Superadmin & Komunikasi; wali punya Komunikasi tanpa Superadmin
  {
    const { ctx, page } = await konteks(UKURAN.Komputer, PERAN.superadmin.s);
    await page.goto(URL0 + '#/beranda'); await page.waitForTimeout(900);
    const grp = await page.$$eval('.side details[data-grp]', a => a.map(d => d.dataset.grp));
    cek(grp.includes('Superadmin') && grp.includes('Komunikasi') && grp.includes('Administrasi'), 'menu superadmin: Superadmin, Komunikasi & Administrasi', grp.join(', '));
    cek((await page.textContent('[data-u-r]')).includes('Superadmin'), 'label peran "Superadmin" di bilah atas');
    await ctx.close();
    const w = await konteks(UKURAN.Komputer, PERAN.wali.s);
    await w.page.goto(URL0 + '#/beranda'); await w.page.waitForTimeout(900);
    const g2 = await w.page.$$eval('.side details[data-grp]', a => a.map(d => d.dataset.grp));
    cek(g2.includes('Komunikasi') && !g2.includes('Superadmin'), 'menu wali: Komunikasi ada, Superadmin tidak', g2.join(', '));
    await w.page.goto(URL0 + '#/superadmin'); await w.page.waitForTimeout(700);
    cek(!w.page.url().endsWith('#/superadmin'), 'wali dialihkan dari halaman superadmin');
    await w.ctx.close();
  }

  // 3. masuk superadmin lewat formulir; login biasa dengan akun superadmin diarahkan ke halaman khusus
  {
    const { ctx, page } = await konteks(UKURAN.HP, null);
    await page.goto(URL0 + '#/masuk'); await page.waitForTimeout(600);
    await page.fill('#em', sa.email); await page.fill('#pw', 'SandiSuper123'); await page.click('button[type=submit]');
    await page.waitForFunction(() => location.hash === '#/masuk-superadmin', null, { timeout: 8000 }).catch(() => {});
    cek(page.url().endsWith('#/masuk-superadmin'), 'akun superadmin di halaman masuk biasa → diarahkan ke Masuk Superadmin');
    cek(await page.inputValue('#sa-em') === sa.email, 'email superadmin sudah terisi');
    await page.fill('#sa-pw', 'SandiSuper123'); await page.click('button[type=submit]');
    await page.waitForSelector('[data-token]', { timeout: 10000 }).catch(() => {});
    cek(page.url().endsWith('#/superadmin') && await page.isVisible('[data-token]'), 'masuk superadmin → halaman Pengaturan Global & WA');
    cek(await page.evaluate(() => !!sessionStorage.getItem('rk:sesi') && !localStorage.getItem('rk:sesi')), 'sesi superadmin hanya di sessionStorage (hilang saat browser ditutup)');
    // simpan token → tampil tersamar
    await page.fill('#tk', 'TOKENfonnte1234567');
    await page.click('[data-token] button[type=submit]');
    await page.waitForTimeout(900);
    const teks = await page.textContent('[data-token]');
    cek(/TOKE•+567/.test(teks) && !teks.includes('TOKENfonnte1234567'), 'token tersimpan & tampil tersamar', teks.slice(0, 120));
    await page.screenshot({ path: path.join(OUT, 'superadmin-token-hp.png'), fullPage: true });
    await ctx.close();
  }

  // 4. tur demo superadmin dari halaman Masuk Superadmin
  {
    const { ctx, page } = await konteks(UKURAN.HP, null);
    await page.goto(URL0 + '#/masuk-superadmin'); await page.waitForTimeout(900);
    const ada = await page.isVisible('[data-demo="superadmin"]');
    cek(ada, 'tombol demo superadmin tampil di halaman Masuk Superadmin');
    cek(!(await page.isVisible('[data-demo="wali"]')), 'tombol demo guru tidak tampil di halaman superadmin');
    if (ada) {
      await page.click('[data-demo="superadmin"]');
      await page.waitForSelector('.alert.warn', { timeout: 10000 }).catch(() => {});
      cek(page.url().endsWith('#/beranda') || page.url().endsWith('#/superadmin'), 'tur demo superadmin masuk');
      await page.goto(URL0 + '#/superadmin'); await page.waitForTimeout(1200);
      cek((await page.textContent('#view')).includes('Tur demo superadmin'), 'halaman superadmin menandai tur demo');
      await page.fill('#tk', 'zzzzzzzzzzzzzz'); await page.click('[data-token] button[type=submit]'); await page.waitForTimeout(800);
      cek((await page.textContent('.toasts')).includes('hanya untuk melihat'), 'demo superadmin tidak bisa menyimpan');
    }
    await page.goto(URL0 + '#/masuk'); await page.waitForTimeout(800);
    await ctx.close();
  }

  // 5. wali kelas menulis blast (mode demo data contoh → dicatat, tidak dikirim) dan membuka detail kontak
  {
    const { ctx, page } = await konteks(UKURAN.HP, PERAN.wali.s);
    await page.goto(URL0 + '#/pesan'); await page.waitForSelector('[data-blast]', { timeout: 10000 });
    const sasaran = await page.$$eval('#bs option', a => a.map(o => o.value));
    cek(sasaran.join() === 'ortu', 'guru hanya bisa memilih orang tua siswa', sasaran.join());
    await page.fill('#bj', 'Undangan rapat orang tua');
    await page.fill('#bp', 'Yth. {nama}, rapat orang tua kelas {kelas} hari Sabtu. — {pengirim}');
    cek((await page.textContent('[data-contoh]')).includes('Yth. '), 'contoh pesan diperbarui saat mengetik');
    await page.click('[data-pratinjau]');
    await page.waitForFunction(() => !document.querySelector('[data-blast] button[type=submit]').disabled, null, { timeout: 8000 }).catch(() => {});
    const tombol = await page.textContent('[data-blast] button[type=submit]');
    cek(/Kirim ke \d+ penerima/.test(tombol), 'pratinjau menghitung penerima', tombol);
    cek(!(await page.textContent('[data-contoh]')).includes('{'), 'contoh pesan memakai data penerima pertama');
    await page.screenshot({ path: path.join(OUT, 'wali-pesan-pratinjau-hp.png'), fullPage: true });
    await page.click('[data-blast] button[type=submit]');
    await page.click('dialog.modal .modal-f [data-i="1"]');
    await page.waitForSelector('[data-isi-pesan] .card .badge', { timeout: 10000 }).catch(() => {});
    const riw = await page.textContent('[data-isi-pesan]');
    cek(riw.includes('Undangan rapat orang tua'), 'blast tampil di riwayat setelah dikirim');
    cek(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'riwayat blast tanpa gulir samping di HP');
    await page.screenshot({ path: path.join(OUT, 'wali-pesan-riwayat-hp.png'), fullPage: true });
    await page.goto(URL0 + '#/kontak'); await page.waitForSelector('[data-detail]', { timeout: 10000 });
    await page.click('[data-detail]');
    await page.waitForSelector('dialog.modal [data-icatat]');
    await page.fill('dialog.modal [data-ir]', 'Menanyakan jadwal rapat');
    await page.click('dialog.modal [data-icatat]');
    await page.waitForTimeout(700);
    cek((await page.textContent('dialog.modal [data-riw]')).includes('Menanyakan jadwal rapat'), 'interaksi tercatat di detail kontak');
    cek(await page.evaluate(() => { const d = document.querySelector('dialog.modal'); return d.scrollWidth <= d.clientWidth + 1; }), 'detail kontak muat di layar HP');
    await page.screenshot({ path: path.join(OUT, 'wali-kontak-detail-hp.png') });
    await ctx.close();
  }

  // 6. kepala sekolah: tab antrean menampilkan nomor tersamar
  {
    const { ctx, page } = await konteks(UKURAN.Komputer, PERAN.kepsek.s);
    await page.goto(URL0 + '#/pesan'); await page.waitForSelector('[data-tab]', { timeout: 10000 });
    await page.click('[data-tab] [data-v="antrean"]');
    await page.waitForSelector('[data-st]', { timeout: 10000 });
    const t = await page.textContent('[data-isi-pesan]');
    cek(t.includes('••••') && t.includes('Demo'), 'antrean untuk kepala sekolah: nomor tersamar, status Demo');
    await page.screenshot({ path: path.join(OUT, 'kepsek-antrean-komputer.png'), fullPage: true });
    await ctx.close();
  }

  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// Uji tampilan v1.9.0 di Chromium: frontend asli (app/) + backend emulator (Kode.gs v1.9.0) lewat intersepsi fetch.
// Mencakup: pilihan "Ini komputer bersama" + keluar otomatis 30 menit (jam palsu Playwright),
// laporan galat JavaScript ke sheet Galat, dan pengaturan + tombol laporan galat di halaman operator.
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = process.env.APP || path.join(__dirname, '..');
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui19');
const DSF = Number(process.env.DSF || 1);
const PORT = 8766;
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const bersih = x => JSON.parse(JSON.stringify(x));
const op = bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`));
const TOP = g.run(`buatSesi_({u:'${op.id}', r:['operator'], n:'${op.nama}'})`);
const galatRows = () => bersih(g.run("bacaTabel_('Galat')"));

const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]); if (f === '/') f = '/index.html';
  // v1.14: config.js tidak ikut paket → alamat tiruan (panggilan server dicegat)
  if (f === "/js/config.js" && !fs.existsSync(path.join(APP, f))) { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end("window.CONFIG={GAS_URL:'https://script.google.com/macros/s/UJI/exec'};"); }
  const p = path.join(APP, f);
  if (!p.startsWith(APP) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const ext = path.extname(p).slice(1);
  res.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' }[ext] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT);
const URL0 = `http://localhost:${PORT}/`;

(async () => {
  const browser = await chromium.launch();
  const galat = [], lulus = [];
  const cek = (kondisi, nama, info = '') => { (kondisi ? lulus : galat).push(nama + (kondisi || !info ? '' : ': ' + info)); };
  const DIHARAPKAN = /Uji galat ui19/;
  async function konteks(sesi) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: DSF, serviceWorkers: 'block' });
    if (sesi) await ctx.addInitScript(s => { if (!localStorage.getItem('rk:sesi')) localStorage.setItem('rk:sesi', JSON.stringify(s)); }, sesi);
    await ctx.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      const out = g.req(body.action, body.data, body.token);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
    });
    return ctx;
  }
  async function halaman(ctx) {
    const page = await ctx.newPage();
    page.on('pageerror', e => { if (!DIHARAPKAN.test(e.message)) galat.push('pageerror: ' + e.message); });
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|favicon|ERR_/.test(m.text()) && !DIHARAPKAN.test(m.text())) galat.push('console: ' + m.text()); });
    return page;
  }
  const teksToast = page => page.evaluate(() => [...document.querySelectorAll('.toast, [class*=toast]')].map(x => x.textContent).join(' | '));
  const masuk = page => page.evaluate(() => ({ ss: sessionStorage.getItem('rk:sesi'), ls: localStorage.getItem('rk:sesi'), hash: location.hash }));

  /* ---------- A. Komputer bersama: sesi di sessionStorage, peringatan di menit 29, keluar di menit 30 ---------- */
  let ctx = await konteks(null);
  let page = await halaman(ctx);
  await page.clock.install({ time: new Date('2026-12-07T07:30:00+07:00') });
  await page.goto(URL0 + '#/masuk');
  await page.waitForSelector('[data-bersama]');
  await page.waitForSelector('[data-demo="wali"]', { timeout: 15000 });
  cek(!(await page.isChecked('[data-bersama]')), 'kotak "komputer bersama" awalnya tidak dicentang');
  await page.check('[data-bersama]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '1-masuk-komputer-bersama.png') });
  await page.click('[data-demo="wali"]');
  await page.waitForFunction(() => location.hash.startsWith('#/beranda'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  let m = await masuk(page);
  cek(!!m.ss && !m.ls, 'sesi komputer bersama hanya di sessionStorage', JSON.stringify(m));

  // tab baru = sesi baru (sessionStorage tidak ikut) → tidak ikut masuk
  const tab2 = await halaman(ctx);
  await tab2.goto(URL0 + '#/beranda');
  await tab2.waitForTimeout(1500);
  cek(/#\/(masuk|$)/.test(await tab2.evaluate(() => location.hash || '#/')) || (await tab2.$('[data-f] [data-bersama]')) !== null,
    'tab baru tidak ikut masuk (seperti browser yang ditutup lalu dibuka)', await tab2.evaluate(() => location.hash));
  await tab2.close();

  await page.clock.fastForward('29:10');
  await page.waitForTimeout(500);
  let t = await teksToast(page);
  cek(/keluar otomatis dalam 1 menit/.test(t), 'peringatan muncul di menit ke-29', t);
  await page.screenshot({ path: path.join(OUT, '2-peringatan-1-menit.png') });
  // ada sentuhan → hitungan mulai lagi
  await page.mouse.click(640, 20);
  await page.clock.fastForward('02:00');
  await page.waitForTimeout(300);
  m = await masuk(page);
  cek(!!m.ss && !/masuk/.test(m.hash), 'sentuhan setelah peringatan → tetap masuk', JSON.stringify(m));
  t = await teksToast(page);
  cek(!/keluar otomatis dalam 1 menit/.test(t), 'peringatan hilang setelah layar disentuh', t);
  await page.clock.fastForward('29:30');
  await page.waitForTimeout(300);
  await page.clock.fastForward('01:00');
  await page.waitForTimeout(800);
  m = await masuk(page);
  t = await teksToast(page);
  cek(!m.ss && !m.ls && /#\/masuk/.test(m.hash), 'tanpa aktivitas 30 menit → keluar otomatis ke halaman masuk', JSON.stringify(m));
  cek(/keluar otomatis karena 30 menit/.test(t), 'pesan keluar otomatis tampil', t);
  const sisa = await page.evaluate(() => Object.keys(localStorage).filter(k => /^rk:(c:|boot:)/.test(k) && !/^rk:c:-:/.test(k)));   // rk:c:-: = data publik (profil sekolah)
  cek(sisa.length === 0, 'salinan data (cache & boot) dibuang saat keluar', sisa.join(','));
  cek(await page.isChecked('[data-bersama]'), 'pilihan "komputer bersama" diingat di perangkat ini');
  await page.screenshot({ path: path.join(OUT, '3-keluar-otomatis.png') });
  await ctx.close();

  /* ---------- B. Perangkat pribadi: 31 menit diam tetap masuk; galat JS dilaporkan; pengaturan laporan galat ---------- */
  ctx = await konteks({ token: TOP, user: { id: op.id, nama: op.nama, peran: ['operator'], email: op.email } });
  page = await halaman(ctx);
  await page.clock.install({ time: new Date('2026-12-07T07:30:00+07:00') });
  await page.goto(URL0 + '#/sekolah');
  await page.waitForSelector('input[name=email_laporan_galat]', { timeout: 15000 });
  await page.clock.fastForward('31:00');
  await page.waitForTimeout(500);
  m = await masuk(page);
  cek(!!m.ls && /#\/sekolah/.test(m.hash), 'perangkat pribadi: 31 menit diam tetap masuk', JSON.stringify(m));

  const n0 = galatRows().length;
  // (jam palsu Playwright menelan galat di dalam setTimeout, jadi galat dipicu lewat klik tombol sungguhan)
  await page.evaluate(() => {
    const b = document.createElement('button'); b.id = 'uji-galat'; b.textContent = 'uji'; Object.assign(b.style, { position: 'fixed', top: '50%', left: '50%', zIndex: 99999 });
    b.addEventListener('click', () => { Promise.reject(new Error('Uji galat ui19: janji ditolak')); throw new Error('Uji galat ui19: tombol rusak'); });
    document.body.append(b);
  });
  await page.click('#uji-galat');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.getElementById('uji-galat').remove(); document.querySelectorAll('.toast-x').forEach(x => x.click()); });
  const baru = galatRows().slice(n0).filter(r => DIHARAPKAN.test(r.pesan));
  cek(baru.length === 2 && baru.every(r => r.sumber === 'browser' && /^web \d+\.\d+\.\d+/.test(r.kode) && r.aksi === '#/sekolah'),
    'galat JavaScript & janji ditolak tercatat di sheet Galat (sumber browser, rute, versi)', JSON.stringify(baru));
  cek(baru.some(r => /:\d+:\d+/.test(r.detail)), 'lokasi galat (file:baris:kolom) ikut tercatat', JSON.stringify(baru.map(r => r.detail.slice(0, 80))));

  // isi alamat laporan → simpan → kirim sekarang
  await page.fill('input[name=email_laporan_galat]', 'tim.it@contoh-sekolah.sch.id');
  await page.click('form[data-notif] button[type=submit]');
  await page.waitForTimeout(1200);
  const tersimpan = bersih(g.run('pengaturan_()')).email_laporan_galat;
  cek(tersimpan === 'tim.it@contoh-sekolah.sch.id', 'alamat laporan galat tersimpan', tersimpan);
  const mail0 = g._mails.length;
  await page.click('[data-lapor-galat]');
  await page.waitForTimeout(1200);
  t = await teksToast(page);
  cek(/Laporan dikirim ke tim\.it@contoh-sekolah\.sch\.id/.test(t), 'tombol "Kirim laporan galat sekarang" → toast terkirim', t);
  const surat = g._mails.slice(mail0)[0];
  cek(surat && /galat dalam 24 jam/.test(surat.subject) && /Uji galat ui19/.test(surat.body || surat.htmlBody || ''), 'email laporan memuat galat dari browser', surat && surat.subject);
  await page.$eval('input[name=email_laporan_galat]', el => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '4-pengaturan-laporan-galat.png') });
  // alamat salah → ditolak
  await page.fill('input[name=email_laporan_galat]', 'bukan-email');
  await page.click('form[data-notif] button[type=submit]');
  await page.waitForTimeout(1000);
  t = await teksToast(page);
  cek(/email/i.test(t) && bersih(g.run('pengaturan_()')).email_laporan_galat === 'tim.it@contoh-sekolah.sch.id', 'alamat tidak valid ditolak', t);
  await ctx.close();

  await browser.close(); server.close();
  console.log(lulus.map(x => '✓ ' + x).join('\n'));
  console.log(galat.length ? 'GALAT:\n' + galat.map(x => '✗ ' + x).join('\n') : `UI OK — ${lulus.length} pemeriksaan, 4 tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });

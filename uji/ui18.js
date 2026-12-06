// Uji tampilan v1.8.0 di Chromium: frontend asli (app/) + backend emulator (Kode.gs v1.8.0) lewat intersepsi fetch.
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = process.env.APP || path.join(__dirname, '..');
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui18');
const DSF = Number(process.env.DSF || 1);
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const bersih = x => JSON.parse(JSON.stringify(x));
const R4 = bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='4A'})[0]`));
const wali = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`));
const op = bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const TW = tok(wali, ['guru']), TOP = tok(op, ['operator']);
// skenario: 2 catatan wali kosong, guru PJOK punya email asli
const wd = g.req('waliData', { rombel_id: R4.id, periode_id: P }, TW).data;
g.req('simpanWali', { rombel_id: R4.id, periode_id: P, changes: [{ anggota_id: wd.anggota[0].id, field: 'catatan', value: '' }, { anggota_id: wd.anggota[1].id, field: 'catatan', value: '' }] }, TW);
const pjok = bersih(g.run("bacaTabel_('Pengguna')")).find(u => /pjok@/.test(u.email));
g.run(`upsert_('Pengguna','id',[{id:'${pjok.id}', email:'dimas.guru@contoh-sekolah.sch.id'}],['email'])`);

const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]); if (f === '/') f = '/index.html';
  // v1.14: config.js tidak ikut paket → alamat tiruan (panggilan server dicegat)
  if (f === "/js/config.js" && !fs.existsSync(path.join(APP, f))) { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end("window.CONFIG={GAS_URL:'https://script.google.com/macros/s/UJI/exec'};"); }
  const p = path.join(APP, f);
  if (!p.startsWith(APP) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const ext = path.extname(p).slice(1);
  res.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' }[ext] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(8765);

(async () => {
  const browser = await chromium.launch();
  const galat = [];
  async function halaman(user, token, ctxLS) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: DSF, serviceWorkers: 'block' });
    await ctx.addInitScript(([s, c]) => { localStorage.setItem('rk:sesi', JSON.stringify(s)); localStorage.setItem('rk:ctx', JSON.stringify(c)); }, [{ token, user }, ctxLS]);
    await ctx.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      const out = g.req(body.action, body.data, body.token);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => galat.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|favicon|ERR_/.test(m.text())) galat.push('console: ' + m.text()); });
    return page;
  }
  const tunggu = ms => new Promise(r => setTimeout(r, ms));
  const uWali = { id: wali.id, nama: wali.nama, peran: ['guru'], email: wali.email };
  const ctxW = { rombel: R4.id, jenis: 'SAS', tabRapor: 'leger' };

  // 1. Leger SAS: daftar kekurangan wali + tombol Ingatkan guru
  let page = await halaman(uWali, TW, ctxW);
  await page.goto('http://localhost:8765/#/rapor');
  await page.waitForSelector('[data-ingatkan]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const teksWali = await page.textContent('.alert.err');
  if (!/Catatan wali kelas belum diisi/.test(teksWali)) galat.push('daftar kekurangan wali tidak tampil: ' + teksWali);
  await page.screenshot({ path: path.join(OUT, '1-leger-kekurangan.png') });
  await page.click('[data-ingatkan]');
  await page.click('dialog .modal-f button:has-text("Kirim pengingat")');
  await page.waitForSelector('dialog:has-text("Pengingat dikirim ke 1 guru")', { timeout: 10000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, '2-ingatkan-hasil.png') });
  const isiModal = await page.textContent('dialog');
  if (!/Pengingat dikirim lewat email/.test(isiModal) || !/Belum ada email\/WA/.test(isiModal)) galat.push('isi hasil ingatkan: ' + isiModal);
  await page.click('dialog .modal-f button');
  // tombol rute → halaman /kelas
  await page.click('[data-ke-rute="/kelas"]');
  await page.waitForSelector('table.tbl-kartu', { timeout: 10000 });
  if (!/#\/kelas/.test(page.url())) galat.push('tidak pindah ke /kelas: ' + page.url());

  // 2. Tab pengajuan: kekurangan wali tampil, ajukan → ditolak dengan pesan
  await page.goto('http://localhost:8765/#/rapor');
  await page.waitForSelector('[data-tab] button[data-v=ajukan]', { timeout: 15000 });
  await page.click('[data-tab] button[data-v=ajukan]');
  await page.waitForSelector('[data-ajukan]', { timeout: 15000 }).catch(async e => { await page.screenshot({ path: path.join(OUT, 'debug.png') }); throw e; });
  await page.waitForTimeout(400);
  if (!/Catatan wali kelas belum diisi/.test(await page.textContent('[data-isi]'))) galat.push('kekurangan wali tidak tampil di tab pengajuan');
  await page.click('[data-ajukan]');
  await page.click('dialog .modal-f button:has-text("Ajukan")');
  await page.waitForSelector('text=Lengkapi dulu data wali kelas', { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '3-ajukan-ditolak.png') });
  await page.context().close();

  // 3. Operator: pengaturan jumlah TP
  const uOp = { id: op.id, nama: op.nama, peran: ['operator'], email: op.email };
  page = await halaman(uOp, TOP, {});
  await page.goto('http://localhost:8765/#/sekolah');
  await page.waitForSelector('select[name=deskripsi_jumlah_tp]', { timeout: 15000 });
  const v0 = await page.$eval('select[name=deskripsi_jumlah_tp]', s => s.value);
  if (v0 !== '2') galat.push('nilai awal pilihan jumlah TP: ' + v0);
  await page.$eval('form[data-aturan]', f => f.scrollIntoView());
  await page.screenshot({ path: path.join(OUT, '4-pengaturan-jumlah-tp.png') });
  // 5A sedang diajukan → ubah ke 3 ditolak
  await page.selectOption('select[name=deskripsi_jumlah_tp]', '3');
  await page.click('form[data-aturan] button[type=submit]');
  await page.waitForSelector('text=Pengaturan deskripsi belum bisa diubah', { timeout: 10000 });
  await page.context().close();

  // 4. Halaman deskripsi guru: kalimat 2 TP
  const mrMat = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R4.id}'})`)).find(m => g.run(`cariId_('Mapel','${m.mapel_id}').nama`) === 'Matematika');
  page = await halaman(uWali, TW, { rombel: R4.id, mr: mrMat.id });
  await page.goto('http://localhost:8765/#/deskripsi');
  await page.waitForTimeout(2500);
  const teks = await page.textContent('main, body');
  const cocok = teks.match(/[^.]{0,120} dan [^.]{0,120}\./g) || [];
  if (!/Perlu bimbingan dalam [^.]+ dan /.test(teks) && !/ dalam [^.]+ dan [^.]+\./.test(teks)) galat.push('deskripsi 2 TP tidak terlihat di halaman /deskripsi');
  await page.screenshot({ path: path.join(OUT, '5-deskripsi-2tp.png') });
  await page.context().close();

  // 5. Pratinjau rapor dengan 3 TP per kalimat: tata letak tetap rapi
  g.run("upsert_('Pengaturan','key',[{key:'deskripsi_jumlah_tp', value:'3'}],['value'])");
  page = await halaman(uWali, TW, { rombel: R4.id, jenis: 'SAS', tabRapor: 'rapor' });
  await page.goto('http://localhost:8765/#/rapor');
  await page.waitForSelector('.paper', { timeout: 15000 });
  await page.waitForTimeout(1500);
  const tabel = await page.$('.paper table:has-text("Capaian")') || await page.$('.paper');
  await tabel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(OUT, '6-rapor-3tp.png') });
  const desk = await page.textContent('.paper');
  if (!/, serta /.test(desk) && !/ dan /.test(desk)) galat.push('rapor tidak memuat kalimat multi-TP');
  await page.context().close();
  g.run("upsert_('Pengaturan','key',[{key:'deskripsi_jumlah_tp', value:'2'}],['value'])");

  await browser.close(); server.close();
  console.log(galat.length ? 'GALAT:\n' + galat.join('\n') : 'UI OK — 6 tangkapan layar di ' + OUT);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });

// Uji tampilan v1.10.0 di Chromium: frontend asli + backend emulator lewat intersepsi fetch.
// Mencakup: penjelasan sumatif, mode Remedial di grid nilai, catatan formatif, pilihan bobot siap pakai,
// aturan rapor operator (remedial, bobot bawaan, label kokurikuler), dan tingkat kelas mapel.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = process.env.APP || path.join(__dirname, '..');
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui110');
const DSF = Number(process.env.DSF || 1);
const PORT = 8767, URL0 = `http://localhost:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const bersih = x => JSON.parse(JSON.stringify(x));
const P = g.run('periodeAktif_().id');
const op = bersih(g.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
const kepsek = bersih(g.run("bacaTabel_('Pengguna').filter(function(u){return u.peran==='kepsek'})[0]"));
const R4 = bersih(g.run("bacaTabel_('Rombel').filter(function(r){return r.nama==='4A'})[0]"));
const R5 = bersih(g.run("bacaTabel_('Rombel').filter(function(r){return r.nama==='5A'})[0]"));
const wali = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const TW = tok(wali, ['guru']), TOP = tok(op, ['operator']), TKS = tok(kepsek, ['kepsek']);
// mapel 4A yang diisi wali sendiri (tanpa guru pengampu lain) dan punya TP
const MR = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R4.id}' && (!m.guru_id || m.guru_id==='${wali.id}')})`))
  .find(m => g.req('bukuNilai', { mr_id: m.id, periode_id: P }, TW).data.lm.length);
const B0 = g.req('bukuNilai', { mr_id: MR.id, periode_id: P }, TW).data;
const KKTP = Number(MR.kktp);
const S0 = B0.siswa[0].id, S1 = B0.siswa[1].id, TP1 = B0.lm[0].tp[0].id;
// siswa 1: TP 1 di bawah KKTP (perlu remedial); siswa 2: TP 1 sudah tuntas
g.req('simpanNilai', { mr_id: MR.id, periode_id: P, changes: [{ t: 'tp', a: S0, k: TP1, v: KKTP - 20 }, { t: 'tp', a: S1, k: TP1, v: 95 }] }, TW);
const buku = () => g.req('bukuNilai', { mr_id: MR.id, periode_id: P }, TW).data;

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

(async () => {
  const browser = await chromium.launch();
  const galat = [], lulus = [];
  const cek = (kondisi, nama, info = '') => { (kondisi ? lulus : galat).push(nama + (kondisi || info === '' ? '' : ': ' + info)); };
  async function halaman(user, token, ctxLS) {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: DSF, serviceWorkers: 'block' });
    await ctx.addInitScript(([s, c]) => {
      if (!localStorage.getItem('rk:sesi')) { localStorage.setItem('rk:sesi', JSON.stringify(s)); localStorage.setItem('rk:ctx', JSON.stringify(c)); }
    }, [{ token, user }, ctxLS]);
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
  const teksToast = page => page.evaluate(() => [...document.querySelectorAll('.toast, [class*=toast]')].map(x => x.textContent).join(' | '));
  const tutupToast = page => page.evaluate(() => document.querySelectorAll('.toast-x').forEach(x => x.click()));
  const sel = (ri, ci) => `[data-grid] td[data-ri="${ri}"][data-ci="${ci}"]`;
  const ketik = async (page, ri, ci, v) => { await page.click(sel(ri, ci)); await page.keyboard.type(String(v)); await page.keyboard.press('Enter'); };
  const uWali = { id: wali.id, nama: wali.nama, peran: ['guru'], email: wali.email };
  const uOp = { id: op.id, nama: op.nama, peran: ['operator'], email: op.email };

  /* ---------- 1. Grid nilai: penjelasan sumatif + mode remedial ---------- */
  let page = await halaman(uWali, TW, { rombel: R4.id, mr: MR.id });
  await page.goto(URL0 + '#/nilai');
  await page.waitForSelector('[data-mode]', { timeout: 15000 });
  await page.waitForTimeout(500);
  const judul = await page.textContent('main');
  cek(/Sumatif per TP/.test(judul), 'judul halaman menyebut nilai sumatif per TP');
  cek(await page.isVisible('text=Isi nilai sumatif di sini'), 'penjelasan sumatif vs formatif tampil');
  const lencana = await page.textContent('[data-mode] button[data-v=rem]');
  cek(/Remedial\s*\d+/.test(lencana), 'tombol Remedial menunjukkan jumlah TP yang perlu remedial', lencana);
  // kolom TP 1 = indeks 2 (setelah No & Nama)
  const awal0 = await page.textContent(sel(0, 2));
  cek(String(awal0).trim() === String(KKTP - 20), 'nilai awal siswa 1 tampil apa adanya', awal0);
  await page.screenshot({ path: path.join(OUT, '1-grid-sumatif-penjelasan.png') });

  await page.click('[data-mode] button[data-v=rem]');
  await page.waitForSelector('[data-mode] button[data-v=rem].on');
  await page.waitForTimeout(300);
  const hdr = await page.textContent('[data-grid] thead');
  cek(/Remedial/.test(hdr), 'mode Remedial: kolom TP berganti menjadi kolom remedial');
  cek(/✓/.test(await page.textContent(sel(1, 2))), 'siswa yang sudah tuntas ditandai ✓ (tidak perlu remedial)');
  const petunjuk = (await page.textContent(sel(0, 2))).trim();
  cek(petunjuk === 'awal ' + (KKTP - 20) && /perlu/.test(await page.getAttribute(sel(0, 2), 'class')), 'sel yang perlu remedial diberi warna dan menampilkan nilai awal', petunjuk);
  await ketik(page, 0, 2, 90);
  await page.waitForTimeout(2500);
  let b = buku();
  cek(b.nilai.rem[S0] && b.nilai.rem[S0][TP1] === 90 && b.nilai.tp[S0][TP1] === KKTP - 20, 'nilai remedial tersimpan di server, nilai awal tetap', JSON.stringify(b.nilai.rem));
  cek(/naik/.test(await page.getAttribute(sel(0, 2), 'class')), 'sel remedial yang membuat tuntas diberi warna "naik"');
  // TP yang sudah tuntas tidak bisa diisi remedial
  await ketik(page, 1, 2, 80);
  await page.waitForTimeout(1200);
  const t1 = await teksToast(page);
  cek(/remedial hanya untuk nilai di bawah KKTP/i.test(t1), 'mengisi remedial untuk TP yang sudah tuntas → diberi tahu & dilewati', t1);
  await page.waitForTimeout(1500);
  b = buku();
  cek(!(b.nilai.rem[S1] || {})[TP1], 'remedial untuk TP tuntas tidak terkirim ke server', JSON.stringify(b.nilai.rem[S1]));
  await tutupToast(page);
  await page.click(sel(0, 1));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '2-grid-mode-remedial.png') });

  // mode diingat; kembali ke nilai sumatif: sel menunjukkan "awal → setelah remedial"
  await page.reload();
  await page.waitForSelector('[data-mode] button[data-v=rem].on', { timeout: 15000 });
  cek(true, 'mode Remedial diingat setelah halaman dimuat ulang');
  await page.click('[data-mode] button[data-v=awal]');
  await page.waitForTimeout(400);
  const panah = (await page.textContent(sel(0, 2))).trim();
  cek(panah === `${KKTP - 20} → ${KKTP}`, 'mode sumatif menunjukkan nilai awal → nilai setelah remedial (aturan bawaan: paling tinggi KKTP)', panah);

  /* ---------- 2. Catatan formatif ---------- */
  await page.waitForSelector('#catatan-formatif');
  await page.fill('#catatan-formatif', 'Sudah lancar membaca, perlu latihan menulis huruf sambung.');
  await page.click('[data-simpan-formatif]');
  await page.waitForTimeout(1200);
  cek(/Catatan formatif disimpan/.test(await teksToast(page)), 'catatan formatif: toast tersimpan');
  cek(buku().catatan[S0] === 'Sudah lancar membaca, perlu latihan menulis huruf sambung.', 'catatan formatif tersimpan di server');
  await tutupToast(page);
  await page.$eval('#catatan-formatif', el => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, '3-catatan-formatif.png') });
  // tutup penjelasan → tidak muncul lagi
  await page.click('[data-tutup-info-sumatif]');
  await page.reload();
  await page.waitForSelector('[data-mode]', { timeout: 15000 });
  await page.waitForTimeout(400);
  cek(!(await page.isVisible('text=Isi nilai sumatif di sini')), 'penjelasan sumatif yang ditutup tidak muncul lagi');

  /* ---------- 3. Bobot: pilihan siap pakai ---------- */
  await page.goto(URL0 + '#/sumatif');
  await page.waitForSelector('[data-bobot]', { timeout: 15000 });
  await page.click('[data-bobot]');
  await page.waitForSelector('dialog [data-preset="1,0,1"]');
  await page.click('dialog [data-preset="1,0,1"]');
  const nb = await page.$$eval('dialog input[name^=bobot_]', a => a.map(x => x.value).join(','));
  cek(nb === '1,0,1', 'tombol "Sumatif TP + SAS" mengisi bobot 1 : 0 : 1', nb);
  await page.waitForTimeout(450);   // tunggu animasi dialog selesai
  await page.screenshot({ path: path.join(OUT, '4-bobot-pilihan-siap-pakai.png') });
  await page.click('dialog .modal-f button:has-text("Simpan")');
  await page.waitForTimeout(1200);
  const mrS = bersih(g.run(`cariId_('MapelRombel','${MR.id}')`));
  cek([mrS.bobot_tp, mrS.bobot_lm, mrS.bobot_as].map(Number).join(',') === '1,0,1', 'bobot tersimpan di server', JSON.stringify(mrS));
  await page.context().close();

  /* ---------- 4. Operator: aturan rapor ---------- */
  page = await halaman(uOp, TOP, {});
  await page.goto(URL0 + '#/sekolah');
  await page.waitForSelector('select[name=aturan_remedial]', { timeout: 15000 });
  cek(await page.$eval('select[name=aturan_remedial]', s => s.value) === 'kktp', 'aturan remedial bawaan: kktp');
  await page.$eval('form[data-aturan]', f => f.scrollIntoView());
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, '5-aturan-rapor.png') });
  // 5A (STS) sedang diajukan di data contoh → aturan remedial belum bisa diubah
  await page.selectOption('select[name=aturan_remedial]', 'tertinggi');
  await page.click('form[data-aturan] button[type=submit]');
  await page.waitForSelector('text=Aturan ini belum bisa diubah', { timeout: 10000 }).then(() => cek(true, 'ganti aturan selagi rapor diajukan → ditolak dengan pesan jelas'), () => cek(false, 'ganti aturan selagi rapor diajukan → ditolak dengan pesan jelas', 'pesan tidak muncul'));
  await tutupToast(page);
  g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'uji tampilan' }, TKS);
  await page.click('[data-label-koku^="Sangat Berkembang"]');
  cek(/^Sangat Berkembang,Berkembang Sesuai Harapan/.test(await page.inputValue('input[name=label_kokurikuler]')), 'tombol label kokurikuler mengisi kolom label');
  await page.click('form[data-aturan] button[type=submit]');
  await page.waitForTimeout(1500);
  let pg = bersih(g.run('pengaturan_()'));
  cek(pg.aturan_remedial === 'tertinggi' && /^Sangat Berkembang/.test(pg.label_kokurikuler), 'aturan remedial & label kokurikuler tersimpan', pg.aturan_remedial + ' | ' + pg.label_kokurikuler);
  cek(/Aturan rapor disimpan/.test(await teksToast(page)), 'toast "Aturan rapor disimpan"');
  await tutupToast(page);
  // terapkan bobot ke semua mapel-kelas
  await page.selectOption('select[name=bobot_bawaan]', '1,0,2');
  await page.click('[data-terapkan-bobot]');
  await page.waitForSelector('dialog:has-text("Terapkan bobot ke semua mapel-kelas?")');
  await page.waitForTimeout(450);   // tunggu animasi dialog selesai
  await page.screenshot({ path: path.join(OUT, '6-terapkan-bobot.png') });
  await page.click('dialog .modal-f button:has-text("Terapkan")');
  await page.waitForTimeout(1800);
  const tB = await teksToast(page);
  cek(/mapel-kelas diperbarui/.test(tB), 'terapkan bobot → toast jumlah mapel-kelas', tB);
  const mrSemua = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R4.id}'})`));
  cek(mrSemua.every(m => [m.bobot_tp, m.bobot_lm, m.bobot_as].map(Number).join(',') === '1,0,2') && g.run('pengaturan_().bobot_bawaan') === '1,0,2', 'bobot 1 : 0 : 2 diterapkan ke semua mapel 4A dan menjadi bawaan');
  await tutupToast(page);

  /* ---------- 5. Operator: mapel per tingkat kelas ---------- */
  await page.goto(URL0 + '#/mapel');
  await page.waitForSelector('[data-mapel]', { timeout: 15000 });
  const baris = await page.textContent('tr:has-text("Koding dan Kecerdasan Artifisial")');
  cek(/Kelas 5, 6/.test(baris), 'daftar mapel: KKA "Kelas 5, 6"', baris);
  cek(/Semua/.test(await page.textContent('tr:has-text("Matematika")')), 'daftar mapel: Matematika "Semua"');
  const kka = bersih(g.run("bacaTabel_('Mapel').filter(function(m){return m.singkatan==='KKA'})[0]"));
  await page.click(`[data-mapel="${kka.id}"]`);
  await page.waitForSelector('dialog input[name=tingkat_kelas]');
  const centang = await page.$$eval('dialog input[name=tingkat_kelas]', a => a.filter(x => x.checked).map(x => x.value).join(','));
  cek(centang === '5,6', 'formulir mapel: kelas 5 dan 6 tercentang', centang);
  await page.waitForTimeout(450);   // tunggu animasi dialog selesai
  await page.screenshot({ path: path.join(OUT, '7-mapel-tingkat-kelas.png') });
  await page.uncheck('dialog input[name=tingkat_kelas][value="5"]');
  await page.click('dialog .modal-f button:has-text("Simpan")');
  await page.waitForTimeout(1500);
  cek(g.run(`cariId_('Mapel','${kka.id}').tingkat_kelas`) === '6', 'tingkat KKA tersimpan "6"');
  cek(/Kelas 6/.test(await page.textContent('tr:has-text("Koding dan Kecerdasan Artifisial")')), 'daftar mapel diperbarui');
  // semua centang dilepas → ditolak
  await page.click(`[data-mapel="${kka.id}"]`);
  await page.waitForSelector('dialog input[name=tingkat_kelas]');
  await page.uncheck('dialog input[name=tingkat_kelas][value="6"]');
  await page.click('dialog .modal-f button:has-text("Simpan")');
  await page.waitForTimeout(1200);
  const tM = (await teksToast(page)) + ' ' + (await page.evaluate(() => (document.querySelector('dialog[open]') || {}).textContent || ''));
  cek(/minimal satu tingkat/.test(tM) && g.run(`cariId_('Mapel','${kka.id}').tingkat_kelas`) === '6', 'tanpa tingkat kelas → ditolak, data tetap', tM.slice(0, 200));
  await page.context().close();

  await browser.close(); server.close();
  console.log(lulus.map(x => '✓ ' + x).join('\n'));
  console.log(galat.length ? 'GALAT:\n' + galat.map(x => '✗ ' + x).join('\n') : `UI OK — ${lulus.length} pemeriksaan, 7 tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });

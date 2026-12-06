// Uji tampilan v1.11.0 di Chromium: frontend asli + backend emulator lewat intersepsi fetch.
// Mencakup: halaman Buku Induk (pratinjau, PDF), surat keterangan pindah dari Data Siswa,
// ekspor e-Rapor (.xlsx) dari Leger, halaman Privasi, pemberitahuan privasi di portal orang tua,
// dan pemeriksaan retensi data kontak di Pengaturan Sekolah.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui111');
const DSF = Number(process.env.DSF || 1);
const PORT = 8768, URL0 = `http://localhost:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });
const JSZip = require(path.join(APP, 'js', 'vendor', 'jszip.min.js'));

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const bersih = x => JSON.parse(JSON.stringify(x));
const P = g.run('periodeAktif_().id');
const op = bersih(g.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
const R4 = bersih(g.run("bacaTabel_('Rombel').filter(function(r){return r.nama==='4A'})[0]"));
const wali = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const TW = tok(wali, ['guru']), TOP = tok(op, ['operator']);
const pindah = bersih(g.run("bacaTabel_('Siswa').filter(function(s){return s.status==='pindah'})[0]"));
const anggota4 = bersih(g.run(`bacaTabel_('Anggota').filter(function(a){return a.rombel_id==='${R4.id}'})`));
const siswaOrtu = bersih(g.run(`cariId_('Siswa','${anggota4[0].siswa_id}')`));
const TOR = g.run(`buatSesi_({s:'${siswaOrtu.id}', r:['ortu'], n:'${siswaOrtu.nama}'}, 72)`);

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
  let jumlahGambar = 0;
  const cek = (kondisi, nama, info = '') => { (kondisi ? lulus : galat).push(nama + (kondisi || info === '' ? '' : ': ' + info)); };
  const foto = async (page, nama, opsi) => { jumlahGambar++; await page.screenshot(Object.assign({ path: path.join(OUT, nama) }, opsi || {})); };
  async function halaman(user, token, ctxLS, viewport) {
    const ctx = await browser.newContext({ viewport: viewport || { width: 1360, height: 900 }, deviceScaleFactor: DSF, serviceWorkers: 'block', acceptDownloads: true });
    await ctx.addInitScript(([s, c]) => {
      if (s && !localStorage.getItem('rk:sesi')) { localStorage.setItem('rk:sesi', JSON.stringify(s)); localStorage.setItem('rk:ctx', JSON.stringify(c || {})); }
    }, [token ? { token, user } : null, ctxLS]);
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
  const unduh = async (page, klik) => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), klik()]);
    const p = path.join(OUT, d.suggestedFilename());
    await d.saveAs(p);
    return { nama: d.suggestedFilename(), isi: fs.readFileSync(p) };
  };
  const uOp = { id: op.id, nama: op.nama, peran: ['operator'], email: op.email };
  const uWali = { id: wali.id, nama: wali.nama, peran: ['guru'], email: wali.email };

  /* ---------- 1. Buku induk: pratinjau, pindah siswa, semua, PDF ---------- */
  let page = await halaman(uOp, TOP, { biRombel: R4.id });
  await page.goto(URL0 + '#/buku-induk');
  await page.waitForSelector('[data-stage] .paper', { timeout: 20000 });
  await page.waitForTimeout(400);
  let isi = await page.textContent('[data-stage]');
  cek(/buku induk peserta didik/i.test(isi) && isi.includes(siswaOrtu.nama), 'buku induk 4A tampil dengan nama siswa pertama', isi.slice(0, 120));
  cek(/Riwayat Hasil Belajar/.test(isi) && /Meninggalkan Sekolah/.test(isi), 'bagian riwayat nilai & meninggalkan sekolah ada');
  cek(!isi.includes(String(siswaOrtu.telp_ortu || '#')) || !siswaOrtu.telp_ortu, 'nomor HP orang tua tidak tampil di buku induk');
  cek(await page.isVisible('a.nav.on:has-text("Buku Induk"), .side a[href="#/buku-induk"]'), 'menu Buku Induk ada di samping');
  await foto(page, '1-buku-induk.png');
  await page.click('[data-next]');
  await page.waitForTimeout(300);
  const nama2 = await page.$eval('[data-siswa]', s => s.options[s.selectedIndex].textContent);
  cek((await page.textContent('[data-stage]')).includes(nama2) && nama2 !== siswaOrtu.nama, 'tombol berikutnya → siswa kedua', nama2);
  const pdf = await unduh(page, () => page.click('[data-pdf1]'));
  cek(pdf.isi.subarray(0, 5).toString() === '%PDF-' && pdf.isi.length < 120000 && /^Buku_Induk_.+\.pdf$/.test(pdf.nama), 'Unduh PDF buku induk → PDF teks kecil', pdf.nama + ' ' + pdf.isi.length + ' bita');
  await page.check('[data-semua]');
  await page.waitForTimeout(500);
  const nDok = await page.$$eval('[data-stage] .rp-doc, [data-stage] > .paper, [data-stage] .paper', a => a.length);
  cek(nDok >= anggota4.length, 'centang Semua → satu dokumen per siswa', nDok + ' dokumen, ' + anggota4.length + ' siswa');
  await page.selectOption('[data-rombel]', '~');
  await page.waitForTimeout(800);
  isi = await page.textContent('[data-stage]');
  cek(isi.includes(pindah.nama) && /Pindah sekolah/.test(isi) && isi.includes(pindah.sekolah_tujuan), 'pilihan Siswa mutasi → siswa pindah dengan sekolah tujuan', isi.slice(0, 160));
  await foto(page, '2-buku-induk-mutasi.png');

  /* ---------- 2. Surat keterangan pindah dari Data Siswa ---------- */
  await page.goto(URL0 + '#/siswa');
  await page.waitForSelector(`[data-surat="${pindah.id}"]`, { timeout: 20000 });
  await page.click(`[data-surat="${pindah.id}"]`);
  await page.waitForSelector('dialog input[name=no_surat_pindah]');
  cek(await page.inputValue('dialog input[name=no_surat_pindah]') === pindah.no_surat_pindah, 'formulir surat terisi nomor surat dari data siswa');
  await page.fill('dialog input[name=no_surat_pindah]', '421.2/045/SD-TB1/2026');
  await page.fill('dialog input[name=tanggal]', '2026-12-05');
  await page.waitForTimeout(400);
  await foto(page, '3-surat-pindah-form.png');
  await page.click('dialog .modal-f button:has-text("Buat surat")');
  await page.waitForSelector('dialog .paper-stage', { timeout: 20000 });
  await page.waitForTimeout(500);
  const surat = await page.textContent('dialog .paper-stage');
  cek(/surat keterangan pindah sekolah/i.test(surat) && surat.includes('421.2/045/SD-TB1/2026') && surat.includes(pindah.sekolah_tujuan), 'pratinjau surat pindah: judul, nomor baru, sekolah tujuan', surat.slice(0, 200));
  cek(/5 Desember 2026/.test(surat), 'tanggal surat sesuai pilihan');
  cek(g.run(`cariId_('Siswa','${pindah.id}').no_surat_pindah`) === '421.2/045/SD-TB1/2026', 'nomor surat baru tersimpan di data siswa');
  await foto(page, '4-surat-pindah-pratinjau.png');
  const pdfS = await unduh(page, () => page.click('dialog .modal-f button:has-text("Unduh PDF")'));
  cek(pdfS.isi.subarray(0, 5).toString() === '%PDF-' && /^Surat_Pindah_/.test(pdfS.nama), 'Unduh PDF surat pindah', pdfS.nama);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  /* ---------- 3. Pengaturan: privasi & retensi ---------- */
  await page.goto(URL0 + '#/sekolah');
  await page.waitForSelector('form[data-privasi]', { timeout: 20000 });
  await page.fill('form[data-privasi] [name=privasi_kontak]', 'Bu Rina (operator), 0812-3456-7890');
  await page.selectOption('form[data-privasi] [name=retensi_kontak_bulan]', '24');
  await page.click('form[data-privasi] button[type=submit]');
  await page.waitForTimeout(1200);
  const pg = bersih(g.run('pengaturan_()'));
  cek(pg.privasi_kontak === 'Bu Rina (operator), 0812-3456-7890' && pg.retensi_kontak_bulan === '24', 'pengaturan privasi tersimpan', JSON.stringify([pg.privasi_kontak, pg.retensi_kontak_bulan]));
  await tutupToast(page);
  await page.click('[data-retensi-cek]');
  await page.waitForTimeout(800);
  cek(/Tidak ada data kontak yang lewat masa simpan 24 bulan/.test(await page.textContent('[data-retensi-hasil]')), 'periksa retensi: belum ada yang lewat masa simpan');
  // 30 bulan kemudian: siswa pindah sudah lewat 24 bulan
  g.run('_JAM_SIMULASI = Date.now() + 30 * 31 * 864e5');
  await page.click('[data-retensi-cek]');
  await page.waitForSelector('[data-retensi-jalan]', { timeout: 10000 });
  const hasilR = await page.textContent('[data-retensi-hasil]');
  cek(hasilR.includes(pindah.nama), 'periksa retensi: siswa pindah terdaftar', hasilR.slice(0, 160));
  await page.locator('form[data-privasi]').scrollIntoViewIfNeeded();
  await foto(page, '5-privasi-retensi.png');
  await page.click('[data-retensi-jalan]');
  await page.waitForSelector('dialog:has-text("Hapus data kontak?")');
  await page.waitForTimeout(400);
  await page.click('dialog .modal-f button:has-text("Hapus")');
  await page.waitForTimeout(1200);
  const hasilR2 = await page.textContent('[data-retensi-hasil]');
  cek(/Data kontak \d+ siswa dihapus/.test(hasilR2) && g.run(`cariId_('Siswa','${pindah.id}').telp_ortu`) === '', 'hapus kontak: nomor HP siswa pindah kosong', hasilR2);
  g.run('_JAM_SIMULASI = null');
  await page.context().close();

  /* ---------- 4. Ekspor e-Rapor dari Leger ---------- */
  page = await halaman(uWali, TW, { rombel: R4.id, jenis: 'SAS', tabRapor: 'leger' });
  await page.goto(URL0 + '#/rapor');
  await page.waitForSelector('[data-erapor]', { timeout: 20000 });
  const xl = await unduh(page, () => page.click('[data-erapor]'));
  cek(/^eRapor_4A_SAS_.+_smt1\.xlsx$/.test(xl.nama), 'nama berkas e-Rapor', xl.nama);
  const zip = await JSZip.loadAsync(xl.isi);
  const wb = await zip.file('xl/workbook.xml').async('string');
  const sheet = [...wb.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map(m => m[1]);
  cek(['Petunjuk', 'Data Siswa', 'Rekap Nilai', 'Ekstrakurikuler', 'Ketidakhadiran', 'Catatan Wali Kelas', 'Kokurikuler'].every(n => sheet.includes(n)) && sheet.some(n => /^1-/.test(n)),
    'sheet e-Rapor lengkap (petunjuk, siswa, rekap, per mapel, ekskul, absensi, catatan, kokurikuler)', sheet.join(', '));
  const semuaTeks = (await Promise.all(Object.keys(zip.files).filter(f => /sharedStrings|sheet\d+\.xml/.test(f)).map(f => zip.file(f).async('string')))).join(' ');
  cek(semuaTeks.includes(siswaOrtu.nisn) && /Capaian \(tertinggi\)/.test(semuaTeks), 'isi: NISN siswa & kolom capaian ada');
  const tE = await teksToast(page);
  cek(/File e-Rapor diunduh/.test(tE), 'toast ekspor e-Rapor', tE);
  await page.waitForTimeout(300);
  await foto(page, '6-leger-ekspor-erapor.png');
  await page.context().close();

  /* ---------- 5. Halaman Privasi (publik) ---------- */
  page = await halaman(null, null, null, { width: 390, height: 844 });
  await page.goto(URL0 + '#/');
  await page.waitForSelector('a[href="#/privasi"]', { timeout: 20000 });
  await page.click('.portal-sk a[href="#/privasi"]');
  await page.waitForSelector('[data-privasi] h1', { timeout: 10000 });
  await page.waitForTimeout(800);
  const pv = await page.textContent('[data-privasi]');
  cek(/Undang-Undang No\. 27 Tahun 2022/.test(pv) && /24 bulan/.test(pv) && /Bu Rina \(operator\)/.test(pv), 'halaman Privasi: UU PDP, masa simpan 24 bulan, kontak dari pengaturan', pv.slice(0, 200));
  cek(/Siapa yang bisa melihat/.test(pv) && /Hak orang tua dan siswa/.test(pv), 'halaman Privasi: siapa yang bisa melihat & hak orang tua');
  const lebar = await page.evaluate(() => document.documentElement.scrollWidth);
  cek(lebar <= 390, 'halaman Privasi tanpa gulir samping di HP', String(lebar));
  await foto(page, '7-privasi-hp.png', { fullPage: true });
  await page.context().close();

  /* ---------- 6. Portal orang tua: pemberitahuan privasi sekali tampil ---------- */
  page = await halaman({ id: siswaOrtu.id, nama: siswaOrtu.nama, peran: ['ortu'] }, TOR, {}, { width: 390, height: 844 });
  await page.goto(URL0 + '#/portal');
  await page.waitForSelector('[data-privasi-info] .alert', { timeout: 20000 });
  cek(/Data ananda dijaga sekolah/.test(await page.textContent('[data-privasi-info]')), 'portal orang tua: pemberitahuan privasi tampil');
  await page.waitForTimeout(500);
  await foto(page, '8-portal-privasi.png');
  await page.click('[data-privasi-info] [data-tutup]');
  await page.reload();
  await page.waitForSelector('[data-isi] .card', { timeout: 20000 });
  await page.waitForTimeout(500);
  cek(!(await page.$('[data-privasi-info] .alert')), 'pemberitahuan ditutup → tidak muncul lagi');
  await page.context().close();

  await browser.close(); server.close();
  console.log(lulus.map(x => '✓ ' + x).join('\n'));
  console.log(galat.length ? 'GALAT:\n' + galat.map(x => '✗ ' + x).join('\n') : `UI OK — ${lulus.length} pemeriksaan, ${jumlahGambar} tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });

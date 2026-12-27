// Uji tampilan v1.17.1 di Chromium: Review & Persetujuan di HP/tablet membuka panel inspeksi sebagai jendela (setujui, kembalikan,
// uji petik, tombol kembali), di komputer tetap panel samping; tulisan "Mata pelajaran yang Anda ajar" di beranda guru.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui1171');
const PORT = 8775, URL0 = `http://localhost:${PORT}/`, SANDI = 'sandi-uji-emulator';
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const J = x => JSON.parse(JSON.stringify(x));
const tabel = t => J(g.run(`bacaTabel_('${t}')`));
const pengguna = tabel('Pengguna'), rombel = tabel('Rombel'), P = g.run('periodeAktif_().id');
const punya = (u, p) => String(u.peran).split(',').includes(p);
const op = pengguna.find(u => punya(u, 'operator')), ks = pengguna.find(u => punya(u, 'kepsek'));
const R = n => rombel.find(r => r.nama === n), wali4 = pengguna.find(u => u.id === R('4A').wali_id);
const sesi = (u, peran) => ({ token: g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const SOP = sesi(op, ['operator']), SKS = sesi(ks, ['kepsek']), SW4 = sesi(wali4, ['guru']);
g.run(`setSandi_('${ks.id}', '${SANDI}')`);
const aturStatus = (nama, status) => g.run(`setStatus_('${R(nama).id}', '${P}', 'SAS', { status: '${status}' })`);
const status = nama => (tabel('StatusRapor').find(x => x.rombel_id === R(nama).id && x.periode_id === P && x.jenis === 'SAS') || {}).status;

const server = http.createServer((req, res) => {
  let f = req.url.split('?')[0]; if (f === '/') f = '/index.html';
  if (f === '/js/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end("window.CONFIG={GAS_URL:'https://script.google.com/macros/s/UJI/exec'};"); }
  const p = path.join(APP, f);
  if (!p.startsWith(APP) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', svg: 'image/svg+xml' }[path.extname(p).slice(1)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT);

(async () => {
  const browser = await chromium.launch();
  const galat = [], lulus = [];
  const cek = (k, nama, info = '') => (k ? lulus : galat).push(nama + (k || !info ? '' : ': ' + info));
  async function konteks(s, [width, height], sentuh = false) {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: sentuh, serviceWorkers: 'block' });
    await ctx.addInitScript(s => { localStorage.setItem('rk:pasang-tutup', '1'); localStorage.setItem('rk:sesi', JSON.stringify(s)); }, s);
    await ctx.route('https://script.google.com/**', async route => {
      const b = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(J(g.req(b.action, b.data, b.token))) }).catch(() => {});
    });
    if (!process.env.FONT) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage(); page.setDefaultTimeout(8000);
    page.on('pageerror', e => galat.push('pageerror ' + e.message));
    return { ctx, page };
  }
  const bagian = async fn => { try { await fn(); } catch (e) { galat.push('berhenti di tengah: ' + String(e.message).split('\n')[0] + ' ' + ((String(e.stack).match(/ui1171\.js:\d+/g) || [])[0] || '')); } for (const c of browser.contexts()) await c.close().catch(() => {}); };
  const buka = async page => { await page.goto(URL0 + '#/persetujuan'); await page.waitForSelector('tr[data-rid]'); };
  const review = nama => `[data-inspek="${R(nama).id}"]`;
  const JENDELA = 'dialog.modal[open]:has([data-detail])';
  const jumlahJendela = page => page.$$eval('dialog[open]', a => a.length);
  const foto = (page, nama) => page.screenshot({ path: path.join(OUT, nama + '.png') });
  const setujui = page => page.click(`${JENDELA} .modal-f .btn.ok`);

  // 1. Review di HP & tablet: jendela inspeksi terlihat penuh di layar, isinya termuat, tombol keputusan terjangkau
  for (const [nama, uk] of [['HP 320', [320, 640]], ['HP 390', [390, 844]], ['Tablet 820', [820, 1180]]]) await bagian(async () => {
    aturStatus('5A', 'diajukan');
    const { page } = await konteks(SKS, uk, true);
    await buka(page);
    cek(!await jumlahJendela(page), nama + ': jendela tidak terbuka sendiri');
    await page.tap(review('5A'));
    const ada = await page.waitForSelector(JENDELA + ' >> text=Checklist validasi akademik').catch(() => null);
    cek(ada, nama + ': Review membuka jendela inspeksi dan isinya termuat');
    if (!ada) return;
    await page.waitForTimeout(300);
    const m = await page.$eval(JENDELA, d => {
      const r = d.getBoundingClientRect(), b = [...d.querySelectorAll('.modal-f .btn')].map(x => x.getBoundingClientRect()), isi = d.querySelector('.modal-b');
      return { teks: d.textContent, dalam: r.top >= 0 && r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, tombol: b.length, tampak: b.every(x => x.top >= 0 && x.bottom <= innerHeight + 1 && x.height >= 36),
        samping: isi.scrollWidth - isi.clientWidth, halaman: document.documentElement.scrollWidth - innerWidth };
    });
    cek(/Panel inspeksi rapor/.test(m.teks) && /Kelas 5A/.test(m.teks) && m.teks.includes(pengguna.find(u => u.id === R('5A').wali_id).nama), nama + ': judul, kelas, dan wali kelas benar');
    cek(/Distribusi predikat/.test(m.teks) && /Uji petik/.test(m.teks), nama + ': distribusi predikat & uji petik tampil');
    cek(m.dalam && m.samping <= 0 && m.halaman <= 0, nama + ': jendela di dalam layar, tanpa gulir samping', JSON.stringify({ ...m, teks: '' }));
    cek(m.tombol === 2 && m.tampak, nama + ': tombol Setujui & Kembalikan langsung terlihat', JSON.stringify({ n: m.tombol, tampak: m.tampak }));
    cek(await page.$eval('[data-panel]', e => e.getBoundingClientRect().height === 0), nama + ': panel tidak tampil ganda di bawah daftar');
    await foto(page, nama.replace(' ', '-').toLowerCase());
  });

  // 2. Alur di HP: ketuk kartu, kotak pilih, pratinjau, batal, setujui, kembalikan
  await bagian(async () => {
    aturStatus('4A', 'diajukan'); aturStatus('5A', 'diajukan');
    const { page } = await konteks(SKS, [390, 844], true);
    await buka(page);
    await page.tap(`tr[data-rid="${R('4A').id}"] [data-pilih]`); await page.waitForSelector('[data-setujui-pilih]');
    cek(!await jumlahJendela(page), 'kotak pilih tidak membuka jendela');
    await page.tap(`tr[data-rid="${R('4A').id}"] [data-pilih]`);
    await page.tap(`tr[data-rid="${R('4A').id}"] b`); await page.waitForSelector(JENDELA + ' [data-lihat]');
    cek((await page.textContent(JENDELA + ' .modal-j')).includes('Kelas 4A'), 'mengetuk kartu membuka jendela kelas itu');
    await page.tap(JENDELA + ' [data-lihat]'); await page.waitForSelector('dialog[open] .paper');
    cek(await jumlahJendela(page) === 2, 'pratinjau rapor terbuka di atas panel');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    cek(await jumlahJendela(page) === 1 && await page.isVisible(JENDELA), 'menutup pratinjau kembali ke panel');

    await setujui(page); await page.waitForSelector('dialog[open] [name=password]');
    await page.click('dialog[open]:has([name=password]) .modal-f .btn.ghost'); await page.waitForTimeout(300);
    cek(await page.isVisible(JENDELA) && status('4A') === 'diajukan', 'batal menyetujui: panel tetap terbuka, status tidak berubah');
    await setujui(page); await page.fill('dialog[open] [name=password]', 'salah'); await page.click('dialog[open]:has([name=password]) .modal-f .btn.ok');
    await page.waitForSelector('dialog[open]:has([name=password]) .modal-pesan .alert');
    cek(status('4A') === 'diajukan', 'sandi salah: tidak disetujui dan pesannya tampil');
    await page.fill('dialog[open] [name=password]', SANDI); await page.click('dialog[open]:has([name=password]) .modal-f .btn.ok');
    await page.waitForSelector('.toast:has-text("1 rombel disetujui")');
    cek(!await jumlahJendela(page) && status('4A') === 'disetujui', 'setujui dari HP: tersimpan, jendela tertutup, pesan tampil');
    await page.waitForSelector(`tr[data-rid="${R('4A').id}"]:has-text("Disetujui")`);
    cek(true, 'daftar langsung menampilkan status Disetujui');

    await page.tap(review('4A')); await page.waitForSelector(JENDELA);
    const tb = await page.$$eval(JENDELA + ' .modal-f .btn', a => a.map(x => x.textContent.trim()));
    cek(tb.length === 1 && /Batalkan persetujuan/.test(tb[0]), 'rapor disetujui: hanya ada tombol batalkan persetujuan', tb.join('|'));
    await page.click(JENDELA + ' [data-x]');

    await page.tap(review('5A')); await page.waitForSelector(JENDELA);
    await page.click(JENDELA + ' .modal-f .btn:has-text("Kembalikan")'); await page.fill('dialog[open] [name=catatan]', 'Lengkapi SAS PJOK.');
    await page.click('dialog[open]:has([name=catatan]) .modal-f .btn.danger'); await page.waitForSelector('.toast:has-text("dikembalikan")');
    cek(!await jumlahJendela(page) && status('5A') === 'revisi', 'kembalikan dari HP: tersimpan dan jendela tertutup');

    await page.waitForTimeout(400);
    await page.tap(review('6A')); await page.waitForSelector(JENDELA);
    cek(!await page.$(JENDELA + ' .modal-f'), 'rapor draf: tidak ada tombol keputusan');
    await page.evaluate(() => { location.hash = '#/beranda'; }); await page.waitForSelector('.kpis'); await page.waitForTimeout(300);
    cek(!await jumlahJendela(page), 'pindah halaman menutup jendela');
  });

  // 3. Operator hanya memeriksa
  await bagian(async () => {
    aturStatus('5A', 'diajukan');
    const { page } = await konteks(SOP, [390, 844], true);
    await buka(page); await page.tap(review('5A')); await page.waitForSelector(JENDELA + ' >> text=Checklist validasi akademik');
    cek(!await page.$(JENDELA + ' .modal-f'), 'operator di HP: bisa memeriksa, tanpa tombol setujui');
  });

  // 4. Komputer: tetap panel samping; layar diperkecil/diperbesar tetap benar
  await bagian(async () => {
    aturStatus('5A', 'diajukan');
    const { page } = await konteks(SKS, [1366, 820]);
    await buka(page); await page.click(review('5A')); await page.waitForSelector('[data-panel] >> text=Checklist validasi akademik');
    const m = await page.evaluate(() => { const r = document.querySelector('[data-panel]').getBoundingClientRect(); return { x: r.left, y: r.top, dialog: document.querySelectorAll('dialog[open]').length, sel: document.querySelectorAll('tr.sel').length }; });
    cek(!m.dialog && m.x > 900 && m.y < 820 && m.sel === 1, 'komputer: panel di samping daftar, tanpa jendela', JSON.stringify(m));
    await page.click(review('6A')); await page.waitForSelector('[data-panel] h2:has-text("Kelas 6A")');
    cek(true, 'komputer: Review kelas lain mengganti isi panel');
    const potong = await page.$$eval('[data-inspek]', a => a.filter(b => b.getBoundingClientRect().right > b.closest('.tbl-wrap').getBoundingClientRect().right + 1).length);
    cek(!potong, 'komputer 1366: tombol Review tidak terpotong saat ada kelas yang menunggu persetujuan', potong + ' tombol');
    await foto(page, 'komputer');
    await page.setViewportSize({ width: 800, height: 1100 }); await page.waitForTimeout(300);
    cek(await page.$eval('[data-panel]', e => e.getBoundingClientRect().height === 0) && !await page.$('tr.sel'), 'layar diperkecil: panel samping disembunyikan');
    await page.click(review('5A')); await page.waitForSelector(JENDELA);
    await page.setViewportSize({ width: 1366, height: 820 }); await page.waitForSelector('[data-panel] h2:has-text("Kelas 5A")');
    await page.waitForTimeout(200);
    cek(!await jumlahJendela(page), 'layar diperbesar: jendela berganti jadi panel samping kelas yang sama');
  });

  // 5. Beranda guru: tulisan yang mudah dipahami
  await bagian(async () => {
    const { page } = await konteks(SW4, [390, 844], true);
    await page.goto(URL0 + '#/beranda'); await page.waitForSelector('a[data-mr]');
    const t = await page.textContent('#view');
    cek(/Mata pelajaran yang Anda ajar/.test(t) && !/\bampu\b/i.test(t), 'beranda guru: "Mata pelajaran yang Anda ajar"');
    cek(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'beranda guru: tanpa gulir samping');
    await page.locator('h3:has-text("Mata pelajaran yang Anda ajar")').scrollIntoViewIfNeeded().catch(() => {}); await foto(page, 'beranda-guru');
  });

  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

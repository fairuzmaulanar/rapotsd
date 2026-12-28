// Uji tampilan v1.18.0 di Chromium dengan jeda jaringan buatan: jumlah permintaan yang ditunggu pengguna (masuk, Review kepala sekolah,
// simpan siswa, kembali ke menu), kebenaran data setelah rapor diajukan ulang, server versi lama, data yang boleh tersimpan di perangkat,
// dan tombol "Pasang aplikasi" di header (320–1366 px, panduan iPhone/Android, hilang setelah terpasang).
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui118');
const PORT = 8776, URL0 = `http://localhost:${PORT}/`, SANDI = 'sandi-uji-emulator';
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

const JEDA = 900;   // jeda buatan tiap permintaan (ms); yang tampil lebih cepat dari ini berarti tidak menunggu server

(async () => {
  const browser = await chromium.launch();
  const galat = [], lulus = [];
  const cek = (k, nama, info = '') => (k ? lulus : galat).push(nama + (k || !info ? '' : ': ' + info));
  /** lama = server sebelum v1.18.0 (mengabaikan "sesudah"). */
  async function konteks(s, [width, height], { sentuh = false, ua, lama = false, awal } = {}) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width, height }, hasTouch: sentuh, serviceWorkers: 'block' }, ua ? { userAgent: ua } : {}));
    if (s) await ctx.addInitScript(s => { if (!localStorage.getItem('rk:sesi') && !sessionStorage.getItem('uji')) { sessionStorage.setItem('uji', '1'); localStorage.setItem('rk:sesi', JSON.stringify(s)); } }, s);
    // Chrome terbaru punya navigator.install() yang menunggu jawaban di jendela peramban → dimatikan, kecuali diuji khusus
    await ctx.addInitScript(() => { delete Navigator.prototype.install; });
    if (awal) await ctx.addInitScript(awal);
    const log = [];
    await ctx.route('https://script.google.com/**', async route => {
      const b = JSON.parse(route.request().postData() || '{"action":"ping"}');
      log.push(b.action === 'batch' ? 'batch[' + b.data.calls.map(c => c.action).join() + ']' : b.action);
      const isi = JSON.stringify(b.action === 'ping' ? { success: true, data: {} } : J(g.req(b.action, b.data, b.token, lama ? undefined : b.sesudah)));
      await new Promise(z => setTimeout(z, JEDA));
      await route.fulfill({ status: 200, contentType: 'application/json', body: isi }).catch(() => {});
    });
    if (!process.env.FONT) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage(); page.setDefaultTimeout(8000);
    page.on('pageerror', e => galat.push('pageerror ' + e.message));
    return { ctx, page, log };
  }
  const bagian = async fn => { try { await fn(); } catch (e) { galat.push('berhenti di tengah: ' + String(e.message).split('\n')[0] + ' ' + ((String(e.stack).match(/ui118\.js:\d+/g) || [])[0] || '')); } };
  const foto = (page, nama) => page.screenshot({ path: path.join(OUT, nama + '.png') });
  const DETAIL = '[data-detail] >> text=Checklist validasi akademik', JENDELA = 'dialog.modal[open]:has([data-detail])';
  const review = nama => `[data-inspek="${R(nama).id}"]`;
  const lamanya = async fn => { const t = Date.now(); await fn(); return Date.now() - t; };
  const buka = async (page, hash, sel) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForSelector(sel); };
  const diajukan = nama => g.run(`setStatus_('${R(nama).id}', '${P}', 'SAS', { status: 'diajukan', diajukan_at: new Date().toISOString() })`);
  const masuk = async page => { await page.goto(URL0 + '#/masuk'); await page.fill('[name=email]', ks.email); await page.fill('[name=password]', SANDI); await page.click('form button[type=submit]'); await page.waitForSelector('#view .kpi'); };

  // 1. kepala sekolah di HP: masuk satu kali tunggu; Review tampil tanpa menunggu; keputusan langsung terlihat
  const kepsek = () => bagian(async () => {
    diajukan('5A');
    const { page, log } = await konteks(null, [390, 844], { sentuh: true });
    await masuk(page);
    const n = log.indexOf('login');
    cek(!log.slice(n + 1).some(x => /progres|boot/.test(x)), 'masuk: beranda tampil dari satu permintaan', log.slice(n).join(' '));
    await page.waitForTimeout(1500 + JEDA + 500);
    await buka(page, '#/persetujuan', 'tr[data-rid]');
    await page.waitForTimeout(JEDA + 400);
    let k = log.length, t = await lamanya(async () => { await page.tap(review('5A')); await page.waitForSelector(DETAIL); });
    cek(t < JEDA && !log.slice(k).some(x => /leger|raporData/.test(x)), 'Review kelas yang diajukan tampil tanpa menunggu server', t + ' ms ' + log.slice(k).join(' '));
    cek(!await page.$('[data-cek]'), 'Review kelas yang diajukan: data sahih, tanpa catatan "memeriksa pembaruan"');
    await page.click(JENDELA + ' .modal-f .btn.ok'); await page.fill('dialog[open] [name=password]', SANDI);
    k = log.length;
    await page.click('dialog[open]:has([name=password]) .modal-f .btn.ok');
    await page.waitForSelector(`tr[data-rid="${R('5A').id}"]:has-text("Disetujui")`);
    cek(log[k] === 'setujuiRapor' && !log.slice(k).some(x => /leger|raporData/.test(x)) && status('5A') === 'disetujui', 'setujui: daftar berubah begitu server menjawab', log.slice(k).join(' '));
    await page.waitForTimeout(JEDA + 400);
    cek(await page.$(`tr[data-rid="${R('5A').id}"]:has-text("Disetujui")`), 'setujui: status tetap benar setelah dicocokkan di latar');

    // rapor dikembalikan, diperbaiki, lalu diajukan ulang dari perangkat lain → isi lama tidak boleh dipakai
    diajukan('6A'); await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes(':progres|')).forEach(k => localStorage.removeItem(k)));
    await page.reload(); await page.waitForSelector(`tr[data-rid="${R('6A').id}"]:has-text("Menunggu"), tr[data-rid="${R('6A').id}"]:has-text("Diajukan")`);
    await page.waitForTimeout(JEDA + 500); await page.tap(review('6A')); await page.waitForSelector(DETAIL); await page.keyboard.press('Escape');
    const dulu = tabel('Siswa').find(s => (tabel('Anggota').find(a => a.rombel_id === R('6A').id) || {}).siswa_id === s.id);
    g.req('simpanSiswa', Object.assign({}, dulu, { nama: 'Aaa Siswa Diganti' }), SOP.token);
    await new Promise(z => setTimeout(z, 5)); diajukan('6A');
    await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes(':progres|')).forEach(k => localStorage.removeItem(k)));
    await page.reload(); await page.waitForSelector('tr[data-rid]'); k = log.length;
    await page.tap(review('6A'));
    const awal = await page.waitForSelector(JENDELA + ' [data-detail]').then(e => e.innerText());
    await page.waitForSelector(DETAIL);
    const simpanan = await page.evaluate(id => { const k = Object.keys(localStorage).find(k => k.includes(':raporData|') && k.includes(id)); return k ? localStorage.getItem(k) : ''; }, R('6A').id);
    cek(!/Checklist/.test(awal) && simpanan.includes('Aaa Siswa Diganti'), 'rapor yang diajukan ulang: menunggu isi terbaru, bukan salinan lama');
    await page.keyboard.press('Escape');

    // halaman yang dulu selalu menunggu: kunjungan kedua seketika; catatan pribadi tidak ditulis ke penyimpanan perangkat
    for (const [h, sel] of [['#/audit', '#view tbody tr'], ['#/kontak', '#view table tbody tr, #view .kosong, #view .empty']]) {
      await buka(page, h, sel); await buka(page, '#/beranda', '#view .kpi');
      const ms = await lamanya(() => buka(page, h, sel)); cek(ms < JEDA, h + ' dibuka lagi: tanpa menunggu', ms + ' ms');
    }
    const isi = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('rk:c:')).map(k => k.split(':').pop().split('|')[0]));
    cek(isi.length && !isi.some(a => /^(auditLog|crmDaftar|boot|aset|pesanInfo|riwayatPesan|daftarBlast|saInfo|bukuInduk)$/.test(a)), 'catatan audit, kontak, dan gambar TTD tidak tersimpan di perangkat', isi.join());
    await page.click('[data-user]'); await page.click('dialog[open] [data-a="keluar"]'); await page.waitForFunction(() => !localStorage.getItem('rk:sesi'));
    cek(await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('rk:c:') && !k.includes('infoSekolah'))), 'keluar: semua salinan data dihapus');
  });

  // 2. operator: simpan siswa → daftar terbarui dari jawaban yang sama
  const operator = () => bagian(async () => {
    const { page, log } = await konteks(SOP, [1366, 768]);
    await page.goto(URL0 + '#/siswa'); await page.waitForSelector('#view [data-edit]'); await page.waitForTimeout(1500 + JEDA + 500);
    await page.click('#view [data-edit]'); await page.fill('dialog[open] [name=nama]', 'Zzz Nama Uji'); const k = log.length;
    await page.click('dialog[open] .modal-f .btn.primary'); await page.waitForSelector('#view tbody >> text=Zzz Nama Uji');
    cek(log.slice(k).join() === 'simpanSiswa', 'simpan siswa: daftar terbarui dari satu permintaan', log.slice(k).join(' '));
    await buka(page, '#/kunci', '#view tbody tr'); await page.waitForTimeout(JEDA + 300);
    const ms = await lamanya(async () => { await buka(page, '#/beranda', '#view .card'); await buka(page, '#/kunci', '#view tbody tr'); }); cek(ms < JEDA, 'Kunci & Arsip dibuka lagi: tanpa menunggu', ms + ' ms');
  });

  // 3. server versi lama (mengabaikan "sesudah"): masuk dan simpan tetap benar
  const lama = () => bagian(async () => {
    const { page, log } = await konteks(null, [390, 844], { lama: true });
    await masuk(page); cek(log.some(x => /progres/.test(x)), 'server lama: beranda tetap terisi (progres diambil terpisah)', log.join(' '));
    const o = await konteks(SOP, [1366, 768], { lama: true });
    await o.page.goto(URL0 + '#/siswa'); await o.page.waitForSelector('#view [data-edit]');
    await o.page.click('#view [data-edit] >> nth=1'); await o.page.fill('dialog[open] [name=nama]', 'Yyy Server Lama'); await o.page.click('dialog[open] .modal-f .btn.primary');
    cek(await o.page.waitForSelector('#view tbody >> text=Yyy Server Lama').catch(() => null), 'server lama: simpan siswa tetap memperbarui daftar');
  });

  // 4. tombol pasang di header
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
  const TOMBOL = '.topbar [data-pasang]', PANDUAN = 'dialog[open]:has(.langkah-pasang)';
  const pasang = () => bagian(async () => {
    for (const [nama, uk, ua, harap] of [['HP 320', [320, 640], ANDROID, /titik tiga/], ['iPhone 390', [390, 844], IPHONE, /Bagikan[\s\S]*Layar Utama/], ['WhatsApp di Android', [390, 844], ANDROID.replace('Pixel 8)', 'Pixel 8; wv)'), /Buka di Chrome/], ['Tablet 820', [820, 1180], undefined, /Chrome atau Edge/], ['Komputer 1366', [1366, 768], undefined, /Chrome atau Edge/]]) {
      const { page, ctx } = await konteks(SKS, uk, { sentuh: uk[0] < 1000, ua });
      await page.goto(URL0 + '#/beranda'); await page.waitForSelector('#view .kpi');
      const m = await page.$eval(TOMBOL, b => { const r = b.getBoundingClientRect(), lain = [...document.querySelectorAll('.topbar > *')].filter(e => e !== b && e.getClientRects().length).map(e => e.getBoundingClientRect());
        return { lihat: r.width >= 40 && r.height >= 40 && r.right <= innerWidth && r.left >= 0, tumpuk: lain.some(x => x.left < r.right - 1 && x.right > r.left + 1), luap: document.documentElement.scrollWidth - innerWidth, bar: document.querySelector('.topbar').scrollWidth - innerWidth, nama: b.getAttribute('aria-label') }; });
      cek(m.lihat && !m.tumpuk && m.luap <= 0 && m.bar <= 0 && m.nama === 'Pasang aplikasi', nama + ': tombol pasang terlihat utuh di header', JSON.stringify(m));
      await foto(page, 'header-' + uk[0] + (ua === IPHONE ? '-iphone' : ''));
      await page.click(TOMBOL); await page.waitForSelector(PANDUAN); const t = await page.textContent(PANDUAN);
      cek(harap.test(t), nama + ': panduan sesuai perangkat', t.slice(0, 160)); await foto(page, 'panduan-' + nama.replace(/\W+/g, '-')); await ctx.close();
    }
    const { page } = await konteks(SKS, [390, 844], { sentuh: true, ua: ANDROID });
    await page.goto(URL0 + '#/beranda'); await page.waitForSelector('#view .kpi');
    await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.dipanggil = (window.dipanggil || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
    cek(!await page.isVisible('#btnPasang'), 'pil melayang tidak ganda dengan tombol header');
    await page.click(TOMBOL); await page.waitForTimeout(200);
    cek(await page.evaluate(() => window.dipanggil) === 1 && !await page.$(PANDUAN), 'Android: tombol langsung membuka jendela pasang milik peramban');
    await page.evaluate(() => dispatchEvent(new Event('appinstalled'))); cek(!await page.isVisible(TOMBOL), 'setelah terpasang: tombol hilang');
    await page.reload(); await page.waitForSelector('#view .kpi'); cek(!await page.isVisible(TOMBOL), 'setelah terpasang: tetap hilang saat dibuka lagi');
    await page.evaluate(() => dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))); cek(await page.isVisible(TOMBOL), 'aplikasi dilepas (peramban menawarkan lagi): tombol muncul kembali');
    for (const [hasil, harap] of [['ok', '1 false'], ['DataError', '1 true'], ['AbortError', '1 false']]) {
      const c = await konteks(SKS, [390, 844], { ua: ANDROID, awal: '(() => { Navigator.prototype.install = () => { window.dipasang = (window.dipasang || 0) + 1; return "' + hasil + '" === "ok" ? Promise.resolve({}) : Promise.reject(new DOMException("uji", "' + hasil + '")); }; })()' });
      await c.page.goto(URL0 + '#/beranda'); await c.page.waitForSelector('#view .kpi'); await c.page.click(TOMBOL); await c.page.waitForTimeout(250);
      const h = await c.page.evaluate(s => window.dipasang + ' ' + !!document.querySelector(s), PANDUAN);
      cek(h === harap, 'navigator.install() → ' + hasil + ': ' + (harap.endsWith('true') ? 'panduan tampil' : 'tanpa panduan'), h); await c.ctx.close();
    }
    const b = await konteks(SKS, [390, 844], { ua: IPHONE, awal: () => { Object.defineProperty(navigator, 'standalone', { value: true }); } });
    await b.page.goto(URL0 + '#/beranda'); await b.page.waitForSelector('#view .kpi'); cek(!await b.page.isVisible(TOMBOL), 'dibuka dari ikon layar utama: tombol tidak tampil');
  });

  await kepsek(); await Promise.all([operator(), pasang()]); await lama();   // kepala sekolah diukur sendirian agar waktunya tidak terganggu
  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

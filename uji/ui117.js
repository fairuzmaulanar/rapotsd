// Uji tampilan v1.17.0 di Chromium: semua ikon yang tampil ada di daftar font (index.html), tombol "Mode Demo" & "Pasang aplikasi"
// tidak menutupi halaman masuk di HP/tablet/komputer, dan alur lupa sandi dari halaman masuk sampai operator mereset.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui117');
const PORT = 8774, URL0 = `http://localhost:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()'); g.run('aktifkanModeDemo()');
const J = x => JSON.parse(JSON.stringify(x));
const tabel = t => J(g.run(`bacaTabel_('${t}')`));
const pengguna = tabel('Pengguna'), R4 = tabel('Rombel').find(r => r.nama === '4A');
const punya = (u, p) => String(u.peran).split(',').includes(p);
const op = pengguna.find(u => punya(u, 'operator')), ks = pengguna.find(u => punya(u, 'kepsek')), wali4 = pengguna.find(u => u.id === R4.wali_id);
const guru = pengguna.filter(u => u.peran === 'guru' && u.id !== wali4.id);
const sesi = (u, peran) => ({ token: g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const SOP = sesi(op, ['operator']), SKS = sesi(ks, ['kepsek']), SW4 = sesi(wali4, ['guru']);
const siswa = J(g.run(`cariId_('Siswa','${tabel('Anggota').find(a => a.rombel_id === R4.id).siswa_id}')`));
const SORT = { token: g.run(`buatSesi_({s:'${siswa.id}', r:['ortu'], n:'${siswa.nama}'}, 72)`), user: { id: siswa.id, nama: siswa.nama, peran: ['ortu'] } };
const IKON = new Set((fs.readFileSync(path.join(APP, 'index.html'), 'utf8').match(/icon_names=([^"&]+)/) || ['', ''])[1].split(','));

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
  // paling banyak 3 halaman bersamaan agar tidak saling memperlambat
  const antre = []; let jalan = 0;
  const giliran = async fn => { if (jalan >= 3) await new Promise(r => antre.push(r)); jalan++; try { await fn(); } finally { jalan--; if (antre.length) antre.shift()(); } };
  const kelompok = [];
  async function konteks(s, { ukuran = [1366, 820], jalur, pasang } = {}) {
    const ctx = await browser.newContext({ viewport: { width: ukuran[0], height: ukuran[1] }, serviceWorkers: 'block' });
    await ctx.addInitScript(([s, pasang]) => {
      if (!pasang) localStorage.setItem('rk:pasang-tutup', '1');
      localStorage.setItem('rk:privasi-ortu', '1');
      if (s) localStorage.setItem('rk:sesi', JSON.stringify(s));
    }, [s, pasang]);
    await ctx.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      const r = (jalur && jalur(body)) || J(g.req(body.action, body.data, body.token));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r) }).catch(() => {});
    });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage(); page.setDefaultTimeout(10000);
    page.on('pageerror', e => galat.push('pageerror ' + e.message));
    return { ctx, page };
  }
  const bagian = fn => kelompok.push(giliran(fn).catch(e => galat.push('berhenti di tengah: ' + String(e.message).split('\n')[0] + ' ' + ((String(e.stack).match(/ui117\.js:\d+/g) || [])[0] || ''))));
  const tunggu = (page, ms) => page.waitForTimeout(ms);

  // 1. setiap ikon yang tampil harus ada di daftar font; yang terlewat akan tampil sebagai tulisan.
  //    v1.17.1: font ringkas hanya mengenali nama huruf kecil → gaya teks kapital dari induknya tidak boleh menular ke ikon
  const RUTE = fs.readdirSync(path.join(APP, 'js')).filter(f => /^pages-.*\.js$/.test(f)).flatMap(f => [...fs.readFileSync(path.join(APP, 'js', f), 'utf8').matchAll(/^route\('(\/[a-z0-9-]*)'/gm)].map(m => m[1]));
  const jelajah = (nama, s, rute) => bagian(async () => {
    const { ctx, page } = await konteks(s); const kurang = {}, kapital = {}; let n = 0;
    for (const r of rute) {
      await page.goto(URL0 + '#' + r); await tunggu(page, 250);
      await page.waitForFunction(() => !document.querySelector('#app .skel, #app .skeleton'), null, { timeout: 6000 }).catch(() => {});
      const tampil = await page.$$eval('.ic', a => [...new Set(a.map(x => x.textContent.trim()).filter(Boolean))]);
      (await page.$$eval('.ic', a => a.filter(x => { const c = getComputedStyle(x); return c.textTransform !== 'none' || c.letterSpacing !== 'normal'; }).map(x => x.textContent.trim()))).forEach(x => { kapital[x] = r; });
      n += tampil.length; tampil.filter(x => !IKON.has(x)).forEach(x => { kurang[x] = r; });
    }
    cek(n > rute.length && !Object.keys(kurang).length, `ikon (${nama}, ${rute.length} halaman): semua ada di daftar font`, n + ' ' + JSON.stringify(kurang));
    cek(!Object.keys(kapital).length, `ikon (${nama}): tidak ikut gaya huruf kapital`, JSON.stringify(kapital));
    await ctx.close();
  });
  const PUBLIK = ['/', '/masuk', '/ortu', '/masuk-superadmin', '/panduan', '/privasi', '/404'].filter(r => RUTE.includes(r)), staf = RUTE.filter(r => !PUBLIK.includes(r) && r !== '/portal');
  cek(IKON.size > 100 && IKON.size < 400, 'index.html hanya meminta ikon yang dipakai', IKON.size + ' ikon');
  jelajah('publik', null, PUBLIK); jelajah('operator', SOP, staf); jelajah('kepala sekolah', SKS, ['/beranda', '/persetujuan', '/monitoring', '/buku-induk', '/audit', '/nilai', '/kontak']);
  jelajah('wali kelas', SW4, ['/beranda', '/tp', '/nilai', '/sumatif', '/deskripsi', '/kelas', '/kokurikuler', '/rapor', '/kontak']); jelajah('orang tua', SORT, ['/portal']);

  // 2. tombol mengambang tidak menutupi apa pun di halaman masuk; di halaman depan kaki halaman masih bisa dibaca
  const tertutup = page => page.evaluate(() => {
    const apung = [...document.querySelectorAll('.gl-demo-buka, #btnPasang')].filter(e => e.getClientRects().length), out = [];
    document.querySelectorAll('.gl-form *, .gl-kaki *').forEach(e => {
      if (!e.getClientRects().length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !e.matches('input, button')) return;
      const r = e.getBoundingClientRect();
      apung.forEach(a => { const b = a.getBoundingClientRect(); if (r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1) out.push((e.textContent || e.name || '').trim().slice(0, 30) + ' ← ' + (a.id || a.className)); });
    });
    return { n: apung.length, out: [...new Set(out)] };
  });
  [[320, 640], [360, 740], [768, 1024], [960, 700], [1100, 720], [1366, 768]].forEach(ukuran => bagian(async () => {
    const { ctx, page } = await konteks(null, { ukuran, pasang: true });
    for (const [rute, isi] of [['/masuk', '#em'], ['/ortu', '.gl-form input'], ['/', '.gl-kaki']]) {
      await page.goto(URL0 + '#' + rute); await page.waitForSelector(isi); await page.waitForSelector('.gl-demo-btn', { state: 'attached' });
      const x = await page.$('.gl-demo:not([hidden]) [data-demo-tutup]'); if (x) await x.click();
      await page.evaluate(() => { document.getElementById('btnPasang').hidden = false; }); await tunggu(page, 100);
      const atas = await tertutup(page);
      if (rute === '/masuk') await page.screenshot({ path: path.join(OUT, `masuk-${ukuran[0]}.png`) });
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await tunggu(page, 100);
      const bawah = await tertutup(page); if (rute === '/') await page.screenshot({ path: path.join(OUT, `depan-bawah-${ukuran[0]}.png`) });
      const salah = rute === '/' ? bawah.out : atas.out.concat(bawah.out);
      cek(atas.n > 0 && !salah.length, `${rute} ${ukuran[0]}px: tombol mengambang tidak menutupi tulisan`, atas.n + ' ' + salah.slice(0, 4).join(' | '));
      if (rute === '/masuk') { await page.click('[data-demo-buka]'); cek(await page.isVisible('.gl-demo [data-demo]'), `/masuk ${ukuran[0]}px: tombol Mode Demo tetap membuka panel`); }
    }
    cek(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${ukuran[0]}px: halaman tidak melebar ke samping`);
    await ctx.close();
  }));

  // 3. lupa sandi: halaman masuk → operator → reset / abaikan
  await Promise.all(kelompok.splice(0));
  bagian(async () => {
    const { ctx, page } = await konteks(null, { ukuran: [360, 740] });
    await page.goto(URL0 + '#/masuk'); await page.waitForSelector('#em');
    const kirimMinta = async email => { await page.click('[data-lupa]'); await page.waitForSelector('#mr-email'); if (email !== null) await page.fill('#mr-email', email); await page.press('#mr-email', 'Enter'); };
    await page.fill('#em', guru[0].email); await page.click('[data-lupa]'); await page.waitForSelector('#mr-email');
    cek(await page.inputValue('#mr-email') === guru[0].email, 'lupa sandi: email yang sudah diketik ikut terisi');
    await page.screenshot({ path: path.join(OUT, 'lupa-sandi.png') });
    await page.fill('#mr-email', 'bukan email'); await page.press('#mr-email', 'Enter'); await page.waitForSelector('dialog .alert.err');
    cek(await page.getAttribute('#mr-email', 'aria-invalid') === 'true' && await page.isVisible('#mr-email'), 'lupa sandi: email salah format → ditandai, dialog tetap terbuka');
    await page.fill('#mr-email', guru[0].email); await page.press('#mr-email', 'Enter'); await page.waitForSelector('dialog:has-text("Permintaan terkirim")');
    const jawab = await page.textContent('dialog .modal-b'); await page.click('dialog .modal-f [data-i="0"]');
    await kirimMinta('tidak.terdaftar@uji.sch.id'); await page.waitForSelector('dialog:has-text("Permintaan terkirim")');
    cek(await page.textContent('dialog .modal-b') === jawab, 'lupa sandi: jawaban sama untuk email yang tidak terdaftar'); await page.click('dialog .modal-f [data-i="0"]');
    await kirimMinta(guru[1].email); await page.waitForSelector('dialog:has-text("Permintaan terkirim")'); await ctx.close();

    const o = await konteks(SOP); await o.page.goto(URL0 + '#/beranda'); await o.page.waitForSelector('#view .alert:has-text("2 permintaan reset sandi")');
    cek(await o.page.textContent('.side a.nav[href="#/pengguna"] .cnt') === '2', 'operator: beranda memberi tahu, menu menampilkan angka 2');
    await o.page.screenshot({ path: path.join(OUT, 'beranda-operator.png') });
    await o.page.click('#view .alert a[href="#/pengguna"]'); await o.page.waitForSelector('[data-minta]');
    const isiKartu = await o.page.textContent('[data-minta]'); cek([guru[0], guru[1]].every(u => isiKartu.includes(u.nama) && isiKartu.includes(u.email)) && !isiKartu.includes('tidak.terdaftar'), 'operator: kartu permintaan berisi nama & email', isiKartu.slice(0, 200));
    await o.page.screenshot({ path: path.join(OUT, 'pengguna-operator.png') });
    const pw = id => g._props['PW_' + id], pw1 = pw(guru[1].id);
    await o.page.click(`[data-minta] [data-abaikan="${guru[1].id}"]`); await o.page.click('dialog .modal-f [data-i="1"]'); await o.page.waitForFunction(id => !document.querySelector(`[data-abaikan="${id}"]`), guru[1].id);
    cek(pw(guru[1].id) === pw1 && await o.page.textContent('.side a.nav[href="#/pengguna"] .cnt') === '1', 'operator: Abaikan → hilang dari daftar, sandi tidak berubah');
    await o.page.click(`[data-minta] [data-reset="${guru[0].id}"]`); await o.page.click('dialog .modal-f [data-i="1"]'); await o.page.waitForSelector('dialog:has-text("Sandi baru")');
    const sandi = (await o.page.textContent('dialog .card b.mono')).trim(); await o.page.click('dialog .modal-f [data-i="1"]'); await o.page.waitForFunction(() => !document.querySelector('[data-minta]'));
    cek(!await o.page.$('.side a.nav[href="#/pengguna"] .cnt'), 'operator: Reset sandi → kartu & angka hilang');
    const masuk = J(g.req('login', { email: guru[0].email, password: sandi })); cek(masuk.success && masuk.data.wajibGanti, 'guru bisa masuk dengan sandi baru dan wajib menggantinya', masuk.message);
    await o.ctx.close();

    const w = await konteks(SW4); await w.page.goto(URL0 + '#/beranda'); await w.page.waitForSelector('.side a.nav'); g.req('mintaReset', { email: guru[2].email }); await w.page.reload(); await w.page.waitForSelector('#view .card'); await tunggu(w.page, 500);
    cek(!(await w.page.textContent('body')).includes('reset sandi'), 'guru tidak melihat permintaan reset'); await w.ctx.close();
  });

  // 4. server belum diperbarui (backend < v1.17.0): pengguna diarahkan ke operator, halaman lain tetap jalan
  bagian(async () => {
    const { ctx, page } = await konteks(null, { jalur: b => (b.action === 'mintaReset' ? { success: false, code: 'AKSI', message: 'Aksi tidak dikenal: mintaReset' } : null) });
    await page.goto(URL0 + '#/masuk'); await page.waitForSelector('#em'); await page.fill('#em', guru[0].email); await page.click('[data-lupa]'); await page.click('dialog .modal-f [data-i="1"]');
    await page.waitForSelector('dialog .alert.err'); cek(/Hubungi operator sekolah secara langsung/.test(await page.textContent('dialog')), 'server lama: pesan jelas untuk menghubungi operator', await page.textContent('dialog')); await ctx.close();
    const lama = await konteks(SOP, { jalur: b => { if (b.action !== 'boot') return null; const r = J(g.req('boot', b.data, b.token)); delete r.data.mintaReset; return r; } });
    await lama.page.goto(URL0 + '#/pengguna'); await lama.page.waitForSelector('[data-edit]'); cek(!await lama.page.$('[data-minta]'), 'server lama: menu Pengguna tetap terbuka tanpa kartu permintaan'); await lama.ctx.close();
  });
  await Promise.all(kelompok);

  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

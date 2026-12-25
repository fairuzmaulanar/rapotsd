// Uji tampilan v1.16.2–v1.16.3 di Chromium: data yang diketik/diimpor tidak hilang dan tidak tertukar.
// Absensi diketik cepat, antrean simpan setelah muat ulang & ganti akun, impor nilai (sel kosong), impor siswa (NIS vs NISN),
// perubahan belum disimpan (TP, Rombel & Pengampu, Tampilan Rapor), pencarian di grid nilai, pilih semua di Persetujuan, keputusan di portal orang tua, tautan rusak.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui1162');
const PORT = 8773, URL0 = `http://localhost:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const J = x => JSON.parse(JSON.stringify(x));
const tabel = t => J(g.run(`bacaTabel_('${t}')`));
const pengguna = tabel('Pengguna'), rombel = tabel('Rombel'), P = g.run('periodeAktif_().id');
const punya = (u, p) => String(u.peran).split(',').includes(p);
const op = pengguna.find(u => punya(u, 'operator')), ks = pengguna.find(u => punya(u, 'kepsek'));
const R4 = rombel.find(r => r.nama === '4A'), wali4 = pengguna.find(u => u.id === R4.wali_id);
const sesi = (u, peran) => ({ token: g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const SOP = sesi(op, ['operator']), SKS = sesi(ks, ['kepsek']), SW4 = sesi(wali4, ['guru']);
const siswaOrtu = J(g.run(`cariId_('Siswa','${tabel('Anggota').find(a => a.rombel_id === R4.id).siswa_id}')`));
const SORT = { token: g.run(`buatSesi_({s:'${siswaOrtu.id}', r:['ortu'], n:'${siswaOrtu.nama}'}, 72)`), user: { id: siswaOrtu.id, nama: siswaOrtu.nama, peran: ['ortu'] } };
const isi = (aksi, data, s) => { const r = J(g.req(aksi, data, s.token)); if (!r.success) throw new Error(aksi + ': ' + r.message); return r.data; };

const mrW4 = tabel('MapelRombel').filter(m => m.rombel_id === R4.id && (!m.guru_id || m.guru_id === wali4.id));
const buku = id => isi('bukuNilai', { mr_id: id, periode_id: P }, SW4);
const MR = mrW4.find(m => { const b = buku(m.id); return b.bisaTulis && !b.kunciSAS && b.siswa.length > 3 && b.lm.some(l => l.tp.length > 1); });
const MR2 = mrW4.find(m => m.id !== MR.id);
const tpBuku = () => { const b = buku(MR.id); return b.lm.flatMap(l => l.tp); };
const nilaiTp = (a, k) => ((buku(MR.id).nilai.tp || {})[a] || {})[k];
const wali = () => isi('waliData', { rombel_id: R4.id, periode_id: P }, SW4);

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
  /** jalur(body) boleh mengembalikan 'putus' (jaringan gagal), 'gantung' (tidak pernah dijawab), fungsi(jawaban) → jawaban, atau undefined. */
  async function konteks(s, { jalur, lsAwal = {} } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([s, awal]) => {
      localStorage.setItem('rk:pasang-tutup', '1'); localStorage.setItem('rk:privasi-ortu', '1');
      if (s && !sessionStorage.getItem('uji:awal')) { sessionStorage.setItem('uji:awal', '1'); localStorage.setItem('rk:sesi', JSON.stringify(s)); Object.keys(awal).forEach(k => localStorage.setItem(k, JSON.stringify(awal[k]))); }
    }, [s, lsAwal]);
    const kirim = [];
    await ctx.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      if (body.action) kirim.push(body);
      const cara = jalur && await jalur(body);
      if (cara === 'gantung') return;
      if (cara === 'putus') return route.abort();
      let r = J(g.req(body.action, body.data, body.token));
      if (typeof cara === 'function') r = await cara(r);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r) }).catch(() => {});
    });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage(); page.setDefaultTimeout(10000);
    page.on('pageerror', e => galat.push('pageerror ' + e.message));
    return { ctx, page, kirim };
  }
  /** Satu bagian yang macet dicatat sebagai gagal; bagian berikutnya tetap dijalankan. */
  const bagian = async fn => { try { await fn(); } catch (e) { galat.push('berhenti di tengah: ' + String(e.message).split('\n')[0] + ' ' + ((String(e.stack).match(/ui1162\.js:\d+/g) || [])[0] || '')); } for (const c of browser.contexts()) await c.close().catch(() => {}); };
  const tunggu = (page, ms) => page.waitForTimeout(ms);
  const sampai = async (page, f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await tunggu(page, 100); } return false; };
  const tersimpan = page => sampai(page, () => page.evaluate(() => !Simpan.info().pending));
  /** Masuk di tab yang sama, langkahnya sama seperti formulir masuk. */
  const masuk = (page, s) => page.evaluate(async s => { simpanSesi(s.token, s.user, false); S.periodeId = LS.get('rk:periode:' + s.user.id); await muatBoot(true); Simpan.pulihkan(); go('/beranda'); }, s);
  const pilihBerkas = async (page, klik, nama, sheets) => {
    const b64 = await page.evaluate(async sheets => {
      await Lazy('js/xlsx-lite.js');
      const u8 = new Uint8Array(await (await XLSXLite.buat(sheets)).arrayBuffer());
      let s = ''; u8.forEach(x => { s += String.fromCharCode(x); }); return btoa(s);
    }, sheets);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click(klik)]);
    await fc.setFiles({ name: nama, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(b64, 'base64') });
  };
  const sel = (ri, n) => `[data-grid] tr[data-ri="${ri}"] td.cell >> nth=${n}`;
  const isiSel = async (page, ri, n, v) => { await page.click(sel(ri, n)); await page.keyboard.type(String(v)); await page.keyboard.press('Enter'); };
  const bukaNilai = async page => { await page.goto(URL0 + '#/nilai'); await page.waitForSelector('[data-grid] td.cell', { timeout: 15000 }); await tunggu(page, 400); };
  const CTX = { 'rk:ctx': { mr: MR.id, rombel: R4.id, modeNilai: 'tp' } };

  // 1. absensi: Sakit → Izin → Alpa → catatan diisi cepat, semuanya sampai ke server
  await bagian(async () => {
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX });
    await page.goto(URL0 + '#/kelas'); await page.waitForSelector('[data-aid] [data-f="sakit"]', { timeout: 15000 }); await tunggu(page, 500);
    const [a, b] = await page.$$eval('[data-aid]', x => x.map(y => y.dataset.aid));
    await page.click(`[data-aid="${a}"] [data-f="sakit"]`);
    for (const v of ['13', '12', '11']) { await page.keyboard.press('Control+a'); await page.keyboard.type(v, { delay: 30 }); await page.keyboard.press('Tab'); }
    await page.fill(`[data-aid="${b}"] [data-f="sakit"]`, '4'); await page.fill(`[data-aid="${b}"] [data-f="catatan"]`, 'Rajin membaca.');
    await page.evaluate(() => go('/beranda'));   // langsung pindah halaman
    await tunggu(page, 600); await tersimpan(page);
    const d = wali().data;
    cek(d[a].sakit === 13 && d[a].izin === 12 && d[a].alpa === 11, 'absensi: tiga kolom yang diketik cepat semuanya tersimpan', JSON.stringify(d[a]));
    cek(d[b].sakit === 4 && d[b].catatan === 'Rajin membaca.', 'absensi: isian terakhir tersimpan walau langsung pindah halaman', JSON.stringify(d[b]));
    await page.evaluate(() => go('/kelas')); await page.waitForSelector(`[data-aid="${a}"] [data-f="izin"]`); await tunggu(page, 400);
    await page.fill(`[data-aid="${a}"] [data-f="izin"]`, '999'); await tunggu(page, 700); await tersimpan(page);
    cek(await page.$(`[data-aid="${a}"] [data-f="izin"].err`) && wali().data[a].izin === 12, 'absensi: angka di luar batas ditandai dan tidak disimpan');
    await ctx.close();
  });

  // 2. antrean: nilai diubah lagi selagi kiriman pertama belum dijawab, lalu halaman dimuat ulang → nilai terakhir yang menang
  const siswa = buku(MR.id).siswa, tp = tpBuku();
  isi('simpanNilai', { mr_id: MR.id, periode_id: P, changes: siswa.slice(0, 5).map(x => ({ t: 'tp', a: x.id, k: tp[0].id, v: 50 })) }, SW4);   // nilai awal pasti berbeda dari yang diketik
  await bagian(async () => {
    let n = 0;
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX, jalur: b => (b.action === 'simpanNilai' && !n++ ? 'gantung' : undefined) });
    const dlg = []; page.on('dialog', d => { dlg.push(d.type()); d.accept().catch(() => {}); });
    await bukaNilai(page);
    await isiSel(page, 0, 0, 70); await sampai(page, () => n > 0);
    await isiSel(page, 0, 0, 80); await tunggu(page, 100);
    const urut = await page.evaluate(id => Object.values(JSON.parse(localStorage.getItem('rk:antrian:' + id)))[0].changes.map(x => x[1].v), wali4.id);
    cek(urut.join() === '70,80', 'antrean di perangkat: yang lama dulu, yang terbaru terakhir', urut.join());
    await page.reload(); await page.waitForSelector('[data-grid] td.cell', { timeout: 15000 });
    cek(dlg.includes('beforeunload'), 'muat ulang saat ada perubahan belum terkirim: browser bertanya dulu');
    await tersimpan(page);
    cek(nilaiTp(siswa[0].id, tp[0].id) === 80, 'antrean setelah muat ulang: nilai terakhir (80) yang tersimpan', String(nilaiTp(siswa[0].id, tp[0].id)));
    await ctx.close();
  });
  await bagian(async () => {   // kiriman pertama masih di jalan (sudah diterima server, belum dijawab) & tidak ada perubahan lain → tetap ditanya
    let masukSrv = false;
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX, jalur: b => { if (b.action === 'simpanNilai') { masukSrv = true; return 'gantung'; } } });
    const dlg = []; page.on('dialog', d => { dlg.push(d.type()); d.accept().catch(() => {}); });
    await bukaNilai(page); await isiSel(page, 1, 0, 71); await sampai(page, () => masukSrv);
    await page.reload();
    cek(dlg.includes('beforeunload'), 'menutup halaman saat kiriman belum dijawab: browser bertanya dulu');
    await ctx.close();
  });

  // 3. ganti akun di tab yang sama: antrean guru tidak terkirim dengan sesi operator, dan terkirim saat guru masuk lagi
  await bagian(async () => {
    let putus = true;
    const { ctx, page, kirim } = await konteks(SW4, { lsAwal: CTX, jalur: b => (b.action === 'simpanNilai' && putus ? 'putus' : undefined) });
    await bukaNilai(page); await isiSel(page, 2, 0, 77); await sampai(page, () => page.evaluate(() => Simpan.info().status === 'offline'));
    await page.evaluate(() => keluar()); await page.waitForFunction(() => location.hash === '#/masuk');
    const simpanan = await page.evaluate(id => [localStorage.getItem('rk:antrian:' + id), localStorage.getItem('rk:antrian:-')], wali4.id);
    cek(/77/.test(simpanan[0] || '') && !simpanan[1], 'keluar: perubahan yang belum terkirim disimpan atas nama guru itu', JSON.stringify(simpanan));
    putus = false; await masuk(page, SOP); await tunggu(page, 5500);
    cek(!kirim.some(b => b.action === 'simpanNilai' && b.token === SOP.token) && nilaiTp(siswa[2].id, tp[0].id) !== 77, 'antrean guru tidak terkirim dengan sesi operator');
    cek(await page.evaluate(() => Simpan.info().pending) === 0, 'operator tidak melihat antrean milik guru');
    await page.evaluate(() => keluar()); await masuk(page, SW4); await tersimpan(page);
    cek(nilaiTp(siswa[2].id, tp[0].id) === 77 && !await page.evaluate(id => localStorage.getItem('rk:antrian:' + id), wali4.id), 'guru masuk lagi: perubahan terkirim dan antrean kosong', String(nilaiTp(siswa[2].id, tp[0].id)));
    await ctx.close();
  });
  await bagian(async () => {   // jawaban datang setelah ganti akun: tidak dikirim ulang, dan jawaban "sesi berakhir" untuk guru tidak mengeluarkan operator
    let lepas; const tahan = new Promise(r => { lepas = r; }); let n = 0;
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX, jalur: b => {
      if (b.action !== 'simpanNilai') return undefined;
      return n++ ? async () => { await tahan; return { success: false, code: 'SESI', message: 'Sesi berakhir' }; } : async r => { await tahan; return r; };
    } });
    await bukaNilai(page); await isiSel(page, 3, 0, 66); await sampai(page, () => n === 1);
    await page.evaluate(([a, k]) => { Simpan.tambah('bn|lain', 'simpanNilai', { mr_id: 'x', periode_id: 'x' }, [['tp|' + a + '|' + k, { t: 'tp', a, k, v: 1 }]], { segera: true }); }, [siswa[3].id, tp[0].id]);
    await sampai(page, () => n === 2);
    await page.evaluate(() => keluar()); await masuk(page, SOP); lepas(); await tunggu(page, 700);
    const st = await page.evaluate(id => ({ user: S.user && S.user.id, hash: location.hash, q: JSON.parse(localStorage.getItem('rk:antrian:' + id) || '{}') }), wali4.id);
    cek(st.user === op.id && st.hash === '#/beranda', 'jawaban "sesi berakhir" untuk akun lama tidak mengeluarkan akun yang sekarang', JSON.stringify(st));
    cek(Object.keys(st.q).join() === 'bn|lain', 'kiriman yang berhasil dihapus dari antrean guru, yang gagal tetap disimpan', Object.keys(st.q).join());
    await ctx.close();
  });
  await bagian(async () => {   // sesi berakhir di tengah penyimpanan
    let habis = true;
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX, jalur: b => (b.action === 'simpanNilai' && habis ? () => ({ success: false, code: 'SESI', message: 'Sesi berakhir' }) : undefined) });
    await bukaNilai(page); await isiSel(page, 4, 0, 65); await page.waitForFunction(() => location.hash === '#/masuk', null, { timeout: 8000 });
    habis = false; await masuk(page, SW4); await tersimpan(page);
    cek(nilaiTp(siswa[4].id, tp[0].id) === 65, 'sesi berakhir saat menyimpan: nilai terkirim setelah masuk lagi', String(nilaiTp(siswa[4].id, tp[0].id)));
    await ctx.close();
  });

  // 4. impor nilai: sel kosong tidak menghapus nilai; sel tidak valid dihitung
  await bagian(async () => {
    isi('simpanNilai', { mr_id: MR.id, periode_id: P, changes: [{ t: 'tp', a: siswa[0].id, k: tp[0].id, v: 84 }, { t: 'tp', a: siswa[0].id, k: tp[1].id, v: 60 }, { t: 'tp', a: siswa[1].id, k: tp[1].id, v: 73 }] }, SW4);
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX });
    await bukaNilai(page);
    await pilihBerkas(page, '[data-impor]', 'nilai.xlsx', [{ nama: 'Nilai', rows: [['ID (jangan diubah)', 'No', 'NISN', 'Nama', 'TP ' + tp[0].kode, 'TP ' + tp[1].kode],
      [siswa[0].id, 1, siswa[0].nisn, siswa[0].nama, '', 91], [siswa[1].id, 2, siswa[1].nisn, siswa[1].nama, 'abc', ' ']] }]);
    await page.waitForSelector('.toast:has-text("nilai diimpor")', { timeout: 8000 });
    const pesan = await page.textContent('.toast:has-text("nilai diimpor")');
    await tersimpan(page);
    cek(nilaiTp(siswa[0].id, tp[0].id) === 84 && nilaiTp(siswa[1].id, tp[1].id) === 73, 'impor nilai: sel kosong tidak menghapus nilai yang sudah ada', nilaiTp(siswa[0].id, tp[0].id) + ', ' + nilaiTp(siswa[1].id, tp[1].id));
    cek(nilaiTp(siswa[0].id, tp[1].id) === 91 && /1 nilai diimpor, 1 sel tidak valid/.test(pesan), 'impor nilai: sel terisi masuk, sel tidak valid dilaporkan', pesan);
    await ctx.close();
  });

  // 5. impor siswa: NIS tidak tertukar NISN (template aplikasi & judul kolom gaya Dapodik)
  await bagian(async () => {
    const { ctx, page } = await konteks(SOP);
    await page.goto(URL0 + '#/siswa'); await page.waitForSelector('[data-cari]', { timeout: 15000 });
    const klik = await page.evaluate(() => { const b = [...document.querySelectorAll('#view button, main button, button')].find(x => /Impor/.test(x.textContent)); b.setAttribute('data-uji-impor', ''); return '[data-uji-impor]'; });
    const judul = await page.evaluate(() => KOLOM_IMPOR.map(k => k[1]));
    await pilihBerkas(page, klik, 'siswa.xlsx', [{ nama: 'Siswa', rows: [judul, ['0123456789', '2301', 'Uji Impor Satu', 'Satu', 'L', 'Kota', '2016-05-17', 'Islam', 'TK Harapan', 'Jl. Melati 1', 'Budi', 'Wiraswasta', 'Sari', 'Guru', 'Wati', 'Petani', 'Jl. Wali 2', '628120000000']] }]);
    await page.waitForSelector('dialog.modal .modal-f [data-i="2"]'); await page.click('dialog.modal .modal-f [data-i="2"]');
    await sampai(page, () => tabel('Siswa').some(s => s.nama === 'Uji Impor Satu'));
    const s = tabel('Siswa').find(x => x.nama === 'Uji Impor Satu') || {};
    cek(String(s.nis) === '2301' && String(s.nisn) === '0123456789', 'impor siswa dari template: NIS dan NISN masing-masing benar', JSON.stringify([s.nis, s.nisn]));
    cek(s.alamat === 'Jl. Melati 1' && s.alamat_wali === 'Jl. Wali 2' && s.nama_ibu === 'Sari' && s.nama_wali === 'Wati' && s.tanggal_lahir && String(s.telp_ortu) === '628120000000', 'impor siswa dari template: kolom lain ikut benar', JSON.stringify(s));
    const peta = await page.evaluate(() => [petaKolomSiswa(['No', 'Nama', 'NIPD', 'JK', 'NISN', 'Tempat Lahir', 'Tanggal Lahir', 'Agama']), petaKolomSiswa(['Nama Peserta Didik', 'NISN', 'Jenis Kelamin (L/P)', 'Alamat Wali'])]);
    cek(peta[0].nis === 2 && peta[0].nisn === 4 && peta[0].jk === 3 && peta[0].nama === 1, 'judul kolom Dapodik: NIPD dibaca sebagai NIS', JSON.stringify(peta[0]));
    cek(peta[1].nis === undefined && peta[1].nisn === 1 && peta[1].jk === 2 && peta[1].nama === 0 && peta[1].alamat === undefined && peta[1].alamat_wali === 3, 'file tanpa kolom NIS: NIS dikosongkan, bukan diisi NISN', JSON.stringify(peta[1]));
    const tanpaR = await page.evaluate(async () => {
      const blob = await XLSXLite.buat([{ nama: 'A', rows: [['Nama', 'NISN'], ['Budi', 12]] }]), z = await JSZip.loadAsync(blob);
      z.file('xl/worksheets/sheet1.xml', (await z.file('xl/worksheets/sheet1.xml').async('string')).replace(/(<(?:row|c)\b[^>]*?) r="[^"]*"/g, '$1'));
      const f = new File([await z.generateAsync({ type: 'blob' })], 'a.xlsx');
      let rusak = ''; try { await XLSXLite.baca(new File(['bukan excel'], 'b.xlsx')); } catch (e) { rusak = e.message; }
      return { rows: (await XLSXLite.baca(f))[0].rows, rusak };
    });
    cek(JSON.stringify(tanpaR.rows) === '[["Nama","NISN"],["Budi",12]]', 'file .xlsx tanpa nomor sel tetap terbaca', JSON.stringify(tanpaR.rows));
    cek(/tidak dapat dibuka/.test(tanpaR.rusak), 'file rusak: pesan galat jelas', tanpaR.rusak);
    await ctx.close();
  });

  // 6. TP belum disimpan: menu, ganti mapel, muat ulang → ditanya dulu; Batal = tetap di halaman dengan isian utuh
  await bagian(async () => {
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX });
    let unload = 0; page.on('dialog', d => { unload++; d.dismiss().catch(() => {}); });
    await page.goto(URL0 + '#/tp'); const ta = '[data-lm="0"] [data-tp="0"] textarea'; await page.waitForSelector(ta, { timeout: 15000 }); await tunggu(page, 500);
    const tanya = 'dialog.modal:has-text("Perubahan belum disimpan")', batal = tanya + ' .modal-f [data-i="0"]', buang = tanya + ' .modal-f [data-i="1"]';
    await page.click('.tab-mapel a[href="#/nilai"]'); await page.waitForSelector('[data-grid] td.cell', { timeout: 10000 });
    cek(!await page.$(tanya), 'TP tanpa perubahan: pindah halaman tanpa pertanyaan');
    await page.click('.tab-mapel a[href="#/tp"]'); await page.waitForSelector(ta); await tunggu(page, 400);
    await page.fill(ta, 'Teks TP hasil suntingan');
    await page.click('.tab-mapel a[href="#/nilai"]'); await page.waitForSelector(tanya);
    await page.screenshot({ path: path.join(OUT, 'tp-belum-disimpan.png') });
    await page.click(batal); await tunggu(page, 200);
    cek(await page.evaluate(() => location.hash) === '#/tp' && await page.inputValue(ta) === 'Teks TP hasil suntingan', 'TP belum disimpan: Batal → tetap di halaman TP, isian utuh');
    await page.selectOption('[data-pilih-mr]', MR2.id); await page.waitForSelector(tanya); await page.click(batal); await tunggu(page, 200);
    cek(await page.inputValue('[data-pilih-mr]') === MR.id && await page.inputValue(ta) === 'Teks TP hasil suntingan', 'TP belum disimpan: ganti mapel dibatalkan, pilihan mapel kembali');
    // dua kali: langkah riwayat pertama beralamat sama (bekas perpindahan yang dibatalkan)
    await page.evaluate(() => history.back()); await tunggu(page, 300); await page.evaluate(() => history.back()); await page.waitForSelector(tanya); await page.click(batal); await tunggu(page, 200);
    cek(await page.evaluate(() => location.hash) === '#/tp' && await page.inputValue(ta) === 'Teks TP hasil suntingan', 'TP belum disimpan: tombol Kembali browser juga ditanya');
    await page.evaluate(() => { location.reload(); }); await tunggu(page, 600);
    cek(unload === 1 && await page.inputValue(ta) === 'Teks TP hasil suntingan', 'TP belum disimpan: muat ulang ditahan browser', String(unload));
    await page.click('[data-a="simpan"]'); await page.waitForSelector('.toast:has-text("tersimpan")');
    cek(tpBuku()[0].d === 'Teks TP hasil suntingan', 'TP tersimpan di server', tpBuku()[0].d);
    await page.fill(ta, 'Suntingan yang dibuang'); await page.click('.tab-mapel a[href="#/sumatif"]'); await page.waitForSelector(tanya); await page.click(buang);
    await page.waitForFunction(() => location.hash === '#/sumatif'); await tunggu(page, 600);
    cek(!await page.$(ta) && tpBuku()[0].d === 'Teks TP hasil suntingan', 'TP: "Buang perubahan" → pindah halaman, server tidak berubah');
    await ctx.close();
  });

  // 6b. Rombel & Pengampu: pengampu/KKTP/bobot belum disimpan (v1.16.3)
  await bagian(async () => {
    const { ctx, page } = await konteks(SOP, { lsAwal: { 'rk:ctx': { rombelOp: R4.id, tabRombel: 'pengampu' } } });
    const tanya = 'dialog.modal:has-text("Perubahan belum disimpan")', batal = tanya + ' .modal-f [data-i="0"]', buang = tanya + ' .modal-f [data-i="1"]';
    const kktp = `tr[data-mr="${MR.id}"] [data-k="kktp"]`, diServer = () => Number(tabel('MapelRombel').find(m => m.id === MR.id).kktp), awal = diServer();
    const lain = rombel.find(r => r.nama === '5A');
    await page.goto(URL0 + '#/rombel'); await page.waitForSelector(kktp);
    await page.click(`[data-pilih="${lain.id}"]`); await tunggu(page, 200);
    cek(!await page.$(tanya) && !await page.$(kktp), 'Rombel: tanpa perubahan, pindah kelas tanpa pertanyaan');
    await page.click(`[data-pilih="${R4.id}"]`); await page.fill(kktp, '61');
    await page.click('.side a.nav[href="#/siswa"]'); await page.waitForSelector(tanya);
    cek(/Kelas 4A belum disimpan/.test(await page.textContent(tanya)), 'Rombel: pertanyaan menyebut apa yang belum disimpan', await page.textContent(tanya));
    await page.click(batal); await tunggu(page, 150);
    cek(await page.evaluate(() => location.hash) === '#/rombel' && await page.inputValue(kktp) === '61', 'Rombel: Batal → tetap di halaman, isian utuh');
    await page.click('[data-tab] [data-v="anggota"]'); await page.waitForSelector(tanya); await page.click(batal); await tunggu(page, 150);
    cek(await page.inputValue(kktp) === '61' && await page.getAttribute('[data-tab] [data-v="pengampu"]', 'aria-selected') === 'true', 'Rombel: pindah tab dibatalkan, tab lama tetap terpilih');
    await page.click(`[data-pilih="${lain.id}"]`); await page.waitForSelector(tanya); await page.click(batal); await tunggu(page, 150);
    cek(await page.inputValue(kktp) === '61', 'Rombel: pindah kelas dibatalkan, isian utuh');
    await page.click('[data-ubah]'); await page.waitForSelector(tanya); await page.click(buang); await page.waitForSelector('dialog.modal [name=wali_id]');
    await page.click('dialog.modal .modal-f [data-i="0"]'); await tunggu(page, 150);
    cek(Number(await page.inputValue(kktp)) === awal, 'Rombel: "Buang perubahan" mengembalikan angka tersimpan', await page.inputValue(kktp));
    await page.fill(kktp, '62'); await page.click('.side a.nav[href="#/siswa"]'); await page.waitForSelector(tanya); await page.click(batal);
    cek(true, 'Rombel: setelah dibuang, perubahan berikutnya tetap dijaga');
    await page.click('[data-simpan-mr]'); await page.waitForSelector('.toast:has-text("disimpan")'); await tunggu(page, 200);
    await page.click('.side a.nav[href="#/siswa"]'); await page.waitForFunction(() => location.hash === '#/siswa'); await tunggu(page, 200);
    cek(diServer() === 62 && !await page.$(tanya), 'Rombel: setelah disimpan, pindah halaman tanpa pertanyaan', String(diServer()));
    await ctx.close();
  });

  // 6c. Tampilan Rapor: urutan mapel, kelompok, dan tata letak cetak belum disimpan (v1.16.3)
  await bagian(async () => {
    const { ctx, page } = await konteks(SOP, { lsAwal: { 'rk:ctx': { tabTampilan: 'mapel', tingkatTampilan: 3 } } });
    const tanya = 'dialog.modal:has-text("Perubahan belum disimpan")', batal = tanya + ' .modal-f [data-i="0"]', buang = tanya + ' .modal-f [data-i="1"]';
    const baris = () => page.$$eval('[data-row]', a => a.map(x => x.dataset.row)), pergi = '.side a.nav[href="#/siswa"]';
    await page.goto(URL0 + '#/tampilan-rapor'); await page.waitForSelector('[data-row]', { timeout: 15000 });
    await page.click(pergi); await page.waitForFunction(() => location.hash === '#/siswa');
    cek(!await page.$(tanya), 'Tampilan Rapor: tanpa perubahan, pindah halaman tanpa pertanyaan');
    await page.click('.side a.nav[href="#/tampilan-rapor"]'); await page.waitForSelector('[data-row]');
    const semula = await baris(); await page.click(`[data-row="${semula[1]}"] [data-naik]`); await tunggu(page, 150);
    const diubah = await baris();
    await page.click(pergi); await page.waitForSelector(tanya);
    cek(/Urutan mapel Kelas 3 belum disimpan/.test(await page.textContent(tanya)), 'Tampilan Rapor: urutan mapel belum disimpan ditanyakan', await page.textContent(tanya));
    await page.click(batal); await tunggu(page, 150);
    cek((await baris()).join() === diubah.join() && diubah.join() !== semula.join(), 'Tampilan Rapor: Batal → urutan yang diubah utuh');
    // kelompok baru: nama yang diketik bertahan saat daftar digambar ulang, dan mapel yang dipindah ke sana ikut setelah kelompok disimpan
    await page.click('[data-k-tambah]'); await page.locator('[data-kel-list] [data-k] input').last().fill('Kelompok Uji'); await tunggu(page, 100);
    const pindah = diubah[2]; await page.selectOption(`[data-row="${pindah}"] [data-kel]`, { index: await page.$$eval('[data-kel-list] [data-k]', a => a.length) - 1 }); await tunggu(page, 200);
    cek(await page.locator('[data-kel-list] [data-k] input').last().inputValue() === 'Kelompok Uji', 'Tampilan Rapor: nama kelompok yang diketik tidak hilang saat mapel dipindah');
    // tata letak cetak: berubah di tab lain, tidak terbuang saat kelompok disimpan
    await page.click('[data-tabtl] [data-v="cetak"]'); await page.fill('[name=margin_kiri]', '22'); await page.press('[name=margin_kiri]', 'Tab');
    await page.click(pergi); await page.waitForSelector(tanya); const t3 = await page.textContent(tanya); await page.click(batal);
    cek(/Urutan mapel Kelas 3, Kelompok mapel, Tata letak cetak belum disimpan/.test(t3), 'Tampilan Rapor: ketiga bagian disebut', t3);
    await page.click('[data-tabtl] [data-v="mapel"]');
    // server menolak selama ada rapor yang menunggu persetujuan (5A di data contoh): isian tidak boleh hilang
    await page.click('[data-k-simpan]'); await page.waitForSelector('.toast:has-text("menunggu persetujuan")'); await tunggu(page, 200);
    cek(await page.locator('[data-kel-list] [data-k] input').last().inputValue() === 'Kelompok Uji' && (await baris()).includes(pindah), 'Tampilan Rapor: ditolak server, isian tetap utuh');
    tabel('StatusRapor').filter(x => x.status === 'diajukan').forEach(x => g.run(`setStatus_('${x.rombel_id}', '${x.periode_id}', '${x.jenis}', { status: 'draft' })`));
    await page.click('[data-k-simpan]'); await page.waitForSelector('.toast:has-text("Kelompok mapel disimpan")'); await tunggu(page, 300);
    const kel = tabel('KelompokMapel').find(k => k.nama === 'Kelompok Uji');
    cek(kel && await page.inputValue(`[data-row="${pindah}"] [data-kel]`) === kel.id && !!await page.$('.badge.warn:has-text("Belum disimpan")'), 'Tampilan Rapor: menyimpan kelompok tidak membuang urutan yang belum disimpan');
    await page.click('[data-simpan-urut]'); await page.waitForSelector('.toast:has-text("Urutan mapel Kelas 3 disimpan")'); await tunggu(page, 200);
    cek((tabel('MapelRapor').find(x => String(x.tingkat) === '3' && x.mapel_id === pindah) || {}).kelompok_id === kel.id, 'Tampilan Rapor: urutan & kelompok tersimpan di server');
    await page.click('[data-tabtl] [data-v="cetak"]');
    cek(await page.inputValue('[name=margin_kiri]') === '22', 'Tampilan Rapor: margin yang belum disimpan tetap ada setelah bagian lain disimpan');
    await page.click(pergi); await page.waitForSelector(tanya); const t1 = (await page.textContent(tanya + ' .modal-b p')).trim(); await page.click(batal);
    cek(/^Tata letak cetak belum disimpan/.test(t1), 'Tampilan Rapor: hanya tata letak yang masih ditanyakan', t1);
    await page.click('[data-form-cetak] button[type=submit]'); await page.waitForSelector('.toast:has-text("Tata letak cetak disimpan")'); await tunggu(page, 200);
    await page.click(pergi); await page.waitForFunction(() => location.hash === '#/siswa');
    cek(!await page.$(tanya) && String(J(g.run('pengaturan_()')).margin_kiri) === '22', 'Tampilan Rapor: semua tersimpan, pindah halaman tanpa pertanyaan');
    await page.click('.side a.nav[href="#/tampilan-rapor"]'); await page.waitForSelector('[data-form-cetak]'); await page.click('[data-tabtl] [data-v="mapel"]'); await page.click(`[data-row="${(await baris())[1]}"] [data-naik]`);
    await page.click(pergi); await page.waitForSelector(tanya); await page.click(buang); await page.waitForFunction(() => location.hash === '#/siswa');
    cek(true, 'Tampilan Rapor: "Buang perubahan" → pindah halaman');
    await ctx.close();
  });

  // 7. grid nilai: hasil pencarian tetap tersaring setelah mengisi nilai; panah & tempel melewati baris tersembunyi
  await bagian(async () => {
    const { ctx, page } = await konteks(SW4, { lsAwal: CTX });
    await bukaNilai(page);
    const kata = (() => { for (const s of siswa) for (const w of s.nama.toLowerCase().split(' ')) { const n = siswa.map((x, i) => (x.nama + ' ' + (x.nisn || '')).toLowerCase().includes(w) ? i : -1).filter(i => i > -1); if (w.length > 2 && n.length >= 2 && n.length < siswa.length && n[1] - n[0] > 1) return { w, n }; } return null; })();
    if (!kata) cek(false, 'data contoh punya nama yang cocok untuk uji pencarian');
    else {
      const tampak = () => page.$$eval('[data-grid] tbody tr', a => a.filter(x => x.offsetParent !== null).map(x => +x.dataset.ri));
      await page.fill('[data-cari]', kata.w); await tunggu(page, 350);
      cek((await tampak()).join() === kata.n.join(), 'pencarian grid menyaring siswa', (await tampak()).join() + ' vs ' + kata.n.join());
      const antara = kata.n[0] + 1, sebelum = nilaiTp(siswa[antara].id, tp[0].id);
      await isiSel(page, kata.n[0], 0, 55); await page.keyboard.type('56'); await page.keyboard.press('Enter'); await tersimpan(page);
      cek((await tampak()).join() === kata.n.join(), 'pencarian tetap berlaku setelah nilai diisi', (await tampak()).join());
      cek(nilaiTp(siswa[kata.n[0]].id, tp[0].id) === 55 && nilaiTp(siswa[kata.n[1]].id, tp[0].id) === 56 && nilaiTp(siswa[antara].id, tp[0].id) === sebelum, 'Enter pindah ke siswa berikutnya yang tampil, siswa tersembunyi tidak berubah');
      await page.click(sel(kata.n[0], 0));
      await page.evaluate(() => { const dt = new DataTransfer(); dt.setData('text', '61\n62'); document.querySelector('[data-grid] .sheet-wrap').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
      await tersimpan(page);
      cek(nilaiTp(siswa[kata.n[0]].id, tp[0].id) === 61 && nilaiTp(siswa[kata.n[1]].id, tp[0].id) === 62 && nilaiTp(siswa[antara].id, tp[0].id) === sebelum, 'tempel dari Excel hanya mengisi siswa yang tampil');
      await page.fill('[data-cari]', ''); await tunggu(page, 350);
      cek((await tampak()).length === siswa.length, 'pencarian dikosongkan: semua siswa tampil lagi');
    }
    await ctx.close();
  });

  // 8. kepala sekolah: "pilih semua" hanya memilih rombel yang tampil
  await bagian(async () => {
    const { ctx, page } = await konteks(SKS, { jalur: b => (b.action === 'progres' ? r => { r.data.rombel.forEach(x => { x.status.SAS = Object.assign({}, x.status.SAS, { status: 'diajukan' }); }); return r; } : undefined) });
    await page.goto(URL0 + '#/persetujuan'); await page.waitForSelector('[data-semua]', { timeout: 15000 }); await tunggu(page, 500);
    const semua = await page.$$eval('tr[data-rid]', a => a.length);
    await page.selectOption('[data-fase]', 'B'); await tunggu(page, 200);
    const faseB = await page.$$eval('tr[data-rid]', a => a.length);
    await page.click('[data-semua]'); await tunggu(page, 200);
    const teks = await page.textContent('.toolbar:has([data-setujui-pilih])');
    cek(faseB > 0 && faseB < semua && teks.includes(faseB + ' rombel dipilih'), 'persetujuan: "pilih semua" hanya rombel yang tampil', `${teks.trim().slice(0, 40)} (tampil ${faseB} dari ${semua})`);
    cek(await page.isChecked('[data-semua]'), 'persetujuan: kotak "pilih semua" tercentang bila semua yang tampil dipilih');
    await page.click('[data-semua]'); await tunggu(page, 200);
    cek(!await page.$('[data-setujui-pilih]'), 'persetujuan: hapus centang membatalkan pilihan');
    await ctx.close();
  });

  // 9. portal orang tua: keputusan kenaikan memakai kalimat yang sama dengan lembar rapor
  for (const [tingkat, naik, harap] of [[4, 'ya', 'Naik ke Kelas V (Lima)'], [4, 'tidak', 'Tinggal di Kelas IV (Empat)'], [6, 'ya', 'LULUS']]) await bagian(async () => {
    const { ctx, page } = await konteks(SORT, { jalur: b => (b.action === 'ortuRapor' ? r => { r.data.isi.rapor.naik = naik; r.data.isi.rombel.tingkat = tingkat; r.data.isi.periode.semester = 2; return r; } : undefined) });
    await page.goto(URL0 + '#/portal'); await page.waitForSelector('.alert:has-text("Keputusan:")', { timeout: 15000 });
    const t = (await page.textContent('.alert:has-text("Keputusan:") div')).trim();
    cek(t === 'Keputusan: ' + harap, `portal orang tua: kelas ${tingkat} "${naik}" → ${harap}`, t);
    await ctx.close();
  });

  // 10. tautan dengan "%" rusak: halaman "tidak ditemukan", bukan halaman kosong
  await bagian(async () => {
    const { ctx, page } = await konteks(null);
    await page.goto(URL0 + '#/verifikasi/%E0%A4%A'); await tunggu(page, 700);
    cek((await page.textContent('#app')).trim().length > 20, 'tautan rusak tetap menampilkan halaman');
    const q = await page.evaluate(() => { history.replaceState(null, '', '#/x?a=1%202&b=x%3Dy&c=%'); return hashInfo(); });
    cek(q.path === '/x' && q.q.a === '1 2' && q.q.b === 'x=y' && q.q.c === '%', 'parameter tautan dibaca benar', JSON.stringify(q));
    await ctx.close();
  });

  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

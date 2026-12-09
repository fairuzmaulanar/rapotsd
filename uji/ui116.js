// Uji tampilan v1.16.0 di Chromium: menu operator "Tampilan Rapor" (urutan & kelompok mapel per tingkat, unggah logo/TTD/stempel,
// tata letak cetak) dengan pratinjau langsung; TTD & stempel di lembar rapor wali kelas dan portal orang tua (hanya rapor disetujui);
// jenis ekstrakurikuler di menu Mapel & Ekskul. HP 320 px, HP 375 px & komputer: tanpa gulir samping, tanpa galat JavaScript.
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.APP || path.join(__dirname, '..'));
const OUT = process.env.OUT || path.join(process.env.HASIL_UJI || require('os').tmpdir(), 'ui116');
const PORT = 8772, URL0 = `http://localhost:${PORT}/`;
const DSF = Number(process.env.DSF || 1);
fs.mkdirSync(OUT, { recursive: true });

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const J = x => JSON.parse(JSON.stringify(x));
const pengguna = J(g.run("bacaTabel_('Pengguna')")), rombel = J(g.run("bacaTabel_('Rombel')"));
const punya = (u, p) => String(u.peran).split(',').includes(p);
const op = pengguna.find(u => punya(u, 'operator'));
const R4 = rombel.find(r => r.nama === '4A'), R5 = rombel.find(r => r.nama === '5A');
const wali4 = pengguna.find(u => u.id === R4.wali_id), wali5 = pengguna.find(u => u.id === R5.wali_id);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const sesi = (u, peran) => ({ token: tok(u, peran), user: { id: u.id, nama: u.nama, peran, email: u.email } });
const SOP = sesi(op, ['operator']), SW4 = sesi(wali4, ['guru']), SW5 = sesi(wali5, ['guru']);
const anggota4 = J(g.run(`bacaTabel_('Anggota').filter(function(a){return a.rombel_id==='${R4.id}'})`));
const siswaOrtu = J(g.run(`cariId_('Siswa','${anggota4[0].siswa_id}')`));
const SORT = { token: g.run(`buatSesi_({s:'${siswaOrtu.id}', r:['ortu'], n:'${siswaOrtu.nama}'}, 72)`), user: { id: siswaOrtu.id, nama: siswaOrtu.nama, peran: ['ortu'] } };
const peng = () => J(g.run('pengaturan_()'));

const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]); if (f === '/') f = '/index.html';
  if (f === '/js/config.js' && !fs.existsSync(path.join(APP, f))) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end("window.CONFIG={GAS_URL:'https://script.google.com/macros/s/UJI/exec'};"); }
  const p = path.join(APP, f);
  if (!p.startsWith(APP) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const ext = path.extname(p).slice(1);
  res.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' }[ext] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT);

/** Gambar contoh di kanvas browser: tanda tangan & stempel di atas kertas putih (seperti hasil foto), logo berwarna. */
const buatGambar = (page, jenis) => page.evaluate(j => {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (j === 'ttd') {
    c.width = 1200; c.height = 520; g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#1b2a4a'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath();
    g.moveTo(140, 380); g.bezierCurveTo(260, 60, 380, 470, 520, 220); g.bezierCurveTo(640, 20, 720, 430, 860, 180); g.bezierCurveTo(930, 80, 1000, 300, 1080, 240); g.stroke();
    g.beginPath(); g.moveTo(180, 430); g.lineTo(1020, 400); g.stroke();
  } else if (j === 'stempel') {
    c.width = 700; c.height = 700; g.fillStyle = '#fff'; g.fillRect(0, 0, 700, 700);
    g.strokeStyle = '#3346b8'; g.fillStyle = '#3346b8'; g.lineWidth = 16;
    g.beginPath(); g.arc(350, 350, 300, 0, Math.PI * 2); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(350, 350, 200, 0, Math.PI * 2); g.stroke();
    g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText('SD NEGERI', 350, 330); g.fillText('CONTOH', 350, 400);
  } else {
    c.width = 600; c.height = 600; g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 600);
    g.fillStyle = '#0d6b4f'; g.beginPath(); g.moveTo(300, 40); g.lineTo(540, 140); g.lineTo(500, 420); g.lineTo(300, 560); g.lineTo(100, 420); g.lineTo(60, 140); g.closePath(); g.fill();
    g.fillStyle = '#f5c518'; g.font = 'bold 150px sans-serif'; g.textAlign = 'center'; g.fillText('SD', 300, 360);
  }
  return c.toDataURL('image/png').split(',')[1];
}, jenis);

(async () => {
  const browser = await chromium.launch();
  const galat = [], lulus = [];
  const cek = (k, nama, info = '') => (k ? lulus : galat).push(nama + (k || !info ? '' : ': ' + info));
  async function konteks(uk, s) {
    const ctx = await browser.newContext({ viewport: { width: uk.width, height: uk.height }, isMobile: !!uk.hp, hasTouch: !!uk.hp, serviceWorkers: 'block', deviceScaleFactor: DSF });
    await ctx.addInitScript(s => {
      localStorage.setItem('rk:pasang-tutup', '1'); localStorage.setItem('rk:privasi-ortu', '1');
      if (s && !localStorage.getItem('rk:sesi')) localStorage.setItem('rk:sesi', JSON.stringify(s));
    }, s);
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
  const UKURAN = { 'HP kecil': { width: 320, height: 700, hp: true }, HP: { width: 375, height: 780, hp: true }, Komputer: { width: 1366, height: 800 } };
  const TAB = ['mapel', 'gambar', 'cetak'];

  // 1. tiga tab Tampilan Rapor di 3 ukuran layar, tanpa gulir samping; pratinjau rapor tergambar
  for (const [nmUk, uk] of Object.entries(UKURAN)) {
    const { ctx, page } = await konteks(uk, SOP);
    await page.goto(URL0 + '#/tampilan-rapor');
    await page.waitForSelector('[data-pv] .paper', { timeout: 15000 });
    const melebar = [];
    for (const t of TAB) {
      await page.click(`[data-tabtl] [data-v="${t}"]`); await page.waitForTimeout(450);
      const lebar = await page.evaluate(() => document.documentElement.scrollWidth);
      if (lebar > uk.width + 1) melebar.push(`${t} (${lebar} px)`);
      if (nmUk !== 'HP kecil') await page.screenshot({ path: path.join(OUT, `tampilan-${t}-${nmUk === 'HP' ? 'hp' : 'komputer'}.png`), fullPage: true });
    }
    cek(!melebar.length, `Tampilan Rapor · ${nmUk}: 3 tab tanpa gulir samping`, melebar.join(', '));
    await ctx.close();
  }

  // 2. menu operator memuat Tampilan Rapor; guru tidak
  {
    const cekMenu = async (s, harap, nama) => {
      const { ctx, page } = await konteks(UKURAN.Komputer, s);
      await page.goto(URL0 + '#/beranda'); await page.waitForTimeout(900);
      const nav = await page.$$eval('.side a.nav', a => a.map(x => x.getAttribute('href')));
      cek(harap(nav), nama, nav.join(', '));
      await ctx.close();
    };
    await cekMenu(SOP, n => n.includes('#/tampilan-rapor'), 'menu operator: Tampilan Rapor');
    await cekMenu(SW4, n => !n.includes('#/tampilan-rapor'), 'menu wali kelas: tanpa Tampilan Rapor');
  }

  // 3. operator: urutan & kelompok mapel Kelas 4 → tersimpan per tingkat, pratinjau ikut; lalu kembali ke bawaan
  {
    const { ctx, page } = await konteks(UKURAN.Komputer, SOP);
    await page.goto(URL0 + '#/tampilan-rapor');
    await page.waitForSelector('[data-tingkat] [data-t="4"]', { timeout: 15000 });
    await page.click('[data-tingkat] [data-t="4"]'); await page.waitForTimeout(300);
    const awal = await page.$$eval('[data-row]', a => a.map(x => x.dataset.row));
    cek(awal[0] === 'AGAMA' && awal.length >= 7, 'Kelas 4: mapel agama digabung jadi satu baris di urutan pertama', awal.join(','));
    const kedua = awal[1], ketiga = awal[2];
    await page.click(`[data-row="${ketiga}"] [data-naik]`); await page.waitForTimeout(200);
    const urut2 = await page.$$eval('[data-row]', a => a.map(x => x.dataset.row));
    cek(urut2[1] === ketiga && urut2[2] === kedua, 'tombol naik menukar urutan', urut2.join(','));
    cek(!!(await page.$('.badge.warn:has-text("Belum disimpan")')), 'penanda "Belum disimpan" muncul');
    const bing = await page.$$eval('[data-row]', a => (a.find(x => /Bahasa Inggris/.test(x.querySelector('b').textContent)) || a[a.length - 1]).dataset.row);
    await page.selectOption(`[data-row="${bing}"] [data-kel]`, 'km_pilihan'); await page.waitForTimeout(400);
    const grup = await page.$$eval('[data-pv] tr.rp-grup', a => a.map(x => x.textContent.trim()));
    cek(grup.some(x => /Wajib/.test(x)) && grup.some(x => /Pilihan/.test(x)), 'pratinjau: subjudul kelompok Wajib & Pilihan', grup.join(' | '));
    await page.screenshot({ path: path.join(OUT, 'tampilan-mapel-diubah-komputer.png'), fullPage: true });
    await page.click('[data-simpan-urut]'); await page.waitForTimeout(700);
    const mr = J(g.run("bacaTabel_('MapelRapor')")).filter(x => String(x.tingkat) === '4');
    const ke = id => (mr.find(x => x.mapel_id === id) || {});
    cek(mr.length >= 8 && Number(ke(ketiga).urutan) < Number(ke(kedua).urutan) && ke(bing).kelompok_id === 'km_pilihan', 'urutan & kelompok Kelas 4 tersimpan di sheet MapelRapor',
      JSON.stringify(mr.map(x => [x.mapel_id, x.kelompok_id, x.urutan])));
    cek(!J(g.run("bacaTabel_('MapelRapor')")).some(x => String(x.tingkat) === '3'), 'kelas lain tidak ikut berubah');
    // rapor 4A yang belum terbit (SAS) memakai urutan baru: data rapor dari server
    const rd = J(g.req('raporData', { rombel_id: R4.id, periode_id: g.run('periodeAktif_().id'), jenis: 'SAS' }, SW4.token)).data;
    const nm = rd.rapor[0].mapel.map(m => m.kelompok_rapor + ':' + m.nama);
    cek(/Pilihan:Bahasa Inggris/.test(nm.join('|')) && /Pilihan/.test(nm[nm.length - 1]), 'rapor SAS 4A: Bahasa Inggris pindah ke kelompok Pilihan di akhir', nm.join(' | '));
    // kelompok: ganti nama saat rapor 5A (STS) masih menunggu persetujuan → ditolak dengan alasan yang jelas
    await page.fill('[data-k="km_mulok"] input', 'Muatan Lokal Daerah');
    await page.click('[data-k-simpan]'); await page.waitForTimeout(700);
    cek(/rapor 5A \(STS\) sedang menunggu persetujuan/.test(await page.textContent('body')) && !J(g.run("bacaTabel_('KelompokMapel')")).some(k => k.nama === 'Muatan Lokal Daerah'),
      'ubah kelompok ditolak selama ada rapor menunggu persetujuan (5A STS)');
    // hapus kelompok yang dipakai ditolak di layar
    await page.click('[data-k="km_pilihan"] [data-k-hapus]'); await page.waitForTimeout(300);
    cek(/Pindahkan dulu mapel/.test(await page.textContent('body')), 'hapus kelompok yang masih berisi mapel ditolak');
    // kembali ke bawaan
    await page.click('[data-reset]'); await page.waitForSelector('dialog.modal'); await page.click('dialog.modal .modal-f [data-i="1"]'); await page.waitForTimeout(700);
    cek(!J(g.run("bacaTabel_('MapelRapor')")).some(x => String(x.tingkat) === '4'), '"Kembali ke bawaan" menghapus aturan Kelas 4');
    const urut3 = await page.$$eval('[data-row]', a => a.map(x => x.dataset.row));
    cek(urut3.join() === awal.join(), 'urutan kembali seperti semula', urut3.join(','));
    await ctx.close();
  }

  // 4. operator: unggah TTD, stempel & logo (latar putih dibuang), atur tata letak → pratinjau & pengaturan tersimpan
  {
    const { ctx, page } = await konteks(UKURAN.Komputer, SOP);
    await page.goto(URL0 + '#/tampilan-rapor');
    await page.waitForSelector('[data-tabtl] [data-v="gambar"]', { timeout: 15000 });
    await page.click('[data-tabtl] [data-v="gambar"]'); await page.waitForSelector('[data-aset="ttd_kepsek"] input[data-file]', { state: 'attached' });
    for (const [jenis, nama] of [['logo', 'logo'], ['ttd_kepsek', 'ttd'], ['stempel', 'stempel']]) {
      const b64 = await buatGambar(page, nama);
      await page.setInputFiles(`[data-aset="${jenis}"] input[data-file]`, { name: nama + '.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
      await page.waitForSelector(`[data-aset="${jenis}"] .gbr-kotak img`, { timeout: 15000 });
    }
    await page.waitForSelector('[data-pv] .ttd-gbr img.st', { timeout: 5000 }).catch(() => {});
    const p = peng();
    cek(/^as_/.test(p.ttd_kepsek_id) && /^as_/.test(p.stempel_id) && /^as_/.test(p.logo_id), 'id gambar TTD, stempel & logo tersimpan di Pengaturan', [p.ttd_kepsek_id, p.stempel_id, p.logo_id].join(','));
    const aset = J(g.run(`bacaBlok_('Aset',['${p.ttd_kepsek_id}'])['${p.ttd_kepsek_id}']`));
    cek(aset && aset.lebar <= 720 && aset.tinggi <= 320 && /^data:image\/png;base64,/.test(aset.data), 'TTD diperkecil & disimpan sebagai PNG', JSON.stringify({ l: aset && aset.lebar, t: aset && aset.tinggi }));
    const transparan = await page.$eval('[data-aset="ttd_kepsek"] .gbr-kotak img', async im => {
      await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(1, 1, 1, 1).data[3];
    });
    cek(transparan === 0, 'latar putih TTD dibuang (pojok gambar transparan)', String(transparan));
    const pv = await page.$$eval('[data-pv] .ttd-gbr img', a => a.map(x => x.className));
    cek(pv.includes('tt') && pv.includes('st'), 'pratinjau: TTD & stempel tampil di kolom kepala sekolah', pv.join(','));
    cek(!!(await page.$('[data-pv] .kop img')), 'pratinjau: logo unggahan tampil di kop');
    const gulir = await page.$eval('[data-pv]', el => el.scrollTop);
    cek(gulir > 100, 'setelah unggah, pratinjau bergulir ke kolom tanda tangan', String(gulir));
    const luber = await page.$eval('[data-pv] .paper', el => el.scrollHeight - el.clientHeight);
    cek(luber <= 2, 'pratinjau: isi rapor tetap di dalam kertas (kertas tidak menyusut)', luber + ' px');
    await page.addStyleTag({ content: '.toast{display:none!important}' });
    await page.locator('.pratinjau-tl').screenshot({ path: path.join(OUT, 'tampilan-pratinjau-ttd-komputer.png') });
    await page.click('[data-pv-ke] [data-v="atas"]');
    cek(await page.$eval('[data-pv]', el => el.scrollTop) === 0, 'tombol "Kop" menggulir pratinjau ke atas');
    await page.screenshot({ path: path.join(OUT, 'tampilan-gambar-terisi-komputer.png'), fullPage: true });

    await page.click('[data-tabtl] [data-v="cetak"]'); await page.waitForSelector('[data-form-cetak]');
    await page.selectOption('#tl-posisi_ttd_kepsek', 'tengah'); await page.waitForTimeout(400);
    cek(!!(await page.$('[data-pv] .rp-ttd-ks .ttd-gbr img.tt')), 'pratinjau: posisi TTD kepala sekolah di tengah bawah');
    await page.fill('#tl-margin_kiri', '25'); await page.waitForTimeout(400);
    const pad = await page.$eval('[data-pv] .paper', el => getComputedStyle(el).paddingLeft);
    cek(Math.abs(parseFloat(pad) - 25 * 96 / 25.4) < 2, 'pratinjau: margin kiri 25 mm', pad);
    await page.selectOption('#tl-judul_kelompok_mapel', 'selalu'); await page.waitForTimeout(400);
    cek((await page.$$('[data-pv] tr.rp-grup')).length >= 1, 'pratinjau: subjudul kelompok "Selalu tampil"');
    await page.screenshot({ path: path.join(OUT, 'tampilan-cetak-tengah-komputer.png'), fullPage: true });
    await page.fill('#tl-halaman_awal', '5');
    await page.click('[data-form-cetak] button[type=submit]'); await page.waitForTimeout(900);
    const p2 = peng();
    cek(p2.posisi_ttd_kepsek === 'tengah' && String(p2.margin_kiri) === '25' && p2.judul_kelompok_mapel === 'selalu' && p2.halaman_awal === '5', 'tata letak cetak tersimpan',
      JSON.stringify([p2.posisi_ttd_kepsek, p2.margin_kiri, p2.judul_kelompok_mapel, p2.halaman_awal]));
    // PDF contoh dari pratinjau
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-pv-pdf]')]);
    const pdf = fs.readFileSync(await dl.path());
    fs.writeFileSync(path.join(OUT, 'contoh-rapor.pdf'), pdf);
    cek(pdf.slice(0, 5).toString() === '%PDF-' && pdf.length > 20000 && /\/Subtype\s*\/Image/.test(pdf.toString('latin1')), 'PDF contoh berisi gambar (TTD/stempel/logo)', pdf.length + ' B');
    await ctx.close();
  }

  // 5. wali kelas 4A (STS disetujui): TTD & stempel tercetak; wali 5A (STS diajukan): belum
  {
    const lihat = async (s, nama, harapTtd) => {
      const { ctx, page } = await konteks(UKURAN.Komputer, s);
      await page.goto(URL0 + '#/rapor'); await page.waitForSelector('[data-tab]', { timeout: 15000 });
      const jenis = await page.$('[data-jenis] [data-v="STS"]'); if (jenis) { await jenis.click(); await page.waitForTimeout(500); }
      await page.click('[data-tab] [data-v="rapor"]');
      await page.waitForSelector('[data-stage] .paper', { timeout: 20000 }); await page.waitForTimeout(500);
      const img = await page.$$eval('[data-stage] .paper:first-child .ttd-gbr img', a => a.map(x => x.className + ':' + (x.naturalWidth > 0)));
      const ks = !!(await page.$('[data-stage] .paper:first-child .rp-ttd-ks'));
      if (harapTtd) cek(img.includes('tt:true') && img.includes('st:true') && ks, nama + ': TTD & stempel kepala sekolah tercetak (posisi tengah)', img.join(',') + ' ks=' + ks);
      else cek(!img.length && ks, nama + ': belum disetujui → tanpa TTD & stempel', img.join(','));
      await page.screenshot({ path: path.join(OUT, `${nama.replace(/\W+/g, '-')}-rapor-komputer.png`), fullPage: false });
      if (harapTtd) {   // lembar utuh tanpa bilah atas yang menempel
        await page.addStyleTag({ content: '.topbar{visibility:hidden}' });
        await page.locator('[data-stage] .paper').first().screenshot({ path: path.join(OUT, 'wali-4A-lembar-rapor-ttd.png') });
      }
      await ctx.close();
    };
    await lihat(SW4, 'wali 4A STS disetujui', true);
    await lihat(SW5, 'wali 5A STS diajukan', false);
  }

  // 6. portal orang tua (HP): lembar rapor memuat TTD & stempel tanpa memanggil API gambar
  {
    const { ctx, page } = await konteks(UKURAN.HP, SORT);
    const panggil = [];
    page.on('request', r => { if (/script\.google/.test(r.url())) { try { panggil.push(JSON.parse(r.postData() || '{}').action); } catch (e) { /* */ } } });
    await page.goto(URL0 + '#/portal');
    await page.waitForSelector('[data-tab] [data-v="lembar"]', { timeout: 20000 });
    await page.click('[data-tab] [data-v="lembar"]');
    await page.waitForSelector('[data-stage] .paper', { timeout: 20000 }); await page.waitForTimeout(500);
    const img = await page.$$eval('[data-stage] .ttd-gbr img', a => a.map(x => x.className + ':' + (x.naturalWidth > 0)));
    cek(img.includes('tt:true') && img.includes('st:true'), 'portal orang tua: TTD & stempel tampil di lembar rapor', img.join(','));
    cek(!panggil.includes('aset'), 'portal orang tua tidak memanggil API gambar (ikut data rapor)', panggil.join(','));
    cek(await lebarOk(page), 'portal orang tua: lembar rapor tanpa gulir samping');
    await page.screenshot({ path: path.join(OUT, 'ortu-lembar-ttd-hp.png'), fullPage: false });
    await ctx.close();
  }

  // 7. Mapel & Ekskul: jenis ekskul tampil & bisa diubah
  {
    const { ctx, page } = await konteks(UKURAN.HP, SOP);
    await page.goto(URL0 + '#/mapel'); await page.waitForSelector('[data-ek-baru]', { timeout: 15000 });
    const teks = await page.textContent('body');
    cek(/Pramuka/.test(teks) && /Kepramukaan|Pramuka ·|Olahraga|Seni/.test(teks), 'daftar ekskul menampilkan jenis', '');
    await page.click('[data-ek-baru]'); await page.waitForSelector('dialog.modal [name=jenis]');
    await page.fill('dialog.modal [name=nama]', 'Robotik');
    await page.selectOption('dialog.modal [name=jenis]', 'Sains & Teknologi');
    await page.screenshot({ path: path.join(OUT, 'ekskul-jenis-hp.png') });
    await page.click('dialog.modal .modal-f [data-i="1"]'); await page.waitForTimeout(800);
    const ek = J(g.run("bacaTabel_('Ekskul')")).find(e => e.nama === 'Robotik');
    cek(ek && ek.jenis === 'Sains & Teknologi', 'ekskul baru tersimpan dengan jenisnya', JSON.stringify(ek));
    cek(await lebarOk(page), 'Mapel & Ekskul di HP tanpa gulir samping');
    await ctx.close();
  }

  await browser.close(); server.close();
  lulus.forEach(x => console.log('✓ ' + x)); galat.forEach(x => console.log('✗ ' + x));
  console.log(galat.length ? `UI GAGAL — ${galat.length} masalah` : `UI OK — ${lulus.length} pemeriksaan, tangkapan layar di ${OUT}`);
  process.exit(galat.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

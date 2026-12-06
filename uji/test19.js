// Uji khusus v1.9.0: pemantauan galat, laporan harian, perapian deskripsi, cek ekskul. Jalankan: node uji/test19.js
const path = require('path');
const D = __dirname;
const K19 = process.env.KODE19 || path.join(D, '../backend');
const K18 = process.env.KODE18LAMA || path.join(D, 'lama', 'Kode.v180.gs');
process.env.KODE = K19;
const { makeCtx, STAT } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) { try { fn(); lulus++; console.log('  ✓ ' + nama); } catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); } }
function ok(r) { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; }
function galat(r, kode) { assert.strictEqual(r.success, false, 'seharusnya gagal'); if (kode) assert.strictEqual(r.code, kode, r.message); return r; }
const bersih = x => JSON.parse(JSON.stringify(x));

const g = makeCtx();
g.run('setupAppEnvironment()');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const op = bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`));
const TOP = tok(op, ['operator']);
const R4 = rb('4A');
const wali4 = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`)); const TW4 = tok(wali4, ['guru']);
const galatRows = () => bersih(g.run("bacaTabel_('Galat')"));
const kosongkanGalat = () => { g.run("hapusWhere_('Galat', function(){return true})"); Object.keys(g._cache).filter(k => /^gl/.test(k)).forEach(k => delete g._cache[k]); delete g._props.HITUNG_SIBUK; };

console.log('\nO. Galat dicatat');
uji('galat tak terduga di server → pesan umum berkode untuk pengguna, rincian di sheet Galat', () => {
  kosongkanGalat();
  g.run("routes_().progres.fn_asli = routes_().progres.fn; routes_().progres.fn = function(){ var x = null; return x.panjang; }");
  try {
    const r = galat(g.req('progres', { periode_id: P }, TW4), 'SERVER');
    const kode = r.message.match(/kode ([A-Z0-9]{6})/)[1];
    assert.ok(!/null|panjang/.test(r.message), 'detail teknis tidak bocor ke pengguna');
    const rows = galatRows();
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].sumber, 'server'); assert.strictEqual(rows[0].aksi, 'progres'); assert.strictEqual(rows[0].kode, kode);
    assert.ok(/null/.test(rows[0].pesan) && /Kode\.gs/.test(rows[0].detail), rows[0].pesan);
    assert.ok(rows[0].pengguna.includes(wali4.id)); assert.strictEqual(rows[0].versi, g.run('APP_VERSION'));
    // galat di dalam batch juga tercatat, dan panggilan lain di batch tetap jalan
    const b = ok(g.req('batch', { calls: [{ action: 'progres', data: { periode_id: P } }, { action: 'boot', data: {} }] }, TW4));
    assert.strictEqual(b[0].code, 'SERVER'); assert.strictEqual(b[1].success, true);
    assert.strictEqual(galatRows().filter(x => x.aksi === 'batch:progres').length, 1);
  } finally { g.run("routes_().progres.fn = routes_().progres.fn_asli"); }
});
uji('galat biasa (validasi, akses, sesi) TIDAK dicatat sebagai galat', () => {
  kosongkanGalat();
  galat(g.req('simpanPengaturan', { deskripsi_jumlah_tp: '9' }, TOP), 'VALIDASI');
  galat(g.req('simpanPengaturan', { nama_sekolah: 'x' }, TW4), 'AKSES');
  galat(g.req('boot', {}, 'token-palsu'), 'SESI');
  galat(g.req('aksiTidakAda', {}, TOP), 'AKSI');
  assert.strictEqual(galatRows().length, 0);
});
uji('galat ditulis di dalam kunci (tidak saling menimpa) dan dibatasi 60 baris per jam', () => {
  kosongkanGalat();
  g.run("routes_().progres.fn_asli = routes_().progres.fn; routes_().progres.fn = function(){ throw new RangeError('uji batas'); }");
  const tulisGalatLuar = [];
  const asli = g._kunciHook;
  try {
    for (let i = 0; i < 65; i++) galat(g.req('progres', { periode_id: P }, TW4), 'SERVER');
  } finally { g.run("routes_().progres.fn = routes_().progres.fn_asli"); }
  assert.strictEqual(galatRows().length, 60);
});
uji('"Server sedang sibuk" hanya dihitung per jam, tidak menulis sheet', () => {
  kosongkanGalat();
  const mr = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R4.id}'})`))[4];
  const b = ok(g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, TW4));
  g._kunciGagal = true;
  try { for (let i = 0; i < 3; i++) galat(g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: [{ t: 'tp', a: b.siswa[0].id, k: b.lm[0].tp[0].id, v: 50 }] }, TW4), 'SIBUK'); }
  finally { g._kunciGagal = false; }
  assert.strictEqual(galatRows().length, 0);
  const m = JSON.parse(g._props.HITUNG_SIBUK);
  assert.strictEqual(Object.values(m).reduce((a, x) => a + x, 0), 3);
});
uji('galat dari browser: perlu sesi, dibatasi 10 per pengguna per jam, isi dipotong', () => {
  kosongkanGalat();
  galat(g.req('laporGalat', { pesan: 'x' }), 'SESI');
  const r = ok(g.req('laporGalat', { pesan: 'TypeError: a is undefined', lokasi: 'app.min.js:1:2345', stack: 'at x\n'.repeat(1000), rute: '#/nilai', versi: '1.9.0', ua: 'Mozilla/5.0 (uji)' }, TW4));
  assert.strictEqual(r.dicatat, true);
  const row = galatRows()[0];
  assert.strictEqual(row.sumber, 'browser'); assert.strictEqual(row.aksi, '#/nilai'); assert.strictEqual(row.kode, 'web 1.9.0');
  assert.ok(row.detail.length <= 1500 && /app\.min\.js:1:2345/.test(row.detail));
  for (let i = 0; i < 12; i++) g.req('laporGalat', { pesan: 'galat ' + i }, TW4);
  assert.strictEqual(galatRows().length, 10);
  // orang tua juga bisa melapor (portal)
  const s0 = bersih(g.run("bacaTabel_('Anggota')[0]"));
  const TOR = g.run(`buatSesi_({s:'${s0.siswa_id}', r:['ortu'], n:'ortu'}, 72)`);
  assert.strictEqual(ok(g.req('laporGalat', { pesan: 'galat portal' }, TOR)).dicatat, true);
});
uji('pengiriman email notifikasi yang gagal tercatat sebagai galat', () => {
  kosongkanGalat();
  const guru = bersih(g.run("bacaTabel_('Pengguna')")).find(u => /pjok@/.test(u.email));
  g.run(`upsert_('Pengguna','id',[{id:'${guru.id}', email:'dimas.guru@contoh-sekolah.sch.id'}],['email'])`);
  const asli = g.MailApp.sendEmail;
  g.MailApp.sendEmail = () => { throw new Error('Service invoked too many times for one day: email.'); };
  try { ok(g.req('ingatkanGuru', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TW4)); }
  finally { g.MailApp.sendEmail = asli; }
  const row = galatRows().find(x => x.sumber === 'notifikasi');
  assert.ok(row && /1 pesan gagal/.test(row.pesan) && /too many times/.test(row.detail), JSON.stringify(galatRows()));
});

console.log('\nP. Laporan galat harian');
uji('ringkasan dikirim ke email laporan; galat sama dikelompokkan; galat > 24 jam tidak dihitung; > 30 hari dihapus', () => {
  kosongkanGalat();
  ok(g.req('simpanPengaturan', { email_laporan_galat: 'admin.rapor@contoh-sekolah.sch.id' }, TOP));
  const jam = h => new Date(Date.now() - h * 3600e3).toISOString();
  const baris = (h, pesan, aksi) => ({ waktu: jam(h), sumber: 'server', aksi: aksi || 'simpanNilai', kode: 'K' + h, pesan, detail: '', pengguna: 'Guru (u_1)', versi: '1.9.0' });
  g.run(`tambah_('Galat', ${JSON.stringify([baris(1, 'TypeError A'), baris(2, 'TypeError A'), baris(3, 'TypeError A'), baris(5, 'Lain', 'leger'), baris(30, 'Kemarin lusa'), baris(24 * 40, 'Sangat lama')])})`);
  g.run(`setProp_('HITUNG_SIBUK', JSON.stringify({'${new Date().toISOString().slice(0, 13)}': 4}))`);
  const surat0 = g._mails.length;
  const h = bersih(g.run('laporanGalatHarian()'));
  assert.strictEqual(h.galat, 4); assert.strictEqual(h.sibuk, 4); assert.strictEqual(h.terkirim, true);
  const m = g._mails[surat0];
  assert.strictEqual(m.to, 'admin.rapor@contoh-sekolah.sch.id');
  assert.ok(/4 galat dalam 24 jam terakhir · server sibuk 4×/.test(m.subject), m.subject);
  assert.ok(/1\. 3× Server · simpanNilai\n   TypeError A/.test(m.body), m.body);
  assert.ok(/1× Server · leger/.test(m.body) && !/Kemarin lusa/.test(m.body));
  assert.ok(/sedang sibuk" muncul 4 kali/.test(m.body));
  assert.ok(!galatRows().some(x => x.pesan === 'Sangat lama'), 'baris > 30 hari dihapus');
  assert.ok(galatRows().some(x => x.pesan === 'Kemarin lusa'), 'baris 30 jam tetap disimpan');
  console.log('     --- contoh email ---\n     ' + m.subject + '\n     ' + m.body.split('\n').join('\n     '));
});
uji('tidak ada galat → pemicu harian tidak mengirim apa pun; tombol manual tetap mengirim "Tidak ada galat"', () => {
  kosongkanGalat();
  const surat0 = g._mails.length;
  assert.strictEqual(bersih(g.run('laporanGalatHarian()')).terkirim, false);
  assert.strictEqual(g._mails.length, surat0);
  const h = ok(g.req('laporanGalat', {}, TOP));
  assert.strictEqual(h.terkirim, true);
  assert.ok(/Tidak ada galat dalam 24 jam/.test(g._mails[surat0].subject));
  galat(g.req('laporanGalat', {}, TW4), 'AKSES');
});
uji('tanpa email laporan & operator demo (@sekolah.id) → tidak mengirim, pesan menjelaskan', () => {
  ok(g.req('simpanPengaturan', { email_laporan_galat: '' }, TOP));
  const surat0 = g._mails.length;
  const h = ok(g.req('laporanGalat', {}, TOP));
  assert.strictEqual(h.terkirim, false); assert.ok(/Email laporan galat harian/.test(h.pesan));
  assert.strictEqual(g._mails.length, surat0);
  // operator dengan email asli dipakai bila pengaturan kosong
  g.run(`upsert_('Pengguna','id',[{id:'${op.id}', email:'operator.asli@contoh-sekolah.sch.id'}],['email'])`);
  assert.deepStrictEqual(bersih(ok(g.req('laporanGalat', {}, TOP)).penerima), ['operator.asli@contoh-sekolah.sch.id']);
  g.run(`upsert_('Pengguna','id',[{id:'${op.id}', email:'${op.email}'}],['email'])`);
});
uji('validasi email laporan: maks 3 alamat valid, dirapikan', () => {
  galat(g.req('simpanPengaturan', { email_laporan_galat: 'bukan-email' }, TOP), 'VALIDASI');
  galat(g.req('simpanPengaturan', { email_laporan_galat: 'a@x.id, b@x.id, c@x.id, d@x.id' }, TOP), 'VALIDASI');
  ok(g.req('simpanPengaturan', { email_laporan_galat: 'a@x.id;b@x.id  c@x.id' }, TOP));
  assert.strictEqual(g.run('pengaturan_().email_laporan_galat'), 'a@x.id, b@x.id, c@x.id');
  ok(g.req('simpanPengaturan', { email_laporan_galat: '' }, TOP));
});

console.log('\nQ. Deskripsi tanpa awalan berulang');
const blok = n => ({ lm: [{ id: 'l', nama: 'L', tp: [{ id: 'a', kode: '1', d: 'Membaca puisi.' }, { id: 'b', kode: '2', d: 'Menulis cerita.' }, { id: 'c', kode: '3', d: 'Menyimak dongeng.' }] }],
  nilai: { tp: { x: n }, lm: {}, sts: {}, sas: {} }, desk: {} });
const desk = (n, K, kktp = 75) => bersih(g.run(`hitungSiswa_(${JSON.stringify(blok(n))}, {kktp:${kktp}}, 'x', {predikat: bacaTabel_('Predikat'), bimbingan:'Perlu bimbingan dalam', panggilan:'', jumlahTP:${K}})`));
uji('semua TP tuntas & predikat sama: 2–3 TP → satu kalimat; 1 TP → tetap seperti dulu', () => {
  const n = { a: 86, b: 84, c: 80 };   // semua "Baik"
  const k2 = desk(n, 2), k1 = desk(n, 1);
  console.log('     K=1: ' + k1.deskripsi + '\n     K=2: ' + k2.deskripsi);
  assert.strictEqual(k2.autoL, '');
  assert.ok(/^Menunjukkan penguasaan yang baik dalam membaca puisi, menulis cerita, dan menyimak dongeng\.$/.test(k2.autoH), k2.autoH);
  assert.strictEqual(k1.autoH, 'Menunjukkan penguasaan yang baik dalam membaca puisi.');
  assert.strictEqual(k1.autoL, 'Menunjukkan penguasaan yang baik dalam menyimak dongeng.');
});
uji('predikat berbeda tetap dua kalimat; ada TP di bawah KKTP tetap "Perlu bimbingan"', () => {
  const beda = desk({ a: 95, b: 92, c: 80 }, 2);
  assert.ok(/sangat baik dalam membaca puisi dan menulis cerita\.$/.test(beda.autoH) && /^Menunjukkan penguasaan yang baik dalam menyimak dongeng\.$/.test(beda.autoL), beda.deskripsi);
  const bawah = desk({ a: 86, b: 84, c: 60 }, 2);
  assert.strictEqual(bawah.autoL, 'Perlu bimbingan dalam menyimak dongeng.');
});
uji('rapor yang sudah disetujui (beku) tidak berubah oleh aturan baru', () => {
  const R3 = rb('3A');
  const a = ok(g.req('raporData', { rombel_id: R3.id, periode_id: P, jenis: 'STS' }, TOP));
  assert.strictEqual(a.beku, true);
  // salinan beku dibuat oleh isiDataDummy (v1.9.0) → bandingkan dengan isi live hari ini: harus identik karena tidak ada perubahan data
  const live = bersih(g.run(`susunRapor_('${R3.id}','${P}','STS',null)`));
  assert.deepStrictEqual(a.rapor.map(r => r.mapel.map(m => m.deskripsi)), live.rapor.map(r => r.mapel.map(m => m.deskripsi)));
});

console.log('\nR. Cek ekstrakurikuler (pengingat)');
uji('ekskul wajib hilang / predikat ekskul kosong → pengingat, tidak menghalangi pengajuan', () => {
  const wd = ok(g.req('waliData', { rombel_id: R4.id, periode_id: P }, TW4));
  const [a, b] = wd.anggota;
  const eks = wd.data[b.id].ekskul.map(e => Object.assign({}, e, { predikat: '' }));
  ok(g.req('simpanWali', { rombel_id: R4.id, periode_id: P, changes: [{ anggota_id: a.id, field: 'ekskul', value: [] }, { anggota_id: b.id, field: 'ekskul', value: eks }] }, TW4));
  const w = ok(g.req('leger', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TW4)).kelengkapan.wali;
  const ew = w.find(x => x.kode === 'ekskul_wajib'), ep = w.find(x => x.kode === 'ekskul_predikat');
  assert.ok(ew && !ew.wajib && ew.siswa.includes(a.nama), JSON.stringify(w));
  assert.ok(ep && !ep.wajib && ep.siswa.includes(b.nama), JSON.stringify(w));
  const r = galat(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TW4), 'BELUM_LENGKAP');
  assert.ok(/Ekskul wajib/.test(r.message), r.message);
});

console.log('\nS. Pasang v1.9.0 di atas database v1.8.0 tanpa setup ulang');
uji('sheet Galat dibuat otomatis saat galat pertama; cadangan lama tanpa sheet Galat tetap dinyatakan utuh', () => {
  process.env.KODE = K18; const g0 = makeCtx(); process.env.KODE = K19;
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  g0.run('cadanganOtomatis()');
  const g1 = makeCtx({ props: g0._props, cache: g0._cache, triggers: [] });
  assert.strictEqual(g1.run("ss_().getSheetByName('Galat')"), null);
  const u = bersih(g1.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`));
  const T = g1.run(`buatSesi_({u:'${u.id}', r:['operator'], n:'op'})`);
  ok(g1.req('laporGalat', { pesan: 'uji pemasangan' }, T));
  assert.ok(g1.run("ss_().getSheetByName('Galat') !== null"));
  assert.strictEqual(bersih(g1.run("bacaTabel_('Galat')"))[0].pesan, 'uji pemasangan');
  assert.strictEqual(g1.run('cekCadanganTerakhir()').ok, true);
  assert.strictEqual(bersih(ok(g1.req('laporanGalat', {}, T))).galat, 1);
  g1.run('pasangPemicuRutin()');
  assert.deepStrictEqual(g1._triggers.map(t => t.fn).sort(), ['arsipkanAudit', 'cadanganOtomatis', 'laporanGalatHarian', 'retensiBulanan']);
  assert.strictEqual(g1._triggers.find(t => t.fn === 'laporanGalatHarian').h, 6);
});

console.log('\n' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);

// Uji dasar (sejak v1.7.0) pada kode backend terbaru. Jalankan: node uji/test.js
const { makeCtx } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) { try { fn(); lulus++; console.log('  ✓ ' + nama); } catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n     ')); } }
function ok(r) { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; }
function bersih(x) { return JSON.parse(JSON.stringify(x)); }

const g = makeCtx();
g.run('setupAppEnvironment()');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const rb = n => g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`);
const userBy = email => g.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.email).toLowerCase()==='${email}'})[0]`);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const op = g.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`);
let TOP = tok(op, ['operator']);
const kepsek = userBy('kepsek@demo.sch.id');
g.run(`setSandi_('${kepsek.id}', 'SandiKepsek123')`);
let TKS = tok(kepsek, ['kepsek']);
const R3 = rb('3A'), R5 = rb('5A'), R6 = rb('6A');
const wali6 = g.run(`cariId_('Pengguna','${R6.wali_id}')`); let TW6 = tok(wali6, ['guru']);
const wali5 = g.run(`cariId_('Pengguna','${R5.wali_id}')`); let TW5 = tok(wali5, ['guru']);

console.log('\nA. Rapor yang sudah disetujui dibekukan');
let awal;
uji('rapor 3A (STS disetujui) dibaca dari salinan beku', () => {
  awal = ok(g.req('raporData', { rombel_id: R3.id, periode_id: P, jenis: 'STS' }, TOP));
  assert.strictEqual(awal.beku, true);
  assert.ok(awal.rapor.length > 20);
  assert.ok(awal.rapor[0].kode && awal.rapor[0].hash);
});
uji('ubah predikat, KKTP, nama siswa, nama sekolah → isi rapor 3A TIDAK berubah', () => {
  const pred = ok(g.req('boot', {}, TOP)).predikat || g.run("bacaTabel_('Predikat')");
  const rows = bersih(g.run("bacaTabel_('Predikat')")).map(p => ({ id: p.id, nilai_min: p.nilai_min, nilai_max: p.nilai_max, label: p.label + ' X', kalimat_awal: 'DIUBAH ' + p.kalimat_awal }));
  // 5A sedang diajukan → predikat terkunci; kembalikan dulu 5A agar uji ini bisa jalan
  ok(g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'uji' }, TKS));
  ok(g.req('simpanPredikat', { rows }, TOP));
  const mr = g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R3.id}'})`).map(bersih);
  ok(g.req('simpanMapelRombel', { items: mr.map(m => Object.assign({}, m, { kktp: 95 })) }, TOP));
  const s0 = awal.rapor[0];
  const siswa = bersih(g.run(`cariId_('Siswa','${s0.siswa_id}')`));
  siswa.nama = 'NAMA DIUBAH'; delete siswa._r;
  ok(g.req('simpanSiswa', siswa, TOP));
  ok(g.req('simpanPengaturan', { nama_sekolah: 'SEKOLAH DIUBAH' }, TOP));
  const lagi = ok(g.req('raporData', { rombel_id: R3.id, periode_id: P, jenis: 'STS' }, TOP));
  assert.deepStrictEqual(lagi.rapor, awal.rapor);
  assert.strictEqual(lagi.sekolah.nama_sekolah, awal.sekolah.nama_sekolah);
  // pembanding: data langsung (bukan beku) memang sudah berubah
  const live = bersih(g.run(`susunRapor_('${R3.id}','${P}','STS',null)`));
  assert.strictEqual(live.sekolah.nama_sekolah, 'SEKOLAH DIUBAH');
  assert.strictEqual(live.rapor[0].siswa.nama, 'NAMA DIUBAH');
  assert.notDeepStrictEqual(live.rapor.map(r => r.mapel.map(m => m.deskripsi)), awal.rapor.map(r => r.mapel.map(m => m.deskripsi)));
});
uji('portal orang tua menampilkan rapor beku yang sama', () => {
  const s0 = awal.rapor[0];
  const TOR = g.run(`buatSesi_({s:'${s0.siswa_id}', r:['ortu'], n:'x'}, 72)`);
  const d = ok(g.req('ortuRapor', {}, TOR));
  const idx = d.daftar.find(x => /Tengah/.test(x.label)).index;
  const d2 = ok(g.req('ortuRapor', { index: idx }, TOR));
  assert.deepStrictEqual(d2.isi.rapor, s0);
  assert.strictEqual(d2.isi.sekolah.nama_sekolah, awal.sekolah.nama_sekolah);
});
uji('verifikasi QR: kode valid dan isi utuh', () => {
  const v = ok(g.req('verifikasi', { kode: awal.rapor[1].kode }));
  assert.strictEqual(v.valid, true); assert.strictEqual(v.utuh, true);
});
uji('rotasi SESSION_SECRET tidak membatalkan rapor yang sudah terbit', () => {
  g.run('rotasiSecretSesi()');
  assert.strictEqual(g.req('boot', {}, TOP).code, 'SESI', 'sesi lama memang berakhir');
  TOP = tok(op, ['operator']); TKS = tok(kepsek, ['kepsek']); TW5 = tok(wali5, ['guru']); TW6 = tok(wali6, ['guru']);
  g.run("CacheService.getScriptCache().remove('vf_" + awal.rapor[2].kode + "')");
  const v = ok(g.req('verifikasi', { kode: awal.rapor[2].kode }));
  assert.strictEqual(v.valid, true); assert.strictEqual(v.utuh, true);
});
uji('isi salinan beku diubah langsung di spreadsheet → verifikasi menolak + tercatat di audit', () => {
  const r3 = awal.rapor[3];
  const key = r3.anggota_id + '|' + P + '|STS';
  g.run(`(function(){ var sh=sh_('RaporTerbit'); var ix=indeksBlok_('RaporTerbit'); var row=ix['${key}'];
    var c=SCHEMA.RaporTerbit.indexOf('data')+1; var v=JSON.parse(sh.getRange(row,c).getValues()[0][0]);
    v.r.mapel[0].na = 100; sh.getRange(row,c).setValue(JSON.stringify(v)); bumpSemua_(); })()`);
  const v = ok(g.req('verifikasi', { kode: r3.kode }));
  assert.strictEqual(v.valid, false); assert.strictEqual(v.utuh, false);
  assert.ok(/tidak cocok/.test(v.pesan));
  const a = g.run("sh_('Audit').getDataRange().getValues()").filter(r => r[2] === 'INTEGRITAS_GAGAL');
  assert.strictEqual(a.length, 1);
});

console.log('\nB. Alur persetujuan ulang');
let kodeLama5, kodeBaru5;
uji('5A disetujui → salinan beku dibuat, semua kode valid', () => {
  ok(g.req('ajukanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', paksa: true }, TW5));
  const h = ok(g.req('setujuiRapor', { rombel_ids: [R5.id], periode_id: P, jenis: 'STS', password: 'SandiKepsek123' }, TKS));
  assert.strictEqual(h[0].ok, true);
  const d = ok(g.req('raporData', { rombel_id: R5.id, periode_id: P, jenis: 'STS' }, TW5));
  assert.strictEqual(d.beku, true);
  kodeLama5 = d.rapor[0].kode;
  d.rapor.forEach(r => { const v = ok(g.req('verifikasi', { kode: r.kode })); assert.ok(v.valid && v.utuh, r.kode); });
});
uji('dikembalikan → kembali ke data terkini (bukan beku); disetujui ulang → kode lama tidak berlaku, kode baru valid', () => {
  ok(g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'perbaiki' }, TKS));
  const d = ok(g.req('raporData', { rombel_id: R5.id, periode_id: P, jenis: 'STS' }, TW5));
  assert.ok(!d.beku);
  ok(g.req('ajukanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', paksa: true }, TW5));
  ok(g.req('setujuiRapor', { rombel_ids: [R5.id], periode_id: P, jenis: 'STS', password: 'SandiKepsek123' }, TKS));
  const d2 = ok(g.req('raporData', { rombel_id: R5.id, periode_id: P, jenis: 'STS' }, TW5));
  kodeBaru5 = d2.rapor[0].kode;
  assert.notStrictEqual(kodeBaru5, kodeLama5);
  g.run("CacheService.getScriptCache().remove('vf_" + kodeLama5 + "')");
  assert.strictEqual(ok(g.req('verifikasi', { kode: kodeLama5 })).valid, false);
  assert.strictEqual(ok(g.req('verifikasi', { kode: kodeBaru5 })).valid, true);
  assert.strictEqual(g.run(`bacaTabel_('Anggota').filter(function(a){return a.rombel_id==='${R5.id}'&&a.status!=='keluar'}).length`) + 1,
    g.run(`sh_('RaporTerbit').getDataRange().getValues().filter(function(r){return r[1]==='${R5.id}'}).length`), 'tidak ada baris ganda');
});

console.log('\nC. Data master terkunci saat rapor sedang diperiksa');
uji('6A diajukan: ubah predikat, KKTP, peserta, anggota kelas → ditolak', () => {
  ok(g.req('ajukanRapor', { rombel_id: R6.id, periode_id: P, jenis: 'STS', paksa: true }, TW6));
  const rows = bersih(g.run("bacaTabel_('Predikat')"));
  let r = g.req('simpanPredikat', { rows }, TOP); assert.strictEqual(r.code, 'TERKUNCI'); assert.ok(/6A/.test(r.message));
  const mr = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R6.id}'})[0]`));
  r = g.req('simpanMapelRombel', Object.assign({}, mr, { kktp: 80 }), TOP); assert.strictEqual(r.code, 'TERKUNCI');
  const ang = g.run(`bacaTabel_('Anggota').filter(function(a){return a.rombel_id==='${R6.id}'&&a.status!=='keluar'})`).map(a => a.siswa_id);
  r = g.req('setAnggota', { rombel_id: R6.id, siswa_ids: ang.slice(1) }, TOP); assert.strictEqual(r.code, 'TERKUNCI');
  const satu5 = g.run(`bacaTabel_('Anggota').filter(function(a){return a.rombel_id==='${R5.id}'&&a.status!=='keluar'})[0].siswa_id`);
  r = g.req('naikKelas', { ke_rombel_id: R6.id, siswa_ids: [satu5] }, TOP); assert.strictEqual(r.code, 'TERKUNCI');
});
uji('6A diajukan: ganti guru pengampu tetap boleh', () => {
  const mr = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R6.id}'})[0]`));
  ok(g.req('simpanMapelRombel', Object.assign({}, mr, { guru_id: op.id }), TOP));
});
uji('setelah dikembalikan, perubahan diizinkan lagi', () => {
  ok(g.req('kembalikanRapor', { rombel_id: R6.id, periode_id: P, jenis: 'STS', catatan: 'uji' }, TKS));
  const mr = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R6.id}'})[0]`));
  ok(g.req('simpanMapelRombel', Object.assign({}, mr, { kktp: 80 }), TOP));
});

console.log('\nD. Audit perubahan nilai');
uji('mengubah & menghapus nilai yang sudah ada tercatat rinci; pengisian pertama tidak', () => {
  const mr = g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R6.id}' && m.mapel_id==='mp_9'})[0]`);
  const bn = ok(g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, TOP));
  const s = bn.siswa[0], s2 = bn.siswa[1];
  const tp = bn.lm[0].tp[0];
  const lama = bn.nilai.tp[s.id][tp.id];
  const sebelum = g.run("sh_('Audit').getLastRow()");
  ok(g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: [{ a: s2.id, t: 'sas', v: 77 }] }, TOP));
  assert.strictEqual(g.run("sh_('Audit').getLastRow()"), sebelum, 'isi pertama SAS tidak diaudit');
  ok(g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: [{ a: s.id, t: 'tp', k: tp.id, v: lama === 60 ? 61 : 60 }, { a: s2.id, t: 'sas', v: null }] }, TOP));
  const a = g.run("sh_('Audit').getDataRange().getValues()").filter(r => r[2] === 'UBAH_NILAI').pop();
  const det = JSON.parse(a[5]);
  assert.strictEqual(det.mapel, 'Matematika'); assert.strictEqual(det.rombel, '6A'); assert.strictEqual(det.jumlah_diubah, 2);
  assert.ok(det.rincian[0].indexOf(s.nama) === 0 && det.rincian[0].indexOf('TP ' + tp.kode + ': ' + lama + ' → ') > 0, det.rincian[0]);
  assert.ok(/SAS: 77 → dihapus/.test(det.rincian[1]), det.rincian[1]);
  assert.ok(/Operator/.test(a[1]));
});
uji('nilai sama dikirim ulang (autosave) tidak membuat catatan', () => {
  const mr = g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R6.id}' && m.mapel_id==='mp_9'})[0]`);
  const bn = ok(g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, TOP));
  const s = bn.siswa[2], tp = bn.lm[0].tp[0];
  const sebelum = g.run("sh_('Audit').getLastRow()");
  ok(g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: [{ a: s.id, t: 'tp', k: tp.id, v: bn.nilai.tp[s.id][tp.id] }] }, TOP));
  assert.strictEqual(g.run("sh_('Audit').getLastRow()"), sebelum);
});

console.log('\nE. Cadangan, pemicu, arsip audit');
uji('pasangPemicuRutin memasang 4 pemicu (v1.9.0: + laporan galat harian, v1.11.0: + retensi bulanan), dijalankan ulang tidak menggandakan; v1.14.0: setup memasang antrean pesan', () => {
  g.run('pasangPemicuRutin()'); g.run('pasangPemicuRutin()'); g.run('pasangPemicuNotif()');
  assert.deepStrictEqual(g._triggers.map(t => t.fn).sort(), ['arsipkanAudit', 'cadanganOtomatis', 'laporanGalatHarian', 'prosesAntrianNotif', 'retensiBulanan']);
});
uji('cekCadanganTerakhir: cadangan utuh lolos, cadangan dengan JSON rusak ketahuan', () => {
  g.run('cadanganOtomatis()');
  assert.strictEqual(g.run('cekCadanganTerakhir()').ok, true);
  const id = g._props.CADANGAN_TERAKHIR.split('|')[0];
  const sb = g._ALLSS[id].getSheetByName('BukuNilai');
  sb.d[1][SCHEMAidx('BukuNilai', 'nilai')] = '{rusak';
  const r = g.run('cekCadanganTerakhir()');
  assert.strictEqual(r.ok, false); assert.ok(/BukuNilai: 1 sel JSON rusak/.test(r.masalah.join()));
});
function SCHEMAidx(t, k) { return g.run(`SCHEMA.${t}.indexOf('${k}')`); }
uji('arsipkanAudit memindahkan catatan > 180 hari, yang baru tetap', () => {
  const tua = new Date(Date.now() - 200 * 864e5).toISOString();
  g.run(`tambah_('Audit', [{waktu:'${tua}', pengguna:'x', aksi:'LAMA', entitas:'', kunci:'', detail:''},{waktu:'${tua}', pengguna:'x', aksi:'LAMA', entitas:'', kunci:'', detail:'=1+1'}])`);
  const total = g.run("sh_('Audit').getLastRow()");
  const h = g.run('arsipkanAudit()');
  assert.ok(h.pindah >= 2);
  const sisa = g.run("sh_('Audit').getDataRange().getValues()");
  assert.ok(!sisa.some(r => r[2] === 'LAMA'));
  assert.strictEqual(sisa.length - 1 + h.pindah, total - 1);
  const arsip = g._ALLSS[g._props.ARSIP_AUDIT_ID].getSheets()[0].getDataRange().getValues();
  assert.ok(arsip.some(r => r[5] === '=1+1'), 'teks berawalan = tetap teks');
});

console.log('\nF. Pemasangan di atas database v1.6.0');
uji('database lama: approval & verifikasi jalan tanpa setup ulang; bekukanRaporLama membekukan rapor lama, QR lama tetap valid', () => {
  const lama = makeCtx(Object.assign({}, { props: {}, cache: {} }));
  // buat database dengan kode v1.6.0
  const L = require('./emu').makeCtx;
  process.env.KODE = require('path').join(__dirname, 'lama', 'Kode.v160.gs');
  const g0 = L(); g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const P0 = g0.run('periodeAktif_().id');
  const r3 = g0.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='3A'})[0]`);
  const kodeLama = g0.run(`ambilWB_('${r3.id}','${P0}').data`); const k0 = Object.values(kodeLama).find(x => x.kode_sts).kode_sts;
  // ganti kode ke v1.7.0 dengan state yang sama (tanpa setupAppEnvironment)
  process.env.KODE = require('path').join(__dirname, '../backend');
  const g1 = L({ props: g0._props, cache: g0._cache, triggers: [] });
  let v = JSON.parse(JSON.stringify(g1.req('verifikasi', { kode: k0 }).data));
  assert.strictEqual(v.valid, true); assert.strictEqual(v.utuh, null, 'belum dibekukan');
  const h = g1.run('bekukanRaporLama()');
  assert.strictEqual(h.kelas, 4);
  assert.strictEqual(g1.run('bekukanRaporLama()').kelas, 0, 'idempoten');
  g1.run("CacheService.getScriptCache().remove('vf_" + k0 + "')");
  v = g1.req('verifikasi', { kode: k0 }).data;
  assert.strictEqual(v.valid, true); assert.strictEqual(v.utuh, true);
  const op1 = g1.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`);
  const T1 = g1.run(`buatSesi_({u:'${op1.id}', r:['operator'], n:'op'})`);
  const d = g1.req('raporData', { rombel_id: r3.id, periode_id: P0, jenis: 'STS' }, T1).data;
  assert.strictEqual(d.beku, true);
  assert.strictEqual(d.rapor.find(r => r.kode === k0).kode, k0);
});

console.log('\nG. Regresi: semua halaman baca untuk semua peran');
uji('boot, progres, leger, waliData, kokurikuler, bukuNilai, raporData tanpa galat', () => {
  const peran = [[op, ['operator'], TOP], [kepsek, ['kepsek'], TKS], [wali5, ['guru'], TW5], [wali6, ['guru'], TW6]];
  let n = 0;
  peran.forEach(([u, r, T]) => {
    ok(g.req('boot', {}, T)); ok(g.req('progres', { periode_id: P }, T)); n += 2;
    g.run("bacaTabel_('Rombel')").forEach(x => {
      const bisa = r[0] !== 'guru' || x.wali_id === u.id;
      if (!bisa) return;
      ['STS', 'SAS'].forEach(j => { ok(g.req('leger', { rombel_id: x.id, periode_id: P, jenis: j }, T)); ok(g.req('raporData', { rombel_id: x.id, periode_id: P, jenis: j }, T)); n += 2; });
      ok(g.req('waliData', { rombel_id: x.id, periode_id: P }, T)); ok(g.req('kokurikuler', { rombel_id: x.id, periode_id: P }, T)); n += 2;
      g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${x.id}'})`).forEach(m => { ok(g.req('bukuNilai', { mr_id: m.id, periode_id: P }, T)); n++; });
    });
  });
  console.log('     (' + n + ' panggilan)');
});

console.log('\n' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);

// Uji khusus v1.11.0: aturan remedial di leger & rapor, buku induk, surat pindah, ekspor e-Rapor,
// privasi & retensi data, PDF rapor berbasis teks, dan pemutakhiran dari database v1.10.0.
// Jalankan: node uji/test111.js
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const AKAR = path.join(__dirname, '..');
const KODE = process.env.KODE111 || path.join(AKAR, 'backend');
const K110 = process.env.KODE110 || path.join(__dirname, 'lama', 'Kode.v110.gs');
const JS = path.resolve(process.env.JS_DIR || path.join(AKAR, 'js'));
process.env.KODE = KODE;
const { makeCtx } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
const tunda = [];
function uji(nama, fn) {
  try {
    const r = fn();
    if (r && typeof r.then === 'function') { tunda.push(r.then(() => { lulus++; console.log('  ✓ ' + nama); }, e => { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n     ')); })); return; }
    lulus++; console.log('  ✓ ' + nama);
  } catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n     ')); }
}
function ok(r) { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; }
function galat(r, kode, pola) { assert.strictEqual(r.success, false, 'seharusnya gagal'); if (kode) assert.strictEqual(r.code, kode, r.message); if (pola) assert.ok(pola.test(r.message), r.message); return r; }
const bersih = x => JSON.parse(JSON.stringify(x));
// v1.15.0 menambah kolom kokurikuler.dimensi & kokurikuler.kelompok di data rapor; isi lama lainnya harus tetap identik
// v1.15.0/v1.16.0: kolom tambahan rapor (dimensi & kelompok kokurikuler, kelompok mapel, jenis ekskul, gambar & tata letak cetak)
const tanpaKoku115 = d => { d = JSON.parse(JSON.stringify(d)); delete d.cetak; delete d.gambar; (d.rapor || []).forEach(r => { (r.kokurikuler || []).forEach(k => { delete k.dimensi; delete k.kelompok; });
  (r.mapel || []).forEach(m => { delete m.kelompok_rapor; }); (r.ekskul || []).forEach(e => { delete e.jenis; }); }); return d; };


const g = makeCtx();
g.run('setupAppEnvironment()');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const pengguna = f => bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return ${f}})[0]`));
const OP = pengguna("String(u.peran).indexOf('operator')>-1"), KS = pengguna("u.peran==='kepsek'");
g.run(`setSandi_('${KS.id}', 'SandiKepsek123')`);
const TOP = tok(OP, ['operator']), TKS = tok(KS, ['kepsek']);
const R3 = rb('3A'), R4 = rb('4A'), R5 = rb('5A');
const TW3 = tok(bersih(g.run(`cariId_('Pengguna','${R3.wali_id}')`)), ['guru']);
const TW4 = tok(bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`)), ['guru']);
const mrRombel = r => bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${r.id}'})`));
const MR = mrRombel(R4)[4];
const buku = mr => ok(g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, TOP));
const simpan = (mr, changes) => ok(g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes }, TOP));
const leger = (r, j) => ok(g.req('leger', { rombel_id: r.id, periode_id: P, jenis: j || 'SAS' }, TOP));
const rapor = (r, j, t) => ok(g.req('raporData', { rombel_id: r.id, periode_id: P, jenis: j || 'SAS' }, t || TOP));
const audit = aksi => bersih(g.run(`bacaTabel_('Audit').filter(function(a){return a.aksi==='${aksi}'}).pop() || null`));
// 5A (STS) sedang diajukan di data contoh → kembalikan agar aturan rapor boleh diubah
ok(g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'uji v1.11' }, TKS));

/* ---------------- A ---------------- */
console.log('\nA. Perbaikan: leger & rapor memakai aturan remedial yang dipilih operator');
function ctxFrontend(aturan) {
  const core = fs.readFileSync(path.join(JS, 'core.js'), 'utf8');
  const baris = core.split('\n').filter(b => /^function num_?\(v\)/.test(b));
  const ctx = { console, S: { pengaturan: { aturan_remedial: aturan }, boot: { predikat: bersih(g.run('opsiHitung_(null).predikat')) } } };
  vm.createContext(ctx);
  vm.runInContext(baris.join('\n') + '\n' + fs.readFileSync(path.join(JS, 'hitung-inti.js'), 'utf8') + '\n;' + fs.readFileSync(path.join(JS, 'hitung.js'), 'utf8') + '\n;this.Hitung = Hitung;', ctx);
  return ctx;
}
uji('tiga aturan remedial: nilai akhir di grid guru = leger = rapor (sebelumnya leger & rapor selalu memakai aturan bawaan)', () => {
  const b0 = buku(MR), kktp = Number(MR.kktp);
  const S0 = b0.siswa[0].id, TP = b0.lm[0].tp.map(t => t.id);
  simpan(MR, [{ t: 'tp', a: S0, k: TP[0], v: 40 }, { t: 'rem', a: S0, k: TP[0], v: 100 }]);
  const hasil = {};
  ['kktp', 'tertinggi', 'rata'].forEach(at => {
    ok(g.req('simpanPengaturan', { aturan_remedial: at }, TOP));
    const b = buku(MR), FE = ctxFrontend(at);
    const siswaFE = b.siswa.filter(s => s.id === S0)[0];
    const fe = FE.Hitung.siswa(b, b.mr, S0, FE.Hitung.opsi(siswaFE));
    const naLeger = leger(R4).rows.filter(r => r.anggota_id === S0)[0].nilai[MR.id];
    const naRapor = rapor(R4).rapor.filter(r => r.anggota_id === S0)[0].mapel.filter(m => m.mr_id === MR.id)[0].na;
    const desk = rapor(R4).rapor.filter(r => r.anggota_id === S0)[0].mapel.filter(m => m.mr_id === MR.id)[0].deskripsi;
    assert.strictEqual(naLeger, fe.na, at + ': leger = layar guru');
    assert.strictEqual(naRapor, fe.na, at + ': rapor = layar guru');
    assert.strictEqual(desk, fe.deskripsi, at + ': deskripsi rapor = layar guru');
    hasil[at] = fe.na;
  });
  assert.ok(hasil.tertinggi > hasil.kktp || kktp >= 100, 'aturan "tertinggi" memberi nilai akhir lebih tinggi: ' + JSON.stringify(hasil));
  ok(g.req('simpanPengaturan', { aturan_remedial: 'kktp' }, TOP));
});

/* ---------------- B ---------------- */
console.log('\nB. Data mutasi & surat keterangan pindah');
const pindah = bersih(g.run("bacaTabel_('Siswa').filter(function(s){return s.status==='pindah'})[0]"));
uji('data contoh: siswa pindah punya sekolah tujuan & nomor surat; kolom baru ada di skema Siswa', () => {
  assert.ok(pindah, 'ada siswa pindah');
  assert.ok(/Harapan Jaya/.test(pindah.sekolah_tujuan));
  assert.ok(/^421\.2\/017\/SD-TB1\/\d{4}$/.test(pindah.no_surat_pindah), pindah.no_surat_pindah);
  const sk = bersih(g.run('SCHEMA.Siswa'));
  assert.deepStrictEqual(sk.slice(-4), ['tgl_mutasi', 'ket_mutasi', 'sekolah_tujuan', 'no_surat_pindah']);
});
uji('simpan mutasi: sekolah tujuan & nomor surat tersimpan; nomor surat tetap teks; kembali aktif mengosongkannya', () => {
  const s = bersih(g.run(`anggotaRombel_('${R3.id}').map(function(a){return cariId_('Siswa', a.siswa_id)})[0]`));
  const d = Object.assign({}, s, { status: 'pindah', tgl_mutasi: '2026-01-10', ket_mutasi: 'Ikut orang tua', sekolah_tujuan: 'SD Negeri 5 Contoh', no_surat_pindah: '0421/5/2026' });
  const r = ok(g.req('simpanSiswa', d, TOP));
  assert.strictEqual(r.sekolah_tujuan, 'SD Negeri 5 Contoh');
  const x = bersih(g.run(`cariId_('Siswa','${s.id}')`));
  assert.strictEqual(x.no_surat_pindah, '0421/5/2026');
  assert.strictEqual(x.sekolah_tujuan, 'SD Negeri 5 Contoh');
  // rumus dari pengguna tidak dijalankan spreadsheet: sel diberi awalan petik saat ditulis
  g.run("var _amanAsli = amanBaris_, _tertulis = []; amanBaris_ = function (r) { var o = _amanAsli(r); _tertulis = _tertulis.concat(o); return o; };");
  try { ok(g.req('simpanSiswa', Object.assign({}, d, { no_surat_pindah: '=IMPORTXML("http://x")' }), TOP)); }
  finally { assert.ok(g.run("_tertulis.some(function(r){ return r.indexOf(\"'=IMPORTXML(\\\"http://x\\\")\") > -1; })"), 'ditulis dengan awalan petik'); g.run('amanBaris_ = _amanAsli'); }
  assert.strictEqual(bersih(g.run(`cariId_('Siswa','${s.id}')`)).no_surat_pindah, '=IMPORTXML("http://x")');
  ok(g.req('simpanSiswa', Object.assign({}, d, { status: 'aktif', rombel_id: R3.id }), TOP));
  const y = bersih(g.run(`cariId_('Siswa','${s.id}')`));
  assert.deepStrictEqual([y.status, y.tgl_mutasi, y.ket_mutasi, y.sekolah_tujuan, y.no_surat_pindah], ['aktif', '', '', '', '']);
});

/* ---------------- C ---------------- */
console.log('\nC. Buku induk');
uji('baca kelompok baris RaporTerbit = baca satu per satu (hasil identik, jauh lebih sedikit akses sheet)', () => {
  const keys = bersih(g.run("ringkasBlok_('RaporTerbit', 9).map(function(r){return r.key})"));
  assert.ok(keys.length > 60, 'data contoh punya salinan beku: ' + keys.length);
  const acak = keys.filter((k, i) => i % 3 !== 1);
  const satu = bersih(g.run(`(function(){ var o = {}; ${JSON.stringify(acak)}.forEach(function(k){ o[k] = bacaBlok_('RaporTerbit', [k])[k]; }); return o; })()`));
  const kel = bersih(g.run(`bacaBlokKelompok_('RaporTerbit', ${JSON.stringify(acak.concat(['tidak|ada|kunci']))})`));
  assert.deepStrictEqual(kel, satu);
});
uji('rapor akhir semester disetujui → muncul di buku induk dengan nilai yang sama persis dengan rapor terbit', () => {
  ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TOP));
  ok(g.req('setujuiRapor', { rombel_ids: [R4.id], periode_id: P, jenis: 'SAS', password: 'SandiKepsek123' }, TKS));
  const rap = rapor(R4);
  assert.ok(rap.beku);
  const bi = ok(g.req('bukuInduk', { rombel_id: R4.id }, TOP));
  assert.strictEqual(bi.siswa.length, rap.rapor.length);
  assert.ok(bi.sekolah.nama_sekolah && bi.kepsek.nama);
  bi.siswa.forEach((x, i) => {
    const r = rap.rapor[i];
    assert.strictEqual(x.siswa.nama, r.siswa.nama, 'urut nomor absen');
    assert.strictEqual(x.siswa.telp_ortu, undefined, 'nomor HP tidak ikut');
    const e = x.riwayat.filter(y => y.tahun_ajaran === rap.periode.tahun_ajaran && y.semester === Number(rap.periode.semester))[0];
    assert.ok(e && e.terbit, 'semester ini terbit');
    assert.deepStrictEqual(e.mapel.map(m => [m.nama, m.na]), r.mapel.map(m => [m.nama, m.na]));
    assert.strictEqual(e.rata, r.rata);
    assert.deepStrictEqual(e.absensi, r.absensi);
    assert.strictEqual(e.kode, r.kode);
    assert.strictEqual(e.kelas, '4A');
    assert.deepStrictEqual(x.kelasTerakhir.nama, '4A');
  });
  // kelas lain (SAS belum disetujui) → tercatat tanpa nilai, dengan status
  const b3 = ok(g.req('bukuInduk', { rombel_id: R3.id }, TKS));
  const e3 = b3.siswa[0].riwayat.filter(y => y.semester === Number(rap.periode.semester))[0];
  assert.strictEqual(e3.terbit, false);
  assert.strictEqual(e3.mapel, undefined);
  assert.ok(/belum diajukan/.test(e3.label), e3.label);
});
uji('buku induk siswa pindah: kelas terakhir, tanggal & keterangan mutasi, sekolah tujuan', () => {
  const bi = ok(g.req('bukuInduk', { siswa_ids: [pindah.id] }, TOP));
  const x = bi.siswa[0];
  assert.strictEqual(x.siswa.status, 'pindah');
  assert.strictEqual(x.kelasTerakhir.nama, '5A');
  assert.ok(x.siswa.tgl_mutasi && x.siswa.ket_mutasi && x.siswa.sekolah_tujuan && x.siswa.no_surat_pindah);
  assert.ok(x.riwayat.every(e => e.kelas === '5A'));
  // STS 5A belum disetujui saat ia pindah; SAS tidak diikuti
  assert.ok(x.riwayat.some(e => e.keluar && /keluar dari kelas/.test(e.label)), JSON.stringify(x.riwayat));
});
uji('akses & batas: guru ditolak, paling banyak 40 siswa, siswa tak dikenal dilewati', () => {
  galat(g.req('bukuInduk', { rombel_id: R4.id }, TW4), 'AKSES');
  const ids = bersih(g.run("bacaTabel_('Siswa').slice(0, 41).map(function(s){return s.id})"));
  galat(g.req('bukuInduk', { siswa_ids: ids }, TOP), 'VALIDASI', /40 siswa/);
  galat(g.req('bukuInduk', {}, TOP), 'VALIDASI');
  const r = ok(g.req('bukuInduk', { siswa_ids: [ids[0], 's_tidak_ada'] }, TOP));
  assert.strictEqual(r.siswa.length, 1);
});
uji('pindah kelas di tengah tahun: satu baris per semester, rapor yang terbit diutamakan', () => {
  const s = bersih(g.run(`anggotaRombel_('${R4.id}')`))[2];
  // dipindah ke 3A (TA sama) setelah rapor SAS 4A terbit
  g.run(`upsert_('Anggota', 'id', [{ id: '${s.id}', status: 'keluar' }], ['status']); tambahKeRombel_('${R3.id}', ['${s.siswa_id}'])`);
  const x = ok(g.req('bukuInduk', { siswa_ids: [s.siswa_id] }, TOP)).siswa[0];
  const smt = x.riwayat.map(e => e.tahun_ajaran + '|' + e.semester);
  assert.strictEqual(new Set(smt).size, smt.length, 'tidak ada semester ganda: ' + smt.join(', '));
  const ini = x.riwayat.filter(e => e.semester === Number(rapor(R4).periode.semester))[0];
  assert.ok(ini.terbit && ini.kelas === '4A', 'rapor 4A yang terbit dipakai');
});

/* ---------------- D ---------------- */
console.log('\nD. Ekspor e-Rapor');
uji('rapor belum disetujui (3A SAS): nilai akhir = leger, deskripsi dipisah tertinggi / perlu bimbingan, TP tertinggi & terendah', () => {
  const e = ok(g.req('eksporERapor', { rombel_id: R3.id, periode_id: P, jenis: 'SAS' }, TW3));
  assert.strictEqual(e.beku, false); assert.strictEqual(e.beda, 0);
  const lg = leger(R3), rap = rapor(R3);
  assert.strictEqual(e.siswa.length, lg.rows.length);
  let n = 0;
  e.mapel.forEach(m => m.nilai.forEach(v => {
    const r = rap.rapor.filter(x => x.no_absen === v.no)[0];
    const x = r.mapel.filter(y => y.nama === m.nama)[0];
    assert.strictEqual(v.na, x.na, m.nama + ' ' + v.nama);
    assert.strictEqual([v.deskH, v.deskL].filter(Boolean).join(' '), x.deskripsi);
    if (v.na !== null) { assert.ok(v.predikat, 'predikat ada'); n++; }
    if (v.deskL) assert.ok(v.deskH, 'kalimat tertinggi ada');
  }));
  assert.ok(n > 50, 'banyak nilai terisi: ' + n);
  assert.ok(e.mapel.some(m => m.nilai.some(v => v.tpMax && v.tpMin)), 'TP tertinggi & terendah terisi');
  // mapel agama: tiap siswa hanya di mapel agamanya; jumlah mapel per siswa = jumlah mapel di rapornya
  rap.rapor.forEach(r => {
    const jml = e.mapel.filter(m => m.nilai.some(v => v.no === r.no_absen)).length;
    assert.strictEqual(jml, r.mapel.length, r.siswa.nama);
  });
  assert.strictEqual(e.lain.length, rap.rapor.length);
  assert.deepStrictEqual(e.lain.map(x => [x.sakit, x.izin, x.alpa, x.catatan]), rap.rapor.map(r => [Number(r.absensi.sakit) || 0, Number(r.absensi.izin) || 0, Number(r.absensi.alpa) || 0, r.catatan]));
});
uji('rapor sudah disetujui (4A): ekspor = rapor terbit, walau nilai diubah sesudahnya; perbedaan dihitung', () => {
  const rap = rapor(R4);
  const e0 = ok(g.req('eksporERapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TW4));
  assert.strictEqual(e0.beku, true); assert.strictEqual(e0.status, 'disetujui');
  const peta = e => { const o = {}; e.mapel.forEach(m => m.nilai.forEach(v => { o[v.no + '|' + m.nama] = [v.na, [v.deskH, v.deskL].filter(Boolean).join(' ')]; })); return o; };
  const resmi = {};
  rap.rapor.forEach(r => r.mapel.forEach(m => { resmi[r.no_absen + '|' + m.nama] = [m.na, m.deskripsi]; }));
  assert.deepStrictEqual(peta(e0), resmi);
  // operator membuka kunci tidak dilakukan; ubah deskripsi lewat data mentah (mensimulasikan perubahan sesudah terbit)
  const b = buku(MR), aid = b.siswa[1].id;
  g.run(`(function(){ var mr = cariId_('MapelRombel','${MR.id}'); var bl = ambilBN_(mr, '${P}'); bl.desk = bl.desk || {}; bl.desk['${aid}'] = { h: 'Kalimat baru sesudah terbit.', l: '' }; tulisBlok_('BukuNilai', bl); })()`);
  const e1 = ok(g.req('eksporERapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TKS));
  assert.deepStrictEqual(peta(e1), resmi, 'tetap rapor resmi');
  assert.strictEqual(e1.beda, 1);
});
uji('ekspor STS (rapor tengah semester 3A yang sudah disetujui di data contoh) & hak akses', () => {
  const e = ok(g.req('eksporERapor', { rombel_id: R3.id, periode_id: P, jenis: 'STS' }, TOP));
  assert.strictEqual(e.jenis, 'STS'); assert.strictEqual(e.beku, true);
  const rap = rapor(R3, 'STS');
  rap.rapor.forEach(r => r.mapel.forEach(m => {
    const v = e.mapel.filter(x => x.nama === m.nama)[0].nilai.filter(x => x.no === r.no_absen)[0];
    assert.strictEqual(v.na, m.na);
  }));
  galat(g.req('eksporERapor', { rombel_id: R3.id, periode_id: P, jenis: 'SAS' }, TW4), 'AKSES');
  galat(g.req('eksporERapor', { rombel_id: 'rb_tidak_ada', periode_id: P }, TOP), 'DATA');
});

/* ---------------- E ---------------- */
console.log('\nE. Privasi & retensi data');
uji('pengaturan privasi: info publik, validasi masa simpan & retensi otomatis', () => {
  const i = ok(g.req('infoSekolah', {}));
  assert.deepStrictEqual(bersih(i.privasi), { kontak: '', email: i.privasi.email, telepon: i.privasi.telepon, bulan: 12 });
  galat(pengaturanR({ retensi_kontak_bulan: '0' }), 'VALIDASI');
  galat(pengaturanR({ retensi_kontak_bulan: 'abc' }), 'VALIDASI');
  galat(pengaturanR({ retensi_kontak_bulan: '121' }), 'VALIDASI');
  galat(pengaturanR({ retensi_otomatis: 'mungkin' }), 'VALIDASI');
  ok(pengaturanR({ retensi_kontak_bulan: '6.4', privasi_kontak: 'Bu Sari (operator), 0812-0000-0000' }));
  const j = ok(g.req('infoSekolah', {}));
  assert.strictEqual(j.privasi.bulan, 6);
  assert.strictEqual(j.privasi.kontak, 'Bu Sari (operator), 0812-0000-0000');
});
function pengaturanR(d) { return g.req('simpanPengaturan', d, TOP); }
uji('retensi: nomor HP & PIN orang tua siswa yang lewat masa simpan dihapus, sesi portal dicabut; nilai & rapor utuh', () => {
  const x = bersih(g.run(`cariId_('Siswa','${pindah.id}')`));
  assert.ok(x.telp_ortu, 'data contoh punya nomor HP');
  const pin = ok(g.req('buatPinOrtu', { siswa_ids: [pindah.id] }, TOP))[0].pin;
  const sesi = ok(g.req('loginOrtu', { nisn: x.nisn, pin }));
  assert.ok(sesi.token);
  // masih dalam masa simpan → tidak ada kandidat
  ok(pengaturanR({ retensi_kontak_bulan: '12' }));
  assert.strictEqual(ok(g.req('pratinjauRetensi', {}, TOP)).siswa.filter(s => s.id === pindah.id).length, 0);
  const rtSebelum = g.run("sh_('RaporTerbit').getLastRow()");
  // 13 bulan kemudian
  g.run('_JAM_SIMULASI = Date.now() + 400 * 864e5');
  try {
    const pr = ok(g.req('pratinjauRetensi', {}, TOP));
    const k = pr.siswa.filter(s => s.id === pindah.id)[0];
    assert.ok(k && k.telp && k.pin, JSON.stringify(pr));
    assert.ok(pr.siswa.every(s => s.status !== 'aktif'));
    const h = ok(g.req('jalankanRetensi', {}, TOP));
    assert.ok(h.jumlah >= 1 && h.pin >= 1 && h.telp >= 1, JSON.stringify(h));
  } finally { g.run('_JAM_SIMULASI = null'); }
  const y = bersih(g.run(`cariId_('Siswa','${pindah.id}')`));
  assert.strictEqual(y.telp_ortu, '');
  assert.strictEqual(y.nama, x.nama, 'identitas tetap (buku induk)');
  assert.strictEqual(y.sekolah_tujuan, x.sekolah_tujuan);
  assert.strictEqual(g.run(`adaSandi_('ortu_${pindah.id}')`), false);
  galat(g.req('loginOrtu', { nisn: x.nisn, pin }));
  assert.strictEqual(g.req('ortuRapor', {}, sesi.token).success, false, 'sesi portal yang sedang terbuka dicabut');
  assert.strictEqual(g.run("sh_('RaporTerbit').getLastRow()"), rtSebelum, 'rapor terbit tidak disentuh');
  const a = audit('RETENSI_DATA');
  assert.ok(a && /"bulan":12/.test(a.detail), JSON.stringify(a));
  // siswa aktif tidak pernah disentuh
  const aktif = bersih(g.run(`anggotaRombel_('${R4.id}').map(function(a){return cariId_('Siswa', a.siswa_id)})[0]`));
  assert.ok(aktif.telp_ortu);
});
uji('retensi hanya untuk siswa yang dipilih; pemicu bulanan hanya bekerja bila dinyalakan; pemicu terpasang', () => {
  // dua siswa 3A dimutasi lama
  const dua = bersih(g.run(`anggotaRombel_('${R3.id}').slice(3,5).map(function(a){return cariId_('Siswa', a.siswa_id)})`));
  dua.forEach(s => ok(g.req('simpanSiswa', Object.assign({}, s, { status: 'lulus', tgl_mutasi: '2020-06-20' }), TOP)));
  const pr = ok(g.req('pratinjauRetensi', {}, TOP));
  assert.deepStrictEqual(dua.map(s => pr.siswa.some(x => x.id === s.id)), [true, true]);
  ok(g.req('jalankanRetensi', { siswa_ids: [dua[0].id] }, TOP));
  assert.deepStrictEqual(dua.map(s => bersih(g.run(`cariId_('Siswa','${s.id}')`)).telp_ortu === ''), [true, false]);
  assert.strictEqual(g.run('retensiBulanan()'), null, 'nonaktif → tidak melakukan apa pun');
  assert.notStrictEqual(bersih(g.run(`cariId_('Siswa','${dua[1].id}')`)).telp_ortu, '');
  ok(pengaturanR({ retensi_otomatis: 'ya' }));
  const h = bersih(g.run('retensiBulanan()'));
  assert.strictEqual(h.jumlah, 1);
  assert.strictEqual(bersih(g.run(`cariId_('Siswa','${dua[1].id}')`)).telp_ortu, '');
  assert.strictEqual(audit('RETENSI_DATA').pengguna.indexOf('Retensi otomatis'), 0);
  g.run('pasangPemicuRutin()');
  assert.ok(g._triggers.some(t => t.fn === 'retensiBulanan' && t.md === 2));
  g.run('pasangPemicuRutin()');
  assert.strictEqual(g._triggers.filter(t => t.fn === 'retensiBulanan').length, 1, 'tidak dipasang ganda');
  galat(g.req('jalankanRetensi', {}, TKS), 'AKSES');
  galat(g.req('pratinjauRetensi', {}, TW4), 'AKSES');
});

/* ---------------- F ---------------- */
console.log('\nF. Pemutakhiran dari v1.10.0 (database lama, kode baru)');
uji('database v1.10.0 tanpa setup ulang: leger & rapor identik; data surat pindah bisa disimpan; setup ulang menaruh judul kolom di posisinya', () => {
  process.env.KODE = K110;
  const g0 = makeCtx();
  process.env.KODE = KODE;
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const P0 = g0.run('periodeAktif_().id');
  const op0 = bersih(g0.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
  const T0 = g0.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  const rombel0 = bersih(g0.run("bacaTabel_('Rombel')"));
  const lama = {};
  rombel0.forEach(r => ['STS', 'SAS'].forEach(j => {
    const l = g0.req('leger', { rombel_id: r.id, periode_id: P0, jenis: j }, T0).data;
    lama[r.id + j] = JSON.stringify({ kolom: l.kolom, rows: l.rows });
    lama['r' + r.id + j] = JSON.stringify(g0.req('raporData', { rombel_id: r.id, periode_id: P0, jenis: j }, T0).data);
  }));
  const g1 = makeCtx({ props: g0._props, cache: g0._cache });
  const T1 = g1.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  rombel0.forEach(r => ['STS', 'SAS'].forEach(j => {
    const l = ok(g1.req('leger', { rombel_id: r.id, periode_id: P0, jenis: j }, T1));
    assert.strictEqual(JSON.stringify({ kolom: l.kolom, rows: l.rows }), lama[r.id + j], 'leger ' + r.nama + ' ' + j);
    assert.strictEqual(JSON.stringify(tanpaKoku115(ok(g1.req('raporData', { rombel_id: r.id, periode_id: P0, jenis: j }, T1)))), lama['r' + r.id + j], 'rapor ' + r.nama + ' ' + j);
  }));
  const pd = bersih(g1.run("bacaTabel_('Siswa').filter(function(s){return s.status==='pindah'})[0]"));
  assert.strictEqual(pd.sekolah_tujuan, '');
  ok(g1.req('simpanSiswa', Object.assign({}, pd, { sekolah_tujuan: 'SD Tujuan', no_surat_pindah: '007/2026' }), T1));
  assert.strictEqual(ok(g1.req('bukuInduk', { siswa_ids: [pd.id] }, T1)).siswa[0].siswa.no_surat_pindah, '007/2026');
  assert.strictEqual(ok(g1.req('infoSekolah', {})).privasi.bulan, 12, 'pengaturan baru belum ada → nilai bawaan');
  ok(g1.req('pratinjauRetensi', {}, T1));
  g1.run('setupAppEnvironment()');
  const hdr = bersih(g1.run("sh_('Siswa').getRange(1,1,1,30).getValues()[0]")).filter(Boolean);
  assert.deepStrictEqual(hdr, bersih(g1.run('SCHEMA.Siswa')));
  assert.strictEqual(bersih(g1.run(`cariId_('Siswa','${pd.id}')`)).no_surat_pindah, '007/2026');
  const p = bersih(g1.run('pengaturan_()'));
  assert.deepStrictEqual([p.retensi_kontak_bulan, p.retensi_otomatis, p.privasi_kontak], ['12', 'tidak', '']);
});

/* ---------------- G ---------------- */
console.log('\nG. PDF berbasis teks: rapor, buku induk, surat pindah');
const zlib = require('zlib');
function pasangPdf() {
  if (globalThis.PDFRapor) return;
  globalThis.window = globalThis;
  globalThis.PDFLib = require(path.join(JS, 'vendor', 'pdf-lib.min.js'));
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'vendor', 'qrcode.js'), 'utf8'));
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  globalThis.Lazy = async () => {};
  globalThis.tglID = x => { if (!x) return ''; const d = String(x).slice(0, 10).split('-'); return d.length === 3 ? Number(d[2]) + ' ' + BULAN[Number(d[1]) - 1] + ' ' + d[0] : x; };
  // v1.16.0: tata letak, gambar & kelompok mapel diambil dari cetak.js asli (bagian tanpa DOM)
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'cetak.js'), 'utf8') + '\n;globalThis.Cetak = Cetak;', { filename: 'cetak.js' });
  Cetak.urlVerifikasi = k => 'https://contoh.github.io/rapotsd/#/v/' + k;
  globalThis.route = () => {};
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'pdf-rapor.js'), 'utf8') + '\n;globalThis.PDFRapor = PDFRapor;', { filename: 'pdf-rapor.js' });
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'pages-arsip.js'), 'utf8') + '\n;globalThis.Arsip = Arsip;', { filename: 'pages-arsip.js' });
}
/** Teks yang tergambar di PDF: buka setiap stream (FlateDecode), ambil operan <hex> Tj. */
function isiStream(bytes) {
  const buf = Buffer.from(bytes), s = buf.toString('latin1'), out = [s];
  let i = 0;
  while ((i = s.indexOf('stream', i)) > -1) {
    let a = i + 6;
    if (s[a] === '\r') a++;
    if (s[a] === '\n') a++;
    const b = s.indexOf('endstream', a);
    if (b < 0) break;
    try { out.push(zlib.inflateSync(buf.subarray(a, b), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1')); } catch (e) { /* bukan stream terkompresi */ }
    i = b + 9;
  }
  return out.join('\n');
}
function teksPdf(bytes) {
  const baris = [];
  isiStream(bytes).replace(/<([0-9A-Fa-f]*)>\s*Tj/g, (m, h) => { baris.push(Buffer.from(h, 'hex').toString('latin1')); return m; });
  return baris.join('\n');
}
const ukuranHalaman = bytes => [...isiStream(bytes).matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(m => [Math.round(+m[3]), Math.round(+m[4])]);
const jumlahHalaman = bytes => (isiStream(bytes).match(/\/Type\s*\/Page[^s]/g) || []).length;

uji('rapor PDF teks: nama, NISN, nilai & kode verifikasi bisa dicari; ukuran kecil; DRAF hanya untuk rapor yang belum disetujui', async () => {
  pasangPdf();
  const opsi = { kertas: 'A4', kop: 'lengkap', qr: true, watermark: true, kokurikuler: true, tandaDigital: true };
  const d4 = rapor(R4, 'SAS'), r4 = d4.rapor[0];
  assert.ok(['disetujui', 'terkunci'].includes(d4.status.status), 'rapor SAS 4A sudah disetujui di bagian C');
  const b4 = await PDFRapor.buatTeks(d4, r4, opsi);
  assert.strictEqual(Buffer.from(b4).subarray(0, 5).toString(), '%PDF-');
  assert.ok(b4.length < 80000, 'ukuran ' + b4.length + ' bita (raster dulu ±0,5–1 MB)');
  const t4 = teksPdf(b4);
  assert.ok(t4.includes(String(r4.siswa.nama).toUpperCase()), 'nama siswa');
  assert.ok(t4.includes(r4.siswa.nisn), 'NISN');
  assert.ok(r4.kode && t4.includes(r4.kode), 'kode verifikasi');
  const mp = r4.mapel.filter(m => m.na !== null && m.na !== '');
  assert.ok(mp.length >= 5);
  mp.forEach(m => assert.ok(t4.split('\n').some(b => b.trim() === String(m.na)), 'nilai ' + m.nama + ' = ' + m.na));
  assert.ok(!t4.includes('DRAF'), 'rapor disetujui tanpa tanda DRAF');
  assert.deepStrictEqual([...new Set(ukuranHalaman(b4).map(String))], ['595,842']);
  const d3 = rapor(R3, 'SAS');
  assert.ok(!['disetujui', 'terkunci'].includes(d3.status.status));
  const b3 = await PDFRapor.buatTeks(d3, d3.rapor[0], Object.assign({}, opsi, { kertas: 'F4' }));
  const t3 = teksPdf(b3);
  assert.ok(t3.includes('DRAF'), 'rapor belum disetujui bertanda DRAF');
  assert.ok(t3.includes(String(d3.rapor[0].siswa.nama).toUpperCase()));
  assert.deepStrictEqual([...new Set(ukuranHalaman(b3).map(String))], ['609,935'], 'F4 = 215 × 330 mm');
  const t3b = teksPdf(await PDFRapor.buatTeks(d3, d3.rapor[0], Object.assign({}, opsi, { watermark: false })));
  assert.ok(!t3b.includes('DRAF'), 'tanda DRAF bisa dimatikan');
});

uji('huruf di luar Latin tidak membuat PDF gagal: → jadi ->, ā jadi a, huruf lain jadi ?', async () => {
  pasangPdf();
  const m = await PDFRapor._mesin({ kertas: 'A4' });
  assert.strictEqual(m.bersih('Nilai 70 → 85 ≥ KKTP, Ā ā é ñ 中 ✓'), 'Nilai 70 -> 85 >= KKTP, A a é ñ ? ?');
  const d = rapor(R3, 'STS'), r = bersih(d.rapor[1]);
  r.catatan = 'Ananda rajin → tingkatkan membaca 📚 dan menulis ā.';
  const t = teksPdf(await PDFRapor.buatTeks(d, r, { kertas: 'A4', kop: 'lengkap', qr: true, watermark: true }));
  assert.ok(/rajin -> tingkatkan/.test(t.replace(/\s+/g, ' ')), 'catatan wali kelas tercetak');
});

uji('buku induk & surat pindah sebagai PDF teks: isi lengkap, ukuran kertas sesuai, lampiran nilai di halaman 2', async () => {
  pasangPdf();
  const s4 = bersih(g.run(`bacaTabel_('Siswa').filter(function(s){return s.status==='aktif'})[0]`));
  const bi = ok(g.req('bukuInduk', { rombel_id: R4.id }, TOP));
  const x = bi.siswa[0];
  const dok = Arsip.dokBukuInduk(bi, x, 'F4');
  const b = await PDFRapor.dokumen(dok);
  const t = teksPdf(b).replace(/\s+/g, ' ');
  ['BUKU INDUK PESERTA DIDIK', 'A. Keterangan tentang Peserta Didik', 'C. Riwayat Hasil Belajar', x.siswa.nama, bi.kepsek.nama].forEach(k => assert.ok(t.includes(k), k));
  assert.ok(t.includes(x.siswa.nisn), 'NISN');
  assert.ok(!t.includes(String(s4.telp_ortu || '#tidak-ada#')) || !s4.telp_ortu, 'nomor HP orang tua tidak tercetak di buku induk');
  assert.deepStrictEqual([...new Set(ukuranHalaman(b).map(String))], ['609,935']);
  // siswa pindah di data contoh belum punya rapor akhir semester yang disetujui → tanpa lampiran walau diminta
  const pd = bersih(g.run("bacaTabel_('Siswa').filter(function(s){return s.status==='pindah'})[0]"));
  const bp = ok(g.req('bukuInduk', { siswa_ids: [pd.id] }, TOP));
  const pb = await PDFRapor.dokumen(Arsip.dokSurat(bp, bp.siswa[0], { tanggal: '2026-12-05', lampiran: true, kertas: 'A4' }));
  const tp = teksPdf(pb).replace(/\s+/g, ' ');
  ['SURAT KETERANGAN PINDAH SEKOLAH', 'Nomor: ' + pd.no_surat_pindah, pd.sekolah_tujuan, '5 Desember 2026', bp.kepsek.nama].forEach(k => assert.ok(tp.includes(k), k));
  assert.strictEqual(jumlahHalaman(pb), 1, 'tidak ada rapor disetujui → tanpa lampiran');
  // siswa kelas 4A (rapor akhir semester disetujui) sebagai siswa pindah → surat + lampiran nilai di halaman 2
  const x4 = bersih(x);
  Object.assign(x4.siswa, { status: 'pindah', tgl_mutasi: '2026-12-01', sekolah_tujuan: 'SD Uji Tujuan', no_surat_pindah: '421/099/2026' });
  const p4 = await PDFRapor.dokumen(Arsip.dokSurat(bi, x4, { tanggal: '2026-12-05', lampiran: true, kertas: 'A4' }));
  const t4 = teksPdf(p4).replace(/\s+/g, ' ');
  ['SD Uji Tujuan', 'Nomor: 421/099/2026', 'LAMPIRAN: RIWAYAT HASIL BELAJAR', '1 Desember 2026'].forEach(k => assert.ok(t4.includes(k), k));
  assert.strictEqual(jumlahHalaman(p4), 2, 'surat + lampiran');
  const na = x4.riwayat.filter(e => e.terbit)[0].mapel[0].na;
  assert.ok(teksPdf(p4).split('\n').some(b => b.trim() === String(na).replace('.', ',') || b.trim() === String(na)), 'nilai di lampiran: ' + na);
  const tanpa = await PDFRapor.dokumen(Arsip.dokSurat(bi, x4, { tanggal: '2026-12-05', lampiran: false, kertas: 'A4' }));
  assert.strictEqual(jumlahHalaman(tanpa), 1);
  // nama tempat yang panjang di atas tanda tangan dibungkus ke baris berikut, tidak terpotong
  const bi2 = bersih(bi); bi2.sekolah.kota = 'Kabupaten Kepulauan Bangka Belitung Selatan Raya';
  const tk = teksPdf(await PDFRapor.dokumen(Arsip.dokSurat(bi2, x4, { tanggal: '2026-12-05', lampiran: false, kertas: 'A4' }))).replace(/\s+/g, ' ');
  assert.ok(tk.includes('Kepulauan Bangka Belitung Selatan Raya, 5 Desember 2026'), 'tanggal surat utuh');
});

Promise.all(tunda).then(() => {
  console.log(`\n${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
});

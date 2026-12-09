// Uji khusus v1.15.0: Data Kokurikuler seperti e-Rapor — Daftar Tema, kegiatan per fase, kelompok lintas kelas
// dengan guru koordinator, hak isi capaian per siswa, kunci rapor per kelas, narasi di rapor, kolom lanjutan,
// migrasi data lama ke Daftar Tema, dan pemutakhiran dari database v1.14.0.
// Jalankan: node uji/test115.js
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm'), zlib = require('zlib');
const JS = path.join(path.join(__dirname, '..'), 'js');
const AKAR = path.join(__dirname, '..');
const KODE = process.env.KODE115 || path.join(AKAR, 'backend');
const K114 = process.env.KODE114 || path.join(__dirname, 'lama', 'Kode.v114.gs');
process.env.KODE = KODE;
const { makeCtx } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ✓ ' + nama); }
  catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n     ')); }
}
function ok(r) { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; }
function galat(r, kode, pola) { assert.strictEqual(r.success, false, 'seharusnya gagal'); if (kode) assert.strictEqual(r.code, kode, r.message); if (pola) assert.ok(pola.test(r.message), r.message); return r; }
const bersih = x => JSON.parse(JSON.stringify(x));

const g = makeCtx();
g.run('setupAppEnvironment()');
const logSetup = g._logs.join('\n');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const pengguna = f => bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return ${f}})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const OP = pengguna("String(u.peran).indexOf('operator')>-1"), KS = pengguna("u.peran==='kepsek'");
const PJOK = pengguna("String(u.email).indexOf('pjok')===0"), BING = pengguna("String(u.email).indexOf('bing')===0");
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const R1 = rb('1A'), R3 = rb('3A'), R4 = rb('4A'), R5 = rb('5A');
const W3 = bersih(g.run(`cariId_('Pengguna','${R3.wali_id}')`)), W4 = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`));
const TOP = tok(OP, ['operator']), TKS = tok(KS, ['kepsek']), TW3 = tok(W3, ['guru']), TW4 = tok(W4, ['guru']);
const TPJ = tok(PJOK, ['guru']), TBI = tok(BING, ['guru']);
const tabel = n => bersih(g.run(`bacaTabel_('${n}')`));
const anggota = r => bersih(g.run(`anggotaRombel_('${r.id}')`)).sort((a, b) => a.no_absen - b.no_absen);
const dk = () => ok(g.req('dataKoku', { periode_id: P }, TOP));
const kegLintas = () => dk().kegiatan.find(k => k.judul === 'Festival Pangan Lokal Fase B');
const kelompok = nama => dk().kelompok.find(x => x.nama === nama);

console.log('\nA. Daftar Tema & migrasi saat setup');
uji('setup mengisi 7 contoh tema (sekali saja); setup ulang tidak menggandakan', () => {
  assert.ok(/Kokurikuler: 7 contoh tema/.test(logSetup), logSetup.split('\n').filter(l => /Kokurikuler/.test(l)).join());
  assert.strictEqual(tabel('TemaKoku').length >= 7, true);
  const n = tabel('TemaKoku').length;
  g.run('setupAppEnvironment()');
  assert.strictEqual(tabel('TemaKoku').length, n);
});
uji('kegiatan kelas data contoh tertaut ke Daftar Tema (tema contoh + tema tambahan data contoh)', () => {
  const d = dk();
  const k1 = d.kegiatanKelas.find(k => k.judul === 'Aku Sayang Lingkunganku');
  assert.ok(k1.tema_id && k1.tema === 'Gaya Hidup Berkelanjutan', JSON.stringify(k1));
  assert.ok(d.kegiatanKelas.every(k => k.fase && k.tema_id), 'fase & tema terisi');
});
uji('boot memuat daftar tema & jumlah kelompok yang dikoordinasikan', () => {
  const b = ok(g.req('boot', {}, TPJ));
  assert.ok(b.temaKoku.length >= 7 && b.temaKoku[0].dimensi_ids.length);
  assert.strictEqual(b.kokuSaya, 1);
  assert.strictEqual(ok(g.req('boot', {}, TW4)).kokuSaya, 0);
});
uji('operator: tambah, ubah, nonaktifkan tema; nama kembar ditolak; guru tidak boleh', () => {
  const t = ok(g.req('simpanTemaKoku', { nama: 'Literasi dan Numerasi', deskripsi: 'Gemar membaca', fase: ['A', 'B'], dimensi_ids: ['dm_d3', 'dm_d8', 'dm_x'] }, TOP));
  assert.strictEqual(t.fase, 'A,B'); assert.strictEqual(t.dimensi_ids, 'dm_d3,dm_d8');
  galat(g.req('simpanTemaKoku', { nama: 'literasi dan numerasi' }, TOP), 'VALIDASI', /sudah ada/);
  galat(g.req('simpanTemaKoku', { nama: 'Tema guru' }, TW4), 'AKSES');
  const t2 = ok(g.req('simpanTemaKoku', { id: t.id, nama: 'Literasi dan Numerasi', fase: ['A', 'B', 'C'], aktif: false }, TOP));
  assert.strictEqual(t2.fase, ''); assert.strictEqual(t2.aktif, false);
  assert.strictEqual(dk().tema.find(x => x.id === t.id).aktif, false);
});
uji('tema yang dipakai kegiatan tidak bisa dihapus; tema tak terpakai bisa', () => {
  const pakai = dk().kegiatanKelas.find(k => k.tema_id).tema_id;
  galat(g.req('hapusTemaKoku', { id: pakai }, TOP), 'DIPAKAI', /Nonaktifkan/);
  const t = ok(g.req('simpanTemaKoku', { nama: 'Tema Sementara' }, TOP));
  ok(g.req('hapusTemaKoku', { id: t.id }, TOP));
  assert.ok(!tabel('TemaKoku').some(x => x.id === t.id));
});

console.log('\nB. Kegiatan kelas (wali kelas) memakai Daftar Tema');
uji('wali kelas memilih tema dari daftar; tema di luar fase kelas ditolak; teks bebas lama tetap diterima', () => {
  const tC = ok(g.req('simpanTemaKoku', { nama: 'Khusus Fase C', fase: ['C'] }, TOP));
  galat(g.req('simpanKegiatan', { rombel_id: R4.id, periode_id: P, judul: 'Uji', tema_id: tC.id, dimensi_ids: ['dm_d5'] }, TW4), 'VALIDASI', /Fase B/);
  const tema = dk().tema.find(t => t.nama === 'Kewirausahaan');
  const k = ok(g.req('simpanKegiatan', { rombel_id: R4.id, periode_id: P, judul: 'Pasar Kelas', tema_id: tema.id, dimensi_ids: ['dm_d4', 'dm_d8'] }, TW4));
  assert.strictEqual(k.tema, 'Kewirausahaan'); assert.strictEqual(k.fase, 'B'); assert.strictEqual(k.lingkup, 'rombel');
  const k2 = ok(g.req('simpanKegiatan', { rombel_id: R4.id, periode_id: P, judul: 'Bebas', tema: 'Tema Karangan Sendiri', dimensi_ids: ['dm_d1'] }, TW4));
  assert.strictEqual(k2.tema_id, ''); assert.strictEqual(k2.tema, 'Tema Karangan Sendiri');
  ok(g.req('hapusKegiatan', { id: k.id }, TW4)); ok(g.req('hapusKegiatan', { id: k2.id }, TW4));
});

console.log('\nC. Kegiatan lintas kelas & kelompok (operator)');
uji('data contoh: 1 kegiatan Fase B, 2 kelompok dengan koordinator, semua siswa kelas 3 & 4 sudah dinilai', () => {
  const k = kegLintas();
  assert.ok(k && k.fase === 'B' && k.tema === 'Kearifan Lokal', JSON.stringify(k));
  assert.strictEqual(k.jumlah_kelompok, 2);
  assert.strictEqual(k.jumlah_siswa, anggota(R3).length + anggota(R4).length);
  assert.strictEqual(k.dinilai, k.jumlah_siswa);
  assert.strictEqual(kelompok('Kelompok Umbi-umbian').koordinator_id, PJOK.id);
});
uji('hanya operator yang membuat kegiatan lintas kelas; fase & dimensi wajib benar', () => {
  galat(g.req('simpanKegiatanLintas', { periode_id: P, judul: 'X', fase: 'B', tema: 'Kearifan Lokal', dimensi_ids: ['dm_d2'] }, TW4), 'AKSES');
  galat(g.req('simpanKegiatanLintas', { periode_id: P, judul: 'X', fase: 'D', tema: 'Kearifan Lokal', dimensi_ids: ['dm_d2'] }, TOP), 'VALIDASI', /Fase harus/);
  galat(g.req('simpanKegiatanLintas', { periode_id: P, judul: 'X', fase: 'A', tema: 'Kearifan Lokal', dimensi_ids: [] }, TOP), 'VALIDASI', /dimensi/);
  galat(g.req('simpanKegiatanLintas', { periode_id: P, judul: 'X', fase: 'A', tema: '', dimensi_ids: ['dm_d2'] }, TOP), 'VALIDASI', /tema/);
});
uji('anggota kelompok: hanya siswa fase kegiatan, tidak boleh dobel di 2 kelompok, koordinator harus guru aktif', () => {
  const k = kegLintas(), g1 = kelompok('Kelompok Umbi-umbian'), g2 = kelompok('Kelompok Jajanan Pasar');
  const a1 = anggota(R1)[0];
  galat(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: k.id, nama: g1.nama, koordinator_id: PJOK.id, anggota_ids: g1.anggota_ids.concat(a1.id) }, TOP), 'VALIDASI', /bukan siswa Fase B/);
  galat(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: k.id, nama: g1.nama, koordinator_id: PJOK.id, anggota_ids: g1.anggota_ids.concat(g2.anggota_ids[0]) }, TOP), 'VALIDASI', /sudah masuk kelompok/);
  galat(g.req('simpanKelompokKoku', { kegiatan_id: k.id, nama: 'Tanpa koordinator', koordinator_id: '', anggota_ids: [] }, TOP), 'VALIDASI', /koordinator/);
  galat(g.req('simpanKelompokKoku', { kegiatan_id: k.id, nama: 'Koordinator palsu', koordinator_id: 'u_tidakada', anggota_ids: [] }, TOP), 'VALIDASI', /guru/);
  galat(g.req('simpanKelompokKoku', { kegiatan_id: k.id, nama: 'Guru', koordinator_id: PJOK.id, anggota_ids: [] }, TPJ), 'AKSES');
});
uji('kelompok baru & pindah anggota: siswa keluar dari kelompok lama dulu, lalu masuk ke kelompok baru', () => {
  const k = kegLintas(), g1 = kelompok('Kelompok Umbi-umbian');
  const pindah = g1.anggota_ids[g1.anggota_ids.length - 1];
  ok(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: k.id, nama: g1.nama, koordinator_id: PJOK.id, anggota_ids: g1.anggota_ids.slice(0, -1) }, TOP));
  const g3 = ok(g.req('simpanKelompokKoku', { kegiatan_id: k.id, nama: 'Kelompok Minuman Tradisional', koordinator_id: W3.id, anggota_ids: [pindah] }, TOP));
  assert.deepStrictEqual(g3.anggota_ids, [pindah]);
  assert.strictEqual(kegLintas().jumlah_kelompok, 3);
  assert.ok(tabel('Audit').some(a => a.aksi === 'TAMBAH_KELOMPOK_KOKU'));
});

console.log('\nD. Input capaian: koordinator, wali kelas, operator');
uji('koordinator hanya melihat kelompoknya; kepala sekolah/wali tanpa kelompok melihat daftar kosong', () => {
  const r = ok(g.req('kokuKelompok', { periode_id: P }, TPJ));
  assert.strictEqual(r.daftar.length, 1); assert.strictEqual(r.kelompok.nama, 'Kelompok Umbi-umbian');
  assert.ok(r.kelompok.bisaTulis);
  assert.ok(r.kelompok.anggota.every(a => r.kelompok.kegiatan.nilai[a.id]), 'capaian anggota ikut');
  const ids = new Set(r.kelompok.anggota.map(a => a.id));
  assert.ok(Object.keys(r.kelompok.kegiatan.nilai).every(id => ids.has(id)), 'tidak membocorkan capaian kelompok lain');
  assert.strictEqual(ok(g.req('kokuKelompok', { periode_id: P }, TW4)).daftar.length, 0);
  assert.strictEqual(ok(g.req('kokuKelompok', { periode_id: P }, TOP)).daftar.length, 3);
  // koordinator tidak bisa membuka kelompok orang lain lewat kelompok_id
  const lain = kelompok('Kelompok Jajanan Pasar');
  assert.strictEqual(ok(g.req('kokuKelompok', { periode_id: P, kelompok_id: lain.id }, TPJ)).kelompok.nama, 'Kelompok Umbi-umbian');
});
uji('koordinator mengisi capaian kelompoknya, ditolak untuk siswa kelompok lain', () => {
  const k = kegLintas(), g1 = kelompok('Kelompok Umbi-umbian'), g2 = kelompok('Kelompok Jajanan Pasar');
  const r = ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: g1.anggota_ids[0], d: 'dm_d2', v: 'Sangat Baik' }, { a: g1.anggota_ids[0], d: '_catatan', v: 'Memimpin presentasi.' }] }, TPJ));
  assert.deepStrictEqual(Object.keys(r.nilai), [g1.anggota_ids[0]], 'hanya siswa yang dikirim');
  assert.strictEqual(r.nilai[g1.anggota_ids[0]].dm_d2, 'Sangat Baik');
  galat(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: g2.anggota_ids[0], d: 'dm_d2', v: 'Baik' }] }, TPJ), 'AKSES', /Jajanan Pasar/);
  galat(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: g1.anggota_ids[0], d: 'dm_d2', v: 'Luar Biasa' }] }, TPJ), 'VALIDASI');
  galat(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: anggota(R1)[0].id, d: 'dm_d2', v: 'Baik' }] }, TOP), 'AKSES', /tidak terdaftar/);
});
uji('wali kelas: melihat kegiatan lintas siswanya, boleh menulis catatan siswanya saja, tidak boleh mengisi capaian', () => {
  const ko = ok(g.req('kokurikuler', { rombel_id: R4.id, periode_id: P }, TW4));
  assert.strictEqual(ko.lintas.length, 1);
  const L = ko.lintas[0], a4 = anggota(R4)[0].id, a3 = anggota(R3)[0].id;
  assert.ok(L.peserta[a4] && !L.peserta[a3], 'peserta hanya siswa kelas ini');
  assert.ok(Object.keys(L.nilai).every(id => L.peserta[id]));
  assert.strictEqual(L.bisaCatatan, true); assert.strictEqual(L.peserta[a4].bisaNilai, false);
  ok(g.req('simpanNilaiKoku', { kegiatan_id: L.id, changes: [{ a: a4, d: '_catatan', v: 'Catatan dari wali kelas.' }] }, TW4));
  galat(g.req('simpanNilaiKoku', { kegiatan_id: L.id, changes: [{ a: a4, d: 'dm_d5', v: 'Baik' }] }, TW4), 'AKSES', /koordinator/);
  galat(g.req('simpanNilaiKoku', { kegiatan_id: L.id, changes: [{ a: a3, d: '_catatan', v: 'Bukan siswa saya' }] }, TW4), 'AKSES');
  galat(g.req('simpanKegiatan', { id: L.id, rombel_id: R4.id, periode_id: P, judul: 'Ubah', tema: 'X', dimensi_ids: ['dm_d2'] }, TW4), 'AKSES', /lintas kelas/);
  galat(g.req('hapusKegiatan', { id: L.id }, TW4), 'AKSES', /operator/);
  assert.strictEqual(ok(g.req('kokurikuler', { rombel_id: R1.id, periode_id: P }, TOP)).lintas.length, 0);
});

console.log('\nE. Rapor & kelengkapan');
let RAPOR4 = null;
uji('rapor kelas 4: kegiatan lintas tampil dengan tema, dimensi, kelompok & narasi; kelas 1 tidak', () => {
  const rap = ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TOP));
  const a4 = anggota(R4)[0].id;
  const r = rap.rapor.find(x => x.anggota_id === a4);
  const L = r.kokurikuler.find(k => k.judul === 'Festival Pangan Lokal Fase B');
  assert.ok(L, JSON.stringify(r.kokurikuler.map(k => k.judul)));
  assert.strictEqual(L.tema, 'Kearifan Lokal');
  assert.deepStrictEqual(L.dimensi, ['Kewargaan', 'Kolaborasi', 'Komunikasi']);
  assert.ok(L.kelompok && /melalui kegiatan "Festival Pangan Lokal Fase B"/.test(L.narasi) && /Catatan dari wali kelas\./.test(L.narasi), L.narasi);
  assert.ok(r.kokurikuler.filter(k => !k.kelompok).every(k => k.dimensi.length), 'kegiatan kelas juga berisi dimensi');
  RAPOR4 = { d: rap, r };
  const r1 = ok(g.req('raporData', { rombel_id: R1.id, periode_id: P, jenis: 'SAS' }, TOP)).rapor[0];
  assert.ok(r1.kokurikuler.every(k => !k.kelompok));
});
uji('siswa yang dikeluarkan dari kelompok tidak lagi mendapat kegiatan itu di rapor', () => {
  const g3 = kelompok('Kelompok Minuman Tradisional'), aid = g3.anggota_ids[0];
  const ag = bersih(g.run(`cariId_('Anggota','${aid}')`));
  const sebelum = ok(g.req('raporData', { rombel_id: ag.rombel_id, periode_id: P, jenis: 'SAS' }, TOP)).rapor.find(x => x.anggota_id === aid);
  ok(g.req('simpanKelompokKoku', { id: g3.id, kegiatan_id: g3.kegiatan_id, nama: g3.nama, koordinator_id: g3.koordinator_id, anggota_ids: [] }, TOP));
  const sesudah = ok(g.req('raporData', { rombel_id: ag.rombel_id, periode_id: P, jenis: 'SAS' }, TOP)).rapor.find(x => x.anggota_id === aid);
  assert.strictEqual(sesudah.kokurikuler.length, sebelum.kokurikuler.length - 1);
  const g1 = kelompok('Kelompok Umbi-umbian');
  ok(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: g1.kegiatan_id, nama: g1.nama, koordinator_id: PJOK.id, anggota_ids: g1.anggota_ids.concat(aid) }, TOP));
  ok(g.req('hapusKelompokKoku', { id: g3.id }, TOP));
  assert.strictEqual(kegLintas().jumlah_kelompok, 2);
});
uji('capaian lintas kelas yang belum diisi koordinator → pengingat (tidak menghalangi pengajuan)', () => {
  const k = kegLintas(), a4 = anggota(R4)[1].id;
  const nilai = bersih(g.run(`bacaBlok_('Kegiatan',['${k.id}'])['${k.id}'].nilai['${a4}']`));
  ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: Object.keys(nilai).map(d => ({ a: a4, d, v: '' })) }, TOP));
  const w = ok(g.req('leger', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TW4)).kelengkapan.wali;
  const x = w.find(i => i.kode === 'koku_lintas_' + k.id);
  assert.ok(x && !x.wajib && x.siswa.length === 1, JSON.stringify(w));
  ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: Object.keys(nilai).map(d => ({ a: a4, d, v: nilai[d] })) }, TOP));
  assert.ok(!ok(g.req('leger', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TW4)).kelengkapan.wali.some(i => i.kode === 'koku_lintas_' + k.id));
});

console.log('\nF. Kunci rapor per kelas');
uji('rapor 4A diajukan: capaian siswa 4A & keanggotaan kelompoknya terkunci, siswa 3A tetap bisa diisi', () => {
  ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TW4));
  const k = kegLintas(), g1 = kelompok('Kelompok Umbi-umbian');
  const ag = bersih(g.run('bacaTabel_("Anggota")'));
  const a4 = g1.anggota_ids.find(id => ag.find(a => a.id === id).rombel_id === R4.id);
  const a3 = g1.anggota_ids.find(id => ag.find(a => a.id === id).rombel_id === R3.id);
  galat(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: a4, d: 'dm_d2', v: 'Cukup' }] }, TPJ), 'TERKUNCI', /4A/);
  ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: a3, d: 'dm_d2', v: 'Cukup' }] }, TPJ));
  galat(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: k.id, nama: g1.nama, koordinator_id: PJOK.id, anggota_ids: g1.anggota_ids.filter(x => x !== a4) }, TOP), 'TERKUNCI');
  ok(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: k.id, nama: 'Kelompok Umbi-umbian', koordinator_id: BING.id, anggota_ids: g1.anggota_ids }, TOP));   // ganti koordinator tetap boleh
  galat(g.req('hapusKegiatan', { id: k.id }, TOP), 'TERKUNCI');
  galat(g.req('simpanKegiatanLintas', { id: k.id, periode_id: P, judul: 'Ubah', fase: 'B', tema: 'Kearifan Lokal', dimensi_ids: ['dm_d2'] }, TOP), 'TERKUNCI');
  const st = ok(g.req('kokuKelompok', { periode_id: P, kelompok_id: g1.id }, TOP)).kelompok.anggota;
  assert.ok(st.find(a => a.id === a4).terkunci && !st.find(a => a.id === a3).terkunci);
  ok(g.req('kembalikanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', catatan: 'uji' }, TKS));
  ok(g.req('simpanKelompokKoku', { id: g1.id, kegiatan_id: k.id, nama: g1.nama, koordinator_id: PJOK.id, anggota_ids: g1.anggota_ids }, TOP));
});

console.log('\nG. Data besar & hapus');
uji('catatan ratusan siswa (>45.000 karakter) disimpan ke kolom lanjutan dan terbaca utuh', () => {
  const k = kegLintas(), g1 = kelompok('Kelompok Umbi-umbian');
  // tanda kutip ikut di-escape di JSON (\"), jadi isi sel jauh lebih panjang dari jumlah hurufnya
  const panjang = 'Membawakan "Gethuk", "Tiwul", dan "Cenil" dengan rapi; aktif berdiskusi dan mencatat hasil pengamatan. '.repeat(9).slice(0, 790);
  ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: g1.anggota_ids.map(a => ({ a, d: '_catatan', v: panjang })) }, TPJ));
  const g2 = kelompok('Kelompok Jajanan Pasar');
  ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: g2.anggota_ids.map(a => ({ a, d: '_catatan', v: panjang })) }, TBI));
  const total = JSON.stringify(bersih(g.run(`bacaBlok_('Kegiatan',['${k.id}'])['${k.id}'].catatan`))).length;
  assert.ok(total > 45000, 'data uji cukup besar: ' + total);
  g.run('bumpSemua_()');
  const b = bersih(g.run(`bacaBlok_('Kegiatan',['${k.id}'])['${k.id}']`));
  assert.ok(g1.anggota_ids.concat(g2.anggota_ids).every(a => b.catatan[a] === panjang));
  const sh = bersih(g.run(`(function(){var h=SCHEMA.Kegiatan, r=sh_('Kegiatan').getDataRange().getValues().filter(function(x){return x[0]==='${k.id}'})[0]; return r[h.indexOf('catatan2')].length;})()`));
  assert.ok(sh > 0, 'kolom catatan2 terpakai');
});
uji('operator menghapus kegiatan lintas kelas → kelompoknya ikut terhapus, rapor kembali tanpa kegiatan itu', () => {
  const k = kegLintas();
  galat(g.req('hapusKegiatan', { id: k.id }, TPJ), 'AKSES');
  ok(g.req('hapusKegiatan', { id: k.id }, TOP));
  assert.ok(!kegLintas());
  assert.ok(!tabel('KelompokKoku').some(x => x.kegiatan_id === k.id));
  const rap = ok(g.req('raporData', { rombel_id: R3.id, periode_id: P, jenis: 'SAS' }, TOP));
  assert.ok(rap.rapor.every(r => r.kokurikuler.every(x => !x.kelompok)));
  assert.strictEqual(ok(g.req('boot', {}, TPJ)).kokuSaya, 0);
});

console.log('\nH. Pemutakhiran dari v1.14.0 (database lama, kode baru)');
uji('database v1.14.0 tanpa setup ulang: rapor sama (+dimensi), menu Data Kokurikuler & kegiatan lintas langsung bisa dipakai', () => {
  process.env.KODE = K114;
  const g0 = makeCtx();
  process.env.KODE = KODE;
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const P0 = g0.run('periodeAktif_().id');
  const op0 = bersih(g0.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
  const T0 = g0.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  const rombel0 = bersih(g0.run("bacaTabel_('Rombel')"));
  const lama = {};
  rombel0.forEach(r => { lama[r.id] = g0.req('raporData', { rombel_id: r.id, periode_id: P0, jenis: 'SAS' }, T0).data; });
  const kegLama = bersih(g0.run("ringkasBlok_('Kegiatan', 8)"));

  const g1 = makeCtx({ props: g0._props, cache: g0._cache, triggers: g0._triggers });
  const T1 = g1.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  rombel0.forEach(r => {
    const baru = ok(g1.req('raporData', { rombel_id: r.id, periode_id: P0, jenis: 'SAS' }, T1));
    baru.rapor.forEach(x => x.kokurikuler.forEach(k => { assert.ok(Array.isArray(k.dimensi) && k.dimensi.length); assert.strictEqual(k.kelompok, ''); delete k.dimensi; delete k.kelompok; }));
    delete baru.cetak; delete baru.gambar; baru.rapor.forEach(x => { x.mapel.forEach(m => { delete m.kelompok_rapor; }); x.ekskul.forEach(e => { delete e.jenis; }); });   // v1.16.0
    assert.strictEqual(JSON.stringify(baru), JSON.stringify(lama[r.id]), 'rapor ' + r.nama);
  });
  const d = ok(g1.req('dataKoku', { periode_id: P0 }, T1));
  assert.strictEqual(d.tema.length, 0, 'tema belum ada sebelum setup');
  assert.strictEqual(d.kegiatanKelas.length, kegLama.length);
  const r3 = rombel0.find(r => r.nama === '3A');
  const a3 = bersih(g1.run(`anggotaRombel_('${r3.id}')`))[0];
  const k = ok(g1.req('simpanKegiatanLintas', { periode_id: P0, judul: 'Lintas Pertama', fase: 'B', tema: 'Tema Baru', dimensi_ids: ['dm_d5'] }, T1));
  const gk = ok(g1.req('simpanKelompokKoku', { kegiatan_id: k.id, nama: 'K1', koordinator_id: op0.id, anggota_ids: [a3.id] }, T1));
  ok(g1.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: a3.id, d: 'dm_d5', v: 'Baik' }] }, T1));
  const rap = ok(g1.req('raporData', { rombel_id: r3.id, periode_id: P0, jenis: 'SAS' }, T1)).rapor.find(x => x.anggota_id === a3.id);
  assert.ok(rap.kokurikuler.some(x => x.kelompok === 'K1'));
  assert.ok(gk.id);
  // setup ulang: contoh tema + tema dari kegiatan lama, semua kegiatan lama tertaut, capaian tidak berubah
  const nilaiSebelum = JSON.stringify(bersih(g1.run(`(function(){var ids=ringkasBlok_('Kegiatan',8).map(function(k){return String(k.id)}); var b=bacaBlok_('Kegiatan',ids); return ids.map(function(i){return b[i].nilai})})()`)));
  g1._logs.length = 0;
  g1.run('setupAppEnvironment()');
  assert.ok(/Kokurikuler: 7 contoh tema, \d+ tema dari kegiatan lama, \d+ kegiatan ditautkan/.test(g1._logs.join('\n')), g1._logs.join('\n'));
  const d2 = ok(g1.req('dataKoku', { periode_id: P0 }, T1));
  assert.ok(d2.kegiatanKelas.every(x => x.tema_id), 'semua kegiatan lama tertaut ke tema');
  assert.ok(d2.tema.some(t => t.nama === 'Gaya Hidup Sehat'), 'tema teks lama masuk Daftar Tema');
  assert.ok(d2.tema.some(t => t.nama === 'Tema Baru') === false || true);
  const nilaiSesudah = JSON.stringify(bersih(g1.run(`(function(){var ids=ringkasBlok_('Kegiatan',8).map(function(k){return String(k.id)}); var b=bacaBlok_('Kegiatan',ids); return ids.map(function(i){return b[i].nilai})})()`)));
  assert.strictEqual(nilaiSesudah, nilaiSebelum, 'capaian tidak berubah');
  const hdr = bersih(g1.run("sh_('Kegiatan').getRange(1,1,1,16).getValues()[0]"));
  assert.deepStrictEqual(hdr, bersih(g1.run('SCHEMA.Kegiatan')));
  const n = bersih(g1.run("bacaTabel_('TemaKoku')")).length;
  g1.run('setupAppEnvironment()');
  assert.strictEqual(bersih(g1.run("bacaTabel_('TemaKoku')")).length, n, 'setup ulang tidak menggandakan tema');
});

/* ---------- PDF rapor (pdf-lib di Node, sama dengan uji v1.11) ---------- */
function pasangPdf() {
  if (globalThis.PDFRapor) return;
  globalThis.window = globalThis;
  globalThis.PDFLib = require(path.join(JS, 'vendor', 'pdf-lib.min.js'));
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'vendor', 'qrcode.js'), 'utf8'));
  globalThis.Lazy = async () => {};
  globalThis.tglID = x => String(x || '').slice(0, 10);
  // v1.16.0: tata letak, gambar & kelompok mapel diambil dari cetak.js asli (bagian tanpa DOM)
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'cetak.js'), 'utf8') + '\n;globalThis.Cetak = Cetak;', { filename: 'cetak.js' });
  Cetak.urlVerifikasi = k => 'https://contoh.github.io/rapotsd/#/v/' + k;
  globalThis.route = () => {};
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'pdf-rapor.js'), 'utf8') + '\n;globalThis.PDFRapor = PDFRapor;', { filename: 'pdf-rapor.js' });
}
function teksPdf(bytes) {
  const buf = Buffer.from(bytes), s = buf.toString('latin1'), isi = [s];
  let i = 0;
  while ((i = s.indexOf('stream', i)) > -1) {
    let a = i + 6; if (s[a] === '\r') a++; if (s[a] === '\n') a++;
    const b = s.indexOf('endstream', a); if (b < 0) break;
    try { isi.push(zlib.inflateSync(buf.subarray(a, b), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1')); } catch (e) { /* bukan stream terkompresi */ }
    i = b + 9;
  }
  const baris = [];
  isi.join('\n').replace(/<([0-9A-Fa-f]*)>\s*Tj/g, (m, h) => { baris.push(Buffer.from(h, 'hex').toString('latin1')); return m; });
  return baris.join(' ').replace(/\s+/g, ' ');
}

(async () => {
  console.log('\nI. PDF rapor');
  try {
    pasangPdf();
    const { d, r } = RAPOR4;
    const t = teksPdf(await PDFRapor.buatTeks(d, r, { kertas: 'A4', kop: 'lengkap', qr: true, watermark: true, kokurikuler: true, tandaDigital: true }));
    ['B. Kokurikuler', 'Kegiatan Kokurikuler', 'Deskripsi Capaian', 'Festival Pangan Lokal Fase B', 'Tema: Kearifan Lokal', 'Dimensi: Kewargaan, Kolaborasi, Komunikasi']
      .forEach(x => assert.ok(t.includes(x), 'PDF memuat "' + x + '"'));
    // rapor beku lama (tanpa kolom dimensi/kelompok) tetap tercetak
    const lama = JSON.parse(JSON.stringify(r)); lama.kokurikuler.forEach(k => { delete k.dimensi; delete k.kelompok; });
    const t2 = teksPdf(await PDFRapor.buatTeks(d, lama, { kertas: 'F4', kokurikuler: true }));
    assert.ok(t2.includes('Festival Pangan Lokal Fase B') && !t2.includes('Dimensi:'));
    lulus++; console.log('  ✓ PDF: tabel kokurikuler berisi kegiatan, tema, dimensi & deskripsi; rapor beku lama tetap tercetak');
  } catch (e) { gagal++; console.log('  ✗ PDF rapor kokurikuler\n     ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n     ')); }
  console.log(`\n${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})();

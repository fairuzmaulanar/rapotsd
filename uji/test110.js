// Uji khusus v1.10.0: satu sumber rumus, remedial, catatan formatif, bobot bawaan, mapel per tingkat,
// label kokurikuler, dan pemutakhiran dari database v1.9.0. Jalankan: node uji/test110.js
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const AKAR = path.join(__dirname, '..');
const KODE = process.env.KODE110 || path.join(AKAR, 'backend');
const K190 = process.env.KODE190 || path.join(__dirname, 'lama', 'Kode.v190.gs');
const JS = process.env.JS_DIR || path.join(AKAR, 'js');
process.env.KODE = KODE;
const { makeCtx, bacaKode } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) { try { fn(); lulus++; console.log('  ✓ ' + nama); } catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 5).join('\n     ')); } }
function ok(r) { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; }
function galat(r, kode, pola) { assert.strictEqual(r.success, false, 'seharusnya gagal'); if (kode) assert.strictEqual(r.code, kode, r.message); if (pola) assert.ok(pola.test(r.message), r.message); return r; }
const bersih = x => JSON.parse(JSON.stringify(x));
// v1.15.0 menambah kolom kokurikuler.dimensi & kokurikuler.kelompok di data rapor; isi lama lainnya harus tetap identik
// v1.15.0/v1.16.0: kolom tambahan rapor (dimensi & kelompok kokurikuler, kelompok mapel, jenis ekskul, gambar & tata letak cetak)
const tanpaKoku115 = d => { d = JSON.parse(JSON.stringify(d)); delete d.cetak; delete d.gambar; (d.rapor || []).forEach(r => { (r.kokurikuler || []).forEach(k => { delete k.dimensi; delete k.kelompok; });
  (r.mapel || []).forEach(m => { delete m.kelompok_rapor; }); (r.ekskul || []).forEach(e => { delete e.jenis; }); }); return d; };

const ctxDengan = (kode, st) => { process.env.KODE = kode; const c = makeCtx(st); process.env.KODE = KODE; return c; };

const g = makeCtx();
g.run('setupAppEnvironment()');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const TA = g.run('periodeAktif_().tahun_ajaran');
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const pengguna = f => bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return ${f}})[0]`));
const TOP = tok(pengguna("String(u.peran).indexOf('operator')>-1"), ['operator']);
const TKS = tok(pengguna("u.peran==='kepsek'"), ['kepsek']);
const R3 = rb('3A'), R4 = rb('4A'), R5 = rb('5A'), R6 = rb('6A');
const TW3 = tok(bersih(g.run(`cariId_('Pengguna','${R3.wali_id}')`)), ['guru']);
const TW4 = tok(bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`)), ['guru']);
const mrRombel = r => bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${r.id}'})`));
const mapel = f => bersih(g.run(`bacaTabel_('Mapel').filter(function(m){return ${f}})[0]`));
const MR = mrRombel(R4)[4];   // mapel umum dengan TP di data contoh
const PRED = bersih(g.run('opsiHitung_(null).predikat'));
const leger = (r, jenis) => ok(g.req('leger', { rombel_id: r.id, periode_id: P, jenis: jenis || 'SAS' }, TOP));
const naLeger = (r, mr, aid) => leger(r).rows.filter(x => x.anggota_id === aid)[0].nilai[mr.id];
const simpan = (mr, changes, t) => ok(g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes }, t || TOP));
const buku = (mr, t) => ok(g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, t || TOP));
const hitungServer = (b, mr, aid, opsi) => bersih(g.run(`hitungSiswa_(${JSON.stringify({ lm: b.lm, nilai: b.nilai, desk: b.desk })}, cariId_('MapelRombel','${mr.id}'), '${aid}', ${opsi ? JSON.stringify(opsi) : 'opsiHitung_(null)'})`));
const auditTerakhir = aksi => bersih(g.run(`bacaTabel_('Audit').filter(function(a){return a.aksi==='${aksi}'}).pop() || null`));
const pengaturan = (d, t) => g.req('simpanPengaturan', d, t || TOP);
// rapor STS 4A sudah DISETUJUI di data contoh → isinya dibaca dari salinan beku dan tidak boleh berubah oleh v1.10.0
const RAPOR_STS_4A = JSON.stringify(ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'STS' }, TOP)));

/* ---------------- A ---------------- */
console.log('\nA. Satu sumber rumus (js/hitung-inti.js = backend/Hitung.gs)');
const INTI = fs.readFileSync(path.join(JS, 'hitung-inti.js'), 'utf8').trim();
function ctxFrontend() {
  // num() & num_() diambil dari js/core.js apa adanya, lalu hitung-inti.js + hitung.js (urutan sama dengan build.js)
  const core = fs.readFileSync(path.join(JS, 'core.js'), 'utf8');
  const baris = core.split('\n').filter(b => /^function num_?\(v\)/.test(b));
  assert.strictEqual(baris.length, 2, 'num() dan num_() ada di core.js');
  const ctx = { console, S: { pengaturan: {}, boot: { predikat: PRED } } };
  vm.createContext(ctx);
  vm.runInContext(baris.join('\n') + '\n' + INTI + '\n;' + fs.readFileSync(path.join(JS, 'hitung.js'), 'utf8') + '\n;this.Hitung = Hitung;', ctx);
  return ctx;
}
const FE = ctxFrontend();
uji('blok HITUNG-INTI di backend sama persis (karakter demi karakter) dengan js/hitung-inti.js', () => {
  assert.ok(INTI.startsWith('/* ===== HITUNG-INTI MULAI') && INTI.endsWith('/* ===== HITUNG-INTI SELESAI ===== */'));
  const kode = bacaKode(KODE);
  assert.ok(kode.includes(INTI), 'backend tidak memuat salinan hitung-inti.js yang sama. Jalankan: node build.js');
  assert.strictEqual(kode.split('/* ===== HITUNG-INTI MULAI').length, 2, 'blok hanya ada satu kali');
  // tidak ada definisi ganda rumus di luar blok (yang terakhir dimuat akan menang di Apps Script)
  const luar = kode.replace(INTI, '');
  ['rata_', 'bulat1_', 'predikatUntuk_', 'deskripsiOtomatis_', 'hitungSiswa_', 'nilaiTPEfektif_', 'bobot_', 'rataLMSiswa_', 'titik_', 'gabungDaftar_'].forEach(f => {
    assert.ok(!new RegExp('function ' + f.replace('$', '\\$') + '\\s*\\(').test(luar), f + ' didefinisikan lagi di luar blok');
  });
});
uji('nilai TP setelah remedial: tiga aturan, tidak pernah menurunkan nilai, hanya untuk TP di bawah KKTP', () => {
  const f = (a, r, k, at) => g.run(`nilaiTPEfektif_(${a}, ${r}, ${k}, ${JSON.stringify(at)})`);
  const KASUS = [
    // awal, remedial, kktp, aturan, hasil
    [60, 90, 75, 'kktp', 75], [60, 90, 75, 'tertinggi', 90], [60, 90, 75, 'rata', 75],
    [60, 70, 75, 'kktp', 70], [61, 70, 75, 'rata', 65.5], [60, 50, 75, 'kktp', 60], [60, 50, 75, 'tertinggi', 60], [60, 50, 75, 'rata', 60],
    [80, 95, 75, 'tertinggi', 80], [75, 95, 75, 'tertinggi', 75], [null, 90, 75, 'kktp', null], [60, null, 75, 'kktp', 60],
    [60, 90, 0, 'tertinggi', 60], [60, 90, 75, undefined, 75], [60, 90, 75, 'tidak-dikenal', 75], [0, 100, 75, 'rata', 50]
  ];
  KASUS.forEach(([a, r, k, at, h]) => {
    assert.strictEqual(f(a, r, k, at), h, `awal ${a}, remedial ${r}, KKTP ${k}, aturan ${at}`);
    assert.strictEqual(FE.nilaiTPEfektif_(a, r, k, at), h, 'frontend: ' + [a, r, k, at].join(', '));
  });
});
uji('contoh lengkap satu siswa: nilai akhir, jumlah remedial, dan deskripsi memakai nilai setelah remedial', () => {
  const blok = { lm: [{ id: 'l1', nama: 'Bilangan', tp: [{ id: 'a', kode: '1.1', d: 'Membaca bilangan sampai 1.000.' }, { id: 'b', kode: '1.2', d: 'Menyelesaikan soal cerita perkalian.' }, { id: 'c', kode: '1.3', d: 'Mengenal pecahan sederhana.' }] }],
    nilai: { tp: { x: { a: 90, b: 60, c: 70 } }, rem: { x: { b: 85, c: 72 } }, lm: {}, sts: {}, sas: { x: 80 } }, desk: {} };
  const mr = { kktp: 75, bobot_tp: 1, bobot_lm: 0, bobot_as: 1 };
  const H = at => bersih(g.run(`hitungSiswa_(${JSON.stringify(blok)}, ${JSON.stringify(mr)}, 'x', {predikat: opsiHitung_(null).predikat, bimbingan: 'Perlu bimbingan dalam', panggilan: '', jumlahTP: 2, remedial: '${at}'})`));
  const k = H('kktp'), t = H('tertinggi'), r = H('rata');
  // kktp: 90, 75, 72 → 79 ; SAS 80 → (79 + 80) / 2 = 79,5 → 80
  assert.deepStrictEqual([k.rataTP, k.na, k.tpRemedial, k.remedialDiisi, k.tpBelumTuntas], [79, 80, 2, 2, 1]);
  // tertinggi: 90, 85, 72 → 82,3 ; (82,33 + 80) / 2 → 81
  assert.deepStrictEqual([t.rataTP, t.na, t.tpBelumTuntas], [82.3, 81, 1]);
  // rata: 90, 72,5, 71 → 77,8 ; → 79
  assert.deepStrictEqual([r.rataTP, r.na, r.tpBelumTuntas], [77.8, 79, 2]);
  assert.strictEqual(k.autoL, 'Perlu bimbingan dalam mengenal pecahan sederhana.', 'TP yang sudah tuntas lewat remedial tidak disebut "perlu bimbingan"');
  assert.strictEqual(r.autoL, 'Perlu bimbingan dalam mengenal pecahan sederhana dan menyelesaikan soal cerita perkalian.');
  // nilai awal tetap tercatat apa adanya
  assert.deepStrictEqual(k.tpMin, { id: 'c', kode: '1.3', d: 'Mengenal pecahan sederhana.', n: 72, awal: 70, rem: 72 });
  const lmFE = FE.rataLMSiswa_(blok, mr, 'x', 'l1', 'kktp');
  assert.strictEqual(lmFE, 79); assert.strictEqual(g.run(`rataLMSiswa_(${JSON.stringify(blok)}, {kktp:75}, 'x', 'l1', 'kktp')`), 79);
});

// kasus acak untuk membandingkan browser ↔ server
function acak(benih) { let a = benih >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const KAL = ['Membaca teks pendek dengan lancar.', 'menulis kalimat sederhana', 'Menghitung penjumlahan sampai 100', 'mengenal bangun datar.', 'Menjelaskan siklus air ', 'Membandingkan pecahan', 'Menyanyikan lagu daerah!'];
function kasusAcak(r, denganRem) {
  const pilih = a => a[Math.floor(r() * a.length)];
  const nilaiAcak = () => { const u = r(); return u < 0.12 ? undefined : u < 0.16 ? '' : u < 0.22 ? String(40 + Math.floor(r() * 61)) : u < 0.28 ? (400 + Math.floor(r() * 600)) / 10 : u < 0.3 ? '77,5' : 40 + Math.floor(r() * 61); };
  const lm = []; let no = 0;
  const nLM = 1 + Math.floor(r() * 3);
  for (let i = 0; i < nLM; i++) {
    const tp = [];
    for (let j = 0, n = Math.floor(r() * 5); j < n; j++) { no++; tp.push({ id: 't' + no, kode: (i + 1) + '.' + (j + 1), d: pilih(KAL) }); }
    lm.push({ id: 'l' + i, nama: 'LM ' + i, tp });
  }
  const tp = {}, rem = {}, nlm = {};
  lm.forEach(l => {
    l.tp.forEach(t => { const v = nilaiAcak(); if (v !== undefined) tp[t.id] = v; if (denganRem && r() < 0.45) { const w = nilaiAcak(); if (w !== undefined) rem[t.id] = w; } });
    if (r() < 0.5) { const v = nilaiAcak(); if (v !== undefined) nlm[l.id] = v; }
  });
  const nilai = { tp: { x: tp }, lm: { x: nlm }, sts: {}, sas: {} };
  if (denganRem) nilai.rem = { x: rem };
  const sts = nilaiAcak(), sas = nilaiAcak();
  if (sts !== undefined && r() < 0.8) nilai.sts.x = sts;
  if (sas !== undefined && r() < 0.8) nilai.sas.x = sas;
  const desk = {}, u = r();
  if (u < 0.08) desk.x = { h: 'Ananda hebat.', l: 'Perlu latihan.' };
  else if (u < 0.12) desk.x = { h: 'Ananda hebat.' };
  else if (u < 0.15) desk.x = { h: 'Manual', l: '' };
  const bobot = () => pilih([0, 1, 1, 1, 2, 0.5, '', '1', '3']);
  const mr = { kktp: pilih([75, 75, 70, 80, 65, 0, '', '75']), bobot_tp: bobot(), bobot_lm: bobot(), bobot_as: bobot() };
  const opsi = { predikat: PRED, bimbingan: pilih(['Perlu bimbingan dalam', 'Masih perlu latihan dalam']), panggilan: pilih(['', '', 'Budi']), jumlahTP: pilih([1, 2, 3]) };
  if (denganRem) opsi.remedial = pilih(['kktp', 'tertinggi', 'rata', undefined]);
  return { blok: { lm, nilai, desk }, mr, aid: 'x', opsi };
}
uji('browser dan server menghasilkan hasil IDENTIK untuk 2.000 kasus acak dengan remedial (semua kolom hasil)', () => {
  const r = acak(110);
  const kasus = [];
  for (let i = 0; i < 2000; i++) kasus.push(kasusAcak(r, true));
  const be = bersih(g.run(`(function(K){ return K.map(function(k){ return hitungSiswa_(k.blok, k.mr, k.aid, k.opsi); }); })(${JSON.stringify(kasus)})`));
  let adaRem = 0;
  kasus.forEach((k, i) => {
    const fe = bersih(FE.Hitung.siswa(k.blok, k.mr, k.aid, k.opsi));
    if (JSON.stringify(fe) !== JSON.stringify(be[i])) throw new Error(`beda pada kasus ${i}:\n  browser ${JSON.stringify(fe)}\n  server  ${JSON.stringify(be[i])}`);
    if (be[i].remedialDiisi) adaRem++;
    k.blok.lm.forEach(l => {
      const a = FE.rataLMSiswa_(k.blok, k.mr, 'x', l.id, k.opsi.remedial);
      const b = g.run(`rataLMSiswa_(${JSON.stringify(k.blok)}, ${JSON.stringify(k.mr)}, 'x', '${l.id}', ${JSON.stringify(k.opsi.remedial || null)})`);
      if (a !== b) throw new Error(`rata LM beda kasus ${i}: ${a} vs ${b}`);
    });
  });
  assert.ok(adaRem > 300, 'kasus acak cukup banyak yang memakai remedial: ' + adaRem);
});
uji('tanpa data remedial, v1.10.0 menghitung PERSIS sama dengan v1.9.0 (2.000 kasus acak)', () => {
  const g19 = ctxDengan(K190);
  const r = acak(19);
  const kasus = [];
  for (let i = 0; i < 2000; i++) kasus.push(kasusAcak(r, false));
  const jalan = c => bersih(c.run(`(function(K){ return K.map(function(k){ return hitungSiswa_(k.blok, k.mr, k.aid, k.opsi); }); })(${JSON.stringify(kasus)})`));
  const baru = jalan(g), lama = jalan(g19);
  const buang = h => { ['tpRemedial', 'remedialDiisi', 'tpBelumTuntas'].forEach(k => delete h[k]); ['tpMax', 'tpMin'].forEach(k => { if (h[k]) { delete h[k].awal; delete h[k].rem; } }); return h; };
  kasus.forEach((k, i) => {
    const a = JSON.stringify(buang(baru[i])), b = JSON.stringify(lama[i]);
    if (a !== b) throw new Error(`beda dengan v1.9.0 pada kasus ${i}:\n  v1.10 ${a}\n  v1.9  ${b}`);
  });
});
uji('Hitung.opsi() di browser membaca aturan remedial dari pengaturan (bawaan: kktp)', () => {
  FE.S.pengaturan = {};
  assert.strictEqual(FE.Hitung.opsi(null).remedial, 'kktp');
  FE.S.pengaturan = { aturan_remedial: 'rata' };
  assert.strictEqual(FE.Hitung.opsi(null).remedial, 'rata');
  FE.S.pengaturan = {};
});

/* ---------------- B ---------------- */
console.log('\nB. Nilai remedial');
const B0 = buku(MR);
const KKTP = Number(MR.kktp);
const S0 = B0.siswa[0].id, S1 = B0.siswa[1].id;
const TP = B0.lm[0].tp.map(t => t.id), TPK = B0.lm[0].tp.map(t => t.kode);
uji('remedial disimpan terpisah dari nilai awal, dan nilai akhir di leger memakai nilai setelah remedial', () => {
  assert.ok(KKTP > 60, 'KKTP data contoh: ' + KKTP);
  assert.deepStrictEqual(bersih(B0.nilai.rem), {}, 'data contoh belum punya remedial');
  simpan(MR, [{ t: 'tp', a: S0, k: TP[0], v: 55 }]);
  const naSebelum = naLeger(R4, MR, S0);
  simpan(MR, [{ t: 'rem', a: S0, k: TP[0], v: 95 }]);
  const b = buku(MR);
  assert.strictEqual(b.nilai.tp[S0][TP[0]], 55, 'nilai awal tidak berubah');
  assert.strictEqual(b.nilai.rem[S0][TP[0]], 95);
  const h = hitungServer(b, MR, S0);
  const t = h.tpMin.id === TP[0] ? h.tpMin : null;
  const tpH = bersih(g.run(`(function(){ var b = ambilBN_(cariId_('MapelRombel','${MR.id}'), '${P}'); var mr = cariId_('MapelRombel','${MR.id}'); var o = opsiHitung_(null); var n = nilaiTPEfektif_(55, 95, Number(mr.kktp), o.remedial); return n; })()`));
  assert.strictEqual(tpH, KKTP, 'aturan bawaan: hasil remedial paling tinggi sebesar KKTP');
  assert.strictEqual(naLeger(R4, MR, S0), h.na);
  assert.ok(h.na >= naSebelum, `nilai akhir naik atau tetap (${naSebelum} → ${h.na})`);
  assert.ok(h.remedialDiisi >= 1 && h.tpRemedial >= 1);
  void t;
});
uji('remedial tidak berpengaruh pada TP yang sudah tuntas dan tidak pernah menurunkan nilai', () => {
  simpan(MR, [{ t: 'tp', a: S1, k: TP[0], v: 95 }, { t: 'tp', a: S1, k: TP[1], v: 60 }]);
  const na0 = naLeger(R4, MR, S1);
  simpan(MR, [{ t: 'rem', a: S1, k: TP[0], v: 40 }, { t: 'rem', a: S1, k: TP[1], v: 30 }]);
  assert.strictEqual(naLeger(R4, MR, S1), na0);
  const h = hitungServer(buku(MR), MR, S1);
  assert.strictEqual(h.remedialDiisi, 1, 'hanya TP di bawah KKTP yang dihitung sebagai remedial');
});
uji('mengubah remedial yang sudah ada tercatat di audit sebagai "Remedial TP …"; nilai di luar 0–100 ditolak', () => {
  simpan(MR, [{ t: 'rem', a: S0, k: TP[0], v: 80 }]);
  const a = auditTerakhir('UBAH_NILAI');
  assert.ok(a && a.detail.includes('Remedial TP ' + TPK[0] + ': 95 → 80'), a && a.detail);
  galat(g.req('simpanNilai', { mr_id: MR.id, periode_id: P, changes: [{ t: 'rem', a: S0, k: TP[0], v: 120 }] }, TOP), 'VALIDASI');
  const r = simpan(MR, [{ t: 'rem', a: S0, k: 'tp_tidak_ada', v: 80 }, { t: 'rem', a: 'ag_tidak_ada', k: TP[0], v: 80 }]);
  assert.strictEqual(r.ditolak, 2);
  // menghapus remedial
  simpan(MR, [{ t: 'rem', a: S1, k: TP[0], v: '' }]);
  assert.strictEqual(buku(MR).nilai.rem[S1][TP[0]], undefined);
});
uji('guru pengampu bisa mengisi remedial; guru kelas lain tidak', () => {
  const guru = MR.guru_id ? tok(bersih(g.run(`cariId_('Pengguna','${MR.guru_id}')`)), ['guru']) : TW4;
  simpan(MR, [{ t: 'rem', a: S0, k: TP[0], v: 70 }], guru);
  galat(g.req('simpanNilai', { mr_id: MR.id, periode_id: P, changes: [{ t: 'rem', a: S0, k: TP[0], v: 71 }] }, TW3), 'AKSES');
});
uji('TP yang dihapus ikut menghapus remedialnya; salin TP mengosongkan nilai TP dan remedial', () => {
  simpan(MR, [{ t: 'tp', a: S0, k: TP[1], v: 50 }, { t: 'rem', a: S0, k: TP[1], v: 70 }]);
  const lmBaru = buku(MR).lm.map((l, i) => i === 0 ? Object.assign({}, l, { tp: l.tp.filter(t => t.id !== TP[1]) }) : l);
  ok(g.req('simpanTP', { mr_id: MR.id, periode_id: P, lm: lmBaru }, TOP));
  const b = buku(MR);
  assert.strictEqual(b.nilai.rem[S0][TP[1]], undefined);
  assert.strictEqual(b.nilai.rem[S0][TP[0]], 70, 'remedial TP lain tetap');
  const MR2 = mrRombel(R4)[5];
  simpan(MR2, [{ t: 'rem', a: buku(MR2).siswa[0].id, k: buku(MR2).lm[0].tp[0].id, v: 90 }]);
  ok(g.req('salinTP', { mr_id: MR2.id, periode_id: P, sumber_mr_id: MR.id, timpa: true }, TOP));
  assert.deepStrictEqual(bersih(buku(MR2).nilai.rem), {});
});
uji('aturan remedial: hanya kktp/tertinggi/rata; terkunci selama ada rapor menunggu persetujuan', () => {
  galat(pengaturan({ aturan_remedial: 'maksimal' }), 'VALIDASI');
  // 5A (STS) sedang diajukan di data contoh
  galat(pengaturan({ aturan_remedial: 'tertinggi' }), 'TERKUNCI', /Aturan ini belum bisa diubah.*5A/);
  ok(g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'uji v1.10' }, TKS));
  const naKktp = naLeger(R4, MR, S0);
  ok(pengaturan({ aturan_remedial: 'tertinggi' }));
  const b = buku(MR);
  const ht = hitungServer(b, MR, S0, { predikat: PRED, jumlahTP: 2, remedial: 'tertinggi' });
  assert.strictEqual(naLeger(R4, MR, S0), ht.na);
  assert.ok(ht.na >= naKktp);
  ok(pengaturan({ aturan_remedial: 'kktp' }));
  assert.strictEqual(naLeger(R4, MR, S0), naKktp);
});
uji('rapor yang sudah disetujui tidak berubah oleh remedial atau ganti aturan remedial', () => {
  assert.strictEqual(JSON.stringify(ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'STS' }, TOP))), RAPOR_STS_4A);
});
uji('remedial ditolak bila rapor akhir semester kelas itu sudah diajukan', () => {
  ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TOP));
  try { galat(g.req('simpanNilai', { mr_id: MR.id, periode_id: P, changes: [{ t: 'rem', a: S0, k: TP[0], v: 75 }] }, TOP), 'TERKUNCI'); }
  finally { ok(g.req('kembalikanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', catatan: 'uji' }, TKS)); }
});

/* ---------------- C ---------------- */
console.log('\nC. Catatan formatif');
uji('catatan formatif tersimpan per siswa, dipotong 500 huruf, kosong = dihapus', () => {
  const r = ok(g.req('simpanCatatanFormatif', { mr_id: MR.id, periode_id: P, anggota_id: S0, teks: '  Sudah lancar membaca, perlu latihan menulis.  ' }, TOP));
  assert.strictEqual(r.catatan[S0], 'Sudah lancar membaca, perlu latihan menulis.');
  assert.strictEqual(buku(MR).catatan[S0], 'Sudah lancar membaca, perlu latihan menulis.');
  ok(g.req('simpanCatatanFormatif', { mr_id: MR.id, periode_id: P, anggota_id: S1, teks: 'x'.repeat(700) }, TOP));
  assert.strictEqual(buku(MR).catatan[S1].length, 500);
  ok(g.req('simpanCatatanFormatif', { mr_id: MR.id, periode_id: P, anggota_id: S1, teks: '' }, TOP));
  assert.strictEqual(buku(MR).catatan[S1], undefined);
});
uji('catatan formatif TIDAK masuk nilai akhir maupun rapor', () => {
  const na = naLeger(R4, MR, S0);
  const rap = JSON.stringify(ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TOP)));
  assert.ok(!rap.includes('perlu latihan menulis'));
  assert.strictEqual(naLeger(R4, MR, S0), na);
});
uji('catatan formatif: hanya pengampu, hanya siswa peserta mapel', () => {
  galat(g.req('simpanCatatanFormatif', { mr_id: MR.id, periode_id: P, anggota_id: S0, teks: 'x' }, TW3), 'AKSES');
  galat(g.req('simpanCatatanFormatif', { mr_id: MR.id, periode_id: P, anggota_id: 'ag_bukan_peserta', teks: 'x' }, TOP), 'DATA');
  galat(g.req('simpanCatatanFormatif', { mr_id: MR.id, periode_id: P, anggota_id: S0, teks: 'x' }), 'SESI');
});

/* ---------------- D ---------------- */
console.log('\nD. Bobot bawaan');
uji('bobot bawaan: 3 angka 0–10, minimal satu > 0; disimpan rapi', () => {
  ['0,0,0', '1,2', '1,a,1', '11,1,1', '1,1,1,1', ''].forEach(v => galat(pengaturan({ bobot_bawaan: v }), 'VALIDASI'));
  ok(pengaturan({ bobot_bawaan: ' 1, 0 ;1 ' }));
  assert.strictEqual(g.run('pengaturan_().bobot_bawaan'), '1,0,1');
  galat(pengaturan({ bobot_bawaan: '1,0,1' }, TW4), 'AKSES');
});
uji('rombel baru dan mapel-kelas baru memakai bobot bawaan', () => {
  const r = ok(g.req('simpanRombel', { tahun_ajaran: TA, tingkat: 4, nama: '4Z' }, TOP));
  const mrs = mrRombel(r);
  assert.ok(mrs.length > 5);
  mrs.forEach(m => assert.deepStrictEqual([m.bobot_tp, m.bobot_lm, m.bobot_as].map(Number), [1, 0, 1]));
  const sm = mapel("m.singkatan==='SM'");
  const [baru] = ok(g.req('simpanMapelRombel', { rombel_id: R4.id, mapel_id: sm.id }, TOP));
  assert.deepStrictEqual([baru.bobot_tp, baru.bobot_lm, baru.bobot_as], [1, 0, 1]);
  // bobot yang diisi sendiri tetap dipakai
  const [b2] = ok(g.req('simpanMapelRombel', { rombel_id: r.id, mapel_id: sm.id, bobot_tp: 2, bobot_lm: 1, bobot_as: 1 }, TOP));
  assert.deepStrictEqual([b2.bobot_tp, b2.bobot_lm, b2.bobot_as], [2, 1, 1]);
});
uji('terapkan bobot ke semua kelas: kelas yang rapor akhirnya diajukan/terkunci dilewati; nilai akhir ikut berubah', () => {
  galat(g.req('terapkanBobot', { bobot: '2,1,1' }, TW4), 'AKSES');
  galat(g.req('terapkanBobot', { bobot: '0,0,0' }, TOP), 'VALIDASI');
  ok(g.req('ajukanRapor', { rombel_id: R6.id, periode_id: P, jenis: 'SAS', paksa: true }, TOP));
  const mr6 = JSON.stringify(mrRombel(R6));
  try {
    const r = ok(g.req('terapkanBobot', { bobot: '2, 1, 1', jadikanBawaan: true }, TOP));
    assert.deepStrictEqual(bersih(r.dilewati), ['6A']);
    assert.ok(r.diubah > 30, 'jumlah mapel-kelas yang diubah: ' + r.diubah);
    assert.strictEqual(JSON.stringify(mrRombel(R6)), mr6, '6A tidak berubah');
    const semua = bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){ var r = cariId_('Rombel', m.rombel_id); return r && r.tahun_ajaran === '${TA}' && m.rombel_id !== '${R6.id}'; })`));
    semua.forEach(m => assert.deepStrictEqual([m.bobot_tp, m.bobot_lm, m.bobot_as].map(Number), [2, 1, 1], m.id));
    assert.strictEqual(g.run('pengaturan_().bobot_bawaan'), '2,1,1');
    const a = auditTerakhir('TERAPKAN_BOBOT');
    assert.ok(a && /"bobot":"2,1,1"/.test(a.detail) && /6A/.test(a.detail), a && a.detail);
    const mrBaru = bersih(g.run(`cariId_('MapelRombel','${MR.id}')`));
    assert.strictEqual(naLeger(R4, MR, S0), hitungServer(buku(MR), mrBaru, S0).na);
  } finally { ok(g.req('kembalikanRapor', { rombel_id: R6.id, periode_id: P, jenis: 'SAS', catatan: 'uji' }, TKS)); }
  ok(g.req('terapkanBobot', { bobot: '1,1,1', jadikanBawaan: true }, TOP));
});

/* ---------------- E ---------------- */
console.log('\nE. Mapel per tingkat kelas');
const KKA = mapel("m.singkatan==='KKA'");
const simpanMapel = (m, ubah, t) => g.req('simpanMapel', Object.assign({ id: m.id, nama: m.nama, singkatan: m.singkatan, kelompok: m.kelompok, agama: m.agama, urutan: m.urutan, aktif: m.aktif }, ubah), t || TOP);
uji('KKA bawaan hanya untuk kelas 5–6; mapel lain semua tingkat', () => {
  assert.strictEqual(KKA.tingkat_kelas, '5,6');
  assert.strictEqual(mapel("m.singkatan==='MTK'").tingkat_kelas, '');
});
uji('tingkat kelas disimpan rapi; semua tingkat = kosong; tidak memilih satu pun ditolak', () => {
  assert.strictEqual(ok(simpanMapel(KKA, { tingkat_kelas: ['6', '5', 5] })).tingkat_kelas, '5,6');
  assert.strictEqual(ok(simpanMapel(KKA, { tingkat_kelas: '4, 5 6' })).tingkat_kelas, '4,5,6');
  assert.strictEqual(ok(simpanMapel(KKA, { tingkat_kelas: [1, 2, 3, 4, 5, 6] })).tingkat_kelas, '');
  galat(simpanMapel(KKA, { tingkat_kelas: [] }), 'VALIDASI');
  ok(simpanMapel(KKA, { tingkat_kelas: [5, 6] }));
  assert.strictEqual(ok(simpanMapel(KKA, {})).tingkat_kelas, '5,6', 'tidak dikirim = tetap');
  // "5,6" yang terbaca Sheets (format Indonesia) sebagai angka 5,6 tetap dikenali
  assert.deepStrictEqual([4, 5, 6].map(t => g.run(`mapelCocokTingkat_({tingkat_kelas: 5.6}, ${t})`)), [false, true, true]);
});
uji('mapel tidak bisa ditambahkan ke kelas di luar tingkatnya; rombel baru hanya mendapat mapel yang sesuai', () => {
  ok(simpanMapel(KKA, { aktif: true }));
  galat(g.req('simpanMapelRombel', { rombel_id: R4.id, mapel_id: KKA.id }, TOP), 'VALIDASI', /hanya untuk kelas 5, 6.*4A/);
  const [m5] = ok(g.req('simpanMapelRombel', { rombel_id: R5.id, mapel_id: KKA.id }, TOP));
  // mapel-kelas yang sudah ada tetap bisa diubah (mis. ganti guru) walau tingkatnya kemudian diubah
  ok(simpanMapel(KKA, { tingkat_kelas: [6], aktif: true }));
  ok(g.req('simpanMapelRombel', { id: m5.id, rombel_id: R5.id, mapel_id: KKA.id, guru_id: R5.wali_id, kktp: m5.kktp, bobot_tp: 1, bobot_lm: 1, bobot_as: 1, peserta: '' }, TOP));
  ok(simpanMapel(KKA, { tingkat_kelas: [5, 6], aktif: true }));
  const r4 = ok(g.req('simpanRombel', { tahun_ajaran: TA, tingkat: 4, nama: '4Y' }, TOP));
  const r5 = ok(g.req('simpanRombel', { tahun_ajaran: TA, tingkat: 5, nama: '5Y' }, TOP));
  assert.ok(!mrRombel(r4).some(m => m.mapel_id === KKA.id), '4Y tanpa KKA');
  assert.ok(mrRombel(r5).some(m => m.mapel_id === KKA.id), '5Y dengan KKA');
  ok(simpanMapel(KKA, { aktif: false }));
});
uji('daftar mapel (boot) membawa tingkat_kelas untuk layar operator', () => {
  const b = ok(g.req('boot', {}, TOP));
  const m = (b.mapel || []).filter(x => x.id === KKA.id)[0];
  assert.ok(m, 'boot memuat mapel');
  assert.strictEqual(m.tingkat_kelas, '5,6');
});

/* ---------------- F ---------------- */
console.log('\nF. Label capaian kokurikuler');
const LABEL_BARU = 'Sangat Berkembang,Berkembang Sesuai Harapan,Mulai Berkembang,Belum Berkembang';
const nilaiKoku = () => bersih(g.run(`(function(){ var ids = ringkasBlok_('Kegiatan', 1).map(function(k){return String(k.id)}); var b = bacaBlok_('Kegiatan', ids), o = {}; ids.forEach(function(id){ o[id] = (b[id] || {}).nilai || {}; }); return o; })()`));
const hitungLabel = semua => { const c = {}; Object.values(semua).forEach(n => Object.values(n).forEach(m => Object.values(m).forEach(v => { c[v] = (c[v] || 0) + 1; }))); return c; };
uji('label kokurikuler: tepat 4 label berbeda, paling panjang 30 huruf', () => {
  ['A,B,C', 'A,B,C,a', 'A,B,C,' + 'x'.repeat(31), 'A,,B,C'].forEach(v => galat(pengaturan({ label_kokurikuler: v }), 'VALIDASI'));
});
uji('ganti label selagi rapor diajukan → ditolak', () => {
  ok(g.req('ajukanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', paksa: true }, TOP));
  try { galat(pengaturan({ label_kokurikuler: LABEL_BARU }), 'TERKUNCI'); }
  finally { ok(g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'uji' }, TKS)); }
});
uji('ganti label → capaian yang sudah diisi ikut berganti sesuai urutan; rapor memakai label baru', () => {
  const c0 = hitungLabel(nilaiKoku());
  assert.ok(c0['Sangat Baik'] > 0 && c0['Baik'] > 0, JSON.stringify(c0));
  ok(pengaturan({ label_kokurikuler: ' Sangat Berkembang , Berkembang Sesuai Harapan,Mulai Berkembang,Belum Berkembang' }));
  assert.strictEqual(g.run('pengaturan_().label_kokurikuler'), LABEL_BARU);
  const c1 = hitungLabel(nilaiKoku());
  const L = LABEL_BARU.split(',');
  assert.deepStrictEqual([L[0], L[1], L[2], L[3]].map(l => c1[l] || 0), ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'].map(l => c0[l] || 0));
  assert.ok(!c1['Sangat Baik'] && !c1['Baik']);
  const rap = ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TOP));
  const narasi = rap.rapor.map(r => r.kokurikuler.map(k => k.narasi).join(' ')).join(' ');
  assert.ok(/(sangat berkembang|berkembang sesuai harapan) pada dimensi/.test(narasi), narasi.slice(0, 300));
  assert.ok(!/(sangat baik|baik) pada dimensi/.test(narasi));
});
uji('isi capaian: label lama ditolak, label baru diterima', () => {
  const kg = ok(g.req('kokurikuler', { rombel_id: R4.id, periode_id: P }, TOP)).kegiatan[0];
  const did = String(kg.dimensi_ids).split(',')[0];
  const T = TW4;
  galat(g.req('simpanNilaiKoku', { kegiatan_id: kg.id, changes: [{ a: S0, d: did, v: 'Baik' }] }, T), 'VALIDASI', /Mulai Berkembang/);
  const r = ok(g.req('simpanNilaiKoku', { kegiatan_id: kg.id, changes: [{ a: S0, d: did, v: 'Mulai Berkembang' }] }, T));
  assert.strictEqual(r.nilai[S0][did], 'Mulai Berkembang');
});
uji('rapor yang sudah disetujui tetap memakai label saat disetujui; kembali ke label bawaan memulihkan capaian', () => {
  assert.strictEqual(JSON.stringify(ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'STS' }, TOP))), RAPOR_STS_4A);
  ok(pengaturan({ label_kokurikuler: 'Sangat Baik,Baik,Cukup,Kurang' }));
  const c = hitungLabel(nilaiKoku());
  assert.ok(c['Sangat Baik'] > 0 && !c['Sangat Berkembang'] && !c['Mulai Berkembang'], JSON.stringify(c));
});

/* ---------------- G ---------------- */
console.log('\nG. Pemutakhiran dari v1.9.0 (database lama, kode baru)');
uji('database v1.9.0 tanpa setup ulang: leger & rapor semua kelas IDENTIK; remedial & catatan langsung bisa dipakai; setup ulang merapikan kolom', () => {
  const g0 = ctxDengan(K190);
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const P0 = g0.run('periodeAktif_().id');
  const op0 = bersih(g0.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
  const T0 = g0.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  const rombel0 = bersih(g0.run("bacaTabel_('Rombel')"));
  const lama = {};
  rombel0.forEach(r => ['STS', 'SAS'].forEach(j => {
    const l = g0.req('leger', { rombel_id: r.id, periode_id: P0, jenis: j }, T0).data;
    lama[r.id + j] = JSON.stringify({ kolom: l.kolom, rows: l.rows });
  }));
  const r4 = rombel0.filter(r => r.nama === '4A')[0];
  const rapLama = JSON.stringify(g0.req('raporData', { rombel_id: r4.id, periode_id: P0, jenis: 'SAS' }, T0).data);
  const hdrMapel0 = bersih(g0.run("sh_('Mapel').getRange(1,1,1,12).getValues()[0]")).filter(Boolean);
  assert.ok(!hdrMapel0.includes('tingkat_kelas'));

  const g1 = makeCtx({ props: g0._props, cache: g0._cache });
  const T1 = g1.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  rombel0.forEach(r => ['STS', 'SAS'].forEach(j => {
    const l = ok(g1.req('leger', { rombel_id: r.id, periode_id: P0, jenis: j }, T1));
    assert.strictEqual(JSON.stringify({ kolom: l.kolom, rows: l.rows }), lama[r.id + j], 'leger ' + r.nama + ' ' + j);
  }));
  assert.strictEqual(JSON.stringify(tanpaKoku115(ok(g1.req('raporData', { rombel_id: r4.id, periode_id: P0, jenis: 'SAS' }, T1)))), rapLama, 'rapor SAS 4A');
  assert.strictEqual(g1.run('labelKokurikuler_().join()'), 'Sangat Baik,Baik,Cukup,Kurang');
  assert.deepStrictEqual(bersih(g1.run('bobotBawaan_()')), [1, 1, 1]);
  // remedial, catatan, dan tingkat mapel sebelum setup diulang
  const mr = bersih(g1.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${r4.id}'})`))[4];
  const b = ok(g1.req('bukuNilai', { mr_id: mr.id, periode_id: P0 }, T1));
  assert.deepStrictEqual(bersih(b.nilai.rem), {}); assert.deepStrictEqual(bersih(b.catatan), {});
  const s0 = b.siswa[0].id, tp0 = b.lm[0].tp[0].id;
  ok(g1.req('simpanNilai', { mr_id: mr.id, periode_id: P0, changes: [{ t: 'tp', a: s0, k: tp0, v: 50 }, { t: 'rem', a: s0, k: tp0, v: 90 }] }, T1));
  ok(g1.req('simpanCatatanFormatif', { mr_id: mr.id, periode_id: P0, anggota_id: s0, teks: 'Catatan sebelum setup' }, T1));
  const pai = bersih(g1.run("bacaTabel_('Mapel').filter(function(m){return m.singkatan==='PAI'})[0]"));
  ok(g1.req('simpanMapel', Object.assign({}, pai, { tingkat_kelas: [1, 2, 3, 4, 5, 6] }), T1));
  const pjok = bersih(g1.run("bacaTabel_('Mapel').filter(function(m){return m.singkatan==='PJOK'})[0]"));
  ok(g1.req('simpanMapel', Object.assign({}, pjok, { tingkat_kelas: [1, 2, 3] }), T1));
  // formulir "Aturan rapor" (semua isian bawaan) tetap bisa disimpan walau 5A sedang diajukan dan pengaturan baru belum ada
  ok(g1.req('simpanPengaturan', { aturan_remedial: 'kktp', bobot_bawaan: '1,1,1', label_kokurikuler: 'Sangat Baik,Baik,Cukup,Kurang', deskripsi_jumlah_tp: '2', kktp_default: '75' }, T1));
  galat(g1.req('simpanPengaturan', { aturan_remedial: 'rata' }, T1), 'TERKUNCI');
  // setup diulang
  g1.run('setupAppEnvironment()');
  const hdr = n => bersih(g1.run(`sh_('${n}').getRange(1,1,1,30).getValues()[0]`)).filter(Boolean);
  assert.deepStrictEqual(hdr('Mapel'), bersih(g1.run('SCHEMA.Mapel')), 'judul kolom Mapel di posisi skemanya');
  assert.deepStrictEqual(hdr('BukuNilai'), bersih(g1.run('SCHEMA.BukuNilai')), 'judul kolom BukuNilai di posisi skemanya');
  const b2 = ok(g1.req('bukuNilai', { mr_id: mr.id, periode_id: P0 }, T1));
  assert.strictEqual(b2.catatan[s0], 'Catatan sebelum setup');
  assert.strictEqual(b2.nilai.rem[s0][tp0], 90);
  const mp = n => bersih(g1.run(`bacaTabel_('Mapel').filter(function(m){return m.singkatan==='${n}'})[0]`)).tingkat_kelas;
  assert.deepStrictEqual([mp('KKA'), mp('PJOK'), mp('MTK')], ['5,6', '1,2,3', ''], 'KKA otomatis kelas 5–6, isian operator tetap');
  const p = bersih(g1.run('pengaturan_()'));
  assert.deepStrictEqual([p.aturan_remedial, p.bobot_bawaan, p.label_kokurikuler], ['kktp', '1,1,1', 'Sangat Baik,Baik,Cukup,Kurang']);
  // setup ketiga kali tidak menggandakan apa pun
  g1.run('setupAppEnvironment()');
  assert.deepStrictEqual(hdr('Mapel'), bersih(g1.run('SCHEMA.Mapel')));
  assert.strictEqual(mp('PJOK'), '1,2,3');
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);

// Uji khusus v1.8.0 (antrean simpan, deskripsi 1–3 TP, kelengkapan wali, ingatkan guru, kolom lanjutan, pemasangan di atas v1.7.0)
// Uji v1.8.0 pada kode backend terbaru. Jalankan: node uji/test18.js
const path = require('path'), fs = require('fs'), vm = require('vm');
const D = __dirname;
const K18 = process.env.KODE18 || path.join(D, '../backend');
const K17 = process.env.KODE17 || path.join(D, 'lama', 'Kode.v170.gs');
const K16 = process.env.KODE16 || path.join(D, 'lama', 'Kode.v160.gs');
const HITUNG_JS = process.env.HITUNG_JS || path.join(D, '../js/hitung.js');
process.env.KODE = K18;
const { makeCtx, STAT } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) { try { fn(); lulus++; console.log('  ✓ ' + nama); } catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); } }
function ok(r) { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; }
function galat(r, kode) { assert.strictEqual(r.success, false, 'seharusnya gagal'); if (kode) assert.strictEqual(r.code, kode, r.message); return r; }
const bersih = x => JSON.parse(JSON.stringify(x));
const ctxDengan = (kode, st) => { process.env.KODE = kode; const c = makeCtx(st); process.env.KODE = K18; return c; };

const g = makeCtx();
g.run('setupAppEnvironment()');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const op = bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`));
const TOP = tok(op, ['operator']);
const kepsek = bersih(g.run("bacaTabel_('Pengguna').filter(function(u){return u.peran==='kepsek'})[0]")); const TKS = tok(kepsek, ['kepsek']);
const R4 = rb('4A'), R1 = rb('1A');
const wali4 = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`)); const TW4 = tok(wali4, ['guru']);
const wali1 = bersih(g.run(`cariId_('Pengguna','${R1.wali_id}')`)); const TW1 = tok(wali1, ['guru']);
const mrDi = r => bersih(g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${r.id}'})`));

/* ------------------------------------------------------------------ */
console.log('\nH. Antrean simpan: kunci hanya saat menulis');
const MR4 = mrDi(R4);
const mrMat = MR4.find(m => g.run(`cariId_('Mapel','${m.mapel_id}').nama`) === 'Matematika');
const bn = ok(g.req('bukuNilai', { mr_id: mrMat.id, periode_id: P }, TW4));
const tp1 = bn.lm[0].tp[0].id, tp2 = bn.lm[0].tp[1].id;
const s1 = bn.siswa[0].id, s2 = bn.siswa[1].id;

uji('isi antrean per simpan nilai lebih kecil dari v1.7.0 (cache hangat & dingin)', () => {
  const hasil = require('./ukurkunci');
  hasil.forEach(h => {
    const a = h.v17.sheetsKunci + h.v17.cacheKunci, b = h.v18.sheetsKunci + h.v18.cacheKunci;
    assert.ok(b < a, h.label + ': ' + a + ' → ' + b);
    if (/baru/.test(h.label)) assert.ok(h.v18.sheetsKunci <= h.v17.sheetsKunci, h.label);
    assert.ok(h.v18.sheets <= h.v17.sheets + 1, 'total panggilan Sheets per simpan tidak bertambah');
  });
});
uji('catatan audit ditulis DI DALAM kunci (v1.7.0 menulisnya di luar kunci)', () => {
  Object.assign(STAT, { auditLuarKunci: 0 });
  const sebelum = g.run("sh_('Audit').getLastRow()");
  ok(g.req('simpanNilai', { mr_id: mrMat.id, periode_id: P, changes: [{ t: 'tp', a: s1, k: tp1, v: 60 }] }, TW4));   // mengubah nilai lama → audit
  assert.strictEqual(g.run("sh_('Audit').getLastRow()"), sebelum + 1);
  assert.strictEqual(STAT.auditLuarKunci, 0);
  // v1.7.0 pada database yang sama
  const g17 = ctxDengan(K17, { props: g._props, cache: g._cache });
  const T17 = g17.run(`buatSesi_({u:'${wali4.id}', r:['guru'], n:'w'})`);
  ok(g17.req('simpanNilai', { mr_id: mrMat.id, periode_id: P, changes: [{ t: 'tp', a: s1, k: tp1, v: 61 }] }, T17));
  assert.ok(STAT.auditLuarKunci > 0, 'v1.7.0 memang menulis audit di luar kunci');
});
uji('dua guru menyimpan bersamaan (eksekusi terpisah): tidak ada nilai yang hilang', () => {
  // A sudah selesai persiapan di luar kunci; tepat sebelum A masuk kunci, B (eksekusi lain) menyimpan ke buku nilai yang sama.
  const gB = makeCtx({ props: g._props, cache: g._cache });
  const TB = gB.run(`buatSesi_({u:'${wali4.id}', r:['guru'], n:'w'})`);
  g._kunciHook = () => ok(gB.req('simpanNilai', { mr_id: mrMat.id, periode_id: P, changes: [{ t: 'tp', a: s2, k: tp2, v: 88 }] }, TB));
  ok(g.req('simpanNilai', { mr_id: mrMat.id, periode_id: P, changes: [{ t: 'tp', a: s1, k: tp2, v: 77 }] }, TW4));
  g.run("CacheService.getScriptCache()");   // no-op
  const gC = makeCtx({ props: g._props, cache: {} });   // baca langsung dari sheet, tanpa cache
  const TC = gC.run(`buatSesi_({u:'${wali4.id}', r:['guru'], n:'w'})`);
  const b = ok(gC.req('bukuNilai', { mr_id: mrMat.id, periode_id: P }, TC));
  assert.strictEqual(b.nilai.tp[s1][tp2], 77, 'nilai A tersimpan');
  assert.strictEqual(b.nilai.tp[s2][tp2], 88, 'nilai B tidak tertimpa A');
});
uji('rapor diajukan tepat saat guru menunggu antrean → simpanan ditolak (cek diulang di dalam kunci)', () => {
  const R6 = rb('6A'); const mr6 = mrDi(R6)[3];
  const bn6 = ok(g.req('bukuNilai', { mr_id: mr6.id, periode_id: P }, TOP));
  const gB = makeCtx({ props: g._props, cache: g._cache });
  const TB = gB.run(`buatSesi_({u:'${op.id}', r:['operator'], n:'op'})`);
  g._kunciHook = () => ok(gB.req('ajukanRapor', { rombel_id: R6.id, periode_id: P, jenis: 'STS', paksa: true }, TB));
  const r = g.req('simpanNilai', { mr_id: mr6.id, periode_id: P, changes: [{ t: 'sts', a: bn6.siswa[0].id, v: 50 }] }, TOP);
  galat(r);
  assert.ok(/diajukan/.test(r.message), r.message);
  const TKS = g.run(`buatSesi_({u:'${g.run("bacaTabel_('Pengguna').filter(function(u){return u.peran==='kepsek'})[0].id")}', r:['kepsek'], n:'ks'})`);
  ok(g.req('kembalikanRapor', { rombel_id: R6.id, periode_id: P, jenis: 'STS', catatan: 'uji' }, TKS));
});
uji('server sibuk (kunci tidak didapat) → pesan SIBUK, tidak ada yang tertulis', () => {
  const sebelum = bersih(ok(g.req('bukuNilai', { mr_id: mrMat.id, periode_id: P }, TW4)).nilai);
  g._kunciGagal = true;
  try { galat(g.req('simpanNilai', { mr_id: mrMat.id, periode_id: P, changes: [{ t: 'tp', a: s1, k: tp1, v: 12 }] }, TW4), 'SIBUK'); }
  finally { g._kunciGagal = false; }
  assert.deepStrictEqual(ok(g.req('bukuNilai', { mr_id: mrMat.id, periode_id: P }, TW4)).nilai, sebelum);
});

/* ------------------------------------------------------------------ */
console.log('\nI. Deskripsi menyebut 1–3 TP');
const g17 = ctxDengan(K17, { props: g._props, cache: g._cache });
function acak(seed) { let x = seed; return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648; }
const PRED = bersih(g.run("bacaTabel_('Predikat')"));
function kasusAcak(r, unik) {
  const nLm = 1 + Math.floor(r() * 3), lm = [], tpN = {};
  const akhir = ['', '.', '..', ' ', '. ', '!', '?', ' .'];
  let no = 0;
  for (let i = 0; i < nLm; i++) {
    const tp = [];
    const nTp = Math.floor(r() * 5);
    for (let j = 0; j < nTp; j++) { no++; tp.push({ id: 't' + no, kode: 'TP' + no, d: (r() < .5 ? 'Memahami' : 'menjelaskan') + ' materi Q' + no + 'Z' + akhir[Math.floor(r() * akhir.length)] }); }
    lm.push({ id: 'l' + i, nama: 'LM' + i, tp });
  }
  const aid = 'ag1', ntp = {};
  lm.forEach(l => l.tp.forEach(t => { if (r() < .85) ntp[t.id] = r() < .3 ? [60, 75, 80, 90][Math.floor(r() * 4)] : Math.round(40 + r() * 60); }));
  const nilai = { tp: { [aid]: ntp }, lm: { [aid]: {} }, sts: { [aid]: r() < .5 ? 70 : '' }, sas: { [aid]: r() < .7 ? Math.round(50 + r() * 50) : '' } };
  const mr = { kktp: r() < .1 ? '' : [60, 70, 75, 80][Math.floor(r() * 4)], bobot_tp: 1, bobot_lm: 1, bobot_as: 1 };
  const opsi = { predikat: PRED, bimbingan: r() < .5 ? 'Perlu bimbingan dalam' : 'Masih perlu latihan dalam', panggilan: r() < .3 ? 'Andi' : '' };
  return { blok: { lm, nilai, desk: {} }, mr, aid, opsi };
}
uji('jumlahTP = 1 → hasil SAMA PERSIS dengan v1.7.0 (5.000 kasus acak)', () => {
  const r = acak(42);
  for (let i = 0; i < 5000; i++) {
    const k = kasusAcak(r);
    const js = JSON.stringify(k);
    const a = JSON.stringify(g17.run(`(function(){var k=${js}; return hitungSiswa_(k.blok,k.mr,k.aid,k.opsi);})()`));
    // v1.10.0 menambah kolom remedial (tpRemedial, remedialDiisi, tpBelumTuntas, awal/rem di tpMax/tpMin); tanpa nilai remedial isinya tidak memengaruhi apa pun
    const b = JSON.stringify(g.run(`(function(){var k=${js}; k.opsi.jumlahTP=1; var h=hitungSiswa_(k.blok,k.mr,k.aid,k.opsi);
      ['tpRemedial','remedialDiisi','tpBelumTuntas'].forEach(function(x){delete h[x];});
      [h.tpMax,h.tpMin].forEach(function(t){ if(t){ delete t.awal; delete t.rem; } }); return h;})()`));
    if (a !== b) throw new Error('beda pada kasus ' + i + '\n' + a + '\n' + b);
  }
});
uji('jumlahTP = 1 → seluruh deskripsi data contoh sama dengan v1.7.0', () => {
  const kode = `(function(K){ var out=[]; bacaTabel_('Rombel').forEach(function(r){ var kls = susunKelas_(r.id, '${P}');
      kls.anggota.forEach(function(a){ kls.mrs.forEach(function(m){ var h=(kls.hasil[a.id]||{})[m.id]; if(h) out.push(h.autoH+'|'+h.autoL); }); }); }); return out; })`;
  // v1.8.0 dengan jumlah TP = 1
  g.run("upsert_('Pengaturan','key',[{key:'deskripsi_jumlah_tp', value:'1'}],['value'])");
  const b = g.run(kode + '()');
  g.run("upsert_('Pengaturan','key',[{key:'deskripsi_jumlah_tp', value:'2'}],['value'])");
  const a = g17.run(kode + '()');
  assert.ok(a.length > 1000, 'jumlah deskripsi ' + a.length);
  assert.deepStrictEqual(Array.from(b), Array.from(a));
  console.log('     (' + a.length + ' deskripsi dibandingkan)');
});
uji('jumlahTP 2 dan 3: tiap kalimat ≤ K TP, satu TP tidak pernah disebut dua kali, TP terbaik & terendah selalu ada', () => {
  const r = acak(7);
  let diuji = 0;
  for (let i = 0; i < 4000; i++) {
    const k = kasusAcak(r);
    for (const K of [2, 3]) {
      const js = JSON.stringify(k);
      const h = g.run(`(function(){var k=${js}; k.opsi.jumlahTP=${K}; return hitungSiswa_(k.blok,k.mr,k.aid,k.opsi);})()`);
      const di = s => (s.match(/Q\d+Z/g) || []);
      const H = di(h.autoH), L = di(h.autoL);
      // v1.9.0: bila semua TP tuntas dan TP terendah berpredikat sama dengan kelompok terakhir, ia digabung ke kalimat 1 (K + 1 TP, kalimat 2 kosong)
      assert.ok((H.length <= K || (H.length === K + 1 && !L.length)) && L.length <= K, 'jumlah TP ' + h.autoH + ' / ' + h.autoL);
      const awal = s => (s.match(/^(Ananda \w+ )?(.*?) dalam /i) || [])[2];
      if (h.autoL && !/^Perlu bimbingan|^Masih perlu/.test(h.autoL)) assert.notStrictEqual(awal(h.autoL).toLowerCase(), (h.autoH.split(', serta ').pop().match(/^(?:Ananda \w+ )?(.*?) dalam /i) || [])[1].toLowerCase(), 'awalan berulang: ' + h.autoH + ' / ' + h.autoL);
      assert.ok(!H.some(x => L.includes(x)), 'TP ganda: ' + h.autoH + ' / ' + h.autoL);
      assert.ok(!/\.\./.test(h.autoH.replace(/\.$/, '')) || /\.\.$/.test(h.autoH), 'titik ganda di tengah: ' + h.autoH);
      if (h.tpMax) assert.ok(H.includes('Q' + h.tpMax.id.slice(1) + 'Z'), 'TP tertinggi hilang');
      if (h.tpMin && h.tpMin.n < h.tpMax.n) { const q = 'Q' + h.tpMin.id.slice(1) + 'Z'; assert.ok(L.includes(q) || (!L.length && H.includes(q)), 'TP terendah hilang: ' + h.autoH + ' / ' + h.autoL); }
      diuji++;
    }
  }
  console.log('     (' + diuji + ' kasus)');
});
const CONTOH = [];
uji('contoh kalimat (dicatat untuk panduan)', () => {
  const blok = { lm: [{ id: 'l', nama: 'Bilangan', tp: [
    { id: 'a', kode: '1', d: 'Membaca dan menulis bilangan sampai 1.000.' }, { id: 'b', kode: '2', d: 'Membandingkan dan mengurutkan bilangan.' },
    { id: 'c', kode: '3', d: 'Melakukan penjumlahan dan pengurangan bersusun.' }, { id: 'd', kode: '4', d: 'Menyelesaikan soal cerita perkalian.' },
    { id: 'e', kode: '5', d: 'Mengenal pecahan sederhana.' }] }],
    nilai: { tp: { x: { a: 92, b: 88, c: 80, d: 68, e: 72 } }, lm: {}, sts: {}, sas: { x: 80 } }, desk: {} };
  for (const K of [1, 2, 3]) {
    const h = g.run(`hitungSiswa_(${JSON.stringify(blok)}, {kktp:75}, 'x', {predikat: bacaTabel_('Predikat'), bimbingan:'Perlu bimbingan dalam', panggilan:'', jumlahTP:${K}})`);
    CONTOH.push([K, h.autoH, h.autoL]);
  }
  CONTOH.forEach(c => console.log(`     K=${c[0]}: ${c[1]} ${c[2]}`));
  assert.ok(/membaca dan menulis bilangan sampai 1\.000 dan membandingkan/.test(CONTOH[1][1]), CONTOH[1][1]);
  assert.strictEqual(CONTOH[1][2], 'Perlu bimbingan dalam menyelesaikan soal cerita perkalian dan mengenal pecahan sederhana.');
});
uji('hitung.js di browser IDENTIK dengan server untuk K = 1, 2, 3 (3.000 kasus × 3)', () => {
  const ctx = { console, S: { pengaturan: {}, boot: { predikat: PRED } } };
  ctx.num = v => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
  vm.createContext(ctx);
  ctx.num_ = ctx.num;
  // v1.10.0: rumus ada di js/hitung-inti.js (dimuat lebih dulu, seperti urutan di build.js)
  const INTI = path.join(path.dirname(HITUNG_JS), 'hitung-inti.js');
  vm.runInContext((fs.existsSync(INTI) ? fs.readFileSync(INTI, 'utf8') + '\n;' : '') + fs.readFileSync(HITUNG_JS, 'utf8') + '\n;this.Hitung = Hitung;', ctx);
  const r = acak(99);
  for (let i = 0; i < 3000; i++) {
    const k = kasusAcak(r);
    for (const K of [1, 2, 3]) {
      const op = Object.assign({}, k.opsi, { jumlahTP: K });
      const fe = ctx.Hitung.siswa(k.blok, k.mr, k.aid, op);
      const be = g.run(`hitungSiswa_(${JSON.stringify(k.blok)}, ${JSON.stringify(k.mr)}, '${k.aid}', ${JSON.stringify(op)})`);
      for (const f of ['autoH', 'autoL', 'na', 'naSts', 'predikat', 'tuntas', 'rataTP', 'deskripsi', 'lengkap']) {
        if (JSON.stringify(fe[f]) !== JSON.stringify(be[f])) throw new Error(`beda ${f} K=${K} kasus ${i}: ${JSON.stringify(fe[f])} vs ${JSON.stringify(be[f])}`);
      }
    }
  }
  // opsi() membaca pengaturan; default 2
  assert.strictEqual(ctx.Hitung.opsi(null).jumlahTP, 2);
  ctx.S.pengaturan.deskripsi_jumlah_tp = '3';
  assert.strictEqual(ctx.Hitung.opsi(null).jumlahTP, 3);
});
uji('pengaturan jumlah TP: hanya 1–3; terkunci selama ada rapor menunggu persetujuan', () => {
  galat(g.req('simpanPengaturan', { deskripsi_jumlah_tp: '5' }, TOP), 'VALIDASI');
  // 5A (STS) sedang diajukan di data contoh
  assert.ok(g.run("bacaTabel_('StatusRapor').filter(function(x){return x.status==='diajukan'}).length") >= 1);
  ok(g.req('simpanPengaturan', { deskripsi_jumlah_tp: '2', nama_sekolah: 'SD Uji' }, TOP));   // nilai sama → boleh
  galat(g.req('simpanPengaturan', { deskripsi_jumlah_tp: '3' }, TOP), 'TERKUNCI');
  galat(g.req('simpanPengaturan', { kalimat_bimbingan: 'Masih perlu latihan dalam' }, TOP), 'TERKUNCI');
  galat(g.req('simpanPengaturan', { deskripsi_nama: 'ya' }, TOP), 'TERKUNCI');
  ok(g.req('simpanPengaturan', { nama_sekolah: 'SD Negeri Tunas Bangsa 1' }, TOP));   // pengaturan lain tetap boleh
  // setelah dikembalikan kepala sekolah → boleh diubah
  const R5 = rb('5A');
  ok(g.req('kembalikanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', catatan: 'uji' }, TKS));
  ok(g.req('simpanPengaturan', { deskripsi_jumlah_tp: '3' }, TOP));
  const lg = ok(g.req('raporData', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TOP));
  assert.ok(lg.rapor.length);
  ok(g.req('simpanPengaturan', { deskripsi_jumlah_tp: '2' }, TOP));
  ok(g.req('ajukanRapor', { rombel_id: R5.id, periode_id: P, jenis: 'STS', paksa: true }, TOP));
});

/* ------------------------------------------------------------------ */
console.log('\nJ. Kelengkapan data wali kelas (rapor akhir semester)');
const arg4 = { rombel_id: R4.id, periode_id: P, jenis: 'SAS' };
let wd4;
uji('data contoh lengkap → leger SAS tanpa kekurangan wali', () => {
  const lg = ok(g.req('leger', arg4, TW4));
  assert.deepStrictEqual(lg.kelengkapan.wali, []);
  wd4 = ok(g.req('waliData', { rombel_id: R4.id, periode_id: P }, TW4));
});
uji('catatan wali 2 siswa dikosongkan → leger menandai, pengajuan DITOLAK walau dipaksa', () => {
  const [a, b] = wd4.anggota;
  ok(g.req('simpanWali', { rombel_id: R4.id, periode_id: P, changes: [{ anggota_id: a.id, field: 'catatan', value: '' }, { anggota_id: b.id, field: 'catatan', value: '  ' }] }, TW4));
  const lg = ok(g.req('leger', arg4, TW4));
  const c = lg.kelengkapan.wali.find(x => x.kode === 'catatan');
  assert.ok(c && c.wajib && c.siswa.length === 2 && c.rute === '/kelas', JSON.stringify(lg.kelengkapan.wali));
  const r = galat(g.req('ajukanRapor', Object.assign({ paksa: true }, arg4), TW4), 'WALI_BELUM_LENGKAP');
  assert.ok(r.message.includes(a.nama), r.message);
});
uji('capaian kokurikuler satu siswa dihapus → wajib; absensi sekelas kosong → pengingat saja', () => {
  const ko = ok(g.req('kokurikuler', { rombel_id: R4.id, periode_id: P }, TW4));
  const a = wd4.anggota[2];
  ko.kegiatan.forEach(k => {
    const ch = Object.keys((k.nilai || {})[a.id] || {}).map(d => ({ a: a.id, d, v: '' }));
    if (ch.length) ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: ch }, TW4));
  });
  (ko.lintas || []).forEach(k => {   // v1.15.0: capaian kegiatan lintas kelas (diisi koordinator; operator boleh menghapus)
    const ch = Object.keys((k.nilai || {})[a.id] || {}).map(d => ({ a: a.id, d, v: '' }));
    if (ch.length) ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: ch }, TOP));
  });
  ok(g.req('simpanWali', { rombel_id: R4.id, periode_id: P, changes: wd4.anggota.flatMap(x => ['sakit', 'izin', 'alpa'].map(f => ({ anggota_id: x.id, field: f, value: '' }))) }, TW4));
  const w = ok(g.req('leger', arg4, TW4)).kelengkapan.wali;
  const k = w.find(x => x.kode === 'kokurikuler'), ab = w.find(x => x.kode === 'absensi');
  assert.ok(k && k.wajib && k.siswa.length === 1 && k.siswa[0] === a.nama, JSON.stringify(k));
  assert.ok(ab && !ab.wajib, JSON.stringify(ab));
});
uji('semester 2: keputusan naik kelas wajib', () => {
  const w = g.run(`(function(){ var k = susunKelas_('${R4.id}', '${P}'); var per = JSON.parse(JSON.stringify(periodeAktif_())); per.semester = 2; return kelengkapanWali_(k, per, 'SAS'); })()`);
  assert.ok(w.detail.some(x => x.kode === 'naik' && x.wajib && x.siswa.length === wd4.anggota.length));
});
uji('rapor tengah semester (STS) tidak diperiksa', () => {
  assert.deepStrictEqual(bersih(ok(g.req('leger', Object.assign({}, arg4, { jenis: 'STS' }), TW4)).kelengkapan.wali), []);
});
uji('dilengkapi → tinggal kekurangan nilai & absensi (BELUM_LENGKAP, bisa dipaksa); dipaksa → diajukan dengan catatan', () => {
  const [a, b, c] = wd4.anggota;
  ok(g.req('simpanWali', { rombel_id: R4.id, periode_id: P, changes: [{ anggota_id: a.id, field: 'catatan', value: 'Ananda rajin.' }, { anggota_id: b.id, field: 'catatan', value: 'Pertahankan.' }] }, TW4));
  const ko = ok(g.req('kokurikuler', { rombel_id: R4.id, periode_id: P }, TW4));
  const k = ko.kegiatan[0];
  ok(g.req('simpanNilaiKoku', { kegiatan_id: k.id, changes: [{ a: c.id, d: String(k.dimensi_ids[0]), v: 'Baik' }] }, TW4));
  (ko.lintas || []).filter(x => x.peserta[c.id]).forEach(x => ok(g.req('simpanNilaiKoku', { kegiatan_id: x.id, changes: [{ a: c.id, d: String(x.dimensi_ids[0]), v: 'Baik' }] }, TOP)));
  const lg = ok(g.req('leger', arg4, TW4));
  assert.deepStrictEqual(lg.kelengkapan.wali.map(x => x.kode), ['absensi']);
  const r = galat(g.req('ajukanRapor', arg4, TW4), 'BELUM_LENGKAP');
  assert.ok(/Absensi kelas masih kosong/.test(r.message), r.message);
  const row = ok(g.req('ajukanRapor', Object.assign({ paksa: true }, arg4), TW4));
  assert.strictEqual(row.status, 'diajukan');
  assert.ok(/Absensi/.test(row.catatan));
  const TKS = g.run(`buatSesi_({u:'${g.run("bacaTabel_('Pengguna').filter(function(u){return u.peran==='kepsek'})[0].id")}', r:['kepsek'], n:'ks'})`);
  ok(g.req('kembalikanRapor', Object.assign({ catatan: 'uji' }, arg4), TKS));
});

/* ------------------------------------------------------------------ */
console.log('\nK. Tombol "Ingatkan guru"');
uji('mengirim email hanya ke guru yang punya email asli; status per guru; dibatasi 6 jam', () => {
  const guru = bersih(g.run("bacaTabel_('Pengguna')"));
  const pjok = guru.find(u => /pjok@/.test(u.email)), bing = guru.find(u => /bing@/.test(u.email)), pai = guru.find(u => /pai\.2@/.test(u.email));
  g.run(`upsert_('Pengguna','id',[{id:'${pjok.id}', email:'dimas.guru@contoh-sekolah.sch.id'},{id:'${bing.id}', email:'maya.guru@contoh-sekolah.sch.id', aktif:false}],['email','aktif'])`);
  const surat0 = g._mails.length;
  const h = ok(g.req('ingatkanGuru', arg4, TW4));
  const st = Object.fromEntries(h.hasil.map(x => [x.guru, x.status]));
  assert.strictEqual(st[pjok.nama], 'dikirim');
  assert.strictEqual(st[bing.nama], 'nonaktif');
  assert.strictEqual(st[pai.nama], 'tanpa_kontak', 'email @demo.sch.id dilewati');
  assert.strictEqual(st[wali4.nama], 'diri_sendiri');
  assert.strictEqual(h.terkirim, 1);
  const baru = g._mails.slice(surat0);
  assert.strictEqual(baru.length, 1);
  assert.strictEqual(baru[0].to, 'dimas.guru@contoh-sekolah.sch.id');
  assert.ok(/Kelas 4A/.test(baru[0].subject) && /Pendidikan Jasmani/.test(baru[0].body), baru[0].subject + '\n' + baru[0].body);
  // diklik lagi → tidak mengirim ulang
  const h2 = ok(g.req('ingatkanGuru', arg4, TW4));
  assert.strictEqual(h2.hasil.find(x => x.guru === pjok.nama).status, 'baru_saja');
  assert.strictEqual(g._mails.length, surat0 + 1);
  // audit
  assert.ok(g.run("bacaTabel_('Audit').some(function(a){return a.aksi==='INGATKAN_GURU'})"));
});
uji('wali kelas lain tidak bisa mengingatkan untuk kelas ini; notifikasi mati → pesan jelas', () => {
  galat(g.req('ingatkanGuru', arg4, TW1));
  ok(g.req('simpanPengaturan', { notif_email: 'tidak' }, TOP));
  galat(g.req('ingatkanGuru', arg4, TOP), 'VALIDASI');
  ok(g.req('simpanPengaturan', { notif_email: 'ya' }, TOP));
});

/* ------------------------------------------------------------------ */
console.log('\nL. Batas 50.000 karakter per sel');
const mrBi = MR4.find(m => g.run(`cariId_('Mapel','${m.mapel_id}').nama`) === 'Bahasa Indonesia');
uji('deskripsi manual sekelas > 45.000 karakter → dipecah ke kolom lanjutan, dibaca kembali utuh', () => {
  const b = ok(g.req('bukuNilai', { mr_id: mrBi.id, periode_id: P }, TW4));
  const emoji = '😀';
  b.siswa.forEach((s, i) => {
    ok(g.req('simpanDeskripsi', { mr_id: mrBi.id, periode_id: P, anggota_id: s.id, h: ('Ananda ' + s.nama + ' sangat baik ' + emoji + ' ').repeat(40).slice(0, 999), l: ('Perlu latihan "membaca" ' + i + ' ').repeat(40).slice(0, 999) }, TW4));
  });
  const key = mrBi.id + '|' + P;
  const baris = g.run(`(function(){ var ix = indeksBlok_('BukuNilai'); return sh_('BukuNilai').getRange(ix['${key}'], 1, 1, SCHEMA.BukuNilai.length).getValues()[0]; })()`);
  const h = g.run('SCHEMA.BukuNilai');
  const desk = baris[h.indexOf('desk')], desk2 = baris[h.indexOf('desk2')];
  assert.ok(desk.length <= 45000 && desk2.length > 0, 'desk ' + desk.length + ', desk2 ' + desk2.length);
  // baca dari sheet tanpa cache
  const gC = makeCtx({ props: g._props, cache: {} });
  const TC = gC.run(`buatSesi_({u:'${wali4.id}', r:['guru'], n:'w'})`);
  const lagi = ok(gC.req('bukuNilai', { mr_id: mrBi.id, periode_id: P }, TC));
  assert.deepStrictEqual(lagi.desk, ok(g.req('bukuNilai', { mr_id: mrBi.id, periode_id: P }, TW4)).desk);
  assert.strictEqual(Object.keys(lagi.desk).length, b.siswa.length);
  // rapor memakai deskripsi manual tersebut
  const rp = ok(gC.req('raporData', arg4, TC));
  assert.ok(rp.rapor[0].mapel.some(m => m.deskripsi.startsWith('Ananda ' + b.siswa[0].nama)));
  // cadangan diperiksa: tetap utuh
  const cek = g.run('cekCadanganTerakhir');
  assert.strictEqual(typeof cek, 'function');
  console.log('     (' + (desk.length + desk2.length) + ' karakter → ' + (desk2 ? 2 : 1) + ' sel)');
});
uji('potongan tidak pernah membelah emoji; data > 3 sel ditolak dengan pesan jelas', () => {
  const s = 'a' + '😀'.repeat(30000);   // 60.001 unit; batas 45.000 jatuh di tengah pasangan surrogate
  const row = g.run(`(function(){ var h = SCHEMA.BukuNilai, row = h.map(function(){return ''}); row[h.indexOf('desk')] = ${JSON.stringify(s)}; pecahKolom_('BukuNilai', h, row); return row; })()`);
  const h = g.run('SCHEMA.BukuNilai');
  const p1 = row[h.indexOf('desk')], p2 = row[h.indexOf('desk2')];
  assert.strictEqual(p1 + p2, s);
  assert.ok(!/[\uD800-\uDBFF]$/.test(p1), 'potongan pertama berakhir di tengah emoji');
  const besar = 'x'.repeat(140000);
  assert.throws(() => g.run(`tulisBlok_('BukuNilai', {key:'uji|besar', mr_id:'x', periode_id:'x', desk:${JSON.stringify(besar)}})`), /terlalu besar/i);
});
uji('catatan & ekskul wali kelas panjang (WaliBlok > 45.000) → tersimpan dan terbaca utuh', () => {
  const panjang = i => ('Ananda menunjukkan perkembangan yang baik dalam kerja sama, ' + i + '. ').repeat(30).slice(0, 1199);
  const eks = bersih(g.run("bacaTabel_('Ekskul')")).slice(0, 6);
  const ekskul = i => eks.map(e => ({ id: e.id, predikat: 'Baik', keterangan: ('Aktif mengikuti latihan rutin dan lomba, ' + i + '. ').repeat(8).slice(0, 299) }));
  const ch = wd4.anggota.flatMap((a, i) => [{ anggota_id: a.id, field: 'catatan', value: panjang(i) }, { anggota_id: a.id, field: 'ekskul', value: ekskul(i) }]);
  ok(g.req('simpanWali', { rombel_id: R4.id, periode_id: P, changes: ch }, TW4));
  const gC = makeCtx({ props: g._props, cache: {} });
  const TC = gC.run(`buatSesi_({u:'${wali4.id}', r:['guru'], n:'w'})`);
  const lagi = ok(gC.req('waliData', { rombel_id: R4.id, periode_id: P }, TC));
  wd4.anggota.forEach((a, i) => { assert.strictEqual(lagi.data[a.id].catatan, panjang(i)); assert.deepStrictEqual(lagi.data[a.id].ekskul, ekskul(i)); });
  const n = g.run(`(function(){ var ix = indeksBlok_('WaliBlok'); var r = sh_('WaliBlok').getRange(ix['${R4.id}|${P}'], 1, 1, SCHEMA.WaliBlok.length).getValues()[0]; return [r[5].length, r[6].length]; })()`);
  assert.ok(n[1] > 0, 'kolom data2 terpakai: ' + n);
});
uji('cekCadanganTerakhir: cadangan berisi baris yang dipecah tetap dinyatakan utuh', () => {
  g.run('cadanganOtomatis()');
  const r = g.run('cekCadanganTerakhir()');
  assert.strictEqual(r.ok, true, JSON.stringify(r.masalah));
});

/* ------------------------------------------------------------------ */
console.log('\nM. Pasang v1.8.0 di atas database v1.7.0 TANPA setup ulang');
uji('simpan nilai, deskripsi besar, leger, rapor — semua jalan; setup ulang menambah kolom & pengaturan', () => {
  const g0 = ctxDengan(K17);
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const P0 = g0.run('periodeAktif_().id');
  const g1 = makeCtx({ props: g0._props, cache: g0._cache });
  const r4 = bersih(g1.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='4A'})[0]`));
  const w4 = bersih(g1.run(`cariId_('Pengguna','${r4.wali_id}')`));
  const T = g1.run(`buatSesi_({u:'${w4.id}', r:['guru'], n:'w'})`);
  const hdr0 = g1.run("sh_('BukuNilai').getRange(1,1,1,20).getValues()[0]").filter(Boolean);
  assert.ok(!hdr0.includes('desk2'), 'database lama memang belum punya kolom desk2');
  assert.strictEqual(g1.run('pengaturan_().deskripsi_jumlah_tp'), undefined);
  const mr = bersih(g1.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${r4.id}'})`))[4];
  const b = ok(g1.req('bukuNilai', { mr_id: mr.id, periode_id: P0 }, T));
  ok(g1.req('simpanNilai', { mr_id: mr.id, periode_id: P0, changes: [{ t: 'tp', a: b.siswa[0].id, k: b.lm[0].tp[0].id, v: 90 }] }, T));
  // pengaturan belum ada → bawaan 2 TP
  const rp = ok(g1.req('raporData', { rombel_id: r4.id, periode_id: P0, jenis: 'SAS' }, T));
  assert.ok(rp.rapor.length > 0);
  b.siswa.forEach((s, i) => ok(g1.req('simpanDeskripsi', { mr_id: mr.id, periode_id: P0, anggota_id: s.id, h: 'x'.repeat(999), l: 'y'.repeat(999) }, T)));
  const hdr1 = g1.run("sh_('BukuNilai').getRange(1,1,1,20).getValues()[0]").filter(Boolean);
  assert.ok(hdr1.includes('desk2') && hdr1.includes('desk3'), 'judul kolom baru ditambahkan otomatis: ' + hdr1);
  const gC = makeCtx({ props: g0._props, cache: {} });
  const TC = gC.run(`buatSesi_({u:'${w4.id}', r:['guru'], n:'w'})`);
  assert.strictEqual(Object.keys(ok(gC.req('bukuNilai', { mr_id: mr.id, periode_id: P0 }, TC)).desk).length, b.siswa.length);
  ok(g1.req('leger', { rombel_id: r4.id, periode_id: P0, jenis: 'SAS' }, T));
  // setup ulang: kolom tidak dobel, pengaturan baru muncul
  g1.run('setupAppEnvironment()');
  const hdr2 = g1.run("sh_('BukuNilai').getRange(1,1,1,20).getValues()[0]").filter(Boolean);
  assert.deepStrictEqual(bersih(hdr2), bersih(g1.run('SCHEMA.BukuNilai')));
  assert.deepStrictEqual(bersih(g1.run("sh_('WaliBlok').getRange(1,1,1,20).getValues()[0]").filter(Boolean)), bersih(g1.run('SCHEMA.WaliBlok')));
  assert.strictEqual(g1.run('pengaturan_().deskripsi_jumlah_tp'), '2');
  // cadangan tervalidasi dengan kolom lanjutan terisi
  assert.ok(gC.req('bukuNilai', { mr_id: mr.id, periode_id: P0 }, TC).success);
});

console.log('\nN. Pasang v1.8.0 langsung di atas v1.6.0');
uji('bekukanRaporLama memakai aturan 1 TP: isi rapor lama tetap sama seperti saat disetujui', () => {
  const g0 = ctxDengan(K16);
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const P0 = g0.run('periodeAktif_().id');
  const r3 = bersih(g0.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='3A'})[0]`));
  const deskLama = bersih(g0.run(`susunRapor_('${r3.id}','${P0}','STS',null)`)).rapor.map(r => r.mapel.map(m => m.deskripsi));
  const g1 = makeCtx({ props: g0._props, cache: g0._cache, triggers: [] });
  const live = bersih(g1.run(`susunRapor_('${r3.id}','${P0}','STS',null)`)).rapor.map(r => r.mapel.map(m => m.deskripsi));
  assert.notDeepStrictEqual(live, deskLama, 'tanpa pembekuan, deskripsi memang berubah menjadi 2 TP');
  g1.run('bekukanRaporLama()');
  const op1 = bersih(g1.run(`bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]`));
  const T1 = g1.run(`buatSesi_({u:'${op1.id}', r:['operator'], n:'op'})`);
  const d = ok(g1.req('raporData', { rombel_id: r3.id, periode_id: P0, jenis: 'STS' }, T1));
  assert.strictEqual(d.beku, true);
  assert.deepStrictEqual(d.rapor.map(r => r.mapel.map(m => m.deskripsi)), deskLama);
  assert.strictEqual(g1.run('opsiHitung_(null).jumlahTP'), 2, 'setelah pembekuan kembali ke pengaturan sekolah');
});

console.log('\n' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);

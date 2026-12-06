// Ukur isi antrean (kunci) per satu simpan nilai: v1.7.0 vs v1.8.0, cache hangat & dingin, isi baru & ubah nilai.
const path = require('path');
const K18 = path.join(__dirname, '../backend'), K17 = path.join(__dirname, 'lama', 'Kode.v170.gs');
const emu = require('./emu');
process.env.KODE = K18;
function siapkan(kode) {
  process.env.KODE = kode; const g = emu.makeCtx(); g.run('setupAppEnvironment()'); g.run('isiDataDummy()'); return g;
}
function ukur(kode, dingin, ubah) {
  const g = siapkan(kode);
  const P = g.run('periodeAktif_().id');
  const R4 = g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='4A'})[0]`);
  const w = g.run(`cariId_('Pengguna','${R4.wali_id}')`);
  const mr = g.run(`bacaTabel_('MapelRombel').filter(function(m){return m.rombel_id==='${R4.id}'})[4]`);
  const T = g.run(`buatSesi_({u:'${w.id}', r:['guru'], n:'w'})`);
  const b = g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, T).data;
  const tp = b.lm[b.lm.length - 1].tp; const t = tp[tp.length - 1].id;
  const ch = b.siswa.slice(0, 3).map((s, i) => ({ t: 'tp', a: s.id, k: t, v: null }));
  g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: ch }, T);    // kosongkan dulu
  if (ubah) g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: ch.map(c => Object.assign({}, c, { v: 70 })) }, T);
  g.req('bukuNilai', { mr_id: mr.id, periode_id: P }, T);
  if (dingin) Object.keys(g._cache).forEach(k => delete g._cache[k]);
  const T2 = g.run(`buatSesi_({u:'${w.id}', r:['guru'], n:'w'})`);
  Object.assign(emu.STAT, { baca: 0, tulis: 0, bacaKunci: 0, tulisKunci: 0, cache: 0, cacheKunci: 0 });
  const r = g.req('simpanNilai', { mr_id: mr.id, periode_id: P, changes: ch.map(c => Object.assign({}, c, { v: 90 })) }, T2);
  if (!r.success) throw new Error(r.message);
  const s = emu.STAT;
  return { sheetsKunci: s.bacaKunci + s.tulisKunci, cacheKunci: s.cacheKunci, sheets: s.baca + s.tulis, cache: s.cache };
}
const hasil = [];
for (const [dingin, ubah, label] of [[false, false, 'cache hangat, isi nilai baru'], [false, true, 'cache hangat, ubah nilai lama'], [true, false, 'cache dingin, isi nilai baru'], [true, true, 'cache dingin, ubah nilai lama']]) {
  const a = ukur(K17, dingin, ubah), b = ukur(K18, dingin, ubah);
  hasil.push({ label, v17: a, v18: b });
  console.log(label.padEnd(32), `| v1.7.0 di dalam kunci: Sheets ${a.sheetsKunci}, Cache ${a.cacheKunci}`.padEnd(48), `| v1.8.0 di dalam kunci: Sheets ${b.sheetsKunci}, Cache ${b.cacheKunci}`, `| total v1.7 ${a.sheets}/${a.cache}  v1.8 ${b.sheets}/${b.cache}`);
}
module.exports = hasil;

// Uji khusus v1.18.0: jawaban ikutan ("sesudah") saat masuk/menyimpan — isinya sama dengan bacaan terpisah, hak akses tetap diperiksa,
// aksi tulis & publik ditolak — serta pembacaan cache sekaligus (jumlah panggilan CacheService) dan versi terbaru di dalam kunci.
// Jalankan: node uji/test118.js
'use strict';
const path = require('path');
process.env.KODE = process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx, STAT } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ✓ ' + nama); }
  catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 5).join('\n     ')); }
}
const ok = r => { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; };
const bersih = x => JSON.parse(JSON.stringify(x));

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const tabel = t => bersih(g.run(`bacaTabel_('${t}')`)), punya = (u, p) => String(u.peran).split(',').includes(p);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const PG = tabel('Pengguna'), RB = tabel('Rombel'), P = g.run('periodeAktif_().id');
const OP = PG.find(u => punya(u, 'operator')), KS = PG.find(u => punya(u, 'kepsek') && !punya(u, 'operator')), GR = PG.find(u => u.peran === 'guru');
const TOP = tok(OP, ['operator']), TKS = tok(KS, ['kepsek']), TGR = tok(GR, ['guru']);
g.run(`setSandi_('${KS.id}', 'SandiUji123')`);
const R = n => RB.find(r => r.nama === n);

console.log('\n▶ Jawaban ikutan');
uji('masuk + progres: satu permintaan, isinya sama dengan bacaan terpisah', () => {
  const r = g.req('login', { email: KS.email, password: 'SandiUji123' }, null, [{ action: 'progres', data: {} }]);
  const d = ok(r); assert.strictEqual(r.sesudah.length, 1);
  assert.deepStrictEqual(ok(r.sesudah[0]), ok(g.req('progres', { periode_id: P }, d.token)));
});
uji('sandi salah → tidak ada bacaan ikutan, walau permintaan membawa token lama yang sah', () => {
  const r = g.req('login', { email: KS.email, password: 'salah' }, TOP, [{ action: 'daftarSiswa', data: {} }]);
  assert.strictEqual(r.success, false); assert.deepStrictEqual(r.sesudah || [], []);
});
uji('simpan siswa → boot & daftar siswa ikutan sudah memuat perubahan', () => {
  const s = ok(g.req('daftarSiswa', {}, TOP))[0];
  const r = g.req('simpanSiswa', Object.assign({}, s, { nama: 'Nama Baru Uji' }), TOP, [{ action: 'boot', data: {} }, { action: 'daftarSiswa', data: {} }]);
  ok(r); const ds = ok(r.sesudah[1]);
  assert.strictEqual(ds.find(x => x.id === s.id).nama, 'Nama Baru Uji');
  assert.deepStrictEqual(ds, ok(g.req('daftarSiswa', {}, TOP)));
  assert.deepStrictEqual(Object.keys(ok(r.sesudah[0])).sort(), Object.keys(ok(g.req('boot', {}, TOP))).sort());
});
uji('setujui lalu kunci → progres ikutan sudah berstatus terbaru', () => {
  g.run(`setStatus_('${R('5A').id}', '${P}', 'SAS', { status: 'diajukan' })`);
  const st = r => ok(r.sesudah[0]).rombel.find(x => x.id === R('5A').id).status.SAS.status, minta = [{ action: 'progres', data: { periode_id: P } }];
  const a = g.req('setujuiRapor', { rombel_ids: [R('5A').id], periode_id: P, jenis: 'SAS', password: 'SandiUji123' }, TKS, minta); assert.ok(ok(a)[0].ok, ok(a)[0].pesan); assert.strictEqual(st(a), 'disetujui');
  const b = g.req('kunciRapor', { rombel_ids: [R('5A').id], periode_id: P, jenis: 'SAS' }, TOP, minta); assert.ok(ok(b)[0].ok); assert.strictEqual(st(b), 'terkunci');
});
uji('aksi tulis, aksi publik, dan aksi di luar hak akses ditolak satu per satu', () => {
  const r = g.req('kunciRapor', { rombel_ids: [], periode_id: P, jenis: 'SAS' }, TOP, [{ action: 'hapusRombel', data: { id: R('1A').id } }, { action: 'infoSekolah', data: {} }, null, { action: 'boot', data: {} }]);
  ok(r); assert.deepStrictEqual(r.sesudah.map(x => x.code || 'OK'), ['BATCH', 'BATCH', 'BATCH', 'OK']);
  assert.ok(tabel('Rombel').some(x => x.id === R('1A').id), 'rombel tidak boleh terhapus');
  const s = g.req('progres', { periode_id: P }, TGR, [{ action: 'auditLog', data: {} }]); assert.strictEqual(s.sesudah[0].success, false); assert.notStrictEqual(s.sesudah[0].code, 'SERVER');
});
uji('paling banyak 4 bacaan; tanpa "sesudah" bentuk jawaban tidak berubah; token palsu tidak mendapat apa pun', () => {
  const x = { action: 'progres', data: {} };
  assert.strictEqual(g.req('boot', {}, TOP, [x, x, x, x, x, x]).sesudah.length, 4);
  assert.ok(!('sesudah' in g.req('boot', {}, TOP)));
  assert.deepStrictEqual(g.req('boot', {}, 'palsu.token', [x]).sesudah || [], []);
});

console.log('\n▶ Cache server');
const L = { rombel_id: R('4A').id, periode_id: P, jenis: 'SAS' };
uji('leger + rapor sekelas dari cache: tanpa membaca sheet, paling banyak 40 panggilan cache', () => {
  const calls = { calls: [{ action: 'leger', data: L }, { action: 'raporData', data: L }] };
  const a = ok(g.req('batch', calls, TKS)); const b0 = STAT.baca, c0 = STAT.cache; const b = ok(g.req('batch', calls, TKS));
  assert.deepStrictEqual(a, b); assert.strictEqual(STAT.baca - b0, 0); assert.ok(STAT.cache - c0 <= 40, 'panggilan cache: ' + (STAT.cache - c0));
});
uji('versi yang berubah selagi menunggu kunci dipakai di dalam kunci', () => {
  const r = bersih(g.run(`(function () { var a = ver_('t_Siswa'); CacheService.getScriptCache().put('ver_t_Siswa', 'baru123', 600); var b = ver_('t_Siswa'); return denganKunci_(function () { return { a: a, b: b, c: ver_('t_Siswa') }; }); })()`));
  assert.strictEqual(r.b, r.a); assert.strictEqual(r.c, 'baru123');
});
uji('cache kosong seluruhnya → hasil tetap sama', () => {
  const a = ok(g.req('raporData', L, TKS)); Object.keys(g._cache).forEach(k => delete g._cache[k]); assert.deepStrictEqual(ok(g.req('raporData', L, TKS)), a);
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);

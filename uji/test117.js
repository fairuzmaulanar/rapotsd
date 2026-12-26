// Uji khusus v1.17.0: lupa sandi → permintaan reset untuk operator (mintaReset / abaikanMintaReset): jawaban sama untuk email
// yang tidak terdaftar, satu permintaan per akun, batas per jam, siapa yang boleh melihat & menangani, dan kapan permintaan hilang.
// Jalankan: node uji/test117.js
'use strict';
const path = require('path');
process.env.KODE = process.env.KODE117 || process.env.KODE || path.join(__dirname, '../backend');
const { makeCtx } = require('./emu');
const assert = require('assert');
let lulus = 0, gagal = 0;
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ✓ ' + nama); }
  catch (e) { gagal++; console.log('  ✗ ' + nama + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 5).join('\n     ')); }
}
const ok = r => { if (!r.success) throw new Error('API gagal: ' + r.code + ' ' + r.message); return r.data; };
const galat = (r, kode) => { assert.strictEqual(r.success, false, 'seharusnya gagal'); assert.strictEqual(r.code, kode, r.message); };
const bersih = x => JSON.parse(JSON.stringify(x));

const g = makeCtx();
g.run('setupAppEnvironment()'); g.run('isiDataDummy()');
const semua = () => bersih(g.run("bacaTabel_('Pengguna')")), punya = (u, p) => String(u.peran).split(',').includes(p);
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const OP = semua().find(u => punya(u, 'operator')), KS = semua().find(u => punya(u, 'kepsek') && !punya(u, 'operator'));
const [G1, G2, G3] = semua().filter(u => u.peran === 'guru');
const TOP = tok(OP, ['operator']), TKS = tok(KS, ['kepsek']), TG = tok(G1, ['guru']);
const daftar = (t = TOP) => ok(g.req('boot', {}, t)).mintaReset, ids = t => daftar(t).map(x => x.id);
const kunci = () => Object.keys(g._props).filter(k => k.startsWith('MINTA_RESET_u'));
const kosongkan = () => { Object.keys(g._props).filter(k => k.startsWith('MINTA_RESET_')).forEach(k => delete g._props[k]); Object.keys(g._cache).filter(k => k.startsWith('mr_')).forEach(k => delete g._cache[k]); };

console.log('\n▶ Permintaan dari halaman masuk');
uji('email terdaftar → tercatat, operator melihatnya; huruf besar & spasi diabaikan', () => {
  assert.deepStrictEqual(ids(), []);
  assert.deepStrictEqual(ok(g.req('mintaReset', { email: '  ' + G1.email.toUpperCase() + ' ' })), { diterima: true });
  const d = daftar(); assert.deepStrictEqual(d.map(x => x.id), [G1.id]); assert.ok(!isNaN(Date.parse(d[0].waktu)));
  assert.deepStrictEqual(Object.keys(d[0]).sort(), ['id', 'waktu']);
});
uji('sandi tidak berubah hanya karena ada permintaan', () => {
  const pw = g._props['PW_' + G1.id]; ok(g.req('mintaReset', { email: G1.email })); assert.strictEqual(g._props['PW_' + G1.id], pw);
});
uji('diminta berulang → tetap satu, waktu pertama dipertahankan', () => {
  g._props['MINTA_RESET_' + G1.id] = '2026-01-02T03:04:05.000Z'; ok(g.req('mintaReset', { email: G1.email }));
  assert.strictEqual(daftar().length, 1); assert.strictEqual(daftar()[0].waktu, '2026-01-02T03:04:05.000Z');
});
uji('email tidak terdaftar / akun nonaktif / superadmin → jawaban sama, tidak ada di daftar', () => {
  kosongkan();
  g.run(`upsert_('Pengguna','id',[{id:'u_mati',email:'mati@uji.sch.id',nama:'Mati',peran:'guru',aktif:false},{id:'u_sa',email:'sa@uji.sch.id',nama:'SA',peran:'superadmin',aktif:true}])`);
  ['tidak.ada@uji.sch.id', 'mati@uji.sch.id', 'sa@uji.sch.id'].forEach(email => assert.deepStrictEqual(g.req('mintaReset', { email }).data, { diterima: true }, email));
  assert.deepStrictEqual(kunci(), []); assert.deepStrictEqual(ids(tok({ id: 'u_sa', nama: 'SA' }, ['superadmin'])), []);
  g.run(`hapusWhere_('Pengguna', function(u){ return u.id==='u_mati'||u.id==='u_sa'; })`);
});
uji('email terdaftar & tidak → jumlah tulisan ke Script Properties sama (tidak bisa ditebak dari lamanya respons)', () => {
  kosongkan(); const svc = g.PropertiesService.getScriptProperties, hitung = email => { let n = 0; g.PropertiesService.getScriptProperties = () => { const p = svc(), asli = p.setProperty; p.setProperty = (k, v) => { n++; asli(k, v); }; return p; }; ok(g.req('mintaReset', { email })); g.PropertiesService.getScriptProperties = svc; return n; };
  const a = hitung(G1.email), b = hitung('tidak.ada@uji.sch.id'), c = hitung(G1.email); assert.ok(a > 0); assert.strictEqual(a, b); assert.strictEqual(a, c);
});
uji('email kosong atau salah format → ditolak', () => {
  ['', 'bukan-email', 'a@b', 'x'.repeat(250) + '@uji.id', { a: 1 }].forEach(email => galat(g.req('mintaReset', { email }), 'VALIDASI'));
});
uji('lebih dari 30 permintaan per jam → ditolak, termasuk untuk email yang tidak terdaftar', () => {
  kosongkan(); for (let i = 0; i < 30; i++) ok(g.req('mintaReset', { email: 'x' + i + '@uji.sch.id' }));
  galat(g.req('mintaReset', { email: G2.email }), 'BATAS'); assert.deepStrictEqual(kunci(), []);
});

console.log('\n▶ Hak akses');
uji('guru & kepala sekolah tidak menerima daftar dan tidak bisa mengabaikan', () => {
  kosongkan(); ok(g.req('mintaReset', { email: G2.email }));
  assert.strictEqual(daftar(TG), undefined); assert.strictEqual(daftar(TKS), undefined);
  [TG, TKS].forEach(t => galat(g.req('abaikanMintaReset', { id: G2.id }, t), 'AKSES')); galat(g.req('abaikanMintaReset', { id: G2.id }), 'SESI');
  assert.deepStrictEqual(ids(), [G2.id]);
});
uji('ada superadmin → permintaan akun operator lain hanya dilihat & ditangani superadmin', () => {
  kosongkan();
  g.run(`upsert_('Pengguna','id',[{id:'u_sa',email:'sa@uji.sch.id',nama:'SA',peran:'superadmin',aktif:true},{id:'u_op2',email:'op2@uji.sch.id',nama:'Op Dua',peran:'operator',aktif:true}])`);
  const TSA = tok({ id: 'u_sa', nama: 'SA' }, ['superadmin']);
  ok(g.req('mintaReset', { email: 'op2@uji.sch.id' })); ok(g.req('mintaReset', { email: G2.email }));
  assert.deepStrictEqual(ids(TOP), [G2.id]); assert.deepStrictEqual(ids(TSA).sort(), [G2.id, 'u_op2'].sort());
  galat(g.req('abaikanMintaReset', { id: 'u_op2' }, TOP), 'AKSES'); ok(g.req('abaikanMintaReset', { id: 'u_op2' }, TSA)); assert.deepStrictEqual(ids(TSA), [G2.id]);
  g.run(`hapusWhere_('Pengguna', function(u){ return u.id==='u_op2'||u.id==='u_sa'; })`);
});

console.log('\n▶ Permintaan selesai');
uji('operator mereset sandi → permintaan hilang, sandi baru berlaku & wajib diganti', () => {
  kosongkan(); ok(g.req('mintaReset', { email: G2.email }));
  const r = ok(g.req('resetSandiPengguna', { id: G2.id }, TOP)); assert.deepStrictEqual(ids(), []);
  assert.strictEqual(ok(g.req('login', { email: G2.email, password: r.sandiBaru })).wajibGanti, true);
});
uji('operator mengisi sandi lewat "Ubah pengguna" → permintaan hilang; ubah data lain → tetap ada', () => {
  ok(g.req('mintaReset', { email: G3.email })); const u = { id: G3.id, nama: G3.nama, email: G3.email, peran: ['guru'], aktif: true };
  ok(g.req('simpanPengguna', u, TOP)); assert.deepStrictEqual(ids(), [G3.id]);
  ok(g.req('simpanPengguna', Object.assign({ password: 'SandiUji123' }, u), TOP)); assert.deepStrictEqual(ids(), []);
});
uji('pemilik ingat lagi & berhasil masuk → permintaan hilang; sandi salah → tetap ada', () => {
  ok(g.req('mintaReset', { email: G3.email }));
  galat(g.req('login', { email: G3.email, password: 'salah-sekali' }), 'LOGIN'); assert.deepStrictEqual(ids(), [G3.id]);
  ok(g.req('login', { email: G3.email, password: 'SandiUji123' })); assert.deepStrictEqual(ids(), []);
});
uji('diabaikan → hilang, sandi tetap, tercatat di audit', () => {
  ok(g.req('mintaReset', { email: G3.email })); const pw = g._props['PW_' + G3.id];
  ok(g.req('abaikanMintaReset', { id: G3.id }, TOP)); assert.deepStrictEqual(ids(), []); assert.strictEqual(g._props['PW_' + G3.id], pw);
  assert.ok(JSON.stringify(ok(g.req('auditLog', {}, TOP))).includes('ABAIKAN_MINTA_RESET')); galat(g.req('abaikanMintaReset', { id: 'u_tidak_ada' }, TOP), 'DATA');
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);

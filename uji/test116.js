// Uji khusus v1.16.0: tampilan rapor seperti e-Rapor — kelompok & urutan mapel per tingkat, unggah logo/kop/TTD/stempel
// (validasi, hak akses, rapor beku tetap memakai gambar saat disetujui), pengaturan cetak (margin, posisi TTD), jenis
// ekstrakurikuler, migrasi saat setup, pemutakhiran dari database v1.14.0 & v1.15.0, dan PDF rapor.
// Jalankan: node uji/test116.js
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm'), zlib = require('zlib');
const AKAR = path.join(__dirname, '..'), JS = path.join(AKAR, 'js');
const KODE = process.env.KODE116 || process.env.KODE || path.join(AKAR, 'backend');
const LAMA = { 'v1.14.0': process.env.KODE114 || path.join(__dirname, 'lama', 'Kode.v114.gs'), 'v1.15.0': process.env.KODE115 || path.join(__dirname, 'lama', 'Kode.v115.gs') };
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

/** PNG asli kecil (RGBA) agar bisa ditanam pdf-lib: kotak berwarna dengan latar transparan. */
function pngKecil(w, h, warna = [20, 40, 90]) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * (w * 4 + 1) + 1 + x * 4, isi = Math.abs(x - w / 2) + Math.abs(y - h / 2) < Math.min(w, h) / 2.2;
    raw[i] = warna[0]; raw[i + 1] = warna[1]; raw[i + 2] = warna[2]; raw[i + 3] = isi ? 255 : 0;
  }
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  return 'data:image/png;base64,' + png.toString('base64');
}
const PNG_TTD = pngKecil(120, 50), PNG_TTD2 = pngKecil(140, 60, [90, 20, 20]), PNG_ST = pngKecil(80, 80, [50, 70, 200]), PNG_LOGO = pngKecil(64, 64, [10, 120, 80]);

const g = makeCtx();
g.run('setupAppEnvironment()');
const logSetup = g._logs.join('\n');
g.run('isiDataDummy()');
const P = g.run('periodeAktif_().id');
const pengguna = f => bersih(g.run(`bacaTabel_('Pengguna').filter(function(u){return ${f}})[0]`));
const tok = (u, peran) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'})`);
const OP = pengguna("String(u.peran).indexOf('operator')>-1"), KS = pengguna("u.peran==='kepsek'");
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const R3 = rb('3A'), R4 = rb('4A'), R5 = rb('5A');
const W4 = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`)), W5 = bersih(g.run(`cariId_('Pengguna','${R5.wali_id}')`));
const waliIds = bersih(g.run("bacaTabel_('Rombel').map(function(r){return r.wali_id})"));
const GURU = pengguna(`String(u.peran)==='guru' && ${JSON.stringify(waliIds)}.indexOf(u.id)<0`);
const TOP = tok(OP, ['operator']), TKS = tok(KS, ['kepsek']), TW4 = tok(W4, ['guru']), TG = tok(GURU, ['guru']);
const tabel = n => bersih(g.run(`bacaTabel_('${n}')`));
const peng = () => bersih(g.run('pengaturan_()'));
const rapor = (r, jenis = 'SAS', t = TOP) => ok(g.req('raporData', { rombel_id: r.id, periode_id: P, jenis }, t));
const namaMapel = d => d.rapor[0].mapel.map(m => m.nama);
const aturan = () => ok(g.req('aturRapor', {}, TOP));
/** Urutan tingkat t dari aturRapor sebagai items simpanUrutanMapel. */
const itemsTingkat = t => aturan().tingkat[t].map(x => ({ mapel_id: x.mapel_id, kelompok_id: x.kelompok_id }));
const pindah = (items, id, ke) => { const i = items.findIndex(x => x.mapel_id === id); const [x] = items.splice(i, 1); items.splice(ke, 0, x); return items; };

console.log('\nA. Setup, migrasi & bawaan');
uji('setup membuat 3 kelompok mapel (Wajib, Pilihan, Muatan Lokal); setup ulang tidak menggandakan', () => {
  assert.ok(/Tampilan rapor: 3 kelompok mapel dibuat/.test(logSetup), logSetup.split('\n').filter(l => /Tampilan/.test(l)).join());
  assert.deepStrictEqual(tabel('KelompokMapel').map(k => k.nama), ['Mata Pelajaran Wajib', 'Mata Pelajaran Pilihan', 'Muatan Lokal']);
  g._logs.length = 0; g.run('setupAppEnvironment()');
  assert.strictEqual(tabel('KelompokMapel').length, 3);
  assert.ok(!/Tampilan rapor/.test(g._logs.join('\n')), 'tanpa perubahan → tanpa log');
});
uji('semua ekskul data contoh punya jenis; Pramuka berjenis Pramuka', () => {
  const ek = tabel('Ekskul');
  assert.ok(ek.length >= 5 && ek.every(e => e.jenis), JSON.stringify(ek.map(e => [e.nama, e.jenis])));
  assert.strictEqual(ek.find(e => /Pramuka/.test(e.nama)).jenis, 'Pramuka');
});
uji('tebak jenis ekskul dari nama', () => {
  const t = n => g.run(`tebakJenisEkskul_(${JSON.stringify(n)})`);
  assert.deepStrictEqual(['Pramuka Siaga', 'Pencak Silat', 'Futsal', 'Robotik', 'Hadroh', 'Tari Saman', 'Angklung', 'Melukis', 'Teater Anak', 'English Club', 'Klub Kebun']
    .map(t), ['Pramuka', 'Beladiri', 'Olahraga', 'Sains & Teknologi', 'Keagamaan', 'Seni Tari', 'Seni Musik', 'Seni Rupa', 'Seni Peran', 'Bahasa & Literasi', 'Lainnya']);
});
uji('bawaan per tingkat: agama → Wajib; KKA (kelas 5–6) → Pilihan; muatan lokal → Muatan Lokal di akhir', () => {
  g.run("upsert_('Mapel','id',[{id:'mp_17',aktif:true},{id:'mp_18',aktif:true}],['aktif'])");
  const a = aturan();
  assert.strictEqual(a.kelompok.length, 3);
  const t5 = a.tingkat[5], t3 = a.tingkat[3];
  assert.ok(t5.slice(0, 6).every(x => x.kelompok_id === 'km_wajib' && /^mp_[1-6]$/.test(x.mapel_id)), 'agama di awal');
  assert.deepStrictEqual(t5.slice(-2).map(x => [x.mapel_id, x.kelompok_id]), [['mp_17', 'km_pilihan'], ['mp_18', 'km_mulok']]);
  assert.ok(!t3.some(x => x.mapel_id === 'mp_17'), 'KKA tidak ada di kelas 3');
  assert.ok(t3.every(x => !x.diatur));
  assert.deepStrictEqual(Object.keys(a.cetak).sort(), ['halaman_awal', 'isi_ttd', 'judul_kelompok_mapel', 'kop_rapor', 'margin_atas', 'margin_bawah', 'margin_kanan', 'margin_kiri', 'posisi_ttd_kepsek', 'tampil_nama_wali']);
  assert.ok(a.jenisEkskul.includes('Pramuka') && a.jenisEkskul.includes('Lainnya'));
});
uji('hanya operator yang membuka & mengubah tampilan rapor', () => {
  galat(g.req('aturRapor', {}, TG), 'AKSES');
  galat(g.req('simpanUrutanMapel', { tingkat: [3], items: itemsTingkat(3) }, TW4), 'AKSES');
  galat(g.req('simpanKelompokMapel', { items: [{ nama: 'X' }] }, TKS), 'AKSES');
  galat(g.req('unggahAset', { jenis: 'logo', data: PNG_LOGO, lebar: 64, tinggi: 64 }, TKS), 'AKSES');
});

console.log('\nB. Urutan & kelompok mapel per tingkat');
uji('rapor & leger 3A: urutan dan subjudul mengikuti aturan Kelas 3; kelas lain tetap', () => {
  const r4 = namaMapel(rapor(R4));
  const items = pindah(itemsTingkat(3), 'mp_9', 6);   // Matematika tepat setelah mapel agama
  items.find(x => x.mapel_id === 'mp_16').kelompok_id = 'km_pilihan';   // Bahasa Inggris → Pilihan
  const hasil = ok(g.req('simpanUrutanMapel', { tingkat: [3], items }, TOP));
  assert.ok(hasil.tingkat[3].every(x => x.diatur));
  const d = rapor(R3), m = d.rapor[0].mapel;
  assert.strictEqual(m[0].kelompok, 'agama');
  assert.strictEqual(m[1].nama, 'Matematika');
  assert.deepStrictEqual([m[m.length - 1].nama, m[m.length - 1].kelompok_rapor], ['Bahasa Inggris', 'Mata Pelajaran Pilihan']);
  assert.ok(m.slice(0, -1).every(x => x.kelompok_rapor === 'Mata Pelajaran Wajib'));
  const lg = ok(g.req('leger', { rombel_id: R3.id, periode_id: P, jenis: 'SAS' }, TOP));
  assert.deepStrictEqual(lg.kolom.slice(0, 2).map(k => k.id === 'AGAMA' ? 'AGAMA' : k.nama), ['AGAMA', 'Matematika']);
  assert.strictEqual(lg.kolom[lg.kolom.length - 1].nama, 'Bahasa Inggris');
  assert.deepStrictEqual(namaMapel(rapor(R4)), r4, '4A tidak berubah');
  assert.ok(tabel('MapelRapor').every(x => String(x.tingkat) === '3'));
});
uji('mapel tak dikenal diabaikan; kelompok tak dikenal & tingkat kosong ditolak', () => {
  const items = itemsTingkat(3); items.push({ mapel_id: 'mp_x', kelompok_id: 'km_wajib' });
  ok(g.req('simpanUrutanMapel', { tingkat: [3], items }, TOP));
  assert.ok(!tabel('MapelRapor').some(x => x.mapel_id === 'mp_x'));
  const salah = itemsTingkat(3); salah[0].kelompok_id = 'km_tidak_ada';
  galat(g.req('simpanUrutanMapel', { tingkat: [3], items: salah }, TOP), 'VALIDASI', /Kelompok mapel tidak dikenal/);
  galat(g.req('simpanUrutanMapel', { tingkat: [9], items: itemsTingkat(3) }, TOP), 'VALIDASI');
  galat(g.req('simpanUrutanMapel', { tingkat: [3], items: [] }, TOP), 'VALIDASI');
});
uji('rapor 5A (STS) menunggu persetujuan → urutan Kelas 5 & kelompok mapel terkunci; kelas lain tetap bisa', () => {
  galat(g.req('simpanUrutanMapel', { tingkat: [5], items: itemsTingkat(5) }, TOP), 'TERKUNCI', /5A \(STS\)/);
  galat(g.req('simpanUrutanMapel', { tingkat: [1, 2, 3, 4, 5, 6], items: itemsTingkat(5) }, TOP), 'TERKUNCI');
  galat(g.req('resetUrutanMapel', { tingkat: 5 }, TOP), 'TERKUNCI');
  galat(g.req('simpanKelompokMapel', { items: aturan().kelompok.map(k => ({ id: k.id, nama: k.nama + ' X' })) }, TOP), 'TERKUNCI', /menunggu persetujuan/);
  ok(g.req('simpanUrutanMapel', { tingkat: [4], items: pindah(itemsTingkat(4), 'mp_16', 6) }, TOP));
});
uji('rapor 4A STS yang sudah disetujui tidak berubah; rapor SAS 4A (draf) mengikuti urutan baru', () => {
  const sts = rapor(R4, 'STS');
  assert.ok(sts.beku, 'STS 4A beku');
  const m = sts.rapor[0].mapel;
  assert.notStrictEqual(m[1].nama, 'Bahasa Inggris');
  assert.strictEqual(rapor(R4).rapor[0].mapel[1].nama, 'Bahasa Inggris');
  ok(g.req('resetUrutanMapel', { tingkat: 4 }, TOP));
  assert.notStrictEqual(rapor(R4).rapor[0].mapel[1].nama, 'Bahasa Inggris');
  assert.ok(!tabel('MapelRapor').some(x => String(x.tingkat) === '4') && tabel('MapelRapor').some(x => String(x.tingkat) === '3'));
});

console.log('\nC. Gambar rapor: logo, kop, TTD & stempel');
let TTD1 = '', ST1 = '';
uji('unggah TTD, stempel & logo: tersimpan, id masuk Pengaturan, tampil di aturRapor', () => {
  TTD1 = ok(g.req('unggahAset', { jenis: 'ttd_kepsek', data: PNG_TTD, lebar: 120, tinggi: 50 }, TOP)).id;
  ST1 = ok(g.req('unggahAset', { jenis: 'stempel', data: PNG_ST, lebar: 80, tinggi: 80 }, TOP)).id;
  const lg = ok(g.req('unggahAset', { jenis: 'logo', data: PNG_LOGO, lebar: 64, tinggi: 64 }, TOP));
  assert.ok(/^as_/.test(TTD1) && /^as_/.test(ST1) && lg.pengaturan.logo_id === lg.id);
  const p = peng();
  assert.strictEqual(p.ttd_kepsek_id, TTD1); assert.strictEqual(p.stempel_id, ST1);
  const a = aturan().aset;
  assert.deepStrictEqual(Object.keys(a).sort(), ['logo', 'stempel', 'ttd_kepsek']);
  assert.strictEqual(a.ttd_kepsek.lebar, 120);
  const b = bersih(g.run(`bacaBlok_('Aset',['${TTD1}'])['${TTD1}']`));
  assert.strictEqual(b.data, PNG_TTD); assert.strictEqual(b.dibuat_oleh, OP.id); assert.strictEqual(b.mime, 'image/png');
});
uji('unggahan ditolak: bukan PNG/JPG, isi tidak cocok, terlalu besar, jenis/ukuran tidak valid', () => {
  galat(g.req('unggahAset', { jenis: 'logo', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', lebar: 1, tinggi: 1 }, TOP), 'VALIDASI');
  galat(g.req('unggahAset', { jenis: 'logo', data: 'data:image/png;base64,/9j/4AAQSkZJRg==', lebar: 1, tinggi: 1 }, TOP), 'VALIDASI', /bukan gambar/);
  galat(g.req('unggahAset', { jenis: 'logo', data: 'data:image/svg+xml;base64,PHN2Zz4=', lebar: 1, tinggi: 1 }, TOP), 'VALIDASI');
  galat(g.req('unggahAset', { jenis: 'logo', data: PNG_LOGO + '<script>', lebar: 64, tinggi: 64 }, TOP), 'VALIDASI');
  galat(g.req('unggahAset', { jenis: 'logo', data: 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(360000), lebar: 64, tinggi: 64 }, TOP), 'TERLALU_BESAR');
  galat(g.req('unggahAset', { jenis: 'foto', data: PNG_LOGO, lebar: 64, tinggi: 64 }, TOP), 'VALIDASI');
  galat(g.req('unggahAset', { jenis: 'logo', data: PNG_LOGO, lebar: 0, tinggi: 64 }, TOP), 'VALIDASI');
  galat(g.req('unggahAset', { jenis: 'logo', data: PNG_LOGO, lebar: 5000, tinggi: 64 }, TOP), 'VALIDASI');
});
uji('gambar besar (±300 ribu karakter) tersimpan utuh lewat kolom lanjutan dan terbaca kembali', () => {
  const besar = 'data:image/png;base64,iVBORw0KGgo' + 'QUJD'.repeat(74000);
  const id = ok(g.req('unggahAset', { jenis: 'kop', data: besar, lebar: 2000, tinggi: 500 }, TOP)).id;
  const isi = ok(g.req('aset', { ids: [id] }, TOP));
  assert.strictEqual(isi[id].data, besar);
  const baris = bersih(g.run(`bacaTabel_('Aset').filter(function(r){return r.id==='${id}'})[0]`));
  assert.ok(baris.data2, 'memakai kolom lanjutan');
  ok(g.req('hapusAset', { jenis: 'kop' }, TOP));
  assert.strictEqual(peng().kop_id, '');
});
uji('TTD & stempel hanya untuk operator, kepala sekolah & wali kelas; logo untuk semua staf; id dibatasi', () => {
  const p = peng(), ids = [p.logo_id, TTD1, ST1];
  for (const t of [TOP, TKS, TW4]) assert.deepStrictEqual(Object.keys(ok(g.req('aset', { ids }, t))).sort(), ids.slice().sort());
  assert.deepStrictEqual(Object.keys(ok(g.req('aset', { ids }, TG))), [p.logo_id], 'guru non-wali hanya logo');
  assert.deepStrictEqual(ok(g.req('aset', { ids: ['../Pengguna', 'x', 'as_tidakada'] }, TOP)), {});
  assert.strictEqual(Object.keys(ok(g.req('aset', { ids: Array(15).fill(0).map((_, i) => i ? 'as_' + i : TTD1) }, TOP))).length, 1);
});
uji('rapor 4A STS (disetujui sebelum TTD diunggah) memakai TTD sekarang selama kepala sekolahnya sama', () => {
  const d = rapor(R4, 'STS', TW4);
  assert.strictEqual(d.gambar.ttd_kepsek, TTD1); assert.strictEqual(d.gambar.stempel, ST1); assert.strictEqual(d.gambar.logo, peng().logo_id);
  const lama = peng().kepala_sekolah;
  ok(g.req('simpanPengaturan', { kepala_sekolah: 'Kepala Baru, S.Pd.' }, TOP));
  assert.strictEqual(rapor(R4, 'STS').gambar.ttd_kepsek, '', 'kepala sekolah berganti → TTD baru tidak ditempel ke rapor lama');
  ok(g.req('simpanPengaturan', { kepala_sekolah: lama }, TOP));
  assert.strictEqual(rapor(R4, 'STS').gambar.ttd_kepsek, TTD1);
});
uji('rapor yang disetujui setelah unggah menyimpan id TTD-nya: TTD diganti atau dilepas, rapor itu tetap', () => {
  g.run(`setujuiRapor_({periode_id:'${P}', jenis:'STS', rombel_ids:['${R5.id}']}, {u:'${KS.id}', r:['kepsek'], n:'KS'})`);
  assert.strictEqual(rapor(R5, 'STS').status.status, 'disetujui');
  const TTD2 = ok(g.req('unggahAset', { jenis: 'ttd_kepsek', data: PNG_TTD2, lebar: 140, tinggi: 60 }, TOP)).id;
  assert.strictEqual(rapor(R5, 'STS').gambar.ttd_kepsek, TTD1, '5A memakai TTD saat disetujui');
  assert.strictEqual(rapor(R4, 'STS').gambar.ttd_kepsek, TTD2, '4A (tanpa id beku) memakai TTD terbaru');
  ok(g.req('hapusAset', { jenis: 'ttd_kepsek' }, TOP));
  assert.strictEqual(rapor(R5, 'STS').gambar.ttd_kepsek, TTD1);
  assert.strictEqual(rapor(R4, 'STS').gambar.ttd_kepsek, '');
  assert.ok(ok(g.req('aset', { ids: [TTD1] }, TW4))[TTD1], 'gambar lama tetap tersimpan');
  ok(g.req('unggahAset', { jenis: 'ttd_kepsek', data: PNG_TTD, lebar: 120, tinggi: 50 }, TOP));
});
uji('portal orang tua: gambar rapor ikut dikirim (termasuk TTD); orang tua tidak bisa memanggil API gambar', () => {
  const a4 = bersih(g.run(`anggotaRombel_('${R4.id}')`)).sort((a, b) => a.no_absen - b.no_absen)[0];
  const TOR = g.run(`buatSesi_({s:'${a4.siswa_id}', r:['ortu'], n:'Ortu'}, 72)`);
  const d = ok(g.req('ortuRapor', {}, TOR));
  const ids = Object.values(d.isi.gambar).filter(Boolean);
  assert.ok(ids.length >= 3, JSON.stringify(d.isi.gambar));
  assert.deepStrictEqual(Object.keys(d.isi.asetData).sort(), ids.slice().sort());
  assert.ok(Object.values(d.isi.asetData).some(x => x.jenis === 'ttd_kepsek' && /^data:image\/png/.test(x.data)));
  assert.ok(d.isi.cetak && d.isi.cetak.margin_atas);
  galat(g.req('aset', { ids }, TOR), 'AKSES');
});
uji('sidik (hash) rapor beku tidak berubah karena gambar & tata letak', () => {
  const sebelum = rapor(R4, 'STS').rapor.map(r => r.hash).join();
  ok(g.req('simpanPengaturan', { posisi_ttd_kepsek: 'tengah' }, TOP));
  ok(g.req('unggahAset', { jenis: 'stempel', data: PNG_ST, lebar: 80, tinggi: 80 }, TOP));
  assert.strictEqual(rapor(R4, 'STS').rapor.map(r => r.hash).join(), sebelum);
  ok(g.req('simpanPengaturan', { posisi_ttd_kepsek: 'sejajar' }, TOP));
});

console.log('\nD. Kelompok mapel (setelah tidak ada rapor yang menunggu persetujuan)');
uji('ubah nama, tambah & urutkan kelompok: subjudul & urutan rapor ikut', () => {
  const k = aturan().kelompok;
  const baru = ok(g.req('simpanKelompokMapel', { items: [k[1], k[0], { id: k[2].id, nama: 'Muatan Lokal Daerah' }, { nama: 'Program Khusus' }] }, TOP));
  assert.deepStrictEqual(baru.map(x => x.nama), ['Mata Pelajaran Pilihan', 'Mata Pelajaran Wajib', 'Muatan Lokal Daerah', 'Program Khusus']);
  const m = rapor(R3).rapor[0].mapel;
  assert.deepStrictEqual([m[0].nama, m[0].kelompok_rapor], ['Bahasa Inggris', 'Mata Pelajaran Pilihan'], 'kelompok Pilihan kini di depan');
});
uji('kelompok yang masih dipakai tidak bisa dihapus; nama ganda, kosong & lebih dari 12 ditolak', () => {
  const k = aturan().kelompok;
  galat(g.req('simpanKelompokMapel', { items: k.filter(x => x.id !== 'km_pilihan') }, TOP), 'DIPAKAI', /Mata Pelajaran Pilihan/);
  galat(g.req('simpanKelompokMapel', { items: k.concat([{ nama: 'mata pelajaran wajib' }]) }, TOP), 'VALIDASI', /dua kali/);
  galat(g.req('simpanKelompokMapel', { items: k.concat([{ nama: '  ' }]) }, TOP), 'VALIDASI');
  galat(g.req('simpanKelompokMapel', { items: Array.from({ length: 13 }, (_, i) => ({ nama: 'K' + i })) }, TOP), 'VALIDASI');
  const tanpa = ok(g.req('simpanKelompokMapel', { items: [k[1], k[0], k[2]] }, TOP));
  assert.deepStrictEqual(tanpa.map(x => x.id), ['km_wajib', 'km_pilihan', 'km_mulok'], 'kelompok kosong terhapus, urutan kembali');
});
uji('"terapkan ke semua kelas": mapel khusus tingkat (KKA) hanya tersimpan untuk kelas 5–6', () => {
  const items = itemsTingkat(5);
  ok(g.req('simpanUrutanMapel', { tingkat: [1, 2, 3, 4, 5, 6], items }, TOP));
  const mr = tabel('MapelRapor');
  assert.deepStrictEqual([...new Set(mr.filter(x => x.mapel_id === 'mp_17').map(x => Number(x.tingkat)))].sort(), [5, 6]);
  assert.strictEqual(mr.filter(x => String(x.tingkat) === '1').length, items.length - 1);
  assert.strictEqual(mr.length, new Set(mr.map(x => x.key)).size, 'kunci tingkat|mapel unik (upsert)');
  for (let t = 1; t <= 6; t++) ok(g.req('resetUrutanMapel', { tingkat: t }, TOP));
  assert.strictEqual(tabel('MapelRapor').length, 0);
});

console.log('\nE. Pengaturan cetak');
uji('margin 5–40 mm & pilihan dikenal; tersimpan dan ikut di data rapor', () => {
  galat(g.req('simpanPengaturan', { margin_kiri: '3' }, TOP), 'VALIDASI', /5 sampai 40/);
  galat(g.req('simpanPengaturan', { margin_atas: 'abc' }, TOP), 'VALIDASI');
  galat(g.req('simpanPengaturan', { posisi_ttd_kepsek: 'kiri' }, TOP), 'VALIDASI');
  galat(g.req('simpanPengaturan', { kop_rapor: '<b>' }, TOP), 'VALIDASI');
  galat(g.req('simpanPengaturan', { halaman_awal: '0' }, TOP), 'VALIDASI', /halaman pertama/);
  galat(g.req('simpanPengaturan', { halaman_awal: '2.5' }, TOP), 'VALIDASI');
  assert.strictEqual(rapor(R3).cetak.halaman_awal, 1);
  ok(g.req('simpanPengaturan', { margin_kiri: '22.4', margin_atas: '10', posisi_ttd_kepsek: 'tengah', isi_ttd: 'ttd', tampil_nama_wali: 'tidak', judul_kelompok_mapel: 'selalu' }, TOP));
  assert.strictEqual(peng().margin_kiri, '22');
  const c = rapor(R3).cetak;
  assert.deepStrictEqual([c.margin_kiri, c.margin_atas, c.margin_bawah, c.posisi_ttd_kepsek, c.isi_ttd, c.tampil_nama_wali, c.judul_kelompok_mapel, c.kop_rapor],
    [22, 10, 17, 'tengah', 'ttd', 'tidak', 'selalu', 'teks']);
  ok(g.req('simpanPengaturan', { margin_kiri: '15', margin_atas: '14', posisi_ttd_kepsek: 'sejajar', isi_ttd: 'ttd_stempel', tampil_nama_wali: 'ya', judul_kelompok_mapel: 'otomatis' }, TOP));
});

console.log('\nF. Jenis ekstrakurikuler');
uji('simpan ekskul: jenis dari daftar, jenis asing ditebak dari nama', () => {
  assert.strictEqual(ok(g.req('simpanEkskul', { nama: 'Pencak Silat', jenis: 'Beladiri' }, TOP)).jenis, 'Beladiri');
  assert.strictEqual(ok(g.req('simpanEkskul', { nama: 'Klub Robotik', jenis: '<x>' }, TOP)).jenis, 'Sains & Teknologi');
  assert.strictEqual(ok(g.req('simpanEkskul', { nama: 'Berkebun', jenis: '' }, TOP)).jenis, 'Lainnya');
});
uji('rapor & ekspor e-Rapor memuat jenis ekskul', () => {
  const d = rapor(R4);
  const ek = d.rapor.flatMap(r => r.ekskul);
  assert.ok(ek.length && ek.every(e => e.jenis), JSON.stringify(ek.slice(0, 3)));
  assert.ok(ek.some(e => e.nama === 'Pramuka' && e.jenis === 'Pramuka'));
  const x = ok(g.req('eksporERapor', { rombel_id: R4.id, periode_id: P, jenis: 'STS' }, TOP));
  const ex = x.lain.flatMap(r => r.ekskul);
  assert.ok(ex.length && ex.every(e => e.jenis), 'rapor beku lama pun diberi jenis dari nama');
});

console.log('\nG. Pemutakhiran dari database lama (kode baru tanpa setup ulang, lalu setup)');
for (const [versi, berkas] of Object.entries(LAMA)) {
  uji(`database ${versi}: rapor sama, tampilan rapor & unggah gambar langsung jalan; setup menambah kelompok & jenis ekskul`, () => {
    process.env.KODE = berkas;
    const g0 = makeCtx();
    process.env.KODE = KODE;
    g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
    const P0 = g0.run('periodeAktif_().id');
    const op0 = bersih(g0.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
    const T0 = g0.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
    const rombel0 = bersih(g0.run("bacaTabel_('Rombel')"));
    const lama = {};
    rombel0.forEach(r => { lama[r.id] = g0.req('raporData', { rombel_id: r.id, periode_id: P0, jenis: 'SAS' }, T0).data; });

    const g1 = makeCtx({ props: g0._props, cache: g0._cache, triggers: g0._triggers });
    const T1 = g1.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
    const sama = () => rombel0.forEach(r => {
      const baru = ok(g1.req('raporData', { rombel_id: r.id, periode_id: P0, jenis: 'SAS' }, T1));
      assert.ok(baru.cetak && baru.gambar);
      baru.rapor.forEach(x => x.mapel.forEach(m => assert.strictEqual(m.kelompok_rapor, 'Mata Pelajaran Wajib')));
      delete baru.cetak; delete baru.gambar;
      Object.keys(baru.sekolah).forEach(k => { if (!(k in lama[r.id].sekolah)) delete baru.sekolah[k]; });   // kunci pengaturan baru (margin, id gambar)
      baru.rapor.forEach(x => { x.mapel.forEach(m => { delete m.kelompok_rapor; }); x.ekskul.forEach(e => { delete e.jenis; }); });
      if (versi === 'v1.14.0') baru.rapor.forEach(x => x.kokurikuler.forEach(k => { delete k.dimensi; delete k.kelompok; }));
      assert.strictEqual(JSON.stringify(baru), JSON.stringify(lama[r.id]), 'rapor ' + r.nama);
    });
    sama();
    const a = ok(g1.req('aturRapor', {}, T1));
    assert.strictEqual(a.kelompok.length, 3, 'kelompok bawaan walau sheet belum ada');
    assert.ok(a.tingkat[1].length >= 7);
    const id = ok(g1.req('unggahAset', { jenis: 'ttd_kepsek', data: PNG_TTD, lebar: 120, tinggi: 50 }, T1)).id;
    assert.ok(ok(g1.req('aset', { ids: [id] }, T1))[id]);
    g1._logs.length = 0;
    g1.run('setupAppEnvironment()');
    const nEk = bersih(g1.run("bacaTabel_('Ekskul')")).length;
    assert.ok(new RegExp('Tampilan rapor: 3 kelompok mapel dibuat, ' + nEk + ' ekskul diberi jenis').test(g1._logs.join('\n')), g1._logs.join('\n'));
    assert.ok(bersih(g1.run("bacaTabel_('Ekskul')")).every(e => e.jenis));
    assert.deepStrictEqual(bersih(g1.run("sh_('Ekskul').getRange(1,1,1,5).getValues()[0]")), bersih(g1.run('SCHEMA.Ekskul')));
    assert.strictEqual(bersih(g1.run('pengaturan_()')).ttd_kepsek_id, id, 'gambar yang diunggah sebelum setup tetap terpasang');
    assert.strictEqual(bersih(g1.run('pengaturan_()')).margin_atas, '14', 'pengaturan cetak bawaan ditambahkan');
    sama();
    g1._logs.length = 0; g1.run('setupAppEnvironment()');
    assert.ok(!/Tampilan rapor/.test(g1._logs.join('\n')), 'setup ulang tidak mengubah apa pun');
  });
}

/* ---------- PDF rapor (pdf-lib di Node) ---------- */
function pasangPdf() {
  if (globalThis.PDFRapor) return;
  globalThis.window = globalThis;
  globalThis.PDFLib = require(path.join(JS, 'vendor', 'pdf-lib.min.js'));
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'vendor', 'qrcode.js'), 'utf8'));
  globalThis.Lazy = async () => {};
  globalThis.tglID = x => String(x || '').slice(0, 10);
  globalThis.S = { token: '', isOrtu: false };
  globalThis.route = () => {};
  vm.runInThisContext(fs.readFileSync(path.join(JS, 'cetak.js'), 'utf8') + '\n;globalThis.Cetak = Cetak;', { filename: 'cetak.js' });
  Cetak.urlVerifikasi = k => 'https://contoh.github.io/rapotsd/#/v/' + k;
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
/** Jumlah gambar di PDF (tanpa topeng transparansi /SMask yang juga berupa objek gambar abu-abu). */
const jumlahGambar = bytes => (Buffer.from(bytes).toString('latin1').match(/\/Subtype\s*\/Image[^]*?stream/g) || []).filter(x => !/\/DeviceGray/.test(x)).length;

(async () => {
  console.log('\nH. PDF rapor');
  try {
    pasangPdf();
    // kelompok mapel: Bahasa Inggris → Pilihan untuk Kelas 4; rapor SAS 4A (draf) & STS 4A (disetujui)
    ok(g.req('simpanUrutanMapel', { tingkat: [4], items: itemsTingkat(4).map(x => x.mapel_id === 'mp_16' ? { mapel_id: x.mapel_id, kelompok_id: 'km_pilihan' } : x) }, TOP));
    const ambil = (jenis, t = TW4) => { const d = rapor(R4, jenis, t); Cetak.simpanGambar(ok(g.req('aset', { ids: Object.values(d.gambar).filter(Boolean) }, t))); return d; };
    const opsi = { kertas: 'A4', kop: 'lengkap', qr: true, watermark: false, kokurikuler: true, tandaDigital: true };
    const sas = ambil('SAS');
    const t1 = teksPdf(await PDFRapor.buatTeks(sas, sas.rapor[0], opsi));
    assert.ok(t1.includes('Mata Pelajaran Wajib') && t1.includes('Mata Pelajaran Pilihan'), 'subjudul kelompok di PDF');
    assert.ok(t1.indexOf('Mata Pelajaran Pilihan') < t1.indexOf('Bahasa Inggris'), 'Bahasa Inggris di bawah subjudul Pilihan');
    const b1 = await PDFRapor.buatTeks(sas, sas.rapor[0], opsi);
    assert.strictEqual(jumlahGambar(b1), 1, 'rapor draf: hanya logo, tanpa TTD & stempel');
    const sts = ambil('STS');
    const b2 = await PDFRapor.buatTeks(sts, sts.rapor[0], opsi);
    assert.strictEqual(jumlahGambar(b2), 3, 'rapor disetujui: logo + TTD + stempel');
    lulus++; console.log('  ✓ PDF: subjudul kelompok mapel; TTD & stempel hanya pada rapor yang sudah disetujui');

    sts.cetak = Object.assign({}, sts.cetak, { isi_ttd: 'ttd', posisi_ttd_kepsek: 'tengah', tampil_nama_wali: 'tidak', judul_kelompok_mapel: 'tidak' });
    const b3 = await PDFRapor.buatTeks(sts, sts.rapor[0], opsi), t3 = teksPdf(b3);
    assert.strictEqual(jumlahGambar(b3), 2, 'TTD saja (tanpa stempel)');
    assert.ok(!t3.includes('Mata Pelajaran Wajib'), 'subjudul tidak tampil');
    assert.ok(!t3.includes(sts.wali.nama) && t3.includes(sts.kepsek.nama), 'nama wali dikosongkan, nama kepala sekolah tetap');
    assert.ok(t3.indexOf('Wali Kelas') < t3.lastIndexOf('Mengetahui,'), 'kepala sekolah di baris kedua (tengah bawah)');
    lulus++; console.log('  ✓ PDF: TTD saja, kepala sekolah di tengah bawah, nama wali dikosongkan, subjudul dimatikan');

    // margin kiri 30 mm menggeser teks ke kanan
    const posX = async cetak => { const d = Object.assign({}, sts, { cetak: Object.assign({}, sts.cetak, cetak) }); const b = Buffer.from(await PDFRapor.buatTeks(d, d.rapor[0], opsi));
      const s = b.toString('latin1'), isi = []; let i = 0;
      while ((i = s.indexOf('stream', i)) > -1) { let a = i + 6; if (s[a] === '\r') a++; if (s[a] === '\n') a++; const e = s.indexOf('endstream', a); try { isi.push(zlib.inflateSync(b.subarray(a, e)).toString('latin1')); } catch (x) { /* */ } i = e + 9; }
      const xs = []; isi.join('\n').replace(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/g, (m, x) => { xs.push(Number(x)); return m; });
      return Math.min(...xs); };
    const x15 = await posX({ margin_kiri: 15 }), x30 = await posX({ margin_kiri: 30 });
    assert.ok(Math.abs((x30 - x15) - 15 * 72 / 25.4) < 1.5, `x15=${x15} x30=${x30}`);
    lulus++; console.log('  ✓ PDF: margin kiri dari pengaturan cetak');

    // nomor halaman pertama: bawaan "Hal. 1/2"; diatur 5 → "Hal. 5", "Hal. 6"
    const hal = async awal => teksPdf(await PDFRapor.buatTeks(Object.assign({}, sas, { cetak: Object.assign({}, sas.cetak, { halaman_awal: awal }) }), sas.rapor[0], opsi));
    const h1 = await hal(1), h5 = await hal(5);
    assert.ok(/Hal\. 1\/2/.test(h1) && /Hal\. 2\/2/.test(h1), 'bawaan Hal. x/n');
    assert.ok(/Hal\. 5\b/.test(h5) && /Hal\. 6\b/.test(h5) && !/Hal\. 1\//.test(h5), 'mulai dari halaman 5');
    lulus++; console.log('  ✓ PDF: nomor halaman pertama dari pengaturan cetak');
  } catch (e) { gagal++; console.log('  ✗ PDF rapor\n     ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n     ')); }
  console.log(`\n${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})();

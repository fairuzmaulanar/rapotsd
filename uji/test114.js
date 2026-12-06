// Uji khusus v1.14.0: peran superadmin (pintu masuk sendiri, kelola operator, token Fonnte, matriks notifikasi),
// antrean pesan WhatsApp/email, blast bertahap (batch + jeda acak + opt-out), CRM kontak, mode demo,
// dan pemutakhiran dari database v1.13.0.
// Jalankan: node uji/test114.js
'use strict';
const path = require('path');
const AKAR = path.join(__dirname, '..');
const KODE = process.env.KODE114 || path.join(AKAR, 'backend');
const K113 = process.env.KODE113 || path.join(__dirname, 'lama', 'Kode.v113.gs');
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
const tok = (u, peran, dm) => g.run(`buatSesi_({u:'${u.id}', r:${JSON.stringify(peran)}, n:'${u.nama}'${dm ? ', dm:1' : ''}})`);
const OP = pengguna("String(u.peran).indexOf('operator')>-1"), KS = pengguna("u.peran==='kepsek'");
const SA = pengguna("u.peran==='superadmin'");
const rb = n => bersih(g.run(`bacaTabel_('Rombel').filter(function(r){return r.nama==='${n}'})[0]`));
const R4 = rb('4A'), R5 = rb('5A');
const W4 = bersih(g.run(`cariId_('Pengguna','${R4.wali_id}')`)), W5 = bersih(g.run(`cariId_('Pengguna','${R5.wali_id}')`));
const TOP = tok(OP, ['operator']), TKS = tok(KS, ['kepsek']), TW4 = tok(W4, ['guru']), TW5 = tok(W5, ['guru']);
const TSA = tok(SA, ['superadmin']);
const tabel = n => bersih(g.run(`bacaTabel_('${n}')`));
const antrian = () => bersih(g.run(`bacaAntrianDari_(2)`));

/* ---------- stub Fonnte ---------- */
let panggilan = [];
let fonnte = () => ({ status: true, detail: 'success! message in queue' });
g._fetch = (url, o) => {
  const p = (o && o.payload) || {};
  panggilan.push({ url, payload: p, auth: o && o.headers && o.headers.Authorization });
  const js = fonnte(url, p);
  return { getResponseCode: () => js.http || 200, getContentText: () => JSON.stringify(js) };
};

console.log('\nA. Superadmin: akun pertama, pintu masuk sendiri, hak di atas operator');
uji('setup membuat 1 akun superadmin (sandi hanya di log, wajib ganti); setup ulang tidak menggandakan', () => {
  assert.ok(SA && SA.email === 'superadmin@sekolah.id', 'akun superadmin ada');
  assert.ok(/AKUN SUPERADMIN/.test(logSetup));
  assert.strictEqual(g._props['GANTI_' + SA.id], '1');
  g.run('setupAppEnvironment()');
  assert.strictEqual(tabel('Pengguna').filter(u => u.peran === 'superadmin').length, 1);
});
uji('superadmin hanya bisa masuk lewat pintu superadmin; akun lain tidak bisa lewat pintu superadmin', () => {
  g.run(`setSandi_('${SA.id}', 'SandiSuper123')`); g.run(`setSandi_('${OP.id}', 'SandiOperator1')`);
  galat(g.req('login', { email: SA.email, password: 'SandiSuper123' }), 'SUPERADMIN', /Masuk Superadmin/);
  const r = ok(g.req('loginSuperadmin', { email: SA.email, password: 'SandiSuper123' }));
  assert.deepStrictEqual(r.user.peran, ['superadmin']);
  assert.ok(r.boot && r.boot.superadmin && r.boot.superadmin.ada);
  galat(g.req('loginSuperadmin', { email: OP.email, password: 'SandiOperator1' }), 'LOGIN');
  galat(g.req('loginSuperadmin', { email: SA.email, password: 'salah-sandi' }), 'LOGIN');
  galat(g.req('loginSuperadmin', { email: 'darurat', password: 'apa saja' }), 'LOGIN');
  ok(g.req('login', { email: OP.email, password: 'SandiOperator1' }));
  assert.ok(g.run('bacaTabel_("Audit").some(function(a){return a.aksi==="LOGIN_SUPERADMIN"})'));
});
uji('superadmin memegang semua hak operator, tetapi bukan hak kepala sekolah', () => {
  ok(g.req('daftarSiswa', {}, TSA));
  ok(g.req('simpanPengaturan', { kota: 'Kabupaten Mekarsari' }, TSA));
  galat(g.req('setujuiRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS' }, TSA), 'AKSES');
  galat(g.req('saInfo', {}, TOP), 'AKSES');
  galat(g.req('saInfo', {}, TKS), 'AKSES');
});
uji('setelah ada superadmin: operator tidak bisa menambah/mencabut operator atau mengubah akun superadmin; superadmin bisa', () => {
  galat(g.req('simpanPengguna', { email: 'op2@sekolah.sch.id', nama: 'Operator Dua', peran: ['operator'] }, TOP), 'AKSES', /superadmin/);
  galat(g.req('simpanPengguna', { id: SA.id, email: SA.email, nama: 'Ganti', peran: ['superadmin'] }, TOP), 'AKSES');
  galat(g.req('simpanPengguna', { email: 'sa2@sekolah.sch.id', nama: 'SA dua', peran: ['superadmin'] }, TOP), 'AKSES');
  galat(g.req('resetSandiPengguna', { id: SA.id }, TOP), 'AKSES');
  const guru = ok(g.req('simpanPengguna', { email: 'guru.baru@sekolah.sch.id', nama: 'Guru Baru', peran: ['guru'] }, TOP));
  galat(g.req('simpanPengguna', { id: guru.pengguna.id, email: 'guru.baru@sekolah.sch.id', nama: 'Guru Baru', peran: ['guru', 'operator'] }, TOP), 'AKSES');
  const op2 = ok(g.req('simpanPengguna', { email: 'op2@sekolah.sch.id', nama: 'Operator Dua', peran: ['operator'] }, TSA));
  galat(g.req('resetSandiPengguna', { id: op2.pengguna.id }, TOP), 'AKSES', /superadmin/);
  ok(g.req('resetSandiPengguna', { id: op2.pengguna.id }, TSA));
  ok(g.req('simpanPengguna', { id: OP.id, email: OP.email, nama: OP.nama, peran: ['operator'], telp: '081234500001' }, TOP));   // ubah akun sendiri tetap boleh
  // data contoh: hapus pengguna yang barusan ditambah agar mode demo tetap aktif untuk uji berikutnya
  g.run(`hapusWhere_('Pengguna', function(u){ return u.email==='guru.baru@sekolah.sch.id' || u.email==='op2@sekolah.sch.id'; })`);
});
uji('superadmin terakhir tidak bisa menonaktifkan diri atau mencabut perannya sendiri', () => {
  galat(g.req('simpanPengguna', { id: SA.id, email: SA.email, nama: SA.nama, peran: ['superadmin'], aktif: false }, TSA), 'VALIDASI', /terakhir/);
  galat(g.req('simpanPengguna', { id: SA.id, email: SA.email, nama: SA.nama, peran: ['operator'] }, TSA), 'VALIDASI', /terakhir/);
});
uji('email & nomor superadmin tidak dikirim ke operator di data boot', () => {
  const b = ok(g.req('boot', {}, TOP));
  const s = b.pengguna.find(u => u.id === SA.id);
  assert.strictEqual(s.email, ''); assert.strictEqual(b.superadmin.ada, true);
  assert.strictEqual(ok(g.req('boot', {}, TSA)).pengguna.find(u => u.id === SA.id).email, SA.email);
  assert.strictEqual(ok(g.req('boot', {}, TKS)).superadmin, undefined);
});
uji('token Fonnte: hanya superadmin, tersimpan di Script Properties, tampil tersamar, tidak pernah dikirim utuh', () => {
  galat(g.req('saSimpanToken', { token: 'abcdefghijKLMNOP123' }, TOP), 'AKSES');
  galat(g.req('saSimpanToken', { token: 'pendek' }, TSA), 'VALIDASI');
  const r = ok(g.req('saSimpanToken', { token: 'abcdefghijKLMNOP123' }, TSA));
  assert.strictEqual(g._props.FONNTE_TOKEN, 'abcdefghijKLMNOP123');
  assert.ok(r.samar.startsWith('abcd') && r.samar.includes('•'));
  const info = ok(g.req('saInfo', {}, TSA));
  assert.ok(!JSON.stringify(info).includes('abcdefghijKLMNOP123'));
  assert.ok(info.pemicu.find(p => p.fungsi === 'prosesAntrianNotif').aktif, 'setup memasang pemicu antrean');
  assert.strictEqual(ok(g.req('boot', {}, TOP)).fonnte, true);
});

console.log('\nB. Mode demo');
uji('tombol demo superadmin: hanya lihat, semua aksi simpan ditolak, tidak ada pesan yang dikirim', () => {
  const info = ok(g.req('infoSekolah', {}));
  assert.ok(info.demo.some(d => d.k === 'superadmin'), 'pilihan demo superadmin tampil');
  const r = ok(g.req('loginDemo', { k: 'superadmin' }));
  assert.ok(r.user.demo && r.boot && r.boot.superadmin);
  const sa = ok(g.req('saInfo', {}, r.token));
  assert.ok(!JSON.stringify(sa).includes('abcdefghij'), 'token tidak tampil di demo');
  galat(g.req('saSimpanToken', { token: 'zzzzzzzzzzzzzz' }, r.token), 'DEMO');
  galat(g.req('simpanPengaturan', { kota: 'X' }, r.token), 'DEMO');
  galat(g.req('saUjiWA', { nomor: '081234567890' }, r.token), 'DEMO');
  ok(g.req('daftarSiswa', {}, r.token));
  // sesi demo berakhir bila mode demo dimatikan
  g.run("upsert_('Pengaturan','key',[{key:'mode_demo',value:'tidak'}],['value']); bumpSemua_();");
  galat(g.req('saInfo', {}, r.token), 'SESI');
  g.run("upsert_('Pengaturan','key',[{key:'mode_demo',value:'ya'}],['value']); bumpSemua_();");
});
uji('data contoh berisi kontak CRM & contoh blast; selama mode demo aktif blast tidak pernah dikirim (status Demo)', () => {
  assert.ok(tabel('CRM_Kontak').length > 150);
  const bl = tabel('BlastWA');
  assert.strictEqual(bl.length, 2);
  assert.ok(bl.every(b => b.status === 'Selesai'));
  assert.ok(antrian().every(r => r.status === 'Demo'));
  g._props.ANTRIAN_ADA = '';
  const demo = ok(g.req('loginDemo', { k: 'wali' }));
  const b = ok(g.req('buatBlast', { judul: 'Uji demo', pesan: 'Halo {nama}, uji demo.', kanal: 'WA', sasaran: { jenis: 'ortu' } }, demo.token));
  assert.strictEqual(b.demo, true);
  panggilan = [];
  g.run('prosesAntrianNotif({paksa:true})');
  assert.strictEqual(panggilan.length, 0, 'tidak ada panggilan ke Fonnte');
});

// ---- mode sungguhan untuk uji berikutnya ----
g.run("upsert_('Pengaturan','key',[{key:'mode_demo',value:'tidak'},{key:'notif_wa',value:'ya'},{key:'url_aplikasi',value:'https://sekolah.github.io/rapotsd/'}],['value']); bumpSemua_();");

console.log('\nC. Blast WhatsApp: sasaran per peran, batch, jeda, opt-out');
uji('guru (wali 4A) hanya menjangkau orang tua kelasnya; tidak bisa blast ke staf/kontak', () => {
  const s = ok(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'ortu', rombel_ids: [R4.id, R5.id] } }, TW4));
  const s4 = ok(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'ortu', rombel_ids: [R4.id] } }, TW4));
  assert.strictEqual(s.total, s4.total, 'rombel 5A diabaikan');
  assert.ok(s.contoh.every(c => c.kelas.includes('4A')));
  assert.ok(s.contoh[0].tujuan.includes('••••'), 'nomor disamarkan');
  galat(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'staf' } }, TW4), 'AKSES');
  galat(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'kontak' } }, TW4), 'AKSES');
  const pi = ok(g.req('pesanInfo', {}, TW4));
  assert.deepStrictEqual(pi.sasaran, ['ortu']);
  assert.ok(pi.rombel.some(r => r.id === R4.id) && !pi.rombel.some(r => r.id === R5.id));
  const ks = ok(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'ortu' } }, TKS));
  assert.ok(ks.total > s.total * 4, 'kepala sekolah menjangkau semua kelas');
  ok(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'staf', peran: ['guru'] } }, TKS));
});
uji('kontak opt-out dan nomor kosong dilewati; kakak-adik dengan nomor sama dapat satu pesan', () => {
  const k4 = tabel('CRM_Kontak').filter(k => k.sumber === 'siswa' && k.rombel_id === R4.id && k.no_wa);
  const s0 = ok(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'ortu', rombel_ids: [R4.id] } }, TW4));
  ok(g.req('crmSimpan', { id: k4[0].id, opt_out: true }, TW4));
  // siswa kedua memakai nomor siswa ketiga (saudara kandung)
  const sid = [k4[1].ref_id, k4[2].ref_id];
  const no3 = bersih(g.run(`cariId_('Siswa','${sid[1]}').telp_ortu`));
  g.run(`upsert_('Siswa','id',[{id:'${sid[0]}', telp_ortu:'${no3}'}],['telp_ortu'])`);
  const s1 = ok(g.req('blastSasaran', { kanal: 'WA', sasaran: { jenis: 'ortu', rombel_ids: [R4.id] } }, TW4));
  assert.strictEqual(s1.total, s0.total - 2);
  assert.ok(s1.dilewati.optout >= 1);
});
let BL;
uji('buat blast: hanya menulis antrean (tanpa memanggil Fonnte), status Berjalan, variabel terisi', () => {
  panggilan = [];
  BL = ok(g.req('buatBlast', { judul: 'Pembagian rapor', kanal: 'WA', ukuran_batch: 10, jeda: '5-12', sasaran: { jenis: 'ortu', rombel_ids: [R4.id] },
    pesan: 'Yth. {nama}, rapor *{nama_siswa}* kelas {kelas} dibagikan Sabtu. {link} — {pengirim}, {sekolah}' }, TW4));
  assert.strictEqual(panggilan.length, 0);
  assert.strictEqual(BL.blast.status, 'Berjalan');
  assert.strictEqual(BL.perkiraanMenit, Math.ceil(BL.blast.total / 10));
  const rows = antrian().filter(r => r.blast_id === BL.blast.id);
  assert.strictEqual(rows.length, BL.blast.total);
  assert.ok(rows.every(r => r.status === 'Antri' && /^08\d+$/.test(r.tujuan)));
  assert.ok(rows.some(r => r.pesan.includes(' & ')), 'nama kakak-adik digabung');
  assert.ok(!rows[0].pesan.includes('{'), rows[0].pesan);
  assert.ok(rows[0].pesan.includes('https://sekolah.github.io/rapotsd/#/ortu'));
  assert.strictEqual(g._props.ANTRIAN_ADA, '1');
});
uji('pemicu mengirim per batch dalam 1 permintaan Fonnte (data[] + jeda acak), nomor 62…; blast selesai & kontak tercatat', () => {
  panggilan = [];
  let putaran = 0;
  while (putaran < 10 && tabel('BlastWA').find(b => b.id === BL.blast.id).status === 'Berjalan') { g.run('prosesAntrianNotif()'); putaran++; }
  assert.strictEqual(putaran, Math.ceil(BL.blast.total / 10));
  assert.strictEqual(panggilan.length, putaran, '1 permintaan per batch');
  const data = JSON.parse(panggilan[0].payload.data);
  assert.strictEqual(data.length, 10);
  assert.ok(data.every(d => /^62\d+$/.test(d.target) && d.delay === '5-12'));
  assert.strictEqual(panggilan[0].auth, 'abcdefghijKLMNOP123');
  const b = tabel('BlastWA').find(x => x.id === BL.blast.id);
  assert.strictEqual(Number(b.terkirim), BL.blast.total);
  assert.ok(b.selesai_at);
  assert.ok(tabel('CRM_Interaksi').filter(i => i.ref_id === BL.blast.id).length >= BL.blast.total - 1);
  assert.ok(tabel('CRM_Kontak').some(k => Number(k.jumlah_pesan) > 0 && k.terakhir_dihubungi));
  g.run('prosesAntrianNotif()');
  assert.strictEqual(g._props.ANTRIAN_ADA, '', 'antrean kosong → pemicu langsung berhenti');
  panggilan = [];
  g.run('prosesAntrianNotif()');
  assert.strictEqual(panggilan.length, 0);
});
uji('Fonnte menolak data[] → cadangan fetchAll per pesan; gagal 3× → Gagal & tercatat di sheet Galat', () => {
  fonnte = (u, p) => p.data ? { status: false, reason: 'data not supported' } : { status: true };
  const b = ok(g.req('buatBlast', { judul: 'Rapat komite', kanal: 'WA', ukuran_batch: 50, sasaran: { jenis: 'kontak', tag: 'Komite' }, pesan: 'Yth. {nama}, rapat komite Senin.' }, TOP));
  panggilan = [];
  g.run('prosesAntrianNotif()');
  assert.strictEqual(panggilan.filter(p => p.payload.target).length, b.blast.total);
  assert.strictEqual(tabel('BlastWA').find(x => x.id === b.blast.id).status, 'Selesai');
  fonnte = () => ({ status: false, reason: 'device disconnected' });
  const c = ok(g.req('buatBlast', { judul: 'Satu orang', kanal: 'WA', sasaran: { jenis: 'staf', peran: ['operator'] }, pesan: 'Uji gagal kirim.' }, TOP));
  for (let i = 0; i < 3; i++) g.run('prosesAntrianNotif()');
  const r = antrian().filter(x => x.blast_id === c.blast.id);
  assert.ok(r.every(x => x.status === 'Gagal' && /device disconnected/.test(x.respon)), JSON.stringify(r.map(x => [x.status, x.percobaan])));
  assert.ok(tabel('Galat').some(x => x.sumber === 'notifikasi' && /3 percobaan/.test(x.pesan)));
  fonnte = () => ({ status: true });
});
uji('hentikan blast: sisa antrean Batal, tidak dikirim lagi; hanya pembuat/operator/kepsek', () => {
  const b = ok(g.req('buatBlast', { judul: 'Panjang', kanal: 'WA', ukuran_batch: 10, sasaran: { jenis: 'ortu' }, pesan: 'Pengumuman libur {nama}.' }, TKS));
  g.run('prosesAntrianNotif()');
  galat(g.req('hentikanBlast', { id: b.blast.id }, TW5), 'AKSES');
  const h = ok(g.req('hentikanBlast', { id: b.blast.id }, TKS));
  assert.strictEqual(h.status, 'Dihentikan');
  const rows = antrian().filter(x => x.blast_id === b.blast.id);
  assert.strictEqual(rows.filter(x => x.status === 'Terkirim').length, 10);
  assert.strictEqual(rows.filter(x => x.status === 'Batal').length, rows.length - 10);
  panggilan = [];
  g.run('prosesAntrianNotif({paksa:true})');
  assert.strictEqual(panggilan.length, 0);
  const daftar = ok(g.req('daftarBlast', {}, TW4));
  assert.ok(daftar.every(x => x.dibuat_oleh === W4.id), 'guru hanya melihat blast miliknya');
  assert.ok(ok(g.req('daftarBlast', {}, TKS)).length >= 4);
});
uji('batas 3 blast per hari untuk guru; superadmin bisa mematikan blast untuk guru', () => {
  const hari = new Date().toISOString().slice(0, 10);
  const sudah = tabel('BlastWA').filter(b => b.dibuat_oleh === W4.id && String(b.dibuat_at).slice(0, 10) === hari).length;
  for (let i = sudah; i < 3; i++) ok(g.req('buatBlast', { judul: 'Ke-' + (i + 1), kanal: 'WA', sasaran: { jenis: 'ortu' }, pesan: 'Pesan hari ini ke-' + (i + 1) }, TW4));
  galat(g.req('buatBlast', { judul: 'Empat', kanal: 'WA', sasaran: { jenis: 'ortu' }, pesan: 'Pesan keempat hari ini.' }, TW4), 'VALIDASI', /3 blast/);
  ok(g.req('saSimpanNotif', { aksesBlast: { guru: false, kepsek: true } }, TSA));
  galat(g.req('buatBlast', { judul: 'X', kanal: 'WA', sasaran: { jenis: 'ortu' }, pesan: 'Pesan apa saja.' }, TW5), 'AKSES', /dimatikan/);
  assert.strictEqual(ok(g.req('boot', {}, TW5)).pesan.blast, false);
  ok(g.req('saSimpanNotif', { aksesBlast: { guru: true, kepsek: true } }, TSA));
  for (let i = 0; i < 6; i++) g.run('prosesAntrianNotif()');
});
uji('WA mati (saklar operator atau token dihapus) → blast WA ditolak dengan pesan jelas', () => {
  g.run("upsert_('Pengaturan','key',[{key:'notif_wa',value:'tidak'}],['value']); bumpSemua_();");
  galat(g.req('buatBlast', { judul: 'X', kanal: 'WA', sasaran: { jenis: 'ortu' }, pesan: 'Pesan apa saja.' }, TKS), 'VALIDASI', /WhatsApp belum aktif/);
  g.run("upsert_('Pengaturan','key',[{key:'notif_wa',value:'ya'}],['value']); bumpSemua_();");
});

console.log('\nD. Notifikasi kejadian & matriks');
uji('rapor dikunci → orang tua dikabari hanya bila kejadian RAPOR_TERBIT_ORTU dinyalakan superadmin', () => {
  // 4A SAS: wali ajukan, kepsek setujui
  const st = () => bersih(g.run(`statusRombel_('${R4.id}','${P}')`)).SAS.status;
  if (st() === 'draft' || st() === 'revisi') ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TW4));
  g.run(`setSandi_('${KS.id}', 'SandiKepsek123')`);
  if (st() === 'diajukan') ok(g.req('setujuiRapor', { rombel_ids: [R4.id], periode_id: P, jenis: 'SAS', password: 'SandiKepsek123' }, TKS));
  const n0 = antrian().length;
  const k = ok(g.req('kunciRapor', { rombel_ids: [R4.id], periode_id: P, jenis: 'SAS' }, TOP));
  assert.strictEqual(k[0].notifOrtu, 0, 'bawaan mati');
  assert.strictEqual(antrian().length, n0);
  ok(g.req('bukaKunciRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', alasan: 'uji notifikasi orang tua' }, TOP));
  ok(g.req('saSimpanNotif', { matriks: { RAPOR_TERBIT_ORTU: { wa: true, pesan: 'Yth. {nama}, rapor {jenis} {nama_siswa} ({kelas}) terbit: {link}' } } }, TSA));
  ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TW4));
  ok(g.req('setujuiRapor', { rombel_ids: [R4.id], periode_id: P, jenis: 'SAS', password: 'SandiKepsek123' }, TKS));
  const k2 = ok(g.req('kunciRapor', { rombel_ids: [R4.id], periode_id: P, jenis: 'SAS' }, TOP));
  assert.ok(k2[0].notifOrtu > 15, String(k2[0].notifOrtu));
  const rows = antrian().filter(r => r.event === 'RAPOR_TERBIT_ORTU');
  assert.ok(rows[0].pesan.includes('akhir semester') && rows[0].pesan.includes('(4A)') && rows[0].pesan.includes('#/ortu'), rows[0].pesan);
  assert.ok(!rows.some(r => r.pesan.includes('PIN') && /\d{8}/.test(r.pesan)), 'PIN tidak pernah dikirim');
});
uji('matriks per kejadian: email "rapor diajukan" dimatikan → kepala sekolah tidak menerima email', () => {
  g.run(`upsert_('Pengguna','id',[{id:'${KS.id}', email:'kepsek.asli@gmail.com'}],['email']); bumpSemua_();`);
  ok(g.req('bukaKunciRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', alasan: 'uji matriks notifikasi' }, TOP));
  const m0 = g._mails.length;
  ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TW4));
  assert.strictEqual(g._mails.length, m0 + 1, 'bawaan: email terkirim');
  ok(g.req('kembalikanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', catatan: 'uji matriks' }, TKS));
  ok(g.req('saSimpanNotif', { matriks: { RAPOR_DIAJUKAN: { email: false } } }, TSA));
  const m1 = g._mails.length;
  ok(g.req('ajukanRapor', { rombel_id: R4.id, periode_id: P, jenis: 'SAS', paksa: true }, TW4));
  assert.strictEqual(g._mails.length, m1);
  const sa = ok(g.req('saInfo', {}, TSA));
  assert.strictEqual(sa.matriks.RAPOR_DIAJUKAN.email, false);
  assert.strictEqual(sa.matriks.RAPOR_DIAJUKAN.wa, true);
});

console.log('\nE. CRM kontak');
uji('daftar kontak: guru hanya orang tua kelasnya; kepala sekolah semua; kontak ganda ditandai', () => {
  ok(g.req('crmSinkron', {}, TOP));
  const kg = ok(g.req('crmDaftar', {}, TW4)).kontak;
  assert.ok(kg.length > 15 && kg.every(k => k.sumber === 'siswa' && k.rombel_id === R4.id));
  const ks = ok(g.req('crmDaftar', {}, TKS)).kontak;
  assert.ok(ks.length > kg.length * 5);
  assert.ok(ks.some(k => k.sumber === 'pengguna'));
  assert.ok(kg.some(k => k.duplikat === 2), 'nomor kakak-adik ditandai');
  const lain = ks.find(k => k.rombel_id === R5.id);
  galat(g.req('crmSimpan', { id: lain.id, catatan: 'x' }, TW4), 'AKSES');
  galat(g.req('crmInteraksi', { id: lain.id }, TW4), 'AKSES');
});
uji('tag, catatan & interaksi manual; sinkron ulang tidak menimpa tag/catatan/opt-out', () => {
  const k = ok(g.req('crmDaftar', {}, TW4)).kontak[3];
  ok(g.req('crmSimpan', { id: k.id, tag: 'Paguyuban, Paguyuban, Donatur', catatan: 'Aktif di paguyuban kelas.' }, TW4));
  ok(g.req('crmCatatInteraksi', { id: k.id, kanal: 'Telepon', arah: 'Masuk', ringkasan: 'Menanyakan jadwal pembagian rapor' }, TW4));
  galat(g.req('crmCatatInteraksi', { id: k.id, ringkasan: '' }, TW4), 'VALIDASI');
  const sync = ok(g.req('crmSinkron', {}, TOP));
  assert.strictEqual(sync.baru, 0);
  const k2 = ok(g.req('crmDaftar', {}, TW4)).kontak.find(x => x.id === k.id);
  assert.strictEqual(k2.tag, 'Paguyuban, Donatur');
  assert.strictEqual(k2.catatan, 'Aktif di paguyuban kelas.');
  assert.ok(ok(g.req('crmInteraksi', { id: k.id }, TW4)).some(i => i.kanal === 'Telepon'));
  galat(g.req('crmSinkron', {}, TW4), 'AKSES');
});
uji('kontak manual (operator): validasi nomor, normalisasi +62/spasi → 08…, gabung kontak ganda, hapus', () => {
  galat(g.req('crmSimpan', { nama: 'Dinas', no_wa: '0812' }, TOP), 'VALIDASI');
  galat(g.req('crmSimpan', { nama: 'X', no_wa: '081234567890' }, TW4), 'AKSES');
  const a = ok(g.req('crmSimpan', { nama: 'Pengawas Sekolah', no_wa: '+62 812-3456-7890', segmen: 'Dinas', tag: 'Dinas' }, TOP));
  assert.strictEqual(a.no_wa, '081234567890');
  const b = ok(g.req('crmSimpan', { nama: 'Pak Pengawas', no_wa: '6281234567890', segmen: 'Dinas', tag: 'Pengawas', catatan: 'Kunjungan tiap triwulan' }, TOP));
  const daftar = ok(g.req('crmDaftar', {}, TOP)).kontak;
  assert.strictEqual(daftar.find(k => k.id === a.id).duplikat, 2);
  const gab = ok(g.req('crmGabung', { utama: a.id, ids: [a.id, b.id] }, TOP));
  assert.strictEqual(gab.tag, 'Dinas, Pengawas');
  assert.ok(!tabel('CRM_Kontak').some(k => k.id === b.id));
  const sw = daftar.find(k => k.sumber === 'siswa');
  galat(g.req('crmHapus', { ids: [sw.id] }, TOP), 'VALIDASI');
  assert.strictEqual(ok(g.req('crmHapus', { ids: [a.id] }, TOP)).dihapus, 1);
});
uji('nomor yang dibaca Sheets sebagai angka (0 hilang) tetap terbaca 08… dan terkirim 62…', () => {
  assert.strictEqual(g.run("hp08_(81234567890)"), '081234567890');
  assert.strictEqual(g.run("hp62_('0812 3456 7890')"), '6281234567890');
  assert.strictEqual(g.run("hpValid_('12345')"), false);
});
uji('cek nomor WhatsApp lewat Fonnte /validate (maks. 50 per panggilan)', () => {
  fonnte = (u, p) => {
    if (!/validate/.test(u)) return { status: true };
    const t = p.target.split(',');
    return { status: true, registered: t.slice(1), not_registered: t.slice(0, 1) };
  };
  panggilan = [];
  const r = ok(g.req('cekNomorWA', {}, TOP));
  assert.strictEqual(r.dicek, 50);
  assert.strictEqual(panggilan.length, 1);
  assert.strictEqual(panggilan[0].payload.target.split(',').length, 50);
  assert.ok(r.tidak >= 1 && r.terdaftar >= 40);
  assert.ok(tabel('CRM_Kontak').some(k => k.status_wa === 'Tidak Terdaftar'));
  galat(g.req('cekNomorWA', {}, TW4), 'AKSES');
  fonnte = () => ({ status: true });
});
uji('retensi data: kontak CRM orang tua siswa yang lewat masa simpan ikut dikosongkan', () => {
  const sp = bersih(g.run("bacaTabel_('Siswa').filter(function(s){return s.status==='pindah'})[0]"));
  g.run(`upsert_('Siswa','id',[{id:'${sp.id}', tgl_mutasi:'2020-01-01', telp_ortu:'081299990000'}],['tgl_mutasi','telp_ortu'])`);
  ok(g.req('crmSinkron', {}, TOP));
  assert.ok(tabel('CRM_Kontak').find(k => k.ref_id === sp.id).no_wa);
  const r = ok(g.req('jalankanRetensi', { siswa_ids: [sp.id] }, TOP));
  assert.strictEqual(r.kontak, 1);
  assert.strictEqual(tabel('CRM_Kontak').find(k => k.ref_id === sp.id).no_wa, '');
});
uji('riwayat pesan: operator lihat nomor lengkap, kepala sekolah tersamar, guru tidak boleh', () => {
  const o = ok(g.req('riwayatPesan', {}, TOP));
  assert.ok(o.baris.length && o.hitung.Terkirim > 0);
  assert.ok(o.baris.some(b => b.kanal === 'WA' && /^08\d+$/.test(b.tujuan)));
  const k = ok(g.req('riwayatPesan', {}, TKS));
  assert.ok(k.baris.filter(b => b.kanal === 'WA').every(b => b.tujuan.includes('••••')));
  galat(g.req('riwayatPesan', {}, TW4), 'AKSES');
});

console.log('\nF. Pemutakhiran dari v1.13.0 (database lama, kode baru)');
uji('database v1.13.0 tanpa setup ulang: masuk, blast & kontak berjalan (sheet baru dibuat otomatis); operator tetap kelola operator sampai superadmin dibuat', () => {
  process.env.KODE = K113;
  const g0 = makeCtx();
  process.env.KODE = KODE;
  g0.run('setupAppEnvironment()'); g0.run('isiDataDummy()');
  const op0 = bersih(g0.run("bacaTabel_('Pengguna').filter(function(u){return String(u.peran).indexOf('operator')>-1})[0]"));
  const g1 = makeCtx({ props: g0._props, cache: g0._cache, triggers: g0._triggers });
  const T1 = g1.run(`buatSesi_({u:'${op0.id}', r:['operator'], n:'op'})`);
  const b = ok(g1.req('boot', {}, T1));
  assert.strictEqual(b.superadmin.ada, false);
  assert.ok(b.pesan && b.pesan.blast);
  assert.ok(ok(g1.req('crmDaftar', {}, T1)).kontak.length > 150, 'kontak terisi otomatis saat pertama dibuka');
  ok(g1.req('buatBlast', { judul: 'Uji', kanal: 'WA', sasaran: { jenis: 'ortu' }, pesan: 'Uji pemutakhiran.' }, T1));   // mode demo data contoh → status Demo
  ok(g1.req('simpanPengguna', { email: 'op.lama@sekolah.sch.id', nama: 'Operator Lama', peran: ['operator'] }, T1));
  g1.run('setupAppEnvironment()');
  assert.strictEqual(bersih(g1.run("bacaTabel_('Pengguna')")).filter(u => u.peran === 'superadmin').length, 1);
  assert.ok(g1._triggers.some(t => t.fn === 'prosesAntrianNotif'));
  galat(g1.req('simpanPengguna', { email: 'op.baru@sekolah.sch.id', nama: 'Operator Baru', peran: ['operator'] }, T1), 'AKSES');
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);

/* ######################## Kode ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Kode.gs
 *  Pintu masuk REST API (doGet / doPost) — JSON murni.
 *  Frontend (GitHub Pages) memanggil dengan:
 *    fetch(GAS_URL, { method:'POST',
 *      headers:{'Content-Type':'text/plain;charset=utf-8'},
 *      body: JSON.stringify({ action, token, data }) })
 * ============================================================
 */

/**
 * Daftar rute (dibangun saat dipanggil agar aman terhadap urutan file .gs). roles:
 *  'pub'  = tanpa login
 *  'staf' = operator / guru / kepsek
 *  'ortu' = portal orang tua
 *  array  = peran tertentu
 * w: true = operasi tulis (pakai LockService)
 */
var _ROUTES = null;
function routes_() {
  if (_ROUTES) return _ROUTES;
  _ROUTES = {
  ping:                { roles: 'pub', fn: function () { return { pong: true, v: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') }; } },
  login:               { roles: 'pub', fn: apiLogin_ },
  loginOrtu:           { roles: 'pub', fn: apiLoginOrtu_ },
  loginDemo:           { roles: 'pub', fn: apiLoginDemo_ },
  loginSuperadmin:     { roles: 'pub', fn: apiLoginSuperadmin_ },
  mintaReset:          { roles: 'pub', fn: apiMintaReset_ },   // v1.17.0: lupa sandi → permintaan untuk operator
  verifikasi:          { roles: 'pub', fn: apiVerifikasi_ },
  infoSekolah:         { roles: 'pub', fn: apiInfoSekolah_ },
  ujiNotif:            { roles: ['operator'], fn: apiUjiNotif_ },
  buatCadangan:        { roles: ['operator'], fn: apiBuatCadangan_ },
  eksporCadangan:      { roles: ['operator'], fn: apiEksporCadangan_ },

  boot:                { roles: 'staf', fn: apiBoot_ },
  gantiSandi:          { roles: 'staf', fn: apiGantiSandi_, w: true },

  // ---- Master data (operator) ----
  simpanPengaturan:    { roles: ['operator'], fn: apiSimpanPengaturan_, w: true },
  simpanPredikat:      { roles: ['operator'], fn: apiSimpanPredikat_, w: true },
  simpanPeriode:       { roles: ['operator'], fn: apiSimpanPeriode_, w: true },
  simpanPengguna:      { roles: ['operator'], fn: apiSimpanPengguna_, w: true },
  resetSandiPengguna:  { roles: ['operator'], fn: apiResetSandiPengguna_, w: true },
  abaikanMintaReset:   { roles: ['operator'], fn: apiAbaikanMintaReset_, w: true },   // v1.17.0
  daftarSiswa:         { roles: ['operator', 'kepsek'], fn: apiDaftarSiswa_ },
  simpanSiswa:         { roles: ['operator'], fn: apiSimpanSiswa_, w: true },
  importSiswa:         { roles: ['operator'], fn: apiImportSiswa_, w: true },
  buatPinOrtu:         { roles: ['operator'], fn: apiBuatPinOrtu_, w: true },
  simpanRombel:        { roles: ['operator'], fn: apiSimpanRombel_, w: true },
  hapusRombel:         { roles: ['operator'], fn: apiHapusRombel_, w: true },
  setAnggota:          { roles: ['operator'], fn: apiSetAnggota_, w: true },
  naikKelas:           { roles: ['operator'], fn: apiNaikKelas_, w: true },
  simpanMapel:         { roles: ['operator'], fn: apiSimpanMapel_, w: true },
  simpanMapelRombel:   { roles: ['operator'], fn: apiSimpanMapelRombel_, w: true },
  terapkanBobot:       { roles: ['operator'], fn: apiTerapkanBobot_, w: true },
  hapusMapelRombel:    { roles: ['operator'], fn: apiHapusMapelRombel_, w: true },
  simpanEkskul:        { roles: ['operator'], fn: apiSimpanEkskul_, w: true },
  migrasiPindai:       { roles: ['operator'], fn: apiMigrasiPindai_ },
  migrasiJalankan:     { roles: ['operator'], fn: apiMigrasiJalankan_, w: true },
  // v1.11.0: dokumen administrasi & privasi
  bukuInduk:           { roles: ['operator', 'kepsek'], fn: apiBukuInduk_ },
  pratinjauRetensi:    { roles: ['operator'], fn: apiPratinjauRetensi_ },
  jalankanRetensi:     { roles: ['operator'], fn: apiJalankanRetensi_, w: true },

  // ---- Rombel & buku nilai (guru) ----
  rombelDetail:        { roles: 'staf', fn: apiRombelDetail_ },
  bukuNilai:           { roles: 'staf', fn: apiBukuNilai_ },
  simpanTP:            { roles: 'staf', fn: apiSimpanTP_, w: true },
  salinTP:             { roles: 'staf', fn: apiSalinTP_, w: true },
  simpanNilai:         { roles: 'staf', fn: apiSimpanNilai_, w: 'sempit' },
  simpanDeskripsi:     { roles: 'staf', fn: apiSimpanDeskripsi_, w: 'sempit' },
  simpanBobot:         { roles: 'staf', fn: apiSimpanBobot_, w: true },
  simpanCatatanFormatif: { roles: 'staf', fn: apiSimpanCatatanFormatif_, w: 'sempit' },

  // ---- Wali kelas ----
  waliData:            { roles: 'staf', fn: apiWaliData_ },
  simpanWali:          { roles: 'staf', fn: apiSimpanWali_, w: 'sempit' },
  kokurikuler:         { roles: 'staf', fn: apiKokurikuler_ },
  simpanKegiatan:      { roles: 'staf', fn: apiSimpanKegiatan_, w: true },
  hapusKegiatan:       { roles: 'staf', fn: apiHapusKegiatan_, w: true },
  simpanNilaiKoku:     { roles: 'staf', fn: apiSimpanNilaiKoku_, w: 'sempit' },
  // v1.15.0: Data Kokurikuler (tema, kegiatan lintas kelas, kelompok + koordinator) — Kokurikuler.gs
  dataKoku:            { roles: 'staf', fn: apiDataKoku_ },
  simpanTemaKoku:      { roles: ['operator'], fn: apiSimpanTemaKoku_, w: true },
  hapusTemaKoku:       { roles: ['operator'], fn: apiHapusTemaKoku_, w: true },
  simpanKegiatanLintas: { roles: ['operator'], fn: apiSimpanKegiatanLintas_, w: true },
  simpanKelompokKoku:  { roles: ['operator'], fn: apiSimpanKelompokKoku_, w: true },
  hapusKelompokKoku:   { roles: ['operator'], fn: apiHapusKelompokKoku_, w: true },
  kokuKelompok:        { roles: 'staf', fn: apiKokuKelompok_ },
  // v1.16.0: Tampilan Rapor (urutan & kelompok mapel, logo/TTD/stempel, pengaturan cetak) — TampilanRapor.gs
  aturRapor:           { roles: ['operator'], fn: apiAturRapor_ },
  simpanKelompokMapel: { roles: ['operator'], fn: apiSimpanKelompokMapel_, w: true },
  simpanUrutanMapel:   { roles: ['operator'], fn: apiSimpanUrutanMapel_, w: true },
  resetUrutanMapel:    { roles: ['operator'], fn: apiResetUrutanMapel_, w: true },
  unggahAset:          { roles: ['operator'], fn: apiUnggahAset_, w: true },
  hapusAset:           { roles: ['operator'], fn: apiHapusAset_, w: true },
  aset:                { roles: 'staf', fn: apiAset_ },
  leger:               { roles: 'staf', fn: apiLeger_ },
  raporData:           { roles: 'staf', fn: apiRaporData_ },
  eksporERapor:        { roles: 'staf', fn: apiEksporERapor_ },
  ajukanRapor:         { roles: 'staf', fn: apiAjukanRapor_, w: true },
  ingatkanGuru:        { roles: 'staf', fn: apiIngatkanGuru_ },
  laporGalat:          { roles: 'any', fn: apiLaporGalat_ },
  laporanGalat:        { roles: ['operator'], fn: function () { return laporanGalatHarian(true); } },

  // ---- Kepala sekolah & operator ----
  progres:             { roles: 'staf', fn: apiProgres_ },
  setujuiRapor:        { roles: ['kepsek'], fn: apiSetujuiRapor_, w: true },
  kembalikanRapor:     { roles: ['kepsek'], fn: apiKembalikanRapor_, w: true },
  kunciRapor:          { roles: ['operator'], fn: apiKunciRapor_, w: true },
  bukaKunciRapor:      { roles: ['operator'], fn: apiBukaKunciRapor_, w: true },
  auditLog:            { roles: ['operator', 'kepsek'], fn: apiAuditLog_ },

  // ---- Portal orang tua ----
  ortuRapor:           { roles: 'ortu', fn: apiOrtuRapor_ },
  tandaTerima:         { roles: 'ortu', fn: apiTandaTerima_, w: true },

  // ---- v1.14.0: Pesan WA/email, blast, CRM kontak (Pesan.gs) ----
  pesanInfo:           { roles: 'staf', fn: apiPesanInfo_ },
  blastSasaran:        { roles: 'staf', fn: apiBlastSasaran_ },
  buatBlast:           { roles: 'staf', fn: apiBuatBlast_, w: true },
  daftarBlast:         { roles: 'staf', fn: apiDaftarBlast_ },
  hentikanBlast:       { roles: 'staf', fn: apiHentikanBlast_, w: true },
  riwayatPesan:        { roles: ['operator', 'kepsek'], fn: apiRiwayatPesan_ },
  prosesAntrian:       { roles: ['operator'], fn: apiProsesAntrian_ },
  crmDaftar:           { roles: 'staf', fn: apiCrmDaftar_ },
  crmSinkron:          { roles: ['operator', 'kepsek'], fn: apiCrmSinkron_, w: true },
  crmSimpan:           { roles: 'staf', fn: apiCrmSimpan_, w: true },
  crmHapus:            { roles: ['operator'], fn: apiCrmHapus_, w: true },
  crmGabung:           { roles: ['operator'], fn: apiCrmGabung_, w: true },
  crmInteraksi:        { roles: 'staf', fn: apiCrmInteraksi_ },
  crmCatatInteraksi:   { roles: 'staf', fn: apiCrmCatatInteraksi_, w: true },
  cekNomorWA:          { roles: ['operator', 'kepsek'], fn: apiCekNomorWA_ },

  // ---- v1.14.0: Superadmin (Superadmin.gs) ----
  saInfo:              { roles: ['superadmin'], fn: apiSaInfo_ },
  saSimpanToken:       { roles: ['superadmin'], fn: apiSaSimpanToken_, w: true },
  saSimpanNotif:       { roles: ['superadmin'], fn: apiSaSimpanNotif_, w: true },
  saUjiWA:             { roles: ['superadmin'], fn: apiSaUjiWA_ },
  saPasangPemicu:      { roles: ['superadmin'], fn: apiSaPasangPemicu_, w: true },

  // ---- Batch: beberapa panggilan baca dalam 1 eksekusi ----
  batch:               { roles: 'any', fn: null }
  };
  return _ROUTES;
}

var BATAS_PERMINTAAN = 8 * 1024 * 1024;   // 8 MB — impor/migrasi terbesar jauh di bawah ini

function doGet(e) {
  var p = (e && e.parameter) || {};
  var body = { action: p.action || 'ping', data: p.kode ? { kode: p.kode } : {} };
  if (body.action !== 'ping' && body.action !== 'verifikasi' && body.action !== 'infoSekolah') {
    return keluar_(fail_('Gunakan metode POST untuk aksi ini.', 'METODE'));
  }
  return jalankan_(body);
}

function doPost(e) {
  var body = {};
  var isi = (e && e.postData && e.postData.contents) || '{}';
  if (isi.length > BATAS_PERMINTAAN) return keluar_(fail_('Permintaan terlalu besar.', 'TERLALU_BESAR'));
  try {
    body = JSON.parse(isi);
  } catch (err) {
    return keluar_(fail_('Format permintaan tidak valid.', 'FORMAT'));
  }
  return jalankan_(body);
}

function jalankan_(body) {
  var t0 = Date.now(), res;
  try {
    if (body.action === 'batch') {
      var user = sesiDari_(body.token);
      if (!user) throw Gagal('Sesi berakhir. Silakan masuk lagi.', 'SESI');
      var calls = (body.data && body.data.calls) || [];
      if (calls.length > 12) throw Gagal('Terlalu banyak panggilan dalam satu batch.', 'BATCH');
      res = ok_(calls.map(function (c) { return bacaSatu_(c, user, body.token); }));
    } else {
      res = dispatch_(body);
      if (body.sesudah && body.sesudah.length) res.sesudah = bacaSesudah_(body, res);
    }
  } catch (err) {
    if (err && err.code) {
      res = fail_(err.message, err.code);
      if (err.code === 'SIBUK') hitungSibuk_();   // v1.9.0: dihitung untuk laporan harian
    } else {
      res = fail_(galatServer_(err, body.action, body.token), 'SERVER');
    }
  }
  // P4.1: notifikasi dikirim di luar kunci simpan; kegagalan kirim tidak memengaruhi respons
  try { kirimNotif_(); } catch (e) { console.warn('notifikasi: ' + e.message); }
  flushAudit_();
  res.ms = Date.now() - t0;
  res.v = APP_VERSION;
  return keluar_(res);
}

/** Satu aksi BACA di dalam batch/sesudah: hak akses tetap diperiksa, aksi tulis & publik ditolak, galatnya tidak menggagalkan yang lain. */
function bacaSatu_(c, user, token) {
  c = c || {};
  try {
    var r = routes_()[c.action];
    if (!r || r.w || !r.fn || r.roles === 'pub') throw Gagal('Aksi batch tidak diizinkan: ' + c.action, 'BATCH');
    cekPeran_(user, r.roles);
    return ok_(r.fn(c.data || {}, user));
  } catch (err) {
    if (err && err.code) return fail_(err.message, err.code);
    return fail_(galatServer_(err, 'batch:' + c.action, token), 'SERVER');
  }
}

/**
 * v1.18.0: bacaan yang pasti dibutuhkan setelah masuk/menyimpan dijawab dalam perjalanan yang sama
 * (satu perjalanan ke Apps Script ±2 detik). Dikerjakan di luar kunci simpan; paling banyak 4 bacaan.
 * Aksinya sendiri sudah berhasil, jadi kegagalan membaca tidak pernah mengubah jawabannya.
 */
function bacaSesudah_(body, res) {
  try {
    var masuk = /^login/.test(body.action);
    var token = masuk ? (res.data && res.data.token) : body.token;
    var user = sesiDari_(token);
    if (!user) return [];
    return [].slice.call(body.sesudah, 0, 4).map(function (c) { return bacaSatu_(c, user, token); });
  } catch (err) { console.warn('sesudah: ' + err.message); return []; }
}

/**
 * Galat internal: detail ke log server (Eksekusi) dan sheet Galat; klien menerima pesan umum + nomor rujukan.
 * Mengembalikan pesan untuk klien.
 */
function galatServer_(err, aksi, token) {
  var ref = acak_(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
  console.error('[' + ref + '] ' + aksi + ': ' + (err && err.stack ? err.stack : err));
  catatGalat_({ sumber: 'server', aksi: aksi, kode: ref, pesan: err && err.message ? err.message : String(err),
    detail: err && err.stack ? err.stack : '', pengguna: penggunaToken_(token) });
  return 'Terjadi kesalahan di server. Coba lagi; bila berulang, sampaikan kode ' + ref + ' ke operator.';
}
function penggunaToken_(token) {
  try { var p = token ? verifyToken_(token) : null; return p ? (p.n || '') + ' (' + (p.u || p.s || '-') + ')' : '-'; }
  catch (e) { return '-'; }
}

function dispatch_(body) {
  var r = routes_()[body.action];
  if (!r || !r.fn) throw Gagal('Aksi tidak dikenal: ' + body.action, 'AKSI');
  var user = null;
  if (r.roles !== 'pub') {
    user = sesiDari_(body.token);
    if (!user) throw Gagal('Sesi berakhir. Silakan masuk lagi.', 'SESI');
    cekPeran_(user, r.roles);
  }
  var data = body.data || {};
  if (user && user.dm && punya_(user, 'superadmin') && r.w) throw Gagal('Mode demo superadmin hanya untuk melihat-lihat. Perubahan tidak disimpan.', 'DEMO');
  // w: true → seluruh aksi di bawah kunci; w: 'sempit' → aksi mengatur kuncinya sendiri lewat kritis_ (v1.8.0)
  if (r.w === true) return ok_(denganKunci_(function () { return r.fn(data, user); }));
  return ok_(r.fn(data, user));
}

function keluar_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Sesi & peran ---------- */
function sesiDari_(token) {
  var p = verifyToken_(token);
  if (!p) return null;
  if (p.dm && !modeDemo_()) return null;   // sesi demo otomatis berakhir saat mode demo dimatikan
  // Token hanya berlaku selama akunnya masih ada & aktif, dan perannya masih dimiliki
  // (mis. akun dihapus/dinonaktifkan langsung di spreadsheet, atau peran dicabut).
  if (p.u === DEMO_SA_ID) return p.dm ? p : null;   // v1.14.0: tur superadmin mode demo (hanya lihat)
  if (p.u && p.u !== 'darurat') {
    var u = cariId_('Pengguna', p.u);
    if (!u || String(u.aktif).toLowerCase() === 'false' || u.aktif === false) return null;
    var kini = peranList_(u.peran);
    if ((p.r || []).some(function (r) { return kini.indexOf(r) < 0; })) return null;
  } else if (p.s) {
    if (!cariId_('Siswa', p.s)) return null;
  }
  return p;
}

function punya_(user, peran) {
  if (!user || !user.r) return false;
  if (user.r.indexOf(peran) > -1) return true;
  // v1.14.0: superadmin berada di atas operator → memegang semua hak operator (bukan hak kepala sekolah)
  return peran === 'operator' && user.r.indexOf('superadmin') > -1;
}

function cekPeran_(user, roles) {
  if (roles === 'any') return;
  if (roles === 'ortu') {
    if (!punya_(user, 'ortu')) throw Gagal('Akses khusus orang tua.', 'AKSES');
    return;
  }
  if (punya_(user, 'ortu')) throw Gagal('Akses ditolak untuk akun orang tua.', 'AKSES');
  if (roles === 'staf') return;
  for (var i = 0; i < roles.length; i++) if (punya_(user, roles[i])) return;
  // operator boleh menjalankan semua aksi staf kecuali persetujuan kepala sekolah
  throw Gagal('Anda tidak memiliki hak untuk aksi ini.', 'AKSES');
}

/* ============================================================
 *  AUTENTIKASI
 * ============================================================ */
function apiLogin_(d) {
  var email = str_(d.email).toLowerCase();
  var sandi = String(d.password || '');
  if (!email || !sandi) throw Gagal('Email dan kata sandi wajib diisi.', 'VALIDASI');
  if (email.length > 254 || sandi.length > 200) throw Gagal('Email atau kata sandi salah.', 'LOGIN');
  cekKunciLogin_(email);

  // Akses darurat (dibuat saat setup, hanya di Script Properties)
  if (email === prop_('EMERGENCY_USER', 'darurat') && d.mode !== 'superadmin') {
    if (!cekSandi_('darurat', sandi)) { catatGagalLogin_(email); throw Gagal('Email atau kata sandi salah.', 'LOGIN'); }
    resetGagalLogin_(email);
    var tokD = buatSesi_({ u: 'darurat', r: ['operator'], n: 'Akses Darurat' }, 2);
    audit_({ u: 'darurat', n: 'Akses Darurat' }, 'LOGIN_DARURAT', 'Pengguna', 'darurat');
    return { token: tokD, user: { id: 'darurat', nama: 'Akses Darurat', peran: ['operator'], email: email },
      boot: bootAman_({ u: 'darurat', r: ['operator'], n: 'Akses Darurat' }) };
  }

  var u = null;
  bacaTabel_('Pengguna').forEach(function (r) {
    if (String(r.email).toLowerCase() === email) u = r;
  });
  // sandi selalu diperiksa (akun tidak ada pun) → lama respons sama, email tidak bisa ditebak dari waktunya
  var sandiBenar = cekSandi_(u ? u.id : '__tidak_ada__', sandi);
  if (!u || String(u.aktif).toLowerCase() === 'false' || u.aktif === false || !sandiBenar) {
    catatGagalLogin_(email);
    throw Gagal('Email atau kata sandi salah.', 'LOGIN');
  }
  resetGagalLogin_(email);
  var peran = String(u.peran || 'guru').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  // v1.14.0: akun superadmin punya pintu masuk sendiri (#/superadmin), sesinya lebih pendek
  var sa = peran.indexOf('superadmin') > -1;
  if (sa !== (d.mode === 'superadmin')) {
    if (sa) throw Gagal('Akun ini adalah akun Superadmin. Masuk lewat halaman "Masuk Superadmin".', 'SUPERADMIN');
    throw Gagal('Akun ini bukan akun Superadmin. Masuk lewat halaman masuk guru/staf.', 'LOGIN');
  }
  hapusMintaReset_(u.id);   // v1.17.0: sudah bisa masuk → permintaan reset tidak perlu lagi
  var token = buatSesi_({ u: u.id, r: peran, n: u.nama }, sa ? SESI_SUPERADMIN_JAM : SESI_JAM);
  if (sa) audit_({ u: u.id, n: u.nama }, 'LOGIN_SUPERADMIN', 'Pengguna', u.id);
  // data boot ikut dikirim → hemat satu perjalanan ke server saat masuk
  return { token: token, user: { id: u.id, nama: u.nama, peran: peran, email: u.email, nip: u.nip },
    wajibGanti: prop_('GANTI_' + u.id) === '1',
    boot: bootAman_({ u: u.id, r: peran, n: u.nama }) };
}

/** v1.14.0: pintu masuk superadmin (halaman #/superadmin). Pemeriksaan sandi & batas percobaan sama dengan login biasa. */
function apiLoginSuperadmin_(d) {
  return apiLogin_({ email: d.email, password: d.password, mode: 'superadmin' });
}

function bootAman_(user) {
  try { return apiBoot_({}, user); } catch (e) { return null; }
}

function apiLoginOrtu_(d) {
  var nisn = str_(d.nisn), pin = str_(d.pin);
  if (!nisn || !pin) throw Gagal('NISN dan PIN wajib diisi.', 'VALIDASI');
  if (!/^\d{1,20}$/.test(nisn) || pin.length > 20) throw Gagal('NISN atau PIN salah. Minta PIN ke wali kelas/operator sekolah.', 'LOGIN');
  cekKunciLogin_('o_' + nisn);
  var s = null;
  bacaTabel_('Siswa').forEach(function (r) { if (String(r.nisn) === nisn) s = r; });
  var pinBenar = cekSandi_('ortu_' + (s ? s.id : '__tidak_ada__'), pin);   // selalu dihitung (waktu respons sama)
  if (!s || !pinBenar) {
    catatGagalLogin_('o_' + nisn);
    throw Gagal('NISN atau PIN salah. Minta PIN ke wali kelas/operator sekolah.', 'LOGIN');
  }
  resetGagalLogin_('o_' + nisn);
  var token = buatSesi_({ s: s.id, r: ['ortu'], n: s.nama }, SESI_ORTU_JAM);
  return { token: token, user: { id: s.id, nama: s.nama, peran: ['ortu'] } };
}

function apiGantiSandi_(d, user) {
  if (user.dm) throw Gagal('Akun demo tidak bisa mengganti kata sandi.', 'AKSES');
  if (user.u === 'darurat') throw Gagal('Akun darurat tidak bisa ganti sandi dari aplikasi. Gunakan resetAksesDarurat() di editor.', 'AKSES');
  if (!cekSandi_(user.u, String(d.lama || ''))) throw Gagal('Kata sandi lama salah.', 'VALIDASI');
  var baru = String(d.baru || '');
  if (baru.length < 8) throw Gagal('Kata sandi baru minimal 8 karakter.', 'VALIDASI');
  if (baru === String(d.lama || '')) throw Gagal('Kata sandi baru harus berbeda dari sandi lama.', 'VALIDASI');
  setSandi_(user.u, baru);
  delProp_('GANTI_' + user.u);
  revokeAll_(user.u);
  audit_(user, 'GANTI_SANDI', 'Pengguna', user.u);
  var token = buatSesi_({ u: user.u, r: user.r, n: user.n }, punya_(user, 'superadmin') ? SESI_SUPERADMIN_JAM : SESI_JAM);
  return { token: token };
}

function apiInfoSekolah_() {
  // Data publik untuk halaman depan/masuk (P2.1). Nomor WA operator sengaja publik agar orang tua & guru bisa menghubungi (P2.6).
  var p = pengaturan_();
  var wa = String(p.wa_operator || '').replace(/\D/g, '');
  if (wa.charAt(0) === '0') wa = '62' + wa.slice(1);
  var per = null;
  try { per = periodeAktif_(); } catch (e) { per = null; }
  var ta = per ? 'TA ' + per.tahun_ajaran + ' · Semester ' + per.semester + (String(per.semester) === '1' ? ' (Ganjil)' : ' (Genap)') : '';
  return { nama: p.nama_sekolah || '', npsn: p.npsn || '', logo: p.logo_url || '', kota: p.kota || '', alamat: p.alamat || '', wa: wa.length >= 9 ? wa : '', ta: ta,
    demo: daftarDemo_(),
    // v1.11.0: halaman Privasi
    privasi: { kontak: str_(p.privasi_kontak), email: str_(p.email), telepon: str_(p.telepon), bulan: bulanRetensi_() } };
}

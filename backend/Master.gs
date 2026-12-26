/* ######################## Master ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Master.gs
 *  Boot data, pengaturan, periode, pengguna, siswa, rombel,
 *  mapel, pengampu, ekstrakurikuler.
 * ============================================================
 */

var KUNCI_PENGATURAN = ['nama_sekolah', 'npsn', 'nss', 'yayasan', 'alamat', 'desa', 'kecamatan', 'kota', 'provinsi',
  'kode_pos', 'telepon', 'email', 'website', 'kepala_sekolah', 'nip_kepsek', 'pemda', 'dinas', 'logo_url',
  'logo_pemda_url', 'deskripsi_nama', 'deskripsi_jumlah_tp', 'kalimat_bimbingan', 'kktp_default', 'kertas', 'wa_operator',
  'tampil_ranking', 'jenjang', 'notif_email', 'notif_wa', 'url_aplikasi', 'mode_demo', 'email_laporan_galat',
  'aturan_remedial', 'bobot_bawaan', 'label_kokurikuler', 'privasi_kontak', 'retensi_kontak_bulan', 'retensi_otomatis',
  // v1.16.0: pengaturan cetak rapor (TampilanRapor.gs). Id gambar (logo_id, ttd_kepsek_id, …) hanya lewat unggahAset.
  'margin_atas', 'margin_bawah', 'margin_kiri', 'margin_kanan', 'posisi_ttd_kepsek', 'isi_ttd', 'tampil_nama_wali', 'judul_kelompok_mapel', 'kop_rapor', 'halaman_awal'];

function bool_(v) {
  return v === true || v === 1 || /^(true|ya|y|1|aktif)$/i.test(String(v));
}

function faseDari_(tingkat) {
  var t = Number(tingkat);
  return t <= 2 ? 'A' : t <= 4 ? 'B' : 'C';
}

function periodeAktif_() {
  var ps = bacaTabel_('Periode');
  var a = ps.filter(function (p) { return bool_(p.aktif); });
  return a[0] || ps[ps.length - 1] || null;
}

function cariPeriode_(id) {
  var p = id ? cariId_('Periode', id) : periodeAktif_();
  if (!p) throw Gagal('Periode (tahun ajaran/semester) belum dibuat. Operator perlu membuat periode dulu.', 'DATA');
  return p;
}

function peranList_(s) {
  return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
}

/* ---------- Hak akses rombel & mapel-rombel ---------- */
function mengajarDi_(user, rombelId) {
  return bacaTabel_('MapelRombel').some(function (m) { return m.rombel_id === rombelId && m.guru_id === user.u; });
}

function aksesRombel_(user, rombelId, tulis) {
  var rb = cariId_('Rombel', rombelId);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  if (punya_(user, 'operator') || rb.wali_id === user.u) return rb;
  if (!tulis && (punya_(user, 'kepsek') || mengajarDi_(user, rombelId))) return rb;
  throw Gagal(tulis ? 'Hanya wali kelas ' + rb.nama + ' atau operator yang bisa mengubah data ini.'
                    : 'Anda tidak memiliki akses ke rombel ' + rb.nama + '.', 'AKSES');
}

function aksesMr_(user, mrId, tulis) {
  var mr = cariId_('MapelRombel', mrId);
  if (!mr) throw Gagal('Mapel pada rombel ini tidak ditemukan.', 'DATA');
  var rb = cariId_('Rombel', mr.rombel_id);
  if (punya_(user, 'operator') || mr.guru_id === user.u || (!mr.guru_id && rb && rb.wali_id === user.u)) return { mr: mr, rb: rb };
  if (!tulis && (punya_(user, 'kepsek') || (rb && rb.wali_id === user.u))) return { mr: mr, rb: rb };
  throw Gagal('Anda bukan guru pengampu mapel ini.', 'AKSES');
}

/* ============================================================
 *  BOOT — satu panggilan untuk seluruh data awal aplikasi
 * ============================================================ */
function apiBoot_(d, user) {
  var p = pengaturan_();
  var periode = bacaTabel_('Periode');
  var aktif = periodeAktif_();
  var semuaRombel = bacaTabel_('Rombel');
  var semuaMr = bacaTabel_('MapelRombel');
  var adminLihat = punya_(user, 'operator') || punya_(user, 'kepsek');

  var rombel = semuaRombel.filter(function (rb) {
    if (adminLihat) return true;
    return rb.wali_id === user.u || semuaMr.some(function (m) { return m.rombel_id === rb.id && m.guru_id === user.u; });
  });
  var idsRb = rombel.map(function (r) { return r.id; });
  var mr = semuaMr.filter(function (m) {
    if (idsRb.indexOf(m.rombel_id) < 0) return false;
    if (adminLihat) return true;
    var rb = cariId_('Rombel', m.rombel_id);
    return m.guru_id === user.u || (rb && rb.wali_id === user.u);
  });
  var anggota = bacaTabel_('Anggota');
  var jml = {};
  anggota.forEach(function (a) {
    if (a.status === 'keluar' || a.status === 'pindah') return;
    jml[a.rombel_id] = (jml[a.rombel_id] || 0) + 1;
  });

  var pengguna = bacaTabel_('Pengguna').map(function (u) {
    var o = { id: u.id, nama: u.nama, nip: u.nip, peran: peranList_(u.peran), aktif: bool_(u.aktif) };
    if (punya_(user, 'operator')) { o.email = u.email; o.telp = u.telp || ''; }
    if (o.peran.indexOf('superadmin') > -1 && !punya_(user, 'superadmin')) { o.email = ''; o.telp = ''; }   // v1.14.0
    return o;
  });
  var status = bacaTabel_('StatusRapor').filter(function (s) { return idsRb.indexOf(s.rombel_id) > -1; });

  var me = { id: user.u, nama: user.n, peran: user.r };
  var meRow = cariId_('Pengguna', user.u);
  if (meRow) { me.email = meRow.email; me.nip = meRow.nip; }

  // status mode demo (operator): sakelar bisa menyala tapi mati otomatis bila data asli terdeteksi
  var demoInfo = null;
  if (punya_(user, 'operator') && String(p.mode_demo || '') === 'ya') {
    var alasan = alasanDemoMati_();
    demoInfo = { aktif: !alasan, alasan: alasan };
  }
  return {
    me: me,
    demo: demoInfo,
    pengaturan: p,
    periode: periode.map(function (x) { var o = copy_(x); o.aktif = bool_(x.aktif); return o; }),
    periodeAktif: aktif ? aktif.id : null,
    rombel: rombel.map(function (r) { var o = copy_(r); o.jumlah = jml[r.id] || 0; return o; }),
    mapelRombel: (function () {
      // jumlah peserta per mapel (mapel agama hanya untuk siswa seagama) → menu guru tidak berisi mapel kosong
      var petaSiswa = petaId_('Siswa'), petaMapel = petaId_('Mapel'), perRombel = {};
      anggota.forEach(function (a) { (perRombel[a.rombel_id] = perRombel[a.rombel_id] || []).push(a); });
      return mr.map(function (m) {
        var o = copy_(m);
        o.jumlah = pesertaMr_(m, petaMapel[m.mapel_id], perRombel[m.rombel_id] || [], petaSiswa).length;
        return o;
      });
    })(),
    mapel: bacaTabel_('Mapel').map(function (x) { var o = copy_(x); o.aktif = bool_(x.aktif); return o; }),
    predikat: bacaTabel_('Predikat').map(copy_).sort(function (a, b) { return Number(b.nilai_min) - Number(a.nilai_min); }),
    dimensi: bacaTabel_('Dimensi').map(copy_),
    temaKoku: temaKokuSemua_(),   // v1.15.0
    kokuSaya: aktif ? kelompokKoku_(function (g) { return g.periode_id === aktif.id && g.koordinator_id === user.u; }).length : 0,   // v1.15.0: koordinator kelompok
    ekskul: bacaTabel_('Ekskul').map(function (x) { var o = copy_(x); o.wajib = bool_(x.wajib); return o; }),
    pengguna: pengguna,
    mintaReset: daftarMintaReset_(user),   // v1.17.0: hanya operator/superadmin
    fonnte: punya_(user, 'operator') ? !!prop_('FONNTE_TOKEN') : undefined,
    superadmin: punya_(user, 'superadmin') ? { ada: true } : (punya_(user, 'operator') ? { ada: adaSuperadmin_() } : undefined),   // v1.14.0
    pesan: aksesPesan_(user),   // v1.14.0: menu Pesan & Kontak yang boleh dipakai peran ini   // hanya status ada/tidak, token tidak pernah dikirim
    status: status.map(copy_),
    serverTime: nowIso_()
  };
}

function copy_(o) {
  var r = {};
  Object.keys(o).forEach(function (k) { if (k !== '_r') r[k] = o[k]; });
  return r;
}

/* ---------- Pengaturan & predikat ---------- */
var KUNCI_URL = ['logo_url', 'logo_pemda_url', 'website', 'url_aplikasi'];
function apiSimpanPengaturan_(d, user) {
  var items = [];
  Object.keys(d || {}).forEach(function (k) {
    if (KUNCI_PENGATURAN.indexOf(k) < 0) return;
    var v = str_(d[k]).slice(0, 2000);
    // alamat web hanya https:// (atau http://) — tolak javascript:, data:, dan sejenisnya
    if (KUNCI_URL.indexOf(k) > -1 && v && !/^https?:\/\/[^\s"'<>`]+$/i.test(v)) throw Gagal('Alamat "' + k + '" harus diawali https:// dan tanpa spasi.', 'VALIDASI');
    items.push({ key: k, value: v });
  });
  if (!items.length) throw Gagal('Tidak ada pengaturan yang disimpan.', 'VALIDASI');
  // v1.8.0: pengaturan yang mengubah kalimat deskripsi ikut terkunci selama rapor menunggu persetujuan
  var lama = pengaturan_();
  var ubahDesk = items.filter(function (it) {
    if (it.key === 'deskripsi_jumlah_tp' && ['1', '2', '3'].indexOf(it.value) < 0) throw Gagal('Jumlah TP per kalimat deskripsi harus 1, 2, atau 3.', 'VALIDASI');
    if (it.key === 'email_laporan_galat' && it.value) {
      var daftarEmail = it.value.split(/[\s,;]+/).filter(Boolean);
      if (daftarEmail.length > 3 || daftarEmail.some(function (x) { return !POLA_EMAIL.test(x); })) {
        throw Gagal('Email laporan galat tidak valid. Isi paling banyak 3 alamat email, dipisah koma.', 'VALIDASI');
      }
      it.value = daftarEmail.join(', ');
    }
    // v1.10.0
    if (it.key === 'aturan_remedial' && ['kktp', 'tertinggi', 'rata'].indexOf(it.value) < 0) throw Gagal('Aturan remedial harus kktp, tertinggi, atau rata.', 'VALIDASI');
    if (it.key === 'bobot_bawaan') it.value = normBobot_(it.value).join(',');
    if (it.key === 'label_kokurikuler') it.value = normLabelKoku_(it.value).join(',');
    // v1.11.0: privasi & retensi
    if (it.key === 'retensi_kontak_bulan') {
      var bln = Math.round(Number(it.value));
      if (!(bln >= 1 && bln <= 120)) throw Gagal('Masa simpan nomor HP orang tua harus 1 sampai 120 bulan.', 'VALIDASI');
      it.value = String(bln);
    }
    if (it.key === 'retensi_otomatis' && ['ya', 'tidak'].indexOf(it.value) < 0) throw Gagal('Retensi otomatis harus ya atau tidak.', 'VALIDASI');
    if (CETAK_AWAL[it.key] !== undefined) it.value = normCetak_(it.key, it.value);   // v1.16.0
    // pengaturan yang belum tersimpan (database lama sebelum setup diulang) dibandingkan dengan nilai bawaannya
    var lamaV = lama[it.key] === undefined && PENGATURAN_AWAL[it.key] ? PENGATURAN_AWAL[it.key][0] : str_(lama[it.key]);
    return KUNCI_DESKRIPSI.indexOf(it.key) > -1 && lamaV !== it.value;
  });
  if (ubahDesk.length) {
    var antre = raporDiajukan_();
    var namaAturan = ubahDesk.some(function (it) { return ['deskripsi_nama', 'deskripsi_jumlah_tp', 'kalimat_bimbingan'].indexOf(it.key) > -1; })
      ? 'Pengaturan deskripsi' : 'Aturan ini';
    if (antre.length) throw Gagal(namaAturan + ' belum bisa diubah karena rapor ' + antre.join(', ') +
      ' sedang menunggu persetujuan kepala sekolah. Rapor yang sudah disetujui tidak terpengaruh.', 'TERKUNCI');
  }
  var labelBaru = items.filter(function (it) { return it.key === 'label_kokurikuler'; })[0];
  if (labelBaru) {
    var lamaL = String(lama.label_kokurikuler || LABEL_KOKU_BAWAAN.join(',')).split(',').map(function (x) { return x.trim(); });
    gantiLabelKokurikuler_(lamaL.length === 4 ? lamaL : LABEL_KOKU_BAWAAN, labelBaru.value.split(','));
  }
  upsert_('Pengaturan', 'key', items, ['value']);
  audit_(user, 'SIMPAN_PENGATURAN', 'Pengaturan', '', d);
  return pengaturan_();
}

// pengaturan yang mengubah isi rapor: terkunci selama ada rapor yang menunggu persetujuan
var KUNCI_DESKRIPSI = ['deskripsi_nama', 'deskripsi_jumlah_tp', 'kalimat_bimbingan', 'aturan_remedial', 'label_kokurikuler'];

/** v1.10.0: "1, 0 ,1" → [1, 0, 1]; tiap bobot 0–10, minimal satu > 0. */
function normBobot_(v) {
  var a = String(v || '').split(/[\s,;:]+/).filter(function (x) { return x !== ''; }).map(Number);
  if (a.length !== 3 || a.some(function (x) { return isNaN(x) || x < 0 || x > 10; }) || !(a[0] + a[1] + a[2] > 0)) {
    throw Gagal('Bobot bawaan harus 3 angka 0–10 (TP, LM, SAS), minimal satu lebih dari 0. Contoh: 1,0,1.', 'VALIDASI');
  }
  return a;
}
function bobotBawaan_() {
  try { return normBobot_(pengaturan_().bobot_bawaan || '1,1,1'); } catch (e) { return [1, 1, 1]; }
}
/** v1.10.0: tepat 4 label berbeda, tertinggi ke terendah. */
function normLabelKoku_(v) {
  var a = String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var unik = {};
  a.forEach(function (x) { unik[x.toLowerCase()] = 1; });
  if (a.length !== 4 || Object.keys(unik).length !== 4 || a.some(function (x) { return x.length > 30; })) {
    throw Gagal('Label kokurikuler harus 4 label berbeda (paling panjang 30 huruf), dipisah koma, dari tertinggi ke terendah.', 'VALIDASI');
  }
  return a;
}
/** Ganti label lama → label baru (menurut urutan) di semua capaian kokurikuler yang sudah diisi. */
function gantiLabelKokurikuler_(lama, baru) {
  var peta = {}, n = 0;
  lama.forEach(function (l, i) { if (baru[i] && l !== baru[i]) peta[l] = baru[i]; });
  if (!Object.keys(peta).length) return 0;
  var ids = ringkasBlok_('Kegiatan', 8).map(function (k) { return String(k.id); });
  var semua = bacaBlok_('Kegiatan', ids);
  ids.forEach(function (id) {
    var k = semua[id];
    if (!k || !k.nilai) return;
    var ubah = false;
    Object.keys(k.nilai).forEach(function (aid) {
      var m = k.nilai[aid] || {};
      Object.keys(m).forEach(function (did) { if (peta[m[did]]) { m[did] = peta[m[did]]; ubah = true; } });
    });
    if (ubah) { tulisBlok_('Kegiatan', k); n++; }
  });
  return n;
}
var POLA_EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** Daftar "5A (SAS)" untuk rapor periode aktif yang sedang menunggu persetujuan. */
function raporDiajukan_() {
  var perP = periodeAktif_();
  if (!perP) return [];
  return bacaTabel_('StatusRapor').filter(function (x) { return x.periode_id === perP.id && x.status === 'diajukan'; })
    .map(function (x) { return (cariId_('Rombel', x.rombel_id) || {}).nama + ' (' + x.jenis + ')'; });
}

function apiSimpanPredikat_(d, user) {
  var perP = periodeAktif_();
  if (perP) {
    var antre = raporDiajukan_();
    if (antre.length) throw Gagal('Predikat belum bisa diubah karena rapor ' + antre.join(', ') +
      ' sedang menunggu persetujuan kepala sekolah. Rapor yang sudah disetujui tidak terpengaruh.', 'TERKUNCI');
  }
  var rows = (d.rows || []).map(function (r, i) {
    var mn = num_(r.nilai_min), mx = num_(r.nilai_max);
    if (mn === null || mx === null || mn > mx) throw Gagal('Rentang predikat baris ' + (i + 1) + ' tidak valid.', 'VALIDASI');
    if (!str_(r.label) || !str_(r.kalimat_awal)) throw Gagal('Label dan kalimat awal predikat wajib diisi.', 'VALIDASI');
    return { id: r.id || uid_('pd_'), urutan: i + 1, nilai_min: mn, nilai_max: mx, label: str_(r.label), kalimat_awal: str_(r.kalimat_awal) };
  });
  if (!rows.length) throw Gagal('Minimal satu predikat.', 'VALIDASI');
  hapusWhere_('Predikat', function () { return true; });
  tambah_('Predikat', rows);
  audit_(user, 'SIMPAN_PREDIKAT', 'Predikat', '', { jumlah: rows.length });
  return rows;
}

/* ---------- Periode ---------- */
function apiSimpanPeriode_(d, user) {
  wajib_(d, ['tahun_ajaran', 'semester']);
  if (!/^\d{4}\/\d{4}$/.test(str_(d.tahun_ajaran))) throw Gagal('Format tahun ajaran: 2025/2026', 'VALIDASI');
  var sem = Number(d.semester);
  if (sem !== 1 && sem !== 2) throw Gagal('Semester harus 1 atau 2.', 'VALIDASI');
  var id = d.id || uid_('pr_');
  var dup = bacaTabel_('Periode').filter(function (p) { return p.id !== id && p.tahun_ajaran === str_(d.tahun_ajaran) && Number(p.semester) === sem; });
  if (dup.length) throw Gagal('Periode ' + d.tahun_ajaran + ' semester ' + sem + ' sudah ada.', 'VALIDASI');
  var items = [{
    id: id, tahun_ajaran: str_(d.tahun_ajaran), semester: sem, aktif: bool_(d.aktif),
    tempat_rapor: str_(d.tempat_rapor), tgl_rapor_sts: str_(d.tgl_rapor_sts), tgl_rapor_sas: str_(d.tgl_rapor_sas)
  }];
  if (bool_(d.aktif)) {
    bacaTabel_('Periode').forEach(function (p) { if (p.id !== id && bool_(p.aktif)) items.push({ id: p.id, aktif: false }); });
  }
  upsert_('Periode', 'id', items.slice(0, 1));
  if (items.length > 1) upsert_('Periode', 'id', items.slice(1), ['aktif']);
  audit_(user, 'SIMPAN_PERIODE', 'Periode', id, items[0]);
  return bacaTabel_('Periode');
}

/* ---------- Pengguna ---------- */
/** v1.14.0: superadmin berada di atas operator. */
function adaSuperadmin_() {
  return bacaTabel_('Pengguna').some(function (u) { return bool_(u.aktif) && peranList_(u.peran).indexOf('superadmin') > -1; });
}
/**
 * Aturan kelola akun (v1.14.0):
 *  - akun superadmin hanya dibuat/diubah/direset oleh superadmin;
 *  - setelah ada superadmin, peran operator hanya bisa diberikan/dicabut, dan akun operator lain hanya bisa
 *    diubah/direset, oleh superadmin (sebelum ada superadmin, operator tetap bisa seperti versi lama);
 *  - superadmin terakhir tidak bisa menonaktifkan atau mencabut peran superadmin-nya sendiri.
 */
function cekKelolaAkun_(user, lama, peranBaru, d) {
  if (user && user.n === 'setup') return;   // pembuatan data contoh dari editor
  var sa = punya_(user, 'superadmin');
  var peranLama = lama ? peranList_(lama.peran) : [];
  var sentuhSA = peranBaru.indexOf('superadmin') > -1 || peranLama.indexOf('superadmin') > -1;
  if (sentuhSA && !sa) throw Gagal('Akun superadmin hanya bisa dikelola oleh superadmin.', 'AKSES');
  if (!sa && adaSuperadmin_()) {
    var sentuhOp = (peranBaru.indexOf('operator') > -1) !== (peranLama.indexOf('operator') > -1);
    var akunOpLain = lama && peranLama.indexOf('operator') > -1 && (!user || lama.id !== user.u);
    if (sentuhOp || akunOpLain) throw Gagal('Akun dan peran operator dikelola oleh superadmin. Minta superadmin sekolah untuk mengubahnya.', 'AKSES');
  }
  if (sa && lama && lama.id === user.u && peranLama.indexOf('superadmin') > -1) {
    var nonaktif = d.aktif !== undefined && !bool_(d.aktif);
    if ((nonaktif || peranBaru.indexOf('superadmin') < 0) && bacaTabel_('Pengguna').filter(function (u) {
      return u.id !== lama.id && bool_(u.aktif) && peranList_(u.peran).indexOf('superadmin') > -1; }).length === 0) {
      throw Gagal('Anda superadmin terakhir. Tambahkan superadmin lain dulu sebelum menonaktifkan atau mencabut peran ini.', 'VALIDASI');
    }
  }
}

/* ---------- v1.17.0: lupa sandi → permintaan reset untuk operator ----------
 * Pengguna mengetik emailnya di halaman masuk; permintaan disimpan di Script Properties (MINTA_RESET_<id pengguna>), paling
 * banyak satu per akun. Sandi tidak berubah sampai operator menekan "Reset sandi". Hilang saat sandi direset, permintaan
 * diabaikan, atau pemiliknya berhasil masuk. */
var MINTA_RESET_MAKS = 30;   // permintaan per jam untuk seluruh sekolah (aksi ini terbuka tanpa masuk)

function apiMintaReset_(d) {
  var email = str_(d.email).toLowerCase();
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw Gagal('Format email tidak valid.', 'VALIDASI');
  var c = CacheService.getScriptCache(), jam = 'mr_' + Math.floor(Date.now() / 3600e3), n = Number(c.get(jam) || 0) + 1;
  if (n > MINTA_RESET_MAKS) throw Gagal('Terlalu banyak permintaan reset sandi. Coba lagi satu jam lagi atau hubungi operator sekolah.', 'BATAS');
  c.put(jam, String(n), 3700);
  var u = bacaTabel_('Pengguna').filter(function (r) { return String(r.email).toLowerCase() === email; })[0];
  // superadmin mereset sandinya sendiri lewat resetSandiSuperadmin() di editor
  var kena = u && bool_(u.aktif) && peranList_(u.peran).indexOf('superadmin') < 0;
  // jawaban dan kerja server sama untuk email yang tidak terdaftar → halaman ini tidak bisa dipakai menebak akun
  var kunci = 'MINTA_RESET_' + (kena ? u.id : 'LAIN');
  setProp_(kunci, (kena && prop_(kunci)) || nowIso_());
  return { diterima: true };
}
function hapusMintaReset_(id) { if (prop_('MINTA_RESET_' + id)) delProp_('MINTA_RESET_' + id); }

/** Permintaan yang boleh ditangani pengguna ini (akun operator lain hanya oleh superadmin, sama dengan cekKelolaAkun_). */
function daftarMintaReset_(user) {
  if (!punya_(user, 'operator')) return undefined;
  var batasiOp = !punya_(user, 'superadmin') && adaSuperadmin_();
  return bacaTabel_('Pengguna').filter(function (u) {
    return prop_('MINTA_RESET_' + u.id) && bool_(u.aktif) && !(batasiOp && u.id !== user.u && peranList_(u.peran).indexOf('operator') > -1);
  }).map(function (u) { return { id: u.id, waktu: prop_('MINTA_RESET_' + u.id) }; })
    .sort(function (a, b) { return a.waktu < b.waktu ? -1 : 1; });
}
function apiAbaikanMintaReset_(d, user) {
  var u = cariId_('Pengguna', d.id);
  if (!u) throw Gagal('Pengguna tidak ditemukan.', 'DATA');
  cekKelolaAkun_(user, u, peranList_(u.peran), {});
  hapusMintaReset_(u.id);
  audit_(user, 'ABAIKAN_MINTA_RESET', 'Pengguna', u.id);
  return { id: u.id };
}

function apiSimpanPengguna_(d, user) {
  wajib_(d, ['email', 'nama']);
  var email = str_(d.email).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw Gagal('Format email tidak valid.', 'VALIDASI');
  var id = d.id || uid_('u_');
  var dup = bacaTabel_('Pengguna').filter(function (u) { return u.id !== id && String(u.email).toLowerCase() === email; });
  if (dup.length) throw Gagal('Email ' + email + ' sudah dipakai pengguna lain.', 'VALIDASI');
  var peran = (Array.isArray(d.peran) ? d.peran : peranList_(d.peran)).filter(function (x) {
    return ['operator', 'guru', 'kepsek', 'superadmin'].indexOf(x) > -1;
  });
  if (!peran.length) peran = ['guru'];
  var lama = cariId_('Pengguna', id);
  cekKelolaAkun_(user, lama, peran, d);
  var row = { id: id, email: email, nama: str_(d.nama), nip: str_(d.nip), peran: peran.join(','),
    aktif: d.aktif === undefined ? true : bool_(d.aktif), dibuat_at: lama ? lama.dibuat_at : nowIso_(),
    telp: d.telp === undefined ? (lama ? lama.telp || '' : '') : str_(d.telp).replace(/[^\d+]/g, '') };
  upsert_('Pengguna', 'id', [row]);
  var sandiBaru = null;
  if (d.password) {
    if (String(d.password).length < 8) throw Gagal('Kata sandi minimal 8 karakter.', 'VALIDASI');
    setSandi_(id, String(d.password));
    hapusMintaReset_(id);
    setProp_('GANTI_' + id, '1'); // sandi dibuat operator → pemilik wajib mengganti saat masuk
  } else if (!adaSandi_(id)) {
    sandiBaru = sandiAcak_(10);
    setSandi_(id, sandiBaru);
    setProp_('GANTI_' + id, '1');
  }
  if (lama && (!row.aktif || lama.peran !== row.peran)) revokeAll_(id);
  audit_(user, lama ? 'UBAH_PENGGUNA' : 'TAMBAH_PENGGUNA', 'Pengguna', id, { email: email, peran: row.peran, aktif: row.aktif });
  return { pengguna: row, sandiAwal: sandiBaru };
}

function apiResetSandiPengguna_(d, user) {
  var u = cariId_('Pengguna', d.id);
  if (!u) throw Gagal('Pengguna tidak ditemukan.', 'DATA');
  cekKelolaAkun_(user, u, peranList_(u.peran), {});
  var s = sandiAcak_(10);
  setSandi_(u.id, s);
  setProp_('GANTI_' + u.id, '1');
  revokeAll_(u.id);
  hapusMintaReset_(u.id);
  audit_(user, 'RESET_SANDI', 'Pengguna', u.id);
  return { email: u.email, sandiBaru: s };
}

/* ---------- Siswa ---------- */
var KOLOM_SISWA = ['nis', 'nisn', 'nama', 'panggilan', 'jk', 'tempat_lahir', 'tanggal_lahir', 'agama',
  'pendidikan_sebelumnya', 'alamat', 'nama_ayah', 'pekerjaan_ayah', 'nama_ibu', 'pekerjaan_ibu',
  'nama_wali', 'pekerjaan_wali', 'alamat_wali', 'telp_ortu', 'status', 'tgl_mutasi', 'ket_mutasi', 'sekolah_tujuan', 'no_surat_pindah'];
var STATUS_SISWA = ['aktif', 'pindah', 'keluar', 'lulus'];

function apiDaftarSiswa_(d, user) {
  var aktif = periodeAktif_();
  var rbAktif = {};
  bacaTabel_('Rombel').forEach(function (r) { if (!aktif || r.tahun_ajaran === aktif.tahun_ajaran) rbAktif[r.id] = r; });
  var kelasDi = {};
  bacaTabel_('Anggota').forEach(function (a) {
    if (rbAktif[a.rombel_id] && a.status !== 'keluar') kelasDi[a.siswa_id] = { rombel_id: a.rombel_id, kelas: rbAktif[a.rombel_id].nama };
  });
  return bacaTabel_('Siswa').map(function (s) {
    var o = copy_(s);
    o.kelas = kelasDi[s.id] ? kelasDi[s.id].kelas : '';
    o.rombel_id = kelasDi[s.id] ? kelasDi[s.id].rombel_id : '';
    o.punyaPin = punya_(user, 'operator') ? adaSandi_('ortu_' + s.id) : undefined;
    return o;
  });
}

function normalSiswa_(r) {
  var o = {};
  KOLOM_SISWA.forEach(function (k) { o[k] = str_(r[k]); });
  o.jk = /^p/i.test(o.jk) ? 'P' : /^l/i.test(o.jk) ? 'L' : o.jk;
  o.nisn = o.nisn.replace(/\D/g, '');
  if (o.agama) {
    var a = o.agama.toLowerCase();
    o.agama = a.indexOf('islam') > -1 ? 'Islam' : a.indexOf('katol') > -1 ? 'Katolik' : (a.indexOf('kristen') > -1 || a.indexOf('protestan') > -1) ? 'Kristen'
      : a.indexOf('hindu') > -1 ? 'Hindu' : (a.indexOf('budd') > -1 || a.indexOf('budh') > -1) ? 'Buddha' : a.indexOf('kong') > -1 ? 'Konghucu' : besarAwal_(o.agama);
  }
  if (r.tanggal_lahir instanceof Date) o.tanggal_lahir = Utilities.formatDate(r.tanggal_lahir, 'Asia/Jakarta', 'yyyy-MM-dd');
  o.status = STATUS_SISWA.indexOf(String(o.status).toLowerCase()) > -1 ? String(o.status).toLowerCase() : 'aktif';
  if (o.status === 'aktif') { o.tgl_mutasi = ''; o.ket_mutasi = ''; o.sekolah_tujuan = ''; o.no_surat_pindah = ''; }
  else if (!o.tgl_mutasi) o.tgl_mutasi = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  return o;
}

function apiSimpanSiswa_(d, user) {
  wajib_(d, ['nama']);
  var s = normalSiswa_(d);
  if (s.nisn && !/^\d{10}$/.test(s.nisn)) throw Gagal('NISN harus 10 digit angka.', 'VALIDASI');
  var id = d.id || uid_('s_');
  var dup = bacaTabel_('Siswa').filter(function (x) { return x.id !== id && s.nisn && String(x.nisn) === s.nisn; });
  if (dup.length) throw Gagal('NISN ' + s.nisn + ' sudah dipakai oleh ' + dup[0].nama + '.', 'VALIDASI');
  var lama = cariId_('Siswa', id);
  s.id = id;
  s.dibuat_at = lama ? lama.dibuat_at : nowIso_();
  upsert_('Siswa', 'id', [s]);
  if (s.status !== 'aktif') {
    // P4.2 mutasi: keluarkan dari rombel tahun ajaran aktif (nilai tetap tersimpan sebagai arsip)
    var per = periodeAktif_(), rbTA = {};
    bacaTabel_('Rombel').forEach(function (r) { if (!per || r.tahun_ajaran === per.tahun_ajaran) rbTA[r.id] = 1; });
    var keluar = bacaTabel_('Anggota').filter(function (a) { return a.siswa_id === id && rbTA[a.rombel_id] && a.status !== 'keluar'; })
      .map(function (a) { return { id: a.id, status: 'keluar' }; });
    if (keluar.length) upsert_('Anggota', 'id', keluar, ['status']);
  } else if (d.rombel_id) tambahKeRombel_(d.rombel_id, [id]);
  if (lama && String(lama.status || 'aktif') !== s.status) audit_(user, 'MUTASI_SISWA', 'Siswa', id, { nama: s.nama, dari: lama.status || 'aktif', ke: s.status, tanggal: s.tgl_mutasi, ket: s.ket_mutasi });
  else audit_(user, lama ? 'UBAH_SISWA' : 'TAMBAH_SISWA', 'Siswa', id, { nama: s.nama, nisn: s.nisn });
  return s;
}

/** Import massal (dari Excel/CSV di frontend). Upsert idempoten berbasis NISN, lalu NIS, lalu nama. */
function apiImportSiswa_(d, user) {
  var rows = (d.rows || []).map(normalSiswa_).filter(function (r) { return r.nama; });
  if (!rows.length) throw Gagal('Tidak ada baris siswa yang valid (kolom nama wajib).', 'VALIDASI');
  var semua = bacaTabel_('Siswa');
  var byNisn = {}, byNis = {}, byNama = {};
  semua.forEach(function (s) {
    if (s.nisn) byNisn[String(s.nisn)] = s;
    if (s.nis) byNis[String(s.nis)] = s;
    byNama[String(s.nama).toLowerCase()] = s;
  });
  var res = { inserted: 0, updated: 0, skipped: 0, invalid: [] }, items = [], idsRombel = [], dilihat = {};
  rows.forEach(function (r, i) {
    if (r.nisn && !/^\d{10}$/.test(r.nisn)) { res.invalid.push('Baris ' + (i + 1) + ': NISN "' + r.nisn + '" bukan 10 digit'); res.skipped++; return; }
    var kunci = r.nisn || r.nis || r.nama.toLowerCase();
    if (dilihat[kunci]) { res.skipped++; return; }
    dilihat[kunci] = 1;
    var ada = (r.nisn && byNisn[r.nisn]) || (r.nis && byNis[r.nis]) || (!r.nisn && !r.nis && byNama[r.nama.toLowerCase()]);
    if (ada) {
      var patch = { id: ada.id }, berubah = false;
      KOLOM_SISWA.forEach(function (k) {
        if (k === 'status') return;
        if (r[k] && String(ada[k]) !== r[k]) { patch[k] = r[k]; berubah = true; }
      });
      if (berubah) { items.push(patch); res.updated++; } else res.skipped++;
      if (String(ada.status || 'aktif') === 'aktif') idsRombel.push(ada.id);
    } else {
      r.id = uid_('s_');
      r.dibuat_at = nowIso_();
      items.push(r);
      idsRombel.push(r.id);
      res.inserted++;
    }
  });
  if (!d.dryRun) {
    var baru = items.filter(function (x) { return x.nama && x.dibuat_at; });
    var patch = items.filter(function (x) { return !x.dibuat_at; });
    if (baru.length) tambah_('Siswa', baru);
    if (patch.length) upsert_('Siswa', 'id', patch, KOLOM_SISWA);
    if (d.rombel_id && idsRombel.length) tambahKeRombel_(d.rombel_id, idsRombel);
    audit_(user, 'IMPORT_SISWA', 'Siswa', d.rombel_id || '', { inserted: res.inserted, updated: res.updated });
  }
  res.dryRun = !!d.dryRun;
  return res;
}

function apiBuatPinOrtu_(d, user) {
  var ids = d.siswa_ids || [];
  if (!ids.length) throw Gagal('Pilih siswa terlebih dahulu.', 'VALIDASI');
  if (ids.length > 60) throw Gagal('Maksimal 60 siswa per proses.', 'VALIDASI');
  var peta = petaId_('Siswa'), out = [], obj = {};
  ids.forEach(function (id) {
    var s = peta[id];
    if (!s) return;
    var pin = pinAcak_(8), salt = Utilities.getUuid();   // 8 angka: 100× lebih sulit ditebak daripada 6
    obj['PW_ortu_' + id] = salt + ':' + hashPass_(pin, salt);
    out.push({ siswa_id: id, nama: s.nama, nisn: s.nisn, pin: pin });
  });
  setProps_(obj);
  out.forEach(function (o) { revokeAll_(o.siswa_id); });
  audit_(user, 'BUAT_PIN_ORTU', 'Siswa', '', { jumlah: out.length });
  return out;
}

/* ---------- Rombel & anggota ---------- */
function apiSimpanRombel_(d, user) {
  wajib_(d, ['tahun_ajaran', 'tingkat', 'nama']);
  var t = Number(d.tingkat);
  if (!(t >= 1 && t <= 6)) throw Gagal('Tingkat kelas SD harus 1 sampai 6.', 'VALIDASI');
  var id = d.id || uid_('rb_');
  var dup = bacaTabel_('Rombel').filter(function (r) { return r.id !== id && r.tahun_ajaran === str_(d.tahun_ajaran) && String(r.nama).toLowerCase() === str_(d.nama).toLowerCase(); });
  if (dup.length) throw Gagal('Rombel ' + d.nama + ' sudah ada di tahun ajaran ' + d.tahun_ajaran + '.', 'VALIDASI');
  var lama = cariId_('Rombel', id);
  var row = { id: id, tahun_ajaran: str_(d.tahun_ajaran), tingkat: t, nama: str_(d.nama), fase: d.fase || faseDari_(t), wali_id: str_(d.wali_id) };
  upsert_('Rombel', 'id', [row]);
  if (!lama && d.buatMapel !== false) {
    var pd = pengaturan_(), bb = bobotBawaan_();
    var mrs = bacaTabel_('Mapel').filter(function (m) { return bool_(m.aktif) && mapelCocokTingkat_(m, t); }).map(function (m) {
      return { id: uid_('mr_'), rombel_id: id, mapel_id: m.id, guru_id: '', kktp: Number(pd.kktp_default) || 75, bobot_tp: bb[0], bobot_lm: bb[1], bobot_as: bb[2], peserta: '' };
    });
    tambah_('MapelRombel', mrs);
  }
  audit_(user, lama ? 'UBAH_ROMBEL' : 'TAMBAH_ROMBEL', 'Rombel', id, row);
  return row;
}

function apiHapusRombel_(d, user) {
  var aktif = bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === d.id && a.status !== 'keluar'; });
  if (aktif.length) throw Gagal('Rombel masih berisi ' + aktif.length + ' siswa. Kosongkan anggota dulu.', 'VALIDASI');
  hapusWhere_('MapelRombel', function (m) { return m.rombel_id === d.id; });
  hapusWhere_('Rombel', function (r) { return r.id === d.id; });
  audit_(user, 'HAPUS_ROMBEL', 'Rombel', d.id);
  return true;
}

function nomoriUlang_(rombelId, daftar) {
  var peta = petaId_('Siswa');
  var aktif = daftar.filter(function (a) { return a.status !== 'keluar'; });
  aktif.sort(function (a, b) { return String((peta[a.siswa_id] || {}).nama).localeCompare(String((peta[b.siswa_id] || {}).nama), 'id'); });
  aktif.forEach(function (a, i) { a.no_absen = i + 1; });
  return daftar;
}

function tambahKeRombel_(rombelId, siswaIds) {
  var rb = cariId_('Rombel', rombelId);
  if (!rb) throw Gagal('Rombel tujuan tidak ditemukan.', 'DATA');
  var semua = bacaTabel_('Anggota');
  var rbSeTA = {};
  bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === rb.tahun_ajaran) rbSeTA[r.id] = r; });
  // v1.7.0: rombel tujuan & rombel asal tidak boleh sedang diperiksa kepala sekolah
  var diperiksa = {};
  siswaIds.forEach(function (sid) {
    semua.forEach(function (a) { if (a.siswa_id === sid && rbSeTA[a.rombel_id] && a.status !== 'keluar' && a.rombel_id !== rombelId) diperiksa[a.rombel_id] = 1; });
  });
  var sudahDi = {};
  semua.forEach(function (a) { if (a.rombel_id === rombelId && a.status !== 'keluar') sudahDi[a.siswa_id] = 1; });
  if (siswaIds.some(function (sid) { return !sudahDi[sid]; })) cekTidakDiajukan_(rombelId, 'anggota kelas');
  Object.keys(diperiksa).forEach(function (rid) { cekTidakDiajukan_(rid, 'anggota kelas'); });
  var patch = [], baru = [];
  siswaIds.forEach(function (sid) {
    var di = semua.filter(function (a) { return a.siswa_id === sid && rbSeTA[a.rombel_id] && a.status !== 'keluar'; });
    di.forEach(function (a) { if (a.rombel_id !== rombelId) patch.push({ id: a.id, status: 'keluar' }); });
    var sudah = semua.filter(function (a) { return a.siswa_id === sid && a.rombel_id === rombelId; })[0];
    if (sudah) { if (sudah.status === 'keluar') patch.push({ id: sudah.id, status: 'aktif' }); }
    else baru.push({ id: uid_('ag_'), rombel_id: rombelId, siswa_id: sid, no_absen: '', status: 'aktif' });
  });
  if (patch.length) upsert_('Anggota', 'id', patch, ['status']);
  if (baru.length) tambah_('Anggota', baru);
  var daftar = nomoriUlang_(rombelId, bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rombelId; }).map(copy_));
  upsert_('Anggota', 'id', daftar.map(function (a) { return { id: a.id, no_absen: a.no_absen }; }), ['no_absen']);
}

function apiSetAnggota_(d, user) {
  var rb = cariId_('Rombel', d.rombel_id);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  var ingin = d.siswa_ids || [];
  var semua = bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rb.id; });
  var keluar = semua.filter(function (a) { return a.status !== 'keluar' && ingin.indexOf(a.siswa_id) < 0; })
    .map(function (a) { return { id: a.id, status: 'keluar' }; });
  if (keluar.length) cekTidakDiajukan_(rb.id, 'anggota kelas');
  if (keluar.length) upsert_('Anggota', 'id', keluar, ['status']);
  if (ingin.length) tambahKeRombel_(rb.id, ingin);
  audit_(user, 'SET_ANGGOTA', 'Rombel', rb.id, { jumlah: ingin.length });
  return apiRombelDetail_({ rombel_id: rb.id }, user);
}

function apiNaikKelas_(d, user) {
  if (!d.ke_rombel_id || !(d.siswa_ids || []).length) throw Gagal('Pilih rombel tujuan dan siswa.', 'VALIDASI');
  tambahKeRombel_(d.ke_rombel_id, d.siswa_ids);
  audit_(user, 'NAIK_KELAS', 'Rombel', d.ke_rombel_id, { dari: d.dari_rombel_id, jumlah: d.siswa_ids.length });
  return true;
}

function apiRombelDetail_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, false);
  var peta = petaId_('Siswa');
  var anggota = bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rb.id && a.status !== 'keluar'; })
    .map(function (a) {
      var s = peta[a.siswa_id] || {};
      return { id: a.id, siswa_id: a.siswa_id, no_absen: Number(a.no_absen) || 0, status: a.status,
        nama: s.nama, panggilan: s.panggilan, nisn: s.nisn, nis: s.nis, jk: s.jk, agama: s.agama };
    })
    .sort(function (a, b) { return a.no_absen - b.no_absen; });
  return { rombel: copy_(rb), anggota: anggota };
}

/* ---------- Mapel, pengampu, ekskul ---------- */
/** v1.10.0: tingkat kelas sebuah mapel ("5,6"); kosong = semua tingkat. */
function normTingkat_(v) {
  if (Array.isArray(v) && !v.length) throw Gagal('Pilih minimal satu tingkat kelas untuk mapel ini.', 'VALIDASI');
  var a = (Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map(Number)
    .filter(function (n) { return n >= 1 && n <= 6 && n === Math.floor(n); });
  a = a.filter(function (n, i) { return a.indexOf(n) === i; }).sort();
  return a.length === 6 ? '' : a.join(',');
}
/** Daftar tingkat sebuah mapel sebagai angka. Dipisah selain angka agar "5,6" yang terbaca Sheets sebagai 5.6 tetap benar. */
function tingkatMapel_(mapel) {
  return str_(mapel && mapel.tingkat_kelas).split(/[^0-9]+/).filter(Boolean).map(Number);
}
function mapelCocokTingkat_(mapel, tingkat) {
  var t = tingkatMapel_(mapel);
  return !t.length || t.indexOf(Number(tingkat)) > -1;
}

function apiSimpanMapel_(d, user) {
  wajib_(d, ['nama']);
  var kel = ['umum', 'agama', 'seni', 'mulok'].indexOf(d.kelompok) > -1 ? d.kelompok : 'umum';
  if (kel === 'agama' && !d.agama) throw Gagal('Mapel agama wajib memilih agama.', 'VALIDASI');
  var id = d.id || uid_('mp_');
  var row = { id: id, nama: str_(d.nama), singkatan: str_(d.singkatan), kelompok: kel, agama: kel === 'agama' ? str_(d.agama) : '',
    urutan: Number(d.urutan) || 99, aktif: d.aktif === undefined ? true : bool_(d.aktif),
    tingkat_kelas: d.tingkat_kelas === undefined ? str_((cariId_('Mapel', id) || {}).tingkat_kelas) : normTingkat_(d.tingkat_kelas) };
  upsert_('Mapel', 'id', [row]);
  audit_(user, 'SIMPAN_MAPEL', 'Mapel', id, row);
  return row;
}

function apiSimpanMapelRombel_(d, user) {
  var bb = bobotBawaan_();
  var items = (d.items || [d]).map(function (x) {
    if (!x.rombel_id || !x.mapel_id) throw Gagal('Rombel dan mapel wajib diisi.', 'VALIDASI');
    var bobot = ['bobot_tp', 'bobot_lm', 'bobot_as'].map(function (k, i) { return x[k] === undefined ? bb[i] : Number(x[k]); });
    if (bobot.some(function (b) { return isNaN(b) || b < 0 || b > 10; })) throw Gagal('Bobot harus angka 0–10.', 'VALIDASI');
    var kktp = x.kktp === undefined ? 75 : Number(x.kktp);
    if (isNaN(kktp) || kktp < 0 || kktp > 100) throw Gagal('KKTP harus 0–100.', 'VALIDASI');
    var id = x.id;
    if (!id) {
      var sama = bacaTabel_('MapelRombel').filter(function (m) { return m.rombel_id === x.rombel_id && m.mapel_id === x.mapel_id; })[0];
      id = sama ? sama.id : uid_('mr_');
    }
    var baru = { id: id, rombel_id: x.rombel_id, mapel_id: x.mapel_id, guru_id: str_(x.guru_id), kktp: kktp,
      bobot_tp: bobot[0], bobot_lm: bobot[1], bobot_as: bobot[2],
      peserta: Array.isArray(x.peserta) ? x.peserta.join(',') : str_(x.peserta) };
    var lamaMr = cariId_('MapelRombel', id);
    if (!lamaMr) {
      var mpB = cariId_('Mapel', x.mapel_id), rbB = cariId_('Rombel', x.rombel_id);
      if (mpB && rbB && !mapelCocokTingkat_(mpB, rbB.tingkat)) {
        throw Gagal(mpB.nama + ' hanya untuk kelas ' + tingkatMapel_(mpB).join(', ') + ', tidak bisa ditambahkan ke ' + rbB.nama + '. Ubah tingkatnya di menu Mapel & Ekskul.', 'VALIDASI');
      }
    }
    var berubah = !lamaMr || ['kktp', 'bobot_tp', 'bobot_lm', 'bobot_as'].some(function (k) { return Number(lamaMr[k]) !== Number(baru[k]); }) ||
      String(lamaMr.peserta || '') !== baru.peserta;
    if (berubah) cekTidakDiajukan_(x.rombel_id, 'KKTP, bobot, atau peserta mapel');   // ganti guru pengampu tetap boleh
    return baru;
  });
  upsert_('MapelRombel', 'id', items);
  audit_(user, 'SIMPAN_PENGAMPU', 'MapelRombel', '', { jumlah: items.length });
  return items;
}

function apiHapusMapelRombel_(d, user) {
  hapusWhere_('MapelRombel', function (m) { return m.id === d.id; });
  audit_(user, 'HAPUS_PENGAMPU', 'MapelRombel', d.id);
  return true;
}

function apiSimpanEkskul_(d, user) {
  if (d.hapus) {
    hapusWhere_('Ekskul', function (e) { return e.id === d.id; });
    audit_(user, 'HAPUS_EKSKUL', 'Ekskul', d.id);
    return true;
  }
  wajib_(d, ['nama']);
  var row = { id: d.id || uid_('ek_'), nama: str_(d.nama), wajib: bool_(d.wajib), pembina: str_(d.pembina), jenis: normJenisEkskul_(d.jenis, d.nama) };
  upsert_('Ekskul', 'id', [row]);
  audit_(user, 'SIMPAN_EKSKUL', 'Ekskul', row.id, row);
  return row;
}

/** v1.10.0: operator menerapkan satu pilihan bobot ke semua mapel-kelas tahun ajaran aktif (kelas yang terkunci dilewati). */
function apiTerapkanBobot_(d, user) {
  var b = normBobot_(d.bobot);
  var per = periodeAktif_();
  if (!per) throw Gagal('Belum ada periode aktif.', 'DATA');
  var rbTA = bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === per.tahun_ajaran; });
  var dilewati = [], bolehId = {};
  rbTA.forEach(function (r) {
    var st = statusRombel_(r.id, per.id);
    if (terkunci_(st.SAS) || (st.SAS && st.SAS.status === 'diajukan')) dilewati.push(r.nama); else bolehId[r.id] = 1;
  });
  var patch = bacaTabel_('MapelRombel').filter(function (m) { return bolehId[m.rombel_id]; })
    .filter(function (m) { return Number(m.bobot_tp) !== b[0] || Number(m.bobot_lm) !== b[1] || Number(m.bobot_as) !== b[2]; })
    .map(function (m) { return { id: m.id, bobot_tp: b[0], bobot_lm: b[1], bobot_as: b[2] }; });
  if (patch.length) upsert_('MapelRombel', 'id', patch, ['bobot_tp', 'bobot_lm', 'bobot_as']);
  if (d.jadikanBawaan) upsert_('Pengaturan', 'key', [{ key: 'bobot_bawaan', value: b.join(',') }], ['value']);
  audit_(user, 'TERAPKAN_BOBOT', 'MapelRombel', '', { bobot: b.join(','), diubah: patch.length, dilewati: dilewati });
  return { diubah: patch.length, dilewati: dilewati, bobot: b };
}

/** Guru (bukan operator) boleh mengubah bobot & KKTP mapel yang diampunya. */
function apiSimpanBobot_(d, user) {
  var a = aksesMr_(user, d.mr_id, true);
  cekTidakTerkunci_(a.mr.rombel_id, d.periode_id || (periodeAktif_() || {}).id, 'SAS');
  var patch = { id: a.mr.id };
  ['bobot_tp', 'bobot_lm', 'bobot_as', 'kktp'].forEach(function (k) {
    if (d[k] === undefined) return;
    var v = Number(d[k]);
    if (isNaN(v) || v < 0 || (k === 'kktp' ? v > 100 : v > 10)) throw Gagal('Nilai ' + k + ' tidak valid.', 'VALIDASI');
    patch[k] = v;
  });
  upsert_('MapelRombel', 'id', [patch], Object.keys(patch).filter(function (k) { return k !== 'id'; }));
  audit_(user, 'UBAH_BOBOT', 'MapelRombel', a.mr.id, patch);
  return copy_(cariId_('MapelRombel', a.mr.id));
}



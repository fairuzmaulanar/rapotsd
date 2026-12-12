/* ######################## Arsip ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Arsip.gs (v1.11.0)
 *  Dokumen administrasi yang disusun dari data yang sudah ada:
 *   - buku induk peserta didik: riwayat rapor akhir semester yang
 *     SUDAH DISETUJUI (dibaca dari salinan beku RaporTerbit)
 *   - surat keterangan pindah (memakai data buku induk)
 *   - ekspor nilai ke Excel untuk diunggah ke aplikasi e-Rapor
 *   - retensi data: nomor HP & PIN orang tua siswa yang sudah
 *     pindah/keluar/lulus dihapus setelah N bulan (UU PDP)
 * ============================================================
 */

var BUKU_INDUK_MAKS = 40;

/** Identitas sekolah untuk kop dokumen. */
function kopSekolah_() {
  var p = pengaturan_(), o = {};
  ['nama_sekolah', 'npsn', 'nss', 'yayasan', 'alamat', 'desa', 'kecamatan', 'kota', 'provinsi', 'kode_pos', 'telepon', 'email',
    'website', 'kepala_sekolah', 'nip_kepsek', 'pemda', 'dinas', 'logo_url', 'logo_pemda_url', 'kertas',
    'logo_id', 'logo_pemda_id', 'kop_id', 'kop_rapor'].forEach(function (k) { o[k] = str_(p[k]); });
  return o;
}

/**
 * Baca banyak baris blok sekaligus, dikelompokkan per rentang baris yang berdekatan.
 * Salinan beku satu kelas-semester tersimpan berurutan, jadi buku induk satu kelas (±25 siswa × 12 semester)
 * cukup dibaca dengan ±12 kali getRange, bukan 300 kali. Tidak memakai cache (datanya besar dan jarang dibaca ulang).
 */
function bacaBlokKelompok_(name, keys) {
  var out = {}, ix = indeksBlok_(name), sh = sh_(name), h = headers_(name);
  var baris = [];
  keys.forEach(function (k) { if (ix[k]) baris.push({ k: k, r: ix[k] }); });
  baris.sort(function (a, b) { return a.r - b.r; });
  var i = 0;
  while (i < baris.length) {
    var j = i;
    while (j + 1 < baris.length && baris[j + 1].r - baris[j].r <= 40 && baris[j + 1].r - baris[i].r < 200) j++;
    var mn = baris[i].r, vals = sh.getRange(mn, 1, baris[j].r - mn + 1, h.length).getValues();
    for (var x = i; x <= j; x++) out[baris[x].k] = blokDariBaris_(name, vals[baris[x].r - mn]);
    i = j + 1;
  }
  return out;
}

/** Status rapor akhir semester seluruh kelas-periode sekaligus: 'rombel|periode' → status. */
function petaStatusSAS_() {
  var m = {};
  bacaTabel_('StatusRapor').forEach(function (s) { if (s.jenis === 'SAS') m[s.rombel_id + '|' + s.periode_id] = s.status; });
  return m;
}

var LABEL_STATUS_RAPOR = { draft: 'belum diajukan', revisi: 'dikembalikan untuk revisi', diajukan: 'menunggu persetujuan', disetujui: 'disetujui', terkunci: 'disetujui & dikunci' };

/**
 * Buku induk: identitas, riwayat rapor akhir semester yang sudah disetujui, dan data mutasi.
 * d.siswa_ids (paling banyak 40) atau d.rombel_id (semua anggota aktif rombel itu, urut nomor absen).
 */
function apiBukuInduk_(d, user) {
  var ids = (d.siswa_ids || []).map(String);
  if (d.rombel_id) {
    if (!cariId_('Rombel', d.rombel_id)) throw Gagal('Rombel tidak ditemukan.', 'DATA');
    ids = anggotaRombel_(d.rombel_id).slice().sort(function (a, b) { return Number(a.no_absen) - Number(b.no_absen); })
      .map(function (a) { return String(a.siswa_id); });
  }
  if (!ids.length) throw Gagal('Pilih siswa terlebih dahulu.', 'VALIDASI');
  if (ids.length > BUKU_INDUK_MAKS) throw Gagal('Buku induk paling banyak ' + BUKU_INDUK_MAKS + ' siswa sekali proses. Pilih per kelas.', 'VALIDASI');
  var petaSiswa = petaId_('Siswa'), petaRombel = petaId_('Rombel'), status = petaStatusSAS_();
  var periode = bacaTabel_('Periode').slice().sort(function (a, b) { return (a.tahun_ajaran + a.semester) < (b.tahun_ajaran + b.semester) ? -1 : 1; });
  var dicari = {};
  ids.forEach(function (id) { dicari[id] = 1; });
  // riwayat kelas tiap siswa (termasuk keanggotaan yang sudah berakhir karena mutasi)
  var slot = {}, kunci = [];
  bacaTabel_('Anggota').forEach(function (a) {
    if (!dicari[a.siswa_id]) return;
    var rb = petaRombel[a.rombel_id];
    if (!rb) return;
    periode.forEach(function (p) {
      if (p.tahun_ajaran !== rb.tahun_ajaran) return;
      var k = kunciRT_(a.id, p.id, 'SAS');
      (slot[a.siswa_id] = slot[a.siswa_id] || []).push({ k: k, a: a, rb: rb, p: p });
      kunci.push(k);
    });
  });
  var beku = kunci.length ? bacaBlokKelompok_('RaporTerbit', kunci) : {};
  var siswa = ids.map(function (id) {
    var s = petaSiswa[id];
    if (!s) return null;
    var o = copy_(s);
    delete o.telp_ortu;   // buku induk tidak memuat nomor HP (data minimal)
    var riwayat = (slot[id] || []).map(function (x) {
      var b = beku[x.k], st = status[x.rb.id + '|' + x.p.id] || 'draft';
      var e = { tahun_ajaran: x.p.tahun_ajaran, semester: Number(x.p.semester), kelas: x.rb.nama, tingkat: Number(x.rb.tingkat),
        keluar: x.a.status === 'keluar', status: st, label: LABEL_STATUS_RAPOR[st] || st };
      if (b && b.data && b.data.r) {
        var r = b.data.r, h = b.data.h || {};
        e.terbit = true;
        e.mapel = (r.mapel || []).map(function (m) { return { nama: m.nama, kelompok: m.kelompok, na: m.na }; });
        e.rata = r.rata;
        e.absensi = r.absensi || {};
        e.naik = r.naik || '';
        e.ekskul = (r.ekskul || []).map(function (x2) { return { nama: x2.nama, predikat: x2.predikat }; });
        e.kode = r.kode || '';
        e.tanggal = h.tanggal || '';
        e.wali = (h.wali || {}).nama || '';
      } else {
        e.terbit = false;
        // disetujui sebelum v1.7.0 tanpa salinan beku: jalankan bekukanRaporLama() dari editor
        if (st === 'disetujui' || st === 'terkunci') e.label = 'disetujui, belum ada salinan beku';
        if (e.keluar) e.label = 'tidak mengikuti rapor (keluar dari kelas)';
      }
      return e;
    });
    // satu baris per semester: siswa yang pindah kelas di tengah tahun memakai rapor yang terbit / kelas yang masih aktif
    var perSmt = {};
    riwayat.forEach(function (e) {
      var k = e.tahun_ajaran + '|' + e.semester, lama = perSmt[k];
      if (!lama || (e.terbit && !lama.terbit) || (e.terbit === lama.terbit && lama.keluar && !e.keluar)) perSmt[k] = e;
    });
    riwayat = Object.keys(perSmt).map(function (k) { return perSmt[k]; })
      .sort(function (a, b) { return (a.tahun_ajaran + a.semester) < (b.tahun_ajaran + b.semester) ? -1 : 1; });
    var akhir = riwayat.length ? riwayat[riwayat.length - 1] : null;
    return { siswa: o, riwayat: riwayat,
      kelasTerakhir: akhir ? { nama: akhir.kelas, tingkat: akhir.tingkat, tahun_ajaran: akhir.tahun_ajaran, semester: akhir.semester } : null };
  }).filter(Boolean);
  return { sekolah: kopSekolah_(), kepsek: { nama: str_(pengaturan_().kepala_sekolah), nip: str_(pengaturan_().nip_kepsek) },
    dibuat_at: nowIso_(), siswa: siswa };
}

/**
 * Ekspor nilai satu kelas untuk diunggah/disalin ke aplikasi e-Rapor.
 * Bila rapor sudah disetujui, nilai akhir & deskripsi diambil dari rapor yang terbit (resmi); bila belum, dari data terkini.
 * Kalimat capaian dipisah menjadi "tertinggi" dan "perlu bimbingan" seperti kolom e-Rapor.
 */
function apiEksporERapor_(d, user) {
  var rb = cariId_('Rombel', d.rombel_id);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  if (!(punya_(user, 'operator') || punya_(user, 'kepsek') || rb.wali_id === user.u)) {
    throw Gagal('Ekspor e-Rapor hanya untuk wali kelas, kepala sekolah, atau operator.', 'AKSES');
  }
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var kls = susunKelas_(rb.id, periode.id);
  var rap = raporTerbit_(rb.id, periode.id, jenis, null) || susunRapor_(rb.id, periode.id, jenis, null, kls);
  var pred = opsiHitung_(null).predikat;
  var tp = function (t) { return t ? (t.kode ? t.kode + ' ' : '') + t.d : ''; };
  var beda = 0;
  var siswa = rap.rapor.map(function (r) {
    return { anggota_id: r.anggota_id, no: r.no_absen, nisn: r.siswa.nisn || '', nis: r.siswa.nis || '', nama: r.siswa.nama, jk: r.siswa.jk,
      tempat_lahir: r.siswa.tempat_lahir || '', tanggal_lahir: r.siswa.tanggal_lahir || '', agama: r.siswa.agama || '' };
  });
  var mapel = kls.mrs.map(function (m) {
    var mp = kls.petaMapel[m.mapel_id], nilai = [];
    rap.rapor.forEach(function (r) {
      var x = r.mapel.filter(function (y) { return y.mr_id === m.id; })[0];
      if (!x) return;
      var h = (kls.hasil[r.anggota_id] || {})[m.id];
      var dh = '', dl = '';
      if (h) {
        dh = h.deskH; dl = h.deskL;
        if (jenis === 'STS' && h.autoH && !h.manual) { dh = h.autoH; dl = h.autoL; }
      }
      var gabung = [dh, dl].filter(Boolean).join(' ');
      if (str_(gabung) !== str_(x.deskripsi)) {   // deskripsi rapor resmi berbeda dengan data terkini → pakai yang resmi
        if (rap.beku && h) beda++;   // siswa yang sudah keluar dari kelas tidak punya data terkini: bukan perbedaan
        dh = x.deskripsi || ''; dl = '';
      }
      var pr = predikatUntuk_(x.na, pred);
      nilai.push({ no: r.no_absen, nisn: r.siswa.nisn || '', nis: r.siswa.nis || '', nama: r.siswa.nama, na: x.na,
        predikat: pr ? pr.label : '', deskH: dh || '', deskL: dl || '', tpMax: h ? tp(h.tpMax) : '', tpMin: h ? tp(h.tpMin) : '' });
    });
    return { nama: mp.nama, singkatan: mp.singkatan || mp.nama, kelompok: mp.kelompok, agama: mp.agama || '', kktp: Number(m.kktp) || 0, nilai: nilai };
  }).filter(function (m) { return m.nilai.length; });
  var jenisEk = {};   // v1.16.0: jenis ekskul (rapor beku lama belum menyimpannya → dicari dari nama)
  bacaTabel_('Ekskul').forEach(function (e) { jenisEk[str_(e.nama).toLowerCase()] = str_(e.jenis) || tebakJenisEkskul_(e.nama); });
  var lain = rap.rapor.map(function (r) {
    return { no: r.no_absen, nisn: r.siswa.nisn || '', nama: r.siswa.nama, sakit: Number(r.absensi.sakit) || 0, izin: Number(r.absensi.izin) || 0,
      alpa: Number(r.absensi.alpa) || 0, catatan: r.catatan || '', naik: r.naik || '',
      ekskul: (r.ekskul || []).map(function (e) { return { nama: e.nama, jenis: e.jenis || jenisEk[String(e.nama || '').toLowerCase()] || '', predikat: e.predikat || '', keterangan: e.keterangan || '' }; }),
      kokurikuler: (r.kokurikuler || []).map(function (k) { return { judul: k.judul, narasi: k.narasi }; }) };
  });
  return { sekolah: { nama_sekolah: rap.sekolah.nama_sekolah || '', npsn: rap.sekolah.npsn || '' },
    rombel: { nama: rap.rombel.nama, tingkat: rap.rombel.tingkat, fase: rap.rombel.fase },
    periode: { tahun_ajaran: rap.periode.tahun_ajaran, semester: rap.periode.semester }, jenis: jenis,
    status: (rap.status || {}).status || 'draft', beku: !!rap.beku, beda: beda, wali: rap.wali.nama || '',
    siswa: siswa, mapel: mapel, lain: lain };
}

/* ---------- Privasi & retensi data (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi) ---------- */
var RETENSI_BAWAAN_BULAN = 12;

function bulanRetensi_() {
  var n = Math.round(Number(pengaturan_().retensi_kontak_bulan));
  return n >= 1 && n <= 120 ? n : RETENSI_BAWAAN_BULAN;
}

/** Siswa yang sudah pindah/keluar/lulus lebih dari N bulan dan masih punya nomor HP orang tua atau PIN portal. */
function kandidatRetensi_(bulan) {
  var batas = new Date(_JAM_SIMULASI || Date.now());
  batas.setMonth(batas.getMonth() - bulan);
  var bt = Utilities.formatDate(batas, 'Asia/Jakarta', 'yyyy-MM-dd');
  return bacaTabel_('Siswa').filter(function (s) {
    var tg = str_(s.tgl_mutasi).slice(0, 10);
    return String(s.status || 'aktif') !== 'aktif' && tg && tg <= bt;
  }).map(function (s) {
    return { id: s.id, nama: s.nama, status: s.status, tgl_mutasi: str_(s.tgl_mutasi).slice(0, 10), telp: !!str_(s.telp_ortu), pin: adaSandi_('ortu_' + s.id) };
  }).filter(function (x) { return x.telp || x.pin; });
}

function apiPratinjauRetensi_(d, user) {
  var bulan = bulanRetensi_();
  return { bulan: bulan, otomatis: String(pengaturan_().retensi_otomatis || 'tidak') === 'ya', siswa: kandidatRetensi_(bulan) };
}

/** Hapus nomor HP orang tua & PIN portal (beserta sesinya) untuk siswa yang lewat masa simpan. Nilai & rapor tidak disentuh. */
function jalankanRetensi_(user, ids) {
  var bulan = bulanRetensi_();
  var daftar = kandidatRetensi_(bulan);
  if (ids) daftar = daftar.filter(function (x) { return ids.indexOf(x.id) > -1; });
  if (!daftar.length) return { bulan: bulan, jumlah: 0, telp: 0, pin: 0 };
  var patch = daftar.filter(function (x) { return x.telp; }).map(function (x) { return { id: x.id, telp_ortu: '' }; });
  if (patch.length) upsert_('Siswa', 'id', patch, ['telp_ortu']);
  var pin = 0;
  daftar.forEach(function (x) {
    if (x.pin) { delProp_('PW_ortu_' + x.id); pin++; }
    revokeAll_(x.id);
  });
  var kontak = retensiKontak_(daftar.map(function (x) { return x.id; }));   // v1.14.0: kontak CRM orang tua ikut dikosongkan
  audit_(user, 'RETENSI_DATA', 'Siswa', '', { bulan: bulan, siswa: daftar.length, telp: patch.length, pin: pin, kontak: kontak });
  return { bulan: bulan, jumlah: daftar.length, telp: patch.length, pin: pin, kontak: kontak };
}

function apiJalankanRetensi_(d, user) {
  return jalankanRetensi_(user, d.siswa_ids ? d.siswa_ids.map(String) : null);
}

/** Pemicu bulanan (dipasang pasangPemicuRutin). Hanya berjalan bila operator menyalakan retensi otomatis. */
function retensiBulanan() {
  if (String(pengaturan_().retensi_otomatis || 'tidak') !== 'ya') { Logger.log('ℹ️ Retensi otomatis nonaktif (Profil sekolah → Privasi & retensi data).'); return null; }
  var hasil = denganKunci_(function () { return jalankanRetensi_({ u: 'sistem', n: 'Retensi otomatis' }, null); }, 30000);
  flushAudit_();
  Logger.log(hasil.jumlah ? '🧹 Data kontak ' + hasil.jumlah + ' siswa (lewat ' + hasil.bulan + ' bulan sejak mutasi) dihapus.' : 'ℹ️ Tidak ada data kontak yang lewat masa simpan.');
  return hasil;
}


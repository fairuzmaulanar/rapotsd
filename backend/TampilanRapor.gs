/* ######################## TampilanRapor ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — TampilanRapor.gs (v1.16.0)
 *  1) Kelompok mapel & urutan mapel di rapor, per tingkat kelas
 *     (KelompokMapel, MapelRapor). Rapor mencetak subjudul
 *     kelompok, mis. "Mata Pelajaran Wajib" dan "Muatan Lokal".
 *  2) Gambar rapor: logo sekolah, logo daerah, gambar kop, tanda
 *     tangan kepala sekolah & stempel (sheet Aset, data URL).
 *     Baris Aset tidak pernah diubah: unggahan baru = baris baru,
 *     jadi rapor yang sudah disetujui tetap memakai TTD saat itu.
 *     TTD & stempel hanya dikirim ke operator, kepala sekolah,
 *     wali kelas, dan orang tua (rapor yang sudah disetujui).
 *  3) Pengaturan cetak sekolah: margin, posisi TTD kepala sekolah,
 *     isi tanda tangan, nama wali kelas, subjudul kelompok mapel.
 *  4) Jenis ekstrakurikuler.
 * ============================================================
 */

var KELOMPOK_MAPEL_AWAL = [
  { id: 'km_wajib', nama: 'Mata Pelajaran Wajib', urutan: 1 },
  { id: 'km_pilihan', nama: 'Mata Pelajaran Pilihan', urutan: 2 },
  { id: 'km_mulok', nama: 'Muatan Lokal', urutan: 3 }
];

var JENIS_EKSKUL = ['Pramuka', 'Olahraga', 'Beladiri', 'Seni Musik', 'Seni Tari', 'Seni Rupa', 'Seni Peran', 'Keagamaan',
  'Sains & Teknologi', 'Bahasa & Literasi', 'Lainnya'];

/** jenis aset → kunci Pengaturan yang menyimpan id aset yang sedang dipakai. */
var ASET_KUNCI = { logo: 'logo_id', logo_pemda: 'logo_pemda_id', kop: 'kop_id', ttd_kepsek: 'ttd_kepsek_id', stempel: 'stempel_id' };
var ASET_NAMA = { logo: 'Logo sekolah', logo_pemda: 'Logo daerah', kop: 'Gambar kop', ttd_kepsek: 'Tanda tangan kepala sekolah', stempel: 'Stempel sekolah' };
var ASET_RAHASIA = ['ttd_kepsek', 'stempel'];
var BATAS_ASET = 350000;   // karakter data URL (±260 KB gambar)

/* ============================================================
 *  1. KELOMPOK & URUTAN MAPEL
 * ============================================================ */
function kelompokMapelSemua_() {
  var r = bacaTabel_('KelompokMapel').map(function (k) { return { id: k.id, nama: str_(k.nama), urutan: Number(k.urutan) || 99 }; });
  if (!r.length) r = KELOMPOK_MAPEL_AWAL.map(function (k) { return { id: k.id, nama: k.nama, urutan: k.urutan }; });
  return r.sort(function (a, b) { return a.urutan - b.urutan || String(a.nama).localeCompare(String(b.nama)); });
}

/** Kelompok bawaan sebuah mapel bila operator belum mengaturnya: mulok → Muatan Lokal, KKA → Pilihan, lainnya → Wajib. */
function kelompokBawaan_(mp, peta) {
  var id = 'km_wajib';
  if (mp && mp.kelompok === 'mulok') id = 'km_mulok';
  else if (mp && (String(mp.singkatan).toUpperCase() === 'KKA' || /^koding/i.test(String(mp.nama)))) id = 'km_pilihan';
  if (peta && !peta[id]) { var ks = Object.keys(peta); id = ks.length ? ks.sort(function (a, b) { return peta[a].urutan - peta[b].urutan; })[0] : ''; }
  return id;
}

/** Peta mapel_id → { kelompok_id, kelompok, ku (urutan kelompok), u (urutan mapel) } untuk satu tingkat kelas. */
function aturMapelRapor_(tingkat) {
  var t = String(Number(tingkat) || 0);
  var kel = {};
  kelompokMapelSemua_().forEach(function (k) { kel[k.id] = k; });
  var map = {};
  bacaTabel_('MapelRapor').forEach(function (r) { if (String(r.tingkat) === t) map[r.mapel_id] = r; });
  var out = {};
  bacaTabel_('Mapel').forEach(function (mp) {
    var m = map[mp.id];
    var kid = m && kel[m.kelompok_id] ? m.kelompok_id : kelompokBawaan_(mp, kel);
    var k = kel[kid] || { nama: '', urutan: 99 };
    var u = m && m.urutan !== '' && m.urutan !== null && m.urutan !== undefined ? Number(m.urutan) : null;
    out[mp.id] = { kelompok_id: kid, kelompok: k.nama, ku: k.urutan, u: u === null || isNaN(u) ? 1000 + (Number(mp.urutan) || 99) : u,
      um: Number(mp.urutan) || 99, nama: str_(mp.nama), diatur: !!m };
  });
  return out;
}

/** Bandingkan dua mapel menurut urutan rapor tingkat ini (kelompok → urutan → urutan mapel → nama). */
function bandingMapelRapor_(atur, idA, idB) {
  var x = atur[idA] || { ku: 99, u: 9999, um: 99, nama: '' }, y = atur[idB] || { ku: 99, u: 9999, um: 99, nama: '' };
  return (x.ku - y.ku) || (x.u - y.u) || (x.um - y.um) || String(x.nama).localeCompare(String(y.nama));
}

/** Untuk halaman Tampilan Rapor: urutan efektif semua mapel aktif per tingkat 1–6. */
function apiAturRapor_(d, user) {
  var p = pengaturan_();
  var mapel = bacaTabel_('Mapel').filter(function (m) { return bool_(m.aktif); });
  var tingkat = {};
  [1, 2, 3, 4, 5, 6].forEach(function (t) {
    var atur = aturMapelRapor_(t);
    tingkat[t] = mapel.filter(function (m) { return mapelCocokTingkat_(m, t); })
      .sort(function (a, b) { return bandingMapelRapor_(atur, a.id, b.id); })
      .map(function (m) { var a = atur[m.id]; return { mapel_id: m.id, kelompok_id: a.kelompok_id, diatur: a.diatur }; });
  });
  var aset = {};
  Object.keys(ASET_KUNCI).forEach(function (j) {
    var id = str_(p[ASET_KUNCI[j]]);
    if (!id) return;
    var b = bacaBlok_('Aset', [id])[id];
    if (b) aset[j] = { id: id, lebar: Number(b.lebar) || 0, tinggi: Number(b.tinggi) || 0, ukuran: Number(b.ukuran) || 0, dibuat_at: b.dibuat_at };
  });
  return { kelompok: kelompokMapelSemua_(), tingkat: tingkat, aset: aset, cetak: cetakPengaturan_(p), jenisEkskul: JENIS_EKSKUL };
}

/** Simpan daftar kelompok mapel (seluruh daftar; urutan = posisi). Kelompok yang masih dipakai tidak bisa dihapus. */
function apiSimpanKelompokMapel_(d, user) {
  var items = (d.items || []).map(function (k, i) {
    var nama = str_(k.nama).slice(0, 80);
    if (!nama) throw Gagal('Nama kelompok mapel wajib diisi.', 'VALIDASI');
    return { id: str_(k.id) || uid_('km_'), nama: nama, urutan: i + 1 };
  });
  if (!items.length) throw Gagal('Minimal harus ada satu kelompok mapel.', 'VALIDASI');
  if (items.length > 12) throw Gagal('Paling banyak 12 kelompok mapel.', 'VALIDASI');
  var namaSama = {};
  items.forEach(function (k) {
    var n = k.nama.toLowerCase();
    if (namaSama[n]) throw Gagal('Nama kelompok "' + k.nama + '" dipakai dua kali.', 'VALIDASI');
    namaSama[n] = 1;
  });
  var baru = {};
  items.forEach(function (k) { baru[k.id] = 1; });
  var lama = bacaTabel_('KelompokMapel');
  if (!lama.length) lama = KELOMPOK_MAPEL_AWAL;
  var dipakai = {};
  bacaTabel_('MapelRapor').forEach(function (r) { dipakai[r.kelompok_id] = (dipakai[r.kelompok_id] || 0) + 1; });
  lama.forEach(function (k) {
    if (!baru[k.id] && dipakai[k.id]) throw Gagal('Kelompok "' + k.nama + '" masih dipakai ' + dipakai[k.id] + ' mapel. Pindahkan mapelnya dulu.', 'DIPAKAI');
  });
  cekRaporTidakDiajukan_(null, 'Kelompok mapel');
  if (bacaTabel_('KelompokMapel').length) hapusWhere_('KelompokMapel', function (k) { return !baru[k.id]; });
  upsert_('KelompokMapel', 'id', items);
  audit_(user, 'SIMPAN_KELOMPOK_MAPEL', 'KelompokMapel', '', { jumlah: items.length });
  return kelompokMapelSemua_();
}

/** Rapor kelas pada tingkat ini (atau semua tingkat) yang sedang menunggu persetujuan → urutan/kelompok belum boleh diubah. */
function cekRaporTidakDiajukan_(tingkatList, apa) {
  var per = periodeAktif_();
  if (!per) return;
  var rb = petaId_('Rombel');
  var antre = bacaTabel_('StatusRapor').filter(function (x) {
    if (x.periode_id !== per.id || x.status !== 'diajukan' || !rb[x.rombel_id]) return false;
    return !tingkatList || tingkatList.indexOf(Number(rb[x.rombel_id].tingkat)) > -1;
  }).map(function (x) { return rb[x.rombel_id].nama + ' (' + x.jenis + ')'; });
  if (antre.length) throw Gagal(apa + ' belum bisa diubah karena rapor ' + antre.join(', ') +
    ' sedang menunggu persetujuan kepala sekolah. Rapor yang sudah disetujui tidak berubah.', 'TERKUNCI');
}

/** Simpan urutan & kelompok mapel untuk satu atau beberapa tingkat. items berurutan: [{mapel_id, kelompok_id}]. */
function apiSimpanUrutanMapel_(d, user) {
  var tingkat = (Array.isArray(d.tingkat) ? d.tingkat : [d.tingkat]).map(Number)
    .filter(function (t, i, a) { return t >= 1 && t <= 6 && a.indexOf(t) === i; });
  if (!tingkat.length) throw Gagal('Pilih tingkat kelas (1–6).', 'VALIDASI');
  var kel = {};
  kelompokMapelSemua_().forEach(function (k) { kel[k.id] = k; });
  var petaMp = petaId_('Mapel'), sudah = {};
  var items = (d.items || []).filter(function (x) {
    if (!x || !petaMp[x.mapel_id]) return false;
    if (sudah[x.mapel_id]) return false;
    sudah[x.mapel_id] = 1;
    return true;
  });
  if (!items.length) throw Gagal('Daftar mapel kosong.', 'VALIDASI');
  items.forEach(function (x) { if (!kel[x.kelompok_id]) throw Gagal('Kelompok mapel tidak dikenal untuk ' + petaMp[x.mapel_id].nama + '.', 'VALIDASI'); });
  cekRaporTidakDiajukan_(tingkat, 'Urutan mapel di rapor');
  var rows = [];
  tingkat.forEach(function (t) {
    items.forEach(function (x, i) {
      if (!mapelCocokTingkat_(petaMp[x.mapel_id], t)) return;
      rows.push({ key: t + '|' + x.mapel_id, tingkat: t, mapel_id: x.mapel_id, kelompok_id: x.kelompok_id, urutan: i + 1 });
    });
  });
  upsert_('MapelRapor', 'key', rows);
  audit_(user, 'SIMPAN_URUTAN_MAPEL', 'MapelRapor', tingkat.join(','), { mapel: items.length });
  return apiAturRapor_({}, user);
}

/** Kembalikan urutan tingkat ini ke bawaan (urutan & kelompok di menu Mapel). */
function apiResetUrutanMapel_(d, user) {
  var t = Number(d.tingkat);
  if (!(t >= 1 && t <= 6)) throw Gagal('Pilih tingkat kelas (1–6).', 'VALIDASI');
  cekRaporTidakDiajukan_([t], 'Urutan mapel di rapor');
  hapusWhere_('MapelRapor', function (r) { return String(r.tingkat) === String(t); });
  audit_(user, 'RESET_URUTAN_MAPEL', 'MapelRapor', String(t));
  return apiAturRapor_({}, user);
}

/* ============================================================
 *  2. GAMBAR RAPOR (logo, kop, TTD, stempel)
 * ============================================================ */
/** Unggah gambar (data URL PNG/JPEG yang sudah diperkecil di browser). Baris lama tetap disimpan untuk rapor yang sudah terbit. */
function apiUnggahAset_(d, user) {
  var jenis = str_(d.jenis);
  if (!ASET_KUNCI[jenis]) throw Gagal('Jenis gambar tidak dikenal.', 'VALIDASI');
  var data = String(d.data || '');
  var m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+\/]+={0,2})$/.exec(data);
  if (!m) throw Gagal('Gambar harus berupa PNG atau JPG.', 'VALIDASI');
  if (data.length > BATAS_ASET) throw Gagal('Gambar terlalu besar (' + Math.round(data.length * 0.75 / 1024) + ' KB). Maksimal ±250 KB setelah diperkecil.', 'TERLALU_BESAR');
  // tanda tangan berkas: PNG = 89 50 4E 47, JPEG = FF D8 FF
  if ((m[1] === 'png' && m[2].indexOf('iVBORw0KGgo') !== 0) || (m[1] === 'jpeg' && m[2].indexOf('/9j/') !== 0)) {
    throw Gagal('Isi berkas bukan gambar PNG/JPG yang valid.', 'VALIDASI');
  }
  var lebar = Math.round(Number(d.lebar) || 0), tinggi = Math.round(Number(d.tinggi) || 0);
  if (!(lebar > 0 && lebar <= 4000 && tinggi > 0 && tinggi <= 4000)) throw Gagal('Ukuran gambar tidak valid.', 'VALIDASI');
  var id = uid_('as_');
  tulisBlok_('Aset', { id: id, jenis: jenis, mime: 'image/' + m[1], lebar: lebar, tinggi: tinggi, ukuran: Math.round(m[2].length * 0.75),
    dibuat_at: nowIso_(), dibuat_oleh: user.u, data: data });
  upsert_('Pengaturan', 'key', [{ key: ASET_KUNCI[jenis], value: id, keterangan: ASET_NAMA[jenis] + ' (id gambar, diatur di menu Tampilan Rapor)' }], ['value']);
  audit_(user, 'UNGGAH_GAMBAR', 'Aset', id, { jenis: jenis, lebar: lebar, tinggi: tinggi });
  return { id: id, jenis: jenis, lebar: lebar, tinggi: tinggi, ukuran: Math.round(m[2].length * 0.75), dibuat_at: nowIso_(), pengaturan: pengaturan_() };
}

/** Lepas gambar dari rapor berikutnya. Gambarnya tetap disimpan agar rapor yang sudah disetujui tetap utuh. */
function apiHapusAset_(d, user) {
  var jenis = str_(d.jenis);
  if (!ASET_KUNCI[jenis]) throw Gagal('Jenis gambar tidak dikenal.', 'VALIDASI');
  upsert_('Pengaturan', 'key', [{ key: ASET_KUNCI[jenis], value: '', keterangan: ASET_NAMA[jenis] + ' (id gambar, diatur di menu Tampilan Rapor)' }], ['value']);
  audit_(user, 'HAPUS_GAMBAR', 'Aset', jenis);
  return { pengaturan: pengaturan_() };
}

function bolehAsetRahasia_(user) {
  if (punya_(user, 'operator') || punya_(user, 'kepsek')) return true;
  return bacaTabel_('Rombel').some(function (r) { return r.wali_id === user.u; });
}

/** Isi gambar (data URL) untuk id yang diminta. TTD & stempel hanya untuk operator, kepala sekolah, dan wali kelas. */
function asetData_(ids, user) {
  ids = (ids || []).map(str_).filter(function (x, i, a) { return /^as_[\w-]+$/.test(x) && a.indexOf(x) === i; }).slice(0, 10);
  var bl = bacaBlok_('Aset', ids), out = {}, rahasia = user ? bolehAsetRahasia_(user) : true;
  ids.forEach(function (id) {
    var b = bl[id];
    if (!b || !b.data) return;
    if (ASET_RAHASIA.indexOf(b.jenis) > -1 && !rahasia) return;
    out[id] = { jenis: b.jenis, data: b.data, lebar: Number(b.lebar) || 0, tinggi: Number(b.tinggi) || 0 };
  });
  return out;
}
function apiAset_(d, user) { return asetData_(d.ids, user); }

/**
 * Gambar yang dipakai sebuah rapor. Rapor yang sudah disetujui menyimpan id gambar saat disetujui (di data sekolah beku);
 * bila saat itu belum ada, dipakai gambar sekarang — TTD hanya bila kepala sekolahnya masih orang yang sama.
 */
function gambarRapor_(sekolah, kepsek) {
  var p = pengaturan_(), s = sekolah || {};
  var pilih = function (k) { return str_(s[k]) || str_(p[k]); };
  var namaSama = String((kepsek && kepsek.nama) || '').replace(/\s+/g, ' ').trim().toLowerCase() ===
    String(p.kepala_sekolah || '').replace(/\s+/g, ' ').trim().toLowerCase();
  return { logo: pilih('logo_id'), logo_pemda: pilih('logo_pemda_id'), kop: pilih('kop_id'), stempel: pilih('stempel_id'),
    ttd_kepsek: str_(s.ttd_kepsek_id) || (namaSama ? str_(p.ttd_kepsek_id) : '') };
}

/* ============================================================
 *  3. PENGATURAN CETAK
 * ============================================================ */
var CETAK_AWAL = { margin_atas: '14', margin_bawah: '17', margin_kiri: '15', margin_kanan: '15', posisi_ttd_kepsek: 'sejajar',
  isi_ttd: 'ttd_stempel', tampil_nama_wali: 'ya', judul_kelompok_mapel: 'otomatis', kop_rapor: 'teks', halaman_awal: '1' };
var CETAK_PILIHAN = { posisi_ttd_kepsek: ['sejajar', 'tengah'], isi_ttd: ['tanpa', 'ttd', 'ttd_stempel'], tampil_nama_wali: ['ya', 'tidak'],
  judul_kelompok_mapel: ['otomatis', 'selalu', 'tidak'], kop_rapor: ['teks', 'gambar'] };

/** Pengaturan cetak yang berlaku sekarang (rapor beku pun memakai tata letak terbaru). */
function cetakPengaturan_(p) {
  p = p || pengaturan_();
  var o = {};
  Object.keys(CETAK_AWAL).forEach(function (k) {
    var v = str_(p[k]);
    o[k] = v === '' ? CETAK_AWAL[k] : v;
  });
  ['margin_atas', 'margin_bawah', 'margin_kiri', 'margin_kanan'].forEach(function (k) {
    var n = Number(o[k]);
    o[k] = n >= 5 && n <= 40 ? n : Number(CETAK_AWAL[k]);
  });
  var h = Math.round(Number(o.halaman_awal));
  o.halaman_awal = h >= 1 && h <= 999 ? h : 1;
  return o;
}

/** Validasi satu pengaturan cetak (dipanggil apiSimpanPengaturan_). Mengembalikan nilai yang sudah dinormalkan. */
function normCetak_(k, v) {
  if (/^margin_/.test(k)) {
    var n = Math.round(Number(v));
    if (!(n >= 5 && n <= 40)) throw Gagal('Margin harus 5 sampai 40 mm.', 'VALIDASI');
    return String(n);
  }
  if (k === 'halaman_awal') {
    var h = Number(v);
    if (!(h >= 1 && h <= 999 && Math.round(h) === h)) throw Gagal('Nomor halaman pertama harus bilangan 1 sampai 999.', 'VALIDASI');
    return String(h);
  }
  if (CETAK_PILIHAN[k] && CETAK_PILIHAN[k].indexOf(v) < 0) throw Gagal('Pilihan "' + k + '" tidak dikenal.', 'VALIDASI');
  return v;
}

/** Tambahan untuk data rapor yang dikirim ke browser (tidak masuk hash/salinan beku). */
function hiasRapor_(data) {
  data.cetak = cetakPengaturan_();
  data.gambar = gambarRapor_(data.sekolah, data.kepsek);
  return data;
}

/* ============================================================
 *  4. JENIS EKSTRAKURIKULER
 * ============================================================ */
function tebakJenisEkskul_(nama) {
  var n = String(nama || '').toLowerCase();
  if (/pramuka|kepanduan/.test(n)) return 'Pramuka';
  if (/silat|karate|taekwondo|judo|kempo|wushu|beladiri|bela diri/.test(n)) return 'Beladiri';
  if (/tari|jaipong|saman/.test(n)) return 'Seni Tari';
  if (/musik|vokal|paduan|band|drum|angklung|kolintang|gamelan|karawitan|rebana|marching|seruling|suling/.test(n)) return 'Seni Musik';
  if (/lukis|gambar|rupa|kriya|origami|batik|mewarnai/.test(n)) return 'Seni Rupa';
  if (/teater|drama|peran/.test(n)) return 'Seni Peran';
  if (/tahfi|hadroh|hadrah|qiro|qur|btq|rohis|mengaji|iqro|kaligrafi|sekolah minggu|keagamaan/.test(n)) return 'Keagamaan';
  if (/robot|sains|ipa|komputer|koding|coding|programming|teknologi|stem|matematika|olimpiade/.test(n)) return 'Sains & Teknologi';
  if (/english|inggris|bahasa|literasi|jurnalis|menulis|baca|pidato|mendongeng|story/.test(n)) return 'Bahasa & Literasi';
  if (/futsal|sepak|bola|voli|basket|bulu tangkis|badminton|renang|atletik|tenis|catur|senam|lari|olahraga|panahan|sepatu roda|gobak/.test(n)) return 'Olahraga';
  return 'Lainnya';
}
function normJenisEkskul_(v, nama) {
  v = str_(v);
  return JENIS_EKSKUL.indexOf(v) > -1 ? v : tebakJenisEkskul_(nama);
}

/* ============================================================
 *  MIGRASI (dipanggil setupAppEnvironment; aman diulang)
 * ============================================================ */
function migrasiTampilanRapor_() {
  var hasil = { kelompok: 0, ekskul: 0 };
  if (!bacaTabel_('KelompokMapel').length) {
    tambah_('KelompokMapel', KELOMPOK_MAPEL_AWAL);
    hasil.kelompok = KELOMPOK_MAPEL_AWAL.length;
  }
  var ek = bacaTabel_('Ekskul').filter(function (e) { return !str_(e.jenis); })
    .map(function (e) { return { id: e.id, jenis: tebakJenisEkskul_(e.nama) }; });
  if (ek.length) { upsert_('Ekskul', 'id', ek, ['jenis']); hasil.ekskul = ek.length; }
  return hasil;
}

/* ######################## Kokurikuler ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Kokurikuler.gs (v1.15.0)
 *  Data kokurikuler seperti menu "Data Kokurikuler" e-Rapor:
 *   - Daftar Tema (operator)
 *   - Kegiatan kokurikuler per tema & fase
 *       lingkup 'rombel'   : satu kelas, dibuat & dinilai wali kelas (cara lama, tetap jalan)
 *       lingkup 'kelompok' : lintas kelas dalam satu fase, dibuat operator
 *   - Kelompok kokurikuler: siswa dari beberapa kelas + guru koordinator.
 *     Koordinator mengisi capaian per dimensi; wali kelas melihat dan boleh menulis catatan siswanya.
 *  Capaian & catatan tetap disimpan di blok Kegiatan (kunci = id kegiatan), jadi narasi rapor,
 *  salinan beku, portal orang tua, dan ekspor e-Rapor memakai jalur yang sama.
 * ============================================================
 */

var FASE_SD = ['A', 'B', 'C'];
var LINGKUP_KOKU = { rombel: 'Satu kelas', kelompok: 'Lintas kelas (kelompok)' };

/** Contoh tema awal (hanya diisi bila daftar tema masih kosong). Operator bebas mengubah/menonaktifkan. */
var TEMA_KOKU_CONTOH = [
  ['Gaya Hidup Berkelanjutan', 'Peduli lingkungan sekitar: memilah sampah, merawat tanaman, hemat air dan energi.', 'dm_d3,dm_d5,dm_d7'],
  ['Kearifan Lokal', 'Mengenal dan melestarikan budaya, pangan, permainan, dan cerita rakyat daerah.', 'dm_d2,dm_d4,dm_d8'],
  ['Bhinneka Tunggal Ika', 'Menghargai keberagaman agama, suku, dan budaya di sekolah dan masyarakat.', 'dm_d1,dm_d2,dm_d8'],
  ['Bangunlah Jiwa dan Raganya', 'Hidup sehat jasmani dan rohani: gizi seimbang, olahraga, dan kesehatan mental.', 'dm_d6,dm_d7'],
  ['Rekayasa dan Teknologi', 'Memecahkan masalah sehari-hari dengan merancang dan membuat karya sederhana.', 'dm_d3,dm_d4,dm_d5'],
  ['Kewirausahaan', 'Mengenal kegiatan ekonomi sederhana: membuat, menghitung, dan menawarkan produk.', 'dm_d4,dm_d6,dm_d8'],
  ['7 Kebiasaan Anak Indonesia Hebat', 'Bangun pagi, beribadah, berolahraga, makan sehat, gemar belajar, bermasyarakat, dan tidur cepat.', 'dm_d1,dm_d6,dm_d7']
];

function lingkupKoku_(k) { return k && k.lingkup === 'kelompok' ? 'kelompok' : 'rombel'; }

function idsDimensi_(v) {
  var ada = petaId_('Dimensi');
  var a = (Array.isArray(v) ? v : String(v || '').split(',')).map(str_).filter(function (x) { return x && ada[x]; });
  return a.filter(function (x, i) { return a.indexOf(x) === i; });
}

function normFase_(v, bolehKosong) {
  var f = str_(v).toUpperCase().replace(/^FASE\s*/, '');
  if (!f && bolehKosong) return '';
  if (FASE_SD.indexOf(f) < 0) throw Gagal('Fase harus A (kelas 1–2), B (kelas 3–4), atau C (kelas 5–6).', 'VALIDASI');
  return f;
}

/** "Fase A,B" → ['A','B']; kosong = semua fase. */
function faseTema_(t) { return str_(t && t.fase).toUpperCase().split(/[^ABC]+/).filter(Boolean); }

function temaCocokFase_(t, fase) { var f = faseTema_(t); return !f.length || !fase || f.indexOf(fase) > -1; }

function temaKokuSemua_() {
  return bacaTabel_('TemaKoku').map(function (t) {
    var o = copy_(t); o.aktif = str_(t.aktif) === '' ? true : bool_(t.aktif);
    o.dimensi_ids = String(t.dimensi_ids || '').split(',').filter(Boolean);
    return o;
  }).sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99) || String(a.nama).localeCompare(String(b.nama)); });
}

function cariTemaNama_(nama) {
  var n = str_(nama).toLowerCase();
  if (!n) return null;
  return bacaTabel_('TemaKoku').filter(function (t) { return str_(t.nama).toLowerCase() === n; })[0] || null;
}

/** Nama tema untuk ditampilkan: dari daftar tema bila terhubung, selain itu teks lama. */
function namaTemaKegiatan_(k, petaTema) {
  var t = k.tema_id && (petaTema || petaId_('TemaKoku'))[k.tema_id];
  return t ? t.nama : str_(k.tema);
}

/* ============================================================
 *  KELOMPOK
 * ============================================================ */
function kelompokKoku_(filter) {
  return bacaTabel_('KelompokKoku').filter(function (g) { return !filter || filter(g); }).map(function (g) {
    var o = copy_(g);
    o.anggota_ids = String(g.anggota_ids || '').split(',').filter(Boolean);
    return o;
  });
}

/** Peta anggota_id → kelompok untuk satu kegiatan. */
function petaKelompok_(kegiatanId) {
  var m = {};
  kelompokKoku_(function (g) { return g.kegiatan_id === kegiatanId; }).forEach(function (g) {
    g.anggota_ids.forEach(function (aid) { m[aid] = g; });
  });
  return m;
}

/** Peta anggota_id → baris Anggota (siswa aktif) untuk semua kelas tahun ajaran periode. */
function anggotaTA_(periode) {
  var rb = {};
  bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === periode.tahun_ajaran) rb[r.id] = r; });
  var m = {};
  bacaTabel_('Anggota').forEach(function (a) { if (rb[a.rombel_id] && a.status !== 'keluar') m[a.id] = { a: a, rb: rb[a.rombel_id] }; });
  return m;
}

/** Kegiatan lintas kelas pada satu periode (blok lengkap). */
function kegiatanLintas_(periodeId) {
  var ids = ringkasBlok_('Kegiatan', 8).filter(function (k) { return !str_(k.rombel_id) && k.periode_id === periodeId; })
    .map(function (k) { return String(k.id); });
  var blok = bacaBlok_('Kegiatan', ids);
  return ids.map(function (id) { return blok[id]; }).filter(Boolean).map(normKegiatan_);
}

function normKegiatan_(k) {
  k.nilai = k.nilai || {};
  k.catatan = k.catatan || {};
  k.dimensi_ids = Array.isArray(k.dimensi_ids) ? k.dimensi_ids : String(k.dimensi_ids || '').split(',').filter(Boolean);
  k.lingkup = lingkupKoku_(k);
  return k;
}

/** Rombel yang siswanya ikut sebuah kegiatan lintas kelas (untuk cek kunci rapor). */
function rombelPesertaKegiatan_(kegiatanId) {
  var peta = {}, ag = petaId_('Anggota');
  kelompokKoku_(function (g) { return g.kegiatan_id === kegiatanId; }).forEach(function (g) {
    g.anggota_ids.forEach(function (aid) { if (ag[aid]) peta[ag[aid].rombel_id] = 1; });
  });
  return Object.keys(peta);
}

function cekRombelTidakTerkunci_(rombelIds, periodeId, apa) {
  rombelIds.forEach(function (rid) {
    var st = statusRombel_(rid, periodeId).SAS;
    if (terkunci_(st)) {
      var rb = cariId_('Rombel', rid) || {};
      throw Gagal('Rapor akhir semester ' + (rb.nama || '') + ' sudah ' + st.status + ', jadi ' + apa + ' tidak bisa diubah. ' +
        'Minta kepala sekolah mengembalikan pengajuan atau operator membuka kunci.', 'TERKUNCI');
    }
  });
}

/* ============================================================
 *  API: DATA KOKURIKULER (operator mengelola, staf lain melihat)
 * ============================================================ */
function apiDataKoku_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var petaPeng = petaId_('Pengguna'), ta = anggotaTA_(periode), petaSiswa = petaId_('Siswa');
  var keg = kegiatanLintas_(periode.id);
  var kel = kelompokKoku_(function (g) { return g.periode_id === periode.id; });
  // ringkasan kegiatan per kelas (lingkup rombel) untuk tab Kegiatan
  var rbTA = {};
  bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === periode.tahun_ajaran) rbTA[r.id] = r; });
  var perKelas = ringkasBlok_('Kegiatan', 8).filter(function (k) { return str_(k.rombel_id) && k.periode_id === periode.id && rbTA[k.rombel_id]; });
  var blokKelas = bacaBlok_('Kegiatan', perKelas.map(function (k) { return String(k.id); }));
  var petaTema = petaId_('TemaKoku');
  var siswaRingkas = {};
  Object.keys(ta).forEach(function (aid) {
    var x = ta[aid], s = petaSiswa[x.a.siswa_id] || {};
    siswaRingkas[aid] = { id: aid, nama: s.nama || '-', no_absen: Number(x.a.no_absen) || 0, rombel_id: x.rb.id, rombel: x.rb.nama,
      tingkat: Number(x.rb.tingkat), fase: x.rb.fase || faseDari_(x.rb.tingkat), status: x.a.status };
  });
  return {
    periode_id: periode.id,
    tema: temaKokuSemua_(),
    kegiatan: keg.map(function (k) {
      var g = kel.filter(function (x) { return x.kegiatan_id === k.id; });
      var peserta = [].concat.apply([], g.map(function (x) { return x.anggota_ids; }));
      var dinilai = peserta.filter(function (aid) { return Object.keys(k.nilai[aid] || {}).length; }).length;
      return { id: k.id, judul: k.judul, tema_id: k.tema_id || '', tema: namaTemaKegiatan_(k, petaTema), fase: k.fase, deskripsi: k.deskripsi,
        dimensi_ids: k.dimensi_ids, lingkup: 'kelompok', jumlah_kelompok: g.length, jumlah_siswa: peserta.length, dinilai: dinilai };
    }),
    kegiatanKelas: perKelas.map(function (r) { return blokKelas[String(r.id)]; }).filter(Boolean).map(normKegiatan_).map(function (k) {
      var rb = rbTA[k.rombel_id] || {};
      return { id: k.id, judul: k.judul, tema: namaTemaKegiatan_(k, petaTema), tema_id: k.tema_id || '', rombel_id: k.rombel_id, rombel: rb.nama,
        fase: k.fase || rb.fase || faseDari_(rb.tingkat), dimensi_ids: k.dimensi_ids, lingkup: 'rombel',
        dinilai: Object.keys(k.nilai).filter(function (aid) { return Object.keys(k.nilai[aid] || {}).length; }).length };
    }),
    kelompok: kel.map(function (g) {
      return { id: g.id, kegiatan_id: g.kegiatan_id, nama: g.nama, koordinator_id: g.koordinator_id,
        koordinator: (petaPeng[g.koordinator_id] || {}).nama || '', anggota_ids: g.anggota_ids.filter(function (aid) { return ta[aid]; }) };
    }),
    siswa: punya_(user, 'operator') ? siswaRingkas : undefined,
    bisaKelola: punya_(user, 'operator')
  };
}

function apiSimpanTemaKoku_(d, user) {
  wajib_(d, ['nama']);
  var nama = str_(d.nama).slice(0, 120);
  var sama = cariTemaNama_(nama);
  if (sama && sama.id !== d.id) throw Gagal('Tema "' + nama + '" sudah ada.', 'VALIDASI');
  var lama = d.id ? cariId_('TemaKoku', d.id) : null;
  if (d.id && !lama) throw Gagal('Tema tidak ditemukan.', 'DATA');
  var fase = (Array.isArray(d.fase) ? d.fase : String(d.fase || '').split(/[^A-Za-z]+/)).map(function (f) { return str_(f).toUpperCase(); })
    .filter(function (f) { return FASE_SD.indexOf(f) > -1; });
  fase = fase.filter(function (f, i) { return fase.indexOf(f) === i; }).sort();
  var row = {
    id: lama ? lama.id : uid_('tm_'), nama: nama, deskripsi: str_(d.deskripsi).slice(0, 600),
    fase: fase.length === 3 ? '' : fase.join(','), dimensi_ids: idsDimensi_(d.dimensi_ids).join(','),
    urutan: d.urutan !== undefined && d.urutan !== '' ? Number(d.urutan) || 0 : (lama ? lama.urutan : bacaTabel_('TemaKoku').length + 1),
    aktif: d.aktif === undefined ? (lama ? lama.aktif : true) : bool_(d.aktif),
    dibuat_at: lama ? lama.dibuat_at : nowIso_()
  };
  upsert_('TemaKoku', 'id', [row]);
  audit_(user, lama ? 'UBAH_TEMA_KOKU' : 'TAMBAH_TEMA_KOKU', 'TemaKoku', row.id, { nama: row.nama });
  return row;
}

function apiHapusTemaKoku_(d, user) {
  var t = cariId_('TemaKoku', d.id);
  if (!t) throw Gagal('Tema tidak ditemukan.', 'DATA');
  var dipakai = ringkasBlok_('Kegiatan', 8).length ? kegiatanDenganTema_(t.id) : 0;
  if (dipakai) throw Gagal('Tema "' + t.nama + '" dipakai ' + dipakai + ' kegiatan, jadi tidak bisa dihapus. Nonaktifkan saja agar tidak muncul di pilihan.', 'DIPAKAI');
  hapusWhere_('TemaKoku', function (x) { return String(x.id) === String(t.id); });
  audit_(user, 'HAPUS_TEMA_KOKU', 'TemaKoku', t.id, { nama: t.nama });
  return true;
}

/** Jumlah kegiatan (semua periode) yang merujuk sebuah tema. Kolom tema_id ada di luar kolom ringkas → baca bloknya. */
function kegiatanDenganTema_(temaId) {
  var ids = ringkasBlok_('Kegiatan', 8).map(function (k) { return String(k.id); });
  var blok = bacaBlok_('Kegiatan', ids), n = 0;
  ids.forEach(function (id) { if (blok[id] && String(blok[id].tema_id) === String(temaId)) n++; });
  return n;
}

/** Tema yang dikirim klien (id atau teks) → { tema_id, tema }. */
function temaDariMasukan_(d, fase) {
  if (str_(d.tema_id)) {
    var t = cariId_('TemaKoku', d.tema_id);
    if (!t) throw Gagal('Tema tidak ditemukan. Muat ulang halaman.', 'DATA');
    if (fase && !temaCocokFase_(t, fase)) throw Gagal('Tema "' + t.nama + '" tidak disediakan untuk Fase ' + fase + '.', 'VALIDASI');
    return { tema_id: t.id, tema: t.nama };
  }
  var teks = str_(d.tema).slice(0, 200);
  var cocok = cariTemaNama_(teks);
  return cocok ? { tema_id: cocok.id, tema: cocok.nama } : { tema_id: '', tema: teks };
}

/** Operator: kegiatan lintas kelas untuk satu fase. */
function apiSimpanKegiatanLintas_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  wajib_(d, ['judul']);
  var fase = normFase_(d.fase);
  var dims = idsDimensi_(d.dimensi_ids);
  if (!dims.length) throw Gagal('Pilih minimal satu dimensi profil lulusan.', 'VALIDASI');
  var tema = temaDariMasukan_(d, fase);
  if (!tema.tema) throw Gagal('Pilih tema kegiatan.', 'VALIDASI');
  var lama = d.id ? bacaBlok_('Kegiatan', [d.id])[d.id] || null : null;
  if (d.id && !lama) throw Gagal('Kegiatan tidak ditemukan.', 'DATA');
  if (lama && str_(lama.rombel_id)) throw Gagal('Kegiatan ini milik satu kelas. Ubah dari menu Kokurikuler wali kelas.', 'DATA');
  if (lama) {
    cekRombelTidakTerkunci_(rombelPesertaKegiatan_(lama.id), periode.id, 'kegiatan "' + lama.judul + '"');
    if (lama.fase && lama.fase !== fase && kelompokKoku_(function (g) { return g.kegiatan_id === lama.id && g.anggota_ids.length; }).length) {
      throw Gagal('Fase tidak bisa diganti karena kelompok sudah berisi siswa. Kosongkan kelompok dulu.', 'VALIDASI');
    }
  }
  var row = {
    id: lama ? lama.id : uid_('kg_'), rombel_id: '', periode_id: lama ? lama.periode_id : periode.id,
    judul: str_(d.judul).slice(0, 200), tema: tema.tema, tema_id: tema.tema_id, deskripsi: str_(d.deskripsi).slice(0, 2000),
    dimensi_ids: dims.join(','), updated_at: nowIso_(), fase: fase, lingkup: 'kelompok',
    nilai: lama ? (lama.nilai || {}) : {}, catatan: lama ? (lama.catatan || {}) : {}
  };
  pastikanHeader_('Kegiatan');
  tulisBlok_('Kegiatan', row);
  audit_(user, lama ? 'UBAH_KEGIATAN' : 'TAMBAH_KEGIATAN', 'Kegiatan', row.id, { judul: row.judul, lingkup: 'kelompok', fase: fase });
  row.dimensi_ids = dims;
  return row;
}

function apiSimpanKelompokKoku_(d, user) {
  var k = bacaBlok_('Kegiatan', [d.kegiatan_id])[d.kegiatan_id];
  if (!k || lingkupKoku_(k) !== 'kelompok') throw Gagal('Kegiatan lintas kelas tidak ditemukan.', 'DATA');
  var periode = cariPeriode_(k.periode_id);
  wajib_(d, ['nama']);
  var lama = d.id ? kelompokKoku_(function (g) { return g.id === d.id; })[0] : null;
  if (d.id && !lama) throw Gagal('Kelompok tidak ditemukan.', 'DATA');
  var koor = str_(d.koordinator_id);
  if (!koor) throw Gagal('Pilih guru koordinator kelompok.', 'VALIDASI');
  var pk = cariId_('Pengguna', koor);
  var pr = pk ? peranList_(pk.peran) : [];
  if (!pk || !bool_(pk.aktif === '' ? true : pk.aktif) || pr.indexOf('superadmin') > -1 || !pr.some(function (x) { return ['guru', 'kepsek', 'operator'].indexOf(x) > -1; })) {
    throw Gagal('Koordinator harus akun guru/staf yang aktif.', 'VALIDASI');
  }
  var ta = anggotaTA_(periode), lain = {};
  kelompokKoku_(function (g) { return g.kegiatan_id === k.id && (!lama || g.id !== lama.id); }).forEach(function (g) {
    g.anggota_ids.forEach(function (aid) { lain[aid] = g.nama; });
  });
  var ps = petaId_('Siswa');
  var anggota = (Array.isArray(d.anggota_ids) ? d.anggota_ids : String(d.anggota_ids || '').split(',')).map(str_).filter(Boolean);
  anggota = anggota.filter(function (x, i) { return anggota.indexOf(x) === i; });
  if (anggota.length > 400) throw Gagal('Satu kelompok paling banyak 400 siswa.', 'VALIDASI');
  anggota.forEach(function (aid) {
    var x = ta[aid];
    if (!x) throw Gagal('Ada siswa yang tidak terdaftar di kelas tahun ajaran ' + periode.tahun_ajaran + '. Muat ulang halaman.', 'DATA');
    var f = x.rb.fase || faseDari_(x.rb.tingkat);
    if (f !== k.fase) throw Gagal((ps[x.a.siswa_id] || {}).nama + ' (' + x.rb.nama + ') bukan siswa Fase ' + k.fase + '.', 'VALIDASI');
    if (lain[aid]) throw Gagal((ps[x.a.siswa_id] || {}).nama + ' sudah masuk kelompok "' + lain[aid] + '" pada kegiatan ini.', 'VALIDASI');
  });
  // siswa yang ditambah/dikeluarkan memengaruhi rapor kelasnya → kelas itu tidak boleh sedang diajukan/terkunci
  var sebelum = lama ? lama.anggota_ids : [];
  var berubah = anggota.filter(function (a) { return sebelum.indexOf(a) < 0; }).concat(sebelum.filter(function (a) { return anggota.indexOf(a) < 0; }));
  var rbUbah = {};
  berubah.forEach(function (aid) { if (ta[aid]) rbUbah[ta[aid].rb.id] = 1; });
  cekRombelTidakTerkunci_(Object.keys(rbUbah), periode.id, 'anggota kelompok kokurikuler');
  var row = { id: lama ? lama.id : uid_('kk_'), kegiatan_id: k.id, periode_id: k.periode_id, nama: str_(d.nama).slice(0, 80),
    koordinator_id: koor, anggota_ids: anggota.join(','), updated_at: nowIso_() };
  upsert_('KelompokKoku', 'id', [row]);
  audit_(user, lama ? 'UBAH_KELOMPOK_KOKU' : 'TAMBAH_KELOMPOK_KOKU', 'KelompokKoku', row.id,
    { nama: row.nama, kegiatan: k.judul, koordinator: pk.nama, jumlah: anggota.length });
  row.anggota_ids = anggota;
  row.koordinator = pk.nama;
  return row;
}

function apiHapusKelompokKoku_(d, user) {
  var g = kelompokKoku_(function (x) { return x.id === d.id; })[0];
  if (!g) throw Gagal('Kelompok tidak ditemukan.', 'DATA');
  var ag = petaId_('Anggota'), rb = {};
  g.anggota_ids.forEach(function (aid) { if (ag[aid]) rb[ag[aid].rombel_id] = 1; });
  cekRombelTidakTerkunci_(Object.keys(rb), g.periode_id, 'kelompok "' + g.nama + '"');
  hapusWhere_('KelompokKoku', function (x) { return String(x.id) === String(g.id); });
  audit_(user, 'HAPUS_KELOMPOK_KOKU', 'KelompokKoku', g.id, { nama: g.nama, jumlah: g.anggota_ids.length });
  return true;
}

/* ============================================================
 *  API: INPUT CAPAIAN OLEH KOORDINATOR KELOMPOK
 * ============================================================ */
/** Kelompok yang boleh dinilai pengguna ini pada periode (operator: semua). */
function kelompokSaya_(user, periodeId) {
  var op = punya_(user, 'operator');
  return kelompokKoku_(function (g) { return g.periode_id === periodeId && (op || g.koordinator_id === user.u); });
}

function apiKokuKelompok_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var semua = kelompokSaya_(user, periode.id);
  var petaKeg = {};
  kegiatanLintas_(periode.id).forEach(function (k) { petaKeg[k.id] = k; });
  semua = semua.filter(function (g) { return petaKeg[g.kegiatan_id]; });
  var petaPeng = petaId_('Pengguna'), petaTema = petaId_('TemaKoku');
  var daftar = semua.map(function (g) {
    var k = petaKeg[g.kegiatan_id];
    return { id: g.id, nama: g.nama, kegiatan_id: k.id, kegiatan: k.judul, fase: k.fase, jumlah: g.anggota_ids.length,
      koordinator: (petaPeng[g.koordinator_id] || {}).nama || '',
      dinilai: g.anggota_ids.filter(function (aid) { return Object.keys(k.nilai[aid] || {}).length; }).length };
  });
  var pilih = semua.filter(function (g) { return g.id === d.kelompok_id; })[0] || semua[0];
  var out = { periode_id: periode.id, daftar: daftar, kelompok: null };
  if (!pilih) return out;
  var k = petaKeg[pilih.kegiatan_id], ta = anggotaTA_(periode), ps = petaId_('Siswa');
  var statusRb = {};
  var anggota = pilih.anggota_ids.filter(function (aid) { return ta[aid]; }).map(function (aid) {
    var x = ta[aid], s = ps[x.a.siswa_id] || {};
    if (statusRb[x.rb.id] === undefined) statusRb[x.rb.id] = terkunci_(statusRombel_(x.rb.id, periode.id).SAS);
    return { id: aid, nama: s.nama, panggilan: s.panggilan, no_absen: Number(x.a.no_absen) || 0, rombel_id: x.rb.id, rombel: x.rb.nama,
      terkunci: statusRb[x.rb.id] };
  }).sort(function (a, b) { return String(a.rombel).localeCompare(String(b.rombel), 'id', { numeric: true }) || a.no_absen - b.no_absen; });
  var nilai = {}, catatan = {};
  anggota.forEach(function (a) { if (k.nilai[a.id]) nilai[a.id] = k.nilai[a.id]; if (k.catatan[a.id]) catatan[a.id] = k.catatan[a.id]; });
  out.kelompok = {
    id: pilih.id, nama: pilih.nama, koordinator_id: pilih.koordinator_id, koordinator: (petaPeng[pilih.koordinator_id] || {}).nama || '',
    kegiatan: { id: k.id, judul: k.judul, tema: namaTemaKegiatan_(k, petaTema), fase: k.fase, deskripsi: k.deskripsi,
      dimensi_ids: k.dimensi_ids, nilai: nilai, catatan: catatan, lingkup: 'kelompok' },
    anggota: anggota,
    bisaTulis: punya_(user, 'operator') || pilih.koordinator_id === user.u
  };
  return out;
}

/**
 * Hak menulis capaian/catatan satu siswa pada kegiatan lintas kelas:
 *  - operator: semua; koordinator kelompok siswa itu: capaian & catatan; wali kelas siswa itu: catatan saja.
 * Mengembalikan pesan galat (string) atau '' bila boleh.
 */
function hakNilaiLintas_(user, kegiatan, aid, apa, peta) {
  var g = peta.kelompok[aid];
  if (!g) return 'Siswa ini tidak terdaftar di kelompok mana pun pada kegiatan "' + kegiatan.judul + '".';
  if (punya_(user, 'operator') || g.koordinator_id === user.u) return '';
  var a = peta.anggota[aid], rb = a && cariId_('Rombel', a.rombel_id);
  if (apa === '_catatan' && rb && rb.wali_id === user.u) return '';
  return apa === '_catatan' ? 'Hanya koordinator kelompok "' + g.nama + '" atau wali kelas siswa yang bisa menulis catatan ini.'
    : 'Hanya koordinator kelompok "' + g.nama + '" yang bisa mengisi capaian siswa ini.';
}

/* ============================================================
 *  KEGIATAN UNTUK SATU KELAS (dipakai rapor, kelengkapan, halaman wali)
 * ============================================================ */
/**
 * Kegiatan lintas kelas yang diikuti siswa kelas ini. Setiap kegiatan diberi `peserta` (anggota_id → kelompok)
 * yang hanya berisi siswa kelas ini, sehingga narasi rapor hanya dibuat untuk siswa yang benar-benar ikut.
 */
function kegiatanLintasRombel_(rombelId, periodeId) {
  var ids = {};
  anggotaRombel_(rombelId).forEach(function (a) { ids[a.id] = 1; });
  var kel = kelompokKoku_(function (g) { return g.periode_id === periodeId; });
  var perKeg = {};
  kel.forEach(function (g) {
    g.anggota_ids.forEach(function (aid) {
      if (!ids[aid]) return;
      (perKeg[g.kegiatan_id] = perKeg[g.kegiatan_id] || {})[aid] = g;
    });
  });
  var kid = Object.keys(perKeg);
  if (!kid.length) return [];
  var blok = bacaBlok_('Kegiatan', kid);
  return kid.map(function (id) { return blok[id]; }).filter(Boolean).map(normKegiatan_).map(function (k) {
    k.peserta = perKeg[k.id];
    return k;
  });
}

/* ============================================================
 *  MIGRASI DATA (dijalankan setupAppEnvironment; aman diulang)
 * ============================================================ */
function migrasiKokurikuler_() {
  var hasil = { tema_contoh: 0, tema_dari_kegiatan: 0, kegiatan_ditautkan: 0 };
  if (!bacaTabel_('TemaKoku').length) {
    tambah_('TemaKoku', TEMA_KOKU_CONTOH.map(function (t, i) {
      return { id: 'tm_contoh' + (i + 1), nama: t[0], deskripsi: t[1], fase: '', dimensi_ids: t[2], urutan: i + 1, aktif: true, dibuat_at: nowIso_() };
    }));
    hasil.tema_contoh = TEMA_KOKU_CONTOH.length;
  }
  var ringkas = ringkasBlok_('Kegiatan', 8);
  if (!ringkas.length) return hasil;
  var blok = bacaBlok_('Kegiatan', ringkas.map(function (k) { return String(k.id); }));
  var rb = petaId_('Rombel'), urut = bacaTabel_('TemaKoku').length;
  ringkas.forEach(function (r) {
    var k = blok[String(r.id)];
    if (!k) return;
    var ubah = false;
    if (!str_(k.lingkup)) { k.lingkup = str_(k.rombel_id) ? 'rombel' : 'kelompok'; ubah = true; }
    if (!str_(k.fase) && rb[k.rombel_id]) { k.fase = rb[k.rombel_id].fase || faseDari_(rb[k.rombel_id].tingkat); ubah = true; }
    if (!str_(k.tema_id) && str_(k.tema)) {
      var t = cariTemaNama_(k.tema);
      if (!t) {
        t = { id: uid_('tm_'), nama: str_(k.tema).slice(0, 120), deskripsi: '', fase: '', dimensi_ids: '', urutan: ++urut, aktif: true, dibuat_at: nowIso_() };
        tambah_('TemaKoku', [t]);
        hasil.tema_dari_kegiatan++;
      }
      k.tema_id = t.id;
      hasil.kegiatan_ditautkan++;
      ubah = true;
    }
    if (ubah) tulisBlok_('Kegiatan', k);
  });
  return hasil;
}

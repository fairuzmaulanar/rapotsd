/* ######################## Rapor ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Rapor.gs
 *  Data wali kelas, kokurikuler, leger, penyusunan rapor,
 *  alur persetujuan (draft → diajukan → disetujui → terkunci),
 *  verifikasi QR publik, dan portal orang tua.
 * ============================================================
 */

var STATUS_TERKUNCI = ['diajukan', 'disetujui', 'terkunci'];

function terkunci_(st) { return !!(st && STATUS_TERKUNCI.indexOf(st.status) > -1); }

function kunciSR_(rombelId, periodeId, jenis) { return rombelId + '|' + periodeId + '|' + jenis; }

function statusRombel_(rombelId, periodeId) {
  var out = { STS: { status: 'draft' }, SAS: { status: 'draft' } };
  bacaTabel_('StatusRapor').forEach(function (s) {
    if (s.rombel_id === rombelId && s.periode_id === periodeId && out[s.jenis]) out[s.jenis] = copy_(s);
  });
  return out;
}

/**
 * v1.7.0: data yang memengaruhi isi rapor tidak boleh diubah saat rapor kelas itu SEDANG DIPERIKSA kepala sekolah
 * (status "diajukan"), agar yang disetujui sama dengan yang diperiksa. Setelah disetujui, salinan beku melindunginya.
 */
function cekTidakDiajukan_(rombelId, apa) {
  var per = periodeAktif_();
  if (!per) return;
  var st = statusRombel_(rombelId, per.id);
  ['STS', 'SAS'].forEach(function (j) {
    if (st[j].status === 'diajukan') {
      var rb = cariId_('Rombel', rombelId) || {};
      throw Gagal('Rapor ' + j + ' ' + (rb.nama || '') + ' sedang menunggu persetujuan kepala sekolah, jadi ' + apa +
        ' belum bisa diubah. Minta kepala sekolah menyetujui atau mengembalikannya dulu.', 'TERKUNCI');
    }
  });
}

function cekTidakTerkunci_(rombelId, periodeId, jenis) {
  var st = statusRombel_(rombelId, periodeId)[jenis];
  if (terkunci_(st)) {
    var label = { diajukan: 'sudah diajukan ke kepala sekolah', disetujui: 'sudah disetujui kepala sekolah', terkunci: 'sudah dikunci' }[st.status];
    throw Gagal('Rapor ' + jenis + ' rombel ini ' + label + ', sehingga nilai tidak bisa diubah. ' +
      'Minta kepala sekolah mengembalikan pengajuan atau operator membuka kunci.', 'TERKUNCI');
  }
}

function setStatus_(rombelId, periodeId, jenis, patch) {
  var key = kunciSR_(rombelId, periodeId, jenis);
  var lama = bacaTabel_('StatusRapor').filter(function (s) { return s.key === key; })[0];
  var row = lama ? copy_(lama) : { key: key, rombel_id: rombelId, periode_id: periodeId, jenis: jenis, status: 'draft' };
  Object.keys(patch).forEach(function (k) { row[k] = patch[k]; });
  upsert_('StatusRapor', 'key', [row]);
  return row;
}

/* ============================================================
 *  WALI KELAS: absensi, catatan, ekskul, kenaikan
 * ============================================================ */
function kunciWB_(rombelId, periodeId) { return rombelId + '|' + periodeId; }

function ambilWB_(rombelId, periodeId) {
  var k = kunciWB_(rombelId, periodeId);
  var b = bacaBlok_('WaliBlok', [k])[k];
  if (!b) b = { key: k, rombel_id: rombelId, periode_id: periodeId, updated_at: '', updated_by: '', data: {} };
  b.data = b.data || {};
  return b;
}

function apiWaliData_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, false);
  var periode = cariPeriode_(d.periode_id);
  var wb = ambilWB_(rb.id, periode.id);
  var det = apiRombelDetail_({ rombel_id: rb.id }, user);
  var bisaTulis = punya_(user, 'operator') || rb.wali_id === user.u;
  return {
    rombel: det.rombel, anggota: det.anggota, data: wb.data, periode_id: periode.id,
    status: statusRombel_(rb.id, periode.id), bisaTulis: bisaTulis, updated_at: wb.updated_at
  };
}

function apiSimpanWali_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, true);
  var periode = cariPeriode_(d.periode_id);
  cekTidakTerkunci_(rb.id, periode.id, 'SAS');
  var ada = {};
  anggotaRombel_(rb.id).forEach(function (a) { ada[a.id] = 1; });
  sh_('WaliBlok');   // v1.8.0: persiapan di luar antrean
  return kritis_(function () {
  cekTidakTerkunci_(rb.id, periode.id, 'SAS');
  var wb = ambilWB_(rb.id, periode.id);
  // Format antrean simpan otomatis: changes [{anggota_id, field, value}] → digabung per siswa
  var rows = d.rows || [];
  if (d.changes) {
    var per = {};
    d.changes.forEach(function (c) {
      if (['sakit', 'izin', 'alpa', 'catatan', 'naik', 'ekskul'].indexOf(c.field) < 0) return;
      per[c.anggota_id] = per[c.anggota_id] || { anggota_id: c.anggota_id };
      per[c.anggota_id][c.field] = c.value;
    });
    rows = rows.concat(Object.keys(per).map(function (k) { return per[k]; }));
  }
  rows.forEach(function (r) {
    if (!ada[r.anggota_id]) return;
    var o = wb.data[r.anggota_id] || {};
    ['sakit', 'izin', 'alpa'].forEach(function (k) {
      if (r[k] === undefined) return;
      var v = r[k] === '' || r[k] === null ? '' : Number(r[k]);
      if (v !== '' && (isNaN(v) || v < 0 || v > 200)) throw Gagal('Jumlah hari ' + k + ' tidak valid.', 'VALIDASI');
      o[k] = v;
    });
    if (r.catatan !== undefined) o.catatan = str_(r.catatan).slice(0, 1200);
    if (r.naik !== undefined) o.naik = r.naik === '' ? '' : (bool_(r.naik) ? 'ya' : 'tidak');
    if (r.ekskul !== undefined) {
      o.ekskul = (r.ekskul || []).filter(function (e) { return e && e.id; }).slice(0, 6).map(function (e) {
        return { id: e.id, predikat: str_(e.predikat), keterangan: str_(e.keterangan).slice(0, 300) };
      });
    }
    wb.data[r.anggota_id] = o;
  });
  wb.updated_at = nowIso_();
  wb.updated_by = user.n || user.u;
  tulisBlok_('WaliBlok', wb);
  return { data: wb.data, updated_at: wb.updated_at };
  });
}

/* ============================================================
 *  KOKURIKULER (8 dimensi profil lulusan)
 * ============================================================ */
function kegiatanRombel_(rombelId, periodeId) {
  var ids = ringkasBlok_('Kegiatan', 8).filter(function (k) { return k.rombel_id === rombelId && k.periode_id === periodeId; })
    .map(function (k) { return String(k.id); });
  var blok = bacaBlok_('Kegiatan', ids);
  return ids.map(function (id) { return blok[id]; }).filter(Boolean).map(normKegiatan_);
}

/** v1.15.0: kegiatan satu kelas + kegiatan lintas kelas yang diikuti siswanya (untuk rapor & kelengkapan). */
function kegiatanSemuaRombel_(rombelId, periodeId) {
  return kegiatanRombel_(rombelId, periodeId).concat(kegiatanLintasRombel_(rombelId, periodeId));
}

/** Apakah siswa ikut kegiatan ini (kegiatan kelas: semua siswa; lintas kelas: anggota kelompok). */
function ikutKegiatan_(k, aid) { return !k.peserta || !!k.peserta[aid]; }

function apiKokurikuler_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, false);
  var periode = cariPeriode_(d.periode_id);
  var det = apiRombelDetail_({ rombel_id: rb.id }, user);
  var petaPeng = petaId_('Pengguna'), petaTema = petaId_('TemaKoku');
  var waliAtauOp = punya_(user, 'operator') || rb.wali_id === user.u;
  // v1.15.0: kegiatan lintas kelas yang diikuti siswa kelas ini (capaian diisi koordinator kelompok)
  var lintas = kegiatanLintasRombel_(rb.id, periode.id).map(function (k) {
    var nilai = {}, catatan = {}, peserta = {};
    Object.keys(k.peserta).forEach(function (aid) {
      var g = k.peserta[aid];
      if (k.nilai[aid]) nilai[aid] = k.nilai[aid];
      if (k.catatan[aid]) catatan[aid] = k.catatan[aid];
      peserta[aid] = { kelompok_id: g.id, kelompok: g.nama, koordinator: (petaPeng[g.koordinator_id] || {}).nama || '',
        bisaNilai: punya_(user, 'operator') || g.koordinator_id === user.u };
    });
    return { id: k.id, judul: k.judul, tema: namaTemaKegiatan_(k, petaTema), tema_id: k.tema_id || '', fase: k.fase, deskripsi: k.deskripsi,
      dimensi_ids: k.dimensi_ids, lingkup: 'kelompok', nilai: nilai, catatan: catatan, peserta: peserta, bisaCatatan: waliAtauOp };
  });
  return {
    rombel: det.rombel, anggota: det.anggota, periode_id: periode.id,
    kegiatan: kegiatanRombel_(rb.id, periode.id).map(function (k) { k.tema = namaTemaKegiatan_(k, petaTema); return k; }),
    lintas: lintas,
    status: statusRombel_(rb.id, periode.id),
    bisaTulis: waliAtauOp
  };
}

function apiSimpanKegiatan_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, true);
  var periode = cariPeriode_(d.periode_id);
  cekTidakTerkunci_(rb.id, periode.id, 'SAS');
  wajib_(d, ['judul']);
  var dims = idsDimensi_(d.dimensi_ids);
  if (!dims.length) throw Gagal('Pilih minimal satu dimensi profil lulusan.', 'VALIDASI');
  var lama = null;
  if (d.id) lama = bacaBlok_('Kegiatan', [d.id])[d.id] || null;
  if (lama && (lingkupKoku_(lama) === 'kelompok' || String(lama.rombel_id) !== String(rb.id))) {
    throw Gagal('Kegiatan ini bukan milik kelas ' + rb.nama + '. Kegiatan lintas kelas diubah operator di menu Data Kokurikuler.', 'AKSES');
  }
  var fase = rb.fase || faseDari_(rb.tingkat);
  var tema = temaDariMasukan_(d, fase);   // v1.15.0: pilih dari Daftar Tema (teks bebas lama tetap diterima)
  var row = {
    id: d.id || uid_('kg_'), rombel_id: rb.id, periode_id: periode.id,
    judul: str_(d.judul).slice(0, 200), tema: tema.tema, tema_id: tema.tema_id, deskripsi: str_(d.deskripsi).slice(0, 2000),
    dimensi_ids: dims.join(','), updated_at: nowIso_(), fase: fase, lingkup: 'rombel',
    nilai: lama ? (lama.nilai || {}) : {}, catatan: lama ? (lama.catatan || {}) : {}
  };
  tulisBlok_('Kegiatan', row);
  audit_(user, lama ? 'UBAH_KEGIATAN' : 'TAMBAH_KEGIATAN', 'Kegiatan', row.id, { judul: row.judul });
  row.dimensi_ids = dims;
  return row;
}

function apiHapusKegiatan_(d, user) {
  var k = bacaBlok_('Kegiatan', [d.id])[d.id];
  if (!k) throw Gagal('Kegiatan tidak ditemukan.', 'DATA');
  if (lingkupKoku_(k) === 'kelompok') {
    if (!punya_(user, 'operator')) throw Gagal('Kegiatan lintas kelas hanya bisa dihapus operator.', 'AKSES');
    cekRombelTidakTerkunci_(rombelPesertaKegiatan_(k.id), k.periode_id, 'kegiatan "' + k.judul + '"');
    hapusWhere_('KelompokKoku', function (g) { return String(g.kegiatan_id) === String(k.id); });
  } else {
    aksesRombel_(user, k.rombel_id, true);
    cekTidakTerkunci_(k.rombel_id, k.periode_id, 'SAS');
  }
  hapusWhere_('Kegiatan', function (x) { return String(x.id) === String(d.id); });
  bump_('ix_Kegiatan'); bump_('rk_Kegiatan'); bump_('b_Kegiatan');
  audit_(user, 'HAPUS_KEGIATAN', 'Kegiatan', d.id, { judul: k.judul });
  return true;
}

function apiSimpanNilaiKoku_(d, user) {
  var k0 = bacaBlok_('Kegiatan', [d.kegiatan_id])[d.kegiatan_id];
  if (!k0) throw Gagal('Kegiatan tidak ditemukan.', 'DATA');
  var lintas = lingkupKoku_(k0) === 'kelompok', peta = null;
  if (lintas) {
    // v1.15.0: kegiatan lintas kelas → hak & kunci diperiksa per siswa (koordinator kelompoknya / wali kelasnya)
    peta = { kelompok: petaKelompok_(k0.id), anggota: petaId_('Anggota') };
    var rbCek = {};
    (d.changes || []).map(function (c) { return { a: c.a, d: c.d }; }).concat((d.catatan || []).map(function (c) { return { a: c.a, d: '_catatan' }; }))
      .forEach(function (c) {
        var e = hakNilaiLintas_(user, k0, c.a, c.d, peta);
        if (e) throw Gagal(e, 'AKSES');
        rbCek[peta.anggota[c.a].rombel_id] = 1;
      });
    cekRombelTidakTerkunci_(Object.keys(rbCek), k0.periode_id, 'capaian kokurikuler');
  } else {
    aksesRombel_(user, k0.rombel_id, true);
    cekTidakTerkunci_(k0.rombel_id, k0.periode_id, 'SAS');
  }
  sh_('Kegiatan');   // v1.8.0: persiapan di luar antrean
  return kritis_(function () {
  if (lintas) cekRombelTidakTerkunci_(Object.keys(rbCek), k0.periode_id, 'capaian kokurikuler');
  else cekTidakTerkunci_(k0.rombel_id, k0.periode_id, 'SAS');
  var k = bacaBlok_('Kegiatan', [d.kegiatan_id])[d.kegiatan_id];
  if (!k) throw Gagal('Kegiatan tidak ditemukan.', 'DATA');
  k.nilai = k.nilai || {};
  k.catatan = k.catatan || {};
  var dims = String(k.dimensi_ids || '').split(',');
  var label = labelKokurikuler_();
  (d.changes || []).forEach(function (c) {
    if (c.d === '_catatan') { if (str_(c.v)) k.catatan[c.a] = str_(c.v).slice(0, 800); else delete k.catatan[c.a]; return; }
    if (dims.indexOf(c.d) < 0) return;
    if (c.v && label.indexOf(c.v) < 0) throw Gagal('Capaian tidak valid: ' + c.v + '. Pilihan: ' + label.join(', ') + '.', 'VALIDASI');
    k.nilai[c.a] = k.nilai[c.a] || {};
    if (c.v) k.nilai[c.a][c.d] = c.v; else delete k.nilai[c.a][c.d];
    if (!Object.keys(k.nilai[c.a]).length) delete k.nilai[c.a];
  });
  (d.catatan || []).forEach(function (c) {
    if (str_(c.text)) k.catatan[c.a] = str_(c.text).slice(0, 800); else delete k.catatan[c.a];
  });
  k.updated_at = nowIso_();
  tulisBlok_('Kegiatan', k);
  if (lintas) {   // klien hanya menerima data siswa yang dikirimnya (tidak membocorkan kelompok lain)
    var n = {}, ct = {};
    (d.changes || []).concat(d.catatan || []).forEach(function (c) { if (k.nilai[c.a]) n[c.a] = k.nilai[c.a]; if (k.catatan[c.a]) ct[c.a] = k.catatan[c.a]; });
    return { nilai: n, catatan: ct, updated_at: k.updated_at };
  }
  return { nilai: k.nilai, catatan: k.catatan, updated_at: k.updated_at };
  });
}

/* ============================================================
 *  PENYUSUNAN NILAI KELAS (dipakai leger, rapor, persetujuan)
 * ============================================================ */
function susunKelas_(rombelId, periodeId) {
  var rb = cariId_('Rombel', rombelId);
  var mrs = bacaTabel_('MapelRombel').filter(function (m) { return m.rombel_id === rombelId; });
  var petaMapel = petaId_('Mapel'), petaSiswa = petaId_('Siswa');
  // v1.16.0: urutan & kelompok mapel di rapor per tingkat (menu Tampilan Rapor); bawaan = urutan di menu Mapel
  var aturMapel = aturMapelRapor_(rb ? rb.tingkat : 0);
  mrs = mrs.filter(function (m) { return petaMapel[m.mapel_id]; }).sort(function (a, b) {
    return bandingMapelRapor_(aturMapel, a.mapel_id, b.mapel_id);
  });
  var keys = mrs.map(function (m) { return kunciBN_(m.id, periodeId); });
  var bloks = bacaBlok_('BukuNilai', keys);
  var anggota = anggotaRombel_(rombelId).map(copy_).sort(function (a, b) { return Number(a.no_absen) - Number(b.no_absen); });
  var predikat = opsiHitung_(null);
  var hasil = {}; // anggotaId -> mrId -> hitung
  var pesertaMr = {};
  mrs.forEach(function (m) {
    var peserta = pesertaMr_(m, petaMapel[m.mapel_id], anggota, petaSiswa);
    pesertaMr[m.id] = {};
    peserta.forEach(function (a) { pesertaMr[m.id][a.id] = 1; });
    var blok = bloks[kunciBN_(m.id, periodeId)] || { lm: [], nilai: {}, desk: {} };
    peserta.forEach(function (a) {
      var s = petaSiswa[a.siswa_id];
      var opsi = { predikat: predikat.predikat, bimbingan: predikat.bimbingan, panggilan: opsiHitung_(s).panggilan, jumlahTP: predikat.jumlahTP,
        remedial: predikat.remedial };   // v1.11.0: sebelumnya leger & rapor selalu memakai aturan bawaan (kktp)
      hasil[a.id] = hasil[a.id] || {};
      hasil[a.id][m.id] = hitungSiswa_(blok, m, a.id, opsi);
    });
  });
  return { rombel: rb, mrs: mrs, petaMapel: petaMapel, petaSiswa: petaSiswa, anggota: anggota, hasil: hasil, pesertaMr: pesertaMr, aturMapel: aturMapel };
}

/** Kelengkapan per rombel untuk jenis rapor (dipakai pengajuan & dasbor). */
function kelengkapan_(kls, jenis) {
  var masalah = [], detail = [], total = 0, lengkap = 0;
  kls.mrs.forEach(function (m) {
    var mp = kls.petaMapel[m.mapel_id];
    var kurang = 0;
    Object.keys(kls.pesertaMr[m.id]).forEach(function (aid) {
      var h = (kls.hasil[aid] || {})[m.id];
      total++;
      var ok = jenis === 'STS' ? (h && h.sts !== null) : (h && h.lengkap);
      if (ok) lengkap++; else kurang++;
    });
    if (kurang) {
      masalah.push(mp.nama + ': ' + kurang + ' siswa belum lengkap');
      detail.push({ mr: m.id, mapel: mp.nama, kurang: kurang });   // P3.5: untuk daftar yang bisa diklik
    }
  });
  return { persen: total ? Math.round(lengkap / total * 100) : 0, masalah: masalah, detail: detail };
}

/** "Ani, Budi, Citra, dan 4 lainnya" */
function daftarNama_(arr, n) {
  n = n || 3;
  return arr.length <= n ? arr.join(', ') : arr.slice(0, n).join(', ') + ', dan ' + (arr.length - n) + ' lainnya';
}

/**
 * v1.8.0 — Kelengkapan data yang diisi WALI KELAS untuk rapor akhir semester.
 * wajib: true  → rapor tidak bisa diajukan sebelum dilengkapi (yang mengisi wali kelas sendiri).
 * wajib: false → pengingat saja; wali kelas tetap bisa mengajukan.
 * Rapor tengah semester (STS) tidak diperiksa di sini.
 */
function kelengkapanWali_(kls, periode, jenis) {
  var detail = [];
  if (jenis !== 'SAS') return { detail: detail, wajib: [], masalah: [] };
  var wb = ambilWB_(kls.rombel.id, periode.id);
  var nama = function (a) { return (kls.petaSiswa[a.siswa_id] || {}).nama || a.id; };
  var tambah = function (kode, label, rute, wajib, siswa) {
    if (siswa === true || (siswa && siswa.length)) detail.push({ kode: kode, label: label, rute: rute, wajib: wajib, siswa: siswa === true ? [] : siswa });
  };
  var anggota = kls.anggota;
  tambah('catatan', 'Catatan wali kelas belum diisi', '/kelas', true,
    anggota.filter(function (a) { return !str_((wb.data[a.id] || {}).catatan); }).map(nama));
  if (Number(periode.semester) === 2) {
    tambah('naik', 'Keputusan naik/tidak naik kelas belum diisi', '/kelas', true,
      anggota.filter(function (a) { return !str_((wb.data[a.id] || {}).naik); }).map(nama));
  }
  var adaAbsen = anggota.some(function (a) {
    var w = wb.data[a.id] || {};
    return ['sakit', 'izin', 'alpa'].some(function (k) { return w[k] !== undefined && w[k] !== ''; });
  });
  if (anggota.length && !adaAbsen) tambah('absensi', 'Absensi kelas masih kosong. Pastikan memang tidak ada siswa yang sakit, izin, atau alpa.', '/kelas', false, true);
  // v1.9.0: ekstrakurikuler (pengingat saja; tidak menghalangi pengajuan)
  var eksWajib = bacaTabel_('Ekskul').filter(function (e) { return bool_(e.wajib); });
  if (eksWajib.length) {
    tambah('ekskul_wajib', 'Ekskul wajib (' + eksWajib.map(function (e) { return e.nama; }).join(', ') + ') belum diisi', '/kelas', false,
      anggota.filter(function (a) {
        var ek = (wb.data[a.id] || {}).ekskul || [];
        return !eksWajib.every(function (e) { return ek.some(function (x) { return x && x.id === e.id; }); });
      }).map(nama));
  }
  tambah('ekskul_predikat', 'Predikat ekstrakurikuler belum diisi', '/kelas', false,
    anggota.filter(function (a) { return ((wb.data[a.id] || {}).ekskul || []).some(function (x) { return x && x.id && !str_(x.predikat); }); }).map(nama));
  var keg = kegiatanSemuaRombel_(kls.rombel.id, periode.id);   // v1.15.0: termasuk kegiatan lintas kelas
  if (!keg.length) tambah('kokurikuler', 'Belum ada kegiatan kokurikuler semester ini', '/kokurikuler', false, true);
  else {
    tambah('kokurikuler', 'Capaian kokurikuler belum diisi', '/kokurikuler', true,
      anggota.filter(function (a) { return !keg.some(function (k) { return ikutKegiatan_(k, a.id) && Object.keys((k.nilai || {})[a.id] || {}).length; }); }).map(nama));
    keg.filter(function (k) { return k.peserta; }).forEach(function (k) {
      var belum = anggota.filter(function (a) { return k.peserta[a.id] && !Object.keys(k.nilai[a.id] || {}).length; });
      if (belum.length) tambah('koku_lintas_' + k.id, 'Capaian kegiatan lintas kelas "' + k.judul + '" belum diisi koordinator kelompok', '/kokurikuler', false, belum.map(nama));
    });
  }
  var teks = function (x) { return x.label + (x.siswa.length ? ' (' + x.siswa.length + ' siswa: ' + daftarNama_(x.siswa) + ')' : ''); };
  return {
    detail: detail,
    wajib: detail.filter(function (x) { return x.wajib; }).map(teks),
    masalah: detail.filter(function (x) { return !x.wajib; }).map(teks)
  };
}

var INGATKAN_JEDA_JAM = 6;

/**
 * v1.8.0 — Wali kelas/operator mengirim email pengingat ke guru mapel yang nilainya belum lengkap di kelas ini.
 * Satu guru paling sering diingatkan sekali per 6 jam untuk kelas & jenis rapor yang sama.
 */
function apiIngatkanGuru_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, true);
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var kls = susunKelas_(rb.id, periode.id);
  var kl = kelengkapan_(kls, jenis);
  var p = pengaturan_();
  var pakaiEmail = String(p.notif_email || 'ya') !== 'tidak';
  var pakaiWA = String(p.notif_wa || 'tidak') === 'ya' && !!prop_('FONNTE_TOKEN');
  if (!pakaiEmail && !pakaiWA) throw Gagal('Notifikasi email dan WhatsApp sedang dinonaktifkan. Operator bisa menyalakannya di menu Profil, Periode & Predikat.', 'VALIDASI');
  var perGuru = {};
  kl.detail.forEach(function (x) {
    var mr = cariId_('MapelRombel', x.mr) || {};
    var gid = mr.guru_id || rb.wali_id || '';
    (perGuru[gid] = perGuru[gid] || []).push(x);
  });
  var c = CacheService.getScriptCache(), hasil = [];
  Object.keys(perGuru).forEach(function (gid) {
    var daftar = perGuru[gid];
    var g = gid ? cariId_('Pengguna', gid) : null;
    var r = { guru: g ? g.nama : '(belum ada pengampu)', mapel: daftar.map(function (x) { return x.mapel; }),
      kurang: daftar.reduce(function (s, x) { return s + x.kurang; }, 0) };
    var bisaEmail = g && pakaiEmail && /@/.test(g.email) && !/@(demo\.sch\.id|sekolah\.id)$/i.test(g.email);
    var bisaWA = g && pakaiWA && !!normalWA_(g.telp);
    var kunci = 'ingat_' + rb.id + '|' + periode.id + '|' + jenis + '|' + gid;
    if (!g) r.status = 'tanpa_pengampu';
    else if (gid === user.u) r.status = 'diri_sendiri';
    else if (!bool_(g.aktif)) r.status = 'nonaktif';
    else if (!bisaEmail && !bisaWA) r.status = 'tanpa_kontak';
    else if (c.get(kunci)) r.status = 'baru_saja';
    else {
      antriNotif_({
        ev: 'PENGINGAT_NILAI', ke: [gid], rute: '/nilai',
        subjek: 'Pengingat nilai Kelas ' + rb.nama + ' belum lengkap',
        teks: 'Yth. ' + g.nama + ',\n\n' + (user.n || 'Wali kelas') + ' mengingatkan bahwa nilai rapor ' + labelPeriode_(periode, jenis) +
          ' Kelas ' + rb.nama + ' belum lengkap:\n' + daftar.map(function (x) { return '- ' + x.mapel + ': ' + x.kurang + ' siswa'; }).join('\n') +
          '\n\nMohon dilengkapi agar rapor kelas bisa segera diajukan ke kepala sekolah. Terima kasih.'
      });
      c.put(kunci, '1', INGATKAN_JEDA_JAM * 3600);
      r.status = 'dikirim';
      r.lewat = [bisaEmail ? 'email' : '', bisaWA ? 'WhatsApp' : ''].filter(Boolean).join(' & ');
    }
    hasil.push(r);
  });
  var terkirim = hasil.filter(function (r) { return r.status === 'dikirim'; }).length;
  if (terkirim) audit_(user, 'INGATKAN_GURU', 'Rombel', rb.id, { jenis: jenis, guru: terkirim });
  return { hasil: hasil, terkirim: terkirim };
}

function apiLeger_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, false);
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var kls = susunKelas_(rb.id, periode.id);
  var wb = ambilWB_(rb.id, periode.id);
  // Kolom: mapel agama digabung menjadi satu kolom
  var kolom = [], adaAgama = false;
  kls.mrs.forEach(function (m) {
    var mp = kls.petaMapel[m.mapel_id];
    if (mp.kelompok === 'agama') {
      if (!adaAgama) { kolom.push({ id: 'AGAMA', nama: 'Pendidikan Agama dan Budi Pekerti', singkatan: 'PAI/BP', kelompok: 'agama' }); adaAgama = true; }
      return;
    }
    kolom.push({ id: m.id, nama: mp.nama, singkatan: mp.singkatan || mp.nama, kelompok: mp.kelompok, kktp: m.kktp });
  });
  var rows = kls.anggota.map(function (a) {
    var s = kls.petaSiswa[a.siswa_id] || {};
    var nilai = {}, jumlah = 0, n = 0;
    kls.mrs.forEach(function (m) {
      var h = (kls.hasil[a.id] || {})[m.id];
      if (!h) return;
      var v = jenis === 'STS' ? h.naSts : h.na;
      var kol = kls.petaMapel[m.mapel_id].kelompok === 'agama' ? 'AGAMA' : m.id;
      nilai[kol] = v;
      if (v !== null) { jumlah += v; n++; }
    });
    var w = wb.data[a.id] || {};
    return { anggota_id: a.id, no: Number(a.no_absen), nama: s.nama, nisn: s.nisn, nis: s.nis, jk: s.jk,
      nilai: nilai, jumlah: jumlah, rata: n ? Math.round(jumlah / n * 100) / 100 : null,
      sakit: w.sakit || 0, izin: w.izin || 0, alpa: w.alpa || 0 };
  });
  var urut = rows.filter(function (r) { return r.rata !== null; }).sort(function (a, b) { return b.jumlah - a.jumlah; });
  urut.forEach(function (r, i) { r.rank = (i > 0 && urut[i - 1].jumlah === r.jumlah) ? urut[i - 1].rank : i + 1; });
  var rataKolom = {};
  kolom.forEach(function (k) {
    var v = rows.map(function (r) { return r.nilai[k.id]; }).filter(function (x) { return x !== null && x !== undefined; });
    rataKolom[k.id] = v.length ? Math.round(v.reduce(function (s, x) { return s + x; }, 0) / v.length * 10) / 10 : null;
  });
  var kl = kelengkapan_(kls, jenis);
  kl.wali = kelengkapanWali_(kls, periode, jenis).detail;   // v1.8.0
  return { rombel: copy_(rb), periode_id: periode.id, jenis: jenis, kolom: kolom, rows: rows, rataKolom: rataKolom,
    kelengkapan: kl, status: statusRombel_(rb.id, periode.id) };
}

/** Susun isi rapor lengkap untuk sejumlah anggota. */
function susunRapor_(rombelId, periodeId, jenis, anggotaIds, klsSiap) {
  var periode = cariPeriode_(periodeId);
  var kls = klsSiap || susunKelas_(rombelId, periode.id);
  var p = pengaturan_();
  var wb = ambilWB_(rombelId, periode.id);
  var keg = kegiatanSemuaRombel_(rombelId, periode.id);
  var petaDim = petaId_('Dimensi'), petaEk = petaId_('Ekskul'), petaTema = petaId_('TemaKoku');
  var wali = kls.rombel.wali_id ? cariId_('Pengguna', kls.rombel.wali_id) : null;
  var status = statusRombel_(rombelId, periode.id)[jenis];
  var daftar = kls.anggota.filter(function (a) { return !anggotaIds || anggotaIds.indexOf(a.id) > -1; });
  var tanggal = jenis === 'STS' ? periode.tgl_rapor_sts : periode.tgl_rapor_sas;

  var rapor = daftar.map(function (a) {
    var s = kls.petaSiswa[a.siswa_id] || {};
    var panggilan = opsiHitung_(s).panggilan;
    var mapel = [];
    kls.mrs.forEach(function (m) {
      var h = (kls.hasil[a.id] || {})[m.id];
      if (!h) return;
      var mp = kls.petaMapel[m.mapel_id];
      var desk = h.deskripsi;
      if (jenis === 'STS') desk = h.autoH && !h.manual ? [h.autoH, h.autoL].filter(Boolean).join(' ') : h.deskripsi;
      mapel.push({ mr_id: m.id, nama: mp.nama, kelompok: mp.kelompok, na: jenis === 'STS' ? h.naSts : h.na, deskripsi: desk, kktp: m.kktp,
        kelompok_rapor: (kls.aturMapel[m.mapel_id] || {}).kelompok || '' });   // v1.16.0: subjudul kelompok di rapor
    });
    var w = wb.data[a.id] || {};
    var ekskul = (w.ekskul || []).map(function (e) {
      return { nama: (petaEk[e.id] || {}).nama || '-', jenis: str_((petaEk[e.id] || {}).jenis), predikat: e.predikat, keterangan: e.keterangan };
    });
    var koku = keg.filter(function (k) { return ikutKegiatan_(k, a.id); }).map(function (k) {
      // v1.15.0: nama tema dari Daftar Tema, dimensi yang dikuatkan, dan kelompok (kegiatan lintas kelas)
      return { judul: k.judul, tema: namaTemaKegiatan_(k, petaTema), narasi: narasiKokurikuler_(k, a.id, petaDim, panggilan),
        dimensi: k.dimensi_ids.map(function (did) { return (petaDim[did] || {}).nama; }).filter(Boolean),
        kelompok: k.peserta ? k.peserta[a.id].nama : '',
        capaian: Object.keys((k.nilai || {})[a.id] || {}).map(function (did) {
          return { dimensi: (petaDim[did] || {}).nama, capaian: k.nilai[a.id][did] };
        }) };
    }).filter(function (k) { return k.narasi; });
    var nilaiAda = mapel.filter(function (x) { return x.na !== null; });
    return {
      anggota_id: a.id, siswa_id: a.siswa_id, no_absen: Number(a.no_absen),
      siswa: { nama: s.nama, nisn: s.nisn, nis: s.nis, jk: s.jk, panggilan: s.panggilan, tempat_lahir: s.tempat_lahir,
        tanggal_lahir: s.tanggal_lahir, agama: s.agama, nama_ayah: s.nama_ayah, nama_ibu: s.nama_ibu, nama_wali: s.nama_wali, alamat: s.alamat },
      mapel: mapel,
      rata: nilaiAda.length ? Math.round(nilaiAda.reduce(function (x, y) { return x + y.na; }, 0) / nilaiAda.length * 100) / 100 : null,
      ekskul: ekskul, absensi: { sakit: w.sakit || 0, izin: w.izin || 0, alpa: w.alpa || 0 },
      catatan: w.catatan || '', naik: (jenis === 'SAS' && Number(periode.semester) === 2) ? (w.naik || '') : '',
      kokurikuler: koku,
      kode: jenis === 'STS' ? (w.kode_sts || '') : (w.kode_sas || ''),
      hash: jenis === 'STS' ? (w.hash_sts || '') : (w.hash_sas || '')
    };
  });
  return {
    sekolah: p, periode: copy_(periode), jenis: jenis, tanggal: tanggal || '',
    rombel: copy_(kls.rombel),
    wali: wali ? { nama: wali.nama, nip: wali.nip } : { nama: '', nip: '' },
    kepsek: { nama: p.kepala_sekolah || '', nip: p.nip_kepsek || '' },
    status: status, rapor: rapor
  };
}

function apiRaporData_(d, user) {
  var rb = cariId_('Rombel', d.rombel_id);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  if (!(punya_(user, 'operator') || punya_(user, 'kepsek') || rb.wali_id === user.u)) {
    throw Gagal('Rapor hanya dapat dibuka wali kelas, kepala sekolah, atau operator.', 'AKSES');
  }
  var periode = cariPeriode_(d.periode_id);
  return hiasRapor_(raporAtauBeku_(rb.id, periode.id, d.jenis === 'STS' ? 'STS' : 'SAS', d.anggota_ids || null));   // v1.16.0: + gambar & tata letak cetak
}

/* ============================================================
 *  SALINAN BEKU RAPOR (v1.7.0)
 *  Saat kepala sekolah menyetujui, isi rapor tiap siswa disimpan
 *  apa adanya di sheet RaporTerbit beserta hash-nya. Rapor yang
 *  sudah disetujui/dikunci selalu dibaca dari salinan ini, jadi
 *  perubahan predikat, KKTP, nama siswa, pengaturan, atau anggota
 *  kelas sesudahnya TIDAK mengubah rapor yang sudah terbit.
 *  Verifikasi QR menghitung ulang hash untuk mendeteksi perubahan.
 * ============================================================ */
function kunciRT_(anggotaId, periodeId, jenis) { return anggotaId + '|' + periodeId + '|' + jenis; }
function kunciRTKelas_(rombelId, periodeId, jenis) { return 'KELAS|' + rombelId + '|' + periodeId + '|' + jenis; }

/** Kunci HMAC khusus rapor (terpisah dari SESSION_SECRET agar rotasi sesi tidak membatalkan rapor yang sudah terbit). */
function kunciRaporRahasia_() {
  var s = prop_('RAPOR_SECRET');
  if (!s) { s = acak_(64); setProp_('RAPOR_SECRET', s); }
  return s;
}

/** Hash isi rapor satu siswa (kepala + isi, tanpa kolom hash itu sendiri). */
function hashRapor_(h, r) {
  var salin = JSON.parse(JSON.stringify(r));
  delete salin.hash;
  var isi = JSON.stringify({ h: h, r: salin });
  return sha256Hex_(isi + '|' + hmac_(isi, kunciRaporRahasia_()));
}

function kepalaRapor_(data) {
  return JSON.parse(JSON.stringify({ sekolah: data.sekolah, periode: data.periode, jenis: data.jenis, tanggal: data.tanggal,
    rombel: data.rombel, wali: data.wali, kepsek: data.kepsek }));
}

/** Baris RaporTerbit untuk satu siswa. r dimodifikasi: kode & hash diisi. */
function barisBeku_(data, r, kode, waktu) {
  var h = kepalaRapor_(data);
  r.kode = kode;
  r.hash = hashRapor_(h, r);
  return { key: kunciRT_(r.anggota_id, data.periode.id, data.jenis), rombel_id: data.rombel.id, periode_id: data.periode.id,
    jenis: data.jenis, anggota_id: r.anggota_id, siswa_id: r.siswa_id, kode: kode, hash: r.hash, dibuat_at: waktu,
    data: { h: h, r: r } };
}

/** Baris indeks per kelas: daftar siswa yang ikut terbit + kepala rapor. */
function barisKelasBeku_(data, barisSiswa, waktu) {
  var ids = barisSiswa.map(function (b) { return b.anggota_id; });
  return { key: kunciRTKelas_(data.rombel.id, data.periode.id, data.jenis), rombel_id: data.rombel.id, periode_id: data.periode.id,
    jenis: data.jenis, anggota_id: '', siswa_id: '', kode: '', hash: sha256Hex_(ids.join(',')), dibuat_at: waktu,
    data: { h: kepalaRapor_(data), ids: ids } };
}

/** Rapor dari salinan beku; null bila belum disetujui atau belum punya salinan (rapor terbit sebelum v1.7.0). */
function raporTerbit_(rombelId, periodeId, jenis, anggotaIds) {
  var st = statusRombel_(rombelId, periodeId)[jenis];
  if (!st || (st.status !== 'disetujui' && st.status !== 'terkunci')) return null;
  var kk = kunciRTKelas_(rombelId, periodeId, jenis);
  var kelas = bacaBlok_('RaporTerbit', [kk])[kk];
  if (!kelas || !kelas.data || !kelas.data.ids) return null;
  var ids = kelas.data.ids.filter(function (id) { return !anggotaIds || anggotaIds.indexOf(id) > -1; });
  if (!ids.length) return null;
  var keys = ids.map(function (id) { return kunciRT_(id, periodeId, jenis); });
  var baris = bacaBlok_('RaporTerbit', keys);
  var rapor = [];
  keys.forEach(function (k) { var b = baris[k]; if (b && b.data && b.data.r) rapor.push(b.data.r); });
  if (!rapor.length) return null;
  var h = kelas.data.h;
  return { sekolah: h.sekolah, periode: h.periode, jenis: h.jenis, tanggal: h.tanggal, rombel: h.rombel, wali: h.wali,
    kepsek: h.kepsek, status: st, rapor: rapor, beku: true, dibekukan_at: kelas.dibuat_at };
}

/** Rapor resmi: salinan beku bila sudah terbit, selain itu disusun dari data terkini (draf/pratinjau). */
function raporAtauBeku_(rombelId, periodeId, jenis, anggotaIds) {
  return raporTerbit_(rombelId, periodeId, jenis, anggotaIds) || susunRapor_(rombelId, periodeId, jenis, anggotaIds);
}

/**
 * Jalankan SEKALI dari editor setelah memasang v1.7.0: membuat salinan beku untuk rapor yang sudah
 * disetujui/dikunci sebelum pembaruan ini. Isinya diambil dari data SAAT INI, jadi jalankan sebelum
 * ada perubahan data master. Kode QR lama tetap berlaku (hash di sheet Verifikasi diperbarui).
 */
function bekukanRaporLama() {
  _JUMLAH_TP_PAKSA = 1;   // isi rapor lama = seperti saat disetujui (sebelum v1.8.0 deskripsi selalu 1 TP per kalimat)
  try { var hasil = denganKunci_(function () {
    var n = 0, kelas = 0;
    var shV = sh_('Verifikasi'), kolHash = SCHEMA.Verifikasi.indexOf('hash') + 1;
    bacaTabel_('StatusRapor').forEach(function (st) {
      if (st.status !== 'disetujui' && st.status !== 'terkunci') return;
      var kk = kunciRTKelas_(st.rombel_id, st.periode_id, st.jenis);
      if (bacaBlok_('RaporTerbit', [kk])[kk]) return;
      if (!cariId_('Rombel', st.rombel_id) || !cariId_('Periode', st.periode_id)) return;
      var data = susunRapor_(st.rombel_id, st.periode_id, st.jenis, null);
      var wb = ambilWB_(st.rombel_id, st.periode_id), beku = [], verifBaru = [], waktu = nowIso_();
      data.rapor.forEach(function (r) {
        var lama = r.kode;
        var kode = lama || acak_(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
        var b = barisBeku_(data, r, kode, waktu);
        beku.push(b);
        var o = wb.data[r.anggota_id] || {};
        if (st.jenis === 'STS') { o.kode_sts = kode; o.hash_sts = b.hash; } else { o.kode_sas = kode; o.hash_sas = b.hash; }
        wb.data[r.anggota_id] = o;
        var sel = lama ? shV.getRange('A:A').createTextFinder(lama).matchEntireCell(true).findNext() : null;
        if (sel) shV.getRange(sel.getRow(), kolHash).setValue(b.hash);
        else verifBaru.push({ kode: kode, siswa_id: r.siswa_id, anggota_id: r.anggota_id, rombel_id: st.rombel_id,
          periode_id: st.periode_id, jenis: st.jenis, nama: r.siswa.nama, kelas: data.rombel.nama,
          rata: r.rata === null ? '' : r.rata, hash: b.hash, dibuat_at: waktu });
        n++;
      });
      beku.push(barisKelasBeku_(data, beku, waktu));
      tulisBanyakBlok_('RaporTerbit', beku);
      wb.updated_at = waktu;
      tulisBlok_('WaliBlok', wb);
      if (verifBaru.length) tambah_('Verifikasi', verifBaru);
      audit_({ u: 'sistem', n: 'Pembaruan v1.7.0' }, 'BEKUKAN_RAPOR_LAMA', 'RaporTerbit', kk, { siswa: data.rapor.length });
      kelas++;
    });
    return { kelas: kelas, siswa: n };
  }, 30000); } finally { _JUMLAH_TP_PAKSA = null; }
  flushAudit_();
  Logger.log('🧊 Salinan beku dibuat untuk ' + hasil.kelas + ' rapor kelas (' + hasil.siswa + ' siswa). ' +
    (hasil.kelas ? 'Rapor yang sudah terbit kini tidak ikut berubah bila data master diubah.' : 'Tidak ada rapor lama yang perlu dibekukan.'));
  return hasil;
}

/* ============================================================
 *  ALUR PERSETUJUAN
 * ============================================================ */
function apiAjukanRapor_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, true);
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var st = statusRombel_(rb.id, periode.id)[jenis];
  if (terkunci_(st)) throw Gagal('Rapor ' + jenis + ' sudah ' + st.status + '.', 'STATUS');
  var kls = susunKelas_(rb.id, periode.id);
  var kl = kelengkapan_(kls, jenis);
  // v1.8.0: data yang diisi wali kelas sendiri (catatan, naik kelas, capaian kokurikuler) wajib lengkap
  var kw = kelengkapanWali_(kls, periode, jenis);
  if (kw.wajib.length) {
    throw Gagal('Lengkapi dulu data wali kelas: ' + kw.wajib.join('; ') + '.', 'WALI_BELUM_LENGKAP');
  }
  var semuaMasalah = kw.masalah.concat(kl.masalah);
  if (semuaMasalah.length && !d.paksa) {
    var bagian = [];
    if (kl.masalah.length) bagian.push('Nilai belum lengkap (' + kl.persen + '%): ' + kl.masalah.slice(0, 5).join('; ') +
      (kl.masalah.length > 5 ? '; dan ' + (kl.masalah.length - 5) + ' mapel lainnya' : '') + '.');
    if (kw.masalah.length) bagian.push('Perlu diperiksa: ' + kw.masalah.join('; ') + '.');
    throw Gagal(bagian.join(' '), 'BELUM_LENGKAP');
  }
  var row = setStatus_(rb.id, periode.id, jenis, {
    status: 'diajukan', catatan: semuaMasalah.length ? 'Diajukan dengan ' + semuaMasalah.length + ' kekurangan: ' + semuaMasalah.slice(0, 3).join('; ').slice(0, 600) : '',
    diajukan_by: user.n || user.u, diajukan_at: nowIso_()
  });
  audit_(user, 'AJUKAN_RAPOR', 'StatusRapor', row.key, { kelengkapan: kl.persen });
  notifAjukan_(rb, periode, jenis, user, semuaMasalah.length);
  return row;
}

function apiSetujuiRapor_(d, user) {
  // sesi demo (mode demo aktif, akun @demo.sch.id) tidak mengetahui sandi → konfirmasi sandi dilewati
  if (!user.dm && !cekSandi_(user.u, String(d.password || ''))) throw Gagal('Konfirmasi kata sandi kepala sekolah salah.', 'VALIDASI');
  return setujuiRapor_(d, user);
}

/** Inti persetujuan (tanpa cek sandi) — dipanggil apiSetujuiRapor_ setelah sandi dikonfirmasi, dan oleh pembuat data dummy. */
function setujuiRapor_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var hasil = [];
  (d.rombel_ids || []).forEach(function (rid) {
    var rb = cariId_('Rombel', rid);
    if (!rb) return;
    var st = statusRombel_(rid, periode.id)[jenis];
    if (st.status !== 'diajukan') { hasil.push({ rombel_id: rid, ok: false, pesan: rb.nama + ' belum diajukan wali kelas.' }); return; }
    var data = susunRapor_(rid, periode.id, jenis, null);
    var wb = ambilWB_(rid, periode.id);
    var verif = [], beku = [], waktu = nowIso_();
    data.rapor.forEach(function (r) {
      var kode = acak_(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
      var b = barisBeku_(data, r, kode, waktu);
      var o = wb.data[r.anggota_id] || {};
      if (jenis === 'STS') { o.kode_sts = kode; o.hash_sts = b.hash; } else { o.kode_sas = kode; o.hash_sas = b.hash; }
      wb.data[r.anggota_id] = o;
      beku.push(b);
      verif.push({ kode: kode, siswa_id: r.siswa_id, anggota_id: r.anggota_id, rombel_id: rid, periode_id: periode.id,
        jenis: jenis, nama: r.siswa.nama, kelas: rb.nama, rata: r.rata === null ? '' : r.rata, hash: b.hash, dibuat_at: waktu });
    });
    // v1.7.0: simpan salinan beku → rapor yang sudah disetujui tidak berubah walau data master diubah kemudian
    beku.push(barisKelasBeku_(data, beku, waktu));
    tulisBanyakBlok_('RaporTerbit', beku);
    wb.updated_at = waktu;
    tulisBlok_('WaliBlok', wb);
    tambah_('Verifikasi', verif);
    setStatus_(rid, periode.id, jenis, { status: 'disetujui', disetujui_by: user.n || user.u, disetujui_at: nowIso_(), catatan: '' });
    audit_(user, 'SETUJUI_RAPOR', 'StatusRapor', kunciSR_(rid, periode.id, jenis), { siswa: verif.length });
    hasil.push({ rombel_id: rid, ok: true, jumlah: verif.length });
    notifSetujui_(rb, periode, jenis, user, verif.length);
  });
  return hasil;
}

function apiKembalikanRapor_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  if (!str_(d.catatan)) throw Gagal('Tuliskan catatan perbaikan untuk wali kelas.', 'VALIDASI');
  var st = statusRombel_(d.rombel_id, periode.id)[jenis];
  if (st.status === 'terkunci') throw Gagal('Rapor sudah dikunci operator. Minta operator membuka kunci.', 'STATUS');
  var row = setStatus_(d.rombel_id, periode.id, jenis, { status: 'revisi', catatan: str_(d.catatan).slice(0, 1000) });
  audit_(user, 'KEMBALIKAN_RAPOR', 'StatusRapor', row.key, { catatan: d.catatan });
  var rbK = cariId_('Rombel', d.rombel_id);
  if (rbK) notifKembalikan_(rbK, periode, jenis, user, str_(d.catatan).slice(0, 1000));
  return row;
}

function apiKunciRapor_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var out = [];
  (d.rombel_ids || []).forEach(function (rid) {
    var st = statusRombel_(rid, periode.id)[jenis];
    if (st.status !== 'disetujui') { out.push({ rombel_id: rid, ok: false, pesan: 'Belum disetujui kepala sekolah.' }); return; }
    setStatus_(rid, periode.id, jenis, { status: 'terkunci', dikunci_at: nowIso_() });
    audit_(user, 'KUNCI_RAPOR', 'StatusRapor', kunciSR_(rid, periode.id, jenis));
    var nOrtu = notifRaporTerbitOrtu_(rid, periode, jenis, user);   // v1.14.0: kabari orang tua (bila dinyalakan superadmin)
    out.push({ rombel_id: rid, ok: true, notifOrtu: nOrtu });
  });
  return out;
}

function apiBukaKunciRapor_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  if (str_(d.alasan).length < 10) throw Gagal('Tuliskan alasan buka kunci (minimal 10 karakter) — tercatat di audit log.', 'VALIDASI');
  var row = setStatus_(d.rombel_id, periode.id, jenis, { status: 'revisi', catatan: 'Dibuka operator: ' + str_(d.alasan).slice(0, 800), dikunci_at: '' });
  audit_(user, 'BUKA_KUNCI', 'StatusRapor', row.key, { alasan: d.alasan });
  var rbB = cariId_('Rombel', d.rombel_id);
  if (rbB) notifBukaKunci_(rbB, periode, jenis, user, str_(d.alasan).slice(0, 800));
  return row;
}

/* ============================================================
 *  PROGRES (dasbor operator, guru, kepala sekolah)
 * ============================================================ */
function apiProgres_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var admin = punya_(user, 'operator') || punya_(user, 'kepsek');
  var rombel = bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === periode.tahun_ajaran; });
  var semuaMr = bacaTabel_('MapelRombel');
  if (!admin) {
    rombel = rombel.filter(function (rb) {
      return rb.wali_id === user.u || semuaMr.some(function (m) { return m.rombel_id === rb.id && m.guru_id === user.u; });
    });
  }
  var idRb = {};
  rombel.forEach(function (r) { idRb[r.id] = r; });
  var ringkas = {};
  ringkasBlok_('BukuNilai', 10).forEach(function (b) { if (b.periode_id === periode.id) ringkas[b.mr_id] = b; });
  var jml = {};
  bacaTabel_('Anggota').forEach(function (a) { if (a.status !== 'keluar' && idRb[a.rombel_id]) jml[a.rombel_id] = (jml[a.rombel_id] || 0) + 1; });

  var petaSiswa = petaId_('Siswa'), petaMapel = petaId_('Mapel'), perRombel = {};
  bacaTabel_('Anggota').forEach(function (a) { if (idRb[a.rombel_id]) (perRombel[a.rombel_id] = perRombel[a.rombel_id] || []).push(a); });
  var mr = semuaMr.filter(function (m) {
    if (!idRb[m.rombel_id]) return false;
    // mapel tanpa peserta (mis. agama yang tidak dianut siswa mana pun di kelas) tidak dihitung
    if (!pesertaMr_(m, petaMapel[m.mapel_id], perRombel[m.rombel_id] || [], petaSiswa).length) return false;
    if (admin) return true;
    return m.guru_id === user.u || (!m.guru_id && idRb[m.rombel_id].wali_id === user.u) || idRb[m.rombel_id].wali_id === user.u;
  }).map(function (m) {
    var r = ringkas[m.id] || {};
    var dib = Number(r.dibutuhkan) || 0, ter = Number(r.terisi) || 0;
    return { mr_id: m.id, rombel_id: m.rombel_id, mapel_id: m.mapel_id, guru_id: m.guru_id || idRb[m.rombel_id].wali_id || '',
      terisi: ter, dibutuhkan: dib, persen: dib ? Math.round(ter / dib * 100) : 0, rata: r.rata === '' ? null : r.rata,
      remedial: Number(r.remedial) || 0, updated_at: r.updated_at || '', adaTP: dib > 0 };
  });
  var st = bacaTabel_('StatusRapor').filter(function (s) { return s.periode_id === periode.id; });
  var rb = rombel.map(function (r) {
    var m = mr.filter(function (x) { return x.rombel_id === r.id; });
    var rs = [], sumPersen = 0;
    m.forEach(function (x) { sumPersen += x.persen; if (x.rata !== null && x.rata !== undefined && x.rata !== '') rs.push(Number(x.rata)); });
    var status = { STS: { status: 'draft' }, SAS: { status: 'draft' } };
    st.forEach(function (s) { if (s.rombel_id === r.id) status[s.jenis] = copy_(s); });
    return { id: r.id, nama: r.nama, tingkat: r.tingkat, fase: r.fase, wali_id: r.wali_id, jumlah: jml[r.id] || 0,
      persen: m.length ? Math.round(sumPersen / m.length) : 0, // mapel tanpa TP dihitung 0%
      rata: rs.length ? Math.round(rs.reduce(function (a, b) { return a + b; }, 0) / rs.length * 10) / 10 : null,
      remedial: m.reduce(function (s, x) { return s + x.remedial; }, 0),
      mapelTanpaTP: m.filter(function (x) { return !x.adaTP; }).length,
      status: status };
  }).sort(function (a, b) { return Number(a.tingkat) - Number(b.tingkat) || String(a.nama).localeCompare(String(b.nama)); });
  return { periode_id: periode.id, rombel: rb, mr: mr };
}

/* ---------- Audit log (N baris terakhir) ---------- */
function apiAuditLog_(d) {
  var sh = sh_('Audit'), last = sh.getLastRow();
  var n = Math.min(Number(d.limit) || 200, 1000);
  if (last < 2) return [];
  var mulai = Math.max(2, last - n + 1);
  var v = sh.getRange(mulai, 1, last - mulai + 1, SCHEMA.Audit.length).getValues();
  var h = SCHEMA.Audit;
  var q = str_(d.cari).toLowerCase();
  return v.reverse().map(function (r) {
    var o = {};
    h.forEach(function (k, i) { o[k] = sel_(r[i]); });
    return o;
  }).filter(function (o) { return !q || JSON.stringify(o).toLowerCase().indexOf(q) > -1; });
}

/* ============================================================
 *  VERIFIKASI QR (publik) & PORTAL ORANG TUA
 * ============================================================ */
function apiVerifikasi_(d) {
  var kode = str_(d.kode).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (kode.length !== 12) return { valid: false, pesan: 'Kode verifikasi tidak dikenali.' };
  var ck = 'vf_' + kode;
  var hit = CacheX.get(ck);
  if (hit) return hit;
  var sh = sh_('Verifikasi');
  var cell = sh.getRange('A:A').createTextFinder(kode).matchEntireCell(true).findNext();
  if (!cell) {
    var tidak = { valid: false, pesan: 'Kode verifikasi tidak ditemukan. Dokumen mungkin palsu.' };
    CacheX.put(ck, tidak, 300);   // cache hasil negatif → tebakan kode berulang tidak membebani spreadsheet
    return tidak;
  }
  var r = sh.getRange(cell.getRow(), 1, 1, SCHEMA.Verifikasi.length).getValues()[0];
  var o = {};
  SCHEMA.Verifikasi.forEach(function (k, i) { o[k] = sel_(r[i]); });
  var periode = cariId_('Periode', o.periode_id) || {};
  var st = statusRombel_(o.rombel_id, o.periode_id)[o.jenis];
  var wb = ambilWB_(o.rombel_id, o.periode_id);
  var kini = (wb.data[o.anggota_id] || {})[o.jenis === 'STS' ? 'kode_sts' : 'kode_sas'];
  var p = pengaturan_();
  var berlaku = (st.status === 'disetujui' || st.status === 'terkunci') && kini === kode;
  // v1.7.0: hitung ulang hash dari salinan beku → isi rapor yang diubah sesudah terbit akan ketahuan
  var utuh = null;
  if (berlaku) {
    var kb = kunciRT_(o.anggota_id, o.periode_id, o.jenis);
    var bk = bacaBlok_('RaporTerbit', [kb])[kb];
    if (bk && bk.data && bk.data.r) {
      var hh = hashRapor_(bk.data.h, bk.data.r);
      utuh = hh === String(o.hash) && hh === String(bk.hash) && bk.data.r.kode === kode;
      if (!utuh) {
        berlaku = false;
        console.error('Integritas rapor gagal untuk kode ' + kode);
        audit_({ u: 'sistem', n: 'Verifikasi QR' }, 'INTEGRITAS_GAGAL', 'RaporTerbit', kb, { kode: kode });
      }
    }
  }
  var res = {
    valid: berlaku, utuh: utuh,
    pesan: berlaku ? 'Dokumen rapor ASLI dan tercatat di sistem sekolah.'
         : utuh === false ? 'Kode ditemukan, tetapi isi rapor di sistem tidak cocok dengan saat diterbitkan. Hubungi sekolah.'
         : 'Kode pernah diterbitkan, tetapi rapor ini sudah direvisi. Minta salinan terbaru ke sekolah.',
    sekolah: p.nama_sekolah || '', nama: o.nama, kelas: o.kelas, jenis: o.jenis === 'STS' ? 'Tengah Semester' : 'Akhir Semester',
    periode: (periode.tahun_ajaran || '') + ' Semester ' + (periode.semester || ''), rata: o.rata,
    hash: String(o.hash).slice(0, 16), diterbitkan: o.dibuat_at, status: st.status
  };
  CacheX.put(ck, res, 120);
  return res;
}

function apiOrtuRapor_(d, user) {
  var sid = user.s;
  var siswa = cariId_('Siswa', sid);
  if (!siswa) throw Gagal('Data siswa tidak ditemukan.', 'DATA');
  var anggota = bacaTabel_('Anggota').filter(function (a) { return a.siswa_id === sid && a.status !== 'keluar'; });
  var periode = bacaTabel_('Periode');
  var st = bacaTabel_('StatusRapor');
  var terbit = [];
  anggota.forEach(function (a) {
    var rb = cariId_('Rombel', a.rombel_id);
    if (!rb) return;
    periode.filter(function (p) { return p.tahun_ajaran === rb.tahun_ajaran; }).forEach(function (p) {
      ['SAS', 'STS'].forEach(function (j) {
        var s = st.filter(function (x) { return x.rombel_id === rb.id && x.periode_id === p.id && x.jenis === j; })[0];
        if (s && (s.status === 'disetujui' || s.status === 'terkunci')) terbit.push({ rombel_id: rb.id, periode: p, jenis: j, anggota_id: a.id });
      });
    });
  });
  terbit.sort(function (x, y) {
    return String(y.periode.tahun_ajaran + y.periode.semester).localeCompare(String(x.periode.tahun_ajaran + x.periode.semester)) || (x.jenis === 'SAS' ? -1 : 1);
  });
  var pilih = d.index ? terbit[Number(d.index)] : terbit[0];
  var isi = null;
  if (pilih) {
    var dt = raporAtauBeku_(pilih.rombel_id, pilih.periode.id, pilih.jenis, [pilih.anggota_id]);
    isi = { sekolah: dt.sekolah, periode: dt.periode, jenis: dt.jenis, tanggal: dt.tanggal, rombel: dt.rombel,
      wali: dt.wali, kepsek: dt.kepsek, status: dt.status, rapor: dt.rapor[0],
      predikat: bacaTabel_('Predikat').map(function (x) { return { nilai_min: Number(x.nilai_min), nilai_max: Number(x.nilai_max), label: x.label }; })
        .sort(function (a, b) { return b.nilai_min - a.nilai_min; }) };
    // v1.16.0: logo/kop/TTD/stempel ikut dikirim (rapor di portal selalu sudah disetujui) + tata letak cetak sekolah
    hiasRapor_(isi);
    isi.asetData = asetData_(Object.keys(isi.gambar).map(function (k) { return isi.gambar[k]; }).filter(Boolean), null);
    var tt = sh_('TandaTerima').getDataRange().getValues().filter(function (r) {
      return r[1] === sid && r[2] === pilih.periode.id && r[3] === pilih.jenis;
    });
    isi.tandaTerima = tt.length ? { waktu: sel_(tt[tt.length - 1][0]), catatan: sel_(tt[tt.length - 1][4]) } : null;
  }
  return {
    siswa: { nama: siswa.nama, nisn: siswa.nisn, panggilan: siswa.panggilan, jk: siswa.jk },
    daftar: terbit.map(function (t, i) { return { index: i, label: (t.jenis === 'STS' ? 'Rapor Tengah Semester ' : 'Rapor Semester ') + t.periode.semester + ' — ' + t.periode.tahun_ajaran }; }),
    aktif: pilih ? terbit.indexOf(pilih) : -1,
    isi: isi
  };
}

function apiTandaTerima_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  // satu tanda terima per siswa per rapor → akun orang tua tidak bisa membanjiri spreadsheet
  var ada = bacaTabel_('TandaTerima').filter(function (t) { return t.siswa_id === user.s && t.periode_id === periode.id && t.jenis === jenis; })[0];
  if (ada) return { waktu: ada.waktu, sudah: true };
  tambah_('TandaTerima', [{ waktu: nowIso_(), siswa_id: user.s, periode_id: periode.id, jenis: d.jenis === 'STS' ? 'STS' : 'SAS',
    catatan: str_(d.catatan).slice(0, 1000) }]);
  audit_(user, 'TANDA_TERIMA', 'TandaTerima', user.s, { periode: periode.id, jenis: d.jenis });
  return { waktu: nowIso_() };
}



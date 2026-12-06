/* ######################## Nilai ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Nilai.gs
 *  Buku nilai per mapel-rombel-periode (1 baris BukuNilai):
 *  lingkup materi & TP, nilai TP/LM/STS/SAS, deskripsi manual.
 * ============================================================
 */

function kunciBN_(mrId, periodeId) { return mrId + '|' + periodeId; }

// v1.8.0: rapor yang disetujui SEBELUM v1.7.0 disusun dengan 1 TP per kalimat → bekukanRaporLama memakai aturan itu
var _JUMLAH_TP_PAKSA = null;

function opsiHitung_(siswa) {
  var p = pengaturan_();
  return {
    predikat: bacaTabel_('Predikat').slice().sort(function (a, b) { return Number(b.nilai_min) - Number(a.nilai_min); }),
    bimbingan: p.kalimat_bimbingan || 'Perlu bimbingan dalam',
    panggilan: (siswa && bool_(p.deskripsi_nama)) ? (siswa.panggilan || String(siswa.nama || '').split(' ')[0]) : '',
    jumlahTP: _JUMLAH_TP_PAKSA || Number(p.deskripsi_jumlah_tp) || 2,
    remedial: p.aturan_remedial || 'kktp'
  };
}

function blokKosongBN_(mr, periodeId) {
  return { key: kunciBN_(mr.id, periodeId), mr_id: mr.id, periode_id: periodeId, rombel_id: mr.rombel_id,
    terisi: 0, dibutuhkan: 0, rata: '', remedial: 0, updated_at: '', updated_by: '',
    lm: [], nilai: { tp: {}, rem: {}, lm: {}, sts: {}, sas: {} }, desk: {}, catatan: {} };
}

function ambilBN_(mr, periodeId) {
  var k = kunciBN_(mr.id, periodeId);
  var b = bacaBlok_('BukuNilai', [k])[k];
  if (!b) return blokKosongBN_(mr, periodeId);
  b.lm = b.lm || [];
  b.nilai = b.nilai || {};
  ['tp', 'rem', 'lm', 'sts', 'sas'].forEach(function (x) { b.nilai[x] = b.nilai[x] || {}; });
  b.desk = b.desk || {};
  b.catatan = b.catatan || {};
  return b;
}

function anggotaRombel_(rombelId) {
  return bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rombelId && a.status !== 'keluar'; });
}

function pesertaUntukMr_(mr) {
  var mapel = cariId_('Mapel', mr.mapel_id);
  return pesertaMr_(mr, mapel, anggotaRombel_(mr.rombel_id), petaId_('Siswa'));
}

function simpanBN_(blok, mr, user) {
  var peserta = pesertaUntukMr_(mr);
  var r = ringkasBukuNilai_(blok, mr, peserta, opsiHitung_(null));
  blok.terisi = r.terisi;
  blok.dibutuhkan = r.dibutuhkan;
  blok.rata = r.rata;
  blok.remedial = r.remedial;
  blok.updated_at = nowIso_();
  blok.updated_by = user ? (user.n || user.u) : '';
  tulisBlok_('BukuNilai', blok);
  return r;
}

/* ---------- Baca buku nilai (grid) ---------- */
function apiBukuNilai_(d, user) {
  var a = aksesMr_(user, d.mr_id, false);
  var periode = cariPeriode_(d.periode_id);
  var blok = ambilBN_(a.mr, periode.id);
  var mapel = cariId_('Mapel', a.mr.mapel_id);
  var peta = petaId_('Siswa');
  var peserta = pesertaMr_(a.mr, mapel, anggotaRombel_(a.mr.rombel_id), peta).map(function (ag) {
    var s = peta[ag.siswa_id] || {};
    return { id: ag.id, siswa_id: ag.siswa_id, no_absen: Number(ag.no_absen) || 0, nama: s.nama, panggilan: s.panggilan,
      nisn: s.nisn, jk: s.jk };
  }).sort(function (x, y) { return x.no_absen - y.no_absen; });
  var status = statusRombel_(a.rb.id, periode.id);
  var bisaTulis = false;
  try { aksesMr_(user, d.mr_id, true); bisaTulis = true; } catch (e) {}
  return {
    mr: copy_(a.mr), mapel: mapel ? copy_(mapel) : null, rombel: copy_(a.rb), periode_id: periode.id,
    lm: blok.lm, nilai: blok.nilai, desk: blok.desk, catatan: blok.catatan, siswa: peserta,
    status: status, bisaTulis: bisaTulis,
    kunciSAS: terkunci_(status.SAS), kunciSTS: terkunci_(status.STS) || terkunci_(status.SAS),
    updated_at: blok.updated_at, updated_by: blok.updated_by
  };
}

/* ---------- Lingkup materi & TP ---------- */
function apiSimpanTP_(d, user) {
  var a = aksesMr_(user, d.mr_id, true);
  var periode = cariPeriode_(d.periode_id);
  cekTidakTerkunci_(a.mr.rombel_id, periode.id, 'SAS');
  var blok = ambilBN_(a.mr, periode.id);
  var lmBaru = (d.lm || []).map(function (l, i) {
    if (!str_(l.nama)) throw Gagal('Nama lingkup materi ke-' + (i + 1) + ' wajib diisi.', 'VALIDASI');
    var tps = (l.tp || []).map(function (t, j) {
      if (!str_(t.d)) throw Gagal('Deskripsi TP ' + (j + 1) + ' pada "' + l.nama + '" wajib diisi.', 'VALIDASI');
      return { id: t.id || uid_('tp_'), kode: str_(t.kode) || ((i + 1) + '.' + (j + 1)), d: str_(t.d).slice(0, 400) };
    });
    return { id: l.id || uid_('lm_'), nama: str_(l.nama).slice(0, 200), tp: tps };
  });
  var totalTP = 0;
  lmBaru.forEach(function (l) { totalTP += l.tp.length; });
  if (totalTP > 40) throw Gagal('Maksimal 40 TP per mapel per semester.', 'VALIDASI');

  // bersihkan nilai milik TP/LM yang dihapus
  var tpAda = {}, lmAda = {};
  lmBaru.forEach(function (l) { lmAda[l.id] = 1; l.tp.forEach(function (t) { tpAda[t.id] = 1; }); });
  Object.keys(blok.nilai.tp).forEach(function (aid) {
    Object.keys(blok.nilai.tp[aid]).forEach(function (tid) { if (!tpAda[tid]) delete blok.nilai.tp[aid][tid]; });
  });
  Object.keys(blok.nilai.rem).forEach(function (aid) {
    Object.keys(blok.nilai.rem[aid]).forEach(function (tid) { if (!tpAda[tid]) delete blok.nilai.rem[aid][tid]; });
  });
  Object.keys(blok.nilai.lm).forEach(function (aid) {
    Object.keys(blok.nilai.lm[aid]).forEach(function (lid) { if (!lmAda[lid]) delete blok.nilai.lm[aid][lid]; });
  });
  blok.lm = lmBaru;
  var r = simpanBN_(blok, a.mr, user);
  audit_(user, 'SIMPAN_TP', 'BukuNilai', blok.key, { lm: lmBaru.length, tp: totalTP });
  return { lm: blok.lm, ringkas: r, updated_at: blok.updated_at };
}

function apiSalinTP_(d, user) {
  var target = aksesMr_(user, d.mr_id, true);
  var periode = cariPeriode_(d.periode_id);
  cekTidakTerkunci_(target.mr.rombel_id, periode.id, 'SAS');
  var sumberMr = cariId_('MapelRombel', d.sumber_mr_id);
  if (!sumberMr) throw Gagal('Sumber TP tidak ditemukan.', 'DATA');
  var sumber = ambilBN_(sumberMr, d.sumber_periode_id || periode.id);
  if (!sumber.lm.length) throw Gagal('Sumber belum memiliki TP.', 'DATA');
  var blok = ambilBN_(target.mr, periode.id);
  if (blok.lm.length && !d.timpa) throw Gagal('Mapel ini sudah memiliki TP. Centang "timpa" untuk mengganti.', 'KONFIRMASI');
  blok.lm = sumber.lm.map(function (l) {
    return { id: uid_('lm_'), nama: l.nama, tp: (l.tp || []).map(function (t) { return { id: uid_('tp_'), kode: t.kode, d: t.d }; }) };
  });
  blok.nilai = { tp: {}, rem: {}, lm: {}, sts: blok.nilai.sts || {}, sas: blok.nilai.sas || {} };
  var r = simpanBN_(blok, target.mr, user);
  audit_(user, 'SALIN_TP', 'BukuNilai', blok.key, { dari: d.sumber_mr_id });
  return { lm: blok.lm, ringkas: r };
}

/* ---------- Simpan nilai (batch perubahan sel) ---------- */
function apiSimpanNilai_(d, user) {
  var a = aksesMr_(user, d.mr_id, true);
  var periode = cariPeriode_(d.periode_id);
  var changes = d.changes || [];
  if (!changes.length) return { ok: true };
  if (changes.length > 2000) throw Gagal('Terlalu banyak perubahan dalam satu kali simpan.', 'VALIDASI');
  var adaSTS = changes.some(function (c) { return c.t === 'sts'; });
  var adaLain = changes.some(function (c) { return c.t !== 'sts'; });
  var cekKunci = function () {
    if (adaLain) cekTidakTerkunci_(a.mr.rombel_id, periode.id, 'SAS');
    if (adaSTS) { cekTidakTerkunci_(a.mr.rombel_id, periode.id, 'STS'); cekTidakTerkunci_(a.mr.rombel_id, periode.id, 'SAS'); }
  };
  cekKunci();   // gagal cepat sebelum antre

  // v1.8.0: persiapan di luar antrean
  var anggotaAda = {};
  pesertaUntukMr_(a.mr).forEach(function (ag) { anggotaAda[ag.id] = ag; });
  var petaS = petaId_('Siswa');
  opsiHitung_(null);
  sh_('BukuNilai');

  return kritis_(function () {
  cekKunci();   // diulang di dalam kunci: rapor bisa saja baru diajukan selagi menunggu
  var blok = ambilBN_(a.mr, periode.id);
  var tpAda = {}, lmAda = {};
  blok.lm.forEach(function (l) { lmAda[l.id] = 1; (l.tp || []).forEach(function (t) { tpAda[t.id] = 1; }); });
  // v1.7.0: label untuk audit (nama siswa, kode TP, nama lingkup materi)
  var labelKol = {};
  blok.lm.forEach(function (l) {
    labelKol['lm:' + l.id] = 'LM ' + l.nama;
    (l.tp || []).forEach(function (t) { labelKol['tp:' + t.id] = 'TP ' + t.kode; labelKol['rem:' + t.id] = 'Remedial TP ' + t.kode; });
  });
  var diubah = [], diisi = 0;

  var ditolak = 0;
  changes.forEach(function (c) {
    if (!anggotaAda[c.a]) { ditolak++; return; }
    var v = (c.v === null || c.v === '' || c.v === undefined) ? null : num_(c.v);
    if (v !== null && (v < 0 || v > 100)) throw Gagal('Nilai harus 0–100 (ditemukan ' + c.v + ').', 'VALIDASI');
    if (v !== null) v = Math.round(v * 100) / 100;
    var lama;
    if (c.t === 'tp' || c.t === 'rem' || c.t === 'lm') {
      if (((c.t === 'tp' || c.t === 'rem') && !tpAda[c.k]) || (c.t === 'lm' && !lmAda[c.k])) { ditolak++; return; }
      var m = blok.nilai[c.t];
      m[c.a] = m[c.a] || {};
      lama = m[c.a][c.k];
      if (v === null) delete m[c.a][c.k]; else m[c.a][c.k] = v;
    } else if (c.t === 'sts' || c.t === 'sas') {
      lama = blok.nilai[c.t][c.a];
      if (v === null) delete blok.nilai[c.t][c.a]; else blok.nilai[c.t][c.a] = v;
    } else { ditolak++; return; }
    // Pengisian pertama = alur normal (tercatat di "terakhir disimpan oleh"); MENGUBAH atau MENGHAPUS nilai yang sudah ada dicatat rinci.
    var adaLama = lama !== undefined && lama !== null && lama !== '';
    if (!adaLama) { if (v !== null) diisi++; return; }
    if (v !== null && Number(lama) === v) return;
    var sw = petaS[anggotaAda[c.a].siswa_id] || {};
    var kol = c.t === 'sts' ? 'STS' : c.t === 'sas' ? 'SAS' : (labelKol[c.t + ':' + c.k] || c.t.toUpperCase());
    diubah.push((sw.nama || c.a) + ' · ' + kol + ': ' + lama + ' → ' + (v === null ? 'dihapus' : v));
  });
  var r = simpanBN_(blok, a.mr, user);
  if (diubah.length) {
    var mpA = cariId_('Mapel', a.mr.mapel_id) || {};
    audit_(user, 'UBAH_NILAI', 'BukuNilai', blok.key, {
      mapel: mpA.nama || a.mr.mapel_id, rombel: a.rb ? a.rb.nama : a.mr.rombel_id,
      jumlah_diubah: diubah.length, nilai_baru_diisi: diisi,
      rincian: diubah.slice(0, 20), lainnya: Math.max(0, diubah.length - 20)
    });
  }
  return { updated_at: blok.updated_at, ringkas: r, ditolak: ditolak };
  });
}

/* ---------- v1.10.0: catatan formatif per siswa (umpan balik guru, TIDAK masuk nilai atau rapor) ---------- */
function apiSimpanCatatanFormatif_(d, user) {
  var a = aksesMr_(user, d.mr_id, true);
  var periode = cariPeriode_(d.periode_id);
  var teks = str_(d.teks).slice(0, 500);
  if (!pesertaUntukMr_(a.mr).some(function (ag) { return ag.id === d.anggota_id; })) throw Gagal('Siswa tidak terdaftar di mapel ini.', 'DATA');
  sh_('BukuNilai');
  return kritis_(function () {
    var blok = ambilBN_(a.mr, periode.id);
    if (teks) blok.catatan[d.anggota_id] = teks; else delete blok.catatan[d.anggota_id];
    simpanBN_(blok, a.mr, user);
    return { catatan: blok.catatan, updated_at: blok.updated_at };
  });
}

/* ---------- Deskripsi manual (override) ---------- */
function apiSimpanDeskripsi_(d, user) {
  var a = aksesMr_(user, d.mr_id, true);
  var periode = cariPeriode_(d.periode_id);
  cekTidakTerkunci_(a.mr.rombel_id, periode.id, 'SAS');
  pesertaUntukMr_(a.mr); opsiHitung_(null); sh_('BukuNilai');   // v1.8.0: persiapan di luar antrean
  return kritis_(function () {
    cekTidakTerkunci_(a.mr.rombel_id, periode.id, 'SAS');
    var blok = ambilBN_(a.mr, periode.id);
    if (!str_(d.h)) delete blok.desk[d.anggota_id];
    else blok.desk[d.anggota_id] = { h: str_(d.h).slice(0, 1000), l: str_(d.l).slice(0, 1000) };
    simpanBN_(blok, a.mr, user);
    audit_(user, 'UBAH_DESKRIPSI', 'BukuNilai', blok.key, { anggota: d.anggota_id, reset: !str_(d.h) });
    return { desk: blok.desk };
  });
}



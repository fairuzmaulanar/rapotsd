/* ######################## Hitung ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Hitung.gs
 *  Aturan bisnis perhitungan nilai & penyusunan deskripsi.
 *  v1.10.0: rumus nilai akhir, remedial, predikat, dan deskripsi ada di
 *  blok HITUNG-INTI di bawah, yang SAMA PERSIS dengan js/hitung-inti.js
 *  di frontend (disalin oleh build.js; uji/semua.js memeriksanya).
 *  Ubah rumus di js/hitung-inti.js, bukan di sini.
 * ============================================================
 */

/** v1.10.0: label capaian kokurikuler (tertinggi → terendah) bisa diatur operator. */
var LABEL_KOKU_BAWAAN = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];
function labelKokurikuler_() {
  var l = String(pengaturan_().label_kokurikuler || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  return l.length === 4 ? l : LABEL_KOKU_BAWAAN.slice();
}

/* ===== HITUNG-INTI MULAI =====
 * RaporKilat SD — hitung-inti.js (v1.10.0)
 * SATU-SATUNYA sumber rumus nilai akhir, remedial, predikat, dan deskripsi capaian.
 * File ini dipakai apa adanya oleh:
 *   - frontend : js/hitung-inti.js (digabung ke js/app.min.js oleh build.js)
 *   - backend  : backend/Hitung.gs, di antara penanda HITUNG-INTI MULAI/SELESAI (disalin oleh build.js)
 * Ubah rumus HANYA di js/hitung-inti.js, lalu jalankan `node build.js`. Uji `uji/semua.js` gagal bila
 * salinan di backend berbeda satu karakter pun.
 * Ditulis dengan JavaScript sederhana (var, function) agar sama persis di Apps Script dan browser.
 * Butuh fungsi num_(v) dari luar (backend: Inti.gs, frontend: core.js).
 */

function rata_(arr) {
  var a = arr.filter(function (x) { return x !== null && x !== undefined && x !== '' && !isNaN(Number(x)); });
  if (!a.length) return null;
  var s = 0;
  a.forEach(function (x) { s += Number(x); });
  return s / a.length;
}

function bulat1_(x) { return x === null ? null : Math.round(x * 10) / 10; }

function predikatUntuk_(nilai, daftarPredikat) {
  if (nilai === null || nilai === undefined) return null;
  var n = Math.round(Number(nilai));
  for (var i = 0; i < daftarPredikat.length; i++) {
    var p = daftarPredikat[i];
    if (n >= Number(p.nilai_min) && n <= Number(p.nilai_max)) return p;
  }
  return daftarPredikat.length ? daftarPredikat[daftarPredikat.length - 1] : null;
}

function kecilAwal_(s) {
  s = String(s || '').trim();
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

function besarAwal_(s) {
  s = String(s || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function titik_(s) {
  s = String(s || '').trim();
  return s && !/[.!?]$/.test(s) ? s + '.' : s;
}

/** "A", "A dan B", "A, B, dan C" */
function gabungDaftar_(arr) {
  if (arr.length <= 1) return arr[0] || '';
  if (arr.length === 2) return arr[0] + ' dan ' + arr[1];
  return arr.slice(0, -1).join(', ') + ', dan ' + arr[arr.length - 1];
}

/** Bobot komponen nilai akhir: kosong = 1, bukan angka = 0. */
function bobot_(v) {
  if (v === '' || v === null || v === undefined) return 1;
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

/**
 * v1.10.0 — Nilai TP yang dipakai rapor setelah remedial. Nilai awal tidak pernah diubah atau dibuang.
 * Remedial hanya dihitung bila nilai awal ada dan di bawah KKTP, dan tidak pernah menurunkan nilai.
 *   aturan 'kktp'      : nilai tertinggi, hasil remedial paling tinggi sebesar KKTP (bawaan)
 *   aturan 'tertinggi' : nilai tertinggi antara awal dan remedial
 *   aturan 'rata'      : rata-rata nilai awal dan remedial (bila lebih tinggi dari nilai awal)
 */
function nilaiTPEfektif_(awal, remedial, kktp, aturan) {
  if (awal === null || awal === undefined) return null;
  if (remedial === null || remedial === undefined || !kktp || awal >= kktp) return awal;
  var r;
  if (aturan === 'tertinggi') r = remedial;
  else if (aturan === 'rata') r = Math.round((awal + remedial) / 2 * 100) / 100;
  else r = Math.min(remedial, kktp);
  return Math.max(awal, r);
}

/**
 * v1.8.0 — Deskripsi capaian otomatis. opsi.jumlahTP (1–3) = jumlah TP paling banyak per kalimat.
 *  - Kalimat 1: TP tertinggi, ditambah TP tuntas (≥ KKTP) berikutnya; dikelompokkan per predikat.
 *  - Kalimat 2: TP di bawah KKTP (terendah dulu) → "Perlu bimbingan dalam …";
 *    bila semua tuntas: TP terendah dengan kalimat predikatnya. v1.9.0: bila predikatnya sama dengan
 *    kelompok terakhir kalimat 1 (dan jumlahTP ≥ 2), TP itu digabung ke kalimat 1 agar awalan tidak berulang.
 * Dengan jumlahTP = 1 hasilnya sama persis dengan versi sebelum 1.8.0.
 */
function deskripsiOtomatis_(tpTerisi, kktp, opsi) {
  if (!tpTerisi.length) return { autoH: '', autoL: '' };
  var K = Math.max(1, Math.min(3, Math.round(Number(opsi.jumlahTP)) || 1));
  var pred = opsi.predikat || [];
  var awalNama = opsi.panggilan ? 'Ananda ' + opsi.panggilan + ' ' : '';
  var berindeks = tpTerisi.map(function (t, i) { return { t: t, i: i }; });
  var turun = berindeks.slice().sort(function (a, b) { return b.t.n - a.t.n || a.i - b.i; }).map(function (x) { return x.t; });
  var naik = berindeks.slice().sort(function (a, b) { return a.t.n - b.t.n || a.i - b.i; }).map(function (x) { return x.t; });
  var tMax = turun[0];
  // titik di akhir TP dibuang bila TP itu diikuti TP lain; TP terakhir dibiarkan apa adanya (titik_ yang merapikan)
  var teks = function (t) { return kecilAwal_(t.d).replace(/[\s.]+$/, ''); };
  var daftar = function (arr, akhir) {
    var d = arr.map(teks);
    if (akhir) d[d.length - 1] = kecilAwal_(arr[arr.length - 1].d);
    return gabungDaftar_(d);
  };
  var kalimatP = function (n) { var p = predikatUntuk_(n, pred); return p ? p.kalimat_awal : 'Menunjukkan penguasaan dalam'; };

  // kalimat 2 dulu, agar TP-nya tidak disebut dua kali
  var bawah = naik.filter(function (t) { return kktp && t.n < kktp && t.n < tMax.n; }).slice(0, K);
  var autoL = '', dipakai = {}, rendah = null;
  if (bawah.length) {
    autoL = titik_((opsi.bimbingan || 'Perlu bimbingan dalam') + ' ' + daftar(bawah, true));
    bawah.forEach(function (t) { dipakai[t.id] = 1; });
  } else if (naik[0].n < tMax.n) {
    rendah = naik[0];   // semua TP tuntas: TP terendah disebut dengan kalimat predikatnya
    dipakai[rendah.id] = 1;
  }

  var atas = [tMax];
  turun.slice(1).forEach(function (t) {
    if (atas.length < K && !dipakai[t.id] && (!kktp || t.n >= kktp)) atas.push(t);
  });
  var grup = [];
  atas.forEach(function (t) {
    var kal = kalimatP(t.n), g = grup[grup.length - 1];
    if (g && g.kal === kal) g.d.push(t); else grup.push({ kal: kal, d: [t] });
  });
  if (rendah) {
    var kalR = kalimatP(rendah.n), gAkhir = grup[grup.length - 1];
    if (K > 1 && gAkhir.kal === kalR) gAkhir.d.push(rendah);
    else autoL = titik_(kalR + ' ' + daftar([rendah], true));
  }
  var bagian = grup.map(function (g, i) { return (i === 0 && !awalNama ? g.kal : kecilAwal_(g.kal)) + ' ' + daftar(g.d, i === grup.length - 1); });
  var autoH = titik_(awalNama + bagian.join(', serta '));
  return { autoH: autoH, autoL: autoL };
}

/**
 * Hitung satu siswa pada satu mapel-rombel.
 * blok : { lm:[{id,nama,tp:[{id,kode,d}]}], nilai:{tp,rem,lm,sts,sas}, desk }
 * mr   : baris MapelRombel (kktp, bobot_tp, bobot_lm, bobot_as)
 * opsi : { predikat:[], bimbingan, panggilan, jumlahTP, remedial:'kktp'|'tertinggi'|'rata' }
 */
function hitungSiswa_(blok, mr, aid, opsi) {
  blok = blok || {};
  var lm = blok.lm || [], nilai = blok.nilai || {}, desk = (blok.desk || {})[aid] || null;
  var ntp = (nilai.tp || {})[aid] || {}, nrem = (nilai.rem || {})[aid] || {}, nlm = (nilai.lm || {})[aid] || {};
  var kktp = Number(mr.kktp) || 0;
  var tpList = [], tpTerisi = [], tpRemedial = 0, remDiisi = 0, belumTuntas = 0;
  lm.forEach(function (l) {
    (l.tp || []).forEach(function (t) {
      tpList.push(t);
      var awal = num_(ntp[t.id]);
      if (awal === null) return;
      var rem = num_(nrem[t.id]);
      var n = nilaiTPEfektif_(awal, rem, kktp, opsi.remedial);
      if (kktp && awal < kktp) { tpRemedial++; if (rem !== null) remDiisi++; }
      if (kktp && n < kktp) belumTuntas++;
      tpTerisi.push({ id: t.id, kode: t.kode, d: t.d, n: n, awal: awal, rem: rem });
    });
  });
  var rataTP = rata_(tpTerisi.map(function (x) { return x.n; }));
  var rataLM = rata_(lm.map(function (l) { return num_(nlm[l.id]); }));
  var sts = num_((nilai.sts || {})[aid]);
  var sas = num_((nilai.sas || {})[aid]);

  var bTP = bobot_(mr.bobot_tp), bLM = bobot_(mr.bobot_lm), bAS = bobot_(mr.bobot_as);
  var pembilang = 0, penyebut = 0;
  if (rataTP !== null && bTP) { pembilang += rataTP * bTP; penyebut += bTP; }
  if (rataLM !== null && bLM) { pembilang += rataLM * bLM; penyebut += bLM; }
  if (sas !== null && bAS) { pembilang += sas * bAS; penyebut += bAS; }
  var na = penyebut ? Math.round(pembilang / penyebut) : null;

  // Nilai akhir STS (tengah semester): TP terisi + STS
  var pS = 0, qS = 0;
  if (rataTP !== null && bTP) { pS += rataTP * bTP; qS += bTP; }
  if (sts !== null && bAS) { pS += sts * bAS; qS += bAS; }
  var naSts = qS ? Math.round(pS / qS) : null;

  var tMax = null, tMin = null;
  tpTerisi.forEach(function (t) {
    if (!tMax || t.n > tMax.n) tMax = t;
    if (!tMin || t.n < tMin.n) tMin = t;
  });
  var pred = opsi.predikat || [];
  var dsk = deskripsiOtomatis_(tpTerisi, kktp, opsi);
  var autoH = dsk.autoH, autoL = dsk.autoL;
  var deskH = desk && desk.h ? desk.h : autoH;
  var deskL = desk && desk.h && desk.l !== undefined && desk.l !== null ? desk.l : autoL;

  var p = predikatUntuk_(na, pred);
  return {
    rataTP: bulat1_(rataTP), rataLM: bulat1_(rataLM), sts: sts, sas: sas,
    na: na, naSts: naSts,
    predikat: p ? p.label : '',
    tuntas: na === null ? null : (na >= kktp),
    tpMax: tMax, tpMin: tMin,
    autoH: autoH, autoL: autoL,
    deskH: deskH, deskL: deskL,
    deskripsi: [deskH, deskL].filter(Boolean).join(' '),
    manual: !!(desk && desk.h),
    tpTotal: tpList.length, tpTerisi: tpTerisi.length,
    tpRemedial: tpRemedial, remedialDiisi: remDiisi, tpBelumTuntas: belumTuntas,
    lengkap: tpList.length > 0 && tpTerisi.length === tpList.length && sas !== null
  };
}

/** Rata-rata nilai TP (setelah remedial) satu lingkup materi untuk satu siswa. */
function rataLMSiswa_(blok, mr, aid, lmId, aturan) {
  var l = (blok.lm || []).filter(function (x) { return x.id === lmId; })[0];
  if (!l) return null;
  var ntp = ((blok.nilai || {}).tp || {})[aid] || {}, nrem = ((blok.nilai || {}).rem || {})[aid] || {};
  var kktp = Number(mr.kktp) || 0;
  return bulat1_(rata_((l.tp || []).map(function (t) { return nilaiTPEfektif_(num_(ntp[t.id]), num_(nrem[t.id]), kktp, aturan); })));
}
/* ===== HITUNG-INTI SELESAI ===== */

/** Peserta mapel-rombel: agama sesuai, atau daftar peserta pilihan, atau semua anggota aktif. */
function pesertaMr_(mr, mapel, anggotaRombel, petaSiswa) {
  var aktif = anggotaRombel.filter(function (a) { return a.status !== 'keluar' && a.status !== 'pindah'; });
  if (mapel && mapel.kelompok === 'agama' && mapel.agama) {
    return aktif.filter(function (a) {
      var s = petaSiswa[a.siswa_id];
      return s && String(s.agama).toLowerCase() === String(mapel.agama).toLowerCase();
    });
  }
  var daftar = String(mr.peserta || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  if (daftar.length) return aktif.filter(function (a) { return daftar.indexOf(a.id) > -1; });
  return aktif;
}

/** Ringkasan kelengkapan satu buku nilai (untuk kolom ringkas & dasbor). */
function ringkasBukuNilai_(blok, mr, peserta, opsi) {
  var terisi = 0, dibutuhkan = 0, jumlahNa = 0, nNa = 0, remedial = 0;
  var tpTotal = 0;
  (blok.lm || []).forEach(function (l) { tpTotal += (l.tp || []).length; });
  peserta.forEach(function (a) {
    var h = hitungSiswa_(blok, mr, a.id, opsi);
    dibutuhkan += tpTotal + 1;
    terisi += h.tpTerisi + (h.sas !== null ? 1 : 0);
    if (h.na !== null) { jumlahNa += h.na; nNa++; if (h.tuntas === false) remedial++; }
  });
  return {
    terisi: terisi, dibutuhkan: dibutuhkan,
    rata: nNa ? Math.round(jumlahNa / nNa * 10) / 10 : '',
    remedial: remedial
  };
}

/** Narasi kokurikuler satu siswa untuk satu kegiatan. */
function narasiKokurikuler_(kegiatan, aid, petaDimensi, panggilan, label) {
  var nilai = (kegiatan.nilai || {})[aid] || {};
  var catatan = (kegiatan.catatan || {})[aid] || '';
  var grup = {};
  Object.keys(nilai).forEach(function (did) {
    var c = nilai[did];
    if (!c || !petaDimensi[did]) return;
    (grup[c] = grup[c] || []).push(petaDimensi[did].nama);
  });
  var bagian = [];
  (label || labelKokurikuler_()).forEach(function (c) {
    if (!grup[c]) return;
    var d = grup[c];
    var daftar = d.length > 1 ? d.slice(0, -1).join(', ') + ' dan ' + d[d.length - 1] : d[0];
    bagian.push(c.toLowerCase() + ' pada dimensi ' + daftar);
  });
  if (!bagian.length && !catatan) return '';
  var subjek = panggilan ? 'Ananda ' + panggilan : 'Ananda';
  var kal = bagian.length
    ? subjek + ' menunjukkan capaian ' + (bagian.length > 1 ? bagian.slice(0, -1).join('; ') + ', serta ' + bagian[bagian.length - 1] : bagian[0]) +
      ' melalui kegiatan "' + kegiatan.judul + '".'
    : '';
  return [kal, titik_(catatan)].filter(Boolean).join(' ');
}



/* ######################## Pesan ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Pesan.gs  (v1.14.0)
 *  Notifikasi WhatsApp (Fonnte) & email lewat ANTREAN, blast WA
 *  bertahap (batch 10/20/50 + jeda acak), dan CRM kontak.
 *
 *  Prinsip:
 *  - Permintaan pengguna hanya MENULIS antrean (1× setValues). Pengiriman dikerjakan pemicu
 *    prosesAntrianNotif setiap 1 menit → tombol "Kirim" terasa instan, guru lain tidak ikut menunggu.
 *  - Saklar dua lapis: saklar kanal di Pengaturan (notif_wa / notif_email) + matriks per kejadian
 *    (Script Properties NOTIF_MATRIKS, diatur superadmin).
 *  - Token Fonnte HANYA di Script Properties (FONNTE_TOKEN), tidak pernah dikirim ke browser.
 *  - Nomor: disimpan 08…, dibaca ulang dari Sheets tanpa kehilangan 0, dikirim ke Fonnte sebagai 62….
 *  - Blast menghormati opt-out kontak (OptOut = ya) dan hanya ke sasaran yang boleh dilihat peran pengirim.
 *  - Mode demo: tidak ada pesan yang benar-benar dikirim (status "Demo").
 * ============================================================
 */

/* ---------- Registry kejadian ---------- */
var NOTIF_EVENTS = {
  RAPOR_DIAJUKAN:     { label: 'Rapor diajukan wali kelas (ke kepala sekolah)', untuk: 'staf', wa: true, email: true },
  RAPOR_DIKEMBALIKAN: { label: 'Rapor dikembalikan untuk perbaikan (ke wali kelas)', untuk: 'staf', wa: true, email: true },
  RAPOR_DISETUJUI:    { label: 'Rapor disetujui kepala sekolah (ke wali kelas & operator)', untuk: 'staf', wa: true, email: true },
  KUNCI_DIBUKA:       { label: 'Kunci rapor dibuka operator (ke wali kelas)', untuk: 'staf', wa: true, email: true },
  PENGINGAT_NILAI:    { label: 'Pengingat nilai belum lengkap (ke guru mapel)', untuk: 'staf', wa: true, email: true },
  RAPOR_TERBIT_ORTU:  { label: 'Rapor bisa dilihat orang tua (setelah operator mengunci rapor)', untuk: 'ortu', wa: false, email: false,
    subjek: 'Rapor {nama_siswa} sudah terbit',
    pesan: 'Yth. Bapak/Ibu {nama},\nRapor {jenis} ananda *{nama_siswa}* (Kelas {kelas}) sudah bisa dilihat di Portal Orang Tua:\n{link}\n\nMasuk dengan NISN ananda dan PIN dari sekolah.\n— {sekolah}' }
};

/** Sumber kontak CRM (disinkronkan otomatis). */
var SUMBER_KONTAK = {
  siswa: { label: 'Orang tua siswa', segmen: 'Orang Tua' },
  pengguna: { label: 'Guru & staf', segmen: 'Guru & Staf' },
  manual: { label: 'Ditambah manual', segmen: 'Lainnya' }
};

var UKURAN_BATCH = [10, 20, 50];
var JEDA_BLAST = { '3-8': [3, 8], '5-12': [5, 12], '10-20': [10, 20] };
var BLAST_MAKS_PENERIMA = 1000;
var PERCOBAAN_MAKS = 3;
var ANTRIAN_PER_PUTARAN = 50;   // pesan transaksional per putaran pemicu

/* ---------- Nomor & email (normalisasi 3 titik) ---------- */
function hp08_(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/\D/g, '');
  if (s.indexOf('62') === 0) s = '0' + s.slice(2);
  else if (s.charAt(0) === '8') s = '0' + s;          // Sheets membuang 0 di depan bila sel bukan teks
  return s;
}
function hp62_(v) { var s = hp08_(v); return s.charAt(0) === '0' ? '62' + s.slice(1) : s; }
function hpValid_(v) { return /^08\d{7,12}$/.test(hp08_(v)); }
function emailAsli_(e) { e = str_(e); return POLA_EMAIL.test(e) && !/@(demo\.sch\.id|sekolah\.id)$/i.test(e); }
function isiTemplate_(t, v) {
  return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined && v[k] !== null && v[k] !== '' ? String(v[k]) : (k in v ? '' : m); });
}
function samarHp_(v) { var s = hp08_(v); return s.length > 6 ? s.slice(0, 4) + '••••' + s.slice(-3) : s; }

/* ---------- Saklar & matriks ---------- */
function waAktif_() { return String(pengaturan_().notif_wa || 'tidak') === 'ya' && !!prop_('FONNTE_TOKEN'); }
function emailAktif_() { return String(pengaturan_().notif_email || 'ya') !== 'tidak'; }

/** Matriks per kejadian: bawaan registry, ditimpa NOTIF_MATRIKS (superadmin). */
function matriksNotif_() {
  var simpan = parseJson_(prop_('NOTIF_MATRIKS'), {}) || {}, out = {};
  Object.keys(NOTIF_EVENTS).forEach(function (k) {
    var e = NOTIF_EVENTS[k], s = simpan[k] || {};
    out[k] = { label: e.label, untuk: e.untuk, wa: s.wa === undefined ? e.wa : !!s.wa, email: s.email === undefined ? e.email : !!s.email };
    if (e.pesan !== undefined) { out[k].pesan = str_(s.pesan) || e.pesan; out[k].subjek = str_(s.subjek) || e.subjek; out[k].pesanBawaan = e.pesan; }
  });
  return out;
}

/** Hak fitur pesan per peran. Superadmin bisa mematikan blast untuk guru / kepala sekolah (BLAST_AKSES). */
function aksesBlast_() {
  var a = parseJson_(prop_('BLAST_AKSES'), {}) || {};
  return { guru: a.guru !== false, kepsek: a.kepsek !== false };
}
function aksesPesan_(user) {
  if (!user || punya_(user, 'ortu')) return undefined;
  var a = aksesBlast_(), op = punya_(user, 'operator'), ks = punya_(user, 'kepsek');
  var blast = op || (ks && a.kepsek) || (!ks && a.guru) || (ks && punya_(user, 'guru') && a.guru);
  return {
    blast: !!blast,
    sasaran: op || ks ? ['ortu', 'staf', 'kontak'] : ['ortu'],
    crmKelola: op,             // tambah/hapus/gabung/sinkron
    crmSemua: op || ks,        // lihat semua kontak
    riwayat: op || ks,
    wa: waAktif_(), email: emailAktif_(), demo: !!(user.dm || modeDemo_())
  };
}
function wajibBlast_(user) {
  var a = aksesPesan_(user);
  if (!a || !a.blast) throw Gagal('Kirim pesan massal untuk peran Anda sedang dimatikan oleh superadmin.', 'AKSES');
  return a;
}

/** Rombel (TA aktif) yang boleh dijangkau pengguna: semua untuk operator/kepsek, sisanya wali/mengajar. */
function rombelJangkauan_(user) {
  var per = periodeAktif_();
  var semua = bacaTabel_('Rombel').filter(function (r) { return !per || r.tahun_ajaran === per.tahun_ajaran; });
  if (punya_(user, 'operator') || punya_(user, 'kepsek')) return semua;
  return semua.filter(function (r) { return r.wali_id === user.u || mengajarDi_(user, r.id); });
}

/* ============================================================
 *  ANTREAN
 * ============================================================ */
function barisAntrian_(kanal, tujuan, nama, subjek, pesan, event, refId, blastId, kontakId, oleh) {
  return { id: '', kanal: kanal, tujuan: tujuan, nama: str_(nama).slice(0, 120), subjek: str_(subjek).slice(0, 200), pesan: String(pesan || '').slice(0, 4000),
    event: event || '', ref_id: refId || '', blast_id: blastId || '', kontak_id: kontakId || '', status: 'Antri', percobaan: 0, respon: '',
    dibuat_at: nowIso_(), dikirim_at: '', oleh: str_(oleh).slice(0, 120) };
}

/** Tulis baris ke antrean (1× setValues). demo = true → disimpan sebagai "Demo" dan tidak pernah dikirim. */
function antriPesan_(rows, demo) {
  if (!rows.length) return 0;
  demo = demo || modeDemo_();
  rows.forEach(function (r) { r.id = uid_('ant_'); if (demo) { r.status = 'Demo'; r.respon = 'Mode demo: tidak dikirim'; } });
  tambah_('AntrianNotif', rows);
  if (!demo) setProp_('ANTRIAN_ADA', '1');
  return rows.length;
}

/**
 * Hook kejadian untuk orang tua (non-blocking): { penerima: { nama, hp, email, kontakId }, vars, refId }.
 * Mengembalikan jumlah baris antrean.
 */
function kirimNotifBatch_(event, daftar, demo) {
  try {
    var waOn = waAktif_(), emOn = emailAktif_();
    var m = matriksNotif_()[event];
    if (!m || (!(waOn && m.wa) && !(emOn && m.email))) return 0;
    var p = pengaturan_();
    var dasar = { sekolah: p.nama_sekolah || '', institusi: p.nama_sekolah || '', link: str_(p.url_aplikasi).replace(/#.*$/, '') + '#/ortu' };
    var rows = [], sudah = {};
    daftar.forEach(function (d) {
      var pr = d.penerima || {}, v = {};
      Object.keys(dasar).forEach(function (k) { v[k] = dasar[k]; });
      v.nama = pr.nama || 'Bapak/Ibu';
      Object.keys(d.vars || {}).forEach(function (k) { v[k] = d.vars[k]; });
      if (waOn && m.wa && hpValid_(pr.hp) && !sudah['w' + hp08_(pr.hp) + d.refId]) {
        sudah['w' + hp08_(pr.hp) + d.refId] = 1;
        rows.push(barisAntrian_('WA', hp08_(pr.hp), v.nama, '', isiTemplate_(m.pesan, v), event, d.refId, '', pr.kontakId, 'Sistem'));
      }
      if (emOn && m.email && emailAsli_(pr.email)) rows.push(barisAntrian_('EMAIL', str_(pr.email), v.nama, isiTemplate_(m.subjek, v), isiTemplate_(m.pesan, v).replace(/\*/g, ''), event, d.refId, '', pr.kontakId, 'Sistem'));
    });
    return antriPesan_(rows, demo);
  } catch (e) {
    console.error('kirimNotifBatch_ ' + event + ': ' + e.message);
    return 0;
  }
}

/** Kejadian: rapor dikunci operator → kabari orang tua (bila kejadian ini dinyalakan superadmin). */
function notifRaporTerbitOrtu_(rombelId, periode, jenis, user) {
  var rb = cariId_('Rombel', rombelId);
  if (!rb) return 0;
  var peta = petaId_('Siswa'), opt = optOutPeta_();
  var daftar = anggotaRombel_(rombelId).map(function (a) {
    var s = peta[a.siswa_id];
    if (!s || String(s.status || 'aktif') !== 'aktif') return null;
    return { penerima: { nama: namaOrtu_(s), hp: s.telp_ortu }, refId: s.id,
      vars: { nama_siswa: s.nama, panggilan: s.panggilan || s.nama, kelas: rb.nama, jenis: jenis === 'STS' ? 'tengah semester' : 'akhir semester' } };
  }).filter(function (x) { return x && !opt[hp08_(x.penerima.hp)]; });
  return kirimNotifBatch_('RAPOR_TERBIT_ORTU', daftar, !!(user && user.dm));
}

function namaOrtu_(s) { return str_(s.nama_ibu) || str_(s.nama_ayah) || str_(s.nama_wali) || 'Bapak/Ibu'; }

/* ---------- Pemroses antrean (pemicu tiap 1 menit) ---------- */
function bacaAntrianDari_(mulai) {
  var sh = sh_('AntrianNotif'), h = SCHEMA.AntrianNotif, last = sh.getLastRow();
  mulai = Math.max(2, mulai || 2);
  if (last < mulai) return [];
  var v = sh.getRange(mulai, 1, last - mulai + 1, h.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    if (v[i][0] === '') continue;
    var o = { _r: mulai + i };
    for (var j = 0; j < h.length; j++) o[h[j]] = sel_(v[i][j]);
    out.push(o);
  }
  return out;
}

function tulisStatusAntrian_(rows) {
  if (!rows.length) return;
  var sh = sh_('AntrianNotif'), h = SCHEMA.AntrianNotif;
  var a = h.indexOf('status');   // status, percobaan, respon, dibuat_at, dikirim_at berurutan
  rows.forEach(function (r) {
    sh.getRange(r._r, a + 1, 1, 5).setNumberFormat('@').setValues([[r.status, String(r.percobaan || 0), String(r.respon || '').slice(0, 300), r.dibuat_at || '', r.dikirim_at || '']]);
  });
}

/**
 * Pemicu: kirim antrean. Pesan kejadian (tanpa blast) dulu, lalu satu batch dari blast tertua yang masih berjalan.
 * Kunci script hanya dipegang sebentar saat membaca/menandai dan saat menulis hasil, bukan selama mengirim.
 */
function prosesAntrianNotif(opsi) {
  opsi = opsi || {};
  if (!opsi.paksa && prop_('ANTRIAN_ADA') !== '1') return { dikirim: 0, gagal: 0, kosong: true };
  var c = CacheService.getScriptCache();
  if (c.get('antrian_jalan') && !opsi.paksa) return { sibuk: true };
  c.put('antrian_jalan', '1', 300);
  try {
    var ambil = denganKunci_(function () {
      var mulai = Number(prop_('ANTRIAN_MULAI') || 2);
      var semua = bacaAntrianDari_(mulai);
      var kini = Date.now();
      // baris "Kirim" yang macet > 10 menit dikembalikan ke antrean
      semua.forEach(function (r) { if (r.status === 'Kirim' && kini - new Date(r.dikirim_at || 0).getTime() > 600000) r.status = 'Antri'; });
      var antri = semua.filter(function (r) { return r.status === 'Antri'; });
      var blast = {};
      bacaTabel_('BlastWA').forEach(function (b) { blast[b.id] = b; });
      var pilih = antri.filter(function (r) { return !r.blast_id; }).slice(0, ANTRIAN_PER_PUTARAN);
      var bid = null;
      antri.some(function (r) { if (r.blast_id && blast[r.blast_id] && blast[r.blast_id].status === 'Berjalan') { bid = r.blast_id; return true; } return false; });
      var batch = bid ? Math.max(10, Number(blast[bid].ukuran_batch) || 20) : 0;
      if (bid) pilih = pilih.concat(antri.filter(function (r) { return r.blast_id === bid; }).slice(0, batch));
      // baris blast yang blast-nya sudah dihentikan → Batal
      var batal = antri.filter(function (r) { return r.blast_id && (!blast[r.blast_id] || blast[r.blast_id].status === 'Dihentikan'); });
      batal.forEach(function (r) { r.status = 'Batal'; r.respon = 'Blast dihentikan'; });
      pilih.forEach(function (r) { r.status = 'Kirim'; r.dikirim_at = nowIso_(); });
      tulisStatusAntrian_(pilih.concat(batal));
      // penunjuk: baris pertama yang masih perlu dikerjakan
      var belum = semua.filter(function (r) { return r.status === 'Antri' || r.status === 'Kirim'; });
      setProp_('ANTRIAN_MULAI', String(belum.length ? belum[0]._r : (semua.length ? semua[semua.length - 1]._r + 1 : mulai)));
      return { pilih: pilih, blast: bid ? blast[bid] : null };
    }, 15000);

    var hasil = { dikirim: 0, gagal: 0 };
    if (!ambil.pilih.length) { setProp_('ANTRIAN_ADA', ''); return hasil; }
    var token = prop_('FONNTE_TOKEN'), p = pengaturan_();
    var wa = ambil.pilih.filter(function (r) { return r.kanal === 'WA'; });
    var em = ambil.pilih.filter(function (r) { return r.kanal === 'EMAIL'; });
    // WA: banyak pesan dalam 1 permintaan (parameter data Fonnte), dengan jeda acak antarpesan
    if (wa.length) {
      if (!token) wa.forEach(function (r) { r.ok = false; r.respon = 'Token Fonnte belum dipasang'; });
      else {
        var jeda = ambil.blast ? String(ambil.blast.jeda || '3-8') : '2-4';
        kirimWABanyak_(token, wa, jeda);
      }
    }
    if (em.length) {
      var kuota = 0;
      try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { kuota = 0; }
      em.forEach(function (r) {
        if (kuota <= 0) { r.ok = false; r.respon = 'Kuota email harian habis'; r.tunda = true; return; }
        try { MailApp.sendEmail({ to: r.tujuan, subject: r.subjek || 'Pesan dari sekolah', body: r.pesan, name: p.nama_sekolah || 'RaporKilat' }); r.ok = true; r.respon = 'OK'; kuota--; }
        catch (e) { r.ok = false; r.respon = e.message; }
      });
    }
    denganKunci_(function () {
      var kini = nowIso_(), perBlast = {}, perKontak = {}, interaksi = [];
      ambil.pilih.forEach(function (r) {
        r.percobaan = Number(r.percobaan || 0) + (r.tunda ? 0 : 1);
        if (r.ok) { r.status = 'Terkirim'; r.dikirim_at = kini; hasil.dikirim++; }
        else if (r.tunda || r.percobaan < PERCOBAAN_MAKS) { r.status = 'Antri'; }
        else { r.status = 'Gagal'; hasil.gagal++; }
        if (r.blast_id && (r.status === 'Terkirim' || r.status === 'Gagal')) {
          var pb = perBlast[r.blast_id] = perBlast[r.blast_id] || { t: 0, g: 0 };
          if (r.status === 'Terkirim') pb.t++; else pb.g++;
        }
        if (r.status === 'Terkirim' && r.kontak_id) {
          perKontak[r.kontak_id] = (perKontak[r.kontak_id] || 0) + 1;
          interaksi.push({ id: uid_('int_'), kontak_id: r.kontak_id, kanal: r.kanal, arah: 'Keluar',
            ringkasan: (r.blast_id ? 'Blast: ' : r.event ? 'Notifikasi ' + r.event + ': ' : '') + String(r.subjek || r.pesan).slice(0, 140),
            ref_id: r.blast_id || r.ref_id || r.id, oleh: r.oleh || 'Sistem', tanggal: kini });
        }
      });
      tulisStatusAntrian_(ambil.pilih);
      Object.keys(perBlast).forEach(function (id) {
        var b = cariId_('BlastWA', id);
        if (!b) return;
        upsert_('BlastWA', 'id', [{ id: id, terkirim: Number(b.terkirim || 0) + perBlast[id].t, gagal: Number(b.gagal || 0) + perBlast[id].g }], ['terkirim', 'gagal']);
      });
      if (Object.keys(perKontak).length) {
        var patch = [];
        bacaTabel_('CRM_Kontak').forEach(function (k) {
          if (perKontak[k.id]) patch.push({ id: k.id, jumlah_pesan: Number(k.jumlah_pesan || 0) + perKontak[k.id], terakhir_dihubungi: kini });
        });
        if (patch.length) upsert_('CRM_Kontak', 'id', patch, ['jumlah_pesan', 'terakhir_dihubungi']);
      }
      if (interaksi.length) tambah_('CRM_Interaksi', interaksi);
      // blast selesai bila tidak ada lagi baris Antri/Kirim
      var sisa = {};
      bacaAntrianDari_(Number(prop_('ANTRIAN_MULAI') || 2)).forEach(function (r) { if (r.blast_id && (r.status === 'Antri' || r.status === 'Kirim')) sisa[r.blast_id] = 1; });
      var selesai = bacaTabel_('BlastWA').filter(function (b) { return b.status === 'Berjalan' && !sisa[b.id]; })
        .map(function (b) { return { id: b.id, status: 'Selesai', selesai_at: kini }; });
      if (selesai.length) upsert_('BlastWA', 'id', selesai, ['status', 'selesai_at']);
    }, 15000);
    if (hasil.gagal) catatGalat_({ sumber: 'notifikasi', aksi: 'prosesAntrianNotif', pesan: hasil.gagal + ' pesan gagal dikirim setelah ' + PERCOBAAN_MAKS + ' percobaan',
      detail: ambil.pilih.filter(function (r) { return r.status === 'Gagal'; }).slice(0, 5).map(function (r) { return r.kanal + ' ' + samarHp_(r.tujuan) + ': ' + r.respon; }).join('\n') });
    flushAudit_();
    return hasil;
  } finally {
    c.remove('antrian_jalan');
  }
}

/**
 * Kirim banyak WA dalam 1 permintaan (parameter data Fonnte, jeda acak "min-max" detik antarpesan).
 * Bila ditolak, cadangan: UrlFetchApp.fetchAll paralel (1 permintaan per pesan).
 * Menandai r.ok & r.respon pada setiap baris.
 */
function kirimWABanyak_(token, rows, jeda) {
  var data = rows.map(function (r) { return { target: hp62_(r.tujuan), message: r.pesan, delay: jeda }; });
  try {
    var res = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
      payload: { data: JSON.stringify(data), countryCode: '62' }
    });
    var js = parseJson_(res.getContentText(), {}) || {};
    if (res.getResponseCode() < 300 && js.status !== false) {
      rows.forEach(function (r) { r.ok = true; r.respon = 'OK' + (js.detail ? ' · ' + String(js.detail).slice(0, 80) : ''); });
      return;
    }
    if (rows.length === 1) { rows[0].ok = false; rows[0].respon = 'Fonnte: ' + (js.reason || js.detail || 'HTTP ' + res.getResponseCode()); return; }
  } catch (e) {
    console.warn('Fonnte data[] gagal: ' + e.message);
  }
  var req = rows.map(function (r) {
    return { url: 'https://api.fonnte.com/send', method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
      payload: { target: hp62_(r.tujuan), message: r.pesan, countryCode: '62' } };
  });
  var hs = [];
  try { hs = UrlFetchApp.fetchAll(req); } catch (e) { rows.forEach(function (r) { r.ok = false; r.respon = e.message; }); return; }
  rows.forEach(function (r, i) {
    var h = hs[i], js = h ? parseJson_(h.getContentText(), {}) || {} : {};
    r.ok = !!h && h.getResponseCode() < 300 && js.status !== false;
    r.respon = r.ok ? 'OK' : 'Fonnte: ' + (js.reason || (h ? 'HTTP ' + h.getResponseCode() : 'tanpa respons'));
  });
}

/** Endpoint operator: proses antrean sekarang (tanpa menunggu pemicu). */
function apiProsesAntrian_(d, user) {
  if (user.dm) throw Gagal('Mode demo: antrean tidak diproses.', 'DEMO');
  return prosesAntrianNotif({ paksa: true });
}

/* ============================================================
 *  BLAST
 * ============================================================ */
function optOutPeta_() {
  var m = {};
  bacaTabel_('CRM_Kontak').forEach(function (k) { if (bool_(k.opt_out) && hp08_(k.no_wa)) m[hp08_(k.no_wa)] = 1; });
  return m;
}

/**
 * Susun daftar penerima sesuai sasaran & hak peran.
 * s = { jenis: 'ortu'|'staf'|'kontak', rombel_ids: [], peran: [], segmen: '', tag: '', hanya_terdaftar: bool }
 * Hasil: [{ nama, hp, email, kontakId, vars }] — satu nomor satu pesan (saudara kandung digabung).
 */
function penerimaSasaran_(s, user, kanal) {
  s = s || {};
  var a = wajibBlast_(user);
  var jenis = s.jenis || 'ortu';
  if (a.sasaran.indexOf(jenis) < 0) throw Gagal('Peran Anda hanya bisa mengirim pesan ke orang tua siswa di kelas Anda.', 'AKSES');
  var opt = optOutPeta_(), kontakNo = {}, statusWA = {};
  bacaTabel_('CRM_Kontak').forEach(function (k) {
    var n = hp08_(k.no_wa);
    if (!n) return;
    if (!kontakNo[n]) kontakNo[n] = k.id;
    if (k.status_wa) statusWA[n] = k.status_wa;
  });
  var hasil = [], kunci = {}, dilewati = { optout: 0, tanpaKontak: 0, tidakTerdaftar: 0 };
  function tambah(o) {
    var hp = hp08_(o.hp);
    if (kanal === 'WA') {
      if (!hpValid_(hp)) { dilewati.tanpaKontak++; return; }
      if (opt[hp]) { dilewati.optout++; return; }
      if (s.hanya_terdaftar && statusWA[hp] === 'Tidak Terdaftar') { dilewati.tidakTerdaftar++; return; }
      if (kunci[hp]) {   // nomor sama (mis. kakak-adik): satu pesan, nama siswa digabung
        var x = kunci[hp];
        if (o.vars.nama_siswa && x.vars.nama_siswa.indexOf(o.vars.nama_siswa) < 0) x.vars.nama_siswa += ' & ' + o.vars.nama_siswa;
        if (o.vars.kelas && x.vars.kelas.indexOf(o.vars.kelas) < 0) x.vars.kelas += ' & ' + o.vars.kelas;
        return;
      }
      o.hp = hp; o.kontakId = o.kontakId || kontakNo[hp] || '';
      kunci[hp] = o;
    } else {
      var em = str_(o.email).toLowerCase();
      if (!emailAsli_(em)) { dilewati.tanpaKontak++; return; }
      if (o.optOut || (hp && opt[hp])) { dilewati.optout++; return; }
      if (kunci[em]) return;
      kunci[em] = o;
    }
    hasil.push(o);
  }
  if (jenis === 'ortu') {
    var boleh = {};
    rombelJangkauan_(user).forEach(function (r) { boleh[r.id] = r; });
    var pilih = (s.rombel_ids || []).filter(function (id) { return boleh[id]; });
    if (!pilih.length) pilih = Object.keys(boleh);
    var peta = petaId_('Siswa');
    pilih.forEach(function (rid) {
      anggotaRombel_(rid).sort(function (p, q) { return Number(p.no_absen) - Number(q.no_absen); }).forEach(function (ag) {
        var sw = peta[ag.siswa_id];
        if (!sw || String(sw.status || 'aktif') !== 'aktif') return;
        tambah({ nama: namaOrtu_(sw), hp: sw.telp_ortu, email: '', ref: sw.id,
          vars: { nama: namaOrtu_(sw), nama_siswa: sw.nama, panggilan: sw.panggilan || sw.nama, kelas: boleh[rid].nama } });
      });
    });
  } else if (jenis === 'staf') {
    var peranPilih = s.peran && s.peran.length ? s.peran : ['guru', 'kepsek', 'operator'];
    bacaTabel_('Pengguna').forEach(function (u) {
      if (!bool_(u.aktif)) return;
      var pr = peranList_(u.peran);
      if (!pr.some(function (x) { return peranPilih.indexOf(x) > -1; })) return;
      tambah({ nama: u.nama, hp: u.telp, email: u.email, ref: u.id, vars: { nama: u.nama, nama_siswa: '', panggilan: u.nama, kelas: '' } });
    });
  } else {
    var tag = str_(s.tag).toLowerCase(), seg = str_(s.segmen);
    bacaTabel_('CRM_Kontak').forEach(function (k) {
      if (seg && k.segmen !== seg) return;
      if (tag && String(k.tag || '').toLowerCase().split(/\s*,\s*/).indexOf(tag) < 0) return;
      tambah({ nama: k.nama, hp: k.no_wa, email: k.email, kontakId: k.id, ref: k.ref_id || k.id, optOut: bool_(k.opt_out),
        vars: { nama: k.nama, nama_siswa: '', panggilan: k.nama, kelas: '' } });
    });
  }
  return { daftar: hasil, dilewati: dilewati };
}

function apiBlastSasaran_(d, user) {
  var kanal = d.kanal === 'EMAIL' ? 'EMAIL' : 'WA';
  var r = penerimaSasaran_(d.sasaran, user, kanal);
  return { total: r.daftar.length, dilewati: r.dilewati,
    contoh: r.daftar.slice(0, 8).map(function (x) { return { nama: x.nama, tujuan: kanal === 'WA' ? samarHp_(x.hp) : x.email, siswa: x.vars.nama_siswa, kelas: x.vars.kelas }; }) };
}

function apiBuatBlast_(d, user) {
  var a = wajibBlast_(user);
  var kanal = d.kanal === 'EMAIL' ? 'EMAIL' : 'WA';
  var judul = str_(d.judul).slice(0, 120), pesan = String(d.pesan || '').trim();
  if (!judul) throw Gagal('Judul blast wajib diisi (hanya terlihat di riwayat).', 'VALIDASI');
  if (pesan.length < 5) throw Gagal('Isi pesan terlalu pendek.', 'VALIDASI');
  if (pesan.length > 2000) throw Gagal('Isi pesan paling banyak 2.000 karakter.', 'VALIDASI');
  var demo = !!(user.dm || modeDemo_());
  if (!demo) {
    if (kanal === 'WA' && !a.wa) throw Gagal('WhatsApp belum aktif. Superadmin perlu memasang token Fonnte dan operator menyalakan notifikasi WhatsApp.', 'VALIDASI');
    if (kanal === 'EMAIL' && !a.email) throw Gagal('Notifikasi email sedang dimatikan operator.', 'VALIDASI');
  }
  var ukuran = UKURAN_BATCH.indexOf(Number(d.ukuran_batch)) > -1 ? Number(d.ukuran_batch) : 20;
  var jeda = JEDA_BLAST[d.jeda] ? d.jeda : '3-8';
  var r = penerimaSasaran_(d.sasaran, user, kanal);
  if (!r.daftar.length) throw Gagal('Tidak ada penerima yang cocok (nomor/email kosong atau semua memilih berhenti menerima pesan).', 'VALIDASI');
  if (r.daftar.length > BLAST_MAKS_PENERIMA) throw Gagal('Penerima terlalu banyak (' + r.daftar.length + '). Paling banyak ' + BLAST_MAKS_PENERIMA + ' per blast; pilih kelas tertentu.', 'VALIDASI');
  // guru: paling banyak 3 blast per hari (cegah salah kirim berulang)
  if (!punya_(user, 'operator') && !punya_(user, 'kepsek')) {
    var hari = nowIso_().slice(0, 10);
    var n = bacaTabel_('BlastWA').filter(function (b) { return b.dibuat_oleh === user.u && String(b.dibuat_at).slice(0, 10) === hari; }).length;
    if (n >= 3) throw Gagal('Batas 3 blast per hari untuk guru sudah tercapai. Coba lagi besok atau minta bantuan operator.', 'VALIDASI');
  }
  var p = pengaturan_();
  var dasar = { sekolah: p.nama_sekolah || '', link: str_(p.url_aplikasi).replace(/#.*$/, '') + '#/ortu', pengirim: user.n || '' };
  var id = uid_('blw_');
  var rows = r.daftar.map(function (x) {
    var v = {};
    Object.keys(dasar).forEach(function (k) { v[k] = dasar[k]; });
    Object.keys(x.vars).forEach(function (k) { v[k] = x.vars[k]; });
    return barisAntrian_(kanal, kanal === 'WA' ? x.hp : str_(x.email), x.nama, judul, isiTemplate_(pesan, v), 'BLAST', x.ref, id, x.kontakId, user.n);
  });
  var sasaran = d.sasaran || {};
  var blast = { id: id, judul: judul, pesan: pesan, kanal: kanal,
    sasaran: JSON.stringify({ jenis: sasaran.jenis || 'ortu', rombel_ids: sasaran.rombel_ids || [], peran: sasaran.peran || [], segmen: sasaran.segmen || '', tag: sasaran.tag || '' }),
    total: rows.length, terkirim: demo ? rows.length : 0, gagal: 0, ukuran_batch: ukuran, jeda: jeda,
    status: demo ? 'Selesai' : 'Berjalan', dibuat_oleh: user.u, dibuat_nama: user.n || '', dibuat_at: nowIso_(), selesai_at: demo ? nowIso_() : '' };
  tambah_('BlastWA', [blast]);
  antriPesan_(rows, demo);
  audit_(user, 'BUAT_BLAST', 'BlastWA', id, { kanal: kanal, total: rows.length, jenis: sasaran.jenis || 'ortu', demo: demo });
  var menit = Math.ceil(rows.length / ukuran);
  return { blast: blastUntukKlien_(blast), demo: demo, perkiraanMenit: demo ? 0 : menit, dilewati: r.dilewati };
}

function blastUntukKlien_(b) {
  var o = copy_(b);
  o.sasaran = parseJson_(b.sasaran, {}) || {};
  return o;
}

function apiDaftarBlast_(d, user) {
  var semua = punya_(user, 'operator') || punya_(user, 'kepsek');
  var rb = petaId_('Rombel');
  return bacaTabel_('BlastWA').filter(function (b) { return semua || b.dibuat_oleh === user.u; })
    .sort(function (a, b) { return String(b.dibuat_at).localeCompare(String(a.dibuat_at)); }).slice(0, 50)
    .map(function (b) {
      var o = blastUntukKlien_(b);
      o.kelas = (o.sasaran.rombel_ids || []).map(function (id) { return rb[id] ? rb[id].nama : ''; }).filter(Boolean);
      o.bisaHenti = b.status === 'Berjalan' && (semua || b.dibuat_oleh === user.u);
      return o;
    });
}

function apiHentikanBlast_(d, user) {
  var b = cariId_('BlastWA', d.id);
  if (!b) throw Gagal('Blast tidak ditemukan.', 'DATA');
  if (b.dibuat_oleh !== user.u && !punya_(user, 'operator') && !punya_(user, 'kepsek')) throw Gagal('Hanya pembuat blast atau operator yang bisa menghentikannya.', 'AKSES');
  if (b.status !== 'Berjalan') return blastUntukKlien_(b);
  upsert_('BlastWA', 'id', [{ id: b.id, status: 'Dihentikan', selesai_at: nowIso_() }], ['status', 'selesai_at']);
  var batal = bacaAntrianDari_(Number(prop_('ANTRIAN_MULAI') || 2)).filter(function (r) { return r.blast_id === b.id && r.status === 'Antri'; });
  batal.forEach(function (r) { r.status = 'Batal'; r.respon = 'Dihentikan ' + (user.n || ''); });
  tulisStatusAntrian_(batal);
  audit_(user, 'HENTIKAN_BLAST', 'BlastWA', b.id, { dibatalkan: batal.length });
  return blastUntukKlien_(cariId_('BlastWA', b.id));
}

/** Riwayat antrean terbaru (operator/kepsek). Nomor disamarkan untuk kepala sekolah. */
function apiRiwayatPesan_(d, user) {
  var op = punya_(user, 'operator');
  var sh = sh_('AntrianNotif'), last = sh.getLastRow();
  var mulai = Math.max(2, last - 299);
  var rows = bacaAntrianDari_(mulai).reverse();
  if (d.blast_id) rows = rows.filter(function (r) { return r.blast_id === d.blast_id; });
  if (d.status) rows = rows.filter(function (r) { return r.status === d.status; });
  var hitung = {};
  rows.forEach(function (r) { hitung[r.status] = (hitung[r.status] || 0) + 1; });
  return { hitung: hitung, baris: rows.slice(0, 100).map(function (r) {
    return { id: r.id, kanal: r.kanal, tujuan: r.kanal === 'WA' ? (op ? r.tujuan : samarHp_(r.tujuan)) : r.tujuan, nama: r.nama,
      ringkas: String(r.subjek || r.pesan).slice(0, 90), event: r.event, status: r.status, respon: String(r.respon || '').slice(0, 120),
      dibuat_at: r.dibuat_at, dikirim_at: r.dikirim_at, oleh: r.oleh };
  }) };
}

/** Ringkas: hak akses + status kanal + jumlah antrean (dipakai halaman Pesan). */
function apiPesanInfo_(d, user) {
  var a = aksesPesan_(user) || {};
  var p = pengaturan_();
  a.urlAplikasi = !!str_(p.url_aplikasi);
  a.rombel = rombelJangkauan_(user).map(function (r) { return { id: r.id, nama: r.nama, tingkat: r.tingkat }; });
  a.segmen = [];
  a.tag = [];
  if (a.crmSemua) {
    var seg = {}, tag = {};
    bacaTabel_('CRM_Kontak').forEach(function (k) {
      if (k.segmen) seg[k.segmen] = 1;
      String(k.tag || '').split(',').forEach(function (t) { t = t.trim(); if (t) tag[t] = 1; });
    });
    a.segmen = Object.keys(seg).sort(); a.tag = Object.keys(tag).sort();
  }
  a.ukuranBatch = UKURAN_BATCH; a.jeda = Object.keys(JEDA_BLAST);
  return a;
}

/* ============================================================
 *  CRM KONTAK
 * ============================================================ */
/** Sinkronkan kontak dari data siswa (orang tua) & pengguna (staf). Tag, catatan, opt-out & riwayat tidak ditimpa. */
function crmSinkron_() {
  var kini = nowIso_();
  var ada = {};
  bacaTabel_('CRM_Kontak').forEach(function (k) { if (k.sumber !== 'manual') ada[k.sumber + '|' + k.ref_id] = k; });
  var per = periodeAktif_();
  var kelasSiswa = {};
  if (per) {
    var rbTA = {};
    bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === per.tahun_ajaran) rbTA[r.id] = r; });
    bacaTabel_('Anggota').forEach(function (a) { if (rbTA[a.rombel_id] && a.status !== 'keluar' && a.status !== 'pindah') kelasSiswa[a.siswa_id] = rbTA[a.rombel_id]; });
  }
  var baru = [], ubah = [], dilihat = {};
  function simpan(sumber, ref, o) {
    var key = sumber + '|' + ref, k = ada[key];
    dilihat[key] = 1;
    if (!k) {
      o.id = uid_('ktk_'); o.sumber = sumber; o.ref_id = ref; o.tag = ''; o.status_wa = ''; o.cek_wa_at = ''; o.opt_out = 'tidak'; o.catatan = '';
      o.jumlah_pesan = 0; o.terakhir_dihubungi = ''; o.dibuat_at = kini; o.diperbarui_at = kini;
      baru.push(o); return;
    }
    var berubah = ['nama', 'email', 'no_wa', 'segmen', 'rombel_id', 'info'].some(function (f) { return str_(k[f]) !== str_(o[f]); });
    if (!berubah) return;
    o.id = k.id; o.diperbarui_at = kini;
    if (hp08_(k.no_wa) !== hp08_(o.no_wa)) { o.status_wa = ''; o.cek_wa_at = ''; }
    ubah.push(o);
  }
  bacaTabel_('Siswa').forEach(function (s) {
    var aktif = String(s.status || 'aktif') === 'aktif';
    var rb = kelasSiswa[s.id];
    simpan('siswa', s.id, { nama: namaOrtu_(s) + ' (ortu ' + (s.panggilan || s.nama) + ')', email: '', no_wa: hpValid_(s.telp_ortu) ? hp08_(s.telp_ortu) : '',
      segmen: aktif ? 'Orang Tua' : 'Alumni/Mutasi', rombel_id: rb ? rb.id : '', info: (rb ? 'Kelas ' + rb.nama + ' · ' : '') + s.nama + (aktif ? '' : ' · ' + s.status) });
  });
  bacaTabel_('Pengguna').forEach(function (u) {
    var pr = peranList_(u.peran);
    simpan('pengguna', u.id, { nama: u.nama, email: str_(u.email), no_wa: hpValid_(u.telp) ? hp08_(u.telp) : '',
      segmen: bool_(u.aktif) ? 'Guru & Staf' : 'Staf Nonaktif', rombel_id: '',
      info: pr.map(function (x) { return { guru: 'Guru', kepsek: 'Kepala sekolah', operator: 'Operator', superadmin: 'Superadmin' }[x] || x; }).join(', ') });
  });
  if (baru.length) tambah_('CRM_Kontak', baru);
  if (ubah.length) upsert_('CRM_Kontak', 'id', ubah, ['nama', 'email', 'no_wa', 'segmen', 'rombel_id', 'info', 'status_wa', 'cek_wa_at', 'diperbarui_at']);
  // sumber yang sudah hilang (siswa/pengguna dihapus) → kontaknya dihapus juga
  var hapus = hapusWhere_('CRM_Kontak', function (k) { return k.sumber !== 'manual' && !dilihat[k.sumber + '|' + k.ref_id]; });
  setProp_('CRM_SINKRON_AT', kini);
  return { baru: baru.length, diperbarui: ubah.length, dihapus: hapus };
}

function apiCrmSinkron_(d, user) {
  var r = crmSinkron_();
  audit_(user, 'CRM_SINKRON', 'CRM_Kontak', '', r);
  return r;
}

/** Kontak yang boleh dilihat: operator/kepsek semua; guru hanya orang tua siswa di kelasnya. */
function kontakJangkauan_(user) {
  var semua = bacaTabel_('CRM_Kontak');
  if (punya_(user, 'operator') || punya_(user, 'kepsek')) return semua;
  var rb = {};
  rombelJangkauan_(user).forEach(function (r) { rb[r.id] = 1; });
  return semua.filter(function (k) { return k.sumber === 'siswa' && rb[k.rombel_id]; });
}

function apiCrmDaftar_(d, user) {
  // pertama kali / sudah lebih dari 6 jam: sinkron otomatis dari data siswa & pengguna
  var terakhir = Date.parse(prop_('CRM_SINKRON_AT') || '') || 0;
  if ((!bacaTabel_('CRM_Kontak').length && bacaTabel_('Siswa').length) || Date.now() - terakhir > 6 * 3600e3) {
    try { denganKunci_(function () { crmSinkron_(); }); } catch (e) { console.warn('Sinkron kontak dilewati: ' + e.message); }
  }
  var daftar = kontakJangkauan_(user);
  var jml = {};
  daftar.forEach(function (k) { var n = hp08_(k.no_wa); if (n) jml[n] = (jml[n] || 0) + 1; });
  var op = punya_(user, 'operator');
  return { sinkronAt: prop_('CRM_SINKRON_AT'), kelola: op, kontak: daftar.map(function (k) {
    var o = copy_(k);
    o.no_wa = hp08_(k.no_wa);
    o.opt_out = bool_(k.opt_out);
    o.duplikat = o.no_wa && jml[o.no_wa] > 1 ? jml[o.no_wa] : 0;
    return o;
  }).sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); }) };
}

function cekKontakBoleh_(user, id) {
  var k = cariId_('CRM_Kontak', id);
  if (!k) throw Gagal('Kontak tidak ditemukan.', 'DATA');
  if (!kontakJangkauan_(user).some(function (x) { return x.id === k.id; })) throw Gagal('Kontak ini di luar kelas Anda.', 'AKSES');
  return k;
}

function normTag_(v) {
  var t = (Array.isArray(v) ? v : String(v || '').split(',')).map(function (x) { return str_(x).slice(0, 30); }).filter(Boolean);
  return t.filter(function (x, i) { return t.indexOf(x) === i; }).slice(0, 10).join(', ');
}

/** Tambah kontak manual (operator) atau ubah tag/catatan/opt-out (semua staf, sesuai jangkauan). */
function apiCrmSimpan_(d, user) {
  var kini = nowIso_();
  if (!d.id) {
    if (!punya_(user, 'operator')) throw Gagal('Hanya operator yang bisa menambah kontak baru.', 'AKSES');
    var nama = str_(d.nama).slice(0, 120);
    if (!nama) throw Gagal('Nama kontak wajib diisi.', 'VALIDASI');
    var hp = hp08_(d.no_wa), em = str_(d.email).toLowerCase();
    if (!hp && !em) throw Gagal('Isi nomor WhatsApp atau email.', 'VALIDASI');
    if (hp && !hpValid_(hp)) throw Gagal('Nomor WhatsApp tidak valid. Contoh: 081234567890.', 'VALIDASI');
    if (em && !POLA_EMAIL.test(em)) throw Gagal('Format email tidak valid.', 'VALIDASI');
    var row = { id: uid_('ktk_'), nama: nama, email: em, no_wa: hp, segmen: str_(d.segmen).slice(0, 40) || 'Lainnya', sumber: 'manual', ref_id: '', rombel_id: '',
      tag: normTag_(d.tag), status_wa: '', cek_wa_at: '', opt_out: bool_(d.opt_out) ? 'ya' : 'tidak', catatan: str_(d.catatan).slice(0, 1000),
      jumlah_pesan: 0, terakhir_dihubungi: '', info: str_(d.info).slice(0, 200), dibuat_at: kini, diperbarui_at: kini };
    tambah_('CRM_Kontak', [row]);
    audit_(user, 'CRM_TAMBAH', 'CRM_Kontak', row.id, { segmen: row.segmen });
    return row;
  }
  var k = cekKontakBoleh_(user, d.id);
  var patch = { id: k.id, diperbarui_at: kini }, fields = ['diperbarui_at'];
  if (d.tag !== undefined) { patch.tag = normTag_(d.tag); fields.push('tag'); }
  if (d.catatan !== undefined) { patch.catatan = str_(d.catatan).slice(0, 1000); fields.push('catatan'); }
  if (d.opt_out !== undefined) { patch.opt_out = bool_(d.opt_out) ? 'ya' : 'tidak'; fields.push('opt_out'); }
  if (k.sumber === 'manual' && punya_(user, 'operator')) {
    ['nama', 'segmen', 'info'].forEach(function (f) { if (d[f] !== undefined) { patch[f] = str_(d[f]).slice(0, f === 'nama' ? 120 : 200); fields.push(f); } });
    if (d.no_wa !== undefined) {
      var h2 = hp08_(d.no_wa);
      if (h2 && !hpValid_(h2)) throw Gagal('Nomor WhatsApp tidak valid. Contoh: 081234567890.', 'VALIDASI');
      patch.no_wa = h2; fields.push('no_wa');
      if (h2 !== hp08_(k.no_wa)) { patch.status_wa = ''; patch.cek_wa_at = ''; fields.push('status_wa', 'cek_wa_at'); }
    }
    if (d.email !== undefined) {
      var e2 = str_(d.email).toLowerCase();
      if (e2 && !POLA_EMAIL.test(e2)) throw Gagal('Format email tidak valid.', 'VALIDASI');
      patch.email = e2; fields.push('email');
    }
  }
  upsert_('CRM_Kontak', 'id', [patch], fields);
  if (patch.opt_out !== undefined && patch.opt_out !== (bool_(k.opt_out) ? 'ya' : 'tidak')) {
    tambah_('CRM_Interaksi', [{ id: uid_('int_'), kontak_id: k.id, kanal: '-', arah: 'Catatan', ringkasan: patch.opt_out === 'ya' ? 'Berhenti menerima pesan massal (opt-out)' : 'Kembali menerima pesan massal',
      ref_id: '', oleh: user.n || '', tanggal: kini }]);
  }
  audit_(user, 'CRM_UBAH', 'CRM_Kontak', k.id, { fields: fields });
  return copy_(cariId_('CRM_Kontak', k.id));
}

function apiCrmHapus_(d, user) {
  var ids = (d.ids || [d.id]).filter(Boolean).map(String);
  var sinkron = bacaTabel_('CRM_Kontak').filter(function (k) { return ids.indexOf(k.id) > -1 && k.sumber !== 'manual'; });
  if (sinkron.length) throw Gagal('Kontak dari data siswa/pengguna tidak bisa dihapus di sini (akan muncul lagi saat sinkron). Ubah datanya di menu Data Siswa atau Pengguna, atau tandai "berhenti menerima pesan".', 'VALIDASI');
  var n = hapusWhere_('CRM_Kontak', function (k) { return ids.indexOf(String(k.id)) > -1; });
  hapusWhere_('CRM_Interaksi', function (x) { return ids.indexOf(String(x.kontak_id)) > -1; });
  audit_(user, 'CRM_HAPUS', 'CRM_Kontak', '', { jumlah: n });
  return { dihapus: n };
}

/** Gabung kontak ganda (manual): kontak utama mendapat tag, catatan & riwayat semua kontak lain, lalu kontak lain dihapus. */
function apiCrmGabung_(d, user) {
  var utama = cariId_('CRM_Kontak', d.utama);
  var lain = (d.ids || []).filter(function (id) { return id !== d.utama; }).map(function (id) { return cariId_('CRM_Kontak', id); }).filter(Boolean);
  if (!utama || !lain.length) throw Gagal('Pilih kontak utama dan minimal satu kontak lain.', 'VALIDASI');
  if (lain.some(function (k) { return k.sumber !== 'manual'; })) throw Gagal('Hanya kontak yang ditambah manual yang bisa digabung ke kontak lain.', 'VALIDASI');
  var tag = normTag_([utama.tag].concat(lain.map(function (k) { return k.tag; })).join(','));
  var cat = [utama.catatan].concat(lain.map(function (k) { return k.catatan; })).map(str_).filter(Boolean).join('\n').slice(0, 1000);
  var jml = lain.reduce(function (s, k) { return s + Number(k.jumlah_pesan || 0); }, Number(utama.jumlah_pesan || 0));
  upsert_('CRM_Kontak', 'id', [{ id: utama.id, tag: tag, catatan: cat, jumlah_pesan: jml, email: utama.email || lain.map(function (k) { return k.email; }).filter(Boolean)[0] || '',
    opt_out: bool_(utama.opt_out) || lain.some(function (k) { return bool_(k.opt_out); }) ? 'ya' : 'tidak', diperbarui_at: nowIso_() }],
    ['tag', 'catatan', 'jumlah_pesan', 'email', 'opt_out', 'diperbarui_at']);
  var idLain = lain.map(function (k) { return k.id; });
  var pindah = bacaTabel_('CRM_Interaksi').filter(function (x) { return idLain.indexOf(x.kontak_id) > -1; }).map(function (x) { return { id: x.id, kontak_id: utama.id }; });
  if (pindah.length) upsert_('CRM_Interaksi', 'id', pindah, ['kontak_id']);
  hapusWhere_('CRM_Kontak', function (k) { return idLain.indexOf(String(k.id)) > -1; });
  audit_(user, 'CRM_GABUNG', 'CRM_Kontak', utama.id, { digabung: idLain.length });
  return copy_(cariId_('CRM_Kontak', utama.id));
}

function apiCrmInteraksi_(d, user) {
  var k = cekKontakBoleh_(user, d.id);
  return bacaTabel_('CRM_Interaksi').filter(function (x) { return x.kontak_id === k.id; })
    .sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }).slice(0, 100).map(copy_);
}

var KANAL_INTERAKSI = ['WA', 'Telepon', 'Kunjungan', 'Tatap muka', 'Email', 'Lainnya'];
function apiCrmCatatInteraksi_(d, user) {
  var k = cekKontakBoleh_(user, d.id);
  var ringkas = str_(d.ringkasan).slice(0, 500);
  if (ringkas.length < 3) throw Gagal('Tuliskan ringkasan interaksi.', 'VALIDASI');
  var kanal = KANAL_INTERAKSI.indexOf(d.kanal) > -1 ? d.kanal : 'Lainnya';
  var kini = nowIso_();
  var row = { id: uid_('int_'), kontak_id: k.id, kanal: kanal, arah: d.arah === 'Masuk' ? 'Masuk' : 'Keluar', ringkasan: ringkas, ref_id: '', oleh: user.n || '', tanggal: kini };
  tambah_('CRM_Interaksi', [row]);
  upsert_('CRM_Kontak', 'id', [{ id: k.id, terakhir_dihubungi: kini }], ['terakhir_dihubungi']);
  return row;
}

/** Cek nomor terdaftar WhatsApp lewat Fonnte /validate (paling banyak 50 nomor per panggilan). */
function apiCekNomorWA_(d, user) {
  if (user.dm || modeDemo_()) throw Gagal('Mode demo: cek nomor WhatsApp tidak memanggil Fonnte.', 'DEMO');
  var token = prop_('FONNTE_TOKEN');
  if (!token) throw Gagal('Token Fonnte belum dipasang superadmin.', 'VALIDASI');
  var daftar = kontakJangkauan_(user).filter(function (k) { return hpValid_(k.no_wa) && (!d.ids || d.ids.indexOf(k.id) > -1); });
  if (!d.ids) daftar = daftar.filter(function (k) { return !k.status_wa; });   // tanpa pilihan: yang belum pernah dicek
  daftar = daftar.slice(0, 50);
  if (!daftar.length) return { dicek: 0, terdaftar: 0, tidak: 0 };
  var nomor = {};
  daftar.forEach(function (k) { nomor[hp62_(k.no_wa)] = 1; });
  var res = UrlFetchApp.fetch('https://api.fonnte.com/validate', {
    method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
    payload: { target: Object.keys(nomor).join(','), countryCode: '62' }
  });
  var js = parseJson_(res.getContentText(), {}) || {};
  if (res.getResponseCode() >= 300 || js.status === false) throw Gagal('Fonnte menolak cek nomor: ' + (js.reason || 'HTTP ' + res.getResponseCode()), 'FONNTE');
  var ya = {};
  (js.registered || []).forEach(function (n) { ya[hp62_(n)] = 1; });
  var kini = nowIso_(), hasil = { dicek: daftar.length, terdaftar: 0, tidak: 0 };
  var patch = daftar.map(function (k) {
    var ok = !!ya[hp62_(k.no_wa)];
    if (ok) hasil.terdaftar++; else hasil.tidak++;
    return { id: k.id, status_wa: ok ? 'Terdaftar' : 'Tidak Terdaftar', cek_wa_at: kini };
  });
  denganKunci_(function () { upsert_('CRM_Kontak', 'id', patch, ['status_wa', 'cek_wa_at']); });
  audit_(user, 'CEK_NOMOR_WA', 'CRM_Kontak', '', hasil);
  return hasil;
}

/** Retensi: kontak orang tua siswa yang datanya dihapus ikut dikosongkan. */
function retensiKontak_(siswaIds) {
  if (!siswaIds.length) return 0;
  var patch = bacaTabel_('CRM_Kontak').filter(function (k) { return k.sumber === 'siswa' && siswaIds.indexOf(k.ref_id) > -1 && (k.no_wa || k.email); })
    .map(function (k) { return { id: k.id, no_wa: '', email: '', status_wa: '', cek_wa_at: '' }; });
  if (patch.length) upsert_('CRM_Kontak', 'id', patch, ['no_wa', 'email', 'status_wa', 'cek_wa_at']);
  return patch.length;
}

/* ---------- Pemicu ---------- */
/** Pasang pemicu prosesAntrianNotif tiap 1 menit (aman dijalankan berulang). */
function pasangPemicuNotif() {
  var ada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'prosesAntrianNotif'; });
  if (!ada) ScriptApp.newTrigger('prosesAntrianNotif').timeBased().everyMinutes(1).create();
  setProp_('PEMICU_ANTRIAN', '1');
  Logger.log(ada ? 'ℹ️ Pemicu prosesAntrianNotif sudah terpasang.' : '⏰ Pemicu prosesAntrianNotif (tiap 1 menit) dipasang.');
  return !ada;
}

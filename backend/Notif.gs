/* ######################## Notif ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Notif.gs  (P4.1 notifikasi, P4.4 cadangan)
 *
 *  Notifikasi dikirim SETELAH kunci simpan dilepas (lihat jalankan_),
 *  jadi guru lain yang sedang menyimpan nilai tidak ikut menunggu.
 *  - Email : MailApp (scope script.send_mail). Aktif bila pengaturan notif_email = "ya".
 *  - WhatsApp (opsional): Fonnte. Token HANYA di Script Properties: FONNTE_TOKEN.
 *    Perlu scope script.external_request di appsscript.json.
 * ============================================================
 */
var _NOTIF = [];

/** Antrekan pesan: { ke: [idPengguna], subjek, teks, rute } */
function antriNotif_(n) { _NOTIF.push(n); }

function penerimaPeran_(peran) {
  return bacaTabel_('Pengguna').filter(function (u) { return bool_(u.aktif) && peranList_(u.peran).indexOf(peran) > -1; })
    .map(function (u) { return u.id; });
}
function normalWA_(n) {
  var s = String(n || '').replace(/\D/g, '');
  if (s.charAt(0) === '0') s = '62' + s.slice(1);
  return s.length >= 9 ? s : '';
}
function labelPeriode_(per, jenis) {
  return (jenis === 'STS' ? 'tengah semester' : 'akhir semester') + ' TA ' + per.tahun_ajaran + ' semester ' + per.semester;
}

/** Dipanggil oleh jalankan_ setelah respons siap & kunci dilepas. Kegagalan kirim tidak pernah menggagalkan permintaan. */
function kirimNotif_() {
  if (!_NOTIF.length) return null;
  var daftar = _NOTIF; _NOTIF = [];
  var p = pengaturan_();
  var pakaiEmail = String(p.notif_email || 'ya') !== 'tidak';
  var token = prop_('FONNTE_TOKEN');
  var pakaiWA = String(p.notif_wa || 'tidak') === 'ya' && !!token;
  var hasil = { email: 0, wa: 0, gagal: 0, dilewati: 0 }, pesanGagal = [];
  if (!pakaiEmail && !pakaiWA) return hasil;
  var peta = petaId_('Pengguna');
  var nama = p.nama_sekolah || 'Rapor Digital';
  var matriks = matriksNotif_();   // v1.14.0: saklar per kejadian (superadmin)
  var kuota = 0;
  if (pakaiEmail) { try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { kuota = 0; } }
  daftar.forEach(function (n) {
    var url = p.url_aplikasi ? String(p.url_aplikasi).replace(/#.*$/, '') + '#' + (n.rute || '/beranda') : '';
    var teks = n.teks + (url ? '\n\nBuka aplikasi: ' + url : '') + '\n\n— ' + nama + ' · pesan otomatis Rapor Digital';
    var sudah = {};
    var m = (n.ev && matriks[n.ev]) || { wa: true, email: true };
    (n.ke || []).forEach(function (uid) {
      if (sudah[uid]) return; sudah[uid] = 1;
      var u = peta[uid];
      if (!u || !bool_(u.aktif)) { hasil.dilewati++; return; }
      if (pakaiEmail && m.email && /@/.test(u.email) && !/@(demo\.sch\.id|sekolah\.id)$/i.test(u.email)) {
        if (kuota <= 0) hasil.dilewati++;
        else {
          try { MailApp.sendEmail({ to: u.email, subject: n.subjek, body: teks, name: nama }); hasil.email++; kuota--; }
          catch (e) { hasil.gagal++; pesanGagal.push('email: ' + e.message); console.warn('Email gagal ke ' + u.id + ': ' + e.message); }
        }
      }
      var wa = normalWA_(u.telp);
      if (pakaiWA && m.wa && wa && !/@demo\.sch\.id$/i.test(u.email)) {   // v1.14.0: akun contoh tidak pernah dikirimi WA
        try { kirimWA_(token, wa, '*' + n.subjek + '*\n\n' + teks); hasil.wa++; }
        catch (e) { hasil.gagal++; pesanGagal.push('WA: ' + e.message); console.warn('WA gagal ke ' + u.id + ': ' + e.message); }
      }
    });
  });
  audit_({ u: 'sistem', n: 'Sistem' }, 'NOTIFIKASI', 'Notif', '', hasil);
  if (hasil.gagal) catatGalat_({ sumber: 'notifikasi', aksi: 'kirimNotif', pesan: hasil.gagal + ' pesan gagal dikirim', detail: pesanGagal.slice(0, 5).join('\n') });
  if (hasil.dilewati && kuota <= 0 && pakaiEmail) catatGalat_({ sumber: 'notifikasi', aksi: 'kirimNotif', pesan: 'Kuota email harian habis; ' + hasil.dilewati + ' email tidak dikirim' });
  return hasil;
}

function kirimWA_(token, nomor, pesan) {
  var r = UrlFetchApp.fetch('https://api.fonnte.com/send', {
    method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
    payload: { target: nomor, message: pesan, countryCode: '62' }
  });
  if (r.getResponseCode() >= 300) throw new Error('Fonnte HTTP ' + r.getResponseCode());
}

/* ---------- pemicu notifikasi dari alur rapor ---------- */
function notifAjukan_(rb, per, jenis, user, kekurangan) {
  antriNotif_({ ev: 'RAPOR_DIAJUKAN',
    ke: penerimaPeran_('kepsek'), rute: '/persetujuan',
    subjek: 'Rapor Kelas ' + rb.nama + ' menunggu persetujuan',
    teks: (user.n || 'Wali kelas') + ' mengajukan rapor ' + labelPeriode_(per, jenis) + ' Kelas ' + rb.nama + ' untuk disetujui.' +
      (kekurangan ? '\nCatatan: diajukan dengan ' + kekurangan + ' kekurangan nilai.' : '')
  });
}
function notifKembalikan_(rb, per, jenis, user, catatan) {
  antriNotif_({ ev: 'RAPOR_DIKEMBALIKAN',
    ke: [rb.wali_id], rute: '/rapor',
    subjek: 'Rapor Kelas ' + rb.nama + ' dikembalikan untuk perbaikan',
    teks: (user.n || 'Kepala sekolah') + ' mengembalikan rapor ' + labelPeriode_(per, jenis) + ' Kelas ' + rb.nama + '.\n\nCatatan perbaikan:\n' + catatan
  });
}
function notifSetujui_(rb, per, jenis, user, jumlah) {
  antriNotif_({ ev: 'RAPOR_DISETUJUI',
    ke: [rb.wali_id].concat(penerimaPeran_('operator')), rute: '/rapor',
    subjek: 'Rapor Kelas ' + rb.nama + ' disetujui',
    teks: (user.n || 'Kepala sekolah') + ' menyetujui rapor ' + labelPeriode_(per, jenis) + ' Kelas ' + rb.nama + '. ' + jumlah +
      ' rapor mendapat kode verifikasi.\nLangkah berikutnya: operator mengunci rapor dan membagikan PIN orang tua; wali kelas mencetak rapor.'
  });
}
function notifBukaKunci_(rb, per, jenis, user, alasan) {
  antriNotif_({ ev: 'KUNCI_DIBUKA',
    ke: [rb.wali_id], rute: '/rapor',
    subjek: 'Kunci rapor Kelas ' + rb.nama + ' dibuka',
    teks: (user.n || 'Operator') + ' membuka kunci rapor ' + labelPeriode_(per, jenis) + ' Kelas ' + rb.nama + '.\nAlasan: ' + alasan +
      '\nSetelah diperbaiki, ajukan ulang ke kepala sekolah.'
  });
}

/** Endpoint operator: kirim email uji ke diri sendiri (cek izin & pengaturan). */
function apiUjiNotif_(d, user) {
  var u = cariId_('Pengguna', user.u);
  if (!u || !/@/.test(u.email)) throw Gagal('Akun Anda belum punya email yang valid.', 'VALIDASI');
  antriNotif_({ ke: [u.id], rute: '/beranda', subjek: 'Uji notifikasi Rapor Digital',
    teks: 'Halo ' + (u.nama || '') + ', notifikasi rapor sudah berfungsi. Pesan ini dikirim dari menu Profil, Periode & Predikat.' });
  return kirimNotif_();
}

/** Jalankan dari editor untuk memberi izin kirim email & menguji: email uji ke semua operator. */
function ujiNotifikasi() {
  antriNotif_({ ke: penerimaPeran_('operator'), rute: '/beranda', subjek: 'Uji notifikasi Rapor Digital',
    teks: 'Notifikasi rapor sudah berfungsi (dikirim dari editor Apps Script).' });
  var h = kirimNotif_();
  flushAudit_();
  Logger.log('Hasil uji notifikasi: ' + JSON.stringify(h));
}

/* ============================================================
 *  P4.4 CADANGAN DATA
 * ============================================================ */
function namaCadangan_() {
  return 'Cadangan RaporKilat — ' + (pengaturan_().nama_sekolah || 'Sekolah') + ' — ' +
    Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH.mm');
}
/** Endpoint operator: salinan lengkap spreadsheet database ke Google Drive pemilik skrip. */
function catatCadangan_(c) { setProp_('CADANGAN_TERAKHIR', c.getId() + '|' + nowIso_()); }

function apiBuatCadangan_(d, user) {
  var c = ss_().copy(namaCadangan_());
  catatCadangan_(c);
  audit_(user, 'BUAT_CADANGAN', 'Database', c.getId());
  return { nama: c.getName(), url: c.getUrl() };
}
/** Endpoint operator: seluruh tabel sebagai JSON (arsip luring). Tidak ada sandi/token di sini — semuanya di Script Properties. */
function apiEksporCadangan_(d, user) {
  var tabel = {};
  Object.keys(SCHEMA).forEach(function (n) {
    var sh = sh_(n);
    tabel[n] = sh ? sh.getDataRange().getValues().map(function (r) { return r.map(sel_); }) : [];
  });
  audit_(user, 'EKSPOR_CADANGAN', 'Database', '');
  return { aplikasi: 'RaporKilat SD', versi: APP_VERSION, dibuat: nowIso_(), sekolah: pengaturan_().nama_sekolah || '', tabel: tabel };
}
/** Untuk pemicu berbasis waktu (mis. tiap Minggu malam): Pemicu → Tambahkan pemicu → cadanganOtomatis. */
function cadanganOtomatis() {
  var c = ss_().copy(namaCadangan_());
  catatCadangan_(c);
  audit_({ u: 'sistem', n: 'Pemicu' }, 'BUAT_CADANGAN', 'Database', c.getId());
  flushAudit_();
  Logger.log('✅ Cadangan dibuat: ' + c.getUrl());
}


/* ---------- v1.7.0: pemicu rutin, uji cadangan, arsip audit ---------- */

/**
 * Jalankan SEKALI dari editor: memasang pemicu otomatis
 *  - cadanganOtomatis setiap Minggu pukul 20.00–21.00 WIB
 *  - arsipkanAudit setiap tanggal 1 pukul 02.00–03.00 WIB
 * Aman dijalankan berulang (pemicu yang sudah ada tidak digandakan).
 */
/* ============================================================
 *  v1.9.0 — PEMANTAUAN GALAT
 *  Galat tak terduga di server, di browser pengguna, dan pengiriman notifikasi yang gagal dicatat ke
 *  sheet Galat (paling banyak 60 baris per jam), lalu diringkas tiap pagi ke email operator.
 *  "Server sedang sibuk" hanya DIHITUNG per jam di Script Properties (tanpa menulis sheet), supaya
 *  pencatatan tidak menambah antrean saat server memang sedang padat.
 * ============================================================ */
var _GALAT = [];
var GALAT_PER_JAM = 60;

/** Antrekan satu galat; ditulis bersama catatan audit di dalam kunci. false = batas per jam tercapai. */
function catatGalat_(g) {
  try {
    var c = CacheService.getScriptCache(), k = 'gl_jam_' + nowIso_().slice(0, 13);
    var n = Number(c.get(k) || 0);
    if (n >= GALAT_PER_JAM) return false;
    c.put(k, String(n + 1), 3700);
  } catch (e) {}
  _GALAT.push({
    waktu: nowIso_(), sumber: g.sumber || 'server', aksi: str_(g.aksi).slice(0, 80), kode: str_(g.kode).slice(0, 40),
    pesan: str_(g.pesan).slice(0, 300), detail: str_(g.detail).slice(0, 1500), pengguna: str_(g.pengguna).slice(0, 120),
    versi: g.versi || APP_VERSION
  });
  return true;
}

/** Hitung "server sibuk" per jam (48 jam terakhir disimpan). Tidak atomik; cukup untuk gambaran. */
function hitungSibuk_() {
  try {
    var jam = nowIso_().slice(0, 13), m = parseJson_(prop_('HITUNG_SIBUK'), {}) || {};
    m[jam] = (Number(m[jam]) || 0) + 1;
    Object.keys(m).sort().slice(0, -48).forEach(function (h) { delete m[h]; });
    setProp_('HITUNG_SIBUK', JSON.stringify(m));
  } catch (e) {}
}
function jumlahSibuk_(sejakMs) {
  var m = parseJson_(prop_('HITUNG_SIBUK'), {}) || {}, n = 0;
  Object.keys(m).forEach(function (jam) { if (Date.parse(jam + ':00:00Z') + 3600000 > sejakMs) n += Number(m[jam]) || 0; });
  return n;
}

/** Galat dari browser (window.onerror). Paling banyak 10 laporan per pengguna per jam. */
function apiLaporGalat_(d, user) {
  var siapa = user.u || user.s || '-';
  var c = CacheService.getScriptCache(), k = 'glb_' + siapa + '_' + nowIso_().slice(0, 13);
  var n = Number(c.get(k) || 0);
  if (n >= 10) return { dicatat: false };
  c.put(k, String(n + 1), 3700);
  var dicatat = catatGalat_({
    sumber: 'browser', aksi: str_(d.rute).slice(0, 80) || '-', kode: 'web ' + str_(d.versi).slice(0, 12),
    pesan: d.pesan, detail: [str_(d.lokasi), str_(d.stack), str_(d.ua).slice(0, 200)].filter(Boolean).join('\n'),
    pengguna: (user.n || '') + ' (' + siapa + ')', versi: str_(d.versi).slice(0, 12)
  });
  return { dicatat: dicatat };
}

/** Penerima laporan: pengaturan email_laporan_galat, atau semua operator aktif yang emailnya asli. */
function penerimaLaporanGalat_(p) {
  var asli = function (e) { return POLA_EMAIL.test(e) && !/@(demo\.sch\.id|sekolah\.id)$/i.test(e); };
  var daftar = str_(p.email_laporan_galat).split(/[\s,;]+/).filter(asli);
  if (!daftar.length) {
    daftar = bacaTabel_('Pengguna').filter(function (u) { return bool_(u.aktif) && peranList_(u.peran).indexOf('operator') > -1; })
      .map(function (u) { return str_(u.email); }).filter(asli);
  }
  return daftar.filter(function (e, i) { return daftar.indexOf(e) === i; });
}

/**
 * Untuk pemicu harian (dipasang oleh pasangPemicuRutin): ringkasan galat 24 jam terakhir ke email operator.
 * Tidak mengirim apa pun bila tidak ada galat, kecuali dipanggil manual dari aplikasi (paksa = true).
 * Baris galat yang lebih tua dari 30 hari dihapus.
 */
function laporanGalatHarian(paksa) {
  paksa = paksa === true;
  var kini = _JAM_SIMULASI || Date.now(), batas = kini - 24 * 3600 * 1000;
  var semua = bacaTabel_('Galat');
  var rows = semua.filter(function (r) { var t = new Date(r.waktu).getTime(); return !isNaN(t) && t >= batas; });
  var sibuk = jumlahSibuk_(batas);
  var hasil = { galat: rows.length, sibuk: sibuk, terkirim: false, penerima: [] };

  var tua = kini - 30 * 864e5;
  if (semua.some(function (r) { return new Date(r.waktu).getTime() < tua; })) {
    try { denganKunci_(function () { hapusWhere_('Galat', function (o) { return new Date(o.waktu).getTime() < tua; }); }, 20000); }
    catch (e) { console.warn('Galat lama belum terhapus: ' + e.message); }
  }
  if (!rows.length && !sibuk && !paksa) { Logger.log('✅ Tidak ada galat dalam 24 jam terakhir.'); return hasil; }

  var grup = {}, urut = [];
  rows.forEach(function (r) {
    var k = r.sumber + '|' + r.aksi + '|' + String(r.pesan).slice(0, 120);
    var g = grup[k];
    if (!g) { g = grup[k] = { sumber: r.sumber, aksi: r.aksi, pesan: r.pesan, n: 0, terakhir: '', kode: '', pengguna: {} }; urut.push(g); }
    g.n++;
    if (String(r.waktu) > g.terakhir) { g.terakhir = String(r.waktu); g.kode = r.kode; }
    if (r.pengguna && r.pengguna !== '-') g.pengguna[r.pengguna] = 1;
  });
  urut.sort(function (a, b) { return b.n - a.n; });
  var p = pengaturan_();
  var label = { server: 'Server', browser: 'Browser', notifikasi: 'Notifikasi' };
  var jamID = function (iso) { try { return Utilities.formatDate(new Date(iso), 'Asia/Jakarta', 'dd/MM HH.mm'); } catch (e) { return iso; } };
  var subjek = '[RaporKilat] ' + (rows.length ? rows.length + ' galat' : 'Tidak ada galat') + ' dalam 24 jam terakhir' +
    (sibuk ? ' · server sibuk ' + sibuk + '×' : '');
  var baris = [];
  baris.push('Ringkasan galat RaporKilat ' + (p.nama_sekolah || '') + ' (24 jam sampai ' + jamID(new Date(kini).toISOString()) + ' WIB, versi ' + APP_VERSION + ').');
  baris.push('');
  if (!rows.length) baris.push('Tidak ada galat yang tercatat.');
  urut.slice(0, 20).forEach(function (g, i) {
    var siapa = Object.keys(g.pengguna);
    baris.push((i + 1) + '. ' + g.n + '× ' + (label[g.sumber] || g.sumber) + ' · ' + g.aksi);
    baris.push('   ' + g.pesan);
    baris.push('   Terakhir ' + jamID(g.terakhir) + (g.kode ? ', kode ' + g.kode : '') +
      (siapa.length ? ', dialami ' + siapa.slice(0, 3).join(', ') + (siapa.length > 3 ? ' dan ' + (siapa.length - 3) + ' lainnya' : '') : ''));
  });
  if (urut.length > 20) baris.push('… dan ' + (urut.length - 20) + ' jenis galat lainnya.');
  if (sibuk) {
    baris.push('');
    baris.push('"Server sedang sibuk" muncul ' + sibuk + ' kali. Bila angka ini besar di jam yang sama, guru menyimpan nilai bersamaan; minta mereka mencoba lagi beberapa detik kemudian.');
  }
  baris.push('');
  baris.push('Rincian lengkap (termasuk jejak galat) ada di sheet "Galat" pada spreadsheet database. Galat disimpan 30 hari.');
  baris.push('Kirim email ini ke pengembang aplikasi bila galat yang sama terus muncul.');
  var teks = baris.join('\n');
  var penerima = penerimaLaporanGalat_(p);
  if (!penerima.length) {
    Logger.log('⚠️ Belum ada penerima laporan galat. Isi "Email laporan galat harian" di menu Profil, Periode & Predikat.\n\n' + subjek + '\n' + teks);
    hasil.pesan = 'Belum ada penerima: isi "Email laporan galat harian" lalu simpan.';
    return hasil;
  }
  try {
    MailApp.sendEmail({ to: penerima.join(','), subject: subjek, body: teks, name: p.nama_sekolah || 'RaporKilat' });
    hasil.terkirim = true; hasil.penerima = penerima;
    Logger.log('📧 ' + subjek + ' → ' + penerima.join(', '));
  } catch (e) {
    hasil.pesan = 'Email gagal dikirim: ' + e.message;
    console.error('Laporan galat gagal dikirim: ' + e.message);
  }
  return hasil;
}

function pasangPemicuRutin() {
  var ada = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  var dipasang = [];
  if (ada.indexOf('cadanganOtomatis') < 0) {
    ScriptApp.newTrigger('cadanganOtomatis').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(20).create();
    dipasang.push('cadanganOtomatis (tiap Minggu malam)');
  }
  if (ada.indexOf('arsipkanAudit') < 0) {
    ScriptApp.newTrigger('arsipkanAudit').timeBased().onMonthDay(1).atHour(2).create();
    dipasang.push('arsipkanAudit (tiap tanggal 1)');
  }
  if (ada.indexOf('laporanGalatHarian') < 0) {
    ScriptApp.newTrigger('laporanGalatHarian').timeBased().everyDays(1).atHour(6).create();
    dipasang.push('laporanGalatHarian (tiap pagi ±06.00)');
  }
  if (ada.indexOf('retensiBulanan') < 0) {
    ScriptApp.newTrigger('retensiBulanan').timeBased().onMonthDay(2).atHour(3).create();
    dipasang.push('retensiBulanan (tiap tanggal 2; hanya bekerja bila retensi otomatis dinyalakan)');
  }
  Logger.log(dipasang.length ? '⏰ Pemicu dipasang: ' + dipasang.join(', ') + '.' : 'ℹ️ Semua pemicu rutin sudah terpasang.');
}

/**
 * Uji cadangan terakhir TANPA mengubah apa pun: membuka salinan, memastikan semua sheet & header ada,
 * membandingkan jumlah baris, dan memeriksa isi JSON buku nilai/rapor bisa dibaca.
 */
function cekCadanganTerakhir() {
  var v = prop_('CADANGAN_TERAKHIR');
  if (!v) { Logger.log('⚠️ Belum ada cadangan tercatat. Jalankan cadanganOtomatis dulu, lalu ulangi.'); return { ok: false }; }
  var id = v.split('|')[0], kapan = v.split('|')[1];
  var c;
  try { c = SpreadsheetApp.openById(id); } catch (e) { Logger.log('❌ Cadangan ' + id + ' tidak bisa dibuka: ' + e.message); return { ok: false }; }
  var masalah = [], baris = [];
  Object.keys(SCHEMA).forEach(function (n) {
    var sb = c.getSheetByName(n);
    var hidup = Math.max(0, sh_(n).getLastRow() - 1);
    if (!sb) {
      // sheet yang baru ditambahkan versi ini wajar belum ada di cadangan lama
      if (SHEET_OTOMATIS.indexOf(n) < 0) masalah.push('sheet ' + n + ' tidak ada');
      baris.push(n + ': ' + hidup + ' / (belum ada)');
      return;
    }
    var hdr = sb.getRange(1, 1, 1, SCHEMA[n].length).getValues()[0];
    var lanjutan = [];
    Object.keys(KOLOM_LANJUTAN[n] || {}).forEach(function (u) { lanjutan = lanjutan.concat(KOLOM_LANJUTAN[n][u]); });
    var akhir = -1;
    hdr.forEach(function (x, i) { if (x !== '') akhir = i; });
    SCHEMA[n].forEach(function (k, i) {
      if (hdr[i] === k || (hdr[i] === '' && lanjutan.indexOf(k) > -1)) return;   // cadangan sebelum v1.8.0 belum punya kolom lanjutan
      if (i > akhir) return;   // v1.10.0: kolom yang ditambahkan versi lebih baru wajar belum ada di cadangan lama
      masalah.push(n + ' kolom ' + (i + 1) + ' bukan "' + k + '"');
    });
    var jml = Math.max(0, sb.getLastRow() - 1);
    baris.push(n + ': ' + hidup + ' / ' + jml);
    var kolJson = BLOK_JSON[n] || [];
    if (jml && kolJson.length) {
      var vals = sb.getRange(2, 1, jml, SCHEMA[n].length).getValues(), rusak = 0;
      vals.forEach(function (r) {
        if (r[0] === '') return;
        var o = {};
        SCHEMA[n].forEach(function (k, i) { o[k] = sel_(r[i]); });
        gabungKolom_(n, o);
        kolJson.forEach(function (k) {
          var x = o[k];
          if (x !== '' && parseJson_(x, null) === null) rusak++;
        });
      });
      if (rusak) masalah.push(n + ': ' + rusak + ' sel JSON rusak');
    }
  });
  Logger.log('🗂️ Cadangan: ' + c.getName() + ' (dibuat ' + kapan + ')\n' + c.getUrl());
  Logger.log('Jumlah baris (database sekarang / cadangan):\n' + baris.join('\n'));
  Logger.log(masalah.length ? '❌ Masalah: ' + masalah.join('; ') : '✅ Cadangan utuh dan bisa dipakai untuk pemulihan.');
  return { ok: !masalah.length, masalah: masalah };
}

var AUDIT_SIMPAN_HARI = 180;

/** Pindahkan catatan audit yang lebih tua dari 180 hari ke spreadsheet arsip, agar database tetap ringan. */
function arsipkanAudit() {
  var hasil = denganKunci_(function () {
    var sh = sh_('Audit'), h = SCHEMA.Audit, last = sh.getLastRow();
    if (last < 2) return { pindah: 0 };
    var vals = sh.getRange(2, 1, last - 1, h.length).getValues().map(function (r) { return r.map(sel_); });
    var batas = new Date(Date.now() - AUDIT_SIMPAN_HARI * 864e5).toISOString();
    var lama = [], sisa = [];
    vals.forEach(function (r) { if (r[0] === '') return; (String(r[0]) < batas ? lama : sisa).push(r); });
    if (!lama.length) return { pindah: 0 };
    var arsip = null, aid = prop_('ARSIP_AUDIT_ID');
    if (aid) { try { arsip = SpreadsheetApp.openById(aid); } catch (e) { arsip = null; } }
    if (!arsip) {
      arsip = SpreadsheetApp.create('Arsip Audit — RaporKilat — ' + (pengaturan_().nama_sekolah || 'Sekolah'));
      arsip.getSheets()[0].getRange(1, 1, 1, h.length).setValues([h]);
      setProp_('ARSIP_AUDIT_ID', arsip.getId());
    }
    var as = arsip.getSheets()[0];
    as.getRange(as.getLastRow() + 1, 1, lama.length, h.length).setNumberFormat('@').setValues(amanBaris_(lama));
    sh.getRange(2, 1, last - 1, h.length).clearContent();
    if (sisa.length) sh.getRange(2, 1, sisa.length, h.length).setValues(amanBaris_(sisa));
    return { pindah: lama.length, sisa: sisa.length, url: arsip.getUrl() };
  }, 30000);
  Logger.log(hasil.pindah ? '📦 ' + hasil.pindah + ' catatan audit dipindahkan ke arsip: ' + hasil.url : 'ℹ️ Tidak ada catatan audit yang lebih tua dari ' + AUDIT_SIMPAN_HARI + ' hari.');
  return hasil;
}



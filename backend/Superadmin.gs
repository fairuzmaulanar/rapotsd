/* ######################## Superadmin ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Superadmin.gs  (v1.14.0)
 *  Peran di atas operator, dengan halaman masuk sendiri (#/superadmin).
 *  Superadmin memegang semua hak operator, ditambah:
 *   - mengelola akun operator & superadmin (operator tidak bisa lagi menambah/mencabut operator),
 *   - token WhatsApp Fonnte (Script Properties, tampil tersamar),
 *   - matriks notifikasi per kejadian & template pesan orang tua,
 *   - hak kirim pesan massal (blast) untuk guru & kepala sekolah,
 *   - pemicu antrean & status sistem.
 *  Akun superadmin pertama dibuat oleh setupAppEnvironment(); sandi lupa → resetSandiSuperadmin() di editor.
 * ============================================================
 */

/** Isi email superadmin pertama SEBELUM menjalankan setup (boleh dikosongkan). */
var EMAIL_SUPERADMIN_AWAL = '';
var DEMO_SA_ID = 'demo_superadmin';

/** Dipanggil setupAppEnvironment: buat superadmin pertama bila belum ada. */
function pastikanSuperadmin_() {
  var ada = bacaTabel_('Pengguna').filter(function (u) { return peranList_(u.peran).indexOf('superadmin') > -1; });
  if (ada.length) return null;
  var email = (EMAIL_SUPERADMIN_AWAL || 'superadmin@sekolah.id').toLowerCase();
  var dup = bacaTabel_('Pengguna').filter(function (u) { return String(u.email).toLowerCase() === email; })[0];
  if (dup) email = 'superadmin.' + acak_(4, 'abcdefghjkmnpqrstuvwxyz23456789') + '@sekolah.id';
  var id = uid_('u_');
  tambah_('Pengguna', [{ id: id, email: email, nama: 'Superadmin Sekolah', nip: '', peran: 'superadmin', aktif: true, dibuat_at: nowIso_(), telp: '' }]);
  var sandi = sandiAcak_(14);
  setSandi_(id, sandi);
  setProp_('GANTI_' + id, '1');
  Logger.log('🛡️ AKUN SUPERADMIN (catat sekarang — hanya tampil sekali). Masuk lewat halaman "Masuk Superadmin":  email: ' + email + '  |  sandi: ' + sandi);
  return { email: email, sandi: sandi };
}

/** Jalankan dari editor bila sandi superadmin lupa: semua akun superadmin mendapat sandi baru (tampil di log). */
function resetSandiSuperadmin() {
  var daftar = bacaTabel_('Pengguna').filter(function (u) { return peranList_(u.peran).indexOf('superadmin') > -1; });
  if (!daftar.length) { pastikanSuperadmin_(); return; }
  daftar.forEach(function (u) {
    var s = sandiAcak_(14);
    setSandi_(u.id, s);
    setProp_('GANTI_' + u.id, '1');
    revokeAll_(u.id);
    Logger.log('🛡️ Sandi baru superadmin ' + u.email + ' : ' + s);
  });
  audit_({ u: 'sistem', n: 'Editor Apps Script' }, 'RESET_SANDI_SUPERADMIN', 'Pengguna', '', { jumlah: daftar.length });
  flushAudit_();
}

/* ---------- Endpoint ---------- */
function infoPemicu_() {
  var ada = {};
  try { ScriptApp.getProjectTriggers().forEach(function (t) { ada[t.getHandlerFunction()] = 1; }); } catch (e) {}
  return ['prosesAntrianNotif', 'cadanganOtomatis', 'laporanGalatHarian', 'arsipkanAudit', 'retensiBulanan'].map(function (f) { return { fungsi: f, aktif: !!ada[f] }; });
}

function apiSaInfo_(d, user) {
  var token = prop_('FONNTE_TOKEN'), p = pengaturan_();
  var hitung = {};
  var sh = sh_('AntrianNotif'), last = sh.getLastRow();
  bacaAntrianDari_(Math.max(2, last - 499)).forEach(function (r) { hitung[r.status] = (hitung[r.status] || 0) + 1; });
  var kuota = null;
  try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { kuota = null; }
  var pengguna = bacaTabel_('Pengguna');
  return {
    versi: APP_VERSION,
    demo: !!user.dm,
    token: { ada: !!token, samar: user.dm ? (token ? '••••••' : '') : samarkan_(token) },
    kanal: { wa: String(p.notif_wa || 'tidak') === 'ya', email: String(p.notif_email || 'ya') !== 'tidak', urlAplikasi: str_(p.url_aplikasi) },
    matriks: matriksNotif_(),
    aksesBlast: aksesBlast_(),
    antrian: hitung,
    kuotaEmail: kuota,
    pemicu: infoPemicu_(),
    akun: {
      superadmin: pengguna.filter(function (u) { return peranList_(u.peran).indexOf('superadmin') > -1; }).length,
      operator: pengguna.filter(function (u) { return bool_(u.aktif) && peranList_(u.peran).indexOf('operator') > -1; }).length,
      total: pengguna.filter(function (u) { return bool_(u.aktif); }).length
    },
    kontak: bacaTabel_('CRM_Kontak').length,
    blastBerjalan: bacaTabel_('BlastWA').filter(function (b) { return b.status === 'Berjalan'; }).length
  };
}

/** Simpan / hapus token Fonnte (Script Properties). Token tidak pernah dikirim balik ke browser. */
function apiSaSimpanToken_(d, user) {
  var t = str_(d.token);
  if (d.hapus) { delProp_('FONNTE_TOKEN'); audit_(user, 'HAPUS_TOKEN_FONNTE', 'ScriptProperties', 'FONNTE_TOKEN'); return { ada: false, samar: '' }; }
  if (t.length < 10 || t.length > 200 || /\s/.test(t)) throw Gagal('Token Fonnte tidak valid. Salin token dari menu Device di fonnte.com (tanpa spasi).', 'VALIDASI');
  setProp_('FONNTE_TOKEN', t);
  audit_(user, 'SIMPAN_TOKEN_FONNTE', 'ScriptProperties', 'FONNTE_TOKEN');
  return { ada: true, samar: samarkan_(t) };
}

/** Matriks per kejadian, template pesan orang tua, dan hak blast per peran. */
function apiSaSimpanNotif_(d, user) {
  var simpan = parseJson_(prop_('NOTIF_MATRIKS'), {}) || {};
  Object.keys(d.matriks || {}).forEach(function (k) {
    if (!NOTIF_EVENTS[k]) return;
    var m = d.matriks[k] || {}, o = simpan[k] || {};
    if (m.wa !== undefined) o.wa = !!m.wa;
    if (m.email !== undefined) o.email = !!m.email;
    if (NOTIF_EVENTS[k].pesan !== undefined) {
      if (m.pesan !== undefined) {
        var ps = String(m.pesan || '').trim().slice(0, 1500);
        if (ps && ps.length < 10) throw Gagal('Template pesan terlalu pendek.', 'VALIDASI');
        o.pesan = ps === NOTIF_EVENTS[k].pesan ? '' : ps;
      }
      if (m.subjek !== undefined) o.subjek = str_(m.subjek).slice(0, 150);
    }
    simpan[k] = o;
  });
  setProp_('NOTIF_MATRIKS', JSON.stringify(simpan));
  if (d.aksesBlast) {
    setProp_('BLAST_AKSES', JSON.stringify({ guru: d.aksesBlast.guru !== false, kepsek: d.aksesBlast.kepsek !== false }));
  }
  audit_(user, 'SIMPAN_NOTIF_SUPERADMIN', 'ScriptProperties', 'NOTIF_MATRIKS', { matriks: Object.keys(d.matriks || {}).length, aksesBlast: d.aksesBlast || null });
  return { matriks: matriksNotif_(), aksesBlast: aksesBlast_() };
}

/** Kirim WA uji ke nomor tertentu (langsung, tanpa antrean). */
function apiSaUjiWA_(d, user) {
  if (user.dm) throw Gagal('Mode demo: WhatsApp uji tidak dikirim.', 'DEMO');
  var token = prop_('FONNTE_TOKEN');
  if (!token) throw Gagal('Simpan token Fonnte dulu.', 'VALIDASI');
  if (!hpValid_(d.nomor)) throw Gagal('Nomor WhatsApp tidak valid. Contoh: 081234567890.', 'VALIDASI');
  var r = [{ tujuan: hp08_(d.nomor), pesan: 'Uji WhatsApp RaporKilat dari ' + (pengaturan_().nama_sekolah || 'sekolah') + '. Bila pesan ini sampai, notifikasi WhatsApp sudah berfungsi.' }];
  kirimWABanyak_(token, r, '1-2');
  audit_(user, 'UJI_WA', 'Fonnte', samarHp_(d.nomor), { ok: !!r[0].ok });
  if (!r[0].ok) throw Gagal('WhatsApp uji gagal: ' + r[0].respon, 'FONNTE');
  return { ok: true };
}

/** Pasang semua pemicu (antrean tiap menit + pemicu rutin) dari aplikasi. */
function apiSaPasangPemicu_(d, user) {
  pasangPemicuNotif();
  pasangPemicuRutin();
  audit_(user, 'PASANG_PEMICU', 'ScriptApp', '');
  return { pemicu: infoPemicu_() };
}

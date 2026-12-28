/* ######################## Inti ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Inti.gs
 *  Konfigurasi (Script Properties), cache berversi (CacheX),
 *  kriptografi, sesi HMAC, dan utilitas umum.
 *  Semua rahasia HANYA di Script Properties (tidak di Sheets/kode).
 * ============================================================
 */

var APP_VERSION = '1.18.0';
var SESI_SUPERADMIN_JAM = 8; // v1.14.0: sesi superadmin lebih pendek
var SESI_JAM = 12;          // masa berlaku token sesi guru/staf
var SESI_ORTU_JAM = 72;     // masa berlaku token portal orang tua

/* ---------- 1. Akses satu pintu Script Properties ---------- */
var _PROP_MEMO = null;

function props_() { return PropertiesService.getScriptProperties(); }

function prop_(key, def) {
  if (!_PROP_MEMO) _PROP_MEMO = props_().getProperties();
  var v = _PROP_MEMO[key];
  return (v === undefined || v === null || v === '') ? (def === undefined ? '' : def) : v;
}

function setProp_(key, val) {
  props_().setProperty(key, String(val));
  if (_PROP_MEMO) _PROP_MEMO[key] = String(val);
}

function setProps_(obj) {
  props_().setProperties(obj);
  if (_PROP_MEMO) Object.keys(obj).forEach(function (k) { _PROP_MEMO[k] = String(obj[k]); });
}

function delProp_(key) {
  props_().deleteProperty(key);
  if (_PROP_MEMO) delete _PROP_MEMO[key];
}

/* ---------- 2. CacheX: cache besar ber-chunk (batas 100 KB/nilai) ---------- */
var CacheX = {
  SZ: 50000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key);
      if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = [];
      for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) {
        if (parts[keys[j]] == null) return null;
        s += parts[keys[j]];
      }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      ttl = ttl || 21600;
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ);
      if (n > 20) return false; // > ~1 MB: jangan di-cache
      var m = {};
      for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl);
      c.put(key, '__chunks:' + n, ttl); // metadata ditulis terakhir
      return true;
    } catch (e) { return false; }
  },
  /** v1.18.0: banyak kunci sekaligus dalam satu panggilan cache (tiap panggilan ±10–30 ms). Hanya yang ditemukan yang dikembalikan. */
  banyak: function (keys) {
    var out = {};
    for (var a = 0; a < keys.length; a += 40) {
      var bagian = keys.slice(a, a + 40);
      try {
        var hit = this.c().getAll(bagian);
        for (var i = 0; i < bagian.length; i++) {
          var k = bagian[i], s = hit[k];
          if (s == null) continue;
          var v = s.indexOf('__chunks:') === 0 ? this.get(k) : JSON.parse(s);
          if (v !== null) out[k] = v;
        }
      } catch (e) { /* yang belum terbaca dianggap tidak ada di cache → dibaca dari sheet */ }
    }
    return out;
  },
  remove: function (key) { try { this.c().remove(key); } catch (e) {} }
};

/* ---------- 3. Versi cache per tabel (invalidasi terarah) ----------
 * Versi disimpan di CacheService. Bila versi hilang (kedaluwarsa),
 * dibuat versi baru sehingga cache data lama otomatis tidak terpakai.
 */
var _VER_MEMO = {};
/** v1.18.0: semua versi dibaca sekali per eksekusi (satu panggilan cache, bukan satu per tabel). */
function muatVer_() {
  if (_VER_MEMO['*']) return;
  _VER_MEMO['*'] = 1;
  var s = TABEL_CACHE.map(function (n) { return 't_' + n; });
  Object.keys(BLOK_JSON).forEach(function (n) { s.push('ix_' + n, 'rk_' + n, 'b_' + n); });
  try {
    var hit = CacheService.getScriptCache().getAll(s.map(function (x) { return 'ver_' + x; }));
    s.forEach(function (x) { if (hit['ver_' + x] && !_VER_MEMO[x]) _VER_MEMO[x] = hit['ver_' + x]; });
  } catch (e) { /* dibaca satu per satu di ver_ */ }
}
function ver_(scope) {
  if (_VER_MEMO[scope]) return _VER_MEMO[scope];
  muatVer_();
  if (_VER_MEMO[scope]) return _VER_MEMO[scope];
  var c = CacheService.getScriptCache(), k = 'ver_' + scope, v = c.get(k);
  if (!v) { v = String(Date.now()) + acak_(3); c.put(k, v, 21600); }
  _VER_MEMO[scope] = v;
  return v;
}
function bump_(scope) {
  var v = String(Date.now()) + acak_(3);
  CacheService.getScriptCache().put('ver_' + scope, v, 21600);
  _VER_MEMO[scope] = v;
}

/* ---------- 4. Kriptografi & hash ---------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random())
      .forEach(function (b) {
        // tolak byte di atas kelipatan panjang alfabet → setiap karakter berpeluang sama (tanpa bias modulo)
        var x = b & 0xff, batas = 256 - (256 % huruf.length);
        if (s.length < n && x < batas) s += huruf[x % huruf.length];
      });
  }
  return s;
}

function sandiAcak_(n) {
  var s = acak_(n || 12);
  return (/\d/.test(s) && /[A-Za-z]/.test(s)) ? s : sandiAcak_(n);
}

function pinAcak_(n) { return acak_(n || 8, '0123456789'); }

function uid_(prefix) { return (prefix || '') + acak_(10, 'abcdefghijkmnpqrstuvwxyz23456789'); }

function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) {
    h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  }
  return h;
}

function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function samarkan_(v) {
  v = String(v || '');
  return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3);
}

function sha256Hex_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { var h = (b & 0xff).toString(16); return h.length === 1 ? '0' + h : h; }).join('');
}

/* ---------- 5. Sandi pengguna (hash + salt di Script Properties) ---------- */
function setSandi_(kunci, sandi) {
  var salt = Utilities.getUuid();
  setProp_('PW_' + kunci, salt + ':' + hashPass_(sandi, salt));
}
function cekSandi_(kunci, sandi) {
  var v = prop_('PW_' + kunci);
  // akun/PIN tidak ada → tetap hitung hash agar waktu respons sama (cegah menebak email/NISN dari lamanya respons)
  if (!v) { hashPass_(String(sandi), 'tidak-ada'); return false; }
  var i = v.indexOf(':');
  return samaAman_(hashPass_(sandi, v.slice(0, i)), v.slice(i + 1));
}
function adaSandi_(kunci) { return !!prop_('PW_' + kunci); }

/* ---------- 6. Sesi HMAC stateless ---------- */
function secret_() {
  var s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); }
  return s;
}

function hmac_(s, key) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, key || secret_())).replace(/=+$/, '');
}

function signToken_(p) {
  var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, '');
  return body + '.' + hmac_(body);
}

/** p: { u: id pengguna | s: id siswa, r: [peran], n: nama } */
function buatSesi_(p, jam) {
  var now = Date.now();
  p.i = now;
  p.x = now + (jam || SESI_JAM) * 3600e3;
  return signToken_(p);
}

function verifyToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0];
    while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    var subj = p.u || p.s;
    var rev = Number(CacheService.getScriptCache().get('rev_' + subj) || prop_('REV_' + subj) || 0);
    if (p.i < rev) return null; // sesi dicabut (ganti sandi / nonaktif)
    return p;
  } catch (e) { return null; }
}

function revokeAll_(subj) {
  var t = String(Date.now());
  setProp_('REV_' + subj, t);
  CacheService.getScriptCache().put('rev_' + subj, t, 21600);
}

/* ---------- 7. Pembatasan percobaan login (anti brute-force) ---------- */
var LOGIN_MAKS = 5;              // percobaan per akun sebelum dikunci
var ORTU_GLOBAL_MAKS = 60;       // kegagalan PIN (semua NISN) per 10 menit sebelum portal ortu ditutup sementara

/** Pesan kunci dalam menit. */
function galatKunci_(sampai, global) {
  var mnt = Math.max(1, Math.ceil((sampai - Date.now()) / 60000));
  return Gagal(global
    ? 'Portal orang tua ditutup sementara karena terdeteksi banyak percobaan PIN salah. Coba lagi ' + mnt + ' menit lagi.'
    : 'Terlalu banyak percobaan gagal. Coba lagi ' + mnt + ' menit lagi.', 'TERKUNCI');
}

/**
 * Pesan satu jatah percobaan login SEBELUM sandi diperiksa (atomik lewat UserLock → permintaan serentak
 * tidak bisa melewati batas). 5 gagal → kunci 15 menit; terkunci 3× dalam 24 jam → kunci 1 jam.
 * Portal orang tua juga punya pemutus global terhadap penebakan PIN massal ke banyak NISN.
 */
function cekKunciLogin_(kunci) {
  var c = CacheService.getScriptCache(), now = Date.now();
  var lk = LockService.getUserLock();
  try { lk.waitLock(5000); } catch (e) { throw Gagal('Server sibuk. Coba lagi sebentar.', 'SIBUK'); }
  try {
    if (kunci.indexOf('o_') === 0) {
      var g = Number(c.get('lgb_ortu') || 0);
      if (g > now) throw galatKunci_(g, true);
    }
    var blok = Number(c.get('lgb_' + kunci) || 0);
    if (blok > now) throw galatKunci_(blok);
    var n = Number(c.get('lg_' + kunci) || 0) + 1;
    if (n > LOGIN_MAKS) {
      var ke = Number(c.get('lgx_' + kunci) || 0) + 1;
      var lama = ke >= 3 ? 3600 : 900;
      c.put('lgx_' + kunci, String(ke), 86400);
      c.put('lgb_' + kunci, String(now + lama * 1000), lama);
      c.remove('lg_' + kunci);
      throw galatKunci_(now + lama * 1000);
    }
    c.put('lg_' + kunci, String(n), 900);
  } finally { lk.releaseLock(); }
}
/** Dipanggil saat sandi/PIN salah (jatah sudah terpakai di cekKunciLogin_). */
function catatGagalLogin_(kunci) {
  if (String(kunci).indexOf('o_') !== 0) return;
  var c = CacheService.getScriptCache();
  var lk = LockService.getUserLock();
  try { lk.waitLock(5000); } catch (e) { return; }
  try {
    var n = Number(c.get('lg_ortu_global') || 0) + 1;
    c.put('lg_ortu_global', String(n), 600);
    if (n >= ORTU_GLOBAL_MAKS && !c.get('lgb_ortu')) {
      c.put('lgb_ortu', String(Date.now() + 900e3), 900);
      c.remove('lg_ortu_global');
      audit_({ u: 'sistem', n: 'Sistem keamanan' }, 'PORTAL_ORTU_DIKUNCI', 'Keamanan', '', { gagal: n, menit: 15 });
    }
  } finally { lk.releaseLock(); }
}
function resetGagalLogin_(kunci) { CacheService.getScriptCache().remove('lg_' + kunci); }

/* ---------- 8. Utilitas umum ---------- */
function ok_(data, extra) {
  var r = { success: true, data: data === undefined ? null : data };
  if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
  return r;
}
function fail_(msg, code) { return { success: false, message: String(msg), code: code || 'ERR' }; }

function Gagal(msg, code) { var e = new Error(msg); e.code = code || 'ERR'; return e; }

/** Jam simulasi (ms) — hanya diisi pembuat data dummy agar riwayat waktu tampak alami. 0 = jam sungguhan. */
var _JAM_SIMULASI = 0;
function nowIso_() { return new Date(_JAM_SIMULASI || Date.now()).toISOString(); }

function num_(v) {
  if (v === '' || v === null || v === undefined) return null;
  var n = Number(String(v).replace(',', '.'));
  return isNaN(n) ? null : n;
}

function str_(v) { return v === null || v === undefined ? '' : String(v).trim(); }

function wajib_(obj, fields) {
  fields.forEach(function (f) {
    if (obj[f] === undefined || obj[f] === null || String(obj[f]).trim() === '') {
      throw Gagal('Kolom "' + f + '" wajib diisi.', 'VALIDASI');
    }
  });
}

function parseJson_(s, def) {
  if (s === '' || s === null || s === undefined) return def;
  if (typeof s === 'object') return s;
  try { return JSON.parse(s); } catch (e) { return def; }
}

var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|api[_-]?key|hash|salt|authorization|otp|pin)/i;
function redaksi_(o, depth) {
  depth = depth || 0;
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, depth + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) {
    out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1);
  });
  return out;
}

var _DALAM_KUNCI = false;
/**
 * Satu kunci untuk semua penulisan. v1.8.0: bisa dipanggil bertingkat (tidak menunggu dirinya sendiri),
 * dan catatan audit ditulis selagi kunci masih dipegang sehingga tidak perlu antre dua kali.
 */
function denganKunci_(fn, ms) {
  if (_DALAM_KUNCI) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(ms || 20000)) throw Gagal('Server sedang sibuk, coba simpan lagi beberapa detik.', 'SIBUK');
  _DALAM_KUNCI = true;
  _VER_MEMO = {};   // v1.18.0: versi yang dibaca sebelum antre bisa sudah usang → tabel di dalam kunci dibaca dengan versi terbaru
  try { return fn(); } finally {
    try { tulisAudit_(); } catch (e) { /* audit tidak boleh menggagalkan respons */ }
    _DALAM_KUNCI = false;
    lock.releaseLock();
  }
}

/**
 * v1.8.0 — KUNCI SEMPIT untuk simpan otomatis (nilai, deskripsi, data wali, kokurikuler).
 * Persiapan (cek hak akses, membaca tabel master, membuka spreadsheet) dikerjakan SEBELUM antre;
 * kunci hanya dipegang selama baca-ubah-tulis satu baris blok. Guru lain menunggu jauh lebih singkat.
 * Di dalam kunci, memo per-eksekusi dibuang agar status rapor & isi blok dibaca dalam keadaan terbaru.
 */
function kritis_(fn) {
  return denganKunci_(function () {
    _VER_MEMO = {};
    delete _TBL.StatusRapor;
    return fn();
  });
}



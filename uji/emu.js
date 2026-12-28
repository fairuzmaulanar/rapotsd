// Emulator Google Apps Script untuk menguji kode backend di Node.js (tanpa Google).
const vm = require('vm'), crypto = require('crypto'), fs = require('fs'), path = require('path');
/** Kode backend: folder (digabung sesuai URUTAN.txt, seperti Apps Script memuat banyak file) atau satu file .gs. */
function bacaKode(p) {
  p = p || path.join(__dirname, '../backend');
  if (!fs.statSync(p).isDirectory()) return fs.readFileSync(p, 'utf8');
  const urutan = fs.readFileSync(path.join(p, 'URUTAN.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return urutan.map(f => fs.readFileSync(path.join(p, f), 'utf8')).join('\n;\n');
}
function toSigned(buf) { return Array.from(buf).map(b => b > 127 ? b - 256 : b); }
function toBuf(x) { return Array.isArray(x) ? Buffer.from(x.map(b => b & 0xff)) : Buffer.from(String(x), 'utf8'); }

// Statistik untuk uji antrean: panggilan Sheets di dalam/luar kunci
const STAT = { baca: 0, tulis: 0, bacaKunci: 0, tulisKunci: 0, cache: 0, cacheKunci: 0, kunci: false, auditLuarKunci: 0 };
function catatCache() { STAT.cache++; if (STAT.kunci) STAT.cacheKunci++; }
function catat(jenis, sh) { if (STAT._jejak) STAT._jejak.push((STAT.kunci ? '[KUNCI] ' : '[luar]  ') + jenis + ' ' + (sh ? sh.name : '') + ' ' + new Error().stack.split('\n').slice(3, 7).map(x => x.trim().replace(/^at /, '').replace(/ \(.*\)/, '')).join(' < ')); STAT[jenis]++; if (STAT.kunci) STAT[jenis + 'Kunci']++; else if (jenis === 'tulis' && sh && sh.name === 'Audit') STAT.auditLuarKunci++; }
class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { catat('baca', this.sh); const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) { const v = (this.sh.d[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; }
  getDisplayValues() { return this.getValues().map(r => r.map(String)); }
  setValues(v) { catat('tulis', this.sh); if (v.length !== this.nr || v[0].length !== this.nc) throw new Error(`setValues dim ${v.length}x${v[0].length} vs ${this.nr}x${this.nc}`);
    v.forEach((row, i) => row.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x))); return this; }
  setValue(x) { this.sh.set(this.r, this.c, x); return this; }
  clearContent() { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sh.set(this.r + i, this.c + j, ''); return this; }
  setNumberFormat() { return this; } setFontWeight() { return this; } setBackground() { return this; }
  getRow() { return this.r; }
  createTextFinder(t) { const self = this; let whole = false; return { matchEntireCell(b) { whole = b; return this; }, findNext() {
    for (let i = 0; i < self.sh.d.length; i++) { const v = String((self.sh.d[i] || [])[self.c - 1] ?? ''); if (whole ? v === t : v.includes(t)) return new Range(self.sh, i + 1, self.c, 1, 1); } return null; } }; }
}
class Sheet {
  constructor(name) { this.name = name; this.d = []; }
  // Sheets menyimpan "'teks" sebagai teks tanpa apostrof
  set(r, c, x) { while (this.d.length < r) this.d.push([]); const row = this.d[r - 1]; while (row.length < c) row.push(''); if (typeof x === 'string' && x.startsWith("'")) x = x.slice(1); row[c - 1] = x; }
  getName() { return this.name; }
  getLastRow() { catat('baca', this); for (let i = this.d.length - 1; i >= 0; i--) if ((this.d[i] || []).some(v => v !== '' && v !== undefined)) return i + 1; return 0; }
  getLastColumn() { let m = 0; this.d.forEach(r => { for (let j = r.length - 1; j >= 0; j--) if (r[j] !== '') { m = Math.max(m, j + 1); break; } }); return m; }
  getMaxRows() { return Math.max(1000, this.d.length); }
  getRange(a, b, c, d) { if (typeof a === 'string') { if (a === 'A:A') return new Range(this, 1, 1, this.getMaxRows(), 1); throw new Error('range ' + a); } return new Range(this, a, b, c || 1, d || 1); }
  getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  setFrozenRows() {}
}
let SSN = 0; const ALLSS = {};
class SS {
  constructor(name) { this.name = name; this.id = 'ss' + (++SSN); this.sheets = [new Sheet('Sheet1')]; ALLSS[this.id] = this; }
  getId() { return this.id; } getName() { return this.name; } getUrl() { return 'https://docs/' + this.id; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }
  deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  getSheets() { return this.sheets; }
  setSpreadsheetTimeZone() {}
  copy(name) { const c = new SS(name); c.sheets = this.sheets.map(s => { const n = new Sheet(s.name); n.d = JSON.parse(JSON.stringify(s.d)); return n; }); return c; }
}
function makeCtx(st) {
  st = st || {};
  const props = st.props || {}, cache = st.cache || {}, logs = [], triggers = st.triggers || [], mails = [];
  const ctx = {
    console: { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push('WARN ' + a.join(' ')), error: (...a) => logs.push('ERR ' + a.join(' ')) },
    Logger: { log: (m) => logs.push(String(m)) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); },
      setProperties: o => Object.keys(o).forEach(k => props[k] = String(o[k])), deleteProperty: k => { delete props[k]; },
      getProperties: () => Object.assign({}, props) }) },
    CacheService: { getScriptCache: () => ({
      get: k => (catatCache(), k in cache ? cache[k] : null), put: (k, v) => { catatCache(); if (String(v).length > 100000) throw new Error('cache too big'); cache[k] = String(v); },
      getAll: ks => { catatCache(); const o = {}; ks.forEach(k => { if (k in cache) o[k] = cache[k]; }); return o; },
      putAll: m => (catatCache(), Object.assign(cache, m)), remove: k => { catatCache(); delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({
      tryLock: () => { if (ctx._kunciHook) { const h = ctx._kunciHook; ctx._kunciHook = null; h(); } if (ctx._kunciGagal) return false; STAT.kunci = true; return true; },
      waitLock() { STAT.kunci = true; }, releaseLock() { STAT.kunci = false; } }), getUserLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => toSigned(crypto.createHash(alg).update(toBuf(s)).digest()),
      computeHmacSha256Signature: (v, k) => toSigned(crypto.createHmac('sha256', toBuf(k)).update(toBuf(v)).digest()),
      base64Encode: x => toBuf(x).toString('base64'),
      base64EncodeWebSafe: x => toBuf(x).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: s => toSigned(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
      newBlob: b => ({ getDataAsString: () => toBuf(b).toString('utf8') }),
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, tz, f) => new Date(d).toISOString().slice(0, 16).replace('T', ' ')
    },
    SpreadsheetApp: { create: n => new SS(n), openById: id => { if (!ALLSS[id]) throw new Error('not found ' + id); return ALLSS[id]; }, getActiveSpreadsheet: () => null },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => mails.push(m) },
    UrlFetchApp: { fetch: (u, o) => ctx._fetch ? ctx._fetch(u, o) : ({ getResponseCode: () => 200, getContentText: () => '{}' }),
      fetchAll: rs => rs.map(r => ctx._fetch ? ctx._fetch(r.url, r) : ({ getResponseCode: () => 200, getContentText: () => '{}' })) },
    ScriptApp: { WeekDay: { SUNDAY: 'SUNDAY' }, getProjectTriggers: () => triggers.map(t => ({ getHandlerFunction: () => t.fn })),
      newTrigger: fn => { const t = { fn }; const b = { timeBased: () => b, onWeekDay: w => { t.w = w; return b; }, onMonthDay: d => { t.md = d; return b; }, everyDays: d => { t.ed = d; return b; }, everyMinutes: m => { t.em = m; return b; }, atHour: h => { t.h = h; return b; }, create: () => { triggers.push(t); return t; } }; return b; } },
    Session: { getScriptTimeZone: () => 'Asia/Jakarta' },
    Date, Math, JSON
  };
  ctx._props = props; ctx._cache = cache; ctx._logs = logs; ctx._triggers = triggers; ctx._mails = mails; ctx._ALLSS = ALLSS;
  vm.createContext(ctx);
  vm.runInContext(bacaKode(process.env.KODE), ctx, { filename: 'Kode.gs' });
  // permintaan baru = eksekusi baru: hapus memo per-eksekusi
  ctx.req = (action, data, token, sesudah) => {   // sesudah (v1.18.0): bacaan yang dijawab dalam perjalanan yang sama
    vm.runInContext('_TBL = {}; _SH = {}; _SS = null; _VER_MEMO = {}; _PROP_MEMO = null; _AUDIT = []; _NOTIF = []; if (typeof _DALAM_KUNCI !== "undefined") _DALAM_KUNCI = false; if (typeof _GALAT !== "undefined") _GALAT = [];', ctx);
    const out = ctx.doPost({ postData: { contents: JSON.stringify(sesudah ? { action, data, token, sesudah } : { action, data, token }) } });
    return JSON.parse(out.s);
  };
  ctx.run = (code) => { vm.runInContext('_TBL = {}; _SH = {}; _SS = null; _VER_MEMO = {}; _PROP_MEMO = null; _AUDIT = []; if (typeof _DALAM_KUNCI !== "undefined") _DALAM_KUNCI = false; if (typeof _GALAT !== "undefined") _GALAT = [];', ctx); return vm.runInContext(code, ctx); };
  return ctx;
}
module.exports = { makeCtx, STAT, bacaKode };

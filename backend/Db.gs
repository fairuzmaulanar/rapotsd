/* ######################## Db ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Db.gs
 *  Lapisan data Google Sheets:
 *  - Skema sheet (nama & kolom) — sumber kebenaran struktur.
 *  - Tabel kecil dibaca sekali per eksekusi + cache berversi.
 *  - Tabel "blok" (BukuNilai, WaliBlok, Kegiatan) disimpan 1 baris
 *    per rombel/mapel/periode berisi JSON → buka grid = 1 baris.
 *  - Penulisan selalu batch (setValues) — tidak ada appendRow di loop.
 * ============================================================
 */

var SCHEMA = {
  Pengaturan:  ['key', 'value', 'keterangan'],
  Pengguna:    ['id', 'email', 'nama', 'nip', 'peran', 'aktif', 'dibuat_at', 'telp'],
  Periode:     ['id', 'tahun_ajaran', 'semester', 'aktif', 'tempat_rapor', 'tgl_rapor_sts', 'tgl_rapor_sas'],
  Siswa:       ['id', 'nis', 'nisn', 'nama', 'panggilan', 'jk', 'tempat_lahir', 'tanggal_lahir', 'agama',
                'pendidikan_sebelumnya', 'alamat', 'nama_ayah', 'pekerjaan_ayah', 'nama_ibu', 'pekerjaan_ibu',
                'nama_wali', 'pekerjaan_wali', 'alamat_wali', 'telp_ortu', 'status', 'dibuat_at', 'tgl_mutasi', 'ket_mutasi',
                'sekolah_tujuan', 'no_surat_pindah'],
  Rombel:      ['id', 'tahun_ajaran', 'tingkat', 'nama', 'fase', 'wali_id'],
  Anggota:     ['id', 'rombel_id', 'siswa_id', 'no_absen', 'status'],
  Mapel:       ['id', 'nama', 'singkatan', 'kelompok', 'agama', 'urutan', 'aktif', 'tingkat_kelas'],
  MapelRombel: ['id', 'rombel_id', 'mapel_id', 'guru_id', 'kktp', 'bobot_tp', 'bobot_lm', 'bobot_as', 'peserta'],
  Predikat:    ['id', 'urutan', 'nilai_min', 'nilai_max', 'label', 'kalimat_awal'],
  Dimensi:     ['id', 'kode', 'nama', 'urutan', 'deskripsi'],
  Ekskul:      ['id', 'nama', 'wajib', 'pembina', 'jenis'],   // v1.16.0: jenis (Pramuka, Olahraga, Seni Tari, …)
  StatusRapor: ['key', 'rombel_id', 'periode_id', 'jenis', 'status', 'catatan', 'diajukan_by', 'diajukan_at',
                'disetujui_by', 'disetujui_at', 'dikunci_at'],
  BukuNilai:   ['key', 'mr_id', 'periode_id', 'rombel_id', 'terisi', 'dibutuhkan', 'rata', 'remedial',
                'updated_at', 'updated_by', 'lm', 'nilai', 'desk', 'desk2', 'desk3', 'catatan'],
  WaliBlok:    ['key', 'rombel_id', 'periode_id', 'updated_at', 'updated_by', 'data', 'data2', 'data3'],
  Kegiatan:    ['id', 'rombel_id', 'periode_id', 'judul', 'tema', 'deskripsi', 'dimensi_ids', 'updated_at',
                'nilai', 'catatan',
                // v1.15.0: rujukan tema, fase, lingkup ('rombel' = satu kelas oleh wali; 'kelompok' = lintas kelas per fase)
                'tema_id', 'fase', 'lingkup', 'nilai2', 'catatan2', 'catatan3'],
  // v1.15.0: data kokurikuler sekolah (Kokurikuler.gs)
  TemaKoku:     ['id', 'nama', 'deskripsi', 'fase', 'dimensi_ids', 'urutan', 'aktif', 'dibuat_at'],
  KelompokKoku: ['id', 'kegiatan_id', 'periode_id', 'nama', 'koordinator_id', 'anggota_ids', 'updated_at'],
  // v1.16.0: tampilan rapor (TampilanRapor.gs) — kelompok & urutan mapel per tingkat, gambar logo/TTD/stempel
  KelompokMapel: ['id', 'nama', 'urutan'],
  MapelRapor:    ['key', 'tingkat', 'mapel_id', 'kelompok_id', 'urutan'],
  Aset:          ['id', 'jenis', 'mime', 'lebar', 'tinggi', 'ukuran', 'dibuat_at', 'dibuat_oleh',
                  'data', 'data2', 'data3', 'data4', 'data5', 'data6', 'data7', 'data8'],
  Verifikasi:  ['kode', 'siswa_id', 'anggota_id', 'rombel_id', 'periode_id', 'jenis', 'nama', 'kelas',
                'rata', 'hash', 'dibuat_at'],
  TandaTerima: ['waktu', 'siswa_id', 'periode_id', 'jenis', 'catatan'],
  Audit:       ['waktu', 'pengguna', 'aksi', 'entitas', 'kunci', 'detail'],
  // v1.7.0: salinan beku rapor saat disetujui kepala sekolah (1 baris per siswa + 1 baris indeks per kelas)
  RaporTerbit: ['key', 'rombel_id', 'periode_id', 'jenis', 'anggota_id', 'siswa_id', 'kode', 'hash', 'dibuat_at', 'data'],
  // v1.9.0: galat tak terduga di server & browser (diringkas tiap pagi ke email operator, disimpan 30 hari)
  Galat:       ['waktu', 'sumber', 'aksi', 'kode', 'pesan', 'detail', 'pengguna', 'versi'],
  // v1.14.0: antrean pesan WA/email, blast, dan CRM kontak (Pesan.gs)
  AntrianNotif:  ['id', 'kanal', 'tujuan', 'nama', 'subjek', 'pesan', 'event', 'ref_id', 'blast_id', 'kontak_id',
                  'status', 'percobaan', 'respon', 'dibuat_at', 'dikirim_at', 'oleh'],
  BlastWA:       ['id', 'judul', 'pesan', 'kanal', 'sasaran', 'total', 'terkirim', 'gagal', 'ukuran_batch', 'jeda',
                  'status', 'dibuat_oleh', 'dibuat_nama', 'dibuat_at', 'selesai_at'],
  CRM_Kontak:    ['id', 'nama', 'email', 'no_wa', 'segmen', 'sumber', 'ref_id', 'rombel_id', 'tag', 'status_wa', 'cek_wa_at',
                  'opt_out', 'catatan', 'jumlah_pesan', 'terakhir_dihubungi', 'info', 'dibuat_at', 'diperbarui_at'],
  CRM_Interaksi: ['id', 'kontak_id', 'kanal', 'arah', 'ringkasan', 'ref_id', 'oleh', 'tanggal']
};
/** Sheet yang dibuat otomatis bila belum ada (pemasang lupa menjalankan setupAppEnvironment() ulang). */
var SHEET_OTOMATIS = ['RaporTerbit', 'Galat', 'AntrianNotif', 'BlastWA', 'CRM_Kontak', 'CRM_Interaksi', 'TemaKoku', 'KelompokKoku',
  'KelompokMapel', 'MapelRapor', 'Aset'];

/** Tabel kecil yang di-cache utuh (dibaca sering, ditulis jarang). */
var TABEL_CACHE = ['Pengaturan', 'Pengguna', 'Periode', 'Siswa', 'Rombel', 'Anggota', 'Mapel',
                   'MapelRombel', 'Predikat', 'Dimensi', 'Ekskul', 'StatusRapor', 'TemaKoku', 'KelompokKoku', 'KelompokMapel', 'MapelRapor'];

/** Kolom yang selalu disimpan sebagai teks (agar nol di depan NISN/NIP tidak hilang). */
var KOLOM_TEKS = { fase: 1, nis: 1, nisn: 1, nip: 1, telp_ortu: 1, telp: 1, no_wa: 1, tujuan: 1, kode: 1, key: 1, id: 1, tingkat_kelas: 1, no_surat_pindah: 1 };

var _SS = null;
var _SH = {};
var _TBL = {};

function ss_() {
  if (_SS) return _SS;
  var id = prop_('SPREADSHEET_ID');
  if (!id) throw Gagal('Aplikasi belum di-setup. Jalankan fungsi setupAppEnvironment() di editor Apps Script.', 'SETUP');
  _SS = SpreadsheetApp.openById(id);
  return _SS;
}

function sh_(name) {
  if (_SH[name]) return _SH[name];
  var sh = ss_().getSheetByName(name);
  if (!sh && SHEET_OTOMATIS.indexOf(name) > -1) {
    // sheet baru (v1.7.0 RaporTerbit, v1.9.0 Galat) dibuat otomatis bila pemasang lupa menjalankan setupAppEnvironment() ulang
    sh = ss_().insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold').setBackground('#eaedff');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), SCHEMA[name].length).setNumberFormat('@');
  }
  if (!sh) throw Gagal('Sheet "' + name + '" tidak ditemukan. Jalankan setupAppEnvironment() lagi.', 'SETUP');
  _SH[name] = sh;
  return sh;
}

function headers_(name) { return SCHEMA[name]; }

/** Ubah nilai sel menjadi nilai JSON yang aman (tanggal → ISO). */
function sel_(v) {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string' && v.charAt(0) === "'" && POLA_RUMUS.test(v.slice(1))) return v.slice(1);   // lihat amanSel_
  return v;
}

/* ---------- Anti injeksi rumus (formula injection) ----------
   Teks dari pengguna yang diawali = + - @ bisa dijalankan Google Sheets sebagai RUMUS (mis. =IMPORTXML(...)
   yang mengirim isi spreadsheet ke server luar saat dibuka). Setiap teks seperti itu diberi awalan ' (penanda
   "ini teks") sebelum ditulis, dan awalan itu dibuang lagi saat dibaca (sel_), sehingga data tetap sama. */
var POLA_RUMUS = /^[=+\-@\t\r]/;
function amanSel_(v) { return typeof v === 'string' && POLA_RUMUS.test(v) ? "'" + v : v; }
function amanBaris_(rows) { return rows.map(function (r) { return r.map(amanSel_); }); }

/** Baca seluruh tabel sebagai array objek (dengan nomor baris _r). */
function bacaTabel_(name) {
  if (_TBL[name]) return _TBL[name];
  var cacheKey = null;
  if (TABEL_CACHE.indexOf(name) > -1) {
    cacheKey = 't_' + name + '_' + ver_('t_' + name) + '_' + SCHEMA[name].length;   // v1.11.0: cache versi lama (kolom lebih sedikit) tidak dipakai
    var hit = CacheX.get(cacheKey);
    if (hit) { _TBL[name] = hit; return hit; }
  }
  var sh = sh_(name), h = headers_(name);
  var last = sh.getLastRow();
  var rows = [];
  if (last > 1) {
    var v = sh.getRange(2, 1, last - 1, h.length).getValues();
    for (var i = 0; i < v.length; i++) {
      var r = v[i];
      if (r[0] === '' || r[0] === null) continue;
      var o = { _r: i + 2 };
      for (var j = 0; j < h.length; j++) o[h[j]] = sel_(r[j]);
      rows.push(o);
    }
  }
  _TBL[name] = rows;
  if (cacheKey) CacheX.put(cacheKey, rows);
  return rows;
}

function invalidasi_(name) {
  delete _TBL[name];
  if (TABEL_CACHE.indexOf(name) > -1) bump_('t_' + name);
}

function cariId_(name, id) {
  var rows = bacaTabel_(name);
  for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === String(id)) return rows[i];
  return null;
}

function petaId_(name) {
  var m = {};
  bacaTabel_(name).forEach(function (r) { m[r.id] = r; });
  return m;
}

function keBaris_(name, obj) {
  var h = headers_(name);
  var row = h.map(function (k) {
    var v = obj[k];
    if (v === undefined || v === null) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    if (KOLOM_TEKS[k] && v !== '') return String(v);
    return v;
  });
  pecahKolom_(name, h, row);
  return row;
}

/* ---------- v1.8.0: kolom lanjutan ----------
   Satu sel Google Sheets maksimal 50.000 karakter. Deskripsi manual sekelas (BukuNilai.desk) dan data wali
   (WaliBlok.data: catatan, ekskul, absensi) bisa melewati batas itu. Teks JSON yang panjang dipecah ke kolom
   lanjutan (desk2, desk3 / data2, data3) dan digabung lagi saat dibaca. */
var KOLOM_LANJUTAN = { BukuNilai: { desk: ['desk2', 'desk3'] }, WaliBlok: { data: ['data2', 'data3'] },
  // v1.15.0: kegiatan lintas kelas bisa berisi capaian & catatan ratusan siswa
  Kegiatan: { nilai: ['nilai2'], catatan: ['catatan2', 'catatan3'] },
  // v1.16.0: gambar (data URL) logo/TTD/stempel, sampai ±350 ribu karakter
  Aset: { data: ['data2', 'data3', 'data4', 'data5', 'data6', 'data7', 'data8'] } };
var BATAS_SEL = 45000;

function pecahKolom_(name, h, row) {
  var cfg = KOLOM_LANJUTAN[name];
  if (!cfg) return;
  Object.keys(cfg).forEach(function (utama) {
    var iu = h.indexOf(utama), lanjut = cfg[utama];
    lanjut.forEach(function (k) { row[h.indexOf(k)] = ''; });
    var sisa = String(row[iu] || '');
    if (sisa.length <= BATAS_SEL) return;
    var bagian = [];
    while (sisa.length) {
      var n = Math.min(BATAS_SEL, sisa.length);
      var kode = sisa.charCodeAt(n - 1);
      if (n < sisa.length && kode >= 0xD800 && kode <= 0xDBFF) n--;   // jangan memotong di tengah emoji
      bagian.push(sisa.slice(0, n));
      sisa = sisa.slice(n);
    }
    if (bagian.length > lanjut.length + 1) {
      throw Gagal('Data terlalu besar untuk disimpan (' + utama + ', ' + Math.round(bagian.join('').length / 1000) + ' ribu karakter). Persingkat deskripsi atau catatan.', 'TERLALU_BESAR');
    }
    row[iu] = bagian[0];
    for (var i = 1; i < bagian.length; i++) row[h.indexOf(lanjut[i - 1])] = bagian[i];
  });
}

function gabungKolom_(name, o) {
  var cfg = KOLOM_LANJUTAN[name];
  if (!cfg) return o;
  Object.keys(cfg).forEach(function (utama) {
    var s = o[utama] === undefined || o[utama] === null ? '' : String(o[utama]);
    cfg[utama].forEach(function (k) { if (o[k] !== undefined && o[k] !== null) s += String(o[k]); delete o[k]; });
    o[utama] = s;
  });
  return o;
}

/**
 * Format seluruh kolom sebagai Teks biasa (@) agar Sheets tidak mengubah
 * NISN "0123..." menjadi angka atau "2015-01-10" menjadi tanggal (geser zona waktu).
 * Kode selalu mengonversi angka secara eksplisit saat membaca.
 */
function formatTeks_(name) {
  var sh = sh_(name), h = headers_(name);
  sh.getRange(1, 1, sh.getMaxRows(), Math.max(h.length, sh.getLastColumn())).setNumberFormat('@');
}

/**
 * Upsert banyak baris sekaligus berdasarkan kolom kunci.
 * - Baris yang berubah ditulis sebagai satu blok kontigu (min..max).
 * - Baris baru ditambahkan dalam satu setValues.
 * patchFields: bila diisi, hanya kolom tersebut yang ditimpa pada baris lama.
 */
function upsert_(name, keyCol, items, patchFields) {
  if (!items || !items.length) return { inserted: 0, updated: 0 };
  var sh = sh_(name), h = headers_(name), ki = h.indexOf(keyCol);
  var last = sh.getLastRow();
  var data = last > 1 ? sh.getRange(2, 1, last - 1, h.length).getValues() : [];
  var index = {};
  for (var i = 0; i < data.length; i++) if (data[i][ki] !== '') index[String(data[i][ki])] = i;

  var min = Infinity, max = -1, baru = [], res = { inserted: 0, updated: 0 };
  items.forEach(function (it) {
    var k = String(it[keyCol]);
    if (index[k] !== undefined) {
      var row = data[index[k]];
      var fields = patchFields || Object.keys(it);
      fields.forEach(function (f) {
        var c = h.indexOf(f);
        if (c < 0 || it[f] === undefined) return;
        var v = it[f];
        row[c] = (v !== null && typeof v === 'object') ? JSON.stringify(v) : (v === null ? '' : (KOLOM_TEKS[f] ? String(v) : v));
      });
      min = Math.min(min, index[k]);
      max = Math.max(max, index[k]);
      res.updated++;
    } else {
      baru.push(keBaris_(name, it));
      index[k] = data.length + baru.length - 1;
      res.inserted++;
    }
  });
  if (max > -1) sh.getRange(min + 2, 1, max - min + 1, h.length).setValues(amanBaris_(data.slice(min, max + 1)));
  if (baru.length) sh.getRange(last + 1, 1, baru.length, h.length).setNumberFormat('@').setValues(amanBaris_(baru));
  invalidasi_(name);
  return res;
}

/** Tambah banyak baris (tanpa cek kunci). */
function tambah_(name, items) {
  if (!items || !items.length) return;
  var sh = sh_(name), h = headers_(name);
  var rows = items.map(function (it) { return keBaris_(name, it); });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, h.length).setNumberFormat('@').setValues(amanBaris_(rows));
  invalidasi_(name);
}

/** Hapus baris berdasarkan id (tulis ulang blok sisa — dipakai jarang, tabel kecil). */
function hapusWhere_(name, pred) {
  var sh = sh_(name), h = headers_(name), last = sh.getLastRow();
  if (last < 2) return 0;
  var data = sh.getRange(2, 1, last - 1, h.length).getValues();
  var sisa = [], n = 0;
  data.forEach(function (r) {
    var o = {};
    h.forEach(function (k, i) { o[k] = r[i]; });
    if (r[0] !== '' && pred(o)) n++; else sisa.push(r);
  });
  if (!n) return 0;
  sh.getRange(2, 1, last - 1, h.length).clearContent();
  if (sisa.length) sh.getRange(2, 1, sisa.length, h.length).setValues(amanBaris_(sisa));
  invalidasi_(name);
  return n;
}

/* ============================================================
 *  TABEL BLOK — 1 baris per kunci, isi JSON, + cache per kunci.
 * ============================================================ */
var BLOK_JSON = { BukuNilai: ['lm', 'nilai', 'desk', 'catatan'], WaliBlok: ['data'], Kegiatan: ['nilai', 'catatan'], RaporTerbit: ['data'] };

/** Indeks kunci → nomor baris (dibaca dari kolom kunci saja). */
function indeksBlok_(name) {
  var ck = 'ix_' + name + '_' + ver_('ix_' + name);
  var hit = CacheX.get(ck);
  if (hit) return hit;
  var sh = sh_(name), last = sh.getLastRow(), m = {};
  if (last > 1) {
    var v = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < v.length; i++) if (v[i][0] !== '') m[String(v[i][0])] = i + 2;
  }
  CacheX.put(ck, m);
  return m;
}

function blokDariBaris_(name, r) {
  var h = headers_(name), o = {};
  h.forEach(function (k, i) { o[k] = sel_(r[i]); });
  gabungKolom_(name, o);
  (BLOK_JSON[name] || []).forEach(function (k) { o[k] = parseJson_(o[k], null); });
  return o;
}

/** Ambil banyak blok sekaligus (cache dulu, sisanya dari sheet). */
function bacaBlok_(name, keys) {
  var out = {}, kurang = [];
  if (!keys.length) return out;
  var ver = ver_('b_' + name);
  var ckeys = keys.map(function (k) { return 'b_' + name + '_' + ver + '_' + k; });
  var hit = CacheX.banyak(ckeys);   // v1.18.0: satu panggilan untuk semua mapel sekelas
  keys.forEach(function (k, i) {
    var v = hit[ckeys[i]];
    if (v) out[k] = v; else kurang.push(k);
  });
  if (!kurang.length) return out;
  var ix = indeksBlok_(name), sh = sh_(name), h = headers_(name);
  var baris = kurang.map(function (k) { return ix[k]; }).filter(Boolean);
  if (baris.length) {
    var mn = Math.min.apply(null, baris), mx = Math.max.apply(null, baris);
    var blok;
    if (mx - mn < 400) {
      blok = sh.getRange(mn, 1, mx - mn + 1, h.length).getValues();
      kurang.forEach(function (k) {
        if (!ix[k]) return;
        var o = blokDariBaris_(name, blok[ix[k] - mn]);
        out[k] = o;
        CacheX.put('b_' + name + '_' + ver + '_' + k, o);
      });
    } else {
      kurang.forEach(function (k) {
        if (!ix[k]) return;
        var o = blokDariBaris_(name, sh.getRange(ix[k], 1, 1, h.length).getValues()[0]);
        out[k] = o;
        CacheX.put('b_' + name + '_' + ver + '_' + k, o);
      });
    }
  }
  return out;
}

/** Tulis satu blok (insert/update) dan perbarui cache-nya. */
function tulisBlok_(name, obj) {
  var h = headers_(name), sh = sh_(name), ix = indeksBlok_(name);
  var k = String(obj[h[0]]);
  var row = keBaris_(name, obj);
  row.forEach(function (v, i) {
    if (typeof v === 'string' && v.length > 49000) {
      throw Gagal('Data terlalu besar untuk satu sel (' + h[i] + '). Kurangi panjang deskripsi/catatan.', 'TERLALU_BESAR');
    }
  });
  var adaLanjutan = false;
  if (KOLOM_LANJUTAN[name]) Object.keys(KOLOM_LANJUTAN[name]).forEach(function (u) {
    KOLOM_LANJUTAN[name][u].forEach(function (c) { if (row[h.indexOf(c)] !== '') adaLanjutan = true; });
  });
  if (adaLanjutan) pastikanHeader_(name);
  if (ix[k]) {
    var rg = sh.getRange(ix[k], 1, 1, h.length);
    if (adaLanjutan) rg.setNumberFormat('@');   // potongan JSON jangan sampai dibaca Sheets sebagai angka/tanggal
    rg.setValues(amanBaris_([row]));
  } else {
    var r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, h.length).setNumberFormat('@').setValues(amanBaris_([row]));
    bump_('ix_' + name);
  }
  bump_('rk_' + name);
  // perbarui cache blok tanpa membaca ulang sheet
  var o = {};
  h.forEach(function (key) { o[key] = obj[key] === undefined ? '' : obj[key]; });
  if (KOLOM_LANJUTAN[name]) Object.keys(KOLOM_LANJUTAN[name]).forEach(function (u) { KOLOM_LANJUTAN[name][u].forEach(function (k) { delete o[k]; }); });
  CacheX.put('b_' + name + '_' + ver_('b_' + name) + '_' + k, o);
  return o;
}

/** Database lama (sebelum setupAppEnvironment ulang): beri nama kolom baru di baris judul. Jarang dipanggil. */
function pastikanHeader_(name) {
  var sh = sh_(name), h = headers_(name);
  var ada = sh.getRange(1, 1, 1, h.length).getValues()[0];
  if (ada.join('|') === h.join('|')) return;
  h.forEach(function (k, i) { if (!ada[i]) sh.getRange(1, i + 1).setValue(k).setFontWeight('bold').setBackground('#eaedff'); });
}

/**
 * Tulis banyak blok sekaligus (v1.7.0, dipakai salinan beku rapor).
 * Baris baru ditambahkan dengan SATU setValues; baris lama (persetujuan ulang setelah revisi) ditimpa per baris.
 */
function tulisBanyakBlok_(name, objs) {
  if (!objs.length) return;
  var h = headers_(name), sh = sh_(name), ix = indeksBlok_(name), baru = [];
  var ver = ver_('b_' + name);
  objs.forEach(function (obj) {
    var k = String(obj[h[0]]);
    var row = keBaris_(name, obj);
    row.forEach(function (v, i) {
      if (typeof v === 'string' && v.length > 49000) throw Gagal('Data terlalu besar untuk satu sel (' + h[i] + ').', 'TERLALU_BESAR');
    });
    if (ix[k]) sh.getRange(ix[k], 1, 1, h.length).setValues(amanBaris_([row]));
    else baru.push(row);
    var o = {};
    h.forEach(function (key) { o[key] = obj[key] === undefined ? '' : obj[key]; });
    CacheX.put('b_' + name + '_' + ver + '_' + k, o);
  });
  if (baru.length) {
    sh.getRange(sh.getLastRow() + 1, 1, baru.length, h.length).setNumberFormat('@').setValues(amanBaris_(baru));
    bump_('ix_' + name);
  }
  bump_('rk_' + name);
}

/** Baca kolom ringkas (tanpa kolom JSON) dari seluruh tabel blok — untuk dasbor progres. */
function ringkasBlok_(name, nKolom) {
  var ck = 'rk_' + name + '_' + nKolom + '_' + ver_('rk_' + name);
  var hit = CacheX.get(ck);
  if (hit) return hit;
  var sh = sh_(name), h = headers_(name), last = sh.getLastRow(), out = [];
  if (last > 1) {
    var v = sh.getRange(2, 1, last - 1, nKolom).getValues();
    v.forEach(function (r) {
      if (r[0] === '') return;
      var o = {};
      for (var i = 0; i < nKolom; i++) o[h[i]] = sel_(r[i]);
      out.push(o);
    });
  }
  CacheX.put(ck, out, 600);
  return out;
}

/* ---------- Pengaturan (key-value) ---------- */
function pengaturan_() {
  var m = {};
  bacaTabel_('Pengaturan').forEach(function (r) { m[r.key] = r.value; });
  return m;
}

/* ---------- Audit log ---------- */
var _AUDIT = [];
function audit_(user, aksi, entitas, kunci, detail) {
  _AUDIT.push({
    waktu: nowIso_(),
    pengguna: user ? (user.n || user.u || user.s || '-') + (user.u ? ' (' + user.u + ')' : '') : '-',
    aksi: aksi, entitas: entitas || '', kunci: kunci || '',
    detail: detail ? JSON.stringify(redaksi_(detail)).slice(0, 2000) : ''
  });
}
function tulisAudit_() {
  if (_AUDIT.length) { var isi = _AUDIT; _AUDIT = []; tambah_('Audit', isi); }
  if (_GALAT.length) { var gl = _GALAT; _GALAT = []; tambah_('Galat', gl); }   // v1.9.0
}
/** Tulis sisa catatan audit. Baris baru ditambahkan di bawah kunci agar dua permintaan tidak menulis ke baris yang sama. */
function flushAudit_() {
  if (!_AUDIT.length && !_GALAT.length) return;
  try { denganKunci_(function () {}, _AUDIT.length ? 20000 : 8000); }   // denganKunci_ menulis audit & galat sebelum melepas kunci
  catch (e) {
    console.error('Audit/galat tertunda tidak tertulis (server sibuk): ' + JSON.stringify(_AUDIT.concat(_GALAT)).slice(0, 3000));
    _AUDIT = []; _GALAT = [];
  }
}



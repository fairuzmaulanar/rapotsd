/* ######################## Migrasi ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Migrasi.gs
 *  Impor data dari spreadsheet LAMA (misal file rapor Excel
 *  .xlsm yang sudah dibuka sebagai Google Sheets, atau ekspor
 *  Dapodik). Prinsip:
 *   - Spreadsheet sumber HANYA dibaca, tidak pernah ditulis.
 *   - Pencocokan berbasis NAMA HEADER, bukan posisi kolom.
 *   - Idempoten: impor ulang tidak membuat siswa ganda (kunci NISN/NIS).
 *   - Pindai (dry-run) dulu sebelum menulis.
 * ============================================================
 */

/* ---------- Izin migrasi (anti "confused deputy") ----------
   Server berjalan sebagai akun Google pemilik, sehingga ia bisa membuka SEMUA spreadsheet milik akun itu.
   Agar akun operator aplikasi tidak bisa membaca spreadsheet lain di Drive pemilik lewat fitur migrasi,
   migrasi hanya terbuka 2 jam setelah PEMILIK menjalankan izinkanMigrasi() di editor Apps Script. */
function izinkanMigrasi() {
  setProp_('MIGRASI_SAMPAI', String(Date.now() + 2 * 3600e3));
  Logger.log('✅ Migrasi diizinkan selama 2 jam (sampai ' + new Date(Date.now() + 2 * 3600e3).toLocaleString('id-ID') + ').');
}
function cekIzinMigrasi_() {
  if (Number(prop_('MIGRASI_SAMPAI') || 0) > Date.now()) return;
  throw Gagal('Demi keamanan, migrasi dikunci. Pemilik akun Google sekolah perlu membuka editor Apps Script dan menjalankan fungsi izinkanMigrasi (berlaku 2 jam).', 'AKSES');
}

function bukaSumber_(idOrUrl) {
  var m = String(idOrUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/);
  var id = m ? m[1] : String(idOrUrl || '').trim();
  if (!id) throw Gagal('Tempel URL atau ID spreadsheet lama.', 'VALIDASI');
  if (id === prop_('SPREADSHEET_ID')) throw Gagal('Itu spreadsheet database aplikasi ini. Masukkan spreadsheet LAMA.', 'VALIDASI');
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw Gagal('Spreadsheet tidak bisa dibuka. Pastikan ID benar dan berada di akun Google yang sama dengan pemilik Apps Script.', 'AKSES'); }
}

function normHeader_(s) {
  return String(s || '').toLowerCase().replace(/[\s\/\.\-_:]+/g, ' ').trim();
}

/** Pemetaan label header → kolom Siswa. Dicek berurutan, label gabungan (grup + sub) didukung. */
var PETA_HEADER_SISWA = [
  [/^nisn$/, 'nisn'], [/^nis$|^no induk/, 'nis'],
  [/^nama (peserta didik|siswa)$|^nama$|^nama lengkap/, 'nama'],
  [/panggilan/, 'panggilan'],
  [/^(jenis kelamin|jk|l p)$/, 'jk'],
  [/tempat tanggal lahir|tempat tgl lahir|^ttl$/, 'ttl'],
  [/^tempat lahir/, 'tempat_lahir'], [/^tanggal lahir|^tgl lahir/, 'tanggal_lahir'],
  [/^agama/, 'agama'],
  [/pendidikan sebelumnya|asal sekolah/, 'pendidikan_sebelumnya'],
  [/alamat peserta didik|^alamat( siswa)?$/, 'alamat'],
  [/nama orang tua ayah|^nama ayah|^ayah$/, 'nama_ayah'],
  [/nama orang tua ibu|^nama ibu|^ibu$/, 'nama_ibu'],
  [/pekerjaan orang tua ayah|pekerjaan ayah/, 'pekerjaan_ayah'],
  [/pekerjaan orang tua ibu|pekerjaan ibu/, 'pekerjaan_ibu'],
  [/wali peserta didik nama|^nama wali/, 'nama_wali'],
  [/wali peserta didik pekerjaan|pekerjaan wali/, 'pekerjaan_wali'],
  [/wali peserta didik alamat|alamat wali/, 'alamat_wali'],
  [/telp|hp|whatsapp|no wa/, 'telp_ortu']
];

/** Cari baris header siswa (berisi "nama" dan "nisn"/"nis") di sebuah sheet; dukung header 2 tingkat. */
function deteksiTabelSiswa_(sh) {
  var last = Math.min(sh.getLastRow(), 400), lastC = Math.min(sh.getLastColumn(), 60);
  if (last < 2 || lastC < 2) return null;
  var v = sh.getRange(1, 1, last, lastC).getDisplayValues();
  for (var r = 0; r < Math.min(v.length, 30); r++) {
    var row = v[r].map(normHeader_);
    var iNama = row.findIndex(function (x) { return /^nama( peserta didik| siswa| lengkap)?$/.test(x); });
    var iNisn = row.findIndex(function (x) { return x === 'nisn' || x === 'nis'; });
    if (iNama < 0 || iNisn < 0) continue;
    // label grup dari baris di atasnya (sel gabungan → isi ke kanan)
    var grup = [], g = '';
    if (r > 0) v[r - 1].forEach(function (x, i) { if (normHeader_(x)) g = normHeader_(x); grup[i] = g; });
    var kolom = {};
    row.forEach(function (label, i) {
      if (!label) return;
      var kandidat = [label, (grup[i] ? grup[i] + ' ' + label : label)];
      for (var p = 0; p < PETA_HEADER_SISWA.length; p++) {
        var pola = PETA_HEADER_SISWA[p];
        if ((pola[0].test(kandidat[1]) || pola[0].test(kandidat[0])) && kolom[pola[1]] === undefined) { kolom[pola[1]] = i; break; }
      }
    });
    if (kolom.nama === undefined) continue;
    var data = [];
    for (var k = r + 1; k < v.length; k++) {
      var nama = str_(v[k][kolom.nama]);
      if (!nama || /^#|^0$|^-$/.test(nama)) continue;
      var o = {};
      Object.keys(kolom).forEach(function (f) { o[f] = str_(v[k][kolom[f]]); });
      if (o.ttl && !o.tempat_lahir) {
        var parts = o.ttl.split(',');
        o.tempat_lahir = str_(parts[0]);
        o.tanggal_lahir = str_(parts.slice(1).join(','));
      }
      delete o.ttl;
      data.push(o);
    }
    return { sheet: sh.getName(), barisHeader: r + 1, kolom: Object.keys(kolom), data: data };
  }
  return null;
}

/** Ambil profil sekolah dari sheet bergaya "label : nilai". */
var PETA_PROFIL = [
  [/^nama sekolah/, 'nama_sekolah'], [/^nama instansi|^yayasan/, 'yayasan'], [/^npsn/, 'npsn'],
  [/nss/, 'nss'], [/^alamat/, 'alamat'], [/^desa|kelurahan/, 'desa'], [/^kecamatan/, 'kecamatan'],
  [/^kota|kabupaten/, 'kota'], [/^provinsi/, 'provinsi'], [/kode pos/, 'kode_pos'], [/^telp|^telepon/, 'telepon'],
  [/^kepala sekolah/, 'kepala_sekolah'], [/^website/, 'website'], [/^e ?mail/, 'email']
];

function deteksiProfil_(ss) {
  var hasil = {};
  ss.getSheets().forEach(function (sh) {
    if (!/profil|sekolah|identitas sekolah/i.test(sh.getName())) return;
    var v = sh.getRange(1, 1, Math.min(sh.getLastRow(), 80), Math.min(sh.getLastColumn(), 20)).getDisplayValues();
    v.forEach(function (row) {
      for (var i = 0; i < row.length; i++) {
        var lab = normHeader_(row[i]);
        if (!lab) continue;
        var nilai = '';
        for (var j = i + 1; j < row.length; j++) { var x = str_(row[j]); if (x && x !== ':') { nilai = x; break; } }
        if (!nilai) continue;
        for (var p = 0; p < PETA_PROFIL.length; p++) {
          if (PETA_PROFIL[p][0].test(lab) && !hasil[PETA_PROFIL[p][1]]) { hasil[PETA_PROFIL[p][1]] = nilai.replace(/^:\s*/, ''); break; }
        }
        break;
      }
    });
  });
  return hasil;
}

function apiMigrasiPindai_(d) {
  cekIzinMigrasi_();
  var ss = bukaSumber_(d.sumber);
  var tabel = null;
  var urut = ss.getSheets().slice().sort(function (a, b) {
    var sa = /siswa|peserta|identitas/i.test(a.getName()) ? 0 : 1, sb = /siswa|peserta|identitas/i.test(b.getName()) ? 0 : 1;
    return sa - sb;
  });
  for (var i = 0; i < urut.length && !tabel; i++) {
    if (/identitas siswa|siswa|peserta/i.test(urut[i].getName()) || i < 8) tabel = deteksiTabelSiswa_(urut[i]);
  }
  var profil = deteksiProfil_(ss);
  return {
    judul: ss.getName(),
    sheets: ss.getSheets().map(function (s) { return s.getName(); }).slice(0, 80),
    profil: profil,
    siswa: tabel ? { sheet: tabel.sheet, barisHeader: tabel.barisHeader, kolom: tabel.kolom, jumlah: tabel.data.length,
      contoh: tabel.data.slice(0, 3).map(function (r) { return { nama: r.nama, nisn: r.nisn ? samarkan_(r.nisn) : '', jk: r.jk, agama: r.agama }; }) } : null
  };
}

function apiMigrasiJalankan_(d, user) {
  cekIzinMigrasi_();
  var ss = bukaSumber_(d.sumber);
  var hasil = { profil: null, siswa: null, dryRun: !!d.dryRun };
  if (d.profil) {
    var prof = deteksiProfil_(ss), ada = pengaturan_(), items = [];
    Object.keys(prof).forEach(function (k) {
      if (d.timpaProfil || !str_(ada[k]) || ada[k] === 'SD Contoh') items.push({ key: k, value: prof[k] });
    });
    if (!d.dryRun && items.length) upsert_('Pengaturan', 'key', items, ['value']);
    hasil.profil = { diperbarui: items.map(function (x) { return x.key; }) };
  }
  if (d.siswa) {
    var tabel = null;
    ss.getSheets().some(function (sh) { tabel = deteksiTabelSiswa_(sh); return !!tabel && tabel.data.length > 0; });
    if (!tabel) throw Gagal('Tabel siswa tidak ditemukan di spreadsheet lama (butuh kolom "Nama" dan "NISN"/"NIS").', 'DATA');
    hasil.siswa = apiImportSiswa_({ rows: tabel.data, rombel_id: d.rombel_id || '', dryRun: !!d.dryRun }, user);
    hasil.siswa.sumberSheet = tabel.sheet;
  }
  if (!d.dryRun) audit_(user, 'MIGRASI', 'Siswa', d.rombel_id || '', { profil: !!d.profil, siswa: hasil.siswa ? hasil.siswa.inserted : 0 });
  return hasil;
}



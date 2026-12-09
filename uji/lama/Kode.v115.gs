/**
 * ============================================================
 *  RAPORKILAT SD v1.15.0 — BACKEND (Google Apps Script REST API)
 *  Satu file berisi seluruh modul: Setup, Inti, Db, Hitung,
 *  Master, Nilai, Rapor, Kokurikuler, Migrasi, Notif, Arsip,
 *  Pesan (WA/CRM), Superadmin, Dummy, Kode (pintu masuk
 *  doGet/doPost).
 *
 *  CARA PAKAI: tempel seluruh isi file ini ke Kode.gs di editor
 *  Apps Script, tempel appsscript.json, lalu jalankan
 *  setupAppEnvironment(). Lihat PANDUAN-INSTALASI.md.
 *
 *  KEAMANAN: tidak ada sandi/token di file ini. Semua rahasia
 *  (termasuk token Fonnte) disimpan di Script Properties.
 * ============================================================
 */

// ==================== Setup.gs ====================
/**
 * ============================================================
 *  RAPORKILAT SD — BACKEND (Google Apps Script REST API)
 *  Satu file berisi seluruh modul: Setup, Inti, Db, Hitung,
 *  Master, Nilai, Rapor, Migrasi, Kode (pintu masuk doGet/doPost).
 *
 *  CARA PAKAI: tempel seluruh isi file ini ke Kode.gs di editor
 *  Apps Script, tempel appsscript.json, lalu jalankan
 *  setupAppEnvironment(). Lihat PANDUAN-INSTALASI.md.
 *
 *  KEAMANAN: tidak ada sandi/token di file ini. Semua rahasia
 *  dibuat otomatis dan disimpan di Script Properties.
 * ============================================================
 */


/* ######################## Setup ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Setup.gs
 *  Jalankan dari editor Apps Script (bukan dari web):
 *   1) setupAppEnvironment()  → membuat database & akun operator
 *   2) (opsional) isiDataDemo() → data contoh kecil untuk mencoba
 *      atau isiDataDummy() (Dummy.gs) → data contoh LENGKAP yang tampak nyata untuk demo
 *  Fungsi aman dijalankan berulang (idempoten): tidak menimpa
 *  data atau rahasia yang sudah ada.
 * ============================================================
 */

/** Isi email operator pertama SEBELUM menjalankan setup (boleh dikosongkan). */
var EMAIL_OPERATOR_AWAL = '';

var DIMENSI_PL8D = [
  ['D1', 'Keimanan dan Ketakwaan terhadap Tuhan YME'],
  ['D2', 'Kewargaan'],
  ['D3', 'Penalaran Kritis'],
  ['D4', 'Kreativitas'],
  ['D5', 'Kolaborasi'],
  ['D6', 'Kemandirian'],
  ['D7', 'Kesehatan'],
  ['D8', 'Komunikasi']
];

var MAPEL_SD = [
  // [nama, singkatan, kelompok, agama, urutan, aktif, tingkat_kelas (kosong = semua tingkat)]
  ['Pendidikan Agama Islam dan Budi Pekerti', 'PAI', 'agama', 'Islam', 1, true],
  ['Pendidikan Agama Kristen dan Budi Pekerti', 'PAK', 'agama', 'Kristen', 1, true],
  ['Pendidikan Agama Katolik dan Budi Pekerti', 'PAKat', 'agama', 'Katolik', 1, true],
  ['Pendidikan Agama Hindu dan Budi Pekerti', 'PAH', 'agama', 'Hindu', 1, true],
  ['Pendidikan Agama Buddha dan Budi Pekerti', 'PAB', 'agama', 'Buddha', 1, true],
  ['Pendidikan Agama Khonghucu dan Budi Pekerti', 'PAKh', 'agama', 'Konghucu', 1, true],
  ['Pendidikan Pancasila', 'PP', 'umum', '', 2, true],
  ['Bahasa Indonesia', 'BIND', 'umum', '', 3, true],
  ['Matematika', 'MTK', 'umum', '', 4, true],
  ['Ilmu Pengetahuan Alam dan Sosial', 'IPAS', 'umum', '', 5, true],
  ['Pendidikan Jasmani, Olahraga, dan Kesehatan', 'PJOK', 'umum', '', 6, true],
  ['Seni Rupa', 'SR', 'seni', '', 7, true],
  ['Seni Musik', 'SM', 'seni', '', 7, false],
  ['Seni Tari', 'STA', 'seni', '', 7, false],
  ['Seni Teater', 'STE', 'seni', '', 7, false],
  ['Bahasa Inggris', 'BING', 'umum', '', 8, true],
  ['Koding dan Kecerdasan Artifisial', 'KKA', 'umum', '', 9, false, '5,6'],
  ['Muatan Lokal (Bahasa Daerah)', 'MULOK', 'mulok', '', 10, false]
];

var PENGATURAN_AWAL = {
  nama_sekolah: ['SD Contoh', 'Nama sekolah di kop rapor'],
  npsn: ['', 'NPSN'], nss: ['', 'NSS'], yayasan: ['', 'Nama yayasan (sekolah swasta)'],
  alamat: ['', 'Alamat jalan'], desa: ['', 'Desa/Kelurahan'], kecamatan: ['', 'Kecamatan'],
  kota: ['', 'Kabupaten/Kota'], provinsi: ['', 'Provinsi'], kode_pos: ['', 'Kode pos'],
  telepon: ['', 'Telepon'], email: ['', 'Email sekolah'], website: ['', 'Website'],
  kepala_sekolah: ['', 'Nama kepala sekolah'], nip_kepsek: ['', 'NIP kepala sekolah'],
  pemda: ['PEMERINTAH KABUPATEN/KOTA', 'Baris 1 kop'], dinas: ['DINAS PENDIDIKAN', 'Baris 2 kop'],
  logo_url: ['', 'URL logo sekolah (opsional)'], logo_pemda_url: ['', 'URL logo pemda (opsional)'],
  deskripsi_nama: ['tidak', 'ya = deskripsi diawali "Ananda <panggilan>"'],
  deskripsi_jumlah_tp: ['2', 'Jumlah TP yang disebut per kalimat deskripsi (1–3)'],
  kalimat_bimbingan: ['Perlu bimbingan dalam', 'Kalimat untuk TP di bawah KKTP'],
  kktp_default: ['75', 'KKTP default mapel baru'], kertas: ['A4', 'A4 atau F4'],
  wa_operator: ['', 'Nomor WA operator (portal orang tua)'], tampil_ranking: ['tidak', 'ya = ranking tampil di leger'],
  jenjang: ['SD', 'Jenjang'],
  notif_email: ['ya', 'ya = kirim email saat rapor diajukan/dikembalikan/disetujui'],
  notif_wa: ['tidak', 'ya = kirim WhatsApp via Fonnte (token FONNTE_TOKEN di Script Properties)'],
  url_aplikasi: ['', 'Alamat situs aplikasi (untuk tautan di notifikasi)'],
  email_laporan_galat: ['', 'Penerima laporan galat harian, pisahkan dengan koma (kosong = email operator)'],
  aturan_remedial: ['kktp', 'Nilai TP setelah remedial: kktp = tertinggi dibatasi KKTP, tertinggi, rata = rata-rata awal & remedial'],
  bobot_bawaan: ['1,1,1', 'Bobot TP, LM, SAS untuk mapel-kelas baru'],
  label_kokurikuler: ['Sangat Baik,Baik,Cukup,Kurang', '4 label capaian kokurikuler, tertinggi ke terendah, pisahkan dengan koma'],
  privasi_kontak: ['', 'Kontak untuk pertanyaan data pribadi di halaman Privasi (kosong = WA operator)'],
  retensi_kontak_bulan: ['12', 'Bulan sejak siswa pindah/keluar/lulus sebelum nomor HP & PIN orang tua dihapus'],
  retensi_otomatis: ['tidak', 'ya = hapus otomatis tiap bulan (pemicu retensiBulanan)']
};

function setupAppEnvironment() {
  Logger.log('🚀 Memulai setup RaporKilat SD v' + APP_VERSION + ' ...');
  var ss = null, id = prop_('SPREADSHEET_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
    if (!ss) ss = SpreadsheetApp.create('🗃️ Database — RaporKilat SD');
    setProp_('SPREADSHEET_ID', ss.getId());
  }
  _SS = ss;
  ss.setSpreadsheetTimeZone('Asia/Jakarta');

  // 1. Sheet & header
  var mapelTanpaTingkat = false;   // v1.10.0: database lama belum punya kolom tingkat_kelas
  Object.keys(SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    var h = SCHEMA[name];
    var ada = sh.getLastColumn() ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), h.length)).getValues()[0] : [];
    if (!ada[0]) {
      sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#eaedff');
      sh.setFrozenRows(1);
    } else {
      // tambahkan kolom baru di ujung kanan bila skema bertambah (tidak mengubah kolom lama)
      h.forEach(function (k, i) {
        if (ada.indexOf(k) < 0) {
          if (name === 'Mapel' && k === 'tingkat_kelas') mapelTanpaTingkat = true;
          // v1.10.0: kolom baru ditulis di posisi skemanya (data bisa sudah terisi di sana sebelum setup diulang);
          // hanya bila sel judul itu terpakai kolom lain, judul ditaruh di ujung kanan seperti dulu
          var c = ada[i] === '' || ada[i] === undefined ? i + 1 : sh.getLastColumn() + 1;
          ada[c - 1] = k;
          sh.getRange(1, c).setValue(k).setFontWeight('bold').setBackground('#eaedff');
        }
      });
    }
    _SH[name] = sh;
    formatTeks_(name);
  });
  ['Sheet1', 'Lembar1', 'Sheet 1'].forEach(function (n) {
    var s = ss.getSheetByName(n);
    if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });

  // 2. Data awal (hanya bila kosong)
  var pAda = pengaturan_(), pBaru = [];
  Object.keys(PENGATURAN_AWAL).forEach(function (k) {
    if (pAda[k] === undefined) pBaru.push({ key: k, value: PENGATURAN_AWAL[k][0], keterangan: PENGATURAN_AWAL[k][1] });
  });
  if (pBaru.length) tambah_('Pengaturan', pBaru);

  if (!bacaTabel_('Predikat').length) {
    tambah_('Predikat', [
      { id: 'pd_a', urutan: 1, nilai_min: 88, nilai_max: 100, label: 'Sangat Baik', kalimat_awal: 'Menunjukkan penguasaan yang sangat baik dalam' },
      { id: 'pd_b', urutan: 2, nilai_min: 74, nilai_max: 87, label: 'Baik', kalimat_awal: 'Menunjukkan penguasaan yang baik dalam' },
      { id: 'pd_c', urutan: 3, nilai_min: 60, nilai_max: 73, label: 'Cukup', kalimat_awal: 'Menunjukkan penguasaan yang cukup dalam' },
      { id: 'pd_d', urutan: 4, nilai_min: 0, nilai_max: 59, label: 'Perlu Bimbingan', kalimat_awal: 'Perlu bimbingan dalam' }
    ]);
  }
  if (!bacaTabel_('Dimensi').length) {
    tambah_('Dimensi', DIMENSI_PL8D.map(function (d, i) { return { id: 'dm_' + d[0].toLowerCase(), kode: d[0], nama: d[1], urutan: i + 1, deskripsi: '' }; }));
  }
  if (!bacaTabel_('Mapel').length) {
    tambah_('Mapel', MAPEL_SD.map(function (m, i) {
      return { id: 'mp_' + (i + 1), nama: m[0], singkatan: m[1], kelompok: m[2], agama: m[3], urutan: m[4], aktif: m[5], tingkat_kelas: m[6] || '' };
    }));
  }
  if (mapelTanpaTingkat) {
    // KKA (Koding dan Kecerdasan Artifisial) hanya untuk kelas 5–6; mapel lain tetap semua tingkat
    var kka = bacaTabel_('Mapel').filter(function (m) { return !str_(m.tingkat_kelas) && (String(m.singkatan).toUpperCase() === 'KKA' || /^koding/i.test(String(m.nama))); })
      .map(function (m) { return { id: m.id, tingkat_kelas: '5,6' }; });
    if (kka.length) upsert_('Mapel', 'id', kka, ['tingkat_kelas']);
  }
  if (!bacaTabel_('Ekskul').length) {
    tambah_('Ekskul', [{ id: 'ek_pramuka', nama: 'Pramuka', wajib: true, pembina: '' }]);
  }
  if (!bacaTabel_('Periode').length) {
    var now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
    var ta = m >= 7 ? y + '/' + (y + 1) : (y - 1) + '/' + y;
    var sem = (m >= 7) ? 1 : 2;
    tambah_('Periode', [{ id: uid_('pr_'), tahun_ajaran: ta, semester: sem, aktif: true, tempat_rapor: '', tgl_rapor_sts: '', tgl_rapor_sas: '' }]);
  }

  // 3. Rahasia & akun operator pertama
  secret_();
  if (!prop_('EMERGENCY_PASS_HASH_SET')) {
    var sandiD = sandiAcak_(16);
    setSandi_('darurat', sandiD);
    setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_PASS_HASH_SET: '1' });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali):  email: darurat  |  sandi: ' + sandiD);
  }
  var ops = bacaTabel_('Pengguna').filter(function (u) { return String(u.peran).indexOf('operator') > -1; });
  if (!ops.length) {
    var email = (EMAIL_OPERATOR_AWAL || 'operator@sekolah.id').toLowerCase();
    var uid = uid_('u_');
    tambah_('Pengguna', [{ id: uid, email: email, nama: 'Operator Sekolah', nip: '', peran: 'operator', aktif: true, dibuat_at: nowIso_() }]);
    var sandi = sandiAcak_(12);
    setSandi_(uid, sandi);
    setProp_('GANTI_' + uid, '1'); // sandi tercatat di log → wajib diganti saat masuk pertama
    Logger.log('👤 AKUN OPERATOR PERTAMA (catat sekarang):  email: ' + email + '  |  sandi: ' + sandi);
  }
  // v1.15.0: daftar tema kokurikuler + tautkan kegiatan lama ke tema (tidak mengubah capaian yang sudah diisi)
  var mk = migrasiKokurikuler_();
  if (mk.tema_contoh || mk.tema_dari_kegiatan || mk.kegiatan_ditautkan) {
    Logger.log('🧩 Kokurikuler: ' + mk.tema_contoh + ' contoh tema, ' + mk.tema_dari_kegiatan + ' tema dari kegiatan lama, ' +
      mk.kegiatan_ditautkan + ' kegiatan ditautkan ke Daftar Tema.');
  }
  // v1.14.0: superadmin pertama + pemicu antrean pesan WA/email
  pastikanSuperadmin_();
  try { pasangPemicuNotif(); } catch (e) { Logger.log('⚠️ Pemicu antrean belum terpasang (' + e.message + '). Jalankan pasangPemicuNotif dari editor.'); }
  bumpSemua_();
  Logger.log('✅ Setup selesai. Spreadsheet: ' + ss.getUrl());
  Logger.log('➡️  Lanjut: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone), salin URL /exec ke js/config.js');
}

function bumpSemua_() {
  TABEL_CACHE.forEach(function (n) { bump_('t_' + n); });
  ['BukuNilai', 'WaliBlok', 'Kegiatan', 'RaporTerbit'].forEach(function (n) { bump_('ix_' + n); bump_('rk_' + n); bump_('b_' + n); });
}

/** Bersihkan seluruh cache aplikasi (jalankan bila mengedit Sheets secara manual). */
/**
 * P1.2 (opsional): pasang pemicu berbasis waktu setiap 10 menit untuk fungsi ini
 * (editor → Pemicu → Tambahkan pemicu → jagaHangat → Berbasis waktu → Setiap 10 menit).
 * Menjaga cache data tetap terisi sehingga permintaan pertama pagi hari lebih ringan.
 */
function jagaHangat() {
  pengaturan_();
  ['Pengguna', 'Periode', 'Rombel', 'Mapel', 'MapelRombel', 'Predikat'].forEach(function (t) { bacaTabel_(t); });
}

function bersihkanCache() {
  bumpSemua_();
  Logger.log('✅ Cache dibersihkan. Data akan dibaca ulang dari Google Sheets.');
}

function resetAksesDarurat() {
  var p = sandiAcak_(16);
  setSandi_('darurat', p);
  setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_PASS_HASH_SET: '1' });
  revokeAll_('darurat');
  Logger.log('🔐 Akses darurat baru:  email: darurat  |  sandi: ' + p);
}

function rotasiSecretSesi() {
  setProp_('SESSION_SECRET', acak_(64));
  Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir, pengguna perlu masuk ulang.');
}

/** Cek ringkas konfigurasi (aman: tidak menampilkan rahasia). */
function cekKonfigurasi() {
  Logger.log('SPREADSHEET_ID : ' + (prop_('SPREADSHEET_ID') ? 'ada' : 'BELUM'));
  Logger.log('SESSION_SECRET : ' + (prop_('SESSION_SECRET') ? samarkan_(prop_('SESSION_SECRET')) : 'BELUM'));
  Logger.log('Akses darurat  : ' + (adaSandi_('darurat') ? 'aktif' : 'BELUM'));
  Logger.log('Jumlah pengguna: ' + bacaTabel_('Pengguna').length + ', siswa: ' + bacaTabel_('Siswa').length);
}

/* ============================================================
 *  DATA DEMO — untuk mencoba aplikasi (nama fiktif)
 * ============================================================ */
function isiDataDemo(sandiUji) {
  if (!prop_('SPREADSHEET_ID')) setupAppEnvironment();
  // Sandi akun demo dibuat acak (tidak ada sandi tertulis di kode); parameter hanya untuk uji otomatis.
  var sandiDemo = typeof sandiUji === 'string' && sandiUji.length >= 8 ? sandiUji : sandiAcak_(10);
  if (bacaTabel_('Rombel').length) { Logger.log('ℹ️ Rombel sudah ada — data demo tidak ditambahkan.'); return; }
  var periode = periodeAktif_();
  upsert_('Pengaturan', 'key', [
    { key: 'nama_sekolah', value: 'SD Demo Nusantara' }, { key: 'kepala_sekolah', value: 'Dra. Kartika Sari, M.Pd.' },
    { key: 'nip_kepsek', value: '197001012000032001' }, { key: 'kota', value: 'Kota Contoh' },
    { key: 'alamat', value: 'Jl. Pendidikan No. 1' }, { key: 'npsn', value: '20000000' }
  ], ['value']);
  var akun = [
    ['kepsek@demo.sch.id', 'Dra. Kartika Sari, M.Pd.', 'kepsek'],
    ['wali4@demo.sch.id', 'Rina Wulandari, S.Pd.', 'guru'],
    ['wali5@demo.sch.id', 'Bagus Pratama, S.Pd.', 'guru'],
    ['pjok@demo.sch.id', 'Dimas Saputra, S.Pd.', 'guru'],
    ['pai@demo.sch.id', 'Siti Aminah, S.Pd.I.', 'guru']
  ];
  var ids = {};
  akun.forEach(function (a) {
    var r = apiSimpanPengguna_({ email: a[0], nama: a[1], peran: [a[2]], password: sandiDemo }, { n: 'setup' });
    ids[a[0]] = r.pengguna.id;
    delProp_('GANTI_' + r.pengguna.id); // akun demo boleh langsung dicoba
  });
  var namaDepan = ['Adi', 'Bunga', 'Citra', 'Dodi', 'Eka', 'Fajar', 'Gita', 'Hana', 'Indra', 'Joko', 'Kirana', 'Lestari'];
  var namaBelakang = ['Permana', 'Lestari', 'Wijaya', 'Kusuma', 'Saputra', 'Anggraini'];
  var agama = ['Islam', 'Islam', 'Islam', 'Kristen', 'Islam', 'Hindu'];
  [[4, '4A', 'wali4@demo.sch.id'], [5, '5A', 'wali5@demo.sch.id']].forEach(function (k, ki) {
    var rb = apiSimpanRombel_({ tahun_ajaran: periode.tahun_ajaran, tingkat: k[0], nama: k[1], wali_id: ids[k[2]] }, { n: 'setup' });
    var rows = namaDepan.map(function (n, i) {
      return { nisn: String(3100000000 + ki * 100 + i), nis: String(2300 + ki * 100 + i), nama: n + ' ' + namaBelakang[(i + ki) % 6],
        panggilan: n, jk: i % 2 ? 'P' : 'L', agama: agama[i % 6], tempat_lahir: 'Kota Contoh', tanggal_lahir: '201' + (5 - ki) + '-0' + (1 + i % 9) + '-1' + (i % 9),
        nama_ayah: 'Bapak ' + namaBelakang[i % 6], nama_ibu: 'Ibu ' + namaBelakang[(i + 2) % 6], alamat: 'Jl. Melati No. ' + (i + 1) };
    });
    apiImportSiswa_({ rows: rows, rombel_id: rb.id }, { n: 'setup' });
    var mrs = bacaTabel_('MapelRombel').filter(function (m) { return m.rombel_id === rb.id; });
    var petaMapel = petaId_('Mapel');
    mrs.forEach(function (m) {
      var mp = petaMapel[m.mapel_id];
      var patch = { id: m.id, guru_id: mp.singkatan === 'PJOK' ? ids['pjok@demo.sch.id'] : mp.singkatan === 'PAI' ? ids['pai@demo.sch.id'] : '' };
      upsert_('MapelRombel', 'id', [patch], ['guru_id']);
    });
    // TP & nilai contoh untuk 3 mapel
    var user = { u: ids[k[2]], n: 'Demo', r: ['guru'] };
    mrs.filter(function (m) { return ['MTK', 'BIND', 'IPAS'].indexOf(petaMapel[m.mapel_id].singkatan) > -1; }).forEach(function (m) {
      var sk = petaMapel[m.mapel_id].singkatan;
      var lm = {
        MTK: [{ nama: 'Bilangan Cacah', tp: [{ d: 'Membaca, menulis, dan membandingkan bilangan cacah sampai 10.000' }, { d: 'Melakukan operasi penjumlahan dan pengurangan bilangan cacah' }] },
              { nama: 'Pecahan', tp: [{ d: 'Mengenal pecahan senilai dengan gambar dan model konkret' }] }],
        BIND: [{ nama: 'Membaca', tp: [{ d: 'Menemukan ide pokok teks narasi' }, { d: 'Membaca nyaring dengan lafal dan intonasi yang tepat' }] },
               { nama: 'Menulis', tp: [{ d: 'Menulis paragraf deskripsi dengan kosakata baku' }] }],
        IPAS: [{ nama: 'Tumbuhan', tp: [{ d: 'Mengidentifikasi bagian tubuh tumbuhan dan fungsinya' }, { d: 'Menjelaskan proses fotosintesis secara sederhana' }] },
               { nama: 'Wujud Zat', tp: [{ d: 'Mengidentifikasi wujud zat dan perubahannya' }] }]
      }[sk];
      var r = apiSimpanTP_({ mr_id: m.id, periode_id: periode.id, lm: lm }, { u: 'x', n: 'Demo', r: ['operator'] });
      var changes = [];
      anggotaRombel_(rb.id).forEach(function (a, i) {
        r.lm.forEach(function (l) {
          l.tp.forEach(function (t, j) { changes.push({ t: 'tp', a: a.id, k: t.id, v: 62 + ((i * 7 + j * 11 + ki * 5) % 37) }); });
        });
        changes.push({ t: 'sts', a: a.id, v: 65 + ((i * 5) % 33) });
        if (i < 10) changes.push({ t: 'sas', a: a.id, v: 66 + ((i * 9 + ki) % 32) });
      });
      apiSimpanNilai_({ mr_id: m.id, periode_id: periode.id, changes: changes }, { u: 'x', n: 'Demo', r: ['operator'] });
    });
  });
  flushAudit_();
  Logger.log('✅ Data demo dibuat. Semua akun demo memakai sandi (catat sekarang, hanya tampil sekali): ' + sandiDemo);
  Logger.log('   kepsek@demo.sch.id, wali4@demo.sch.id, wali5@demo.sch.id, pjok@demo.sch.id, pai@demo.sch.id');
}



// ==================== Inti.gs ====================
/* ######################## Inti ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Inti.gs
 *  Konfigurasi (Script Properties), cache berversi (CacheX),
 *  kriptografi, sesi HMAC, dan utilitas umum.
 *  Semua rahasia HANYA di Script Properties (tidak di Sheets/kode).
 * ============================================================
 */

var APP_VERSION = '1.15.0';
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
  remove: function (key) { try { this.c().remove(key); } catch (e) {} }
};

/* ---------- 3. Versi cache per tabel (invalidasi terarah) ----------
 * Versi disimpan di CacheService. Bila versi hilang (kedaluwarsa),
 * dibuat versi baru sehingga cache data lama otomatis tidak terpakai.
 */
var _VER_MEMO = {};
function ver_(scope) {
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



// ==================== Db.gs ====================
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
  Ekskul:      ['id', 'nama', 'wajib', 'pembina'],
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
var SHEET_OTOMATIS = ['RaporTerbit', 'Galat', 'AntrianNotif', 'BlastWA', 'CRM_Kontak', 'CRM_Interaksi', 'TemaKoku', 'KelompokKoku'];

/** Tabel kecil yang di-cache utuh (dibaca sering, ditulis jarang). */
var TABEL_CACHE = ['Pengaturan', 'Pengguna', 'Periode', 'Siswa', 'Rombel', 'Anggota', 'Mapel',
                   'MapelRombel', 'Predikat', 'Dimensi', 'Ekskul', 'StatusRapor', 'TemaKoku', 'KelompokKoku'];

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
  Kegiatan: { nilai: ['nilai2'], catatan: ['catatan2', 'catatan3'] } };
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
  var c = CacheService.getScriptCache();
  var ckeys = keys.map(function (k) { return 'b_' + name + '_' + ver + '_' + k; });
  keys.forEach(function (k, i) {
    var v = CacheX.get(ckeys[i]);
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



// ==================== Hitung.gs ====================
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



// ==================== Master.gs ====================
/* ######################## Master ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Master.gs
 *  Boot data, pengaturan, periode, pengguna, siswa, rombel,
 *  mapel, pengampu, ekstrakurikuler.
 * ============================================================
 */

var KUNCI_PENGATURAN = ['nama_sekolah', 'npsn', 'nss', 'yayasan', 'alamat', 'desa', 'kecamatan', 'kota', 'provinsi',
  'kode_pos', 'telepon', 'email', 'website', 'kepala_sekolah', 'nip_kepsek', 'pemda', 'dinas', 'logo_url',
  'logo_pemda_url', 'deskripsi_nama', 'deskripsi_jumlah_tp', 'kalimat_bimbingan', 'kktp_default', 'kertas', 'wa_operator',
  'tampil_ranking', 'jenjang', 'notif_email', 'notif_wa', 'url_aplikasi', 'mode_demo', 'email_laporan_galat',
  'aturan_remedial', 'bobot_bawaan', 'label_kokurikuler', 'privasi_kontak', 'retensi_kontak_bulan', 'retensi_otomatis'];

function bool_(v) {
  return v === true || v === 1 || /^(true|ya|y|1|aktif)$/i.test(String(v));
}

function faseDari_(tingkat) {
  var t = Number(tingkat);
  return t <= 2 ? 'A' : t <= 4 ? 'B' : 'C';
}

function periodeAktif_() {
  var ps = bacaTabel_('Periode');
  var a = ps.filter(function (p) { return bool_(p.aktif); });
  return a[0] || ps[ps.length - 1] || null;
}

function cariPeriode_(id) {
  var p = id ? cariId_('Periode', id) : periodeAktif_();
  if (!p) throw Gagal('Periode (tahun ajaran/semester) belum dibuat. Operator perlu membuat periode dulu.', 'DATA');
  return p;
}

function peranList_(s) {
  return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
}

/* ---------- Hak akses rombel & mapel-rombel ---------- */
function mengajarDi_(user, rombelId) {
  return bacaTabel_('MapelRombel').some(function (m) { return m.rombel_id === rombelId && m.guru_id === user.u; });
}

function aksesRombel_(user, rombelId, tulis) {
  var rb = cariId_('Rombel', rombelId);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  if (punya_(user, 'operator') || rb.wali_id === user.u) return rb;
  if (!tulis && (punya_(user, 'kepsek') || mengajarDi_(user, rombelId))) return rb;
  throw Gagal(tulis ? 'Hanya wali kelas ' + rb.nama + ' atau operator yang bisa mengubah data ini.'
                    : 'Anda tidak memiliki akses ke rombel ' + rb.nama + '.', 'AKSES');
}

function aksesMr_(user, mrId, tulis) {
  var mr = cariId_('MapelRombel', mrId);
  if (!mr) throw Gagal('Mapel pada rombel ini tidak ditemukan.', 'DATA');
  var rb = cariId_('Rombel', mr.rombel_id);
  if (punya_(user, 'operator') || mr.guru_id === user.u || (!mr.guru_id && rb && rb.wali_id === user.u)) return { mr: mr, rb: rb };
  if (!tulis && (punya_(user, 'kepsek') || (rb && rb.wali_id === user.u))) return { mr: mr, rb: rb };
  throw Gagal('Anda bukan guru pengampu mapel ini.', 'AKSES');
}

/* ============================================================
 *  BOOT — satu panggilan untuk seluruh data awal aplikasi
 * ============================================================ */
function apiBoot_(d, user) {
  var p = pengaturan_();
  var periode = bacaTabel_('Periode');
  var aktif = periodeAktif_();
  var semuaRombel = bacaTabel_('Rombel');
  var semuaMr = bacaTabel_('MapelRombel');
  var adminLihat = punya_(user, 'operator') || punya_(user, 'kepsek');

  var rombel = semuaRombel.filter(function (rb) {
    if (adminLihat) return true;
    return rb.wali_id === user.u || semuaMr.some(function (m) { return m.rombel_id === rb.id && m.guru_id === user.u; });
  });
  var idsRb = rombel.map(function (r) { return r.id; });
  var mr = semuaMr.filter(function (m) {
    if (idsRb.indexOf(m.rombel_id) < 0) return false;
    if (adminLihat) return true;
    var rb = cariId_('Rombel', m.rombel_id);
    return m.guru_id === user.u || (rb && rb.wali_id === user.u);
  });
  var anggota = bacaTabel_('Anggota');
  var jml = {};
  anggota.forEach(function (a) {
    if (a.status === 'keluar' || a.status === 'pindah') return;
    jml[a.rombel_id] = (jml[a.rombel_id] || 0) + 1;
  });

  var pengguna = bacaTabel_('Pengguna').map(function (u) {
    var o = { id: u.id, nama: u.nama, nip: u.nip, peran: peranList_(u.peran), aktif: bool_(u.aktif) };
    if (punya_(user, 'operator')) { o.email = u.email; o.telp = u.telp || ''; }
    if (o.peran.indexOf('superadmin') > -1 && !punya_(user, 'superadmin')) { o.email = ''; o.telp = ''; }   // v1.14.0
    return o;
  });
  var status = bacaTabel_('StatusRapor').filter(function (s) { return idsRb.indexOf(s.rombel_id) > -1; });

  var me = { id: user.u, nama: user.n, peran: user.r };
  var meRow = cariId_('Pengguna', user.u);
  if (meRow) { me.email = meRow.email; me.nip = meRow.nip; }

  // status mode demo (operator): sakelar bisa menyala tapi mati otomatis bila data asli terdeteksi
  var demoInfo = null;
  if (punya_(user, 'operator') && String(p.mode_demo || '') === 'ya') {
    var alasan = alasanDemoMati_();
    demoInfo = { aktif: !alasan, alasan: alasan };
  }
  return {
    me: me,
    demo: demoInfo,
    pengaturan: p,
    periode: periode.map(function (x) { var o = copy_(x); o.aktif = bool_(x.aktif); return o; }),
    periodeAktif: aktif ? aktif.id : null,
    rombel: rombel.map(function (r) { var o = copy_(r); o.jumlah = jml[r.id] || 0; return o; }),
    mapelRombel: (function () {
      // jumlah peserta per mapel (mapel agama hanya untuk siswa seagama) → menu guru tidak berisi mapel kosong
      var petaSiswa = petaId_('Siswa'), petaMapel = petaId_('Mapel'), perRombel = {};
      anggota.forEach(function (a) { (perRombel[a.rombel_id] = perRombel[a.rombel_id] || []).push(a); });
      return mr.map(function (m) {
        var o = copy_(m);
        o.jumlah = pesertaMr_(m, petaMapel[m.mapel_id], perRombel[m.rombel_id] || [], petaSiswa).length;
        return o;
      });
    })(),
    mapel: bacaTabel_('Mapel').map(function (x) { var o = copy_(x); o.aktif = bool_(x.aktif); return o; }),
    predikat: bacaTabel_('Predikat').map(copy_).sort(function (a, b) { return Number(b.nilai_min) - Number(a.nilai_min); }),
    dimensi: bacaTabel_('Dimensi').map(copy_),
    temaKoku: temaKokuSemua_(),   // v1.15.0
    kokuSaya: aktif ? kelompokKoku_(function (g) { return g.periode_id === aktif.id && g.koordinator_id === user.u; }).length : 0,   // v1.15.0: koordinator kelompok
    ekskul: bacaTabel_('Ekskul').map(function (x) { var o = copy_(x); o.wajib = bool_(x.wajib); return o; }),
    pengguna: pengguna,
    fonnte: punya_(user, 'operator') ? !!prop_('FONNTE_TOKEN') : undefined,
    superadmin: punya_(user, 'superadmin') ? { ada: true } : (punya_(user, 'operator') ? { ada: adaSuperadmin_() } : undefined),   // v1.14.0
    pesan: aksesPesan_(user),   // v1.14.0: menu Pesan & Kontak yang boleh dipakai peran ini   // hanya status ada/tidak, token tidak pernah dikirim
    status: status.map(copy_),
    serverTime: nowIso_()
  };
}

function copy_(o) {
  var r = {};
  Object.keys(o).forEach(function (k) { if (k !== '_r') r[k] = o[k]; });
  return r;
}

/* ---------- Pengaturan & predikat ---------- */
var KUNCI_URL = ['logo_url', 'logo_pemda_url', 'website', 'url_aplikasi'];
function apiSimpanPengaturan_(d, user) {
  var items = [];
  Object.keys(d || {}).forEach(function (k) {
    if (KUNCI_PENGATURAN.indexOf(k) < 0) return;
    var v = str_(d[k]).slice(0, 2000);
    // alamat web hanya https:// (atau http://) — tolak javascript:, data:, dan sejenisnya
    if (KUNCI_URL.indexOf(k) > -1 && v && !/^https?:\/\/[^\s"'<>`]+$/i.test(v)) throw Gagal('Alamat "' + k + '" harus diawali https:// dan tanpa spasi.', 'VALIDASI');
    items.push({ key: k, value: v });
  });
  if (!items.length) throw Gagal('Tidak ada pengaturan yang disimpan.', 'VALIDASI');
  // v1.8.0: pengaturan yang mengubah kalimat deskripsi ikut terkunci selama rapor menunggu persetujuan
  var lama = pengaturan_();
  var ubahDesk = items.filter(function (it) {
    if (it.key === 'deskripsi_jumlah_tp' && ['1', '2', '3'].indexOf(it.value) < 0) throw Gagal('Jumlah TP per kalimat deskripsi harus 1, 2, atau 3.', 'VALIDASI');
    if (it.key === 'email_laporan_galat' && it.value) {
      var daftarEmail = it.value.split(/[\s,;]+/).filter(Boolean);
      if (daftarEmail.length > 3 || daftarEmail.some(function (x) { return !POLA_EMAIL.test(x); })) {
        throw Gagal('Email laporan galat tidak valid. Isi paling banyak 3 alamat email, dipisah koma.', 'VALIDASI');
      }
      it.value = daftarEmail.join(', ');
    }
    // v1.10.0
    if (it.key === 'aturan_remedial' && ['kktp', 'tertinggi', 'rata'].indexOf(it.value) < 0) throw Gagal('Aturan remedial harus kktp, tertinggi, atau rata.', 'VALIDASI');
    if (it.key === 'bobot_bawaan') it.value = normBobot_(it.value).join(',');
    if (it.key === 'label_kokurikuler') it.value = normLabelKoku_(it.value).join(',');
    // v1.11.0: privasi & retensi
    if (it.key === 'retensi_kontak_bulan') {
      var bln = Math.round(Number(it.value));
      if (!(bln >= 1 && bln <= 120)) throw Gagal('Masa simpan nomor HP orang tua harus 1 sampai 120 bulan.', 'VALIDASI');
      it.value = String(bln);
    }
    if (it.key === 'retensi_otomatis' && ['ya', 'tidak'].indexOf(it.value) < 0) throw Gagal('Retensi otomatis harus ya atau tidak.', 'VALIDASI');
    // pengaturan yang belum tersimpan (database lama sebelum setup diulang) dibandingkan dengan nilai bawaannya
    var lamaV = lama[it.key] === undefined && PENGATURAN_AWAL[it.key] ? PENGATURAN_AWAL[it.key][0] : str_(lama[it.key]);
    return KUNCI_DESKRIPSI.indexOf(it.key) > -1 && lamaV !== it.value;
  });
  if (ubahDesk.length) {
    var antre = raporDiajukan_();
    var namaAturan = ubahDesk.some(function (it) { return ['deskripsi_nama', 'deskripsi_jumlah_tp', 'kalimat_bimbingan'].indexOf(it.key) > -1; })
      ? 'Pengaturan deskripsi' : 'Aturan ini';
    if (antre.length) throw Gagal(namaAturan + ' belum bisa diubah karena rapor ' + antre.join(', ') +
      ' sedang menunggu persetujuan kepala sekolah. Rapor yang sudah disetujui tidak terpengaruh.', 'TERKUNCI');
  }
  var labelBaru = items.filter(function (it) { return it.key === 'label_kokurikuler'; })[0];
  if (labelBaru) {
    var lamaL = String(lama.label_kokurikuler || LABEL_KOKU_BAWAAN.join(',')).split(',').map(function (x) { return x.trim(); });
    gantiLabelKokurikuler_(lamaL.length === 4 ? lamaL : LABEL_KOKU_BAWAAN, labelBaru.value.split(','));
  }
  upsert_('Pengaturan', 'key', items, ['value']);
  audit_(user, 'SIMPAN_PENGATURAN', 'Pengaturan', '', d);
  return pengaturan_();
}

// pengaturan yang mengubah isi rapor: terkunci selama ada rapor yang menunggu persetujuan
var KUNCI_DESKRIPSI = ['deskripsi_nama', 'deskripsi_jumlah_tp', 'kalimat_bimbingan', 'aturan_remedial', 'label_kokurikuler'];

/** v1.10.0: "1, 0 ,1" → [1, 0, 1]; tiap bobot 0–10, minimal satu > 0. */
function normBobot_(v) {
  var a = String(v || '').split(/[\s,;:]+/).filter(function (x) { return x !== ''; }).map(Number);
  if (a.length !== 3 || a.some(function (x) { return isNaN(x) || x < 0 || x > 10; }) || !(a[0] + a[1] + a[2] > 0)) {
    throw Gagal('Bobot bawaan harus 3 angka 0–10 (TP, LM, SAS), minimal satu lebih dari 0. Contoh: 1,0,1.', 'VALIDASI');
  }
  return a;
}
function bobotBawaan_() {
  try { return normBobot_(pengaturan_().bobot_bawaan || '1,1,1'); } catch (e) { return [1, 1, 1]; }
}
/** v1.10.0: tepat 4 label berbeda, tertinggi ke terendah. */
function normLabelKoku_(v) {
  var a = String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var unik = {};
  a.forEach(function (x) { unik[x.toLowerCase()] = 1; });
  if (a.length !== 4 || Object.keys(unik).length !== 4 || a.some(function (x) { return x.length > 30; })) {
    throw Gagal('Label kokurikuler harus 4 label berbeda (paling panjang 30 huruf), dipisah koma, dari tertinggi ke terendah.', 'VALIDASI');
  }
  return a;
}
/** Ganti label lama → label baru (menurut urutan) di semua capaian kokurikuler yang sudah diisi. */
function gantiLabelKokurikuler_(lama, baru) {
  var peta = {}, n = 0;
  lama.forEach(function (l, i) { if (baru[i] && l !== baru[i]) peta[l] = baru[i]; });
  if (!Object.keys(peta).length) return 0;
  var ids = ringkasBlok_('Kegiatan', 8).map(function (k) { return String(k.id); });
  var semua = bacaBlok_('Kegiatan', ids);
  ids.forEach(function (id) {
    var k = semua[id];
    if (!k || !k.nilai) return;
    var ubah = false;
    Object.keys(k.nilai).forEach(function (aid) {
      var m = k.nilai[aid] || {};
      Object.keys(m).forEach(function (did) { if (peta[m[did]]) { m[did] = peta[m[did]]; ubah = true; } });
    });
    if (ubah) { tulisBlok_('Kegiatan', k); n++; }
  });
  return n;
}
var POLA_EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** Daftar "5A (SAS)" untuk rapor periode aktif yang sedang menunggu persetujuan. */
function raporDiajukan_() {
  var perP = periodeAktif_();
  if (!perP) return [];
  return bacaTabel_('StatusRapor').filter(function (x) { return x.periode_id === perP.id && x.status === 'diajukan'; })
    .map(function (x) { return (cariId_('Rombel', x.rombel_id) || {}).nama + ' (' + x.jenis + ')'; });
}

function apiSimpanPredikat_(d, user) {
  var perP = periodeAktif_();
  if (perP) {
    var antre = raporDiajukan_();
    if (antre.length) throw Gagal('Predikat belum bisa diubah karena rapor ' + antre.join(', ') +
      ' sedang menunggu persetujuan kepala sekolah. Rapor yang sudah disetujui tidak terpengaruh.', 'TERKUNCI');
  }
  var rows = (d.rows || []).map(function (r, i) {
    var mn = num_(r.nilai_min), mx = num_(r.nilai_max);
    if (mn === null || mx === null || mn > mx) throw Gagal('Rentang predikat baris ' + (i + 1) + ' tidak valid.', 'VALIDASI');
    if (!str_(r.label) || !str_(r.kalimat_awal)) throw Gagal('Label dan kalimat awal predikat wajib diisi.', 'VALIDASI');
    return { id: r.id || uid_('pd_'), urutan: i + 1, nilai_min: mn, nilai_max: mx, label: str_(r.label), kalimat_awal: str_(r.kalimat_awal) };
  });
  if (!rows.length) throw Gagal('Minimal satu predikat.', 'VALIDASI');
  hapusWhere_('Predikat', function () { return true; });
  tambah_('Predikat', rows);
  audit_(user, 'SIMPAN_PREDIKAT', 'Predikat', '', { jumlah: rows.length });
  return rows;
}

/* ---------- Periode ---------- */
function apiSimpanPeriode_(d, user) {
  wajib_(d, ['tahun_ajaran', 'semester']);
  if (!/^\d{4}\/\d{4}$/.test(str_(d.tahun_ajaran))) throw Gagal('Format tahun ajaran: 2025/2026', 'VALIDASI');
  var sem = Number(d.semester);
  if (sem !== 1 && sem !== 2) throw Gagal('Semester harus 1 atau 2.', 'VALIDASI');
  var id = d.id || uid_('pr_');
  var dup = bacaTabel_('Periode').filter(function (p) { return p.id !== id && p.tahun_ajaran === str_(d.tahun_ajaran) && Number(p.semester) === sem; });
  if (dup.length) throw Gagal('Periode ' + d.tahun_ajaran + ' semester ' + sem + ' sudah ada.', 'VALIDASI');
  var items = [{
    id: id, tahun_ajaran: str_(d.tahun_ajaran), semester: sem, aktif: bool_(d.aktif),
    tempat_rapor: str_(d.tempat_rapor), tgl_rapor_sts: str_(d.tgl_rapor_sts), tgl_rapor_sas: str_(d.tgl_rapor_sas)
  }];
  if (bool_(d.aktif)) {
    bacaTabel_('Periode').forEach(function (p) { if (p.id !== id && bool_(p.aktif)) items.push({ id: p.id, aktif: false }); });
  }
  upsert_('Periode', 'id', items.slice(0, 1));
  if (items.length > 1) upsert_('Periode', 'id', items.slice(1), ['aktif']);
  audit_(user, 'SIMPAN_PERIODE', 'Periode', id, items[0]);
  return bacaTabel_('Periode');
}

/* ---------- Pengguna ---------- */
/** v1.14.0: superadmin berada di atas operator. */
function adaSuperadmin_() {
  return bacaTabel_('Pengguna').some(function (u) { return bool_(u.aktif) && peranList_(u.peran).indexOf('superadmin') > -1; });
}
/**
 * Aturan kelola akun (v1.14.0):
 *  - akun superadmin hanya dibuat/diubah/direset oleh superadmin;
 *  - setelah ada superadmin, peran operator hanya bisa diberikan/dicabut, dan akun operator lain hanya bisa
 *    diubah/direset, oleh superadmin (sebelum ada superadmin, operator tetap bisa seperti versi lama);
 *  - superadmin terakhir tidak bisa menonaktifkan atau mencabut peran superadmin-nya sendiri.
 */
function cekKelolaAkun_(user, lama, peranBaru, d) {
  if (user && user.n === 'setup') return;   // pembuatan data contoh dari editor
  var sa = punya_(user, 'superadmin');
  var peranLama = lama ? peranList_(lama.peran) : [];
  var sentuhSA = peranBaru.indexOf('superadmin') > -1 || peranLama.indexOf('superadmin') > -1;
  if (sentuhSA && !sa) throw Gagal('Akun superadmin hanya bisa dikelola oleh superadmin.', 'AKSES');
  if (!sa && adaSuperadmin_()) {
    var sentuhOp = (peranBaru.indexOf('operator') > -1) !== (peranLama.indexOf('operator') > -1);
    var akunOpLain = lama && peranLama.indexOf('operator') > -1 && (!user || lama.id !== user.u);
    if (sentuhOp || akunOpLain) throw Gagal('Akun dan peran operator dikelola oleh superadmin. Minta superadmin sekolah untuk mengubahnya.', 'AKSES');
  }
  if (sa && lama && lama.id === user.u && peranLama.indexOf('superadmin') > -1) {
    var nonaktif = d.aktif !== undefined && !bool_(d.aktif);
    if ((nonaktif || peranBaru.indexOf('superadmin') < 0) && bacaTabel_('Pengguna').filter(function (u) {
      return u.id !== lama.id && bool_(u.aktif) && peranList_(u.peran).indexOf('superadmin') > -1; }).length === 0) {
      throw Gagal('Anda superadmin terakhir. Tambahkan superadmin lain dulu sebelum menonaktifkan atau mencabut peran ini.', 'VALIDASI');
    }
  }
}
function apiSimpanPengguna_(d, user) {
  wajib_(d, ['email', 'nama']);
  var email = str_(d.email).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw Gagal('Format email tidak valid.', 'VALIDASI');
  var id = d.id || uid_('u_');
  var dup = bacaTabel_('Pengguna').filter(function (u) { return u.id !== id && String(u.email).toLowerCase() === email; });
  if (dup.length) throw Gagal('Email ' + email + ' sudah dipakai pengguna lain.', 'VALIDASI');
  var peran = (Array.isArray(d.peran) ? d.peran : peranList_(d.peran)).filter(function (x) {
    return ['operator', 'guru', 'kepsek', 'superadmin'].indexOf(x) > -1;
  });
  if (!peran.length) peran = ['guru'];
  var lama = cariId_('Pengguna', id);
  cekKelolaAkun_(user, lama, peran, d);
  var row = { id: id, email: email, nama: str_(d.nama), nip: str_(d.nip), peran: peran.join(','),
    aktif: d.aktif === undefined ? true : bool_(d.aktif), dibuat_at: lama ? lama.dibuat_at : nowIso_(),
    telp: d.telp === undefined ? (lama ? lama.telp || '' : '') : str_(d.telp).replace(/[^\d+]/g, '') };
  upsert_('Pengguna', 'id', [row]);
  var sandiBaru = null;
  if (d.password) {
    if (String(d.password).length < 8) throw Gagal('Kata sandi minimal 8 karakter.', 'VALIDASI');
    setSandi_(id, String(d.password));
    setProp_('GANTI_' + id, '1'); // sandi dibuat operator → pemilik wajib mengganti saat masuk
  } else if (!adaSandi_(id)) {
    sandiBaru = sandiAcak_(10);
    setSandi_(id, sandiBaru);
    setProp_('GANTI_' + id, '1');
  }
  if (lama && (!row.aktif || lama.peran !== row.peran)) revokeAll_(id);
  audit_(user, lama ? 'UBAH_PENGGUNA' : 'TAMBAH_PENGGUNA', 'Pengguna', id, { email: email, peran: row.peran, aktif: row.aktif });
  return { pengguna: row, sandiAwal: sandiBaru };
}

function apiResetSandiPengguna_(d, user) {
  var u = cariId_('Pengguna', d.id);
  if (!u) throw Gagal('Pengguna tidak ditemukan.', 'DATA');
  cekKelolaAkun_(user, u, peranList_(u.peran), {});
  var s = sandiAcak_(10);
  setSandi_(u.id, s);
  setProp_('GANTI_' + u.id, '1');
  revokeAll_(u.id);
  audit_(user, 'RESET_SANDI', 'Pengguna', u.id);
  return { email: u.email, sandiBaru: s };
}

/* ---------- Siswa ---------- */
var KOLOM_SISWA = ['nis', 'nisn', 'nama', 'panggilan', 'jk', 'tempat_lahir', 'tanggal_lahir', 'agama',
  'pendidikan_sebelumnya', 'alamat', 'nama_ayah', 'pekerjaan_ayah', 'nama_ibu', 'pekerjaan_ibu',
  'nama_wali', 'pekerjaan_wali', 'alamat_wali', 'telp_ortu', 'status', 'tgl_mutasi', 'ket_mutasi', 'sekolah_tujuan', 'no_surat_pindah'];
var STATUS_SISWA = ['aktif', 'pindah', 'keluar', 'lulus'];

function apiDaftarSiswa_(d, user) {
  var aktif = periodeAktif_();
  var rbAktif = {};
  bacaTabel_('Rombel').forEach(function (r) { if (!aktif || r.tahun_ajaran === aktif.tahun_ajaran) rbAktif[r.id] = r; });
  var kelasDi = {};
  bacaTabel_('Anggota').forEach(function (a) {
    if (rbAktif[a.rombel_id] && a.status !== 'keluar') kelasDi[a.siswa_id] = { rombel_id: a.rombel_id, kelas: rbAktif[a.rombel_id].nama };
  });
  return bacaTabel_('Siswa').map(function (s) {
    var o = copy_(s);
    o.kelas = kelasDi[s.id] ? kelasDi[s.id].kelas : '';
    o.rombel_id = kelasDi[s.id] ? kelasDi[s.id].rombel_id : '';
    o.punyaPin = punya_(user, 'operator') ? adaSandi_('ortu_' + s.id) : undefined;
    return o;
  });
}

function normalSiswa_(r) {
  var o = {};
  KOLOM_SISWA.forEach(function (k) { o[k] = str_(r[k]); });
  o.jk = /^p/i.test(o.jk) ? 'P' : /^l/i.test(o.jk) ? 'L' : o.jk;
  o.nisn = o.nisn.replace(/\D/g, '');
  if (o.agama) {
    var a = o.agama.toLowerCase();
    o.agama = a.indexOf('islam') > -1 ? 'Islam' : a.indexOf('katol') > -1 ? 'Katolik' : (a.indexOf('kristen') > -1 || a.indexOf('protestan') > -1) ? 'Kristen'
      : a.indexOf('hindu') > -1 ? 'Hindu' : (a.indexOf('budd') > -1 || a.indexOf('budh') > -1) ? 'Buddha' : a.indexOf('kong') > -1 ? 'Konghucu' : besarAwal_(o.agama);
  }
  if (r.tanggal_lahir instanceof Date) o.tanggal_lahir = Utilities.formatDate(r.tanggal_lahir, 'Asia/Jakarta', 'yyyy-MM-dd');
  o.status = STATUS_SISWA.indexOf(String(o.status).toLowerCase()) > -1 ? String(o.status).toLowerCase() : 'aktif';
  if (o.status === 'aktif') { o.tgl_mutasi = ''; o.ket_mutasi = ''; o.sekolah_tujuan = ''; o.no_surat_pindah = ''; }
  else if (!o.tgl_mutasi) o.tgl_mutasi = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  return o;
}

function apiSimpanSiswa_(d, user) {
  wajib_(d, ['nama']);
  var s = normalSiswa_(d);
  if (s.nisn && !/^\d{10}$/.test(s.nisn)) throw Gagal('NISN harus 10 digit angka.', 'VALIDASI');
  var id = d.id || uid_('s_');
  var dup = bacaTabel_('Siswa').filter(function (x) { return x.id !== id && s.nisn && String(x.nisn) === s.nisn; });
  if (dup.length) throw Gagal('NISN ' + s.nisn + ' sudah dipakai oleh ' + dup[0].nama + '.', 'VALIDASI');
  var lama = cariId_('Siswa', id);
  s.id = id;
  s.dibuat_at = lama ? lama.dibuat_at : nowIso_();
  upsert_('Siswa', 'id', [s]);
  if (s.status !== 'aktif') {
    // P4.2 mutasi: keluarkan dari rombel tahun ajaran aktif (nilai tetap tersimpan sebagai arsip)
    var per = periodeAktif_(), rbTA = {};
    bacaTabel_('Rombel').forEach(function (r) { if (!per || r.tahun_ajaran === per.tahun_ajaran) rbTA[r.id] = 1; });
    var keluar = bacaTabel_('Anggota').filter(function (a) { return a.siswa_id === id && rbTA[a.rombel_id] && a.status !== 'keluar'; })
      .map(function (a) { return { id: a.id, status: 'keluar' }; });
    if (keluar.length) upsert_('Anggota', 'id', keluar, ['status']);
  } else if (d.rombel_id) tambahKeRombel_(d.rombel_id, [id]);
  if (lama && String(lama.status || 'aktif') !== s.status) audit_(user, 'MUTASI_SISWA', 'Siswa', id, { nama: s.nama, dari: lama.status || 'aktif', ke: s.status, tanggal: s.tgl_mutasi, ket: s.ket_mutasi });
  else audit_(user, lama ? 'UBAH_SISWA' : 'TAMBAH_SISWA', 'Siswa', id, { nama: s.nama, nisn: s.nisn });
  return s;
}

/** Import massal (dari Excel/CSV di frontend). Upsert idempoten berbasis NISN, lalu NIS, lalu nama. */
function apiImportSiswa_(d, user) {
  var rows = (d.rows || []).map(normalSiswa_).filter(function (r) { return r.nama; });
  if (!rows.length) throw Gagal('Tidak ada baris siswa yang valid (kolom nama wajib).', 'VALIDASI');
  var semua = bacaTabel_('Siswa');
  var byNisn = {}, byNis = {}, byNama = {};
  semua.forEach(function (s) {
    if (s.nisn) byNisn[String(s.nisn)] = s;
    if (s.nis) byNis[String(s.nis)] = s;
    byNama[String(s.nama).toLowerCase()] = s;
  });
  var res = { inserted: 0, updated: 0, skipped: 0, invalid: [] }, items = [], idsRombel = [], dilihat = {};
  rows.forEach(function (r, i) {
    if (r.nisn && !/^\d{10}$/.test(r.nisn)) { res.invalid.push('Baris ' + (i + 1) + ': NISN "' + r.nisn + '" bukan 10 digit'); res.skipped++; return; }
    var kunci = r.nisn || r.nis || r.nama.toLowerCase();
    if (dilihat[kunci]) { res.skipped++; return; }
    dilihat[kunci] = 1;
    var ada = (r.nisn && byNisn[r.nisn]) || (r.nis && byNis[r.nis]) || (!r.nisn && !r.nis && byNama[r.nama.toLowerCase()]);
    if (ada) {
      var patch = { id: ada.id }, berubah = false;
      KOLOM_SISWA.forEach(function (k) {
        if (k === 'status') return;
        if (r[k] && String(ada[k]) !== r[k]) { patch[k] = r[k]; berubah = true; }
      });
      if (berubah) { items.push(patch); res.updated++; } else res.skipped++;
      if (String(ada.status || 'aktif') === 'aktif') idsRombel.push(ada.id);
    } else {
      r.id = uid_('s_');
      r.dibuat_at = nowIso_();
      items.push(r);
      idsRombel.push(r.id);
      res.inserted++;
    }
  });
  if (!d.dryRun) {
    var baru = items.filter(function (x) { return x.nama && x.dibuat_at; });
    var patch = items.filter(function (x) { return !x.dibuat_at; });
    if (baru.length) tambah_('Siswa', baru);
    if (patch.length) upsert_('Siswa', 'id', patch, KOLOM_SISWA);
    if (d.rombel_id && idsRombel.length) tambahKeRombel_(d.rombel_id, idsRombel);
    audit_(user, 'IMPORT_SISWA', 'Siswa', d.rombel_id || '', { inserted: res.inserted, updated: res.updated });
  }
  res.dryRun = !!d.dryRun;
  return res;
}

function apiBuatPinOrtu_(d, user) {
  var ids = d.siswa_ids || [];
  if (!ids.length) throw Gagal('Pilih siswa terlebih dahulu.', 'VALIDASI');
  if (ids.length > 60) throw Gagal('Maksimal 60 siswa per proses.', 'VALIDASI');
  var peta = petaId_('Siswa'), out = [], obj = {};
  ids.forEach(function (id) {
    var s = peta[id];
    if (!s) return;
    var pin = pinAcak_(8), salt = Utilities.getUuid();   // 8 angka: 100× lebih sulit ditebak daripada 6
    obj['PW_ortu_' + id] = salt + ':' + hashPass_(pin, salt);
    out.push({ siswa_id: id, nama: s.nama, nisn: s.nisn, pin: pin });
  });
  setProps_(obj);
  out.forEach(function (o) { revokeAll_(o.siswa_id); });
  audit_(user, 'BUAT_PIN_ORTU', 'Siswa', '', { jumlah: out.length });
  return out;
}

/* ---------- Rombel & anggota ---------- */
function apiSimpanRombel_(d, user) {
  wajib_(d, ['tahun_ajaran', 'tingkat', 'nama']);
  var t = Number(d.tingkat);
  if (!(t >= 1 && t <= 6)) throw Gagal('Tingkat kelas SD harus 1 sampai 6.', 'VALIDASI');
  var id = d.id || uid_('rb_');
  var dup = bacaTabel_('Rombel').filter(function (r) { return r.id !== id && r.tahun_ajaran === str_(d.tahun_ajaran) && String(r.nama).toLowerCase() === str_(d.nama).toLowerCase(); });
  if (dup.length) throw Gagal('Rombel ' + d.nama + ' sudah ada di tahun ajaran ' + d.tahun_ajaran + '.', 'VALIDASI');
  var lama = cariId_('Rombel', id);
  var row = { id: id, tahun_ajaran: str_(d.tahun_ajaran), tingkat: t, nama: str_(d.nama), fase: d.fase || faseDari_(t), wali_id: str_(d.wali_id) };
  upsert_('Rombel', 'id', [row]);
  if (!lama && d.buatMapel !== false) {
    var pd = pengaturan_(), bb = bobotBawaan_();
    var mrs = bacaTabel_('Mapel').filter(function (m) { return bool_(m.aktif) && mapelCocokTingkat_(m, t); }).map(function (m) {
      return { id: uid_('mr_'), rombel_id: id, mapel_id: m.id, guru_id: '', kktp: Number(pd.kktp_default) || 75, bobot_tp: bb[0], bobot_lm: bb[1], bobot_as: bb[2], peserta: '' };
    });
    tambah_('MapelRombel', mrs);
  }
  audit_(user, lama ? 'UBAH_ROMBEL' : 'TAMBAH_ROMBEL', 'Rombel', id, row);
  return row;
}

function apiHapusRombel_(d, user) {
  var aktif = bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === d.id && a.status !== 'keluar'; });
  if (aktif.length) throw Gagal('Rombel masih berisi ' + aktif.length + ' siswa. Kosongkan anggota dulu.', 'VALIDASI');
  hapusWhere_('MapelRombel', function (m) { return m.rombel_id === d.id; });
  hapusWhere_('Rombel', function (r) { return r.id === d.id; });
  audit_(user, 'HAPUS_ROMBEL', 'Rombel', d.id);
  return true;
}

function nomoriUlang_(rombelId, daftar) {
  var peta = petaId_('Siswa');
  var aktif = daftar.filter(function (a) { return a.status !== 'keluar'; });
  aktif.sort(function (a, b) { return String((peta[a.siswa_id] || {}).nama).localeCompare(String((peta[b.siswa_id] || {}).nama), 'id'); });
  aktif.forEach(function (a, i) { a.no_absen = i + 1; });
  return daftar;
}

function tambahKeRombel_(rombelId, siswaIds) {
  var rb = cariId_('Rombel', rombelId);
  if (!rb) throw Gagal('Rombel tujuan tidak ditemukan.', 'DATA');
  var semua = bacaTabel_('Anggota');
  var rbSeTA = {};
  bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === rb.tahun_ajaran) rbSeTA[r.id] = r; });
  // v1.7.0: rombel tujuan & rombel asal tidak boleh sedang diperiksa kepala sekolah
  var diperiksa = {};
  siswaIds.forEach(function (sid) {
    semua.forEach(function (a) { if (a.siswa_id === sid && rbSeTA[a.rombel_id] && a.status !== 'keluar' && a.rombel_id !== rombelId) diperiksa[a.rombel_id] = 1; });
  });
  var sudahDi = {};
  semua.forEach(function (a) { if (a.rombel_id === rombelId && a.status !== 'keluar') sudahDi[a.siswa_id] = 1; });
  if (siswaIds.some(function (sid) { return !sudahDi[sid]; })) cekTidakDiajukan_(rombelId, 'anggota kelas');
  Object.keys(diperiksa).forEach(function (rid) { cekTidakDiajukan_(rid, 'anggota kelas'); });
  var patch = [], baru = [];
  siswaIds.forEach(function (sid) {
    var di = semua.filter(function (a) { return a.siswa_id === sid && rbSeTA[a.rombel_id] && a.status !== 'keluar'; });
    di.forEach(function (a) { if (a.rombel_id !== rombelId) patch.push({ id: a.id, status: 'keluar' }); });
    var sudah = semua.filter(function (a) { return a.siswa_id === sid && a.rombel_id === rombelId; })[0];
    if (sudah) { if (sudah.status === 'keluar') patch.push({ id: sudah.id, status: 'aktif' }); }
    else baru.push({ id: uid_('ag_'), rombel_id: rombelId, siswa_id: sid, no_absen: '', status: 'aktif' });
  });
  if (patch.length) upsert_('Anggota', 'id', patch, ['status']);
  if (baru.length) tambah_('Anggota', baru);
  var daftar = nomoriUlang_(rombelId, bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rombelId; }).map(copy_));
  upsert_('Anggota', 'id', daftar.map(function (a) { return { id: a.id, no_absen: a.no_absen }; }), ['no_absen']);
}

function apiSetAnggota_(d, user) {
  var rb = cariId_('Rombel', d.rombel_id);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  var ingin = d.siswa_ids || [];
  var semua = bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rb.id; });
  var keluar = semua.filter(function (a) { return a.status !== 'keluar' && ingin.indexOf(a.siswa_id) < 0; })
    .map(function (a) { return { id: a.id, status: 'keluar' }; });
  if (keluar.length) cekTidakDiajukan_(rb.id, 'anggota kelas');
  if (keluar.length) upsert_('Anggota', 'id', keluar, ['status']);
  if (ingin.length) tambahKeRombel_(rb.id, ingin);
  audit_(user, 'SET_ANGGOTA', 'Rombel', rb.id, { jumlah: ingin.length });
  return apiRombelDetail_({ rombel_id: rb.id }, user);
}

function apiNaikKelas_(d, user) {
  if (!d.ke_rombel_id || !(d.siswa_ids || []).length) throw Gagal('Pilih rombel tujuan dan siswa.', 'VALIDASI');
  tambahKeRombel_(d.ke_rombel_id, d.siswa_ids);
  audit_(user, 'NAIK_KELAS', 'Rombel', d.ke_rombel_id, { dari: d.dari_rombel_id, jumlah: d.siswa_ids.length });
  return true;
}

function apiRombelDetail_(d, user) {
  var rb = aksesRombel_(user, d.rombel_id, false);
  var peta = petaId_('Siswa');
  var anggota = bacaTabel_('Anggota').filter(function (a) { return a.rombel_id === rb.id && a.status !== 'keluar'; })
    .map(function (a) {
      var s = peta[a.siswa_id] || {};
      return { id: a.id, siswa_id: a.siswa_id, no_absen: Number(a.no_absen) || 0, status: a.status,
        nama: s.nama, panggilan: s.panggilan, nisn: s.nisn, nis: s.nis, jk: s.jk, agama: s.agama };
    })
    .sort(function (a, b) { return a.no_absen - b.no_absen; });
  return { rombel: copy_(rb), anggota: anggota };
}

/* ---------- Mapel, pengampu, ekskul ---------- */
/** v1.10.0: tingkat kelas sebuah mapel ("5,6"); kosong = semua tingkat. */
function normTingkat_(v) {
  if (Array.isArray(v) && !v.length) throw Gagal('Pilih minimal satu tingkat kelas untuk mapel ini.', 'VALIDASI');
  var a = (Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map(Number)
    .filter(function (n) { return n >= 1 && n <= 6 && n === Math.floor(n); });
  a = a.filter(function (n, i) { return a.indexOf(n) === i; }).sort();
  return a.length === 6 ? '' : a.join(',');
}
/** Daftar tingkat sebuah mapel sebagai angka. Dipisah selain angka agar "5,6" yang terbaca Sheets sebagai 5.6 tetap benar. */
function tingkatMapel_(mapel) {
  return str_(mapel && mapel.tingkat_kelas).split(/[^0-9]+/).filter(Boolean).map(Number);
}
function mapelCocokTingkat_(mapel, tingkat) {
  var t = tingkatMapel_(mapel);
  return !t.length || t.indexOf(Number(tingkat)) > -1;
}

function apiSimpanMapel_(d, user) {
  wajib_(d, ['nama']);
  var kel = ['umum', 'agama', 'seni', 'mulok'].indexOf(d.kelompok) > -1 ? d.kelompok : 'umum';
  if (kel === 'agama' && !d.agama) throw Gagal('Mapel agama wajib memilih agama.', 'VALIDASI');
  var id = d.id || uid_('mp_');
  var row = { id: id, nama: str_(d.nama), singkatan: str_(d.singkatan), kelompok: kel, agama: kel === 'agama' ? str_(d.agama) : '',
    urutan: Number(d.urutan) || 99, aktif: d.aktif === undefined ? true : bool_(d.aktif),
    tingkat_kelas: d.tingkat_kelas === undefined ? str_((cariId_('Mapel', id) || {}).tingkat_kelas) : normTingkat_(d.tingkat_kelas) };
  upsert_('Mapel', 'id', [row]);
  audit_(user, 'SIMPAN_MAPEL', 'Mapel', id, row);
  return row;
}

function apiSimpanMapelRombel_(d, user) {
  var bb = bobotBawaan_();
  var items = (d.items || [d]).map(function (x) {
    if (!x.rombel_id || !x.mapel_id) throw Gagal('Rombel dan mapel wajib diisi.', 'VALIDASI');
    var bobot = ['bobot_tp', 'bobot_lm', 'bobot_as'].map(function (k, i) { return x[k] === undefined ? bb[i] : Number(x[k]); });
    if (bobot.some(function (b) { return isNaN(b) || b < 0 || b > 10; })) throw Gagal('Bobot harus angka 0–10.', 'VALIDASI');
    var kktp = x.kktp === undefined ? 75 : Number(x.kktp);
    if (isNaN(kktp) || kktp < 0 || kktp > 100) throw Gagal('KKTP harus 0–100.', 'VALIDASI');
    var id = x.id;
    if (!id) {
      var sama = bacaTabel_('MapelRombel').filter(function (m) { return m.rombel_id === x.rombel_id && m.mapel_id === x.mapel_id; })[0];
      id = sama ? sama.id : uid_('mr_');
    }
    var baru = { id: id, rombel_id: x.rombel_id, mapel_id: x.mapel_id, guru_id: str_(x.guru_id), kktp: kktp,
      bobot_tp: bobot[0], bobot_lm: bobot[1], bobot_as: bobot[2],
      peserta: Array.isArray(x.peserta) ? x.peserta.join(',') : str_(x.peserta) };
    var lamaMr = cariId_('MapelRombel', id);
    if (!lamaMr) {
      var mpB = cariId_('Mapel', x.mapel_id), rbB = cariId_('Rombel', x.rombel_id);
      if (mpB && rbB && !mapelCocokTingkat_(mpB, rbB.tingkat)) {
        throw Gagal(mpB.nama + ' hanya untuk kelas ' + tingkatMapel_(mpB).join(', ') + ', tidak bisa ditambahkan ke ' + rbB.nama + '. Ubah tingkatnya di menu Mapel & Ekskul.', 'VALIDASI');
      }
    }
    var berubah = !lamaMr || ['kktp', 'bobot_tp', 'bobot_lm', 'bobot_as'].some(function (k) { return Number(lamaMr[k]) !== Number(baru[k]); }) ||
      String(lamaMr.peserta || '') !== baru.peserta;
    if (berubah) cekTidakDiajukan_(x.rombel_id, 'KKTP, bobot, atau peserta mapel');   // ganti guru pengampu tetap boleh
    return baru;
  });
  upsert_('MapelRombel', 'id', items);
  audit_(user, 'SIMPAN_PENGAMPU', 'MapelRombel', '', { jumlah: items.length });
  return items;
}

function apiHapusMapelRombel_(d, user) {
  hapusWhere_('MapelRombel', function (m) { return m.id === d.id; });
  audit_(user, 'HAPUS_PENGAMPU', 'MapelRombel', d.id);
  return true;
}

function apiSimpanEkskul_(d, user) {
  if (d.hapus) {
    hapusWhere_('Ekskul', function (e) { return e.id === d.id; });
    audit_(user, 'HAPUS_EKSKUL', 'Ekskul', d.id);
    return true;
  }
  wajib_(d, ['nama']);
  var row = { id: d.id || uid_('ek_'), nama: str_(d.nama), wajib: bool_(d.wajib), pembina: str_(d.pembina) };
  upsert_('Ekskul', 'id', [row]);
  audit_(user, 'SIMPAN_EKSKUL', 'Ekskul', row.id, row);
  return row;
}

/** v1.10.0: operator menerapkan satu pilihan bobot ke semua mapel-kelas tahun ajaran aktif (kelas yang terkunci dilewati). */
function apiTerapkanBobot_(d, user) {
  var b = normBobot_(d.bobot);
  var per = periodeAktif_();
  if (!per) throw Gagal('Belum ada periode aktif.', 'DATA');
  var rbTA = bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === per.tahun_ajaran; });
  var dilewati = [], bolehId = {};
  rbTA.forEach(function (r) {
    var st = statusRombel_(r.id, per.id);
    if (terkunci_(st.SAS) || (st.SAS && st.SAS.status === 'diajukan')) dilewati.push(r.nama); else bolehId[r.id] = 1;
  });
  var patch = bacaTabel_('MapelRombel').filter(function (m) { return bolehId[m.rombel_id]; })
    .filter(function (m) { return Number(m.bobot_tp) !== b[0] || Number(m.bobot_lm) !== b[1] || Number(m.bobot_as) !== b[2]; })
    .map(function (m) { return { id: m.id, bobot_tp: b[0], bobot_lm: b[1], bobot_as: b[2] }; });
  if (patch.length) upsert_('MapelRombel', 'id', patch, ['bobot_tp', 'bobot_lm', 'bobot_as']);
  if (d.jadikanBawaan) upsert_('Pengaturan', 'key', [{ key: 'bobot_bawaan', value: b.join(',') }], ['value']);
  audit_(user, 'TERAPKAN_BOBOT', 'MapelRombel', '', { bobot: b.join(','), diubah: patch.length, dilewati: dilewati });
  return { diubah: patch.length, dilewati: dilewati, bobot: b };
}

/** Guru (bukan operator) boleh mengubah bobot & KKTP mapel yang diampunya. */
function apiSimpanBobot_(d, user) {
  var a = aksesMr_(user, d.mr_id, true);
  cekTidakTerkunci_(a.mr.rombel_id, d.periode_id || (periodeAktif_() || {}).id, 'SAS');
  var patch = { id: a.mr.id };
  ['bobot_tp', 'bobot_lm', 'bobot_as', 'kktp'].forEach(function (k) {
    if (d[k] === undefined) return;
    var v = Number(d[k]);
    if (isNaN(v) || v < 0 || (k === 'kktp' ? v > 100 : v > 10)) throw Gagal('Nilai ' + k + ' tidak valid.', 'VALIDASI');
    patch[k] = v;
  });
  upsert_('MapelRombel', 'id', [patch], Object.keys(patch).filter(function (k) { return k !== 'id'; }));
  audit_(user, 'UBAH_BOBOT', 'MapelRombel', a.mr.id, patch);
  return copy_(cariId_('MapelRombel', a.mr.id));
}



// ==================== Nilai.gs ====================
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



// ==================== Rapor.gs ====================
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
  mrs = mrs.filter(function (m) { return petaMapel[m.mapel_id]; }).sort(function (a, b) {
    return (Number(petaMapel[a.mapel_id].urutan) || 99) - (Number(petaMapel[b.mapel_id].urutan) || 99);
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
  return { rombel: rb, mrs: mrs, petaMapel: petaMapel, petaSiswa: petaSiswa, anggota: anggota, hasil: hasil, pesertaMr: pesertaMr };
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
      mapel.push({ mr_id: m.id, nama: mp.nama, kelompok: mp.kelompok, na: jenis === 'STS' ? h.naSts : h.na, deskripsi: desk, kktp: m.kktp });
    });
    var w = wb.data[a.id] || {};
    var ekskul = (w.ekskul || []).map(function (e) {
      return { nama: (petaEk[e.id] || {}).nama || '-', predikat: e.predikat, keterangan: e.keterangan };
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
  return raporAtauBeku_(rb.id, periode.id, d.jenis === 'STS' ? 'STS' : 'SAS', d.anggota_ids || null);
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



// ==================== Kokurikuler.gs ====================
/* ######################## Kokurikuler ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Kokurikuler.gs (v1.15.0)
 *  Data kokurikuler seperti menu "Data Kokurikuler" e-Rapor:
 *   - Daftar Tema (operator)
 *   - Kegiatan kokurikuler per tema & fase
 *       lingkup 'rombel'   : satu kelas, dibuat & dinilai wali kelas (cara lama, tetap jalan)
 *       lingkup 'kelompok' : lintas kelas dalam satu fase, dibuat operator
 *   - Kelompok kokurikuler: siswa dari beberapa kelas + guru koordinator.
 *     Koordinator mengisi capaian per dimensi; wali kelas melihat dan boleh menulis catatan siswanya.
 *  Capaian & catatan tetap disimpan di blok Kegiatan (kunci = id kegiatan), jadi narasi rapor,
 *  salinan beku, portal orang tua, dan ekspor e-Rapor memakai jalur yang sama.
 * ============================================================
 */

var FASE_SD = ['A', 'B', 'C'];
var LINGKUP_KOKU = { rombel: 'Satu kelas', kelompok: 'Lintas kelas (kelompok)' };

/** Contoh tema awal (hanya diisi bila daftar tema masih kosong). Operator bebas mengubah/menonaktifkan. */
var TEMA_KOKU_CONTOH = [
  ['Gaya Hidup Berkelanjutan', 'Peduli lingkungan sekitar: memilah sampah, merawat tanaman, hemat air dan energi.', 'dm_d3,dm_d5,dm_d7'],
  ['Kearifan Lokal', 'Mengenal dan melestarikan budaya, pangan, permainan, dan cerita rakyat daerah.', 'dm_d2,dm_d4,dm_d8'],
  ['Bhinneka Tunggal Ika', 'Menghargai keberagaman agama, suku, dan budaya di sekolah dan masyarakat.', 'dm_d1,dm_d2,dm_d8'],
  ['Bangunlah Jiwa dan Raganya', 'Hidup sehat jasmani dan rohani: gizi seimbang, olahraga, dan kesehatan mental.', 'dm_d6,dm_d7'],
  ['Rekayasa dan Teknologi', 'Memecahkan masalah sehari-hari dengan merancang dan membuat karya sederhana.', 'dm_d3,dm_d4,dm_d5'],
  ['Kewirausahaan', 'Mengenal kegiatan ekonomi sederhana: membuat, menghitung, dan menawarkan produk.', 'dm_d4,dm_d6,dm_d8'],
  ['7 Kebiasaan Anak Indonesia Hebat', 'Bangun pagi, beribadah, berolahraga, makan sehat, gemar belajar, bermasyarakat, dan tidur cepat.', 'dm_d1,dm_d6,dm_d7']
];

function lingkupKoku_(k) { return k && k.lingkup === 'kelompok' ? 'kelompok' : 'rombel'; }

function idsDimensi_(v) {
  var ada = petaId_('Dimensi');
  var a = (Array.isArray(v) ? v : String(v || '').split(',')).map(str_).filter(function (x) { return x && ada[x]; });
  return a.filter(function (x, i) { return a.indexOf(x) === i; });
}

function normFase_(v, bolehKosong) {
  var f = str_(v).toUpperCase().replace(/^FASE\s*/, '');
  if (!f && bolehKosong) return '';
  if (FASE_SD.indexOf(f) < 0) throw Gagal('Fase harus A (kelas 1–2), B (kelas 3–4), atau C (kelas 5–6).', 'VALIDASI');
  return f;
}

/** "Fase A,B" → ['A','B']; kosong = semua fase. */
function faseTema_(t) { return str_(t && t.fase).toUpperCase().split(/[^ABC]+/).filter(Boolean); }

function temaCocokFase_(t, fase) { var f = faseTema_(t); return !f.length || !fase || f.indexOf(fase) > -1; }

function temaKokuSemua_() {
  return bacaTabel_('TemaKoku').map(function (t) {
    var o = copy_(t); o.aktif = str_(t.aktif) === '' ? true : bool_(t.aktif);
    o.dimensi_ids = String(t.dimensi_ids || '').split(',').filter(Boolean);
    return o;
  }).sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99) || String(a.nama).localeCompare(String(b.nama)); });
}

function cariTemaNama_(nama) {
  var n = str_(nama).toLowerCase();
  if (!n) return null;
  return bacaTabel_('TemaKoku').filter(function (t) { return str_(t.nama).toLowerCase() === n; })[0] || null;
}

/** Nama tema untuk ditampilkan: dari daftar tema bila terhubung, selain itu teks lama. */
function namaTemaKegiatan_(k, petaTema) {
  var t = k.tema_id && (petaTema || petaId_('TemaKoku'))[k.tema_id];
  return t ? t.nama : str_(k.tema);
}

/* ============================================================
 *  KELOMPOK
 * ============================================================ */
function kelompokKoku_(filter) {
  return bacaTabel_('KelompokKoku').filter(function (g) { return !filter || filter(g); }).map(function (g) {
    var o = copy_(g);
    o.anggota_ids = String(g.anggota_ids || '').split(',').filter(Boolean);
    return o;
  });
}

/** Peta anggota_id → kelompok untuk satu kegiatan. */
function petaKelompok_(kegiatanId) {
  var m = {};
  kelompokKoku_(function (g) { return g.kegiatan_id === kegiatanId; }).forEach(function (g) {
    g.anggota_ids.forEach(function (aid) { m[aid] = g; });
  });
  return m;
}

/** Peta anggota_id → baris Anggota (siswa aktif) untuk semua kelas tahun ajaran periode. */
function anggotaTA_(periode) {
  var rb = {};
  bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === periode.tahun_ajaran) rb[r.id] = r; });
  var m = {};
  bacaTabel_('Anggota').forEach(function (a) { if (rb[a.rombel_id] && a.status !== 'keluar') m[a.id] = { a: a, rb: rb[a.rombel_id] }; });
  return m;
}

/** Kegiatan lintas kelas pada satu periode (blok lengkap). */
function kegiatanLintas_(periodeId) {
  var ids = ringkasBlok_('Kegiatan', 8).filter(function (k) { return !str_(k.rombel_id) && k.periode_id === periodeId; })
    .map(function (k) { return String(k.id); });
  var blok = bacaBlok_('Kegiatan', ids);
  return ids.map(function (id) { return blok[id]; }).filter(Boolean).map(normKegiatan_);
}

function normKegiatan_(k) {
  k.nilai = k.nilai || {};
  k.catatan = k.catatan || {};
  k.dimensi_ids = Array.isArray(k.dimensi_ids) ? k.dimensi_ids : String(k.dimensi_ids || '').split(',').filter(Boolean);
  k.lingkup = lingkupKoku_(k);
  return k;
}

/** Rombel yang siswanya ikut sebuah kegiatan lintas kelas (untuk cek kunci rapor). */
function rombelPesertaKegiatan_(kegiatanId) {
  var peta = {}, ag = petaId_('Anggota');
  kelompokKoku_(function (g) { return g.kegiatan_id === kegiatanId; }).forEach(function (g) {
    g.anggota_ids.forEach(function (aid) { if (ag[aid]) peta[ag[aid].rombel_id] = 1; });
  });
  return Object.keys(peta);
}

function cekRombelTidakTerkunci_(rombelIds, periodeId, apa) {
  rombelIds.forEach(function (rid) {
    var st = statusRombel_(rid, periodeId).SAS;
    if (terkunci_(st)) {
      var rb = cariId_('Rombel', rid) || {};
      throw Gagal('Rapor akhir semester ' + (rb.nama || '') + ' sudah ' + st.status + ', jadi ' + apa + ' tidak bisa diubah. ' +
        'Minta kepala sekolah mengembalikan pengajuan atau operator membuka kunci.', 'TERKUNCI');
    }
  });
}

/* ============================================================
 *  API: DATA KOKURIKULER (operator mengelola, staf lain melihat)
 * ============================================================ */
function apiDataKoku_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var petaPeng = petaId_('Pengguna'), ta = anggotaTA_(periode), petaSiswa = petaId_('Siswa');
  var keg = kegiatanLintas_(periode.id);
  var kel = kelompokKoku_(function (g) { return g.periode_id === periode.id; });
  // ringkasan kegiatan per kelas (lingkup rombel) untuk tab Kegiatan
  var rbTA = {};
  bacaTabel_('Rombel').forEach(function (r) { if (r.tahun_ajaran === periode.tahun_ajaran) rbTA[r.id] = r; });
  var perKelas = ringkasBlok_('Kegiatan', 8).filter(function (k) { return str_(k.rombel_id) && k.periode_id === periode.id && rbTA[k.rombel_id]; });
  var blokKelas = bacaBlok_('Kegiatan', perKelas.map(function (k) { return String(k.id); }));
  var petaTema = petaId_('TemaKoku');
  var siswaRingkas = {};
  Object.keys(ta).forEach(function (aid) {
    var x = ta[aid], s = petaSiswa[x.a.siswa_id] || {};
    siswaRingkas[aid] = { id: aid, nama: s.nama || '-', no_absen: Number(x.a.no_absen) || 0, rombel_id: x.rb.id, rombel: x.rb.nama,
      tingkat: Number(x.rb.tingkat), fase: x.rb.fase || faseDari_(x.rb.tingkat), status: x.a.status };
  });
  return {
    periode_id: periode.id,
    tema: temaKokuSemua_(),
    kegiatan: keg.map(function (k) {
      var g = kel.filter(function (x) { return x.kegiatan_id === k.id; });
      var peserta = [].concat.apply([], g.map(function (x) { return x.anggota_ids; }));
      var dinilai = peserta.filter(function (aid) { return Object.keys(k.nilai[aid] || {}).length; }).length;
      return { id: k.id, judul: k.judul, tema_id: k.tema_id || '', tema: namaTemaKegiatan_(k, petaTema), fase: k.fase, deskripsi: k.deskripsi,
        dimensi_ids: k.dimensi_ids, lingkup: 'kelompok', jumlah_kelompok: g.length, jumlah_siswa: peserta.length, dinilai: dinilai };
    }),
    kegiatanKelas: perKelas.map(function (r) { return blokKelas[String(r.id)]; }).filter(Boolean).map(normKegiatan_).map(function (k) {
      var rb = rbTA[k.rombel_id] || {};
      return { id: k.id, judul: k.judul, tema: namaTemaKegiatan_(k, petaTema), tema_id: k.tema_id || '', rombel_id: k.rombel_id, rombel: rb.nama,
        fase: k.fase || rb.fase || faseDari_(rb.tingkat), dimensi_ids: k.dimensi_ids, lingkup: 'rombel',
        dinilai: Object.keys(k.nilai).filter(function (aid) { return Object.keys(k.nilai[aid] || {}).length; }).length };
    }),
    kelompok: kel.map(function (g) {
      return { id: g.id, kegiatan_id: g.kegiatan_id, nama: g.nama, koordinator_id: g.koordinator_id,
        koordinator: (petaPeng[g.koordinator_id] || {}).nama || '', anggota_ids: g.anggota_ids.filter(function (aid) { return ta[aid]; }) };
    }),
    siswa: punya_(user, 'operator') ? siswaRingkas : undefined,
    bisaKelola: punya_(user, 'operator')
  };
}

function apiSimpanTemaKoku_(d, user) {
  wajib_(d, ['nama']);
  var nama = str_(d.nama).slice(0, 120);
  var sama = cariTemaNama_(nama);
  if (sama && sama.id !== d.id) throw Gagal('Tema "' + nama + '" sudah ada.', 'VALIDASI');
  var lama = d.id ? cariId_('TemaKoku', d.id) : null;
  if (d.id && !lama) throw Gagal('Tema tidak ditemukan.', 'DATA');
  var fase = (Array.isArray(d.fase) ? d.fase : String(d.fase || '').split(/[^A-Za-z]+/)).map(function (f) { return str_(f).toUpperCase(); })
    .filter(function (f) { return FASE_SD.indexOf(f) > -1; });
  fase = fase.filter(function (f, i) { return fase.indexOf(f) === i; }).sort();
  var row = {
    id: lama ? lama.id : uid_('tm_'), nama: nama, deskripsi: str_(d.deskripsi).slice(0, 600),
    fase: fase.length === 3 ? '' : fase.join(','), dimensi_ids: idsDimensi_(d.dimensi_ids).join(','),
    urutan: d.urutan !== undefined && d.urutan !== '' ? Number(d.urutan) || 0 : (lama ? lama.urutan : bacaTabel_('TemaKoku').length + 1),
    aktif: d.aktif === undefined ? (lama ? lama.aktif : true) : bool_(d.aktif),
    dibuat_at: lama ? lama.dibuat_at : nowIso_()
  };
  upsert_('TemaKoku', 'id', [row]);
  audit_(user, lama ? 'UBAH_TEMA_KOKU' : 'TAMBAH_TEMA_KOKU', 'TemaKoku', row.id, { nama: row.nama });
  return row;
}

function apiHapusTemaKoku_(d, user) {
  var t = cariId_('TemaKoku', d.id);
  if (!t) throw Gagal('Tema tidak ditemukan.', 'DATA');
  var dipakai = ringkasBlok_('Kegiatan', 8).length ? kegiatanDenganTema_(t.id) : 0;
  if (dipakai) throw Gagal('Tema "' + t.nama + '" dipakai ' + dipakai + ' kegiatan, jadi tidak bisa dihapus. Nonaktifkan saja agar tidak muncul di pilihan.', 'DIPAKAI');
  hapusWhere_('TemaKoku', function (x) { return String(x.id) === String(t.id); });
  audit_(user, 'HAPUS_TEMA_KOKU', 'TemaKoku', t.id, { nama: t.nama });
  return true;
}

/** Jumlah kegiatan (semua periode) yang merujuk sebuah tema. Kolom tema_id ada di luar kolom ringkas → baca bloknya. */
function kegiatanDenganTema_(temaId) {
  var ids = ringkasBlok_('Kegiatan', 8).map(function (k) { return String(k.id); });
  var blok = bacaBlok_('Kegiatan', ids), n = 0;
  ids.forEach(function (id) { if (blok[id] && String(blok[id].tema_id) === String(temaId)) n++; });
  return n;
}

/** Tema yang dikirim klien (id atau teks) → { tema_id, tema }. */
function temaDariMasukan_(d, fase) {
  if (str_(d.tema_id)) {
    var t = cariId_('TemaKoku', d.tema_id);
    if (!t) throw Gagal('Tema tidak ditemukan. Muat ulang halaman.', 'DATA');
    if (fase && !temaCocokFase_(t, fase)) throw Gagal('Tema "' + t.nama + '" tidak disediakan untuk Fase ' + fase + '.', 'VALIDASI');
    return { tema_id: t.id, tema: t.nama };
  }
  var teks = str_(d.tema).slice(0, 200);
  var cocok = cariTemaNama_(teks);
  return cocok ? { tema_id: cocok.id, tema: cocok.nama } : { tema_id: '', tema: teks };
}

/** Operator: kegiatan lintas kelas untuk satu fase. */
function apiSimpanKegiatanLintas_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  wajib_(d, ['judul']);
  var fase = normFase_(d.fase);
  var dims = idsDimensi_(d.dimensi_ids);
  if (!dims.length) throw Gagal('Pilih minimal satu dimensi profil lulusan.', 'VALIDASI');
  var tema = temaDariMasukan_(d, fase);
  if (!tema.tema) throw Gagal('Pilih tema kegiatan.', 'VALIDASI');
  var lama = d.id ? bacaBlok_('Kegiatan', [d.id])[d.id] || null : null;
  if (d.id && !lama) throw Gagal('Kegiatan tidak ditemukan.', 'DATA');
  if (lama && str_(lama.rombel_id)) throw Gagal('Kegiatan ini milik satu kelas. Ubah dari menu Kokurikuler wali kelas.', 'DATA');
  if (lama) {
    cekRombelTidakTerkunci_(rombelPesertaKegiatan_(lama.id), periode.id, 'kegiatan "' + lama.judul + '"');
    if (lama.fase && lama.fase !== fase && kelompokKoku_(function (g) { return g.kegiatan_id === lama.id && g.anggota_ids.length; }).length) {
      throw Gagal('Fase tidak bisa diganti karena kelompok sudah berisi siswa. Kosongkan kelompok dulu.', 'VALIDASI');
    }
  }
  var row = {
    id: lama ? lama.id : uid_('kg_'), rombel_id: '', periode_id: lama ? lama.periode_id : periode.id,
    judul: str_(d.judul).slice(0, 200), tema: tema.tema, tema_id: tema.tema_id, deskripsi: str_(d.deskripsi).slice(0, 2000),
    dimensi_ids: dims.join(','), updated_at: nowIso_(), fase: fase, lingkup: 'kelompok',
    nilai: lama ? (lama.nilai || {}) : {}, catatan: lama ? (lama.catatan || {}) : {}
  };
  pastikanHeader_('Kegiatan');
  tulisBlok_('Kegiatan', row);
  audit_(user, lama ? 'UBAH_KEGIATAN' : 'TAMBAH_KEGIATAN', 'Kegiatan', row.id, { judul: row.judul, lingkup: 'kelompok', fase: fase });
  row.dimensi_ids = dims;
  return row;
}

function apiSimpanKelompokKoku_(d, user) {
  var k = bacaBlok_('Kegiatan', [d.kegiatan_id])[d.kegiatan_id];
  if (!k || lingkupKoku_(k) !== 'kelompok') throw Gagal('Kegiatan lintas kelas tidak ditemukan.', 'DATA');
  var periode = cariPeriode_(k.periode_id);
  wajib_(d, ['nama']);
  var lama = d.id ? kelompokKoku_(function (g) { return g.id === d.id; })[0] : null;
  if (d.id && !lama) throw Gagal('Kelompok tidak ditemukan.', 'DATA');
  var koor = str_(d.koordinator_id);
  if (!koor) throw Gagal('Pilih guru koordinator kelompok.', 'VALIDASI');
  var pk = cariId_('Pengguna', koor);
  var pr = pk ? peranList_(pk.peran) : [];
  if (!pk || !bool_(pk.aktif === '' ? true : pk.aktif) || pr.indexOf('superadmin') > -1 || !pr.some(function (x) { return ['guru', 'kepsek', 'operator'].indexOf(x) > -1; })) {
    throw Gagal('Koordinator harus akun guru/staf yang aktif.', 'VALIDASI');
  }
  var ta = anggotaTA_(periode), lain = {};
  kelompokKoku_(function (g) { return g.kegiatan_id === k.id && (!lama || g.id !== lama.id); }).forEach(function (g) {
    g.anggota_ids.forEach(function (aid) { lain[aid] = g.nama; });
  });
  var ps = petaId_('Siswa');
  var anggota = (Array.isArray(d.anggota_ids) ? d.anggota_ids : String(d.anggota_ids || '').split(',')).map(str_).filter(Boolean);
  anggota = anggota.filter(function (x, i) { return anggota.indexOf(x) === i; });
  if (anggota.length > 400) throw Gagal('Satu kelompok paling banyak 400 siswa.', 'VALIDASI');
  anggota.forEach(function (aid) {
    var x = ta[aid];
    if (!x) throw Gagal('Ada siswa yang tidak terdaftar di kelas tahun ajaran ' + periode.tahun_ajaran + '. Muat ulang halaman.', 'DATA');
    var f = x.rb.fase || faseDari_(x.rb.tingkat);
    if (f !== k.fase) throw Gagal((ps[x.a.siswa_id] || {}).nama + ' (' + x.rb.nama + ') bukan siswa Fase ' + k.fase + '.', 'VALIDASI');
    if (lain[aid]) throw Gagal((ps[x.a.siswa_id] || {}).nama + ' sudah masuk kelompok "' + lain[aid] + '" pada kegiatan ini.', 'VALIDASI');
  });
  // siswa yang ditambah/dikeluarkan memengaruhi rapor kelasnya → kelas itu tidak boleh sedang diajukan/terkunci
  var sebelum = lama ? lama.anggota_ids : [];
  var berubah = anggota.filter(function (a) { return sebelum.indexOf(a) < 0; }).concat(sebelum.filter(function (a) { return anggota.indexOf(a) < 0; }));
  var rbUbah = {};
  berubah.forEach(function (aid) { if (ta[aid]) rbUbah[ta[aid].rb.id] = 1; });
  cekRombelTidakTerkunci_(Object.keys(rbUbah), periode.id, 'anggota kelompok kokurikuler');
  var row = { id: lama ? lama.id : uid_('kk_'), kegiatan_id: k.id, periode_id: k.periode_id, nama: str_(d.nama).slice(0, 80),
    koordinator_id: koor, anggota_ids: anggota.join(','), updated_at: nowIso_() };
  upsert_('KelompokKoku', 'id', [row]);
  audit_(user, lama ? 'UBAH_KELOMPOK_KOKU' : 'TAMBAH_KELOMPOK_KOKU', 'KelompokKoku', row.id,
    { nama: row.nama, kegiatan: k.judul, koordinator: pk.nama, jumlah: anggota.length });
  row.anggota_ids = anggota;
  row.koordinator = pk.nama;
  return row;
}

function apiHapusKelompokKoku_(d, user) {
  var g = kelompokKoku_(function (x) { return x.id === d.id; })[0];
  if (!g) throw Gagal('Kelompok tidak ditemukan.', 'DATA');
  var ag = petaId_('Anggota'), rb = {};
  g.anggota_ids.forEach(function (aid) { if (ag[aid]) rb[ag[aid].rombel_id] = 1; });
  cekRombelTidakTerkunci_(Object.keys(rb), g.periode_id, 'kelompok "' + g.nama + '"');
  hapusWhere_('KelompokKoku', function (x) { return String(x.id) === String(g.id); });
  audit_(user, 'HAPUS_KELOMPOK_KOKU', 'KelompokKoku', g.id, { nama: g.nama, jumlah: g.anggota_ids.length });
  return true;
}

/* ============================================================
 *  API: INPUT CAPAIAN OLEH KOORDINATOR KELOMPOK
 * ============================================================ */
/** Kelompok yang boleh dinilai pengguna ini pada periode (operator: semua). */
function kelompokSaya_(user, periodeId) {
  var op = punya_(user, 'operator');
  return kelompokKoku_(function (g) { return g.periode_id === periodeId && (op || g.koordinator_id === user.u); });
}

function apiKokuKelompok_(d, user) {
  var periode = cariPeriode_(d.periode_id);
  var semua = kelompokSaya_(user, periode.id);
  var petaKeg = {};
  kegiatanLintas_(periode.id).forEach(function (k) { petaKeg[k.id] = k; });
  semua = semua.filter(function (g) { return petaKeg[g.kegiatan_id]; });
  var petaPeng = petaId_('Pengguna'), petaTema = petaId_('TemaKoku');
  var daftar = semua.map(function (g) {
    var k = petaKeg[g.kegiatan_id];
    return { id: g.id, nama: g.nama, kegiatan_id: k.id, kegiatan: k.judul, fase: k.fase, jumlah: g.anggota_ids.length,
      koordinator: (petaPeng[g.koordinator_id] || {}).nama || '',
      dinilai: g.anggota_ids.filter(function (aid) { return Object.keys(k.nilai[aid] || {}).length; }).length };
  });
  var pilih = semua.filter(function (g) { return g.id === d.kelompok_id; })[0] || semua[0];
  var out = { periode_id: periode.id, daftar: daftar, kelompok: null };
  if (!pilih) return out;
  var k = petaKeg[pilih.kegiatan_id], ta = anggotaTA_(periode), ps = petaId_('Siswa');
  var statusRb = {};
  var anggota = pilih.anggota_ids.filter(function (aid) { return ta[aid]; }).map(function (aid) {
    var x = ta[aid], s = ps[x.a.siswa_id] || {};
    if (statusRb[x.rb.id] === undefined) statusRb[x.rb.id] = terkunci_(statusRombel_(x.rb.id, periode.id).SAS);
    return { id: aid, nama: s.nama, panggilan: s.panggilan, no_absen: Number(x.a.no_absen) || 0, rombel_id: x.rb.id, rombel: x.rb.nama,
      terkunci: statusRb[x.rb.id] };
  }).sort(function (a, b) { return String(a.rombel).localeCompare(String(b.rombel), 'id', { numeric: true }) || a.no_absen - b.no_absen; });
  var nilai = {}, catatan = {};
  anggota.forEach(function (a) { if (k.nilai[a.id]) nilai[a.id] = k.nilai[a.id]; if (k.catatan[a.id]) catatan[a.id] = k.catatan[a.id]; });
  out.kelompok = {
    id: pilih.id, nama: pilih.nama, koordinator_id: pilih.koordinator_id, koordinator: (petaPeng[pilih.koordinator_id] || {}).nama || '',
    kegiatan: { id: k.id, judul: k.judul, tema: namaTemaKegiatan_(k, petaTema), fase: k.fase, deskripsi: k.deskripsi,
      dimensi_ids: k.dimensi_ids, nilai: nilai, catatan: catatan, lingkup: 'kelompok' },
    anggota: anggota,
    bisaTulis: punya_(user, 'operator') || pilih.koordinator_id === user.u
  };
  return out;
}

/**
 * Hak menulis capaian/catatan satu siswa pada kegiatan lintas kelas:
 *  - operator: semua; koordinator kelompok siswa itu: capaian & catatan; wali kelas siswa itu: catatan saja.
 * Mengembalikan pesan galat (string) atau '' bila boleh.
 */
function hakNilaiLintas_(user, kegiatan, aid, apa, peta) {
  var g = peta.kelompok[aid];
  if (!g) return 'Siswa ini tidak terdaftar di kelompok mana pun pada kegiatan "' + kegiatan.judul + '".';
  if (punya_(user, 'operator') || g.koordinator_id === user.u) return '';
  var a = peta.anggota[aid], rb = a && cariId_('Rombel', a.rombel_id);
  if (apa === '_catatan' && rb && rb.wali_id === user.u) return '';
  return apa === '_catatan' ? 'Hanya koordinator kelompok "' + g.nama + '" atau wali kelas siswa yang bisa menulis catatan ini.'
    : 'Hanya koordinator kelompok "' + g.nama + '" yang bisa mengisi capaian siswa ini.';
}

/* ============================================================
 *  KEGIATAN UNTUK SATU KELAS (dipakai rapor, kelengkapan, halaman wali)
 * ============================================================ */
/**
 * Kegiatan lintas kelas yang diikuti siswa kelas ini. Setiap kegiatan diberi `peserta` (anggota_id → kelompok)
 * yang hanya berisi siswa kelas ini, sehingga narasi rapor hanya dibuat untuk siswa yang benar-benar ikut.
 */
function kegiatanLintasRombel_(rombelId, periodeId) {
  var ids = {};
  anggotaRombel_(rombelId).forEach(function (a) { ids[a.id] = 1; });
  var kel = kelompokKoku_(function (g) { return g.periode_id === periodeId; });
  var perKeg = {};
  kel.forEach(function (g) {
    g.anggota_ids.forEach(function (aid) {
      if (!ids[aid]) return;
      (perKeg[g.kegiatan_id] = perKeg[g.kegiatan_id] || {})[aid] = g;
    });
  });
  var kid = Object.keys(perKeg);
  if (!kid.length) return [];
  var blok = bacaBlok_('Kegiatan', kid);
  return kid.map(function (id) { return blok[id]; }).filter(Boolean).map(normKegiatan_).map(function (k) {
    k.peserta = perKeg[k.id];
    return k;
  });
}

/* ============================================================
 *  MIGRASI DATA (dijalankan setupAppEnvironment; aman diulang)
 * ============================================================ */
function migrasiKokurikuler_() {
  var hasil = { tema_contoh: 0, tema_dari_kegiatan: 0, kegiatan_ditautkan: 0 };
  if (!bacaTabel_('TemaKoku').length) {
    tambah_('TemaKoku', TEMA_KOKU_CONTOH.map(function (t, i) {
      return { id: 'tm_contoh' + (i + 1), nama: t[0], deskripsi: t[1], fase: '', dimensi_ids: t[2], urutan: i + 1, aktif: true, dibuat_at: nowIso_() };
    }));
    hasil.tema_contoh = TEMA_KOKU_CONTOH.length;
  }
  var ringkas = ringkasBlok_('Kegiatan', 8);
  if (!ringkas.length) return hasil;
  var blok = bacaBlok_('Kegiatan', ringkas.map(function (k) { return String(k.id); }));
  var rb = petaId_('Rombel'), urut = bacaTabel_('TemaKoku').length;
  ringkas.forEach(function (r) {
    var k = blok[String(r.id)];
    if (!k) return;
    var ubah = false;
    if (!str_(k.lingkup)) { k.lingkup = str_(k.rombel_id) ? 'rombel' : 'kelompok'; ubah = true; }
    if (!str_(k.fase) && rb[k.rombel_id]) { k.fase = rb[k.rombel_id].fase || faseDari_(rb[k.rombel_id].tingkat); ubah = true; }
    if (!str_(k.tema_id) && str_(k.tema)) {
      var t = cariTemaNama_(k.tema);
      if (!t) {
        t = { id: uid_('tm_'), nama: str_(k.tema).slice(0, 120), deskripsi: '', fase: '', dimensi_ids: '', urutan: ++urut, aktif: true, dibuat_at: nowIso_() };
        tambah_('TemaKoku', [t]);
        hasil.tema_dari_kegiatan++;
      }
      k.tema_id = t.id;
      hasil.kegiatan_ditautkan++;
      ubah = true;
    }
    if (ubah) tulisBlok_('Kegiatan', k);
  });
  return hasil;
}

// ==================== Migrasi.gs ====================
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



// ==================== Notif.gs ====================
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



// ==================== Arsip.gs ====================
/* ######################## Arsip ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Arsip.gs (v1.11.0)
 *  Dokumen administrasi yang disusun dari data yang sudah ada:
 *   - buku induk peserta didik: riwayat rapor akhir semester yang
 *     SUDAH DISETUJUI (dibaca dari salinan beku RaporTerbit)
 *   - surat keterangan pindah (memakai data buku induk)
 *   - ekspor nilai ke Excel untuk diunggah ke aplikasi e-Rapor
 *   - retensi data: nomor HP & PIN orang tua siswa yang sudah
 *     pindah/keluar/lulus dihapus setelah N bulan (UU PDP)
 * ============================================================
 */

var BUKU_INDUK_MAKS = 40;

/** Identitas sekolah untuk kop dokumen. */
function kopSekolah_() {
  var p = pengaturan_(), o = {};
  ['nama_sekolah', 'npsn', 'nss', 'yayasan', 'alamat', 'desa', 'kecamatan', 'kota', 'provinsi', 'kode_pos', 'telepon', 'email',
    'website', 'kepala_sekolah', 'nip_kepsek', 'pemda', 'dinas', 'logo_url', 'logo_pemda_url', 'kertas'].forEach(function (k) { o[k] = str_(p[k]); });
  return o;
}

/**
 * Baca banyak baris blok sekaligus, dikelompokkan per rentang baris yang berdekatan.
 * Salinan beku satu kelas-semester tersimpan berurutan, jadi buku induk satu kelas (±25 siswa × 12 semester)
 * cukup dibaca dengan ±12 kali getRange, bukan 300 kali. Tidak memakai cache (datanya besar dan jarang dibaca ulang).
 */
function bacaBlokKelompok_(name, keys) {
  var out = {}, ix = indeksBlok_(name), sh = sh_(name), h = headers_(name);
  var baris = [];
  keys.forEach(function (k) { if (ix[k]) baris.push({ k: k, r: ix[k] }); });
  baris.sort(function (a, b) { return a.r - b.r; });
  var i = 0;
  while (i < baris.length) {
    var j = i;
    while (j + 1 < baris.length && baris[j + 1].r - baris[j].r <= 40 && baris[j + 1].r - baris[i].r < 200) j++;
    var mn = baris[i].r, vals = sh.getRange(mn, 1, baris[j].r - mn + 1, h.length).getValues();
    for (var x = i; x <= j; x++) out[baris[x].k] = blokDariBaris_(name, vals[baris[x].r - mn]);
    i = j + 1;
  }
  return out;
}

/** Status rapor akhir semester seluruh kelas-periode sekaligus: 'rombel|periode' → status. */
function petaStatusSAS_() {
  var m = {};
  bacaTabel_('StatusRapor').forEach(function (s) { if (s.jenis === 'SAS') m[s.rombel_id + '|' + s.periode_id] = s.status; });
  return m;
}

var LABEL_STATUS_RAPOR = { draft: 'belum diajukan', revisi: 'dikembalikan untuk revisi', diajukan: 'menunggu persetujuan', disetujui: 'disetujui', terkunci: 'disetujui & dikunci' };

/**
 * Buku induk: identitas, riwayat rapor akhir semester yang sudah disetujui, dan data mutasi.
 * d.siswa_ids (paling banyak 40) atau d.rombel_id (semua anggota aktif rombel itu, urut nomor absen).
 */
function apiBukuInduk_(d, user) {
  var ids = (d.siswa_ids || []).map(String);
  if (d.rombel_id) {
    if (!cariId_('Rombel', d.rombel_id)) throw Gagal('Rombel tidak ditemukan.', 'DATA');
    ids = anggotaRombel_(d.rombel_id).slice().sort(function (a, b) { return Number(a.no_absen) - Number(b.no_absen); })
      .map(function (a) { return String(a.siswa_id); });
  }
  if (!ids.length) throw Gagal('Pilih siswa terlebih dahulu.', 'VALIDASI');
  if (ids.length > BUKU_INDUK_MAKS) throw Gagal('Buku induk paling banyak ' + BUKU_INDUK_MAKS + ' siswa sekali proses. Pilih per kelas.', 'VALIDASI');
  var petaSiswa = petaId_('Siswa'), petaRombel = petaId_('Rombel'), status = petaStatusSAS_();
  var periode = bacaTabel_('Periode').slice().sort(function (a, b) { return (a.tahun_ajaran + a.semester) < (b.tahun_ajaran + b.semester) ? -1 : 1; });
  var dicari = {};
  ids.forEach(function (id) { dicari[id] = 1; });
  // riwayat kelas tiap siswa (termasuk keanggotaan yang sudah berakhir karena mutasi)
  var slot = {}, kunci = [];
  bacaTabel_('Anggota').forEach(function (a) {
    if (!dicari[a.siswa_id]) return;
    var rb = petaRombel[a.rombel_id];
    if (!rb) return;
    periode.forEach(function (p) {
      if (p.tahun_ajaran !== rb.tahun_ajaran) return;
      var k = kunciRT_(a.id, p.id, 'SAS');
      (slot[a.siswa_id] = slot[a.siswa_id] || []).push({ k: k, a: a, rb: rb, p: p });
      kunci.push(k);
    });
  });
  var beku = kunci.length ? bacaBlokKelompok_('RaporTerbit', kunci) : {};
  var siswa = ids.map(function (id) {
    var s = petaSiswa[id];
    if (!s) return null;
    var o = copy_(s);
    delete o.telp_ortu;   // buku induk tidak memuat nomor HP (data minimal)
    var riwayat = (slot[id] || []).map(function (x) {
      var b = beku[x.k], st = status[x.rb.id + '|' + x.p.id] || 'draft';
      var e = { tahun_ajaran: x.p.tahun_ajaran, semester: Number(x.p.semester), kelas: x.rb.nama, tingkat: Number(x.rb.tingkat),
        keluar: x.a.status === 'keluar', status: st, label: LABEL_STATUS_RAPOR[st] || st };
      if (b && b.data && b.data.r) {
        var r = b.data.r, h = b.data.h || {};
        e.terbit = true;
        e.mapel = (r.mapel || []).map(function (m) { return { nama: m.nama, kelompok: m.kelompok, na: m.na }; });
        e.rata = r.rata;
        e.absensi = r.absensi || {};
        e.naik = r.naik || '';
        e.ekskul = (r.ekskul || []).map(function (x2) { return { nama: x2.nama, predikat: x2.predikat }; });
        e.kode = r.kode || '';
        e.tanggal = h.tanggal || '';
        e.wali = (h.wali || {}).nama || '';
      } else {
        e.terbit = false;
        // disetujui sebelum v1.7.0 tanpa salinan beku: jalankan bekukanRaporLama() dari editor
        if (st === 'disetujui' || st === 'terkunci') e.label = 'disetujui, belum ada salinan beku';
        if (e.keluar) e.label = 'tidak mengikuti rapor (keluar dari kelas)';
      }
      return e;
    });
    // satu baris per semester: siswa yang pindah kelas di tengah tahun memakai rapor yang terbit / kelas yang masih aktif
    var perSmt = {};
    riwayat.forEach(function (e) {
      var k = e.tahun_ajaran + '|' + e.semester, lama = perSmt[k];
      if (!lama || (e.terbit && !lama.terbit) || (e.terbit === lama.terbit && lama.keluar && !e.keluar)) perSmt[k] = e;
    });
    riwayat = Object.keys(perSmt).map(function (k) { return perSmt[k]; })
      .sort(function (a, b) { return (a.tahun_ajaran + a.semester) < (b.tahun_ajaran + b.semester) ? -1 : 1; });
    var akhir = riwayat.length ? riwayat[riwayat.length - 1] : null;
    return { siswa: o, riwayat: riwayat,
      kelasTerakhir: akhir ? { nama: akhir.kelas, tingkat: akhir.tingkat, tahun_ajaran: akhir.tahun_ajaran, semester: akhir.semester } : null };
  }).filter(Boolean);
  return { sekolah: kopSekolah_(), kepsek: { nama: str_(pengaturan_().kepala_sekolah), nip: str_(pengaturan_().nip_kepsek) },
    dibuat_at: nowIso_(), siswa: siswa };
}

/**
 * Ekspor nilai satu kelas untuk diunggah/disalin ke aplikasi e-Rapor.
 * Bila rapor sudah disetujui, nilai akhir & deskripsi diambil dari rapor yang terbit (resmi); bila belum, dari data terkini.
 * Kalimat capaian dipisah menjadi "tertinggi" dan "perlu bimbingan" seperti kolom e-Rapor.
 */
function apiEksporERapor_(d, user) {
  var rb = cariId_('Rombel', d.rombel_id);
  if (!rb) throw Gagal('Rombel tidak ditemukan.', 'DATA');
  if (!(punya_(user, 'operator') || punya_(user, 'kepsek') || rb.wali_id === user.u)) {
    throw Gagal('Ekspor e-Rapor hanya untuk wali kelas, kepala sekolah, atau operator.', 'AKSES');
  }
  var periode = cariPeriode_(d.periode_id);
  var jenis = d.jenis === 'STS' ? 'STS' : 'SAS';
  var kls = susunKelas_(rb.id, periode.id);
  var rap = raporTerbit_(rb.id, periode.id, jenis, null) || susunRapor_(rb.id, periode.id, jenis, null, kls);
  var pred = opsiHitung_(null).predikat;
  var tp = function (t) { return t ? (t.kode ? t.kode + ' ' : '') + t.d : ''; };
  var beda = 0;
  var siswa = rap.rapor.map(function (r) {
    return { anggota_id: r.anggota_id, no: r.no_absen, nisn: r.siswa.nisn || '', nis: r.siswa.nis || '', nama: r.siswa.nama, jk: r.siswa.jk,
      tempat_lahir: r.siswa.tempat_lahir || '', tanggal_lahir: r.siswa.tanggal_lahir || '', agama: r.siswa.agama || '' };
  });
  var mapel = kls.mrs.map(function (m) {
    var mp = kls.petaMapel[m.mapel_id], nilai = [];
    rap.rapor.forEach(function (r) {
      var x = r.mapel.filter(function (y) { return y.mr_id === m.id; })[0];
      if (!x) return;
      var h = (kls.hasil[r.anggota_id] || {})[m.id];
      var dh = '', dl = '';
      if (h) {
        dh = h.deskH; dl = h.deskL;
        if (jenis === 'STS' && h.autoH && !h.manual) { dh = h.autoH; dl = h.autoL; }
      }
      var gabung = [dh, dl].filter(Boolean).join(' ');
      if (str_(gabung) !== str_(x.deskripsi)) {   // deskripsi rapor resmi berbeda dengan data terkini → pakai yang resmi
        if (rap.beku && h) beda++;   // siswa yang sudah keluar dari kelas tidak punya data terkini: bukan perbedaan
        dh = x.deskripsi || ''; dl = '';
      }
      var pr = predikatUntuk_(x.na, pred);
      nilai.push({ no: r.no_absen, nisn: r.siswa.nisn || '', nis: r.siswa.nis || '', nama: r.siswa.nama, na: x.na,
        predikat: pr ? pr.label : '', deskH: dh || '', deskL: dl || '', tpMax: h ? tp(h.tpMax) : '', tpMin: h ? tp(h.tpMin) : '' });
    });
    return { nama: mp.nama, singkatan: mp.singkatan || mp.nama, kelompok: mp.kelompok, agama: mp.agama || '', kktp: Number(m.kktp) || 0, nilai: nilai };
  }).filter(function (m) { return m.nilai.length; });
  var lain = rap.rapor.map(function (r) {
    return { no: r.no_absen, nisn: r.siswa.nisn || '', nama: r.siswa.nama, sakit: Number(r.absensi.sakit) || 0, izin: Number(r.absensi.izin) || 0,
      alpa: Number(r.absensi.alpa) || 0, catatan: r.catatan || '', naik: r.naik || '',
      ekskul: (r.ekskul || []).map(function (e) { return { nama: e.nama, predikat: e.predikat || '', keterangan: e.keterangan || '' }; }),
      kokurikuler: (r.kokurikuler || []).map(function (k) { return { judul: k.judul, narasi: k.narasi }; }) };
  });
  return { sekolah: { nama_sekolah: rap.sekolah.nama_sekolah || '', npsn: rap.sekolah.npsn || '' },
    rombel: { nama: rap.rombel.nama, tingkat: rap.rombel.tingkat, fase: rap.rombel.fase },
    periode: { tahun_ajaran: rap.periode.tahun_ajaran, semester: rap.periode.semester }, jenis: jenis,
    status: (rap.status || {}).status || 'draft', beku: !!rap.beku, beda: beda, wali: rap.wali.nama || '',
    siswa: siswa, mapel: mapel, lain: lain };
}

/* ---------- Privasi & retensi data (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi) ---------- */
var RETENSI_BAWAAN_BULAN = 12;

function bulanRetensi_() {
  var n = Math.round(Number(pengaturan_().retensi_kontak_bulan));
  return n >= 1 && n <= 120 ? n : RETENSI_BAWAAN_BULAN;
}

/** Siswa yang sudah pindah/keluar/lulus lebih dari N bulan dan masih punya nomor HP orang tua atau PIN portal. */
function kandidatRetensi_(bulan) {
  var batas = new Date(_JAM_SIMULASI || Date.now());
  batas.setMonth(batas.getMonth() - bulan);
  var bt = Utilities.formatDate(batas, 'Asia/Jakarta', 'yyyy-MM-dd');
  return bacaTabel_('Siswa').filter(function (s) {
    var tg = str_(s.tgl_mutasi).slice(0, 10);
    return String(s.status || 'aktif') !== 'aktif' && tg && tg <= bt;
  }).map(function (s) {
    return { id: s.id, nama: s.nama, status: s.status, tgl_mutasi: str_(s.tgl_mutasi).slice(0, 10), telp: !!str_(s.telp_ortu), pin: adaSandi_('ortu_' + s.id) };
  }).filter(function (x) { return x.telp || x.pin; });
}

function apiPratinjauRetensi_(d, user) {
  var bulan = bulanRetensi_();
  return { bulan: bulan, otomatis: String(pengaturan_().retensi_otomatis || 'tidak') === 'ya', siswa: kandidatRetensi_(bulan) };
}

/** Hapus nomor HP orang tua & PIN portal (beserta sesinya) untuk siswa yang lewat masa simpan. Nilai & rapor tidak disentuh. */
function jalankanRetensi_(user, ids) {
  var bulan = bulanRetensi_();
  var daftar = kandidatRetensi_(bulan);
  if (ids) daftar = daftar.filter(function (x) { return ids.indexOf(x.id) > -1; });
  if (!daftar.length) return { bulan: bulan, jumlah: 0, telp: 0, pin: 0 };
  var patch = daftar.filter(function (x) { return x.telp; }).map(function (x) { return { id: x.id, telp_ortu: '' }; });
  if (patch.length) upsert_('Siswa', 'id', patch, ['telp_ortu']);
  var pin = 0;
  daftar.forEach(function (x) {
    if (x.pin) { delProp_('PW_ortu_' + x.id); pin++; }
    revokeAll_(x.id);
  });
  var kontak = retensiKontak_(daftar.map(function (x) { return x.id; }));   // v1.14.0: kontak CRM orang tua ikut dikosongkan
  audit_(user, 'RETENSI_DATA', 'Siswa', '', { bulan: bulan, siswa: daftar.length, telp: patch.length, pin: pin, kontak: kontak });
  return { bulan: bulan, jumlah: daftar.length, telp: patch.length, pin: pin, kontak: kontak };
}

function apiJalankanRetensi_(d, user) {
  return jalankanRetensi_(user, d.siswa_ids ? d.siswa_ids.map(String) : null);
}

/** Pemicu bulanan (dipasang pasangPemicuRutin). Hanya berjalan bila operator menyalakan retensi otomatis. */
function retensiBulanan() {
  if (String(pengaturan_().retensi_otomatis || 'tidak') !== 'ya') { Logger.log('ℹ️ Retensi otomatis nonaktif (Profil sekolah → Privasi & retensi data).'); return null; }
  var hasil = denganKunci_(function () { return jalankanRetensi_({ u: 'sistem', n: 'Retensi otomatis' }, null); }, 30000);
  flushAudit_();
  Logger.log(hasil.jumlah ? '🧹 Data kontak ' + hasil.jumlah + ' siswa (lewat ' + hasil.bulan + ' bulan sejak mutasi) dihapus.' : 'ℹ️ Tidak ada data kontak yang lewat masa simpan.');
  return hasil;
}


// ==================== Pesan.gs ====================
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

// ==================== Superadmin.gs ====================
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

// ==================== Dummy.gs ====================
/* ######################## Dummy ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Dummy.gs
 *  Data contoh LENGKAP yang tampak nyata, untuk demo & pelatihan.
 *
 *  Jalankan dari editor Apps Script: pilih fungsi isiDataDummy → Jalankan.
 *
 *  Isi yang dibuat (semua nama & tempat fiktif):
 *   - profil sekolah, periode + tanggal rapor, 8 ekstrakurikuler
 *   - kepala sekolah + 13 guru (6 wali kelas, guru PAI, PJOK, B. Inggris, agama lain)
 *   - 6 rombel (kelas 1A–6A), ±150 siswa lengkap dengan data orang tua
 *   - lingkup materi & TP semua mapel sesuai fase, nilai TP/LM/STS (SAS belum — semester berjalan)
 *   - absensi, ekskul, catatan wali, kokurikuler 8 dimensi
 *   - alur rapor STS: 1A–2A dikunci, 3A–4A disetujui (ber-QR), 5A diajukan, 6A dikembalikan
 *   - PIN & tanda terima orang tua, 1 siswa mutasi, jejak audit dengan waktu yang alami
 *
 *  PERHATIAN: data siswa, rombel, nilai, rapor, ekskul, dan audit yang ada DIHAPUS.
 *  Sebelumnya dibuat salinan cadangan spreadsheet di Google Drive.
 *  Akun operator Anda dan akun lain di luar domain @demo.sch.id TIDAK dihapus.
 *  Bila waktu eksekusi (6 menit) habis, jalankan isiDataDummy lagi — proses dilanjutkan.
 * ============================================================
 */

var DUMMY_DOMAIN = '@demo.sch.id';
var DUMMY_BATAS_MS = 270000;   // berhenti rapi sebelum batas 6 menit Apps Script

var DUMMY_SEKOLAH = {
  nama_sekolah: 'SD Negeri Tunas Bangsa 1', npsn: '20299101', nss: '101029901001',
  alamat: 'Jl. Pendidikan No. 45', desa: 'Sukamaju', kecamatan: 'Cempaka', kota: 'Kabupaten Mekarsari',
  provinsi: 'Jawa Barat', kode_pos: '40391', telepon: '(022) 8790 1234', email: 'sdntunasbangsa1@demo.sch.id',
  website: '', kepala_sekolah: 'Hj. Euis Kartini, S.Pd., M.Pd.', nip_kepsek: '197203151998022003',
  pemda: 'PEMERINTAH KABUPATEN MEKARSARI', dinas: 'DINAS PENDIDIKAN',
  mode_demo: 'ya'   // tombol masuk satu klik di halaman masuk (bisa dimatikan di Profil Sekolah)
};

// [kunci, email, nama, nip, peran]
var DUMMY_GURU = [
  ['kepsek', 'kepsek', 'Hj. Euis Kartini, S.Pd., M.Pd.', '197203151998022003', 'kepsek'],
  ['w1', 'wali.1a', 'Nur Aisyah, S.Pd.', '198805122014022001', 'guru'],
  ['w2', 'wali.2a', 'Dewi Lestari, S.Pd.', '199001232019032012', 'guru'],
  ['w3', 'wali.3a', 'Agus Setiawan, S.Pd.', '198507082010011015', 'guru'],
  ['w4', 'wali.4a', 'Rina Wulandari, S.Pd.', '199204172020122008', 'guru'],
  ['w5', 'wali.5a', 'Bagus Pratama, S.Pd.', '198911302015031004', 'guru'],
  ['w6', 'wali.6a', 'Hendra Gunawan, S.Pd.', '198203252006041007', 'guru'],
  ['pai1', 'pai.1', 'Siti Aminah, S.Pd.I.', '198609142011012009', 'guru'],
  ['pai2', 'pai.2', 'Ahmad Fauzi, S.Ag.', '', 'guru'],
  ['pjok', 'pjok', 'Dimas Saputra, S.Pd.', '199306062022211005', 'guru'],
  ['bing', 'bing', 'Maya Anggraini, S.Pd.', '', 'guru'],
  ['pak', 'pak', 'Yohana Simanjuntak, S.Th.', '', 'guru'],
  ['pakat', 'pakat', 'Fransiska Dewi Hadinata, S.Ag.', '', 'guru'],
  ['pah', 'pah', 'I Made Suardana, S.Ag.', '', 'guru']
];

var DUMMY_EKSKUL = [
  ['ek_pramuka', 'Pramuka', true, 'Agus Setiawan, S.Pd.'],
  ['ek_futsal', 'Futsal', false, 'Dimas Saputra, S.Pd.'],
  ['ek_tari', 'Tari Tradisional', false, 'Dewi Lestari, S.Pd.'],
  ['ek_tilawah', 'Seni Baca Al-Qur\'an', false, 'Ahmad Fauzi, S.Ag.'],
  ['ek_english', 'English Club', false, 'Maya Anggraini, S.Pd.'],
  ['ek_drumband', 'Drumband', false, 'Hendra Gunawan, S.Pd.'],
  ['ek_lukis', 'Melukis', false, 'Nur Aisyah, S.Pd.'],
  ['ek_vokal', 'Paduan Suara', false, 'Bagus Pratama, S.Pd.']
];

var DUMMY_KET_EKSKUL = {
  ek_pramuka: ['Aktif dalam latihan rutin dan mampu membuat simpul serta ikatan dasar.', 'Disiplin mengikuti latihan dan mampu bekerja sama dalam regu.', 'Cukup aktif; kehadiran latihan perlu ditingkatkan.'],
  ek_futsal: ['Menguasai teknik menggiring dan mengoper bola dengan sangat baik.', 'Mampu menggiring dan mengoper bola dengan baik serta sportif.', 'Mulai menguasai teknik dasar; perlu lebih rutin berlatih.'],
  ek_tari: ['Luwes membawakan Tari Jaipong dan hafal seluruh ragam gerak.', 'Mampu membawakan gerak dasar tari dengan baik.', 'Masih perlu berlatih menghafal urutan gerak.'],
  ek_tilawah: ['Membaca Al-Qur\'an dengan tartil dan menguasai lagu dasar tilawah.', 'Membaca Al-Qur\'an dengan lancar dan tajwid yang baik.', 'Perlu berlatih makhraj dan panjang pendek bacaan.'],
  ek_english: ['Percaya diri bercakap-cakap sederhana dalam bahasa Inggris.', 'Mampu memperkenalkan diri dan bertanya sederhana dalam bahasa Inggris.', 'Mulai berani mengucapkan kosakata dasar bahasa Inggris.'],
  ek_drumband: ['Memainkan pola ritme dengan tepat dan kompak dalam barisan.', 'Mampu memainkan pola ritme dasar dengan baik.', 'Perlu berlatih menjaga tempo bersama tim.'],
  ek_lukis: ['Kreatif memadukan warna dan menghasilkan karya yang ekspresif.', 'Mampu melukis objek sederhana dengan rapi.', 'Mulai berani bereksperimen dengan warna.'],
  ek_vokal: ['Bernyanyi dengan intonasi tepat dan harmonis dalam kelompok.', 'Mampu menyanyikan lagu wajib dengan baik.', 'Perlu berlatih mengatur napas saat bernyanyi.']
};

/* ---------- Bank lingkup materi & TP per mapel per fase (A: kelas 1–2, B: 3–4, C: 5–6) ---------- */
var DUMMY_TP = {
  PAI: {
    A: [['Al-Qur\'an Surah Al-Fatihah', ['Membaca Surah Al-Fatihah dengan benar', 'Menghafal Surah Al-Fatihah dengan lancar']],
        ['Asmaul Husna', ['Menyebutkan arti al-Aziz, al-Quddus, dan as-Salam', 'Menunjukkan sikap kasih sayang sebagai cerminan Asmaul Husna']],
        ['Bersuci (Thaharah)', ['Menjelaskan tata cara berwudu dengan benar', 'Mempraktikkan wudu sesuai urutannya']]],
    B: [['Surah Al-Kautsar dan Al-Ikhlas', ['Membaca Surah Al-Kautsar dengan tartil', 'Menjelaskan pesan pokok Surah Al-Ikhlas']],
        ['Iman kepada Malaikat', ['Menyebutkan nama dan tugas malaikat Allah', 'Menunjukkan perilaku jujur sebagai wujud iman kepada malaikat']],
        ['Salat Fardu', ['Menjelaskan ketentuan salat fardu', 'Mempraktikkan gerakan dan bacaan salat dengan benar']]],
    C: [['Surah At-Tin', ['Membaca Surah At-Tin dengan tartil', 'Menjelaskan kandungan Surah At-Tin']],
        ['Iman kepada Rasul', ['Menyebutkan sifat wajib rasul', 'Meneladani sifat siddiq dan amanah dalam kehidupan sehari-hari']],
        ['Zakat, Infak, dan Sedekah', ['Menjelaskan ketentuan zakat fitrah', 'Membiasakan berbagi melalui infak dan sedekah']]]
  },
  PAK: {
    A: [['Allah Pencipta', ['Menyebutkan ciptaan Allah di sekitarnya', 'Mensyukuri tubuh sebagai ciptaan Allah']],
        ['Keluarga Kristen', ['Menceritakan kasih sayang dalam keluarga', 'Menunjukkan sikap hormat kepada orang tua']],
        ['Berdoa', ['Mengucapkan doa sederhana sebelum dan sesudah makan', 'Membiasakan berdoa setiap hari']]],
    B: [['Allah Memelihara Ciptaan', ['Menjelaskan pemeliharaan Allah atas alam semesta', 'Merawat lingkungan sebagai wujud syukur']],
        ['Kasih kepada Sesama', ['Menceritakan kisah orang Samaria yang baik hati', 'Menunjukkan sikap peduli kepada teman']],
        ['Pertumbuhan Iman', ['Menjelaskan arti beribadah', 'Membiasakan membaca Alkitab setiap hari']]],
    C: [['Karya Penyelamatan Allah', ['Menjelaskan karya penyelamatan Allah melalui Yesus Kristus', 'Menghayati kasih Allah dalam kehidupan']],
        ['Garam dan Terang Dunia', ['Menjelaskan makna hidup sebagai garam dan terang', 'Menerapkan perilaku jujur dan rendah hati']],
        ['Gereja dan Masyarakat', ['Menjelaskan peran gereja di tengah masyarakat', 'Berpartisipasi dalam kegiatan sosial']]]
  },
  PAKat: {
    A: [['Aku Ciptaan Allah', ['Menyebutkan keunikan diri sebagai ciptaan Allah', 'Mensyukuri anggota tubuh']],
        ['Doa-doa Harian', ['Mengucapkan doa Bapa Kami dengan benar', 'Mengucapkan doa Salam Maria dengan benar']],
        ['Yesus Sahabatku', ['Menceritakan Yesus yang mengasihi anak-anak', 'Menunjukkan sikap bersahabat dengan teman']]],
    B: [['Kitab Suci', ['Menjelaskan isi pokok Kitab Suci Perjanjian Lama dan Baru', 'Membiasakan membaca Kitab Suci']],
        ['Sakramen', ['Menyebutkan tujuh sakramen Gereja Katolik', 'Menjelaskan makna Sakramen Baptis']],
        ['Hidup Bersama', ['Menjelaskan sikap saling menghormati', 'Menerapkan cinta kasih dalam keluarga']]],
    C: [['Gereja Katolik', ['Menjelaskan sifat-sifat Gereja', 'Menjelaskan peran umat dalam Gereja']],
        ['Hidup Bermasyarakat', ['Menjelaskan sikap toleransi antarumat beragama', 'Berperan aktif menjaga kerukunan']],
        ['Teladan Santo dan Santa', ['Menceritakan teladan hidup orang kudus', 'Meneladani kebajikan orang kudus']]]
  },
  PAH: {
    A: [['Tri Hita Karana', ['Menyebutkan bagian-bagian Tri Hita Karana', 'Menunjukkan sikap harmonis dengan alam']],
        ['Doa Sehari-hari', ['Mengucapkan doa sebelum dan sesudah belajar', 'Membiasakan berdoa sebelum makan']],
        ['Tempat Suci', ['Menyebutkan nama-nama tempat suci agama Hindu', 'Menjaga kebersihan tempat suci']]],
    B: [['Panca Sradha', ['Menyebutkan bagian-bagian Panca Sradha', 'Menjelaskan keyakinan kepada Sang Hyang Widhi']],
        ['Tri Kaya Parisudha', ['Menjelaskan berpikir, berkata, dan berbuat yang baik', 'Menerapkan Tri Kaya Parisudha di sekolah']],
        ['Hari Suci', ['Menjelaskan makna Hari Raya Nyepi', 'Menceritakan pelaksanaan Hari Raya Galungan']]],
    C: [['Puja Tri Sandhya', ['Melafalkan Puja Tri Sandhya dengan benar', 'Menjelaskan makna Puja Tri Sandhya']],
        ['Catur Marga', ['Menyebutkan bagian-bagian Catur Marga', 'Menerapkan Karma Marga dalam kehidupan sehari-hari']],
        ['Kitab Suci Weda', ['Menjelaskan pembagian kitab suci Weda', 'Menghormati kitab suci Weda']]]
  },
  PP: {
    A: [['Pancasila dan Simbolnya', ['Mengenal simbol dan sila-sila Pancasila', 'Menceritakan contoh perilaku sesuai sila Pancasila']],
        ['Aturan di Rumah dan Sekolah', ['Menyebutkan aturan di rumah dan di sekolah', 'Mematuhi aturan di kelas']],
        ['Aku dan Teman-temanku', ['Mengenali identitas diri dan teman', 'Menghargai perbedaan teman sekelas']]],
    B: [['Makna Sila Pancasila', ['Menjelaskan makna sila-sila Pancasila', 'Menerapkan nilai Pancasila di rumah dan sekolah']],
        ['Hak dan Kewajiban', ['Membedakan hak dan kewajiban sebagai anggota keluarga', 'Melaksanakan kewajiban sebagai warga sekolah']],
        ['Gotong Royong', ['Menjelaskan manfaat gotong royong', 'Berpartisipasi dalam kegiatan gotong royong di sekolah']]],
    C: [['Sejarah Kelahiran Pancasila', ['Menceritakan sejarah kelahiran Pancasila', 'Menjelaskan peran tokoh perumus Pancasila']],
        ['Norma dan Peraturan', ['Menganalisis norma yang berlaku di masyarakat', 'Menjelaskan akibat melanggar peraturan']],
        ['Bhinneka Tunggal Ika', ['Menghargai keragaman budaya Indonesia', 'Menunjukkan sikap persatuan dalam keberagaman']]]
  },
  BIND: {
    A: [['Membaca Permulaan', ['Membaca suku kata dan kata dengan lafal yang tepat', 'Membaca kalimat sederhana dengan lancar']],
        ['Menulis Permulaan', ['Menulis huruf dan kata dengan rapi', 'Menyalin kalimat sederhana dengan benar']],
        ['Menyimak Cerita', ['Menceritakan kembali isi cerita yang didengar', 'Menjawab pertanyaan tentang tokoh dalam cerita']]],
    B: [['Teks Narasi', ['Menemukan ide pokok setiap paragraf', 'Menceritakan kembali isi teks narasi dengan bahasa sendiri']],
        ['Puisi Anak', ['Membacakan puisi dengan ekspresi dan intonasi yang tepat', 'Menulis puisi sederhana tentang lingkungan']],
        ['Teks Prosedur', ['Menjelaskan langkah-langkah dalam teks prosedur', 'Menulis teks prosedur sederhana']]],
    C: [['Teks Eksposisi', ['Menentukan gagasan utama dan gagasan pendukung', 'Menulis teks eksposisi tentang isu lingkungan']],
        ['Wawancara', ['Menyusun daftar pertanyaan wawancara', 'Melaporkan hasil wawancara secara lisan']],
        ['Cerita Fiksi', ['Menganalisis unsur intrinsik cerita', 'Menulis cerita pendek dengan alur yang runtut']]]
  },
  MTK: {
    A: [['Bilangan sampai 100', ['Membaca dan menulis bilangan sampai 100', 'Membandingkan dan mengurutkan bilangan sampai 100']],
        ['Penjumlahan dan Pengurangan', ['Melakukan penjumlahan bilangan sampai 20', 'Melakukan pengurangan bilangan sampai 20']],
        ['Bangun Datar', ['Mengenal bentuk bangun datar sederhana', 'Mengelompokkan benda berdasarkan bentuknya']]],
    B: [['Bilangan Cacah sampai 10.000', ['Membaca, menulis, dan membandingkan bilangan cacah sampai 10.000', 'Menentukan nilai tempat bilangan cacah']],
        ['Perkalian dan Pembagian', ['Melakukan perkalian bilangan cacah', 'Menyelesaikan soal cerita pembagian']],
        ['Pecahan', ['Mengenal pecahan senilai dengan model konkret', 'Membandingkan pecahan berpenyebut sama']]],
    C: [['Desimal dan Persen', ['Mengubah pecahan ke bentuk desimal dan persen', 'Membandingkan bilangan desimal']],
        ['Bangun Ruang', ['Menghitung volume kubus dan balok', 'Menentukan jaring-jaring bangun ruang']],
        ['Pengolahan Data', ['Menyajikan data dalam diagram batang', 'Menentukan modus dan rata-rata data sederhana']]]
  },
  IPAS: {
    B: [['Bagian Tubuh Tumbuhan', ['Mengidentifikasi bagian tubuh tumbuhan dan fungsinya', 'Menjelaskan proses fotosintesis secara sederhana']],
        ['Wujud Zat dan Perubahannya', ['Mengidentifikasi wujud zat di sekitar', 'Menjelaskan perubahan wujud zat dalam kehidupan sehari-hari']],
        ['Keragaman Budaya Daerahku', ['Menceritakan keragaman budaya di daerah tempat tinggal', 'Menunjukkan sikap menghargai budaya daerah lain']]],
    C: [['Sistem Organ Tubuh Manusia', ['Menjelaskan fungsi organ pernapasan manusia', 'Menjelaskan cara menjaga kesehatan organ pencernaan']],
        ['Ekosistem', ['Menjelaskan rantai makanan dalam ekosistem', 'Menganalisis dampak kerusakan ekosistem']],
        ['Indonesia Kaya Raya', ['Mengidentifikasi kekayaan alam Indonesia', 'Menjelaskan pemanfaatan sumber daya alam secara bijak']]]
  },
  PJOK: {
    A: [['Gerak Lokomotor', ['Mempraktikkan gerak dasar berjalan, berlari, dan melompat', 'Melakukan gerak lokomotor dalam permainan sederhana']],
        ['Gerak Non-Lokomotor', ['Mempraktikkan gerak menekuk, meliuk, dan memutar', 'Menjaga keseimbangan tubuh saat bergerak']],
        ['Pola Hidup Sehat', ['Menjelaskan cara menjaga kebersihan diri', 'Membiasakan mencuci tangan dengan benar']]],
    B: [['Permainan Bola Kecil', ['Mempraktikkan teknik melempar dan menangkap bola kecil', 'Menerapkan kerja sama dalam permainan kasti']],
        ['Senam Lantai', ['Mempraktikkan guling depan dengan benar', 'Melakukan sikap lilin dengan seimbang']],
        ['Kebugaran Jasmani', ['Melakukan latihan kelenturan tubuh', 'Menjelaskan manfaat olahraga bagi kesehatan']]],
    C: [['Permainan Bola Besar', ['Mempraktikkan teknik dasar menggiring bola', 'Menerapkan strategi sederhana dalam permainan sepak bola']],
        ['Atletik', ['Mempraktikkan teknik lari jarak pendek', 'Mempraktikkan teknik lompat jauh']],
        ['Gizi Seimbang', ['Menjelaskan makanan bergizi seimbang', 'Menyusun contoh menu sarapan sehat']]]
  },
  SR: {
    A: [['Garis dan Bentuk', ['Menggambar berbagai jenis garis', 'Menggambar bentuk sederhana dari benda di sekitar']],
        ['Warna', ['Mengenal warna primer dan sekunder', 'Mewarnai gambar dengan rapi']],
        ['Kolase', ['Membuat kolase dari bahan alam', 'Menceritakan karya kolase sendiri']]],
    B: [['Gambar Ilustrasi', ['Menggambar ilustrasi cerita', 'Mengomposisikan objek dalam bidang gambar']],
        ['Mozaik dan Montase', ['Membuat karya mozaik dari kertas', 'Menyusun montase bertema lingkungan']],
        ['Apresiasi Karya', ['Menyampaikan pendapat tentang karya teman', 'Menghargai karya seni rupa daerah']]],
    C: [['Gambar Perspektif', ['Menggambar dengan teknik perspektif sederhana', 'Menerapkan gelap terang pada gambar']],
        ['Seni Grafis', ['Membuat karya cetak sederhana', 'Mempresentasikan proses berkarya']],
        ['Kriya Bahan Bekas', ['Membuat karya kriya dari bahan bekas', 'Menjelaskan nilai guna karya kriya']]]
  },
  BING: {
    A: [['Greetings', ['Mengucapkan salam dan memperkenalkan diri dalam bahasa Inggris', 'Merespons salam sederhana']],
        ['Numbers and Colours', ['Menyebutkan angka 1–20 dalam bahasa Inggris', 'Menyebutkan nama warna dalam bahasa Inggris']],
        ['My Family', ['Menyebutkan anggota keluarga dalam bahasa Inggris', 'Memperkenalkan anggota keluarga dengan kalimat sederhana']]],
    B: [['My Daily Activities', ['Menceritakan kegiatan sehari-hari dengan kalimat sederhana', 'Menyebutkan waktu dalam bahasa Inggris']],
        ['Animals Around Me', ['Menyebutkan nama hewan dan ciri-cirinya', 'Mendeskripsikan hewan peliharaan']],
        ['In the Classroom', ['Menyebutkan benda-benda di kelas', 'Mengikuti instruksi sederhana di kelas']]],
    C: [['Giving Directions', ['Memberikan petunjuk arah sederhana', 'Memahami teks petunjuk arah']],
        ['Hobbies', ['Menceritakan hobi dengan kalimat sederhana', 'Bertanya tentang hobi teman']],
        ['My Experience', ['Menceritakan pengalaman masa lalu secara sederhana', 'Memahami cerita pendek berbahasa Inggris']]]
  }
};

var DUMMY_KOKU = {
  1: [['Aku Sayang Lingkunganku', 'Gaya Hidup Berkelanjutan', 'Murid membersihkan dan merawat tanaman di halaman kelas secara bergiliran.', ['dm_d5', 'dm_d6', 'dm_d7']]],
  2: [['Jajanan Sehat di Sekolahku', 'Gaya Hidup Sehat', 'Murid mengamati jajanan di kantin dan membuat poster jajanan sehat.', ['dm_d3', 'dm_d7', 'dm_d8']]],
  3: [['Kebun Mini Kelas', 'Kewirausahaan Hijau', 'Murid menanam sayuran dalam pot dan mencatat pertumbuhannya setiap minggu.', ['dm_d4', 'dm_d5', 'dm_d6']]],
  4: [['Bijak Mengelola Sampah Plastik', 'Gaya Hidup Berkelanjutan', 'Murid memilah sampah dan membuat ecobrick untuk bangku taman sekolah.', ['dm_d2', 'dm_d3', 'dm_d5']],
      ['Pojok Baca Kelas', 'Literasi', 'Murid menata pojok baca dan menulis ulasan buku yang dibaca.', ['dm_d6', 'dm_d8']]],
  5: [['Pentas Budaya Nusantara', 'Kearifan Lokal', 'Murid menampilkan tari, lagu, dan cerita rakyat dari berbagai daerah.', ['dm_d2', 'dm_d4', 'dm_d8']]],
  6: [['Gerakan Hemat Energi di Sekolah', 'Rekayasa dan Teknologi', 'Murid mengukur pemakaian listrik kelas dan menyusun kampanye hemat energi.', ['dm_d3', 'dm_d5', 'dm_d8']],
      ['Bakti Sosial Ramah Lingkungan', 'Kewargaan', 'Murid mengumpulkan donasi buku dan pakaian layak pakai untuk panti asuhan.', ['dm_d1', 'dm_d2', 'dm_d5']]]
};

var DUMMY_KOKU_CATATAN = ['Aktif memimpin diskusi kelompok.', 'Mampu mempresentasikan hasil kerja dengan percaya diri.',
  'Tekun dan teliti saat mencatat hasil pengamatan.', 'Perlu dorongan untuk lebih berperan dalam kerja kelompok.',
  'Banyak memberi ide kreatif untuk kelompoknya.', 'Sangat peduli membantu teman yang kesulitan.'];

var DUMMY_CATATAN_WALI = {
  tinggi: ['{p} sangat aktif dan bersemangat dalam setiap pembelajaran. Prestasimu membanggakan, pertahankan dan terus bantu teman-temanmu, ya!',
    '{p} menunjukkan kemandirian belajar yang sangat baik dan selalu menyelesaikan tugas tepat waktu. Terus pertahankan semangatmu!',
    'Selamat, {p}! Hasil belajarmu sangat baik. Teruslah gemar membaca dan berani mengemukakan pendapat.'],
  baik: ['{p} mengikuti pembelajaran dengan baik dan mulai berani bertanya. Tingkatkan lagi ketelitian saat mengerjakan soal.',
    '{p} anak yang ramah dan mudah bekerja sama. Ayo tingkatkan semangat membacamu di rumah.',
    'Perkembangan belajar {p} sudah baik. Biasakan mengulang pelajaran setiap malam agar hasilnya makin optimal.',
    '{p} rajin dan sopan kepada guru maupun teman. Pertahankan, dan tingkatkan lagi keberanian tampil di depan kelas.'],
  cukup: ['{p} perlu lebih banyak berlatih membaca dan berhitung. Mohon Ayah/Bunda mendampingi belajar di rumah 30 menit setiap hari.',
    '{p} sudah berusaha dengan baik. Fokus dan konsentrasi di kelas masih perlu ditingkatkan, semangat terus ya!',
    '{p} memerlukan bimbingan lebih dalam memahami materi. Jangan ragu bertanya kepada guru bila belum mengerti.'],
  absen: ' Kehadiran {p} perlu ditingkatkan agar tidak tertinggal pelajaran.'
};

/* ---------- Bank nama (fiktif) ---------- */
var DUMMY_NAMA = {
  Islam: {
    L: ['Muhammad Rizky', 'Ahmad Fadil', 'Raka', 'Fajar', 'Dimas', 'Arya', 'Bima', 'Rafi', 'Galih', 'Ilham', 'Naufal', 'Farhan',
        'Hafiz', 'Zidan', 'Alif', 'Daffa', 'Reza', 'Yusuf', 'Fikri', 'Aditya', 'Bayu', 'Gilang', 'Haikal', 'Iqbal', 'Rizal',
        'Satria', 'Zaki', 'Arkan', 'Azka', 'Gibran', 'Athar', 'Sakha', 'Abiyu', 'Fathan', 'Rasya', 'Kenzie'],
    P: ['Aisyah', 'Nabila', 'Zahra', 'Alya', 'Keisya', 'Syifa', 'Salsabila', 'Nayla', 'Aurel', 'Kirana', 'Citra', 'Anisa',
        'Putri', 'Rara', 'Khanza', 'Shakila', 'Adiba', 'Hanum', 'Qiana', 'Najwa', 'Fathiya', 'Bilqis', 'Arsyila', 'Humaira',
        'Kayla', 'Almira', 'Naura', 'Inara', 'Syakira', 'Azkia', 'Zivana', 'Medina'],
    akhirL: ['Permana', 'Hidayat', 'Saputra', 'Ramadhan', 'Nugraha', 'Pratama', 'Kusuma', 'Firmansyah', 'Maulana', 'Setiawan',
             'Wijaya', 'Kurniawan', 'Gunawan', 'Supriatna', 'Hermawan', 'Fauzan', 'Syahputra', 'Al Fatih', 'Hakim', 'Prasetyo'],
    akhirP: ['Rahmawati', 'Lestari', 'Putri', 'Anggraini', 'Nurhaliza', 'Safitri', 'Aulia', 'Ramadhani', 'Azzahra', 'Maharani',
             'Khairunnisa', 'Fitriani', 'Kurniasih', 'Salsabila', 'Wulandari', 'Hapsari'],
    ayah: ['Asep Saepudin', 'Dedi Kurniawan', 'Ujang Supriatna', 'Rahmat Hidayat', 'Heri Setiawan', 'Yayan Sopian', 'Budi Santoso',
           'Eko Prasetyo', 'Dadang Suherman', 'Agus Salim', 'Wawan Gunawan', 'Iwan Ridwan', 'Rudi Hartono', 'Cecep Hermawan',
           'Andi Firmansyah', 'Taufik Hidayat', 'Nana Suryana', 'Dodi Permana', 'Yusuf Maulana', 'Ade Sutisna', 'Engkos Kosasih',
           'Jajang Nurjaman', 'Hendi Rohendi', 'Deden Saepuloh'],
    ibu: ['Neneng Rohaeti', 'Siti Nurjanah', 'Yanti Susanti', 'Rina Marlina', 'Euis Komalasari', 'Dewi Sartika', 'Lilis Suryani',
          'Ani Rahmawati', 'Tuti Alawiyah', 'Iis Aisyah', 'Wulan Sari', 'Nia Kurniasih', 'Rika Amelia', 'Sri Mulyani', 'Eneng Hasanah',
          'Desi Ratnasari', 'Fitri Handayani', 'Yuli Astuti', 'Ratna Dewi', 'Imas Masitoh', 'Cucu Sumiati', 'Teti Herawati']
  },
  Kristen: {
    L: ['Yosua', 'Daniel', 'Samuel', 'Gabriel', 'Jonathan', 'Elia', 'Mikha', 'Kevin'],
    P: ['Grace', 'Natalia', 'Kezia', 'Clara', 'Felicia', 'Angelica', 'Christine', 'Debora'],
    marga: ['Simanjuntak', 'Siregar', 'Hutapea', 'Sitompul', 'Manurung', 'Tampubolon', 'Wenas', 'Pattinama'],
    ayahDepan: ['Robert', 'Jhonson', 'Markus', 'Lukas', 'Paulus', 'Rudi'],
    ibu: ['Rosmawati Siregar', 'Lena Hutagalung', 'Debora Wenas', 'Ester Manullang', 'Martha Sinaga', 'Yuliana Pasaribu']
  },
  Katolik: {
    L: ['Fransiskus', 'Antonius', 'Yohanes', 'Stefanus', 'Benediktus', 'Gregorius'],
    P: ['Maria', 'Theresia', 'Veronika', 'Agnes', 'Cecilia', 'Bernadeta'],
    marga: ['Situmorang', 'Sinaga', 'Wibisono', 'Hadinata', 'Pardede', 'Kristanto'],
    ayahDepan: ['Albertus', 'Ignatius', 'Petrus', 'Andreas', 'Thomas'],
    ibu: ['Maria Goretti', 'Elisabeth Susanti', 'Katarina Wulandari', 'Margaretha Dewi', 'Lusia Handayani']
  },
  Hindu: {
    L: ['I Made Arya Wiguna', 'I Komang Dharma Putra', 'I Ketut Surya Pratama', 'I Putu Adi Saputra', 'I Gede Bayu Mahendra'],
    P: ['Ni Luh Ayu Lestari', 'Ni Made Dewi Anjani', 'Ni Komang Sri Wahyuni', 'Ni Putu Intan Pradnyani', 'Ni Kadek Mirah Sari'],
    ayah: ['I Wayan Sudarma', 'I Nyoman Suarta', 'I Ketut Budiarta', 'I Made Sukerta'],
    ibu: ['Ni Ketut Sriani', 'Ni Wayan Suarni', 'Ni Made Rusmini', 'Ni Nyoman Ariani']
  }
};
var DUMMY_KERJA_AYAH = ['Wiraswasta', 'Karyawan Swasta', 'Petani', 'Pedagang', 'PNS', 'Buruh Harian Lepas', 'Sopir', 'Guru',
  'Wiraswasta', 'Karyawan Swasta', 'TNI', 'Polri', 'Karyawan BUMN', 'Perangkat Desa', 'Montir'];
var DUMMY_KERJA_IBU = ['Mengurus Rumah Tangga', 'Mengurus Rumah Tangga', 'Mengurus Rumah Tangga', 'Pedagang', 'Guru',
  'Karyawan Swasta', 'Perawat', 'PNS', 'Wiraswasta', 'Penjahit'];
var DUMMY_JALAN = ['Melati', 'Kenanga', 'Mawar', 'Flamboyan', 'Cempaka', 'Anggrek', 'Dahlia', 'Teratai', 'Sukarame', 'Pasir Jati',
  'Raya Mekarsari', 'Babakan Sari', 'Kaum', 'Sindanglaya', 'Cijambu'];
var DUMMY_DESA = ['Sukamaju', 'Sukamaju', 'Mekarsari', 'Cijambu', 'Sindangsari'];
var DUMMY_TK = ['TK Pertiwi Mekarsari', 'RA Al-Hidayah', 'TK Tunas Harapan', 'PAUD Melati', 'KB Al-Ikhlas', 'TK Kartika Sukamaju'];
var DUMMY_TEMPAT_LAHIR = ['Mekarsari', 'Mekarsari', 'Mekarsari', 'Bandung', 'Garut', 'Tasikmalaya', 'Sumedang', 'Jakarta', 'Bekasi'];

/* ============================================================
 *  FUNGSI UTAMA
 * ============================================================ */
function isiDataDummy() {
  var mulai = Date.now();
  if (!prop_('SPREADSHEET_ID')) setupAppEnvironment();
  var periode = periodeAktif_();
  if (!periode) throw new Error('Periode aktif belum ada. Jalankan setupAppEnvironment() dulu.');
  var W = waktuDummy_(periode);
  var tahap = Number(prop_('DUMMY_TAHAP') || 0);
  try {
    if (!tahap) {
      var nama = 'Cadangan sebelum data dummy — ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH.mm');
      var cad = ss_().copy(nama);
      Logger.log('💾 Salinan cadangan dibuat di Google Drive: "' + nama + '"  ' + (cad.getUrl ? cad.getUrl() : ''));
      kosongkanDataDummy_();
      var sandi = sandiAcak_(10);
      dummyMaster_(periode, W, sandi);
      flushAudit_();
      setProp_('DUMMY_TAHAP', '2');
      tahap = 2;
      Logger.log('🔑 SEMUA AKUN CONTOH memakai sandi: ' + sandi + '   (catat sekarang — hanya tampil sekali di log ini)');
      Logger.log('   Kepala sekolah : kepsek' + DUMMY_DOMAIN);
      Logger.log('   Wali kelas     : wali.1a' + DUMMY_DOMAIN + ' … wali.6a' + DUMMY_DOMAIN);
      Logger.log('   Guru mapel     : pai.1, pai.2, pjok, bing, pak, pakat, pah  (+' + DUMMY_DOMAIN + ')');
      Logger.log('✔ Tahap 1/3 selesai: profil sekolah, guru, rombel, siswa, pengampu.');
    }
    if (tahap === 2) {
      var selesai = dummyNilai_(periode, W, mulai);
      flushAudit_();
      if (!selesai) {
        Logger.log('⏸️ Waktu eksekusi hampir habis. Jalankan isiDataDummy SEKALI LAGI untuk melanjutkan (data tidak dihapus ulang).');
        return;
      }
      setProp_('DUMMY_TAHAP', '3');
      tahap = 3;
      Logger.log('✔ Tahap 2/3 selesai: TP & nilai semua mapel.');
    }
    if (tahap === 3) {
      if (Date.now() - mulai > DUMMY_BATAS_MS - 60000) {
        Logger.log('⏸️ Waktu eksekusi hampir habis. Jalankan isiDataDummy SEKALI LAGI untuk tahap terakhir.');
        return;
      }
      var pin = dummyRapor_(periode, W);
      flushAudit_();
      delProp_('DUMMY_TAHAP');
      Logger.log('✔ Tahap 3/3 selesai: absensi, ekskul, catatan, kokurikuler, alur rapor, orang tua.');
      Logger.log('👪 Contoh login portal orang tua (NISN / PIN):');
      pin.forEach(function (p) { Logger.log('   ' + p.kelas + '  ' + p.nama + '  →  NISN ' + p.nisn + '  /  PIN ' + p.pin); });
      Logger.log('✅ Data dummy selesai dalam ' + Math.round((Date.now() - mulai) / 1000) + ' detik. Buka aplikasi dan tekan Ctrl+Shift+R.');
    }
  } finally {
    _JAM_SIMULASI = 0;
    _NOTIF = [];   // tidak ada email/WA yang dikirim dari pembuatan data contoh
    bumpSemua_();
  }
}

/** Mulai ulang dari awal (bila proses sebelumnya terhenti dan ingin diulang bersih). */
function ulangiDataDummy() {
  delProp_('DUMMY_TAHAP');
  isiDataDummy();
}

/* ---------- Jam & acak ---------- */
function waktuDummy_(periode) {
  var ta = String(periode.tahun_ajaran).split('/');
  var sem = Number(periode.semester) === 2 ? 2 : 1;
  var y = sem === 1 ? Number(ta[0]) : Number(ta[1]);
  var b0 = sem === 1 ? 6 : 0;   // awal semester: Juli / Januari
  return {
    y1: Number(ta[0]),
    /** bulanKe dihitung dari awal semester; jam dalam WIB */
    t: function (bulanKe, hari, jam, menit) { return Date.UTC(y, b0 + bulanKe, hari, (jam || 8) - 7, menit || 0); },
    tgl: function (bulanKe, hari) { return Utilities.formatDate(new Date(Date.UTC(y, b0 + bulanKe, hari, 3)), 'Asia/Jakarta', 'yyyy-MM-dd'); }
  };
}
/** Set jam simulasi — tidak pernah melewati waktu sekarang. */
function jamDummy_(ms) { _JAM_SIMULASI = Math.min(ms, Date.now() - 3600e3); }

function acakDummy_(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pilihDummy_(rnd, arr) { return arr[Math.floor(rnd() * arr.length)]; }
function antaraDummy_(rnd, a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function normalDummy_(rnd) { return Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd()); }
function batasDummy_(v, a, b) { return Math.max(a, Math.min(b, Math.round(v))); }
function angkaDummy_(rnd, n) { var s = ''; while (s.length < n) s += Math.floor(rnd() * 10); return s; }

/* ---------- Kosongkan data lama ---------- */
function kosongkanDataDummy_() {
  ['Siswa', 'Rombel', 'Anggota', 'MapelRombel', 'StatusRapor', 'BukuNilai', 'WaliBlok', 'Kegiatan', 'Verifikasi',
   'TandaTerima', 'Audit', 'Ekskul', 'RaporTerbit', 'Galat', 'AntrianNotif', 'BlastWA', 'CRM_Kontak', 'CRM_Interaksi', 'KelompokKoku'].forEach(function (n) {
    var sh = sh_(n), last = sh.getLastRow();
    if (last > 1) sh.getRange(2, 1, last - 1, Math.max(sh.getLastColumn(), SCHEMA[n].length)).clearContent();
  });
  var dummy = bacaTabel_('Pengguna').filter(function (u) { return String(u.email).toLowerCase().slice(-DUMMY_DOMAIN.length) === DUMMY_DOMAIN; });
  hapusWhere_('Pengguna', function (u) { return String(u.email).toLowerCase().slice(-DUMMY_DOMAIN.length) === DUMMY_DOMAIN; });
  var hapus = {};
  dummy.forEach(function (u) { hapus['PW_' + u.id] = 1; hapus['GANTI_' + u.id] = 1; hapus['REV_' + u.id] = 1; });
  Object.keys(PropertiesService.getScriptProperties().getProperties()).forEach(function (k) {
    if (hapus[k] || k.indexOf('PW_ortu_') === 0 || k.indexOf('REV_s_') === 0) delProp_(k);
  });
  _TBL = {};
  bumpSemua_();
  Logger.log('🧹 Data contoh lama dibersihkan (' + dummy.length + ' akun contoh lama dihapus; akun lain tetap).');
}

/* ============================================================
 *  TAHAP 1 — sekolah, periode, ekskul, guru, rombel, siswa, pengampu
 * ============================================================ */
function dummyMaster_(periode, W, sandi) {
  var sistem = { u: 'setup', n: 'Operator Sekolah', r: ['operator'] };
  var op = bacaTabel_('Pengguna').filter(function (u) { return String(u.peran).indexOf('operator') > -1; })[0];
  if (op) sistem = { u: op.id, n: op.nama, r: ['operator'] };
  jamDummy_(W.t(0, 1, 8, 15));

  upsert_('Pengaturan', 'key', Object.keys(DUMMY_SEKOLAH).map(function (k) { return { key: k, value: DUMMY_SEKOLAH[k] }; }), ['value']);
  apiSimpanPeriode_({ id: periode.id, tahun_ajaran: periode.tahun_ajaran, semester: periode.semester, aktif: true,
    tempat_rapor: 'Mekarsari', tgl_rapor_sts: W.tgl(3, 5), tgl_rapor_sas: W.tgl(5, 19) }, sistem);
  tambah_('Ekskul', DUMMY_EKSKUL.map(function (e) { return { id: e[0], nama: e[1], wajib: e[2], pembina: e[3] }; }));

  // Guru & kepala sekolah
  var ids = {};
  DUMMY_GURU.forEach(function (g, i) {
    jamDummy_(W.t(0, 2, 9, i * 4));
    var r = apiSimpanPengguna_({ email: g[1] + DUMMY_DOMAIN, nama: g[2], nip: g[3], peran: [g[4]], password: sandi,
      telp: '0813' + ('0000000' + (1000123 + i * 7919)).slice(-8) }, sistem);   // v1.14.0: nomor contoh (WA ke akun contoh tidak pernah dikirim)
    ids[g[0]] = r.pengguna.id;
    delProp_('GANTI_' + r.pengguna.id);   // akun contoh boleh langsung dipakai
  });
  setProp_('DUMMY_IDS', JSON.stringify(ids));   // berisi id pengguna saja (bukan rahasia)

  // Rombel & siswa
  var rnd = acakDummy_(20240715);
  var dipakai = { nama: {}, nisn: {} };
  var petaMapel = petaId_('Mapel');
  for (var k = 1; k <= 6; k++) {
    jamDummy_(W.t(0, 6, 8, k * 5));
    var rb = apiSimpanRombel_({ tahun_ajaran: periode.tahun_ajaran, tingkat: k, nama: k + 'A', wali_id: ids['w' + k] }, sistem);
    var jumlah = [27, 26, 28, 26, 27, 25][k - 1];
    var rows = [];
    for (var i = 0; i < jumlah; i++) rows.push(siswaDummy_(rnd, k, i, W, dipakai));
    rows.sort(function (a, b) { return a.nama.localeCompare(b.nama); });   // no. absen urut abjad
    rows.forEach(function (r, i) { r.nis = String(W.y1 - (k - 1)) + ('00' + (i + 1)).slice(-3); });   // tahun masuk + nomor urut
    jamDummy_(W.t(0, 8, 9, k * 7));
    apiImportSiswa_({ rows: rows, rombel_id: rb.id }, sistem);

    // Pengampu: wali kelas mengajar mapel umum; guru mapel khusus. Mapel tanpa peserta dihapus.
    var mrs = bacaTabel_('MapelRombel').filter(function (m) { return m.rombel_id === rb.id; });
    var agamaAda = {};
    rows.forEach(function (r) { agamaAda[r.agama] = 1; });
    var simpan = [], buang = {};
    mrs.forEach(function (m) {
      var mp = petaMapel[m.mapel_id] || {};
      var sk = mp.singkatan;
      if ((mp.kelompok === 'agama' && !agamaAda[mp.agama]) || (sk === 'IPAS' && k <= 2) || !DUMMY_TP[sk]) { buang[m.id] = 1; return; }
      var guru = { PAI: k <= 3 ? 'pai1' : 'pai2', PJOK: 'pjok', BING: 'bing', PAK: 'pak', PAKat: 'pakat', PAH: 'pah' }[sk] || ('w' + k);
      simpan.push({ id: m.id, rombel_id: rb.id, mapel_id: m.mapel_id, guru_id: ids[guru],
        kktp: (sk === 'MTK' || sk === 'BING') ? 70 : 75, bobot_tp: 1, bobot_lm: 1, bobot_as: 1, peserta: '' });
    });
    if (Object.keys(buang).length) hapusWhere_('MapelRombel', function (m) { return buang[m.id]; });   // agama tanpa murid, IPAS kelas 1–2
    apiSimpanMapelRombel_({ items: simpan }, sistem);
  }
}

function siswaDummy_(rnd, kelas, i, W, dipakai) {
  var x = rnd();
  var agama = x < 0.88 ? 'Islam' : x < 0.94 ? 'Kristen' : x < 0.975 ? 'Katolik' : 'Hindu';
  var jk = rnd() < 0.5 ? 'L' : 'P';
  var B = DUMMY_NAMA[agama], nama = '', panggilan = '', ayah = '', ibu = pilihDummy_(rnd, B.ibu);
  for (var coba = 0; coba < 30; coba++) {
    if (agama === 'Islam') {
      var dep = pilihDummy_(rnd, B[jk]);
      nama = dep + ' ' + pilihDummy_(rnd, jk === 'L' ? B.akhirL : B.akhirP);
      panggilan = dep.split(' ').pop();
      ayah = pilihDummy_(rnd, B.ayah);
    } else if (agama === 'Hindu') {
      nama = pilihDummy_(rnd, B[jk]);
      panggilan = nama.split(' ')[2];
      ayah = pilihDummy_(rnd, B.ayah);
    } else {
      var marga = pilihDummy_(rnd, B.marga);
      panggilan = pilihDummy_(rnd, B[jk]);
      nama = panggilan + ' ' + marga;
      ayah = pilihDummy_(rnd, B.ayahDepan) + ' ' + marga;
    }
    if (!dipakai.nama[nama]) break;
  }
  dipakai.nama[nama] = 1;
  // lahir: masuk kelas 1 pada usia 6–7 tahun
  var lahirMs = Date.UTC(W.y1 - 7 - (kelas - 1), 6, 1) + Math.floor(rnd() * 365) * 864e5;
  var lahir = new Date(lahirMs);
  var nisn;
  do { nisn = '0' + String(lahir.getUTCFullYear()).slice(2) + angkaDummy_(rnd, 7); } while (dipakai.nisn[nisn]);
  dipakai.nisn[nisn] = 1;
  var tinggalBersama = rnd() < 0.05;
  return {
    nisn: nisn, nama: nama, panggilan: panggilan, jk: jk, agama: agama,
    tempat_lahir: agama === 'Hindu' ? pilihDummy_(rnd, ['Denpasar', 'Gianyar', 'Mekarsari']) : pilihDummy_(rnd, DUMMY_TEMPAT_LAHIR),
    tanggal_lahir: Utilities.formatDate(lahir, 'UTC', 'yyyy-MM-dd'),
    pendidikan_sebelumnya: pilihDummy_(rnd, DUMMY_TK),
    alamat: 'Jl. ' + pilihDummy_(rnd, DUMMY_JALAN) + ' No. ' + antaraDummy_(rnd, 1, 120) + ', RT 0' + antaraDummy_(rnd, 1, 9) +
      '/RW 0' + antaraDummy_(rnd, 1, 8) + ', Desa ' + pilihDummy_(rnd, DUMMY_DESA),
    nama_ayah: ayah, pekerjaan_ayah: pilihDummy_(rnd, DUMMY_KERJA_AYAH),
    nama_ibu: ibu, pekerjaan_ibu: pilihDummy_(rnd, DUMMY_KERJA_IBU),
    nama_wali: tinggalBersama ? 'Hj. ' + pilihDummy_(rnd, DUMMY_NAMA.Islam.ibu) : '',
    pekerjaan_wali: tinggalBersama ? 'Pensiunan' : '', alamat_wali: '',
    telp_ortu: '08' + pilihDummy_(rnd, ['12', '13', '21', '22', '52', '57', '77', '78', '95', '96']) + angkaDummy_(rnd, 8)
  };
}

/* ============================================================
 *  TAHAP 2 — TP & nilai (bisa dilanjutkan bila waktu habis)
 * ============================================================ */
/** Kemampuan dasar siswa (tetap untuk siswa yang sama) */
function kemampuanDummy_(siswaId) {
  var h = 0;
  for (var i = 0; i < siswaId.length; i++) h = (h * 31 + siswaId.charCodeAt(i)) >>> 0;
  var r = acakDummy_(h);
  return { dasar: batasDummy_(84.5 + normalDummy_(r) * 6, 66, 98), rnd: r, seed: h };
}

function dummyNilai_(periode, W, mulai) {
  var ids = JSON.parse(prop_('DUMMY_IDS') || '{}');
  var namaGuru = {};
  bacaTabel_('Pengguna').forEach(function (u) { namaGuru[u.id] = u.nama; });
  var petaMapel = petaId_('Mapel');
  var rombel = bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === periode.tahun_ajaran; })
    .sort(function (a, b) { return Number(a.tingkat) - Number(b.tingkat); });
  var n = 0;
  for (var ri = 0; ri < rombel.length; ri++) {
    var rb = rombel[ri], fase = faseDari_(rb.tingkat);
    var mrs = bacaTabel_('MapelRombel').filter(function (m) { return m.rombel_id === rb.id; });
    for (var mi = 0; mi < mrs.length; mi++) {
      var mr = mrs[mi], mp = petaMapel[mr.mapel_id] || {};
      var bank = (DUMMY_TP[mp.singkatan] || {})[fase];
      if (!bank) continue;
      var ada = ambilBN_(mr, periode.id);
      if (ada.lm.length && Object.keys(ada.nilai.sts || {}).length) continue;   // sudah dibuat pada eksekusi sebelumnya
      if (Date.now() - mulai > DUMMY_BATAS_MS) return false;
      var guru = { u: mr.guru_id, n: namaGuru[mr.guru_id] || 'Guru', r: ['guru'] };
      var urut = ri * 20 + mi;

      // a) lingkup materi & TP — disusun di awal semester
      jamDummy_(W.t(0, 14 + (urut % 10), 9 + (urut % 6), (urut * 7) % 60));
      var tp = apiSimpanTP_({ mr_id: mr.id, periode_id: periode.id,
        lm: bank.map(function (l) { return { nama: l[0], tp: l[1].map(function (d) { return { d: d }; }) }; }) }, guru);
      var peserta = pesertaUntukMr_(mr);
      var lm = tp.lm;
      var rMr = acakDummy_(9001 + urut * 131);
      var offsetMapel = (rMr() - 0.5) * 6;
      // LM3 (lingkup materi ke-3) sedang berjalan: penuh / sebagian / belum dinilai
      var x = rMr(), tahapLM3 = x < 0.4 ? 2 : x < 0.75 ? 1 : 0;

      // b) nilai LM1, LM2, dan STS — September
      var ch1 = [], ch2 = [];
      peserta.forEach(function (a) {
        var kmp = kemampuanDummy_(a.siswa_id + '|' + mp.singkatan);
        var dasar = kemampuanDummy_(a.siswa_id).dasar + offsetMapel + (kmp.rnd() - 0.5) * 8;
        lm.forEach(function (l, li) {
          var target = li < 2 ? ch1 : ch2;
          var nTp = li < 2 ? l.tp.length : tahapLM3;
          l.tp.slice(0, nTp).forEach(function (t) {
            if (li === 2 && kmp.rnd() < 0.06) return;   // beberapa siswa belum mengikuti penilaian susulan
            target.push({ t: 'tp', a: a.id, k: t.id, v: batasDummy_(dasar + (kmp.rnd() - 0.5) * 16, 48, 100) });
          });
          if (li < 2 || tahapLM3 === 2) target.push({ t: 'lm', a: a.id, k: l.id, v: batasDummy_(dasar + (kmp.rnd() - 0.5) * 12, 50, 100) });
        });
        ch1.push({ t: 'sts', a: a.id, v: batasDummy_(dasar + (kmp.rnd() - 0.5) * 14, 50, 100) });
      });
      jamDummy_(W.t(2, 18 + (urut % 8), 13 + (urut % 4), (urut * 11) % 60));
      apiSimpanNilai_({ mr_id: mr.id, periode_id: periode.id, changes: ch1 }, guru);
      // c) nilai LM3 — Oktober/November
      if (ch2.length) {
        jamDummy_(W.t(4, 3 + (urut % 15), 14 + (urut % 5), (urut * 13) % 60));
        apiSimpanNilai_({ mr_id: mr.id, periode_id: periode.id, changes: ch2 }, guru);
      }
      n++;
    }
  }
  Logger.log('   ' + n + ' buku nilai dibuat.');
  return true;
}

/* ============================================================
 *  TAHAP 3 — wali kelas, kokurikuler, alur rapor STS, orang tua
 * ============================================================ */
function dummyRapor_(periode, W) {
  var ids = JSON.parse(prop_('DUMMY_IDS') || '{}');
  var petaUser = petaId_('Pengguna'), petaSiswa = petaId_('Siswa');
  var u = function (k, peran) { var p = petaUser[ids[k]] || {}; return { u: ids[k], n: p.nama || k, r: [peran] }; };
  var kepsek = u('kepsek', 'kepsek');
  var op = bacaTabel_('Pengguna').filter(function (x) { return String(x.peran).indexOf('operator') > -1; })[0];
  var operator = op ? { u: op.id, n: op.nama, r: ['operator'] } : { u: 'setup', n: 'Operator Sekolah', r: ['operator'] };
  var rombel = bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === periode.tahun_ajaran; })
    .sort(function (a, b) { return Number(a.tingkat) - Number(b.tingkat); });
  var rnd = acakDummy_(777);
  var ekskulOpsional = DUMMY_EKSKUL.filter(function (e) { return !e[2]; });
  var hasilPin = [];

  rombel.forEach(function (rb, ri) {
    var k = Number(rb.tingkat), wali = u('w' + k, 'guru');
    var kls = susunKelas_(rb.id, periode.id);

    // a) absensi, ekskul, catatan wali — awal Oktober
    var rows = kls.anggota.map(function (a) {
      var s = petaSiswa[a.siswa_id] || {};
      var nilai = Object.keys(kls.hasil[a.id] || {}).map(function (m) { return kls.hasil[a.id][m].sts; }).filter(function (v) { return v !== null; });
      var rata = nilai.length ? nilai.reduce(function (x, y) { return x + y; }, 0) / nilai.length : 80;
      var sakit = rnd() < 0.55 ? antaraDummy_(rnd, 0, 2) : antaraDummy_(rnd, 1, 4);
      var izin = rnd() < 0.7 ? 0 : antaraDummy_(rnd, 1, 3);
      var alpa = rnd() < 0.88 ? 0 : antaraDummy_(rnd, 1, 3);
      var kat = rata >= 87 ? 'tinggi' : rata >= 77 ? 'baik' : 'cukup';
      var catatan = pilihDummy_(rnd, DUMMY_CATATAN_WALI[kat]);
      if (alpa >= 2 || sakit + izin + alpa >= 6) catatan += DUMMY_CATATAN_WALI.absen;
      catatan = catatan.replace(/\{p\}/g, s.panggilan || String(s.nama || '').split(' ')[0]);
      var lvl = rata >= 87 ? 0 : rata >= 76 ? 1 : 2;
      var pred = ['Sangat Baik', 'Baik', 'Cukup'];
      var ek = [{ id: 'ek_pramuka', predikat: pred[Math.min(2, lvl + (rnd() < 0.2 ? 1 : 0))], keterangan: DUMMY_KET_EKSKUL.ek_pramuka[lvl] }];
      if (rnd() < 0.55) {
        var pilihan = ekskulOpsional.filter(function (e) {
          return (e[0] !== 'ek_tilawah' || s.agama === 'Islam') && (e[0] !== 'ek_futsal' || s.jk === 'L' || rnd() < 0.15) &&
                 (e[0] !== 'ek_tari' || s.jk === 'P' || rnd() < 0.1) && (e[0] !== 'ek_english' || k >= 3) && (e[0] !== 'ek_drumband' || k >= 4);
        });
        var e2 = pilihDummy_(rnd, pilihan), l2 = Math.max(0, Math.min(2, lvl + (rnd() < 0.3 ? -1 : 0)));
        ek.push({ id: e2[0], predikat: pred[l2], keterangan: DUMMY_KET_EKSKUL[e2[0]][l2] });
      }
      return { anggota_id: a.id, sakit: sakit, izin: izin, alpa: alpa, catatan: catatan, ekskul: ek };
    });
    jamDummy_(W.t(2, 27, 15, ri * 6));
    apiSimpanWali_({ rombel_id: rb.id, periode_id: periode.id, rows: rows }, wali);

    // b) kokurikuler — kegiatan & capaian per dimensi (v1.15.0: tema data contoh dimasukkan ke Daftar Tema dulu)
    (DUMMY_KOKU[k] || []).forEach(function (kg) {
      if (!cariTemaNama_(kg[1])) apiSimpanTemaKoku_({ nama: kg[1], fase: [rb.fase || faseDari_(rb.tingkat)], dimensi_ids: kg[3] }, operator);
    });
    (DUMMY_KOKU[k] || []).forEach(function (kg, gi) {
      jamDummy_(W.t(2, 2 + gi * 10, 10, ri * 5));
      var row = apiSimpanKegiatan_({ rombel_id: rb.id, periode_id: periode.id, judul: kg[0], tema: kg[1], deskripsi: kg[2], dimensi_ids: kg[3] }, wali);
      var changes = [], catatan = [];
      kls.anggota.forEach(function (a) {
        var dasar = kemampuanDummy_(a.siswa_id).dasar;
        kg[3].forEach(function (d) {
          var v = dasar + (rnd() - 0.5) * 14;
          changes.push({ a: a.id, d: d, v: v >= 89 ? 'Sangat Baik' : v >= 74 ? 'Baik' : v >= 64 ? 'Cukup' : 'Kurang' });
        });
        if (rnd() < 0.22) catatan.push({ a: a.id, text: pilihDummy_(rnd, DUMMY_KOKU_CATATAN) });
      });
      jamDummy_(W.t(3, 20 + gi * 4, 13, ri * 5));
      apiSimpanNilaiKoku_({ kegiatan_id: row.id, changes: changes, catatan: catatan }, wali);
    });
  });

  // b2) v1.15.0: kegiatan kokurikuler lintas kelas Fase B (kelas 3–4), 2 kelompok dengan guru koordinator
  dummyKokuLintas_(periode, W, operator, u, rombel);

  // c) alur rapor STS: 1A–2A dikunci, 3A–4A disetujui, 5A diajukan, 6A dikembalikan untuk revisi
  rombel.forEach(function (rb, ri) {
    var k = Number(rb.tingkat), wali = u('w' + k, 'guru');
    jamDummy_(W.t(2, 28 + Math.min(ri, 2), 10 + ri, 15));
    apiAjukanRapor_({ rombel_id: rb.id, periode_id: periode.id, jenis: 'STS', paksa: true }, wali);
  });
  var r = function (t) { return rombel.filter(function (x) { return Number(x.tingkat) === t; })[0]; };
  jamDummy_(W.t(3, 3, 9, 20));
  setujuiRapor_({ periode_id: periode.id, jenis: 'STS', rombel_ids: [r(1).id, r(2).id] }, kepsek);
  jamDummy_(W.t(3, 3, 13, 5));
  setujuiRapor_({ periode_id: periode.id, jenis: 'STS', rombel_ids: [r(3).id, r(4).id] }, kepsek);
  jamDummy_(W.t(3, 3, 14, 40));
  apiKembalikanRapor_({ rombel_id: r(6).id, periode_id: periode.id, jenis: 'STS',
    catatan: 'Deskripsi capaian Bahasa Indonesia beberapa murid masih terlalu umum. Mohon disesuaikan lalu ajukan kembali.' }, kepsek);
  jamDummy_(W.t(3, 6, 8, 30));
  apiKunciRapor_({ periode_id: periode.id, jenis: 'STS', rombel_ids: [r(1).id, r(2).id] }, operator);

  // d) orang tua: tanda terima rapor STS kelas yang sudah terbit, dan contoh PIN portal
  var catatanOrtu = ['Terima kasih Bu/Pak guru, kami akan dampingi belajar di rumah.', 'Sudah kami baca bersama ananda. Terima kasih.',
    '', '', 'Mohon bimbingannya terus untuk anak kami.', 'Alhamdulillah, terima kasih atas perhatiannya.'];
  var terima = [];
  [1, 2, 3, 4].forEach(function (t, ti) {
    anggotaRombel_(r(t).id).forEach(function (a, i) {
      if (rnd() > 0.6) return;
      var s = petaSiswa[a.siswa_id] || {};
      jamDummy_(W.t(3, 6 + ti, 18 + (i % 4), (i * 7) % 60));
      terima.push({ waktu: nowIso_(), siswa_id: a.siswa_id, periode_id: periode.id, jenis: 'STS', catatan: pilihDummy_(rnd, catatanOrtu) });
      audit_({ s: a.siswa_id, n: 'Orang tua ' + (s.panggilan || s.nama) }, 'TANDA_TERIMA', 'TandaTerima', a.siswa_id, { periode: periode.id, jenis: 'STS' });
    });
  });
  tambah_('TandaTerima', terima);   // sekaligus (sama dengan apiTandaTerima_, tanpa satu-per-satu)
  [[4, 0], [3, 1], [1, 2]].forEach(function (x) {
    var a = anggotaRombel_(r(x[0]).id).sort(function (p, q) { return Number(p.no_absen) - Number(q.no_absen); })[x[1]];
    jamDummy_(W.t(3, 4, 10, 0));
    var p = apiBuatPinOrtu_({ siswa_ids: [a.siswa_id] }, operator)[0];
    hasilPin.push({ kelas: r(x[0]).nama, nama: p.nama, nisn: p.nisn, pin: p.pin });
  });

  // e) satu siswa mutasi (pindah sekolah) di kelas 5A
  var pindah = anggotaRombel_(r(5).id).sort(function (p, q) { return Number(q.no_absen) - Number(p.no_absen); })[0];
  if (pindah) {
    var sp = copy_(petaSiswa[pindah.siswa_id]);
    jamDummy_(W.t(3, 14, 10, 30));
    sp.status = 'pindah'; sp.tgl_mutasi = W.tgl(3, 14);
    sp.ket_mutasi = 'Pindah ke luar kota mengikuti orang tua yang pindah tugas.';
    sp.sekolah_tujuan = 'SD Negeri 2 Harapan Jaya, Kota Sukamaju';
    sp.no_surat_pindah = '421.2/017/SD-TB1/' + W.tgl(3, 14).slice(0, 4);
    apiSimpanSiswa_(sp, operator);
  }
  dummyPesan_(u('w4', 'guru'), u('kepsek', 'kepsek'));
  delProp_('DUMMY_IDS');
  flushAudit_();
  urutkanAuditDummy_();
  return hasilPin;
}

/** v1.15.0: contoh kegiatan lintas kelas (operator) + kelompok + capaian yang diisi koordinator. */
function dummyKokuLintas_(periode, W, operator, u, rombel) {
  var rnd = acakDummy_(1150);   // urutan acak sendiri: data contoh lain tidak berubah
  var fb = rombel.filter(function (r) { return (r.fase || faseDari_(r.tingkat)) === 'B'; });
  if (!fb.length) return;
  var tema = cariTemaNama_('Kearifan Lokal');
  jamDummy_(W.t(2, 6, 9, 0));
  var keg = apiSimpanKegiatanLintas_({ periode_id: periode.id, judul: 'Festival Pangan Lokal Fase B', tema_id: tema ? tema.id : '', tema: 'Kearifan Lokal',
    fase: 'B', deskripsi: 'Murid kelas 3 dan 4 dibagi ke kelompok lintas kelas untuk meneliti, memasak, dan memamerkan pangan khas daerah.',
    dimensi_ids: ['dm_d2', 'dm_d5', 'dm_d8'] }, operator);
  var g1 = [], g2 = [];
  fb.forEach(function (rb) {
    anggotaRombel_(rb.id).sort(function (p, q) { return Number(p.no_absen) - Number(q.no_absen); }).forEach(function (a, i) { (i % 2 ? g2 : g1).push(a.id); });
  });
  [['Kelompok Umbi-umbian', 'pjok', g1], ['Kelompok Jajanan Pasar', 'bing', g2]].forEach(function (x, gi) {
    var koor = u(x[1], 'guru');
    jamDummy_(W.t(2, 7, 9, gi * 10));
    apiSimpanKelompokKoku_({ kegiatan_id: keg.id, nama: x[0], koordinator_id: koor.u, anggota_ids: x[2] }, operator);
    var changes = [], catatan = [];
    x[2].forEach(function (aid) {
      var a = cariId_('Anggota', aid), dasar = kemampuanDummy_(a.siswa_id).dasar;
      ['dm_d2', 'dm_d5', 'dm_d8'].forEach(function (d) {
        var v = dasar + (rnd() - 0.5) * 14;
        changes.push({ a: aid, d: d, v: v >= 89 ? 'Sangat Baik' : v >= 74 ? 'Baik' : v >= 64 ? 'Cukup' : 'Kurang' });
      });
      if (rnd() < 0.2) catatan.push({ a: aid, text: pilihDummy_(rnd, DUMMY_KOKU_CATATAN) });
    });
    jamDummy_(W.t(3, 22, 10, gi * 15));
    apiSimpanNilaiKoku_({ kegiatan_id: keg.id, changes: changes, catatan: catatan }, koor);
  });
}

/** v1.14.0: kontak CRM + contoh blast (status Demo: tidak pernah benar-benar dikirim). */
function dummyPesan_(wali, kepsek) {
  crmSinkron_();
  var kontak = bacaTabel_('CRM_Kontak').filter(function (k) { return k.sumber === 'siswa' && k.no_wa; });
  var patch = [];
  kontak.slice(0, 6).forEach(function (k, i) { patch.push({ id: k.id, tag: i < 4 ? 'Komite' : 'Paguyuban', status_wa: 'Terdaftar', cek_wa_at: nowIso_() }); });
  if (kontak[7]) patch.push({ id: kontak[7].id, opt_out: 'ya', catatan: 'Minta tidak dikirimi pengumuman massal; cukup info rapor.' });
  if (kontak[9]) patch.push({ id: kontak[9].id, status_wa: 'Tidak Terdaftar', cek_wa_at: nowIso_() });
  if (patch.length) upsert_('CRM_Kontak', 'id', patch, ['tag', 'status_wa', 'cek_wa_at', 'opt_out', 'catatan']);
  tambah_('CRM_Kontak', [{ id: uid_('ktk_'), nama: 'Ketua Komite Sekolah', email: '', no_wa: '081200000001', segmen: 'Komite', sumber: 'manual', ref_id: '', rombel_id: '',
    tag: 'Komite', status_wa: '', cek_wa_at: '', opt_out: 'tidak', catatan: 'Rapat komite tiap awal semester.', jumlah_pesan: 0, terakhir_dihubungi: '', info: 'Kontak contoh', dibuat_at: nowIso_(), diperbarui_at: nowIso_() }]);
  var rb4 = bacaTabel_('Rombel').filter(function (r) { return r.nama === '4A'; })[0];
  try {
    if (rb4 && wali.u) apiBuatBlast_({ judul: 'Undangan pembagian rapor 4A', kanal: 'WA', ukuran_batch: 20, jeda: '3-8', sasaran: { jenis: 'ortu', rombel_ids: [rb4.id] },
      pesan: 'Yth. Bapak/Ibu {nama},\nPembagian rapor ananda *{nama_siswa}* (Kelas {kelas}) dilaksanakan Sabtu pukul 08.00 di ruang kelas.\nTerima kasih.\n— {pengirim}, {sekolah}' }, wali);
    if (kepsek.u) apiBuatBlast_({ judul: 'Rapat guru akhir semester', kanal: 'WA', ukuran_batch: 10, jeda: '3-8', sasaran: { jenis: 'staf', peran: ['guru'] },
      pesan: 'Yth. {nama}, rapat guru akhir semester diadakan Jumat pukul 13.00 di ruang guru. — {pengirim}' }, kepsek);
  } catch (e) { Logger.log('ℹ️ Contoh blast dilewati: ' + e.message); }
}

/** Jejak audit diurutkan menurut waktu (halaman Audit membaca baris terakhir sebagai yang terbaru). */
function urutkanAuditDummy_() {
  var sh = sh_('Audit'), h = SCHEMA.Audit, last = sh.getLastRow();
  if (last < 3) return;
  var v = sh.getRange(2, 1, last - 1, h.length).getValues().filter(function (r) { return r[0] !== ''; });
  v.sort(function (a, b) { return String(sel_(a[0])).localeCompare(String(sel_(b[0]))); });
  sh.getRange(2, 1, v.length, h.length).setValues(amanBaris_(v));
}

/* ============================================================
 *  MODE DEMO — masuk satu klik ke akun contoh
 *  Aman karena:
 *   - hanya bekerja bila operator menyalakan "Mode demo" (Pengaturan mode_demo = ya),
 *   - hanya membuka akun berakhiran @demo.sch.id; peran operator tidak pernah diberikan,
 *   - wali murid hanya untuk siswa di rombel yang wali kelasnya akun contoh,
 *   - sesi demo langsung tidak berlaku begitu mode demo dimatikan.
 * ============================================================ */
// [kunci, akun (sebelum @), label, keterangan, ikon]
var DEMO_PERSONA = [
  ['kepsek', 'kepsek', 'Kepala Sekolah', 'Setujui rapor & pantau progres', 'workspace_premium'],
  ['wali', 'wali.4a', 'Wali Kelas', 'Absensi, catatan, leger & rapor', 'co_present'],
  ['bing', 'bing', 'Guru Bahasa Inggris', 'Isi TP & nilai mapel', 'translate'],
  ['pai', 'pai.1', 'Guru PAI', 'Guru agama kelas 1–3', 'menu_book'],
  ['pjok', 'pjok', 'Guru PJOK', 'Guru mapel semua kelas', 'sports_soccer']
];

/**
 * Mode demo hanya berlaku bila sakelar menyala DAN sekolah jelas masih memakai data contoh:
 * semua akun guru/kepala sekolah aktif adalah akun @demo.sch.id, dan semua rombel periode aktif ber-wali akun contoh.
 * Begitu ada guru asli atau rombel asli, mode demo mati sendiri → data siswa asli tidak bisa dibuka tanpa sandi
 * walaupun operator lupa mematikan sakelarnya.
 */
function modeDemo_() {
  if (String(pengaturan_().mode_demo || '').toLowerCase() !== 'ya') return false;
  return !alasanDemoMati_();
}
function alasanDemoMati_() {
  var demo = idAkunDemo_();
  var asli = bacaTabel_('Pengguna').filter(function (u) {
    var p = peranList_(u.peran), aktif = !(String(u.aktif).toLowerCase() === 'false' || u.aktif === false);
    return aktif && !demo[u.id] && (p.indexOf('guru') > -1 || p.indexOf('kepsek') > -1);
  });
  if (asli.length) return 'ada akun guru/kepala sekolah asli (' + asli.length + ')';
  var per = periodeAktif_();
  var rbAsli = per ? bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === per.tahun_ajaran && !demo[r.wali_id]; }) : [];
  if (rbAsli.length) return 'ada rombel dengan wali kelas bukan akun contoh (' + rbAsli.map(function (r) { return r.nama; }).join(', ') + ')';
  return '';
}

function akunDemo_(lokal) {
  var email = (lokal + DUMMY_DOMAIN).toLowerCase();
  return bacaTabel_('Pengguna').filter(function (u) {
    return String(u.email).toLowerCase() === email && !(String(u.aktif).toLowerCase() === 'false' || u.aktif === false);
  })[0] || null;
}

function idAkunDemo_() {
  var m = {};
  bacaTabel_('Pengguna').forEach(function (u) { if (String(u.email).toLowerCase().slice(-DUMMY_DOMAIN.length) === DUMMY_DOMAIN) m[u.id] = 1; });
  return m;
}

/** Siswa contoh untuk wali murid: rombel ber-wali akun contoh, utamakan yang rapornya sudah disetujui. */
function siswaDemo_() {
  var per = periodeAktif_();
  if (!per) return null;
  var demo = idAkunDemo_();
  var st = {};
  bacaTabel_('StatusRapor').forEach(function (x) {
    if (x.periode_id === per.id && (x.status === 'disetujui' || x.status === 'terkunci')) st[x.rombel_id] = 1;
  });
  var rb = bacaTabel_('Rombel').filter(function (r) { return r.tahun_ajaran === per.tahun_ajaran && demo[r.wali_id]; })
    .sort(function (a, b) { return (st[b.id] ? 1 : 0) - (st[a.id] ? 1 : 0) || Number(b.tingkat) - Number(a.tingkat); });
  for (var i = 0; i < rb.length; i++) {
    var a = anggotaRombel_(rb[i].id).sort(function (p, q) { return Number(p.no_absen) - Number(q.no_absen); })[0];
    var s = a && cariId_('Siswa', a.siswa_id);
    if (s && String(s.status || 'aktif') === 'aktif') return { siswa: s, rombel: rb[i] };
  }
  return null;
}

/** Daftar pilihan masuk demo untuk halaman masuk (publik). Kosong bila mode demo mati. */
function daftarDemo_() {
  try {
    if (!modeDemo_()) return [];
    var out = [];
    DEMO_PERSONA.forEach(function (p) {
      var u = akunDemo_(p[1]);
      if (!u) return;
      var ket = p[3];
      if (p[0] === 'wali') {
        var per = periodeAktif_();
        var rb = per && bacaTabel_('Rombel').filter(function (r) { return r.wali_id === u.id && r.tahun_ajaran === per.tahun_ajaran; })[0];
        if (rb) ket = 'Kelas ' + rb.nama + ' — absensi, catatan, leger & rapor';
      }
      out.push({ k: p[0], label: p[2], nama: u.nama, ket: ket, ikon: p[4] });
    });
    out.push({ k: 'superadmin', label: 'Superadmin', nama: 'Superadmin (tur)', ket: 'Token WA, notifikasi & akun operator — hanya lihat', ikon: 'shield_person' });
    var sd = siswaDemo_();
    if (sd) out.push({ k: 'ortu', label: 'Wali Murid', nama: 'Orang tua ' + sd.siswa.nama, ket: 'Kelas ' + sd.rombel.nama + ' — lihat rapor ananda', ikon: 'family_restroom' });
    return out;
  } catch (e) { return []; }
}

function apiLoginDemo_(d) {
  if (!modeDemo_()) throw Gagal('Mode demo tidak aktif. Masuk dengan email dan kata sandi.', 'AKSES');
  var k = str_(d.k);
  if (k === 'ortu') {
    var sd = siswaDemo_();
    if (!sd) throw Gagal('Belum ada data siswa contoh. Operator perlu menjalankan isiDataDummy.', 'VALIDASI');
    var tokO = buatSesi_({ s: sd.siswa.id, r: ['ortu'], n: sd.siswa.nama, dm: 1 }, SESI_ORTU_JAM);
    audit_({ s: sd.siswa.id, n: 'Demo: wali murid' }, 'LOGIN_DEMO', 'Siswa', sd.siswa.id);
    return { token: tokO, user: { id: sd.siswa.id, nama: sd.siswa.nama, peran: ['ortu'], demo: true } };
  }
  if (k === 'superadmin') {
    // v1.14.0: tur superadmin — hanya lihat (semua aksi simpan ditolak di dispatch_), tanpa akun di sheet Pengguna
    var u0 = { u: DEMO_SA_ID, r: ['superadmin'], n: 'Superadmin (demo)', dm: 1 };
    var tokS = buatSesi_({ u: DEMO_SA_ID, r: ['superadmin'], n: u0.n, dm: 1 }, 2);
    audit_(u0, 'LOGIN_DEMO', 'Pengguna', DEMO_SA_ID);
    return { token: tokS, user: { id: DEMO_SA_ID, nama: u0.n, peran: ['superadmin'], demo: true }, boot: bootAman_(u0) };
  }
  var p = DEMO_PERSONA.filter(function (x) { return x[0] === k; })[0];
  if (!p) throw Gagal('Pilihan akun demo tidak dikenal.', 'VALIDASI');
  var u = akunDemo_(p[1]);
  if (!u) throw Gagal('Akun contoh "' + p[2] + '" belum ada. Operator perlu menjalankan isiDataDummy.', 'VALIDASI');
  var peran = String(u.peran || 'guru').split(',').map(function (x) { return x.trim(); })
    .filter(function (x) { return x && x !== 'operator'; });   // peran operator tidak pernah lewat mode demo
  if (!peran.length) peran = ['guru'];
  var token = buatSesi_({ u: u.id, r: peran, n: u.nama, dm: 1 });
  audit_({ u: u.id, n: u.nama }, 'LOGIN_DEMO', 'Pengguna', u.id);
  return { token: token, user: { id: u.id, nama: u.nama, peran: peran, email: u.email, nip: u.nip, demo: true },
    boot: bootAman_({ u: u.id, r: peran, n: u.nama, dm: 1 }) };
}

/** Dari editor: nyalakan / matikan mode demo tanpa membuka aplikasi. */
function aktifkanModeDemo() { upsert_('Pengaturan', 'key', [{ key: 'mode_demo', value: 'ya' }], ['value']); bumpSemua_(); Logger.log('✅ Mode demo AKTIF — tombol masuk satu klik tampil di halaman masuk.'); }
function matikanModeDemo() { upsert_('Pengaturan', 'key', [{ key: 'mode_demo', value: 'tidak' }], ['value']); bumpSemua_(); Logger.log('⛔ Mode demo MATI — semua sesi demo berakhir.'); }



// ==================== Kode.gs ====================
/* ######################## Kode ######################## */

/**
 * ============================================================
 *  RAPORKILAT SD — Kode.gs
 *  Pintu masuk REST API (doGet / doPost) — JSON murni.
 *  Frontend (GitHub Pages) memanggil dengan:
 *    fetch(GAS_URL, { method:'POST',
 *      headers:{'Content-Type':'text/plain;charset=utf-8'},
 *      body: JSON.stringify({ action, token, data }) })
 * ============================================================
 */

/**
 * Daftar rute (dibangun saat dipanggil agar aman terhadap urutan file .gs). roles:
 *  'pub'  = tanpa login
 *  'staf' = operator / guru / kepsek
 *  'ortu' = portal orang tua
 *  array  = peran tertentu
 * w: true = operasi tulis (pakai LockService)
 */
var _ROUTES = null;
function routes_() {
  if (_ROUTES) return _ROUTES;
  _ROUTES = {
  ping:                { roles: 'pub', fn: function () { return { pong: true, v: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') }; } },
  login:               { roles: 'pub', fn: apiLogin_ },
  loginOrtu:           { roles: 'pub', fn: apiLoginOrtu_ },
  loginDemo:           { roles: 'pub', fn: apiLoginDemo_ },
  loginSuperadmin:     { roles: 'pub', fn: apiLoginSuperadmin_ },
  verifikasi:          { roles: 'pub', fn: apiVerifikasi_ },
  infoSekolah:         { roles: 'pub', fn: apiInfoSekolah_ },
  ujiNotif:            { roles: ['operator'], fn: apiUjiNotif_ },
  buatCadangan:        { roles: ['operator'], fn: apiBuatCadangan_ },
  eksporCadangan:      { roles: ['operator'], fn: apiEksporCadangan_ },

  boot:                { roles: 'staf', fn: apiBoot_ },
  gantiSandi:          { roles: 'staf', fn: apiGantiSandi_, w: true },

  // ---- Master data (operator) ----
  simpanPengaturan:    { roles: ['operator'], fn: apiSimpanPengaturan_, w: true },
  simpanPredikat:      { roles: ['operator'], fn: apiSimpanPredikat_, w: true },
  simpanPeriode:       { roles: ['operator'], fn: apiSimpanPeriode_, w: true },
  simpanPengguna:      { roles: ['operator'], fn: apiSimpanPengguna_, w: true },
  resetSandiPengguna:  { roles: ['operator'], fn: apiResetSandiPengguna_, w: true },
  daftarSiswa:         { roles: ['operator', 'kepsek'], fn: apiDaftarSiswa_ },
  simpanSiswa:         { roles: ['operator'], fn: apiSimpanSiswa_, w: true },
  importSiswa:         { roles: ['operator'], fn: apiImportSiswa_, w: true },
  buatPinOrtu:         { roles: ['operator'], fn: apiBuatPinOrtu_, w: true },
  simpanRombel:        { roles: ['operator'], fn: apiSimpanRombel_, w: true },
  hapusRombel:         { roles: ['operator'], fn: apiHapusRombel_, w: true },
  setAnggota:          { roles: ['operator'], fn: apiSetAnggota_, w: true },
  naikKelas:           { roles: ['operator'], fn: apiNaikKelas_, w: true },
  simpanMapel:         { roles: ['operator'], fn: apiSimpanMapel_, w: true },
  simpanMapelRombel:   { roles: ['operator'], fn: apiSimpanMapelRombel_, w: true },
  terapkanBobot:       { roles: ['operator'], fn: apiTerapkanBobot_, w: true },
  hapusMapelRombel:    { roles: ['operator'], fn: apiHapusMapelRombel_, w: true },
  simpanEkskul:        { roles: ['operator'], fn: apiSimpanEkskul_, w: true },
  migrasiPindai:       { roles: ['operator'], fn: apiMigrasiPindai_ },
  migrasiJalankan:     { roles: ['operator'], fn: apiMigrasiJalankan_, w: true },
  // v1.11.0: dokumen administrasi & privasi
  bukuInduk:           { roles: ['operator', 'kepsek'], fn: apiBukuInduk_ },
  pratinjauRetensi:    { roles: ['operator'], fn: apiPratinjauRetensi_ },
  jalankanRetensi:     { roles: ['operator'], fn: apiJalankanRetensi_, w: true },

  // ---- Rombel & buku nilai (guru) ----
  rombelDetail:        { roles: 'staf', fn: apiRombelDetail_ },
  bukuNilai:           { roles: 'staf', fn: apiBukuNilai_ },
  simpanTP:            { roles: 'staf', fn: apiSimpanTP_, w: true },
  salinTP:             { roles: 'staf', fn: apiSalinTP_, w: true },
  simpanNilai:         { roles: 'staf', fn: apiSimpanNilai_, w: 'sempit' },
  simpanDeskripsi:     { roles: 'staf', fn: apiSimpanDeskripsi_, w: 'sempit' },
  simpanBobot:         { roles: 'staf', fn: apiSimpanBobot_, w: true },
  simpanCatatanFormatif: { roles: 'staf', fn: apiSimpanCatatanFormatif_, w: 'sempit' },

  // ---- Wali kelas ----
  waliData:            { roles: 'staf', fn: apiWaliData_ },
  simpanWali:          { roles: 'staf', fn: apiSimpanWali_, w: 'sempit' },
  kokurikuler:         { roles: 'staf', fn: apiKokurikuler_ },
  simpanKegiatan:      { roles: 'staf', fn: apiSimpanKegiatan_, w: true },
  hapusKegiatan:       { roles: 'staf', fn: apiHapusKegiatan_, w: true },
  simpanNilaiKoku:     { roles: 'staf', fn: apiSimpanNilaiKoku_, w: 'sempit' },
  // v1.15.0: Data Kokurikuler (tema, kegiatan lintas kelas, kelompok + koordinator) — Kokurikuler.gs
  dataKoku:            { roles: 'staf', fn: apiDataKoku_ },
  simpanTemaKoku:      { roles: ['operator'], fn: apiSimpanTemaKoku_, w: true },
  hapusTemaKoku:       { roles: ['operator'], fn: apiHapusTemaKoku_, w: true },
  simpanKegiatanLintas: { roles: ['operator'], fn: apiSimpanKegiatanLintas_, w: true },
  simpanKelompokKoku:  { roles: ['operator'], fn: apiSimpanKelompokKoku_, w: true },
  hapusKelompokKoku:   { roles: ['operator'], fn: apiHapusKelompokKoku_, w: true },
  kokuKelompok:        { roles: 'staf', fn: apiKokuKelompok_ },
  leger:               { roles: 'staf', fn: apiLeger_ },
  raporData:           { roles: 'staf', fn: apiRaporData_ },
  eksporERapor:        { roles: 'staf', fn: apiEksporERapor_ },
  ajukanRapor:         { roles: 'staf', fn: apiAjukanRapor_, w: true },
  ingatkanGuru:        { roles: 'staf', fn: apiIngatkanGuru_ },
  laporGalat:          { roles: 'any', fn: apiLaporGalat_ },
  laporanGalat:        { roles: ['operator'], fn: function () { return laporanGalatHarian(true); } },

  // ---- Kepala sekolah & operator ----
  progres:             { roles: 'staf', fn: apiProgres_ },
  setujuiRapor:        { roles: ['kepsek'], fn: apiSetujuiRapor_, w: true },
  kembalikanRapor:     { roles: ['kepsek'], fn: apiKembalikanRapor_, w: true },
  kunciRapor:          { roles: ['operator'], fn: apiKunciRapor_, w: true },
  bukaKunciRapor:      { roles: ['operator'], fn: apiBukaKunciRapor_, w: true },
  auditLog:            { roles: ['operator', 'kepsek'], fn: apiAuditLog_ },

  // ---- Portal orang tua ----
  ortuRapor:           { roles: 'ortu', fn: apiOrtuRapor_ },
  tandaTerima:         { roles: 'ortu', fn: apiTandaTerima_, w: true },

  // ---- v1.14.0: Pesan WA/email, blast, CRM kontak (Pesan.gs) ----
  pesanInfo:           { roles: 'staf', fn: apiPesanInfo_ },
  blastSasaran:        { roles: 'staf', fn: apiBlastSasaran_ },
  buatBlast:           { roles: 'staf', fn: apiBuatBlast_, w: true },
  daftarBlast:         { roles: 'staf', fn: apiDaftarBlast_ },
  hentikanBlast:       { roles: 'staf', fn: apiHentikanBlast_, w: true },
  riwayatPesan:        { roles: ['operator', 'kepsek'], fn: apiRiwayatPesan_ },
  prosesAntrian:       { roles: ['operator'], fn: apiProsesAntrian_ },
  crmDaftar:           { roles: 'staf', fn: apiCrmDaftar_ },
  crmSinkron:          { roles: ['operator', 'kepsek'], fn: apiCrmSinkron_, w: true },
  crmSimpan:           { roles: 'staf', fn: apiCrmSimpan_, w: true },
  crmHapus:            { roles: ['operator'], fn: apiCrmHapus_, w: true },
  crmGabung:           { roles: ['operator'], fn: apiCrmGabung_, w: true },
  crmInteraksi:        { roles: 'staf', fn: apiCrmInteraksi_ },
  crmCatatInteraksi:   { roles: 'staf', fn: apiCrmCatatInteraksi_, w: true },
  cekNomorWA:          { roles: ['operator', 'kepsek'], fn: apiCekNomorWA_ },

  // ---- v1.14.0: Superadmin (Superadmin.gs) ----
  saInfo:              { roles: ['superadmin'], fn: apiSaInfo_ },
  saSimpanToken:       { roles: ['superadmin'], fn: apiSaSimpanToken_, w: true },
  saSimpanNotif:       { roles: ['superadmin'], fn: apiSaSimpanNotif_, w: true },
  saUjiWA:             { roles: ['superadmin'], fn: apiSaUjiWA_ },
  saPasangPemicu:      { roles: ['superadmin'], fn: apiSaPasangPemicu_, w: true },

  // ---- Batch: beberapa panggilan baca dalam 1 eksekusi ----
  batch:               { roles: 'any', fn: null }
  };
  return _ROUTES;
}

var BATAS_PERMINTAAN = 8 * 1024 * 1024;   // 8 MB — impor/migrasi terbesar jauh di bawah ini

function doGet(e) {
  var p = (e && e.parameter) || {};
  var body = { action: p.action || 'ping', data: p.kode ? { kode: p.kode } : {} };
  if (body.action !== 'ping' && body.action !== 'verifikasi' && body.action !== 'infoSekolah') {
    return keluar_(fail_('Gunakan metode POST untuk aksi ini.', 'METODE'));
  }
  return jalankan_(body);
}

function doPost(e) {
  var body = {};
  var isi = (e && e.postData && e.postData.contents) || '{}';
  if (isi.length > BATAS_PERMINTAAN) return keluar_(fail_('Permintaan terlalu besar.', 'TERLALU_BESAR'));
  try {
    body = JSON.parse(isi);
  } catch (err) {
    return keluar_(fail_('Format permintaan tidak valid.', 'FORMAT'));
  }
  return jalankan_(body);
}

function jalankan_(body) {
  var t0 = Date.now(), res;
  try {
    if (body.action === 'batch') {
      var user = sesiDari_(body.token);
      if (!user) throw Gagal('Sesi berakhir. Silakan masuk lagi.', 'SESI');
      var calls = (body.data && body.data.calls) || [];
      if (calls.length > 12) throw Gagal('Terlalu banyak panggilan dalam satu batch.', 'BATCH');
      var hasil = calls.map(function (c) {
        try {
          var r = routes_()[c.action];
          if (!r || r.w || !r.fn || r.roles === 'pub') throw Gagal('Aksi batch tidak diizinkan: ' + c.action, 'BATCH');
          cekPeran_(user, r.roles);
          return ok_(r.fn(c.data || {}, user));
        } catch (err) {
          if (err && err.code) return fail_(err.message, err.code);
          return fail_(galatServer_(err, 'batch:' + c.action, body.token), 'SERVER');
        }
      });
      res = ok_(hasil);
    } else {
      res = dispatch_(body);
    }
  } catch (err) {
    if (err && err.code) {
      res = fail_(err.message, err.code);
      if (err.code === 'SIBUK') hitungSibuk_();   // v1.9.0: dihitung untuk laporan harian
    } else {
      res = fail_(galatServer_(err, body.action, body.token), 'SERVER');
    }
  }
  // P4.1: notifikasi dikirim di luar kunci simpan; kegagalan kirim tidak memengaruhi respons
  try { kirimNotif_(); } catch (e) { console.warn('notifikasi: ' + e.message); }
  flushAudit_();
  res.ms = Date.now() - t0;
  res.v = APP_VERSION;
  return keluar_(res);
}

/**
 * Galat internal: detail ke log server (Eksekusi) dan sheet Galat; klien menerima pesan umum + nomor rujukan.
 * Mengembalikan pesan untuk klien.
 */
function galatServer_(err, aksi, token) {
  var ref = acak_(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
  console.error('[' + ref + '] ' + aksi + ': ' + (err && err.stack ? err.stack : err));
  catatGalat_({ sumber: 'server', aksi: aksi, kode: ref, pesan: err && err.message ? err.message : String(err),
    detail: err && err.stack ? err.stack : '', pengguna: penggunaToken_(token) });
  return 'Terjadi kesalahan di server. Coba lagi; bila berulang, sampaikan kode ' + ref + ' ke operator.';
}
function penggunaToken_(token) {
  try { var p = token ? verifyToken_(token) : null; return p ? (p.n || '') + ' (' + (p.u || p.s || '-') + ')' : '-'; }
  catch (e) { return '-'; }
}

function dispatch_(body) {
  var r = routes_()[body.action];
  if (!r || !r.fn) throw Gagal('Aksi tidak dikenal: ' + body.action, 'AKSI');
  var user = null;
  if (r.roles !== 'pub') {
    user = sesiDari_(body.token);
    if (!user) throw Gagal('Sesi berakhir. Silakan masuk lagi.', 'SESI');
    cekPeran_(user, r.roles);
  }
  var data = body.data || {};
  if (user && user.dm && punya_(user, 'superadmin') && r.w) throw Gagal('Mode demo superadmin hanya untuk melihat-lihat. Perubahan tidak disimpan.', 'DEMO');
  // w: true → seluruh aksi di bawah kunci; w: 'sempit' → aksi mengatur kuncinya sendiri lewat kritis_ (v1.8.0)
  if (r.w === true) return ok_(denganKunci_(function () { return r.fn(data, user); }));
  return ok_(r.fn(data, user));
}

function keluar_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Sesi & peran ---------- */
function sesiDari_(token) {
  var p = verifyToken_(token);
  if (!p) return null;
  if (p.dm && !modeDemo_()) return null;   // sesi demo otomatis berakhir saat mode demo dimatikan
  // Token hanya berlaku selama akunnya masih ada & aktif, dan perannya masih dimiliki
  // (mis. akun dihapus/dinonaktifkan langsung di spreadsheet, atau peran dicabut).
  if (p.u === DEMO_SA_ID) return p.dm ? p : null;   // v1.14.0: tur superadmin mode demo (hanya lihat)
  if (p.u && p.u !== 'darurat') {
    var u = cariId_('Pengguna', p.u);
    if (!u || String(u.aktif).toLowerCase() === 'false' || u.aktif === false) return null;
    var kini = peranList_(u.peran);
    if ((p.r || []).some(function (r) { return kini.indexOf(r) < 0; })) return null;
  } else if (p.s) {
    if (!cariId_('Siswa', p.s)) return null;
  }
  return p;
}

function punya_(user, peran) {
  if (!user || !user.r) return false;
  if (user.r.indexOf(peran) > -1) return true;
  // v1.14.0: superadmin berada di atas operator → memegang semua hak operator (bukan hak kepala sekolah)
  return peran === 'operator' && user.r.indexOf('superadmin') > -1;
}

function cekPeran_(user, roles) {
  if (roles === 'any') return;
  if (roles === 'ortu') {
    if (!punya_(user, 'ortu')) throw Gagal('Akses khusus orang tua.', 'AKSES');
    return;
  }
  if (punya_(user, 'ortu')) throw Gagal('Akses ditolak untuk akun orang tua.', 'AKSES');
  if (roles === 'staf') return;
  for (var i = 0; i < roles.length; i++) if (punya_(user, roles[i])) return;
  // operator boleh menjalankan semua aksi staf kecuali persetujuan kepala sekolah
  throw Gagal('Anda tidak memiliki hak untuk aksi ini.', 'AKSES');
}

/* ============================================================
 *  AUTENTIKASI
 * ============================================================ */
function apiLogin_(d) {
  var email = str_(d.email).toLowerCase();
  var sandi = String(d.password || '');
  if (!email || !sandi) throw Gagal('Email dan kata sandi wajib diisi.', 'VALIDASI');
  if (email.length > 254 || sandi.length > 200) throw Gagal('Email atau kata sandi salah.', 'LOGIN');
  cekKunciLogin_(email);

  // Akses darurat (dibuat saat setup, hanya di Script Properties)
  if (email === prop_('EMERGENCY_USER', 'darurat') && d.mode !== 'superadmin') {
    if (!cekSandi_('darurat', sandi)) { catatGagalLogin_(email); throw Gagal('Email atau kata sandi salah.', 'LOGIN'); }
    resetGagalLogin_(email);
    var tokD = buatSesi_({ u: 'darurat', r: ['operator'], n: 'Akses Darurat' }, 2);
    audit_({ u: 'darurat', n: 'Akses Darurat' }, 'LOGIN_DARURAT', 'Pengguna', 'darurat');
    return { token: tokD, user: { id: 'darurat', nama: 'Akses Darurat', peran: ['operator'], email: email },
      boot: bootAman_({ u: 'darurat', r: ['operator'], n: 'Akses Darurat' }) };
  }

  var u = null;
  bacaTabel_('Pengguna').forEach(function (r) {
    if (String(r.email).toLowerCase() === email) u = r;
  });
  // sandi selalu diperiksa (akun tidak ada pun) → lama respons sama, email tidak bisa ditebak dari waktunya
  var sandiBenar = cekSandi_(u ? u.id : '__tidak_ada__', sandi);
  if (!u || String(u.aktif).toLowerCase() === 'false' || u.aktif === false || !sandiBenar) {
    catatGagalLogin_(email);
    throw Gagal('Email atau kata sandi salah.', 'LOGIN');
  }
  resetGagalLogin_(email);
  var peran = String(u.peran || 'guru').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  // v1.14.0: akun superadmin punya pintu masuk sendiri (#/superadmin), sesinya lebih pendek
  var sa = peran.indexOf('superadmin') > -1;
  if (sa !== (d.mode === 'superadmin')) {
    if (sa) throw Gagal('Akun ini adalah akun Superadmin. Masuk lewat halaman "Masuk Superadmin".', 'SUPERADMIN');
    throw Gagal('Akun ini bukan akun Superadmin. Masuk lewat halaman masuk guru/staf.', 'LOGIN');
  }
  var token = buatSesi_({ u: u.id, r: peran, n: u.nama }, sa ? SESI_SUPERADMIN_JAM : SESI_JAM);
  if (sa) audit_({ u: u.id, n: u.nama }, 'LOGIN_SUPERADMIN', 'Pengguna', u.id);
  // data boot ikut dikirim → hemat satu perjalanan ke server saat masuk
  return { token: token, user: { id: u.id, nama: u.nama, peran: peran, email: u.email, nip: u.nip },
    wajibGanti: prop_('GANTI_' + u.id) === '1',
    boot: bootAman_({ u: u.id, r: peran, n: u.nama }) };
}

/** v1.14.0: pintu masuk superadmin (halaman #/superadmin). Pemeriksaan sandi & batas percobaan sama dengan login biasa. */
function apiLoginSuperadmin_(d) {
  return apiLogin_({ email: d.email, password: d.password, mode: 'superadmin' });
}

function bootAman_(user) {
  try { return apiBoot_({}, user); } catch (e) { return null; }
}

function apiLoginOrtu_(d) {
  var nisn = str_(d.nisn), pin = str_(d.pin);
  if (!nisn || !pin) throw Gagal('NISN dan PIN wajib diisi.', 'VALIDASI');
  if (!/^\d{1,20}$/.test(nisn) || pin.length > 20) throw Gagal('NISN atau PIN salah. Minta PIN ke wali kelas/operator sekolah.', 'LOGIN');
  cekKunciLogin_('o_' + nisn);
  var s = null;
  bacaTabel_('Siswa').forEach(function (r) { if (String(r.nisn) === nisn) s = r; });
  var pinBenar = cekSandi_('ortu_' + (s ? s.id : '__tidak_ada__'), pin);   // selalu dihitung (waktu respons sama)
  if (!s || !pinBenar) {
    catatGagalLogin_('o_' + nisn);
    throw Gagal('NISN atau PIN salah. Minta PIN ke wali kelas/operator sekolah.', 'LOGIN');
  }
  resetGagalLogin_('o_' + nisn);
  var token = buatSesi_({ s: s.id, r: ['ortu'], n: s.nama }, SESI_ORTU_JAM);
  return { token: token, user: { id: s.id, nama: s.nama, peran: ['ortu'] } };
}

function apiGantiSandi_(d, user) {
  if (user.dm) throw Gagal('Akun demo tidak bisa mengganti kata sandi.', 'AKSES');
  if (user.u === 'darurat') throw Gagal('Akun darurat tidak bisa ganti sandi dari aplikasi. Gunakan resetAksesDarurat() di editor.', 'AKSES');
  if (!cekSandi_(user.u, String(d.lama || ''))) throw Gagal('Kata sandi lama salah.', 'VALIDASI');
  var baru = String(d.baru || '');
  if (baru.length < 8) throw Gagal('Kata sandi baru minimal 8 karakter.', 'VALIDASI');
  if (baru === String(d.lama || '')) throw Gagal('Kata sandi baru harus berbeda dari sandi lama.', 'VALIDASI');
  setSandi_(user.u, baru);
  delProp_('GANTI_' + user.u);
  revokeAll_(user.u);
  audit_(user, 'GANTI_SANDI', 'Pengguna', user.u);
  var token = buatSesi_({ u: user.u, r: user.r, n: user.n }, punya_(user, 'superadmin') ? SESI_SUPERADMIN_JAM : SESI_JAM);
  return { token: token };
}

function apiInfoSekolah_() {
  // Data publik untuk halaman depan/masuk (P2.1). Nomor WA operator sengaja publik agar orang tua & guru bisa menghubungi (P2.6).
  var p = pengaturan_();
  var wa = String(p.wa_operator || '').replace(/\D/g, '');
  if (wa.charAt(0) === '0') wa = '62' + wa.slice(1);
  var per = null;
  try { per = periodeAktif_(); } catch (e) { per = null; }
  var ta = per ? 'TA ' + per.tahun_ajaran + ' · Semester ' + per.semester + (String(per.semester) === '1' ? ' (Ganjil)' : ' (Genap)') : '';
  return { nama: p.nama_sekolah || '', npsn: p.npsn || '', logo: p.logo_url || '', kota: p.kota || '', alamat: p.alamat || '', wa: wa.length >= 9 ? wa : '', ta: ta,
    demo: daftarDemo_(),
    // v1.11.0: halaman Privasi
    privasi: { kontak: str_(p.privasi_kontak), email: str_(p.email), telepon: str_(p.telepon), bulan: bulanRetensi_() } };
}

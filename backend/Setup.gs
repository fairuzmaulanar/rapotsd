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
  retensi_otomatis: ['tidak', 'ya = hapus otomatis tiap bulan (pemicu retensiBulanan)'],
  // v1.16.0: tampilan & cetak rapor (menu Tampilan Rapor)
  margin_atas: ['14', 'Margin atas lembar rapor (mm)'], margin_bawah: ['17', 'Margin bawah (mm)'],
  margin_kiri: ['15', 'Margin kiri (mm)'], margin_kanan: ['15', 'Margin kanan (mm)'],
  posisi_ttd_kepsek: ['sejajar', 'sejajar = TTD kepala sekolah sebaris dengan wali kelas; tengah = di tengah bawah'],
  isi_ttd: ['ttd_stempel', 'Gambar pada rapor yang sudah disetujui: tanpa, ttd, ttd_stempel'],
  tampil_nama_wali: ['ya', 'ya = nama & NIP wali kelas tercetak'],
  halaman_awal: ['1', 'Nomor halaman pertama rapor PDF (bila rapor dijilid di buku rapor)'],
  judul_kelompok_mapel: ['otomatis', 'Subjudul kelompok mapel: otomatis (bila >1 kelompok), selalu, tidak'],
  kop_rapor: ['teks', 'teks = kop disusun dari profil sekolah; gambar = gambar kop unggahan'],
  logo_id: ['', 'Logo sekolah (id gambar, diatur di menu Tampilan Rapor)'], logo_pemda_id: ['', 'Logo daerah (id gambar)'],
  kop_id: ['', 'Gambar kop (id gambar)'], ttd_kepsek_id: ['', 'Tanda tangan kepala sekolah (id gambar)'], stempel_id: ['', 'Stempel sekolah (id gambar)']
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
    tambah_('Ekskul', [{ id: 'ek_pramuka', nama: 'Pramuka', wajib: true, pembina: '', jenis: 'Pramuka' }]);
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
  // v1.16.0: kelompok mapel di rapor (Wajib, Pilihan, Muatan Lokal) + jenis ekskul lama ditebak dari namanya
  var mt = migrasiTampilanRapor_();
  if (mt.kelompok || mt.ekskul) Logger.log('🖨️ Tampilan rapor: ' + mt.kelompok + ' kelompok mapel dibuat, ' + mt.ekskul + ' ekskul diberi jenis.');
  // v1.14.0: superadmin pertama + pemicu antrean pesan WA/email
  pastikanSuperadmin_();
  try { pasangPemicuNotif(); } catch (e) { Logger.log('⚠️ Pemicu antrean belum terpasang (' + e.message + '). Jalankan pasangPemicuNotif dari editor.'); }
  bumpSemua_();
  Logger.log('✅ Setup selesai. Spreadsheet: ' + ss.getUrl());
  Logger.log('➡️  Lanjut: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone), salin URL /exec ke js/config.js');
}

function bumpSemua_() {
  TABEL_CACHE.forEach(function (n) { bump_('t_' + n); });
  ['BukuNilai', 'WaliBlok', 'Kegiatan', 'RaporTerbit', 'Aset'].forEach(function (n) { bump_('ix_' + n); bump_('rk_' + n); bump_('b_' + n); });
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



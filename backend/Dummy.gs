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
  tambah_('Ekskul', DUMMY_EKSKUL.map(function (e) { return { id: e[0], nama: e[1], wajib: e[2], pembina: e[3], jenis: tebakJenisEkskul_(e[1]) }; }));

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



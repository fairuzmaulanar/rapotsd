/* ============================================================
   RaporKilat SD — v1.11.0: dokumen administrasi
   - Buku induk peserta didik (riwayat rapor akhir semester yang
     sudah disetujui, identitas, mutasi) → pratinjau, cetak, PDF
   - Surat keterangan pindah / keluar sekolah (+ lampiran nilai)
   - Ekspor nilai ke Excel untuk aplikasi e-Rapor
   Semua dokumen disusun sebagai daftar blok: Cetak.dokumen
   menggambarnya sebagai HTML, PDFRapor.dokumen sebagai PDF teks.
   ============================================================ */
'use strict';

const Arsip = (() => {
  const JK = v => v === 'P' ? 'Perempuan' : v === 'L' ? 'Laki-laki' : '-';
  const TA_PENDEK = ta => String(ta || '').replace(/^(\d{2})?(\d{2})\/(\d{2})?(\d{2})$/, '$2/$4');
  const STATUS = { aktif: 'Masih bersekolah', pindah: 'Pindah sekolah', keluar: 'Keluar / mengundurkan diri', lulus: 'Lulus' };
  const hariIni = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
  const ttl = s => [s.tempat_lahir, tglID(s.tanggal_lahir)].filter(Boolean).join(', ') || '-';
  const angka = v => v === null || v === undefined || v === '' ? '-' : typeof v === 'number' ? (Math.round(v * 10) / 10).toLocaleString('id-ID') : v;
  const tempat = sk => String(sk.kota || '').replace(/^(kabupaten|kab\.|kota)\s+/i, '');   // "Kabupaten Mekarsari" → "Mekarsari, 5 Desember 2026"

  /** Tabel riwayat nilai: baris = mapel, kolom = semester (kelas, smt, TA). */
  function blokRiwayat(x) {
    const riw = x.riwayat || [];
    if (!riw.length) return [{ t: 'par', teks: 'Belum ada catatan rapor akhir semester untuk peserta didik ini.', rata: 'left' }];
    const mapel = [];
    riw.forEach(e => (e.mapel || []).forEach(m => { if (!mapel.includes(m.nama)) mapel.push(m.nama); }));
    const sel = (e, isi) => e.terbit ? { t: isi, rata: 'center' } : { t: '·', rata: 'center' };
    const keputusan = e => !e.terbit || e.semester !== 2 || !e.naik ? '' : e.tingkat >= 6 ? (e.naik === 'ya' ? 'Lulus' : 'Belum lulus') : (e.naik === 'ya' ? 'Naik' : 'Tinggal');
    const kecil = riw.length > 8;
    const baris = mapel.map((nm, i) => [i + 1, nm, ...riw.map(e => {
      const m = (e.mapel || []).find(y => y.nama === nm);
      return sel(e, m ? angka(m.na) : '');
    })]);
    baris.push(['', { t: 'Rata-rata', f: 'b' }, ...riw.map(e => e.terbit ? { t: angka(e.rata), f: 'b', rata: 'center' } : { t: '·', rata: 'center' })]);
    [['sakit', 'Sakit'], ['izin', 'Izin'], ['alpa', 'Tanpa keterangan']].forEach(([k, l]) => baris.push(['', l, ...riw.map(e => sel(e, e.absensi ? String(e.absensi[k] || 0) : '-'))]));
    if (riw.some(e => e.semester === 2)) baris.push(['', 'Keputusan', ...riw.map(e => sel(e, keputusan(e)))]);
    const belum = riw.filter(e => !e.terbit).map(e => 'Kelas ' + e.kelas + ' smt ' + e.semester + ' ' + e.tahun_ajaran + ': ' + e.label);
    // kolom semester selebar seperlunya (maks. 11% lebar kertas); sisanya untuk nama mapel agar tidak terlipat
    const lebarSmt = Math.min(0.11, 0.66 / riw.length);
    const out = [{ t: 'tabel', size: kecil ? 8 : 9, kolom: [{ lebar: kecil ? 18 : 24, rata: 'center' }, {}, ...riw.map(() => ({ lebar: lebarSmt, rata: 'center' }))],
      kepala: ['No', 'Mata Pelajaran', ...riw.map(e => e.kelas + '\nSmt ' + e.semester + '\n' + TA_PENDEK(e.tahun_ajaran))], baris }];
    if (belum.length) out.push({ t: 'kecil', teks: '· = rapor belum disetujui kepala sekolah, belum dicatat. ' + belum.join('; ') + '.' });
    out.push({ t: 'kecil', teks: 'Nilai diambil dari rapor akhir semester yang sudah disetujui kepala sekolah (salinan resmi), bukan dari nilai yang masih bisa berubah.' });
    return out;
  }

  /** Buku induk satu siswa → dokumen. */
  function dokBukuInduk(bi, x, kertas) {
    const s = x.siswa, sk = bi.sekolah, st = s.status || 'aktif';
    const ortu = [['Nama ayah', s.nama_ayah], ['Pekerjaan ayah', s.pekerjaan_ayah], ['Nama ibu', s.nama_ibu], ['Pekerjaan ibu', s.pekerjaan_ibu],
      ['Nama wali', s.nama_wali], ['Pekerjaan wali', s.pekerjaan_wali], ['Alamat wali', s.alamat_wali]];
    const keluar = st === 'aktif'
      ? [['Status', STATUS.aktif + (x.kelasTerakhir ? ' (kelas ' + x.kelasTerakhir.nama + ', TA ' + x.kelasTerakhir.tahun_ajaran + ')' : '')]]
      : [['Status', STATUS[st] || st], ['Tanggal', tglID(s.tgl_mutasi)], ['Keterangan / alasan', s.ket_mutasi],
        ...(st === 'pindah' ? [['Sekolah tujuan', s.sekolah_tujuan], ['Nomor surat pindah', s.no_surat_pindah]] : []),
        ['Kelas terakhir', x.kelasTerakhir ? x.kelasTerakhir.nama + ' (TA ' + x.kelasTerakhir.tahun_ajaran + ')' : '-']];
    return {
      sekolah: sk, kertas, judul: 'Buku Induk ' + s.nama + ' — ' + (sk.nama_sekolah || ''), subjek: 'Buku induk peserta didik',
      kaki: 'Buku Induk · ' + s.nama + ' · NISN ' + (s.nisn || '-'),
      blok: [{ t: 'kop' }, { t: 'judul', teks: 'Buku Induk Peserta Didik', sub: 'Nomor induk (NIS): ' + (s.nis || '-') + '   ·   NISN: ' + (s.nisn || '-') },
        { t: 'sek', teks: 'A. Keterangan tentang Peserta Didik' },
        { t: 'kv', nomor: true, size: 10.5, baris: [['Nama lengkap', s.nama], ['Nama panggilan', s.panggilan], ['Jenis kelamin', JK(s.jk)], ['Tempat, tanggal lahir', ttl(s)],
          ['Agama', s.agama], ['Pendidikan sebelumnya', s.pendidikan_sebelumnya], ['Alamat', s.alamat]] },
        { t: 'sek', teks: 'B. Keterangan tentang Orang Tua / Wali' }, { t: 'kv', nomor: true, size: 10.5, baris: ortu },
        { t: 'sek', teks: 'C. Riwayat Hasil Belajar (Rapor Akhir Semester)' }, ...blokRiwayat(x),
        // bagian D & tanda tangan selalu satu halaman (tanda tangan tidak tertinggal sendirian di halaman berikut)
        { t: 'sek', teks: 'D. Meninggalkan Sekolah', sisakan: keluar.length * 10.5 * 1.35 + 3 + 104 + 8 }, { t: 'kv', nomor: true, size: 10.5, baris: keluar },
        { t: 'ttd', jarak: 4, ruang: 36, kolom: [null, null, { atas: [tempat(sk) + (tempat(sk) ? ', ' : '') + tglID(hariIni()), 'Kepala Sekolah'], nama: bi.kepsek.nama, nip: bi.kepsek.nip }] }]
    };
  }

  /** Surat keterangan pindah (status pindah) atau keluar (status keluar), dengan lampiran riwayat nilai. */
  function dokSurat(bi, x, o) {
    const s = x.siswa, sk = bi.sekolah, pindah = (s.status || '') !== 'keluar';
    const ortu = s.nama_ayah || s.nama_ibu || s.nama_wali || '-';
    const kepala = 'Kepala ' + (sk.nama_sekolah || 'Sekolah') + (sk.kecamatan ? ', Kecamatan ' + sk.kecamatan : '') + (sk.kota ? ', ' + sk.kota : '');
    const tujuan = o.sekolah_tujuan || s.sekolah_tujuan;
    const nomor = o.no_surat || s.no_surat_pindah;
    const lampiran = o.lampiran && (x.riwayat || []).some(e => e.terbit);
    const blok = [{ t: 'kop' },
      { t: 'judul', teks: pindah ? 'Surat Keterangan Pindah Sekolah' : 'Surat Keterangan Keluar Sekolah', garis: true, sub: 'Nomor: ' + (nomor || '..............................'), bawah: 6 },
      { t: 'par', teks: 'Yang bertanda tangan di bawah ini, ' + kepala + ', menerangkan bahwa:' },
      { t: 'kv', indent: 20, lebarLabel: 150, baris: [['Nama', [{ t: s.nama || '-', f: 'b' }]], ['Tempat, tanggal lahir', ttl(s)], ['Jenis kelamin', JK(s.jk)], ['Agama', s.agama],
        ['NISN / NIS', (s.nisn || '-') + ' / ' + (s.nis || '-')], ['Kelas', x.kelasTerakhir ? x.kelasTerakhir.nama + ' (Tahun Pelajaran ' + x.kelasTerakhir.tahun_ajaran + ')' : '-'],
        ['Nama orang tua / wali', ortu], ['Alamat', s.alamat]] },
      { t: 'par', runs: pindah
        ? [{ t: 'terhitung mulai tanggal ' }, { t: tglID(s.tgl_mutasi) || '....................', f: 'b' }, { t: ' telah pindah sekolah ke ' }, { t: tujuan || '..............................', f: 'b' }, { t: '.' + (s.ket_mutasi ? ' Alasan pindah: ' + s.ket_mutasi.replace(/\.?$/, '.') : '') }]
        : [{ t: 'terhitung mulai tanggal ' }, { t: tglID(s.tgl_mutasi) || '....................', f: 'b' }, { t: ' telah keluar dari ' + (sk.nama_sekolah || 'sekolah ini') + '.' + (s.ket_mutasi ? ' Keterangan: ' + s.ket_mutasi.replace(/\.?$/, '.') : '') }] },
      ...(lampiran ? [{ t: 'par', teks: 'Bersama surat ini kami lampirkan riwayat hasil belajar (rapor akhir semester) peserta didik yang bersangkutan.' }] : []),
      { t: 'par', teks: 'Demikian surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.' },
      { t: 'ttd', jarak: 18, kolom: [null, null, { atas: [tempat(sk) + (tempat(sk) ? ', ' : '') + tglID(o.tanggal || hariIni()), 'Kepala Sekolah'], nama: bi.kepsek.nama, nip: bi.kepsek.nip }] }];
    if (lampiran) {
      blok.push({ t: 'halaman' }, { t: 'judul', teks: 'Lampiran: Riwayat Hasil Belajar', atas: 0, sub: 'Surat nomor ' + (nomor || '-') },
        { t: 'kv', lebarLabel: 120, baris: [['Nama', s.nama], ['NISN / NIS', (s.nisn || '-') + ' / ' + (s.nis || '-')], ['Sekolah asal', sk.nama_sekolah]] },
        { t: 'spasi', pt: 6 }, ...blokRiwayat(x),
        { t: 'ttd', kolom: [null, null, { atas: [tempat(sk) + (tempat(sk) ? ', ' : '') + tglID(o.tanggal || hariIni()), 'Kepala Sekolah'], nama: bi.kepsek.nama, nip: bi.kepsek.nip }] });
    }
    return { sekolah: sk, kertas: o.kertas, judul: (pindah ? 'Surat Pindah ' : 'Surat Keluar ') + s.nama, subjek: pindah ? 'Surat keterangan pindah sekolah' : 'Surat keterangan keluar sekolah',
      kaki: (pindah ? 'Surat keterangan pindah' : 'Surat keterangan keluar') + ' · ' + s.nama, blok };
  }

  const namaBerkas = (awal, s) => (awal + '_' + s.nama + '_' + (s.nisn || s.nis || '')).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_').slice(0, 80) + '.pdf';

  async function unduhPdf(dok, nama) {
    const b = await PDFRapor.dokumen(dok);
    unduhBlob(new Blob([b], { type: 'application/pdf' }), nama);
  }

  /** Pratinjau + cetak + PDF surat pindah/keluar untuk satu siswa (operator). */
  async function suratPindah(siswa) {
    const v = await modal({
      judul: siswa.status === 'keluar' ? 'Surat keterangan keluar' : 'Surat keterangan pindah', isi: html`<div class="form-grid">
        <div class="field span2"><label for="sp-no">Nomor surat</label><input class="input" id="sp-no" name="no_surat_pindah" value="${siswa.no_surat_pindah || ''}" placeholder="mis. 421.2/017/SD/2026" maxlength="80"></div>
        ${siswa.status === 'keluar' ? '' : html`<div class="field span2"><label for="sp-tj">Sekolah tujuan</label><input class="input" id="sp-tj" name="sekolah_tujuan" value="${siswa.sekolah_tujuan || ''}" placeholder="Nama & kota sekolah tujuan" maxlength="200"></div>`}
        <div class="field"><label for="sp-tg">Tanggal surat</label><input class="input" type="date" id="sp-tg" name="tanggal" value="${hariIni()}"></div>
        <div class="field"><label for="sp-k">Kertas</label><select class="select" id="sp-k" name="kertas">${['A4', 'F4'].map(k => html`<option ${(S.pengaturan.kertas || 'A4') === k ? raw('selected') : ''}>${k}</option>`)}</select></div>
        <label class="check span2"><input type="checkbox" name="lampiran" checked>Lampirkan riwayat nilai rapor (halaman 2)</label>
        <p class="xs muted span2" style="margin:0">Nomor surat & sekolah tujuan ikut disimpan di data siswa. Tanggal pindah & alasan diambil dari data mutasi.</p></div>`,
      aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null }, { label: 'Buat surat', kelas: 'primary', ikon: 'description', onClick: async bg => {
        const f = nilaiForm(bg);
        const ubah = f.no_surat_pindah !== (siswa.no_surat_pindah || '') || (f.sekolah_tujuan !== undefined && f.sekolah_tujuan !== (siswa.sekolah_tujuan || ''));
        if (ubah) {
          const baru = await API.call('simpanSiswa', Object.assign({}, siswa, { no_surat_pindah: f.no_surat_pindah, sekolah_tujuan: f.sekolah_tujuan === undefined ? siswa.sekolah_tujuan : f.sekolah_tujuan }));
          Object.assign(siswa, baru); API.invalidate('daftarSiswa');
        }
        const bi = await API.call('bukuInduk', { siswa_ids: [siswa.id] });
        return { bi, f };
      } }]
    });
    if (!v) return;
    const x = v.bi.siswa[0];
    const dok = dokSurat(v.bi, x, { tanggal: v.f.tanggal, lampiran: !!v.f.lampiran, kertas: v.f.kertas });
    await pratinjau(dok, namaBerkas(siswa.status === 'keluar' ? 'Surat_Keluar' : 'Surat_Pindah', x.siswa), siswa.status === 'keluar' ? 'Surat keterangan keluar' : 'Surat keterangan pindah');
  }

  /** Dialog pratinjau dokumen dengan tombol Cetak & Unduh PDF. */
  async function pratinjau(dok, nama, judul) {
    await Cetak.siapkanGambar(dok.sekolah);   // v1.16.0: logo unggahan di kop
    return modal({
      judul, lebar: 'xwide', isi: html`<div class="print-area"><div class="paper-stage">${Cetak.dokumen(dok)}</div></div>`,
      aksi: [{ label: 'Cetak', kelas: 'ghost', ikon: 'print', onClick: () => { Cetak.cetak(dok.kertas || 'A4'); return false; } },
        { label: 'Unduh PDF', kelas: 'primary', ikon: 'picture_as_pdf', onClick: async () => { await unduhPdf(dok, nama); toast('PDF diunduh.', 'ok'); return false; } }]
    });
  }

  /* ============================================================
     EKSPOR e-RAPOR (.xlsx)
     ============================================================ */
  async function eksporERapor(arg, tombol) {
    if (tombol) tombol.classList.add('busy');
    try {
      const e = await API.call('eksporERapor', arg, { timeout: 90000 });
      await Lazy('js/xlsx-lite.js');
      const kepala = ['No', 'NISN', 'Nama'];
      const id = v => [v.no, v.nisn, v.nama];
      const jenisLabel = e.jenis === 'STS' ? 'Tengah semester (STS)' : 'Akhir semester (SAS)';
      const status = { draft: 'Belum diajukan', revisi: 'Dikembalikan untuk revisi', diajukan: 'Menunggu persetujuan', disetujui: 'Disetujui', terkunci: 'Disetujui & dikunci' }[e.status] || e.status;
      const sheets = [];
      sheets.push({ nama: 'Petunjuk', rows: [
        ['Ekspor nilai untuk aplikasi e-Rapor', ''],
        ['Sekolah', e.sekolah.nama_sekolah + (e.sekolah.npsn ? ' (NPSN ' + e.sekolah.npsn + ')' : '')],
        ['Kelas', e.rombel.nama + ' · Fase ' + e.rombel.fase + (e.wali ? ' · Wali kelas ' + e.wali : '')],
        ['Tahun pelajaran', e.periode.tahun_ajaran + ' · Semester ' + e.periode.semester],
        ['Jenis rapor', jenisLabel],
        ['Status rapor', status + (e.beku ? ' — nilai & deskripsi diambil dari rapor yang sudah disetujui (resmi).' : ' — rapor belum disetujui, nilai masih bisa berubah.')],
        ...(e.beda ? [['Perhatian', e.beda + ' deskripsi berbeda dengan data nilai terkini. File ini memakai isi rapor resmi yang disetujui.']] : []),
        ['Diekspor', new Date().toLocaleString('id-ID')],
        ['', ''],
        ['Cara memakai', '1. Di aplikasi e-Rapor, unduh format/template impor nilai untuk kelas dan mata pelajaran yang sama.'],
        ['', '2. Salin kolom Nilai Akhir dan Capaian dari sheet mapel di file ini ke template e-Rapor. Cocokkan baris berdasarkan NISN, bukan nomor urut.'],
        ['', '3. Kolom "TP tertinggi" dan "TP terendah" membantu memilih tujuan pembelajaran bila e-Rapor meminta TP yang dikuasai / perlu ditingkatkan.'],
        ['', '4. Sheet Ekstrakurikuler, Ketidakhadiran, Catatan Wali Kelas, dan Kokurikuler berisi data rapor lainnya.'],
        ['Catatan', 'Format template e-Rapor bisa berbeda antarversi. Bila sekolah mengirim contoh template e-Rapor yang dipakai, ekspor ini bisa dibuat persis sama sehingga cukup diunggah tanpa menyalin.']] });
      sheets.push({ nama: 'Data Siswa', rows: [['No', 'NISN', 'NIS', 'Nama', 'L/P', 'Tempat Lahir', 'Tanggal Lahir', 'Agama'],
        ...e.siswa.map(s => [s.no, s.nisn, s.nis, s.nama, s.jk, s.tempat_lahir, String(s.tanggal_lahir || '').slice(0, 10), s.agama])] });
      const rekap = [[...kepala, ...e.mapel.map(m => m.singkatan), 'Rata-rata']];
      e.siswa.forEach(s => {
        const nilai = e.mapel.map(m => { const v = m.nilai.find(x => x.no === s.no); return v && v.na !== null ? v.na : ''; });
        const ada = nilai.filter(v => v !== '');
        rekap.push([s.no, s.nisn, s.nama, ...nilai, ada.length ? Math.round(ada.reduce((a, b) => a + b, 0) / ada.length * 100) / 100 : '']);
      });
      sheets.push({ nama: 'Rekap Nilai', rows: rekap });
      e.mapel.forEach((m, i) => sheets.push({ nama: (i + 1) + '-' + m.singkatan, rows: [
        [...kepala, 'Nilai Akhir', 'Predikat', 'Capaian (tertinggi)', 'Capaian (perlu bimbingan)', 'Deskripsi lengkap', 'TP tertinggi', 'TP terendah', 'KKTP'],
        ...m.nilai.map(v => [...id(v), v.na === null ? '' : v.na, v.predikat, v.deskH, v.deskL, [v.deskH, v.deskL].filter(Boolean).join(' '), v.tpMax, v.tpMin, m.kktp])] }));
      const ek = [[...kepala, 'Ekstrakurikuler', 'Jenis', 'Predikat', 'Keterangan']];
      e.lain.forEach(x => x.ekskul.forEach(k => ek.push([...id(x), k.nama, k.jenis || '', k.predikat, k.keterangan])));
      sheets.push({ nama: 'Ekstrakurikuler', rows: ek });
      sheets.push({ nama: 'Ketidakhadiran', rows: [[...kepala, 'Sakit', 'Izin', 'Tanpa Keterangan'], ...e.lain.map(x => [...id(x), x.sakit, x.izin, x.alpa])] });
      const naik = e.lain.some(x => x.naik);
      sheets.push({ nama: 'Catatan Wali Kelas', rows: [[...kepala, 'Catatan Wali Kelas', ...(naik ? ['Keputusan (naik/lulus)'] : [])],
        ...e.lain.map(x => [...id(x), x.catatan, ...(naik ? [x.naik === 'ya' ? 'Ya' : x.naik === 'tidak' ? 'Tidak' : x.naik] : [])])] });
      if (e.jenis === 'SAS') {
        const ko = [[...kepala, 'Kegiatan Kokurikuler', 'Deskripsi']];
        e.lain.forEach(x => x.kokurikuler.forEach(k => ko.push([...id(x), k.judul, k.narasi])));
        sheets.push({ nama: 'Kokurikuler', rows: ko });
      }
      const nama = ('eRapor_' + e.rombel.nama + '_' + e.jenis + '_' + e.periode.tahun_ajaran.replace('/', '-') + '_smt' + e.periode.semester).replace(/[^\w\-]+/g, '_') + '.xlsx';
      await XLSXLite.unduh(nama, sheets);
      toast('File e-Rapor diunduh (' + e.mapel.length + ' mapel, ' + e.siswa.length + ' siswa).' + (e.beku ? '' : ' Rapor belum disetujui: nilai masih bisa berubah.'), e.beku ? 'ok' : 'warn');
      return e;
    } catch (ex) { toast(ex.message, 'err', 'Ekspor e-Rapor gagal'); return null; }
    finally { if (tombol) tombol.classList.remove('busy'); }
  }

  return { dokBukuInduk, dokSurat, suratPindah, pratinjau, unduhPdf, namaBerkas, eksporERapor, blokRiwayat };
})();

/* ============================================================
   HALAMAN BUKU INDUK
   ============================================================ */
route('/buku-induk', {
  judul: 'Buku Induk', shell: true, auth: 'staf', peran: ['operator', 'kepsek'],
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    const rombel = S.boot.rombel.slice().sort((a, b) => String(b.tahun_ajaran).localeCompare(String(a.tahun_ajaran)) || (Number(a.tingkat) - Number(b.tingkat)) || String(a.nama).localeCompare(String(b.nama), 'id', { numeric: true }));
    const grupTA = [...new Set(rombel.map(r => r.tahun_ajaran))];
    let pilih = S.ctx.biRombel && (S.ctx.biRombel === '~' || rombel.some(r => r.id === S.ctx.biRombel)) ? S.ctx.biRombel : ((B.rombelTA()[0] || rombel[0] || {}).id || '');
    let data = null, idx = 0, semua = false;
    const kertas = () => S.pengaturan.kertas || 'A4';
    mount(view, html`${kepalaHalaman('Administrasi', 'Buku Induk Peserta Didik', 'Identitas, riwayat rapor akhir semester yang sudah disetujui, dan data mutasi. Bisa dicetak atau disimpan sebagai PDF.')}
      <div class="card toolbar mb-12 no-print"><label class="sr-only" for="bi-rb">Kelas</label>
        <select class="select" id="bi-rb" style="max-width:260px" data-rombel>${grupTA.map(ta => html`<optgroup label="TA ${ta}">${pilihanRombel(rombel.filter(r => r.tahun_ajaran === ta), pilih)}</optgroup>`)}
          <option value="~" ${pilih === '~' ? raw('selected') : ''}>Siswa mutasi (pindah/keluar/lulus)</option></select>
        <span data-nav class="row gap-8 wrap"></span><span class="grow"></span>
        <button class="btn sm ghost" data-pdf1>${ic('picture_as_pdf', 'sm')}Unduh PDF</button>
        <button class="btn sm ghost" data-zip title="Satu PDF per siswa, dibungkus .zip">${ic('folder_zip', 'sm')}PDF semua (.zip)</button>
        <button class="btn sm primary" data-cetak>${ic('print', 'sm')}Cetak</button></div>
      <div class="print-area"><div class="paper-stage" data-stage>${skeleton(6)}</div></div>`);
    const stage = $('[data-stage]', view);
    const gambar = () => {
      if (!data || !data.siswa.length) { mount(stage, kosong('menu_book', 'Belum ada siswa', pilih === '~' ? 'Belum ada siswa yang pindah, keluar, atau lulus.' : 'Kelas ini belum punya anggota.')); mount($('[data-nav]', view), ''); return; }
      idx = Math.min(idx, data.siswa.length - 1);
      const daftar = semua ? data.siswa : [data.siswa[idx]];
      mount(stage, html`${daftar.map(x => Cetak.dokumen(Arsip.dokBukuInduk(data, x, kertas())))}`);
      mount($('[data-nav]', view), html`<button class="btn sm ghost" data-prev aria-label="Siswa sebelumnya" ${idx === 0 || semua ? raw('disabled') : ''}>${ic('chevron_left', 'sm')}</button>
        <select class="select" style="max-width:260px" data-siswa aria-label="Pilih siswa" ${semua ? raw('disabled') : ''}>${data.siswa.map((x, i) => html`<option value="${i}" ${i === idx ? raw('selected') : ''}>${x.siswa.nama}</option>`)}</select>
        <button class="btn sm ghost" data-next aria-label="Siswa berikutnya" ${idx >= data.siswa.length - 1 || semua ? raw('disabled') : ''}>${ic('chevron_right', 'sm')}</button>
        <label class="check small"><input type="checkbox" data-semua ${semua ? raw('checked') : ''}>Semua (${data.siswa.length})</label>`);
    };
    const muat = async () => {
      data = null; mount(stage, skeleton(6));
      try {
        let arg;
        if (pilih === '~') {
          const ds = API.segar('daftarSiswa', {}, 30000) || await API.call('daftarSiswa', {});
          const ids = ds.filter(s => (s.status || 'aktif') !== 'aktif').sort((a, b) => String(b.tgl_mutasi).localeCompare(String(a.tgl_mutasi))).slice(0, 40).map(s => s.id);
          if (!ids.length) { data = { siswa: [] }; gambar(); return; }
          arg = { siswa_ids: ids };
        } else arg = { rombel_id: pilih };
        const diminta = pilih;
        await API.swr('bukuInduk', arg, async d => {
          if (!p.alive() || pilih !== diminta) return;
          data = d; await Cetak.siapkanGambar(d.sekolah); gambar();   // v1.16.0: logo unggahan di kop
        }, { ttl: 60000, ketat: true, timeout: 90000 });
      } catch (e) { if (p.alive()) mount(stage, kosong('error', 'Buku induk gagal dimuat', e.message)); }
    };
    view.addEventListener('change', e => {
      if (e.target.dataset.rombel !== undefined) { pilih = e.target.value; S.ctx.biRombel = pilih; S.simpanCtx(); idx = 0; muat(); }
      if (e.target.dataset.siswa !== undefined) { idx = +e.target.value; gambar(); }
      if (e.target.dataset.semua !== undefined) { semua = e.target.checked; gambar(); }
    });
    view.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.prev !== undefined) { idx--; gambar(); }
      if (b.dataset.next !== undefined) { idx++; gambar(); }
      if (!data || !data.siswa.length) return;
      if (b.dataset.cetak !== undefined) Cetak.cetak(kertas());
      if (b.dataset.pdf1 !== undefined) {
        const x = data.siswa[idx];
        b.classList.add('busy');
        try { await Arsip.unduhPdf(Arsip.dokBukuInduk(data, x, kertas()), Arsip.namaBerkas('Buku_Induk', x.siswa)); toast('PDF buku induk diunduh.', 'ok'); }
        catch (ex) { toast(ex.message, 'err', 'Gagal membuat PDF'); } finally { b.classList.remove('busy'); }
      }
      if (b.dataset.zip !== undefined) {
        const label = pilih === '~' ? 'Mutasi' : (rombel.find(r => r.id === pilih) || {}).nama || 'Kelas';
        PDFRapor.zipProgres('Membuat PDF buku induk', data.siswa.map(x => ({ nama: Arsip.namaBerkas('Buku_Induk', x.siswa), label: x.siswa.nama, buat: () => PDFRapor.dokumen(Arsip.dokBukuInduk(data, x, kertas())) })),
          ('Buku_Induk_' + label).replace(/[^\w\-]+/g, '_') + '.zip', 'PDF buku induk');
      }
    });
    await muat();
  }
});

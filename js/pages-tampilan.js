/* ============================================================
   RaporKilat SD — pages-tampilan.js (v1.16.0)
   Menu operator "Tampilan Rapor", seperti Mapping Rapor, Kelompok
   Mapel, Logo dan TTD, serta pengaturan cetak di e-Rapor:
   - urutan & kelompok mapel di rapor per tingkat kelas;
   - unggah logo sekolah, logo daerah, gambar kop, TTD kepala
     sekolah & stempel (diperkecil & dibuang latar putihnya di
     browser sebelum dikirim);
   - margin, posisi TTD kepala sekolah, isi tanda tangan, nama wali
     kelas, subjudul kelompok mapel, jenis kop.
   Pratinjau di kanan memakai Cetak.lembar yang sama dengan rapor asli.
   ============================================================ */
'use strict';

const ASET_INFO = {
  logo: { judul: 'Logo sekolah', ket: 'Di kanan kop rapor, buku induk, dan surat.', maks: [420, 420] },
  logo_pemda: { judul: 'Logo daerah', ket: 'Di kiri kop (pemerintah kabupaten/kota).', maks: [420, 420] },
  kop: { judul: 'Gambar kop (opsional)', ket: 'Kop utuh hasil pindai atau desain. Dipakai bila "Kop rapor" diatur ke gambar.', maks: [2000, 520] },
  ttd_kepsek: { judul: 'Tanda tangan kepala sekolah', ket: 'Tanda tangan dengan tinta gelap di kertas putih, difoto atau dipindai.', maks: [720, 320], latar: true },
  stempel: { judul: 'Stempel sekolah', ket: 'Cap stempel di kertas putih, difoto atau dipindai.', maks: [520, 520], latar: true }
};
const BATAS_GAMBAR = 330000;   // karakter data URL (server menerima sampai 350 ribu)

/** Baca berkas gambar → kanvas yang sudah diperkecil; latar putih dibuang & dipangkas bila diminta. */
async function olahGambarRapor(file, info, buangLatar) {
  if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Pilih berkas gambar PNG atau JPG.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Berkas lebih dari 8 MB. Perkecil dulu fotonya.');
  const url = URL.createObjectURL(file);
  let img;
  try {
    img = await new Promise((ok, gagal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => gagal(new Error('Gambar tidak bisa dibuka.')); im.src = url; });
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  const gambarKe = (w, h, src, sx = 0, sy = 0, sw = src.width, sh = src.height) => {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  };
  const [mw, mh] = info.maks;
  const sk = Math.min(1, mw / img.naturalWidth, mh / img.naturalHeight);
  let c = gambarKe(img.naturalWidth * sk, img.naturalHeight * sk, img, 0, 0, img.naturalWidth, img.naturalHeight);
  if (buangLatar) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let i = 0; i < p.length; i += 4) {
      const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      const a = l >= 228 ? 0 : l <= 175 ? 255 : Math.round((228 - l) / 53 * 255);
      p[i + 3] = Math.min(p[i + 3], a);
      if (p[i + 3] > 24) { const k = i / 4, x = k % c.width, y = (k - x) / c.width; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) throw new Error('Gambar tampak kosong setelah latar putih dibuang. Matikan pilihan "Buang latar putih" atau pakai foto yang lebih gelap.');
    g.putImageData(d, 0, 0);
    const pad = 4;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
    c = gambarKe(x1 - x0 + 1, y1 - y0 + 1, c, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }
  let data = c.toDataURL('image/png');
  for (let i = 0; data.length > BATAS_GAMBAR && i < 8; i++) { c = gambarKe(c.width * 0.8, c.height * 0.8, c); data = c.toDataURL('image/png'); }
  if (data.length > BATAS_GAMBAR && !buangLatar) {   // foto logo/kop tanpa transparansi: JPEG dengan latar putih
    const j = document.createElement('canvas'); j.width = c.width; j.height = c.height;
    const g = j.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, j.width, j.height); g.drawImage(c, 0, 0);
    data = j.toDataURL('image/jpeg', 0.86);
  }
  if (data.length > BATAS_GAMBAR) throw new Error('Gambar masih terlalu besar setelah diperkecil. Pangkas bagian kosongnya lalu coba lagi.');
  return { data, lebar: c.width, tinggi: c.height };
}

route('/tampilan-rapor', {
  judul: 'Tampilan Rapor', shell: true, auth: 'staf', peran: ['operator'],
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    let tab = S.ctx.tabTampilan || 'mapel', tingkat = Number(S.ctx.tingkatTampilan) || 1, d = null, baris = [], berubah = false;
    let cetak = null, kelAwal = '';
    /* v1.16.3: urutan, kelompok, dan tata letak disimpan dengan tombol masing-masing → yang belum disimpan ditanyakan sebelum pindah halaman. */
    const sidikKel = () => JSON.stringify(d.kelompok.map(k => [k.id, String(k.nama).trim()]));
    const kelBerubah = () => !!d && sidikKel() !== kelAwal;
    const cetakBerubah = () => !!d && Object.keys(d.cetak).some(k => String(cetak[k]) !== String(d.cetak[k]));
    Jaga.pasang(() => [berubah && 'Urutan mapel Kelas ' + tingkat, kelBerubah() && 'Kelompok mapel', cetakBerubah() && 'Tata letak cetak'].filter(Boolean).join(', '));
    /** Pasang data dari server. selesai = bagian yang baru saja disimpan; suntingan bagian lain yang belum disimpan dipertahankan. */
    const terima = (baru, selesai) => {
      const kel = selesai !== 'kelompok' && kelBerubah() ? d.kelompok : null, brs = selesai !== 'urutan' && berubah ? baris : null, ctk = selesai !== 'cetak' && cetakBerubah() ? cetak : null;
      d = baru; kelAwal = sidikKel();
      cetak = ctk || Object.assign({}, d.cetak);
      baris = brs || susunBaris(); berubah = !!brs;
      if (kel) d.kelompok = kel;
    };
    mount(view, html`${kepalaHalaman('Administrasi', 'Tampilan Rapor', 'Urutan dan kelompok mapel, logo, tanda tangan kepala sekolah, stempel, dan tata letak cetak. Berlaku untuk cetak dan PDF rapor semua kelas.')}
      <div class="seg mb-12" data-tabtl>${[['mapel', 'Urutan mapel'], ['gambar', 'Logo, TTD & stempel'], ['cetak', 'Tata letak cetak']].map(([v, t]) => html`<button data-v="${v}" class="${v === tab ? 'on' : ''}">${t}</button>`)}</div>
      <div class="grid2" style="align-items:start"><div data-isi>${skeleton(6)}</div>
        <div class="card pratinjau-tl"><div class="card-h"><div><h3>${ic('preview')}Pratinjau</h3><div class="xs muted">Contoh rapor akhir semester yang sudah disetujui, Kelas <span data-pv-kelas>${tingkat}</span>. Isi nilai hanya contoh.</div></div></div>
          <div class="row wrap gap-8 between pv-alat"><div class="seg" data-pv-ke role="group" aria-label="Bagian pratinjau"><button type="button" data-v="atas" aria-pressed="true" class="on">Kop</button><button type="button" data-v="ttd" aria-pressed="false">Tanda tangan</button></div>
            <button class="btn sm ghost" data-pv-pdf>${ic('picture_as_pdf', 'sm')}PDF contoh</button></div>
          <div class="paper-stage" data-pv>${skeleton(4)}</div></div></div>`);
    const isi = $('[data-isi]', view), seg = $('[data-tabtl]', view), pv = $('[data-pv]', view);
    Tab.pasang(seg, isi, tab, { kunci: 'tampilan', label: 'Tampilan rapor' });

    const namaMapel = id => (B.mapel(id) || {}).nama || id;
    const kelompokNama = id => ((d && d.kelompok.find(k => k.id === id)) || {}).nama || '';
    /** Daftar baris tingkat terpilih: mapel agama digabung jadi satu baris. */
    const susunBaris = () => {
      const list = (d.tingkat[tingkat] || []), out = [];
      let agama = null;
      list.forEach(x => {
        const mp = B.mapel(x.mapel_id) || {};
        if (mp.kelompok === 'agama') {
          if (!agama) { agama = { id: 'AGAMA', mapel_ids: [], nama: 'Pendidikan Agama dan Budi Pekerti', sub: [], kelompok_id: x.kelompok_id, diatur: x.diatur }; out.push(agama); }
          agama.mapel_ids.push(x.mapel_id); agama.sub.push(mp.agama || mp.nama);
          return;
        }
        out.push({ id: x.mapel_id, mapel_ids: [x.mapel_id], nama: mp.nama || x.mapel_id, sub: [], kelompok_id: x.kelompok_id, diatur: x.diatur });
      });
      return out;
    };
    /** Urutan tampil: per kelompok (urutan kelompok), lalu urutan baris di dalamnya. */
    const urutTampil = () => d.kelompok.flatMap(k => baris.filter(b => b.kelompok_id === k.id)).concat(baris.filter(b => !d.kelompok.some(k => k.id === b.kelompok_id)));

    /* ---------- pratinjau ---------- */
    const contohData = () => {
      const s = S.pengaturan, per = S.boot.periode.find(x => x.id === S.periodeId) || S.boot.periode.find(x => isTrue(x.aktif)) || { tahun_ajaran: '2026/2027', semester: 1 };
      const pertama = id => { const ag = B.mapel(id) || {}; return ag; };
      const contohDesk = ['membaca teks dengan lancar dan memahami isinya', 'menyelesaikan soal cerita dengan langkah yang runtut', 'menjelaskan hasil pengamatan dengan bahasa sendiri', 'bekerja sama dalam kelompok dengan baik'];
      const mapel = urutTampil().map((b, i) => {
        const mp = b.id === 'AGAMA' ? (b.mapel_ids.map(pertama).find(m => m.agama === 'Islam') || pertama(b.mapel_ids[0])) : pertama(b.id);
        return { nama: mp.nama || b.nama, na: 78 + (i * 7) % 18, deskripsi: 'Menunjukkan penguasaan yang baik dalam ' + contohDesk[i % contohDesk.length] + '.', kelompok_rapor: kelompokNama(b.kelompok_id) };
      });
      const r = { anggota_id: 'contoh', no_absen: 1, siswa: { nama: 'Nama Peserta Didik', nisn: '0123456789', nis: '2026001' }, mapel,
        ekskul: [{ nama: 'Pramuka', predikat: 'Baik', keterangan: 'Aktif mengikuti latihan rutin.' }], absensi: { sakit: 1, izin: 0, alpa: 0 },
        catatan: 'Terus pertahankan semangat belajarmu.', naik: '', kode: '', hash: '',
        kokurikuler: [{ judul: 'Contoh kegiatan kokurikuler', tema: 'Kearifan Lokal', dimensi: ['Kolaborasi', 'Komunikasi'], narasi: 'Ananda menunjukkan capaian baik pada dimensi Kolaborasi dan Komunikasi.' }] };
      const fase = tingkat <= 2 ? 'A' : tingkat <= 4 ? 'B' : 'C';
      return { sekolah: s, periode: per, jenis: 'SAS', tanggal: per.tgl_rapor_sas || '', rombel: { nama: tingkat + 'A', tingkat, fase },
        wali: { nama: 'Nama Wali Kelas, S.Pd.', nip: '198001012010012001' }, kepsek: { nama: s.kepala_sekolah || '', nip: s.nip_kepsek || '' },
        status: { status: 'disetujui' }, cetak: cetak || {}, gambar: { logo: s.logo_id, logo_pemda: s.logo_pemda_id, kop: s.kop_id, ttd_kepsek: s.ttd_kepsek_id, stempel: s.stempel_id },
        rapor: [r] };
    };
    const opsiContoh = () => Object.assign({}, OpsiCetak, { kertas: OpsiCetak.kertas || S.pengaturan.kertas || 'A4', watermark: false, qr: false, kokurikuler: true, identitas: false });
    let tPv = null, lompat = null;
    const pvKe = $('[data-pv-ke]', view);
    /** Gulir pratinjau ke kop (atas) atau ke kolom tanda tangan. */
    const keBagian = ke => {
      $$('button', pvKe).forEach(b => { const on = b.dataset.v === ke; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      const el = ke === 'ttd' && $('.paper .rp-ttd', pv);
      pv.scrollTop = el ? Math.max(0, pv.scrollTop + el.getBoundingClientRect().top - pv.getBoundingClientRect().top - 24) : 0;
    };
    pvKe.onclick = e => { const b = e.target.closest('button[data-v]'); if (b) keBagian(b.dataset.v); };
    const gambarPratinjau = ke => {
      if (ke) lompat = ke;
      clearTimeout(tPv);
      tPv = setTimeout(async () => {
        if (!d || !p.alive()) return;
        const dt = contohData();
        await Cetak.siapkanGambar(dt);
        if (!p.alive()) return;
        mount(pv, Cetak.lembar(dt, dt.rapor[0], opsiContoh()));
        $('[data-pv-kelas]', view).textContent = tingkat;
        if (lompat) { const k = lompat; lompat = null; requestAnimationFrame(() => keBagian(k)); }
      }, 120);
    };
    $('[data-pv-pdf]', view).onclick = async e => {
      const b = e.currentTarget; b.classList.add('busy');
      try { const dt = contohData(); await Cetak.siapkanGambar(dt); await PDFRapor.unduhSatu(dt, dt.rapor[0], opsiContoh()); }
      catch (ex) { toast(ex.message, 'err', 'Gagal membuat PDF'); } finally { b.classList.remove('busy'); }
    };

    /* ---------- tab: urutan mapel ---------- */
    const gambarMapel = () => {
      let no = 0;
      const urut = urutTampil();
      return html`<div class="col gap-16">
        <div class="card"><div class="card-h"><div><h3>${ic('format_list_numbered')}Urutan mapel di rapor</h3><div class="xs muted">Mapel dikelompokkan dan diurutkan per tingkat kelas, seperti Mapping Rapor di e-Rapor.</div></div></div>
          <div class="pad col gap-12">
            <div class="seg" data-tingkat role="group" aria-label="Tingkat kelas">${[1, 2, 3, 4, 5, 6].map(t => html`<button data-t="${t}" class="${t === tingkat ? 'on' : ''}" aria-pressed="${t === tingkat ? 'true' : 'false'}">Kelas ${t}</button>`)}</div>
            ${!urut.length ? html`<p class="small muted">Belum ada mapel aktif untuk kelas ${tingkat}. Atur di menu Mapel & Ekskul.</p>` : ''}
            ${d.kelompok.map(k => { const isiK = urut.filter(b => b.kelompok_id === k.id); return html`<div class="urut-grup"><div class="urut-judul">${k.nama}<span class="xs muted"> · ${isiK.length} mapel</span></div>
              ${isiK.length ? isiK.map((b, i) => html`<div class="urut-baris" data-row="${b.id}"><span class="urut-no">${++no}</span>
                <div class="grow"><b>${b.nama}</b>${b.sub.length ? html`<div class="xs muted">${b.sub.join(', ')} (siswa mendapat sesuai agamanya)</div>` : ''}</div>
                <select class="select" data-kel aria-label="Kelompok ${b.nama}">${d.kelompok.map(x => html`<option value="${x.id}" ${x.id === b.kelompok_id ? raw('selected') : ''}>${x.nama}</option>`)}</select>
                <span class="row nowrap"><button class="btn icon sm ghost" data-naik aria-label="Naikkan ${b.nama}" ${i === 0 ? raw('disabled') : ''}>${ic('arrow_upward', 'sm')}</button><button class="btn icon sm ghost" data-turun aria-label="Turunkan ${b.nama}" ${i === isiK.length - 1 ? raw('disabled') : ''}>${ic('arrow_downward', 'sm')}</button></span></div>`)
              : html`<div class="xs muted pad">Kosong. Subjudul ini tidak tercetak.</div>`}</div>`; })}
            <div class="row wrap gap-8"><button class="btn primary" data-simpan-urut ${urut.length ? '' : raw('disabled')}>${ic('save', 'sm')}Simpan untuk Kelas ${tingkat}</button>
              <button class="btn ghost" data-simpan-semua ${urut.length ? '' : raw('disabled')}>${ic('done_all', 'sm')}Simpan & terapkan ke semua kelas</button>
              <button class="btn ghost" data-reset>${ic('restart_alt', 'sm')}Kembali ke bawaan</button>
              ${berubah ? html`<span class="badge warn">Belum disimpan</span>` : ''}</div>
            <p class="xs muted" style="margin:0">Bawaan: urutan di menu Mapel & Ekskul; muatan lokal masuk "Muatan Lokal", Koding dan Kecerdasan Artifisial masuk "Mata Pelajaran Pilihan". Leger dan ekspor e-Rapor mengikuti urutan ini. Rapor yang sudah disetujui tidak berubah.</p></div></div>
        <div class="card"><div class="card-h"><div><h3>${ic('category')}Kelompok mapel</h3><div class="xs muted">Subjudul di tabel Capaian Hasil Belajar. Urutan di sini = urutan di rapor.</div></div></div>
          <div class="pad col gap-8" data-kel-list>${d.kelompok.map((k, i) => html`<div class="row gap-8" data-k="${k.id}"><input class="input grow" value="${k.nama}" aria-label="Nama kelompok ${i + 1}" maxlength="80">
            <button class="btn icon sm ghost" data-k-naik aria-label="Naikkan kelompok ${k.nama}" ${i === 0 ? raw('disabled') : ''}>${ic('arrow_upward', 'sm')}</button>
            <button class="btn icon sm ghost" data-k-hapus aria-label="Hapus kelompok ${k.nama}" ${d.kelompok.length < 2 ? raw('disabled') : ''}>${ic('delete', 'sm err-t')}</button></div>`)}
            <div class="row wrap gap-8"><button class="btn sm ghost" data-k-tambah>${ic('add', 'sm')}Tambah kelompok</button><button class="btn sm primary" data-k-simpan>${ic('save', 'sm')}Simpan kelompok</button></div></div></div></div>`;
    };

    /* ---------- tab: gambar ---------- */
    const gambarGambar = () => html`<div class="col gap-16">
      <div class="alert info small">${ic('verified_user', 'sm')}<div>Tanda tangan dan stempel <b>hanya tercetak pada rapor yang sudah disetujui</b> kepala sekolah, dan hanya bisa dibuka operator, kepala sekolah, wali kelas, serta orang tua untuk rapor anaknya. Gambar lama tetap disimpan, jadi rapor yang sudah terbit tetap memakai gambar saat disetujui.</div></div>
      ${Object.keys(ASET_INFO).map(j => { const inf = ASET_INFO[j], a = d.aset[j], src = a ? Cetak.gambarRapor({ gambar: { logo: a.id } }).logo : '';
        return html`<div class="card" data-aset="${j}"><div class="card-h"><div><h3>${inf.judul}</h3><div class="xs muted">${inf.ket}</div></div></div>
          <div class="pad row wrap gap-12" style="align-items:center"><div class="gbr-kotak ${j === 'kop' ? 'lebar' : ''}">${src ? html`<img src="${src}" alt="${inf.judul}">` : html`<span class="xs muted">Belum ada</span>`}</div>
            <div class="col gap-8 grow" style="min-width:200px">${a ? html`<div class="xs muted">${a.lebar} × ${a.tinggi} px · ${Math.max(1, Math.round(a.ukuran / 1024))} KB · ${jamID(a.dibuat_at)}</div>` : ''}
              ${inf.latar ? html`<label class="check small"><input type="checkbox" data-latar checked>Buang latar putih</label>` : ''}
              <div class="row wrap gap-8"><label class="btn sm primary" style="cursor:pointer">${ic('upload', 'sm')}${a ? 'Ganti gambar' : 'Unggah gambar'}<input type="file" accept="image/png,image/jpeg" data-file hidden></label>
                ${a ? html`<button class="btn sm ghost" data-lepas>${ic('hide_image', 'sm')}Lepas dari rapor</button>` : ''}</div>
              <span class="xs muted">PNG atau JPG. Gambar diperkecil otomatis di perangkat ini sebelum dikirim.</span></div></div></div>`; })}</div>`;

    /* ---------- tab: tata letak ---------- */
    const gambarCetak = () => {
      const c = cetak, pilih = (nama, label, opsi, ket = '') => html`<div class="field"><label for="tl-${nama}">${label}</label><select class="select" id="tl-${nama}" name="${nama}">${opsi.map(([v, t]) => html`<option value="${v}" ${String(c[nama]) === v ? raw('selected') : ''}>${t}</option>`)}</select>${ket ? html`<span class="xs muted">${ket}</span>` : ''}</div>`;
      const mg = (nama, label) => html`<div class="field"><label for="tl-${nama}">${label}</label><input class="input" type="number" min="5" max="40" step="1" id="tl-${nama}" name="${nama}" value="${c[nama]}"></div>`;
      return html`<form class="card" data-form-cetak><div class="card-h"><h3>${ic('straighten')}Tata letak cetak</h3><button class="btn sm primary" type="submit">${ic('save', 'sm')}Simpan</button></div>
        <div class="pad col gap-12"><fieldset class="field"><legend>Margin kertas (mm)</legend><div class="form-grid mg-grid">${mg('margin_atas', 'Atas')}${mg('margin_bawah', 'Bawah')}${mg('margin_kiri', 'Kiri')}${mg('margin_kanan', 'Kanan')}</div>
          <span class="xs muted">5–40 mm. Bawaan: atas 14, bawah 17, kiri 15, kanan 15. Berlaku untuk cetak dan PDF.</span></fieldset>
          <div class="field"><label for="tl-halaman_awal">Nomor halaman pertama (PDF)</label><input class="input" type="number" min="1" max="999" step="1" id="tl-halaman_awal" name="halaman_awal" value="${c.halaman_awal}" style="max-width:160px">
            <span class="xs muted">Isi bila rapor dijilid di buku rapor, mis. 5 → halaman tercetak "Hal. 5", "Hal. 6". Bawaan 1 (Hal. 1/2).</span></div>
          <div class="form-grid">
            ${pilih('posisi_ttd_kepsek', 'Posisi tanda tangan kepala sekolah', [['sejajar', 'Sebaris dengan orang tua & wali kelas'], ['tengah', 'Di tengah bawah ("Mengetahui")']])}
            ${pilih('isi_ttd', 'Isi tanda tangan kepala sekolah', [['ttd_stempel', 'Gambar TTD + stempel'], ['ttd', 'Gambar TTD saja'], ['tanpa', 'Kosong (tanda tangan basah)']], 'Hanya pada rapor yang sudah disetujui.')}
            ${pilih('tampil_nama_wali', 'Nama wali kelas', [['ya', 'Tampilkan nama & NIP'], ['tidak', 'Kosongkan (ditulis tangan)']])}
            ${pilih('judul_kelompok_mapel', 'Subjudul kelompok mapel', [['otomatis', 'Otomatis (bila ada lebih dari satu kelompok)'], ['selalu', 'Selalu tampil'], ['tidak', 'Tidak tampil']])}
            ${pilih('kop_rapor', 'Kop rapor', [['teks', 'Disusun dari profil sekolah + logo'], ['gambar', 'Gambar kop unggahan']], d.aset.kop ? '' : 'Unggah gambar kop di tab Logo, TTD & stempel untuk memakai pilihan gambar.')}
          </div></div></form>`;
    };

    const gambar = () => {
      if (!d) return;
      mount(isi, tab === 'mapel' ? gambarMapel() : tab === 'gambar' ? gambarGambar() : gambarCetak());
      gambarPratinjau();
    };
    const muat = async selesai => {
      let j;   // halaman ini menyunting datanya langsung → selalu bekerja pada salinan
      await API.swr('aturRapor', {}, baru => { j = pasang(JSON.parse(JSON.stringify(baru)), selesai); }, { ttl: 5000, ketat: true });
      await j;
    };
    const pasang = async (baru, selesai) => {
      if (!p.alive()) return;
      terima(baru, selesai);
      await Cetak.siapkanGambar({ gambar: Object.fromEntries(Object.keys(d.aset).map(j => [j === 'ttd_kepsek' ? 'ttd_kepsek' : j, d.aset[j].id])) });
      // gambar aset ditaruh di cache Cetak; pratinjau kartu mengambilnya lewat id
      if (p.alive()) gambar();
    };
    const pindahTab = v => { tab = v; S.ctx.tabTampilan = v; S.simpanCtx(); $$('button[data-v]', seg).forEach(b => b.classList.toggle('on', b.dataset.v === v)); Tab.pasang(seg, isi, v, { kunci: 'tampilan' }); gambar(); };
    seg.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) pindahTab(b.dataset.v); });

    const simpanUrut = async (semua, btn) => {
      const items = urutTampil().flatMap(b => b.mapel_ids.map(id => ({ mapel_id: id, kelompok_id: b.kelompok_id })));
      btn.classList.add('busy');
      try {
        terima(await API.call('simpanUrutanMapel', { tingkat: semua ? [1, 2, 3, 4, 5, 6] : [tingkat], items }), 'urutan');
        API.invalidate('raporData'); API.invalidate('leger');
        toast(semua ? 'Urutan mapel diterapkan ke semua kelas.' : 'Urutan mapel Kelas ' + tingkat + ' disimpan.', 'ok'); gambar();
      } catch (ex) { toast(ex.message, 'err'); } finally { btn.classList.remove('busy'); }
    };

    isi.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || !d) return;
      const t = b.closest('[data-tingkat] button[data-t]');
      if (t) {
        if (berubah && !await konfirmasi('Buang perubahan?', 'Urutan Kelas ' + tingkat + ' belum disimpan.', 'Buang', 'danger')) return;
        tingkat = Number(t.dataset.t); S.ctx.tingkatTampilan = tingkat; S.simpanCtx(); baris = susunBaris(); berubah = false; gambar(); return;
      }
      const row = b.closest('[data-row]');
      if (row && (b.dataset.naik !== undefined || b.dataset.turun !== undefined)) {
        const cur = baris.find(x => x.id === row.dataset.row), sama = baris.filter(x => x.kelompok_id === cur.kelompok_id);
        const j = sama.indexOf(cur) + (b.dataset.naik !== undefined ? -1 : 1);
        if (j < 0 || j >= sama.length) return;
        const ia = baris.indexOf(cur), ib = baris.indexOf(sama[j]);
        [baris[ia], baris[ib]] = [baris[ib], baris[ia]];
        berubah = true; gambar();
        const fokus = $(`[data-row="${cur.id}"] [data-${b.dataset.naik !== undefined ? 'naik' : 'turun'}]`, isi);
        if (fokus && !fokus.disabled) fokus.focus(); else { const lain = $(`[data-row="${cur.id}"] button:not([disabled])`, isi); if (lain) lain.focus(); }
        return;
      }
      if (b.dataset.simpanUrut !== undefined) return simpanUrut(false, b);
      if (b.dataset.simpanSemua !== undefined) {
        if (!await konfirmasi('Terapkan ke semua kelas?', 'Urutan dan kelompok ini dipakai untuk Kelas 1 sampai 6. Mapel yang hanya ada di kelas tertentu tetap ikut aturan kelasnya.', 'Terapkan')) return;
        return simpanUrut(true, b);
      }
      if (b.dataset.reset !== undefined) {
        if (!await konfirmasi('Kembali ke urutan bawaan?', 'Urutan Kelas ' + tingkat + ' kembali mengikuti menu Mapel & Ekskul.', 'Kembalikan')) return;
        try { terima(await API.call('resetUrutanMapel', { tingkat }), 'urutan'); API.invalidate('raporData'); API.invalidate('leger'); gambar(); toast('Urutan Kelas ' + tingkat + ' kembali ke bawaan.', 'ok'); }
        catch (ex) { toast(ex.message, 'err'); }
        return;
      }
      // kelompok mapel
      const kl = $('[data-kel-list]', isi);
      const bacaKel = () => $$('[data-k]', kl).map(x => ({ id: x.dataset.k.startsWith('baru') ? '' : x.dataset.k, nama: $('input', x).value.trim(), _id: x.dataset.k }));
      if (b.dataset.kTambah !== undefined) {
        const daftar = bacaKel(); daftar.push({ id: '', nama: '', _id: 'baru' + Date.now() });
        d.kelompok = daftar.map(k => ({ id: k._id, nama: k.nama })); gambar(); const inp = $$('[data-k] input', isi).pop(); if (inp) inp.focus(); return;
      }
      if (b.dataset.kNaik !== undefined || b.dataset.kHapus !== undefined) {
        const daftar = bacaKel(), i = daftar.findIndex(k => k._id === b.closest('[data-k]').dataset.k);
        if (b.dataset.kNaik !== undefined && i > 0) [daftar[i - 1], daftar[i]] = [daftar[i], daftar[i - 1]];
        if (b.dataset.kHapus !== undefined) {
          if (baris.some(x => x.kelompok_id === daftar[i]._id)) return toast('Pindahkan dulu mapel dari kelompok "' + daftar[i].nama + '".', 'warn');
          daftar.splice(i, 1);
        }
        d.kelompok = daftar.map(k => ({ id: k._id, nama: k.nama })); gambar(); return;
      }
      if (b.dataset.kSimpan !== undefined) {
        const daftar = bacaKel();
        b.classList.add('busy');
        try {
          const r = await API.call('simpanKelompokMapel', { items: daftar.map(k => ({ id: k.id, nama: k.nama })) });
          // kelompok baru mendapat id dari server → mapel yang sudah dipindah ke sana ikut memakai id itu
          const idBaru = Object.fromEntries(daftar.map((k, i) => [k._id, r[i].id]));
          baris.forEach(x => { x.kelompok_id = idBaru[x.kelompok_id] || x.kelompok_id; });
          d.kelompok = r;
          await muat('kelompok'); API.invalidate('raporData'); toast('Kelompok mapel disimpan.', 'ok');
        } catch (ex) { toast(ex.message, 'err'); } finally { b.classList.remove('busy'); }
        return;
      }
      // gambar
      const kartu = b.closest('[data-aset]');
      if (kartu && b.dataset.lepas !== undefined) {
        const j = kartu.dataset.aset;
        if (!await konfirmasi('Lepas ' + ASET_INFO[j].judul.toLowerCase() + '?', 'Rapor berikutnya tidak memakai gambar ini. Rapor yang sudah disetujui tetap memakai gambar saat disetujui.', 'Lepas', 'danger')) return;
        try { await API.call('hapusAset', { jenis: j }); await segarkanBoot(); await muat(); toast('Gambar dilepas.', 'ok'); } catch (ex) { toast(ex.message, 'err'); }
      }
    });
    isi.addEventListener('change', async e => {
      const el = e.target;
      if (el.matches('[data-kel]')) {
        const cur = baris.find(x => x.id === el.closest('[data-row]').dataset.row);
        // pindah kelompok → jadi mapel terakhir di kelompok barunya
        baris.splice(baris.indexOf(cur), 1); cur.kelompok_id = el.value; baris.push(cur);
        berubah = true; gambar(); const s = $(`[data-row="${cur.id}"] [data-kel]`, isi); if (s) s.focus();
        return;
      }
      if (el.matches('[data-file]')) {
        const kartu = el.closest('[data-aset]'), j = kartu.dataset.aset, f = el.files[0];
        if (!f) return;
        const lb = el.closest('label'); lb.classList.add('busy');
        try {
          const latar = $('[data-latar]', kartu);
          const g = await olahGambarRapor(f, ASET_INFO[j], !!(latar && latar.checked));
          await API.call('unggahAset', { jenis: j, data: g.data, lebar: g.lebar, tinggi: g.tinggi });
          lompat = ASET_INFO[j].latar ? 'ttd' : 'atas';
          await segarkanBoot(); await muat();
          toast(ASET_INFO[j].judul + ' disimpan.', 'ok');
        } catch (ex) { toast(ex.message, 'err', 'Gambar belum tersimpan'); }
        finally { lb.classList.remove('busy'); el.value = ''; }
        return;
      }
      const fc = el.closest('[data-form-cetak]');
      if (fc) { Object.assign(cetak, nilaiForm(fc)); gambarPratinjau(/^(posisi_ttd_kepsek|isi_ttd|tampil_nama_wali|margin_bawah)$/.test(el.name) ? 'ttd' : /^(kop_rapor|margin_atas)$/.test(el.name) ? 'atas' : null); }
    });
    isi.addEventListener('input', e => {
      const kr = e.target.closest('[data-kel-list] [data-k]');
      if (kr) { const k = d.kelompok.find(x => x.id === kr.dataset.k); if (k) k.nama = e.target.value; return; }   // nama yang diketik tidak hilang saat daftar digambar ulang
      const fc = e.target.closest('[data-form-cetak]');
      if (fc && e.target.type === 'number') { const v = Number(e.target.value); if (v >= Number(e.target.min) && v <= Number(e.target.max)) { cetak[e.target.name] = v; gambarPratinjau(); } }
    });
    isi.addEventListener('submit', async e => {
      const fc = e.target.closest('[data-form-cetak]'); if (!fc) return;
      e.preventDefault();
      const b = $('button[type=submit]', fc); b.classList.add('busy');
      try { await API.call('simpanPengaturan', nilaiForm(fc)); await segarkanBoot(); API.invalidate('raporData'); await muat('cetak'); toast('Tata letak cetak disimpan.', 'ok'); }
      catch (ex) { toast(ex.message, 'err'); } finally { b.classList.remove('busy'); }
    });
    try { await muat(); } catch (ex) { if (p.alive()) mount(isi, kosong('error', 'Tampilan rapor gagal dimuat', ex.message)); }
  }
});

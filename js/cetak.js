/* ============================================================
   RaporKilat SD — cetak.js
   Penyusun lembar rapor (A4/F4), leger, QR verifikasi, & cetak.
   "Unduh PDF" memakai dialog cetak browser → Simpan sebagai PDF,
   sehingga hasilnya identik dengan cetakan kertas.
   ============================================================ */
'use strict';

const Cetak = (() => {
  const ANGKA = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam'];
  const ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

  /* ---------- v1.16.0: gambar rapor (logo, kop, TTD & stempel kepala sekolah) ----------
     Isi gambar diambil dari server per id (id tidak pernah berubah isinya) dan hanya disimpan di memori tab ini,
     tidak di penyimpanan perangkat, karena berisi tanda tangan. */
  const GBR = new Map();
  const gbr = id => (id && GBR.get(id)) || '';
  function simpanGambar(peta) {
    Object.keys(peta || {}).forEach(id => { const x = peta[id], v = typeof x === 'string' ? x : x && x.data; if (v && /^data:image\/(png|jpeg);base64,/.test(v)) GBR.set(id, v); });
  }
  /** Id gambar yang dipakai data rapor/dokumen: d.gambar dari server, atau langsung dari pengaturan sekolah. */
  function idGambar(d) {
    const s = (d && d.sekolah) || d || {};
    return (d && d.gambar) || { logo: s.logo_id, logo_pemda: s.logo_pemda_id, kop: s.kop_id, ttd_kepsek: '', stempel: '' };
  }
  /** Pastikan gambar sudah dimuat sebelum lembar digambar (dipanggil sebelum Cetak.lembar / PDF). */
  async function siapkanGambar(d) {
    if (d && d.asetData) simpanGambar(d.asetData);
    const ids = Object.values(idGambar(d)).filter(id => id && !GBR.has(id));
    if (!ids.length || !S.token || S.isOrtu) return;
    try { simpanGambar(await API.call('aset', { ids: [...new Set(ids)] }, { silent: true })); } catch (e) { /* lembar tetap tampil tanpa gambar */ }
  }
  /** Data URL gambar untuk satu rapor/dokumen. Logo unggahan didahulukan, URL logo lama sebagai cadangan. */
  function gambarRapor(d) {
    const g = idGambar(d), s = (d && d.sekolah) || d || {};
    return { logo: gbr(g.logo) || s.logo_url || '', logo_pemda: gbr(g.logo_pemda) || s.logo_pemda_url || '', kop: gbr(g.kop),
      ttd: gbr(g.ttd_kepsek), stempel: gbr(g.stempel) };
  }
  const CETAK_AWAL = { margin_atas: 14, margin_bawah: 17, margin_kiri: 15, margin_kanan: 15, posisi_ttd_kepsek: 'sejajar', isi_ttd: 'ttd_stempel',
    tampil_nama_wali: 'ya', judul_kelompok_mapel: 'otomatis', kop_rapor: 'teks', halaman_awal: 1 };
  /** Tata letak cetak sekolah (margin, posisi TTD, …). d.cetak dari server; pengaturan sekolah sebagai cadangan. */
  function tataLetak(d) {
    const o = Object.assign({}, CETAK_AWAL);
    const sumber = (d && d.cetak) || (d && d.sekolah) || {};
    Object.keys(CETAK_AWAL).forEach(k => { if (sumber[k] !== undefined && sumber[k] !== '') o[k] = sumber[k]; });
    ['margin_atas', 'margin_bawah', 'margin_kiri', 'margin_kanan'].forEach(k => { const n = Number(o[k]); o[k] = n >= 5 && n <= 40 ? n : CETAK_AWAL[k]; });
    const h = Math.round(Number(o.halaman_awal)); o.halaman_awal = h >= 1 && h <= 999 ? h : 1;
    return o;
  }
  const gayaKertas = tl => `padding:${tl.margin_atas}mm ${tl.margin_kanan}mm ${tl.margin_bawah}mm ${tl.margin_kiri}mm`;
  const gayaKaki = tl => `left:${tl.margin_kiri}mm;right:${tl.margin_kanan}mm`;
  /** Mapel dibagi per kelompok (subjudul) bila diatur; urutan sudah dari server. */
  function kelompokkanMapel(mapel, mode) {
    const nama = [...new Set(mapel.map(m => m.kelompok_rapor || ''))];
    const pakai = mode !== 'tidak' && mapel.some(m => m.kelompok_rapor) && (mode === 'selalu' || nama.length > 1);
    if (!pakai) return [{ judul: '', items: mapel }];
    const g = [];
    mapel.forEach(m => { const j = m.kelompok_rapor || 'Lainnya'; if (!g.length || g[g.length - 1].judul !== j) g.push({ judul: j, items: [] }); g[g.length - 1].items.push(m); });
    return g;
  }
  const disetujui = d => !!(d.status && ['disetujui', 'terkunci'].includes(d.status.status));
  /** Ruang tanda tangan kepala sekolah: gambar TTD/stempel hanya untuk rapor yang sudah disetujui. */
  function ruangKepsek(d, opsi, tl, gb, gaya = '') {
    const setuju = disetujui(d);
    const tt = setuju && tl.isi_ttd !== 'tanpa' ? gb.ttd : '', st = setuju && tl.isi_ttd === 'ttd_stempel' ? gb.stempel : '';
    if (tt || st) return html`<div class="sp ttd-gbr" style="${gaya}">${st ? html`<img class="st" src="${st}" alt="Stempel sekolah">` : ''}${tt ? html`<img class="tt" src="${tt}" alt="Tanda tangan kepala sekolah">` : ''}</div>`;
    return html`<div class="sp" style="display:grid;place-items:center;${gaya}">${setuju && opsi.tandaDigital ? html`<span style="font:italic 8pt Arial;color:#1d4ed8;border:1px solid #1d4ed8;padding:2px 6px;border-radius:4px">Disetujui melalui RaporKilat</span>` : ''}</div>`;
  }

  function urlVerifikasi(kode) {
    return location.origin + location.pathname.replace(/index\.html$/, '') + '#/v/' + kode;
  }
  function kop(s, opsi, gb) {
    if (opsi.kop === 'kosong') return html`<div style="height:30mm"></div>`;
    gb = gb || gambarRapor(s);
    if (gb.kop && tataLetak({ cetak: opsi.tl || s }).kop_rapor === 'gambar') return html`<div class="kop kop-gbr"><img src="${gb.kop}" alt="Kop sekolah"></div>`;
    const alamat = [s.alamat, s.desa, s.kecamatan ? 'Kec. ' + s.kecamatan : '', s.kota, s.provinsi, s.kode_pos].filter(Boolean).join(', ');
    const kontak = [s.telepon ? 'Telp. ' + s.telepon : '', s.email, s.website].filter(Boolean).join(' · ');
    return html`<div class="kop">${gb.logo_pemda && opsi.kop !== 'tanpaLogoDaerah' ? html`<img src="${gb.logo_pemda}" alt="">` : html`<span style="width:64px"></span>`}
      <div class="kt">${s.pemda ? html`<div class="l1">${s.pemda}</div>` : ''}${s.dinas ? html`<div class="l1">${s.dinas}</div>` : ''}
        <div class="l2">${s.nama_sekolah}</div><div class="l3">${alamat}</div>${kontak ? html`<div class="l3">${kontak}</div>` : ''}</div>
      ${gb.logo ? html`<img src="${gb.logo}" alt="">` : html`<span style="width:64px"></span>`}</div>`;
  }
  function draf(st) {
    return st && ['disetujui', 'terkunci'].includes(st.status) ? '' :
      html`<div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;overflow:hidden"><div style="font:bold 90pt Arial;color:rgba(200,0,0,.08);transform:rotate(-35deg)">DRAF</div></div>`;
  }
  function identitas(d, r) {
    const s = d.sekolah, rb = d.rombel, per = d.periode;
    const smt = Number(per.semester) === 1 ? '1 (Satu) / Ganjil' : '2 (Dua) / Genap';
    const baris = (k, v) => html`<div><span>${k}</span><span>:</span><b>${v}</b></div>`;
    return html`<div class="rp-id">
      ${baris('Nama Peserta Didik', String(r.siswa.nama || '').toUpperCase())}${baris('Kelas', rb.nama + (rb.tingkat ? ' (' + (ANGKA[rb.tingkat] || '') + ')' : ''))}
      ${baris('NISN / NIS', (r.siswa.nisn || '-') + ' / ' + (r.siswa.nis || '-'))}${baris('Fase', rb.fase)}
      ${baris('Nama Sekolah', s.nama_sekolah)}${baris('Semester', smt)}
      ${baris('Alamat Sekolah', s.alamat || '-')}${baris('Tahun Pelajaran', per.tahun_ajaran)}</div>`;
  }
  function ttd(d, r, opsi, tl, gb) {
    const tempat = d.periode.tempat_rapor || d.sekolah.kota || '';
    const tgl = d.tanggal ? tglID(d.tanggal) : '...................... ';
    const ortu = atas => html`<div><div>${atas}</div><div class="sp"></div><div>( ................................ )</div></div>`;
    const ks = atas => html`<div><div>${atas}</div>${ruangKepsek(d, opsi, tl, gb)}<div><b><u>${d.kepsek.nama || '................................'}</u></b><br>NIP. ${d.kepsek.nip || '-'}</div></div>`;
    const wali = html`<div><div>${tempat}, ${tgl}<br>Wali Kelas</div><div class="sp"></div><div>${tl.tampil_nama_wali === 'tidak' ? '( ................................ )'
      : html`<b><u>${d.wali.nama || '................................'}</u></b><br>NIP. ${d.wali.nip || '-'}`}</div></div>`;
    // v1.16.0: kepala sekolah sebaris dengan wali kelas (bawaan) atau di tengah bawah
    if (tl.posisi_ttd_kepsek === 'tengah') return html`<div class="rp-ttd" style="grid-template-columns:1fr 1fr 1fr">${ortu(html`<br>Orang Tua/Wali`)}<div></div>${wali}</div>
      <div class="rp-ttd rp-ttd-ks">${ks(html`Mengetahui,<br>Kepala Sekolah`)}</div>`;
    return html`<div class="rp-ttd">${ortu(html`Mengetahui,<br>Orang Tua/Wali`)}${ks(html`<br>Kepala Sekolah`)}${wali}</div>`;
  }
  function verif(d, r, opsi) {
    if (!opsi.qr || !r.kode) return '';
    return html`<div class="rp-verif"><span data-qr="${urlVerifikasi(r.kode)}"></span>
      <div><b>Verifikasi keaslian rapor</b><br>Pindai kode QR atau buka ${urlVerifikasi(r.kode)}<br>Kode: <b>${r.kode}</b> · Sidik: ${String(r.hash || '').slice(0, 16)}</div></div>`;
  }
  /** Bunyi keputusan kenaikan/kelulusan; dipakai lembar rapor dan portal orang tua. */
  function teksKeputusan(tingkat, naik) {
    const t = Number(tingkat);
    if (t >= 6) return naik === 'ya' ? 'LULUS' : 'BELUM LULUS';
    return naik === 'ya' ? 'Naik ke Kelas ' + ROMAWI[t + 1] + ' (' + ANGKA[t + 1] + ')' : 'Tinggal di Kelas ' + ROMAWI[t] + ' (' + ANGKA[t] + ')';
  }
  function keputusan(d, r) {
    if (d.jenis !== 'SAS' || Number(d.periode.semester) !== 2 || !r.naik) return '';
    return html`<div class="rp-sec">Keputusan</div><p>Berdasarkan pencapaian seluruh kompetensi, peserta didik ${Number(d.rombel.tingkat) >= 6 ? 'dinyatakan' : 'ditetapkan'}: <b>${teksKeputusan(d.rombel.tingkat, r.naik)}</b></p>`;
  }

  /** v1.15.0: kolom kegiatan kokurikuler: nama kegiatan, tema, dan dimensi yang dikuatkan (rapor beku lama tanpa dimensi tetap tampil). */
  function kokuKegiatanHtml(k) {
    return html`<b>${k.judul || '-'}</b>${k.tema ? html`<div class="rp-kecil">Tema: ${k.tema}</div>` : ''}${(k.dimensi || []).length ? html`<div class="rp-kecil">Dimensi: ${k.dimensi.join(', ')}</div>` : ''}`;
  }
  /** Satu lembar rapor lengkap untuk seorang siswa. */
  function lembar(d, r, opsi) {
    const judul = d.jenis === 'STS' ? 'Laporan Hasil Belajar Tengah Semester' : 'Laporan Hasil Belajar (Rapor)';
    const tl = tataLetak(d), gb = gambarRapor(d);
    let no = 0;
    return html`<div class="paper ${opsi.kertas === 'F4' ? 'f4' : ''}" style="${gayaKertas(tl)}">${opsi.watermark ? draf(d.status) : ''}
      ${kop(d.sekolah, Object.assign({}, opsi, { tl }), gb)}<div class="rp-title">${judul}</div>${identitas(d, r)}
      <div class="rp-sec">A. Capaian Hasil Belajar (Intrakurikuler)</div>
      <table class="rp-tbl"><thead><tr><th style="width:28px">No</th><th style="width:30%">Mata Pelajaran</th><th style="width:52px">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead>
        <tbody>${kelompokkanMapel(r.mapel, tl.judul_kelompok_mapel).map(gp => html`${gp.judul ? html`<tr class="rp-grup"><td colspan="4">${gp.judul}</td></tr>` : ''}${gp.items.map(m => html`<tr><td class="c">${++no}</td><td>${m.nama}</td><td class="c"><b>${m.na === null ? '-' : m.na}</b></td><td style="text-align:justify">${m.deskripsi || '-'}</td></tr>`)}`)}</tbody></table>
      ${d.jenis === 'SAS' && opsi.kokurikuler !== false ? html`<div class="rp-sec">B. Kokurikuler</div>
        <table class="rp-tbl"><thead><tr><th style="width:28px">No</th><th style="width:34%">Kegiatan Kokurikuler</th><th>Deskripsi Capaian</th></tr></thead>
          <tbody>${r.kokurikuler.length ? r.kokurikuler.map((k, i) => html`<tr><td class="c">${i + 1}</td><td>${kokuKegiatanHtml(k)}</td><td style="text-align:justify">${k.narasi}</td></tr>`) : html`<tr><td class="c">1</td><td>-</td><td>-</td></tr>`}</tbody></table>` : ''}
      <div class="rp-sec">${d.jenis === 'SAS' ? 'C' : 'B'}. Ekstrakurikuler</div>
      <table class="rp-tbl"><thead><tr><th style="width:28px">No</th><th style="width:34%">Kegiatan Ekstrakurikuler</th><th style="width:90px">Predikat</th><th>Keterangan</th></tr></thead>
        <tbody>${r.ekskul.length ? r.ekskul.map((e, i) => html`<tr><td class="c">${i + 1}</td><td>${e.nama}</td><td class="c">${e.predikat || '-'}</td><td>${e.keterangan || '-'}</td></tr>`) : html`<tr><td class="c">1</td><td>-</td><td class="c">-</td><td>-</td></tr>`}</tbody></table>
      <div style="display:grid;grid-template-columns:240px 1fr;gap:12px">
        <div><div class="rp-sec">${d.jenis === 'SAS' ? 'D' : 'C'}. Ketidakhadiran</div><table class="rp-tbl"><tbody>
          <tr><td>Sakit</td><td class="c" style="width:70px">${r.absensi.sakit || 0} hari</td></tr><tr><td>Izin</td><td class="c">${r.absensi.izin || 0} hari</td></tr>
          <tr><td>Tanpa Keterangan</td><td class="c">${r.absensi.alpa || 0} hari</td></tr></tbody></table></div>
        <div><div class="rp-sec">${d.jenis === 'SAS' ? 'E' : 'D'}. Catatan Wali Kelas</div><table class="rp-tbl"><tbody><tr><td style="height:58px;text-align:justify">${r.catatan || '-'}</td></tr></tbody></table></div></div>
      ${keputusan(d, r)}${ttd(d, r, opsi, tl, gb)}${verif(d, r, opsi)}
      <div class="rp-foot" style="${gayaKaki(tl)}"><span>${r.siswa.nama} · Kelas ${d.rombel.nama} · ${d.jenis === 'STS' ? 'Tengah ' : ''}Semester ${d.periode.semester} ${d.periode.tahun_ajaran}</span><span>RaporKilat SD</span></div></div>`;
  }

  /** Halaman identitas peserta didik (opsional, biasanya sekali di awal buku rapor). */
  function lembarIdentitas(d, r, opsi) {
    const s = r.siswa, baris = (no, k, v) => html`<tr><td style="width:28px;border:0">${no}.</td><td style="border:0;width:42%">${k}</td><td style="border:0;width:10px">:</td><td style="border:0">${v || '-'}</td></tr>`;
    const tl = tataLetak(d), gb = gambarRapor(d);
    return html`<div class="paper ${opsi.kertas === 'F4' ? 'f4' : ''}" style="${gayaKertas(tl)}"><div class="rp-title" style="margin-top:10mm">Identitas Peserta Didik</div>
      <table class="rp-tbl" style="font-size:11pt"><tbody>
        ${baris(1, 'Nama Peserta Didik', s.nama)}${baris(2, 'NISN / NIS', (s.nisn || '-') + ' / ' + (s.nis || '-'))}
        ${baris(3, 'Tempat, Tanggal Lahir', [s.tempat_lahir, tglID(s.tanggal_lahir)].filter(Boolean).join(', '))}${baris(4, 'Jenis Kelamin', s.jk === 'P' ? 'Perempuan' : s.jk === 'L' ? 'Laki-laki' : '')}
        ${baris(5, 'Agama', s.agama)}${baris(6, 'Alamat Peserta Didik', s.alamat)}${baris(7, 'Nama Ayah', s.nama_ayah)}${baris(8, 'Nama Ibu', s.nama_ibu)}${baris(9, 'Nama Wali', s.nama_wali)}</tbody></table>
      <div class="rp-ttd" style="grid-template-columns:1fr 1fr;margin-top:30mm"><div></div><div>${d.periode.tempat_rapor || d.sekolah.kota || ''}, ${d.tanggal ? tglID(d.tanggal) : '....................'}<br>Kepala Sekolah${ruangKepsek(d, opsi, tl, gb)}<b><u>${d.kepsek.nama}</u></b><br>NIP. ${d.kepsek.nip || '-'}</div></div></div>`;
  }

  function leger(lg, s, opsi = {}) {
    const rk = /^(ya|true)$/i.test(String(s.tampil_ranking || ''));
    return html`<div class="paper" style="width:330mm;min-height:auto;padding:10mm"><div style="text-align:center;font-weight:bold">LEGER NILAI ${lg.jenis === 'STS' ? 'TENGAH ' : ''}SEMESTER<br>${s.nama_sekolah} — KELAS ${lg.rombel.nama} · ${B.periodeLabel()}</div>
      <table class="leger-tbl mt-12"><thead><tr><th>No</th><th>NISN</th><th>Nama</th>${lg.kolom.map(k => html`<th title="${k.nama}">${k.singkatan}</th>`)}<th>Jumlah</th><th>Rata</th>${rk ? html`<th>Rank</th>` : ''}<th>S</th><th>I</th><th>A</th></tr></thead>
      <tbody>${lg.rows.map(r => html`<tr><td>${r.no}</td><td>${r.nisn || ''}</td><td class="l">${r.nama}</td>${lg.kolom.map(k => html`<td>${r.nilai[k.id] === null || r.nilai[k.id] === undefined ? '' : r.nilai[k.id]}</td>`)}
        <td>${r.jumlah || ''}</td><td>${r.rata === null ? '' : r.rata}</td>${rk ? html`<td>${r.rank || ''}</td>` : ''}<td>${r.sakit}</td><td>${r.izin}</td><td>${r.alpa}</td></tr>`)}
        <tr><td colspan="3" class="l"><b>Rata-rata kelas</b></td>${lg.kolom.map(k => html`<td><b>${lg.rataKolom[k.id] === null ? '' : lg.rataKolom[k.id]}</b></td>`)}<td colspan="${rk ? 6 : 5}"></td></tr></tbody></table></div>`;
  }

  /**
   * v1.11.0 — Dokumen umum dari daftar blok (buku induk, surat keterangan pindah).
   * Blok yang sama dibuat PDF oleh PDFRapor.dokumen, jadi pratinjau = cetak = PDF.
   * dok: { sekolah, kertas, kop, kaki, blok: [{t:'kop'|'judul'|'sek'|'par'|'kecil'|'kv'|'tabel'|'ttd'|'spasi'|'halaman', ...}] }
   */
  function dokumen(dok) {
    const halaman = [{ blok: [], kaki: dok.kaki }];
    dok.blok.forEach(b => { if (b.t === 'halaman') halaman.push({ blok: [], kaki: b.kaki === undefined ? dok.kaki : b.kaki }); else halaman[halaman.length - 1].blok.push(b); });
    const runs = b => b.runs || [{ t: b.teks || '', f: b.f || 'r' }];
    const teks = rs => rs.map(r => { let x = r.f === 'b' ? html`<b>${r.t}</b>` : r.f === 'i' ? html`<i>${r.t}</i>` : html`${r.t}`; if (r.u) x = html`<u>${x}</u>`; return x; });
    const ukur = v => typeof v !== 'number' ? '' : v <= 1 ? (v * 100).toFixed(1) + '%' : v + 'pt';
    const sel = (c, kol, tag) => {
      const o = c !== null && typeof c === 'object' ? c : { t: c };
      const rata = o.rata || (tag === 'th' ? 'center' : (kol && kol.rata) || 'left');
      const isi = o.runs ? teks(o.runs) : o.f === 'b' ? html`<b>${o.t === null || o.t === undefined ? '' : o.t}</b>` : (o.t === null || o.t === undefined ? '' : o.t);
      return tag === 'th' ? html`<th style="text-align:${rata};white-space:pre-line">${isi}</th>`
        : html`<td style="text-align:${rata};white-space:pre-line${o.bg ? ';background:#eee' : ''}${o.minH ? ';height:' + o.minH + 'pt' : ''}">${isi}</td>`;
    };
    const blok = b => {
      if (b.t === 'kop') return kop(dok.sekolah, { kop: dok.kop || 'lengkap' }, gambarRapor(dok.sekolah));
      if (b.t === 'judul') return html`<div class="rp-title" style="${b.garis ? 'text-decoration:underline;' : ''}${b.sub ? 'margin-bottom:2px' : ''}">${b.teks}</div>${b.sub ? html`<div style="text-align:center;margin-bottom:12px">${b.sub}</div>` : ''}`;
      if (b.t === 'sek') return html`<div class="rp-sec">${b.teks}</div>`;
      if (b.t === 'par') return html`<p style="text-align:${b.rata || 'justify'};margin:0 0 6px;white-space:pre-line;line-height:1.45">${teks(runs(b))}</p>`;
      if (b.t === 'kecil') return html`<p style="font-size:8.5pt;font-style:italic;margin:2px 0 4px">${teks(runs(b))}</p>`;
      if (b.t === 'kv') return html`<table class="rp-kv" style="margin:0 0 4px ${b.indent || 0}pt;font-size:${b.size || 11}pt"><tbody>${b.baris.map((r, i) => r[0] === null ? html`<tr><td colspan="4" style="height:5pt"></td></tr>`
        : html`<tr>${b.nomor ? html`<td style="width:20pt">${typeof b.nomor === 'string' ? b.nomor : ''}${i + 1}.</td>` : ''}<td style="width:${b.lebarLabel || 170}pt">${r[0]}</td><td style="width:10pt">:</td><td>${Array.isArray(r[1]) ? teks(r[1]) : (r[1] === null || r[1] === undefined || r[1] === '' ? '-' : r[1])}</td></tr>`)}</tbody></table>`;
      if (b.t === 'tabel') return html`<table class="rp-tbl" style="font-size:${b.size || 10.5}pt;margin-bottom:2px"><colgroup>${b.kolom.map(k => html`<col style="width:${ukur(k.lebar)}">`)}</colgroup>
        ${b.kepala ? html`<thead><tr>${b.kepala.map(c => sel(c, null, 'th'))}</tr></thead>` : ''}<tbody>${b.baris.map(r => html`<tr>${r.map((c, i) => sel(c, b.kolom[i], 'td'))}</tr>`)}</tbody></table>`;
      if (b.t === 'ttd') return html`<div class="rp-ttd" style="grid-template-columns:repeat(${b.kolom.length},1fr);font-size:${b.size || 11}pt;${b.jarak !== undefined ? 'margin-top:' + b.jarak + 'pt' : ''}">${b.kolom.map(k => !k ? html`<div></div>`
        : html`<div><div>${k.atas.map((t, i) => html`${i ? html`<br>` : ''}${t || raw('&nbsp;')}`)}</div><div class="sp" style="${b.ruang ? 'height:' + b.ruang + 'pt' : ''}"></div>${k.kosong ? '( ................................ )' : html`<b><u>${k.nama || '................................'}</u></b>${k.nip !== undefined ? html`<br>NIP. ${k.nip || '-'}` : ''}`}</div>`)}</div>`;
      if (b.t === 'spasi') return html`<div style="height:${b.pt || 10}pt"></div>`;
      return '';
    };
    return html`${halaman.map(h => html`<div class="paper ${dok.kertas === 'F4' ? 'f4' : ''}">${h.blok.map(blok)}${h.kaki ? html`<div class="rp-foot"><span>${h.kaki}</span><span>RaporKilat SD</span></div>` : ''}</div>`)}`;
  }

  /** Gambar semua QR [data-qr] di dalam elemen (pustaka dimuat bila perlu). */
  async function gambarQR(root) {
    const el = $$('[data-qr]', root);
    if (!el.length) return;
    await Lazy('js/vendor/qrcode.js');
    el.forEach(x => {
      if (x.dataset.done) return;
      try {
        const qr = new QRCodeLite(-1, 0); // tipe otomatis, koreksi galat M
        qr.addData(x.dataset.qr); qr.make();
        const n = qr.getModuleCount();
        let d = '';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
        mount(x, html`<svg viewBox="-2 -2 ${n + 4} ${n + 4}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`);
        x.dataset.done = '1';
      } catch (e) { x.textContent = 'QR'; }
    });
  }

  /** Cetak isi .print-area dengan ukuran kertas yang dipilih. */
  function cetak(kertas, orientasi) {
    let st = document.getElementById('page-size');
    if (!st) { st = document.createElement('style'); st.id = 'page-size'; document.head.appendChild(st); }
    const ukuran = kertas === 'F4' ? '215mm 330mm' : kertas === 'F4L' ? '330mm 215mm' : 'A4';
    st.textContent = `@media print { @page { size: ${ukuran} ${orientasi === 'landscape' && kertas !== 'F4L' ? 'landscape' : ''}; margin: 0; } }`;
    setTimeout(() => window.print(), 60);
  }
  return { lembar, lembarIdentitas, leger, gambarQR, cetak, urlVerifikasi, dokumen, kop, teksKeputusan,
    siapkanGambar, simpanGambar, gambarRapor, tataLetak, kelompokkanMapel, disetujui, CETAK_AWAL };
})();

/* ============================================================
   RaporKilat SD — pdf-rapor.js  (P4.3, v1.11.0: PDF berbasis teks)
   Membuat file PDF langsung di browser, tanpa dialog cetak:
   - rapor: satu PDF per siswa, sekelas dibungkus ZIP (wali kelas);
     satu PDF untuk orang tua di portal;
   - dokumen lain (buku induk, surat keterangan pindah) dari daftar blok.
   v1.11.0: teks ditulis sebagai TEKS PDF (font Times bawaan PDF), bukan
   gambar: tajam saat diperbesar/dicetak, ukuran file ±20–40 KB (dulu
   ±0,5–1 MB), bisa dicari & disalin, dan cepat di HP. QR digambar
   sebagai vektor. Bila pembuatan teks gagal, rapor otomatis dibuat
   dengan cara lama (gambar lembar rapor) dan galatnya dilaporkan.
   Memakai pdf-lib (MIT), dimuat hanya saat dibutuhkan (Lazy).
   ============================================================ */
'use strict';
const PDFRapor = (() => {
  const PX_MM = 96 / 25.4, PT_MM = 72 / 25.4;
  const KERTAS = { A4: [210, 297], F4: [215, 330] };
  const ANGKA = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam'];
  const ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  const gbrCache = {};

  /* ============================================================
     Gambar (logo) dari situs lain → data URL PNG bila server mengizinkan; bila tidak, dikosongkan.
     ============================================================ */
  function keDataURL(src) {
    if (!src || /^data:/.test(src)) return Promise.resolve(src || '');
    if (typeof Image === 'undefined' || typeof document === 'undefined') return Promise.resolve('');
    if (gbrCache[src] !== undefined) return Promise.resolve(gbrCache[src]);
    return new Promise(selesai => {
      let beres = false;
      const akhir = v => { if (!beres) { beres = true; gbrCache[src] = v; selesai(v); } };
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.referrerPolicy = 'no-referrer';
      im.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = im.naturalWidth; c.height = im.naturalHeight;
          c.getContext('2d').drawImage(im, 0, 0);
          akhir(c.toDataURL('image/png'));
        } catch (e) { akhir(''); }
      };
      im.onerror = () => akhir('');
      setTimeout(() => akhir(''), 8000);
      im.src = src;
    });
  }
  function dataUrlKeBytes(u) {
    const m = /^data:image\/(png|jpe?g);base64,(.*)$/i.exec(u || '');
    if (!m) return null;
    const bin = atob(m[2]), b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return { jenis: /png/i.test(m[1]) ? 'png' : 'jpg', b };
  }

  /* ============================================================
     Teks: font standar PDF hanya mengenal huruf Latin (WinAnsi).
     Huruf lain diganti padanannya (→ jadi ->, é tetap, ā jadi a), sisanya "?".
     ============================================================ */
  const GANTI = { '→': '->', '←': '<-', '≤': '<=', '≥': '>=', '−': '-', ' ': ' ', ' ': ' ', ' ': ' ', '​': '', '﻿': '', '\t': ' ', '‐': '-', '‑': '-' };
  function pembersih(font) {
    const ada = new Set(font.getCharacterSet());
    const kenal = s => [...s].every(c => ada.has(c.codePointAt(0)));
    return s => {
      let o = '';
      for (const ch of String(s === null || s === undefined ? '' : s).replace(/\r\n?/g, '\n')) {
        if (ch === '\n' || ada.has(ch.codePointAt(0))) { o += ch; continue; }
        if (GANTI[ch] !== undefined) { o += GANTI[ch]; continue; }
        const dasar = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
        o += dasar && dasar !== ch && kenal(dasar) ? dasar : '?';
      }
      return o;
    };
  }

  /* ============================================================
     MESIN TATA LETAK — satuan point (1 pt = 1/72 inci), y dihitung dari ATAS halaman.
     ============================================================ */
  async function mesin(meta) {
    const L = PDFLib, rgb = L.rgb;
    const doc = await L.PDFDocument.create();
    const SF = L.StandardFonts;
    const F = {
      r: await doc.embedFont(SF.TimesRoman), b: await doc.embedFont(SF.TimesRomanBold),
      i: await doc.embedFont(SF.TimesRomanItalic), bi: await doc.embedFont(SF.TimesRomanBoldItalic),
      s: await doc.embedFont(SF.Helvetica), sb: await doc.embedFont(SF.HelveticaBold)
    };
    const bersih = pembersih(F.r);
    const [mmW, mmH] = KERTAS[meta.kertas] || KERTAS.A4;
    const W = mmW * PT_MM, H = mmH * PT_MM;
    // v1.16.0: margin rapor diatur sekolah (menu Tampilan Rapor); dokumen lain memakai bawaan
    const mg = meta.margin || {}, mm = (v, d) => (Number(v) >= 5 && Number(v) <= 40 ? Number(v) : d) * PT_MM;
    const M = { atas: mm(mg.margin_atas, 14), bawah: mm(mg.margin_bawah, 17), kiri: mm(mg.margin_kiri, 15), kanan: mm(mg.margin_kanan, 15) };
    const LEBAR = W - M.kiri - M.kanan;
    const HITAM = rgb(0, 0, 0), ABU = rgb(0.933, 0.933, 0.933), ABU_MUDA = rgb(0.953, 0.953, 0.953), ABU_TUA = rgb(0.27, 0.27, 0.27);
    const halaman = [];
    let pg = null, y = 0, kaki = meta.kaki || '', draf = !!meta.draf, berKaki = true;
    const Y = v => H - v;

    function baru() {
      pg = doc.addPage([W, H]);
      halaman.push({ pg, kaki, berKaki });
      y = M.atas;
      if (draf) {
        // tanda DRAF miring di tengah halaman, sangat tipis (di bawah teks)
        const t = 'DRAF', size = 90, w = F.sb.widthOfTextAtSize(t, size), a = 35 * Math.PI / 180;
        pg.drawText(t, { x: W / 2 - Math.cos(a) * w / 2 + Math.sin(a) * size * 0.35, y: H / 2 - Math.sin(a) * w / 2 - Math.cos(a) * size * 0.35,
          size, font: F.sb, color: rgb(0.78, 0, 0), opacity: 0.08, rotate: L.degrees(35) });
      }
    }
    const sisa = () => H - M.bawah - y;
    const pastikan = h => { if (!pg || h > sisa()) baru(); };

    /** runs [{t, f, u}] → baris [{kata:[{t,f,w,sp,u}], lebar, akhir}] */
    function bungkus(runs, size, maxW) {
      const baris = [];
      let cur = [], curW = 0, rapat = false;
      const tutup = akhir => { baris.push({ kata: cur, lebar: curW, akhir }); cur = []; curW = 0; };
      const tambah = (t, f, u, tanpaSpasi) => {
        const font = F[f];
        let w = font.widthOfTextAtSize(t, size);
        // kata lebih panjang dari baris (mis. alamat web) dipotong per huruf
        while (w > maxW && t.length > 1) {
          let n = t.length - 1;
          while (n > 1 && font.widthOfTextAtSize(t.slice(0, n), size) > maxW - (cur.length ? curW + font.widthOfTextAtSize(' ', size) : 0)) n--;
          if (n <= 1 && cur.length) { tutup(false); continue; }
          tambah(t.slice(0, n), f, u, tanpaSpasi);
          tutup(false);
          t = t.slice(n); w = font.widthOfTextAtSize(t, size); tanpaSpasi = true;
        }
        const sp = cur.length && !tanpaSpasi ? font.widthOfTextAtSize(' ', size) : 0;
        if (cur.length && curW + sp + w > maxW + 0.01) { tutup(false); return tambah(t, f, u, true); }
        cur.push({ t, f, w, sp, u });
        curW += sp + w;
      };
      runs.forEach(run => {
        const f = run.f || 'r';
        bersih(run.t).split('\n').forEach((par, pi) => {
          if (pi > 0) { tutup(true); rapat = true; }
          const kata = par.split(' ');
          kata.forEach((k, ki) => {
            if (!k) { rapat = false; return; }
            tambah(k, f, run.u, (ki === 0 && rapat) || !cur.length);
            rapat = false;
          });
          rapat = !/ $/.test(par) && par !== '';
        });
      });
      if (cur.length || !baris.length) tutup(true);
      return baris;
    }

    /** Tulis satu baris pada (x, yAtas) selebar w. */
    function tulisBaris(b, x, yAtas, w, size, rata, warna) {
      const color = warna || HITAM;
      let x0 = x, celah = 0;
      if (rata === 'center') x0 = x + (w - b.lebar) / 2;
      else if (rata === 'right') x0 = x + w - b.lebar;
      else if (rata === 'justify' && !b.akhir) {
        const n = b.kata.filter((k, i) => i > 0 && k.sp).length;
        if (n) celah = (w - b.lebar) / n;
        if (celah > size * 0.6) celah = 0;   // baris terlalu renggang (sebelum kata panjang) → rata kiri saja
      }
      const dasar = Y(yAtas + size * 0.8);
      const satuFont = b.kata.every(k => k.f === b.kata[0].f && !k.u);
      if (satuFont && b.kata.length) {
        // satu baris = satu teks utuh (mudah dicari & disalin); rata kiri-kanan memakai jarak antarkata PDF (Tw)
        if (celah) pg.pushOperators(L.setWordSpacing(celah));
        pg.drawText(b.kata.map((k, i) => (i && k.sp ? ' ' : '') + k.t).join(''), { x: x0, y: dasar, size, font: F[b.kata[0].f], color });
        if (celah) pg.pushOperators(L.setWordSpacing(0));
        return;
      }
      let cx = x0;
      b.kata.forEach((k, i) => {
        if (i) cx += k.sp + (k.sp ? celah : 0);
        pg.drawText(k.t, { x: cx, y: dasar, size, font: F[k.f], color });
        if (k.u) pg.drawLine({ start: { x: cx, y: dasar - 1.2 }, end: { x: cx + k.w + (b.kata[i + 1] && b.kata[i + 1].u && b.kata[i + 1].sp ? b.kata[i + 1].sp : 0), y: dasar - 1.2 }, thickness: 0.6, color });
        cx += k.w;
      });
    }

    function paragraf(runs, o = {}) {
      const size = o.size || 11, lh = size * (o.lh || 1.4), x = o.x === undefined ? M.kiri : o.x, w = o.w || LEBAR;
      bungkus(runs, size, w).forEach(b => { pastikan(lh); tulisBaris(b, x, y, w, size, o.rata || 'left', o.warna); y += lh; });
    }

    function lebarKolom(kolom, total) {
      let tetap = 0, kosong = 0;
      const w = kolom.map(k => {
        if (typeof k.lebar === 'number') { const v = k.lebar <= 1 ? k.lebar * total : k.lebar; tetap += v; return v; }
        kosong++; return null;
      });
      const sisaW = Math.max(0, total - tetap);
      return w.map(v => v === null ? sisaW / kosong : v);
    }

    /** Tabel bergaris; baris kepala diulang di halaman baru; baris sangat panjang boleh terpotong antarhalaman. */
    function tabel(kolom, isi, o = {}) {
      const size = o.size || 10.5, lh = size * 1.3, padV = 3, padH = 4.5;
      const x0 = o.x === undefined ? M.kiri : o.x, lebar = lebarKolom(kolom, o.w || LEBAR);
      const totalW = lebar.reduce((a, b) => a + b, 0);
      // v1.16.0: baris {penuh: 'teks'} = satu sel selebar tabel (subjudul kelompok mapel)
      const siapkan = (row, kepala) => !Array.isArray(row)
        ? [{ baris: bungkus([{ t: row.penuh, f: 'b' }], size, totalW - 2 * padH), size, rata: 'left', bg: ABU_MUDA, minH: 0, penuh: true }]
        : row.map((c, i) => {
        const sel = c !== null && typeof c === 'object' ? c : { t: c };
        const runs = sel.runs || [{ t: sel.t === null || sel.t === undefined ? '' : String(sel.t), f: sel.f || (kepala ? 'b' : 'r') }];
        return { baris: bungkus(runs, sel.size || size, lebar[i] - 2 * padH), size: sel.size || size, rata: sel.rata || (kepala ? 'center' : kolom[i].rata || 'left'), bg: kepala || sel.bg ? ABU : null, minH: sel.minH || 0 };
      });
      const tinggi = sel => Math.max(...sel.map(c => Math.max(c.minH, c.baris.length * c.size * 1.3 + 2 * padV)));
      const gambar = (sel, h) => {
        let x = x0;
        sel.forEach((c, i) => {
          const w = c.penuh ? totalW : lebar[i];
          if (c.bg) pg.drawRectangle({ x, y: Y(y + h), width: w, height: h, color: c.bg });
          c.baris.forEach((b, j) => tulisBaris(b, x + padH, y + padV + j * c.size * 1.3, w - 2 * padH, c.size, c.rata));
          pg.drawRectangle({ x, y: Y(y + h), width: w, height: h, borderColor: HITAM, borderWidth: 0.75 });
          x += w;
        });
        y += h;
      };
      const kepala = o.kepala ? siapkan(o.kepala, true) : null;
      const pasangKepala = () => { if (kepala) gambar(kepala, tinggi(kepala)); };
      const baris1 = isi.length ? siapkan(isi[0]) : null;
      pastikan((kepala ? tinggi(kepala) : 0) + (baris1 ? Math.min(tinggi(baris1), 3 * lh + 2 * padV) : 0));
      pasangKepala();
      isi.forEach((row, n) => {
        let sel = n === 0 ? baris1 : siapkan(row);
        let h = tinggi(sel);
        // subjudul jangan tertinggal sendirian di bawah halaman
        if (sel[0] && sel[0].penuh && isi[n + 1] && h + lh * 2 + 2 * padV > sisa()) { baru(); pasangKepala(); }
        let jaga = 0;
        while (h > sisa() && jaga++ < 50) {
          const muat = Math.floor((sisa() - 2 * padV) / lh);
          const maks = Math.max(...sel.map(c => c.baris.length));
          if (muat >= 2 && maks > muat + 1 && h > (H - M.atas - M.bawah) * 0.3) {
            gambar(sel.map(c => Object.assign({}, c, { baris: c.baris.slice(0, muat), minH: 0 })), muat * lh + 2 * padV);
            sel = sel.map(c => Object.assign({}, c, { baris: c.baris.slice(muat), minH: 0 }));
            h = tinggi(sel);
          }
          baru(); pasangKepala();
        }
        gambar(sel, h);
      });
    }

    /** Daftar "label : isi" (identitas). o.nomor = beri nomor urut. */
    function daftar(pasangan, o = {}) {
      const size = o.size || 11, lh = size * 1.35, x0 = o.x === undefined ? M.kiri : o.x, w = o.w || LEBAR;
      const wNo = o.nomor ? 20 : 0, wLabel = o.lebarLabel || 150, wTitik = 10;
      pasangan.forEach(([k, v], i) => {
        if (k === null) { y += lh * 0.4; return; }
        const lab = bungkus([{ t: k, f: o.labelF || 'r' }], size, wLabel - 4);
        const isi = bungkus(Array.isArray(v) ? v : [{ t: v === null || v === undefined || v === '' ? '-' : String(v), f: o.isiF || 'r' }], size, w - wNo - wLabel - wTitik);
        const h = Math.max(lab.length, isi.length) * lh;
        pastikan(h);
        if (o.nomor) tulisBaris(bungkus([{ t: (typeof o.nomor === 'string' ? o.nomor : '') + (i + 1) + '.' }], size, wNo)[0], x0, y, wNo, size, 'left');
        lab.forEach((b, j) => tulisBaris(b, x0 + wNo, y + j * lh, wLabel, size, 'left'));
        tulisBaris(bungkus([{ t: ':' }], size, wTitik)[0], x0 + wNo + wLabel, y, wTitik, size, 'left');
        isi.forEach((b, j) => tulisBaris(b, x0 + wNo + wLabel + wTitik, y + j * lh, w - wNo - wLabel - wTitik, size, 'left'));
        y += h;
      });
    }

    function judulBagian(t, o = {}) {
      const size = o.size || 11;
      pastikan(size * 1.4 + 9 + 3 + (o.sisakan === undefined ? 60 : o.sisakan));
      y += 9;
      paragraf([{ t, f: 'b' }], { size, lh: 1.25, x: o.x, w: o.w });
      y += 3;
    }

    /** Kolom tanda tangan: kolom = [null | {atas:[baris], nama, nip, kosong, cap}] */
    function ttd(kolom, o = {}) {
      const size = o.size || 10.5, lh = size * 1.35, n = kolom.length, gap = 9, w = (LEBAR - gap * (n - 1)) / n;
      const ruang = o.ruang || 48;
      // baris di atas tanda tangan boleh lebih dari satu baris (nama tempat panjang) → dibungkus, tidak terpotong
      const atasK = kolom.map(k => k ? k.atas.flatMap(t => t ? bungkus([{ t }], size, w) : [null]) : []);
      const nAtas = Math.max(...atasK.map(a => a.length));
      // nama & NIP selalu satu baris: huruf dikecilkan bila terlalu panjang
      const satuBaris = runs => { let s = size; while (s > 7 && bungkus(runs, s, w).length > 1) s -= 0.5; return [bungkus(runs, s, w)[0], s]; };
      const h = nAtas * lh + ruang + lh * 2 + 4;
      pastikan(h + (o.jarak === undefined ? 13.5 : o.jarak));
      y += o.jarak === undefined ? 13.5 : o.jarak;
      const y0 = y;
      kolom.forEach((k, i) => {
        if (!k) return;
        const x = M.kiri + i * (w + gap);
        const atasMulai = y0 + (nAtas - atasK[i].length) * lh;
        atasK[i].forEach((b, j) => { if (b) tulisBaris(b, x, atasMulai + j * lh, w, size, 'center'); });
        const yRuang = y0 + nAtas * lh;
        // v1.16.0: stempel (di kiri, agak besar) lalu tanda tangan di atasnya
        if (k.stempel) {
          const sk = Math.min(72 / k.stempel.width, 72 / k.stempel.height), sw = k.stempel.width * sk, shh = k.stempel.height * sk;
          pg.drawImage(k.stempel, { x: x + w / 2 - 68 + (72 - sw) / 2, y: Y(yRuang + ruang / 2 + shh * 0.62), width: sw, height: shh, opacity: 0.9 });   // sedikit ke bawah: menutup sebagian nama, bukan jabatan
        }
        if (k.ttdGbr) {
          const sk = Math.min(w * 0.85 / k.ttdGbr.width, (ruang + 4) / k.ttdGbr.height), tw = k.ttdGbr.width * sk, th = k.ttdGbr.height * sk;
          pg.drawImage(k.ttdGbr, { x: x + (w - tw) / 2, y: Y(yRuang + ruang / 2 + th / 2), width: tw, height: th });
        }
        if (k.cap && !k.ttdGbr && !k.stempel) {
          const t = 'Disetujui melalui RaporKilat', s2 = 8, tw = F.i.widthOfTextAtSize(t, s2), biru = rgb(0.114, 0.306, 0.847);
          const cx = x + w / 2 - tw / 2 - 4.5, cy = yRuang + ruang / 2 - 7;
          pg.drawRectangle({ x: cx, y: Y(cy + 14), width: tw + 9, height: 14, borderColor: biru, borderWidth: 0.75 });
          pg.drawText(t, { x: cx + 4.5, y: Y(cy + 10), size: s2, font: F.i, color: biru });
        }
        const yNama = yRuang + ruang;
        if (k.kosong) tulisBaris(bungkus([{ t: '( ................................ )' }], size, w)[0], x, yNama, w, size, 'center');
        else {
          const [bn, sn] = satuBaris([{ t: k.nama || '................................', f: 'b', u: !!k.nama }]);
          tulisBaris(bn, x, yNama, w, sn, 'center');
          if (k.nip !== undefined) { const [bp, sp] = satuBaris([{ t: 'NIP. ' + (k.nip || '-') }]); tulisBaris(bp, x, yNama + lh, w, sp, 'center'); }
        }
      });
      y = y0 + h;
    }

    /* ---------- gambar & QR ---------- */
    const embedCache = {};
    async function gambar(url) {
      if (!url) return null;
      if (embedCache[url] !== undefined) return embedCache[url];
      let g = null;
      try {
        const d = dataUrlKeBytes(await keDataURL(url));
        if (d) g = d.jenis === 'png' ? await doc.embedPng(d.b) : await doc.embedJpg(d.b);
      } catch (e) { g = null; }
      embedCache[url] = g;
      return g;
    }
    function pasangGambar(g, x, yAtas, kotak) {
      if (!g) return;
      const sk = Math.min(kotak / g.width, kotak / g.height), w = g.width * sk, h = g.height * sk;
      pg.drawImage(g, { x: x + (kotak - w) / 2, y: Y(yAtas + (kotak + h) / 2), width: w, height: h });
    }
    async function qr(teks, x, yAtas, ukuran) {
      if (typeof QRCodeLite === 'undefined') await Lazy('js/vendor/qrcode.js');
      const q = new QRCodeLite(-1, 0);   // tipe otomatis, koreksi galat M
      q.addData(teks); q.make();
      const n = q.getModuleCount(), sk = ukuran / (n + 4);
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2},${r + 2}h1v1h-1z`;
      pg.drawSvgPath(d, { x, y: Y(yAtas), scale: sk, color: HITAM });
    }

    /** Kop sekolah: logo kiri (daerah) & kanan (sekolah), teks di tengah, garis ganda. */
    async function kop(s, jenisKop, gb, tl) {
      pastikan(80);
      if (jenisKop === 'kosong') { y += 30 * PT_MM; return; }
      // v1.16.0: logo & gambar kop unggahan (data URL) didahulukan; URL logo lama sebagai cadangan
      gb = gb || (typeof Cetak !== 'undefined' ? Cetak.gambarRapor(s) : { logo: s.logo_url, logo_pemda: s.logo_pemda_url });
      tl = tl || (typeof Cetak !== 'undefined' ? Cetak.tataLetak({ cetak: s }) : {});
      if (gb.kop && tl.kop_rapor === 'gambar') {
        const g = await gambar(gb.kop);
        if (g) {
          const sk = Math.min(LEBAR / g.width, 45 * PT_MM / g.height), w = g.width * sk, h = g.height * sk;
          pg.drawImage(g, { x: M.kiri + (LEBAR - w) / 2, y: Y(y + h), width: w, height: h });
          y += h + 7.5;
          return;
        }
      }
      const LG = 48, celah = 9;
      const [gKiri, gKanan] = await Promise.all([
        gambar(gb.logo_pemda && jenisKop !== 'tanpaLogoDaerah' ? gb.logo_pemda : ''), gambar(gb.logo || '')]);
      const alamat = [s.alamat, s.desa, s.kecamatan ? 'Kec. ' + s.kecamatan : '', s.kota, s.provinsi, s.kode_pos].filter(Boolean).join(', ');
      const kontak = [s.telepon ? 'Telp. ' + s.telepon : '', s.email, s.website].filter(Boolean).join(' · ');
      const wT = LEBAR - 2 * (LG + celah), xT = M.kiri + LG + celah;
      const baris = [];
      const tambah = (t, f, size) => bungkus([{ t, f }], size, wT).forEach(b => baris.push({ b, size }));
      if (s.pemda) tambah(String(s.pemda).toUpperCase(), 'b', 12);
      if (s.dinas) tambah(String(s.dinas).toUpperCase(), 'b', 12);
      tambah(String(s.nama_sekolah || '').toUpperCase(), 'b', 15);
      if (alamat) tambah(alamat, 'r', 9);
      if (kontak) tambah(kontak, 'r', 9);
      const hT = baris.reduce((a, x) => a + x.size * 1.22, 0), hK = Math.max(LG, hT), y0 = y;
      let yy = y0 + (hK - hT) / 2;
      baris.forEach(x => { tulisBaris(x.b, xT, yy, wT, x.size, 'center'); yy += x.size * 1.22; });
      pasangGambar(gKiri, M.kiri, y0 + (hK - LG) / 2, LG);
      pasangGambar(gKanan, M.kiri + LEBAR - LG, y0 + (hK - LG) / 2, LG);
      y = y0 + hK + 4.5;
      pg.drawLine({ start: { x: M.kiri, y: Y(y) }, end: { x: M.kiri + LEBAR, y: Y(y) }, thickness: 0.75, color: HITAM });
      pg.drawLine({ start: { x: M.kiri, y: Y(y + 2.25) }, end: { x: M.kiri + LEBAR, y: Y(y + 2.25) }, thickness: 0.75, color: HITAM });
      y += 2.25 + 7.5;
    }

    function judul(t, o = {}) {
      const size = o.size || 13;
      y += o.atas === undefined ? 4.5 : o.atas;
      paragraf([{ t: String(t).toUpperCase(), f: 'b', u: !!o.garis }], { size, rata: 'center', lh: 1.25 });
      if (o.sub) paragraf([{ t: o.sub }], { size: 11, rata: 'center', lh: 1.3 });
      y += o.bawah === undefined ? 7.5 : o.bawah;
    }

    /** Selesaikan: kaki halaman (nama · kelas … | RaporKilat SD · Hal. x/n) lalu simpan. */
    async function simpan(info) {
      const berKaki = halaman.filter(h => h.berKaki), n = berKaki.length;
      // v1.16.0: nomor halaman pertama rapor (untuk dijilid di buku rapor) → "Hal. 5", "Hal. 6", …
      const awal = Math.round(Number(mg.halaman_awal)) > 1 ? Math.min(999, Math.round(Number(mg.halaman_awal))) : 1;
      berKaki.forEach((h, i) => {
        const s = 8, yy = 8 * PT_MM + 2;
        const kanan = 'RaporKilat SD' + (awal > 1 ? ' · Hal. ' + (awal + i) : n > 1 ? ' · Hal. ' + (i + 1) + '/' + n : '');
        const kiri = bersih(h.kaki);
        const wKanan = F.s.widthOfTextAtSize(kanan, s);
        let tk = kiri;
        while (tk && F.s.widthOfTextAtSize(tk, s) > LEBAR - wKanan - 12) tk = tk.slice(0, -2) + '…';
        if (tk) h.pg.drawText(tk, { x: M.kiri, y: yy, size: s, font: F.s, color: ABU_TUA });
        h.pg.drawText(kanan, { x: M.kiri + LEBAR - wKanan, y: yy, size: s, font: F.s, color: ABU_TUA });
      });
      doc.setTitle(bersih(info.judul || ''));
      doc.setAuthor(bersih(info.penulis || 'Sekolah'));
      if (info.subjek) doc.setSubject(bersih(info.subjek));
      doc.setCreator('RaporKilat SD');
      doc.setProducer('RaporKilat SD (pdf-lib)');
      doc.setLanguage('id-ID');
      return doc.save();
    }

    return {
      F, W, H, M, LEBAR, bersih, bungkus, tulisBaris, paragraf, tabel, daftar, judulBagian, ttd, kop, judul, qr, simpan, baru, pastikan, gambar,
      get y() { return y; }, set y(v) { y = v; }, get pg() { if (!pg) baru(); return pg; }, sisa,
      atur(o) { if (o.kaki !== undefined) kaki = o.kaki; if (o.draf !== undefined) draf = o.draf; if (o.berKaki !== undefined) berKaki = o.berKaki; },
      garis(x1, yy, x2, o = {}) { pg.drawLine({ start: { x: x1, y: Y(yy) }, end: { x: x2, y: Y(yy) }, thickness: o.tebal || 0.75, color: o.warna || HITAM, dashArray: o.putus }); },
      Y, HITAM
    };
  }

  /* ============================================================
     RAPOR (isi & urutan sama dengan Cetak.lembar)
     ============================================================ */
  const tglID_ = s => (typeof tglID === 'function' ? tglID(s) : s);
  const urlVerif = kode => (typeof Cetak !== 'undefined' ? Cetak.urlVerifikasi(kode) : '#/v/' + kode);

  async function tulisIdentitas(m, d, r, opsi) {
    const s = r.siswa;
    m.atur({ draf: false, berKaki: false });
    m.baru();
    m.y += 10 * PT_MM;
    m.judul('Identitas Peserta Didik');
    m.daftar([['Nama Peserta Didik', s.nama], ['NISN / NIS', (s.nisn || '-') + ' / ' + (s.nis || '-')],
      ['Tempat, Tanggal Lahir', [s.tempat_lahir, tglID_(s.tanggal_lahir)].filter(Boolean).join(', ')],
      ['Jenis Kelamin', s.jk === 'P' ? 'Perempuan' : s.jk === 'L' ? 'Laki-laki' : ''], ['Agama', s.agama], ['Alamat Peserta Didik', s.alamat],
      ['Nama Ayah', s.nama_ayah], ['Nama Ibu', s.nama_ibu], ['Nama Wali', s.nama_wali]], { nomor: true, lebarLabel: 190, size: 11 });
    m.ttd([null, Object.assign({ atas: [(d.periode.tempat_rapor || d.sekolah.kota || '') + ', ' + (d.tanggal ? tglID_(d.tanggal) : '....................'), 'Kepala Sekolah'], nama: d.kepsek.nama, nip: d.kepsek.nip },
      await gambarKepsek(m, d, opsi))], { jarak: 30 * PT_MM, size: 11 });
  }

  /** v1.16.0: gambar TTD & stempel kepala sekolah (hanya rapor yang sudah disetujui, sesuai pengaturan sekolah). */
  async function gambarKepsek(m, d, opsi) {
    const setuju = d.status && ['disetujui', 'terkunci'].includes(d.status.status);
    const tl = Cetak.tataLetak(d), gb = Cetak.gambarRapor(d);
    const o = { cap: setuju && !!opsi.tandaDigital };
    if (!setuju) return o;
    if (tl.isi_ttd !== 'tanpa' && gb.ttd) o.ttdGbr = await m.gambar(gb.ttd);
    if (tl.isi_ttd === 'ttd_stempel' && gb.stempel) o.stempel = await m.gambar(gb.stempel);
    return o;
  }

  async function tulisRapor(m, d, r, opsi) {
    const per = d.periode, rb = d.rombel, sas = d.jenis === 'SAS';
    const setuju = d.status && ['disetujui', 'terkunci'].includes(d.status.status);
    m.atur({ kaki: r.siswa.nama + ' · Kelas ' + rb.nama + ' · ' + (sas ? '' : 'Tengah ') + 'Semester ' + per.semester + ' ' + per.tahun_ajaran,
      draf: !!opsi.watermark && !setuju, berKaki: true });
    m.baru();
    const tl = Cetak.tataLetak(d);
    await m.kop(d.sekolah, opsi.kop, Cetak.gambarRapor(d), tl);
    m.judul(sas ? 'Laporan Hasil Belajar (Rapor)' : 'Laporan Hasil Belajar Tengah Semester', { atas: 4.5 });

    // identitas dua kolom
    const smt = Number(per.semester) === 1 ? '1 (Satu) / Ganjil' : '2 (Dua) / Genap';
    const kiri = [['Nama Peserta Didik', String(r.siswa.nama || '').toUpperCase()], ['NISN / NIS', (r.siswa.nisn || '-') + ' / ' + (r.siswa.nis || '-')],
      ['Nama Sekolah', d.sekolah.nama_sekolah], ['Alamat Sekolah', d.sekolah.alamat || '-']];
    const kanan = [['Kelas', rb.nama + (rb.tingkat ? ' (' + (ANGKA[rb.tingkat] || '') + ')' : '')], ['Fase', rb.fase], ['Semester', smt], ['Tahun Pelajaran', per.tahun_ajaran]];
    const yId = m.y, wSetengah = (m.LEBAR - 18) / 2;
    m.daftar(kiri, { size: 10.5, lebarLabel: 90, w: wSetengah, isiF: 'b' });
    const yKiri = m.y; m.y = yId;
    m.daftar(kanan, { size: 10.5, lebarLabel: 90, w: wSetengah, x: m.M.kiri + wSetengah + 18, isiF: 'b' });
    m.y = Math.max(yKiri, m.y) + 7.5;

    m.judulBagian('A. Capaian Hasil Belajar (Intrakurikuler)');
    let no = 0;
    const baris = [];
    Cetak.kelompokkanMapel(r.mapel, tl.judul_kelompok_mapel).forEach(gp => {
      if (gp.judul) baris.push({ penuh: gp.judul });
      gp.items.forEach(x => baris.push([++no, x.nama, { t: x.na === null || x.na === undefined ? '-' : x.na, f: 'b' }, x.deskripsi || '-']));
    });
    m.tabel([{ lebar: 24, rata: 'center' }, { lebar: 0.3 }, { lebar: 40, rata: 'center' }, { rata: 'justify' }],
      r.mapel.length ? baris : [['', '-', '-', '-']],
      { kepala: ['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi'] });
    if (sas && opsi.kokurikuler !== false) {
      m.judulBagian('B. Kokurikuler');
      // v1.15.0: No | Kegiatan (tema & dimensi) | Deskripsi capaian
      m.tabel([{ lebar: 24, rata: 'center' }, { lebar: 0.34 }, { rata: 'justify' }],
        r.kokurikuler.length ? r.kokurikuler.map((k, i) => [i + 1, { runs: [{ t: k.judul || '-', f: 'b' }].concat(k.tema ? [{ t: '\nTema: ' + k.tema, f: 'r' }] : [])
          .concat((k.dimensi || []).length ? [{ t: '\nDimensi: ' + k.dimensi.join(', '), f: 'r' }] : []) }, k.narasi || '-']) : [[1, '-', '-']],
        { kepala: ['No', 'Kegiatan Kokurikuler', 'Deskripsi Capaian'] });
    }
    m.judulBagian((sas ? 'C' : 'B') + '. Ekstrakurikuler');
    m.tabel([{ lebar: 24, rata: 'center' }, { lebar: 0.34 }, { lebar: 67.5, rata: 'center' }, {}],
      r.ekskul.length ? r.ekskul.map((e, i) => [i + 1, e.nama, e.predikat || '-', e.keterangan || '-']) : [[1, '-', '-', '-']],
      { kepala: ['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan'] });

    // ketidakhadiran & catatan wali kelas berdampingan
    const wKiri = 180, gap = 9, wKanan = m.LEBAR - wKiri - gap;
    const catatan = m.bungkus([{ t: r.catatan || '-' }], 10.5, wKanan - 9);
    const hCat = Math.max(43.5, catatan.length * 10.5 * 1.3 + 6);
    const hAbs = 3 * (10.5 * 1.3 + 6);
    m.pastikan(9 + 11 * 1.25 + 3 + Math.max(hCat, hAbs) + 4);
    const y0 = m.y;
    m.judulBagian((sas ? 'D' : 'C') + '. Ketidakhadiran', { sisakan: 0 });
    m.tabel([{}, { lebar: 52.5, rata: 'center' }], [['Sakit', (r.absensi.sakit || 0) + ' hari'], ['Izin', (r.absensi.izin || 0) + ' hari'], ['Tanpa Keterangan', (r.absensi.alpa || 0) + ' hari']], { w: wKiri });
    const yA = m.y; m.y = y0;
    m.judulBagian((sas ? 'E' : 'D') + '. Catatan Wali Kelas', { sisakan: 0, x: m.M.kiri + wKiri + gap, w: wKanan });
    m.tabel([{ rata: 'justify' }], [[{ t: r.catatan || '-', minH: 43.5 }]], { x: m.M.kiri + wKiri + gap, w: wKanan });
    m.y = Math.max(yA, m.y);

    if (sas && Number(per.semester) === 2 && r.naik) {
      const t = Number(rb.tingkat);
      m.judulBagian('Keputusan', { sisakan: 20 });
      const hasil = t >= 6 ? (r.naik === 'ya' ? 'LULUS' : 'BELUM LULUS')
        : (r.naik === 'ya' ? 'Naik ke Kelas ' + ROMAWI[t + 1] + ' (' + ANGKA[t + 1] + ')' : 'Tinggal di Kelas ' + ROMAWI[t] + ' (' + ANGKA[t] + ')');
      m.paragraf([{ t: 'Berdasarkan pencapaian seluruh kompetensi, peserta didik ' + (t >= 6 ? 'dinyatakan: ' : 'ditetapkan: ') }, { t: hasil, f: 'b' }], { size: 11 });
    }
    const gk = await gambarKepsek(m, d, opsi);
    const wali = Object.assign({ atas: [(per.tempat_rapor || d.sekolah.kota || '') + ', ' + (d.tanggal ? tglID_(d.tanggal) : '......................'), 'Wali Kelas'] },
      tl.tampil_nama_wali === 'tidak' ? { kosong: true } : { nama: d.wali.nama, nip: d.wali.nip });
    if (tl.posisi_ttd_kepsek === 'tengah') {
      m.ttd([{ atas: ['', 'Orang Tua/Wali'], kosong: true }, null, wali]);
      m.ttd([null, Object.assign({ atas: ['Mengetahui,', 'Kepala Sekolah'], nama: d.kepsek.nama, nip: d.kepsek.nip }, gk), null], { jarak: 6 });
    } else {
      m.ttd([{ atas: ['Mengetahui,', 'Orang Tua/Wali'], kosong: true },
        Object.assign({ atas: ['', 'Kepala Sekolah'], nama: d.kepsek.nama, nip: d.kepsek.nip }, gk), wali]);
    }

    if (opsi.qr && r.kode) {
      const url = urlVerif(r.kode), uk = 54, size = 8.5;
      const teks = [[{ t: 'Verifikasi keaslian rapor', f: 'sb' }], [{ t: 'Pindai kode QR atau buka ' + url, f: 's' }],
        [{ t: 'Kode: ', f: 's' }, { t: r.kode, f: 'sb' }, { t: ' · Sidik: ' + String(r.hash || '').slice(0, 16), f: 's' }]];
      const wT = m.LEBAR - uk - 7.5;
      const baris = [].concat(...teks.map(t => m.bungkus(t, size, wT)));
      const h = Math.max(uk, baris.length * size * 1.3);
      m.pastikan(10.5 + 6 + h);
      m.y += 10.5;
      m.garis(m.M.kiri, m.y, m.M.kiri + m.LEBAR, { warna: PDFLib.rgb(0.6, 0.6, 0.6), putus: [2, 2], tebal: 0.6 });
      m.y += 6;
      await m.qr(url, m.M.kiri, m.y, uk);
      const yT = m.y + (h - baris.length * size * 1.3) / 2;
      baris.forEach((b, i) => m.tulisBaris(b, m.M.kiri + uk + 7.5, yT + i * size * 1.3, wT, size, 'left'));
      m.y += h;
    }
  }

  /** Buat PDF rapor satu siswa (teks). d = data rapor kelas (raporData / portal), r = rapor siswa. */
  async function buatTeks(d, r, opsi = {}) {
    await Lazy('js/vendor/pdf-lib.min.js');
    const m = await mesin({ kertas: opsi.kertas === 'F4' ? 'F4' : 'A4', margin: Cetak.tataLetak(d) });
    if (opsi.identitas) await tulisIdentitas(m, d, r, opsi);
    await tulisRapor(m, d, r, opsi);
    return m.simpan({ judul: 'Rapor ' + r.siswa.nama + ' — ' + (d.sekolah.nama_sekolah || ''), penulis: d.sekolah.nama_sekolah,
      subjek: (d.jenis === 'STS' ? 'Rapor tengah semester ' : 'Rapor ') + 'TA ' + d.periode.tahun_ajaran + ' semester ' + d.periode.semester });
  }

  /* ============================================================
     DOKUMEN UMUM dari daftar blok (buku induk, surat pindah).
     Blok yang sama digambar sebagai HTML oleh Cetak.dokumen untuk pratinjau & cetak.
     ============================================================ */
  async function dokumen(dok) {
    await Lazy('js/vendor/pdf-lib.min.js');
    const m = await mesin({ kertas: dok.kertas === 'F4' ? 'F4' : 'A4', kaki: dok.kaki || '' });
    const runs = b => b.runs || [{ t: b.teks || '', f: b.f || 'r' }];
    const halamanBaru = async kaki => { m.atur({ kaki: kaki === undefined ? dok.kaki || '' : kaki }); m.baru(); };
    await halamanBaru(dok.kaki);
    for (const b of dok.blok) {
      if (b.t === 'halaman') await halamanBaru(b.kaki);
      else if (b.t === 'kop') await m.kop(dok.sekolah, dok.kop || 'lengkap');
      else if (b.t === 'judul') m.judul(b.teks, { sub: b.sub, garis: b.garis, atas: b.atas, bawah: b.bawah });
      else if (b.t === 'sek') m.judulBagian(b.teks, { sisakan: b.sisakan });
      else if (b.t === 'par') { m.paragraf(runs(b), { size: b.size || 11, rata: b.rata || 'justify', lh: 1.45 }); m.y += b.jarak === undefined ? 4 : b.jarak; }
      else if (b.t === 'kecil') { m.paragraf(runs(b).map(x => Object.assign({}, x, { f: x.f === 'b' ? 'b' : 'i' })), { size: 8.5, lh: 1.3 }); m.y += 2; }
      else if (b.t === 'kv') { m.daftar(b.baris, { nomor: b.nomor, lebarLabel: b.lebarLabel || 170, size: b.size || 11, x: m.M.kiri + (b.indent || 0), w: m.LEBAR - (b.indent || 0) }); m.y += 3; }
      else if (b.t === 'tabel') m.tabel(b.kolom, b.baris, { kepala: b.kepala, size: b.size });
      else if (b.t === 'ttd') m.ttd(b.kolom, { jarak: b.jarak, size: b.size || 11, ruang: b.ruang });
      else if (b.t === 'spasi') m.y += b.pt || 10;
    }
    return m.simpan({ judul: dok.judul, penulis: dok.sekolah.nama_sekolah, subjek: dok.subjek });
  }

  /* ============================================================
     CARA LAMA (cadangan): lembar rapor HTML digambar ke kanvas → JPG per halaman.
     ============================================================ */
  const SKALA = 2, MUTU_JPG = 0.86;
  let cssTeks = null;
  async function css() {
    if (cssTeks === null) {
      cssTeks = await (await fetch('./css/app.css')).text();
      cssTeks += '\n.paper{box-shadow:none!important;margin:0!important;zoom:1!important}';
    }
    return cssTeks;
  }
  function muatGambar(url) {
    return new Promise((ok, gagal) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => gagal(new Error('Lembar rapor tidak dapat digambar.'));
      im.src = url;
    });
  }
  function titikPotong(paper) {
    const atas = paper.getBoundingClientRect().top;
    const ys = new Set();
    paper.querySelectorAll('tr, .rp-sec, .rp-title, .rp-ttd, .rp-verif, .rp-id, table, p').forEach(el => { ys.add(Math.floor(el.getBoundingClientRect().top - atas)); });
    return [...ys].filter(v => v > 0).sort((a, b) => a - b);
  }
  async function rasterLembar(paper, kertas) {
    const [mmW, mmH] = KERTAS[kertas] || KERTAS.A4;
    const pageW = Math.round(mmW * PX_MM), pageH = Math.round(mmH * PX_MM), padAtas = Math.round(14 * PX_MM);
    for (const img of [...paper.querySelectorAll('img')]) {
      const d = await keDataURL(img.getAttribute('src'));
      if (d) img.setAttribute('src', d);
      else { const s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:64px'; img.replaceWith(s); }
    }
    const w = Math.ceil(paper.offsetWidth), h = Math.ceil(Math.max(paper.scrollHeight, paper.offsetHeight));
    const potong = titikPotong(paper);
    const xhtml = new XMLSerializer().serializeToString(paper);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;background:#fff"><style><![CDATA[${await css()}]]></style>${xhtml}</div></foreignObject></svg>`;
    const im = await muatGambar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const besar = document.createElement('canvas');
    besar.width = Math.round(w * SKALA); besar.height = Math.round(h * SKALA);
    const g = besar.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, besar.width, besar.height);
    g.drawImage(im, 0, 0, besar.width, besar.height);
    const halaman = [];
    let y0 = 0;
    while (y0 < h - 4) {
      const ruang = (halaman.length ? pageH - padAtas : pageH) - padAtas;
      let y1 = y0 + ruang;
      if (y1 >= h) y1 = h;
      else { const cocok = potong.filter(v => v > y0 + 40 && v <= y1); if (cocok.length) y1 = cocok[cocok.length - 1]; }
      const c = document.createElement('canvas');
      c.width = Math.round(pageW * SKALA); c.height = Math.round(pageH * SKALA);
      const k = c.getContext('2d');
      k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height);
      const dy = halaman.length ? padAtas : 0;
      k.drawImage(besar, 0, Math.round(y0 * SKALA), besar.width, Math.round((y1 - y0) * SKALA), 0, Math.round(dy * SKALA), Math.round(w * SKALA), Math.round((y1 - y0) * SKALA));
      halaman.push(c);
      y0 = y1;
      if (halaman.length > 6) break;
    }
    return halaman;
  }
  const keJpg = c => new Promise(ok => c.toBlob(b => b.arrayBuffer().then(x => ok(new Uint8Array(x))), 'image/jpeg', MUTU_JPG));
  async function buatGambar(d, r, opsi = {}) {
    await Lazy('js/vendor/pdf-lib.min.js');
    const kertas = opsi.kertas === 'F4' ? 'F4' : 'A4';
    const kerja = document.createElement('div');
    kerja.className = 'pdf-kerja';
    kerja.setAttribute('aria-hidden', 'true');
    kerja.style.cssText = 'position:fixed;left:-20000px;top:0;width:auto;pointer-events:none';
    document.body.appendChild(kerja);
    try {
      mount(kerja, html`${opsi.identitas ? Cetak.lembarIdentitas(d, r, opsi) : ''}${Cetak.lembar(d, r, opsi)}`);
      await Cetak.gambarQR(kerja);
      const doc = await PDFLib.PDFDocument.create();
      doc.setTitle('Rapor ' + r.siswa.nama + ' — ' + (d.sekolah.nama_sekolah || ''));
      doc.setCreator('RaporKilat SD');
      const [mmW, mmH] = KERTAS[kertas];
      for (const paper of [...kerja.querySelectorAll('.paper')]) {
        for (const c of await rasterLembar(paper, kertas)) {
          const gbr = await doc.embedJpg(await keJpg(c));
          const p = doc.addPage([mmW * PT_MM, mmH * PT_MM]);
          p.drawImage(gbr, { x: 0, y: 0, width: mmW * PT_MM, height: mmH * PT_MM });
        }
      }
      return await doc.save();
    } finally { kerja.remove(); }
  }

  /** PDF rapor: teks; bila gagal, cara lama (gambar) dan galat dilaporkan agar bisa diperbaiki. */
  async function buat(d, r, opsi = {}) {
    try { return await buatTeks(d, r, opsi); }
    catch (e) {
      if (typeof LaporGalat === 'function') LaporGalat('PDF teks gagal: ' + e.message, 'pdf-rapor.js', e.stack);
      return buatGambar(d, r, opsi);
    }
  }

  const namaBerkas = (d, r) => ('Rapor_' + d.rombel.nama + '_' + String(r.no_absen || '').padStart(2, '0') + '_' + r.siswa.nama)
    .replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_').slice(0, 80) + '.pdf';

  /** Satu siswa → unduh .pdf */
  async function unduhSatu(d, r, opsi) {
    const b = await buat(d, r, opsi);
    unduhBlob(new Blob([b], { type: 'application/pdf' }), namaBerkas(d, r));
  }

  /** Banyak berkas → .zip dengan jendela progres yang bisa dibatalkan. tugas: [{nama, label, buat: async () => bytes}] */
  async function zipProgres(judul, tugas, namaZip, satuan) {
    let batal = false;
    const t0 = Date.now();
    return modal({
      judul, aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null, onClick: () => { batal = true; } }],
      isi: html`<div class="col gap-12"><div class="row between small"><span data-pr-t>Menyiapkan…</span><b data-pr-n>0/${tugas.length}</b></div>
        <div class="bar"><i data-pr-bar style="width:0%"></i></div>
        <p class="xs muted" style="margin:0">Biarkan tab ini tetap terbuka.</p></div>`,
      onBuka: async bg => {
        // Dialog bisa ditutup kapan saja (Batal, ×, Esc, gestur kembali) → proses berhenti.
        const jalan = () => !batal && bg.isConnected;
        let pesan = null;
        try {
          await Lazy('js/vendor/jszip.min.js');
          const zip = new JSZip();
          for (let i = 0; i < tugas.length && jalan(); i++) {
            $('[data-pr-t]', bg).textContent = tugas[i].label;
            zip.file(tugas[i].nama, await tugas[i].buat());
            $('[data-pr-n]', bg).textContent = (i + 1) + '/' + tugas.length;
            $('[data-pr-bar]', bg).style.width = Math.round((i + 1) / tugas.length * 100) + '%';
          }
          if (!jalan()) return;
          $('[data-pr-t]', bg).textContent = 'Membungkus ZIP…';
          const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
          if (!jalan()) return;
          unduhBlob(blob, namaZip);
          pesan = [tugas.length + ' ' + (satuan || 'PDF') + ' dibuat dalam ' + Math.max(1, Math.round((Date.now() - t0) / 1000)) + ' detik.', 'ok'];
        } catch (e) { pesan = [e.message, 'err', 'Gagal membuat PDF']; }
        // tutup dialog dulu, baru tampilkan toast (toast saat dialog terbuka akan masuk ke dalam dialog)
        if (bg.isConnected && bg.open) bg.close();
        if (pesan) toast(...pesan);
      }
    });
  }

  /** Sekelas → satu PDF per siswa dalam .zip. */
  function unduhZip(d, daftar, opsi) {
    return zipProgres('Membuat PDF per siswa', daftar.map(r => ({ nama: namaBerkas(d, r), label: r.siswa.nama, buat: () => buat(d, r, opsi) })),
      ('Rapor_' + d.rombel.nama + '_' + (d.jenis === 'STS' ? 'STS' : 'SAS') + '_' + d.periode.tahun_ajaran.replace('/', '-') + '_smt' + d.periode.semester).replace(/\s+/g, '_') + '.zip', 'PDF rapor');
  }

  return { buat, buatTeks, buatGambar, unduhSatu, unduhZip, dokumen, zipProgres, _mesin: mesin, _pembersih: pembersih };
})();

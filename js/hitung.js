/* ============================================================
   RaporKilat SD — hitung.js
   Salinan aturan perhitungan dari backend (Hitung.gs) agar nilai
   akhir & deskripsi tampil seketika saat guru mengetik.
   ============================================================ */
'use strict';
const Hitung = (() => {
  const rata = arr => { const a = arr.filter(x => x !== null && x !== undefined && x !== '' && !isNaN(Number(x))); return a.length ? a.reduce((s, x) => s + Number(x), 0) / a.length : null; };
  const b1 = x => x === null ? null : Math.round(x * 10) / 10;
  const kecil = s => { s = String(s || '').trim(); return s ? s[0].toLowerCase() + s.slice(1) : s; };
  const titik = s => { s = String(s || '').trim(); return s && !/[.!?]$/.test(s) ? s + '.' : s; };

  function predikat(nilai, daftar) {
    if (nilai === null || nilai === undefined) return null;
    const n = Math.round(Number(nilai));
    for (const p of daftar) if (n >= Number(p.nilai_min) && n <= Number(p.nilai_max)) return p;
    return daftar.length ? daftar[daftar.length - 1] : null;
  }

  function opsi(siswa) {
    const p = S.pengaturan;
    const ya = /^(ya|true|1)$/i.test(String(p.deskripsi_nama || ''));
    return {
      predikat: (S.boot && S.boot.predikat) || [],
      bimbingan: p.kalimat_bimbingan || 'Perlu bimbingan dalam',
      panggilan: ya && siswa ? (siswa.panggilan || String(siswa.nama || '').split(' ')[0]) : '',
      jumlahTP: Number(p.deskripsi_jumlah_tp) || 2
    };
  }

  /** "A", "A dan B", "A, B, dan C" */
  const gabung = arr => arr.length <= 1 ? (arr[0] || '') : arr.length === 2 ? arr[0] + ' dan ' + arr[1] : arr.slice(0, -1).join(', ') + ', dan ' + arr[arr.length - 1];

  /** v1.8.0/v1.9.0 — identik dengan deskripsiOtomatis_ di server (jumlahTP 1–3 TP per kalimat). */
  function deskripsi(tpIsi, kktp, op) {
    if (!tpIsi.length) return { autoH: '', autoL: '' };
    const K = Math.max(1, Math.min(3, Math.round(Number(op.jumlahTP)) || 1));
    const pred = op.predikat || [];
    const awal = op.panggilan ? 'Ananda ' + op.panggilan + ' ' : '';
    const idx = tpIsi.map((t, i) => ({ t, i }));
    const turun = idx.slice().sort((a, b) => b.t.n - a.t.n || a.i - b.i).map(x => x.t);
    const naik = idx.slice().sort((a, b) => a.t.n - b.t.n || a.i - b.i).map(x => x.t);
    const tMax = turun[0];
    const teks = t => kecil(t.d).replace(/[\s.]+$/, '');
    const daftar = (arr, akhir) => { const d = arr.map(teks); if (akhir) d[d.length - 1] = kecil(arr[arr.length - 1].d); return gabung(d); };
    const kalP = n => { const p = predikat(n, pred); return p ? p.kalimat_awal : 'Menunjukkan penguasaan dalam'; };
    const bawah = naik.filter(t => kktp && t.n < kktp && t.n < tMax.n).slice(0, K);
    let autoL = '', rendah = null;
    const dipakai = {};
    if (bawah.length) {
      autoL = titik((op.bimbingan || 'Perlu bimbingan dalam') + ' ' + daftar(bawah, true));
      bawah.forEach(t => { dipakai[t.id] = 1; });
    } else if (naik[0].n < tMax.n) {
      rendah = naik[0];
      dipakai[rendah.id] = 1;
    }
    const atas = [tMax];
    turun.slice(1).forEach(t => { if (atas.length < K && !dipakai[t.id] && (!kktp || t.n >= kktp)) atas.push(t); });
    const grup = [];
    atas.forEach(t => { const kal = kalP(t.n), g = grup[grup.length - 1]; if (g && g.kal === kal) g.d.push(t); else grup.push({ kal, d: [t] }); });
    if (rendah) {
      // v1.9.0: predikat sama dengan kelompok terakhir → digabung ke kalimat 1 (tanpa awalan berulang); 1 TP tetap seperti dulu
      const kalR = kalP(rendah.n), gAkhir = grup[grup.length - 1];
      if (K > 1 && gAkhir.kal === kalR) gAkhir.d.push(rendah);
      else autoL = titik(kalR + ' ' + daftar([rendah], true));
    }
    const bagian = grup.map((g, i) => (i === 0 && !awal ? g.kal : kecil(g.kal)) + ' ' + daftar(g.d, i === grup.length - 1));
    return { autoH: titik(awal + bagian.join(', serta ')), autoL };
  }

  /** Identik dengan hitungSiswa_ di server. */
  function siswa(bn, mr, aid, op) {
    const lm = bn.lm || [], nilai = bn.nilai || {}, desk = (bn.desk || {})[aid] || null;
    const ntp = (nilai.tp || {})[aid] || {}, nlm = (nilai.lm || {})[aid] || {};
    const tpList = [], tpIsi = [];
    lm.forEach(l => (l.tp || []).forEach(t => { tpList.push(t); const v = num(ntp[t.id]); if (v !== null) tpIsi.push({ id: t.id, kode: t.kode, d: t.d, n: v }); }));
    const rataTP = rata(tpIsi.map(x => x.n));
    const rataLM = rata(lm.map(l => num(nlm[l.id])));
    const sts = num((nilai.sts || {})[aid]), sas = num((nilai.sas || {})[aid]);
    const w = k => { const v = mr[k] === '' || mr[k] === undefined ? 1 : Number(mr[k]); return isNaN(v) ? 0 : v; };
    const bTP = w('bobot_tp'), bLM = w('bobot_lm'), bAS = w('bobot_as');
    let p = 0, q = 0;
    if (rataTP !== null && bTP) { p += rataTP * bTP; q += bTP; }
    if (rataLM !== null && bLM) { p += rataLM * bLM; q += bLM; }
    if (sas !== null && bAS) { p += sas * bAS; q += bAS; }
    const na = q ? Math.round(p / q) : null;
    let pS = 0, qS = 0;
    if (rataTP !== null && bTP) { pS += rataTP * bTP; qS += bTP; }
    if (sts !== null && bAS) { pS += sts * bAS; qS += bAS; }
    const naSts = qS ? Math.round(pS / qS) : null;

    let tMax = null, tMin = null;
    tpIsi.forEach(t => { if (!tMax || t.n > tMax.n) tMax = t; if (!tMin || t.n < tMin.n) tMin = t; });
    const kktp = Number(mr.kktp) || 0;
    const { autoH, autoL } = deskripsi(tpIsi, kktp, op);
    const deskH = desk && desk.h ? desk.h : autoH;
    const deskL = desk && desk.h ? (desk.l || '') : autoL;
    const pr = predikat(na, op.predikat);
    return {
      rataTP: b1(rataTP), rataLM: b1(rataLM), sts, sas, na, naSts,
      predikat: pr ? pr.label : '', tuntas: na === null ? null : na >= kktp,
      tpMax: tMax, tpMin: tMin, autoH, autoL, deskH, deskL,
      deskripsi: [deskH, deskL].filter(Boolean).join(' '),
      manual: !!(desk && desk.h), tpTotal: tpList.length, tpTerisi: tpIsi.length,
      lengkap: tpList.length > 0 && tpIsi.length === tpList.length && sas !== null
    };
  }
  function rataLMSiswa(bn, aid, lmId) {
    const l = (bn.lm || []).find(x => x.id === lmId);
    if (!l) return null;
    const ntp = ((bn.nilai || {}).tp || {})[aid] || {};
    return b1(rata((l.tp || []).map(t => num(ntp[t.id]))));
  }
  function kelasPredikat(label) {
    const s = String(label || '').toLowerCase();
    return s.startsWith('sangat') ? 'ok' : s.startsWith('baik') ? 'pri' : s.startsWith('cukup') ? 'warn' : s ? 'err' : '';
  }
  return { siswa, opsi, predikat, deskripsi, rataLMSiswa, kelasPredikat, rata };
})();

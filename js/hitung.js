/* ============================================================
   RaporKilat SD — hitung.js
   Pembungkus rumus di js/hitung-inti.js (sumber yang sama dengan
   backend Hitung.gs) agar nilai akhir & deskripsi tampil seketika
   saat guru mengetik. Rumus TIDAK ditulis di sini.
   ============================================================ */
'use strict';
const Hitung = (() => {
  function opsi(siswa) {
    const p = S.pengaturan;
    const ya = /^(ya|true|1)$/i.test(String(p.deskripsi_nama || ''));
    return {
      predikat: (S.boot && S.boot.predikat) || [],
      bimbingan: p.kalimat_bimbingan || 'Perlu bimbingan dalam',
      panggilan: ya && siswa ? (siswa.panggilan || String(siswa.nama || '').split(' ')[0]) : '',
      jumlahTP: Number(p.deskripsi_jumlah_tp) || 2,
      remedial: p.aturan_remedial || 'kktp'
    };
  }
  const siswa = (bn, mr, aid, op) => hitungSiswa_(bn, mr, aid, op);
  const rataLMSiswa = (bn, aid, lmId) => rataLMSiswa_(bn, bn.mr, aid, lmId, (S.pengaturan || {}).aturan_remedial || 'kktp');
  /** Nilai TP setelah remedial (untuk tampilan sel). */
  const tpEfektif = (bn, aid, tpId) => {
    const n = bn.nilai || {};
    return nilaiTPEfektif_(num(((n.tp || {})[aid] || {})[tpId]), num(((n.rem || {})[aid] || {})[tpId]), Number(bn.mr.kktp) || 0, (S.pengaturan || {}).aturan_remedial || 'kktp');
  };
  function kelasPredikat(label) {
    const s = String(label || '').toLowerCase();
    return s.startsWith('sangat') ? 'ok' : s.startsWith('baik') ? 'pri' : s.startsWith('cukup') ? 'warn' : s ? 'err' : '';
  }
  return { siswa, opsi, predikat: predikatUntuk_, deskripsi: deskripsiOtomatis_, rataLMSiswa, tpEfektif, kelasPredikat, rata: rata_ };
})();

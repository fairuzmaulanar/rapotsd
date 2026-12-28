/* ============================================================
   RaporKilat SD — v1.15.0: Data Kokurikuler (seperti e-Rapor)
   - /data-koku     operator: Daftar Tema, Kegiatan per fase, Kelompok lintas kelas + koordinator
   - /koku-kelompok koordinator kelompok: isi capaian per dimensi untuk siswa kelompoknya
   ============================================================ */
'use strict';

const FASE_KOKU = [['A', 'Fase A (kelas 1–2)'], ['B', 'Fase B (kelas 3–4)'], ['C', 'Fase C (kelas 5–6)']];
const namaDimensi = id => (S.boot.dimensi.find(d => d.id === id) || {}).nama || '';
/** Teks fase tema: kosong = semua fase. */
const labelFaseTema = f => { const a = String(f || '').split(/[^ABC]+/).filter(Boolean); return a.length ? 'Fase ' + a.join(', ') : 'Semua fase'; };
const temaUntukFase = (fase, terpilih) => (S.boot.temaKoku || []).filter(t => (t.aktif !== false || t.id === terpilih) &&
  (!fase || !String(t.fase || '') || String(t.fase).includes(fase)));

/** Narasi rapor (sama dengan server narasiKokurikuler_) untuk pratinjau. */
function narasiKokuTeks(keg, a) {
  const ok = /^(ya|true)$/i.test(String(S.pengaturan.deskripsi_nama || ''));
  const v = (keg.nilai || {})[a.id] || {}, grup = {};
  Object.keys(v).forEach(d => { if (v[d] && namaDimensi(d)) (grup[v[d]] = grup[v[d]] || []).push(namaDimensi(d)); });
  const bag = labelKoku().filter(c => grup[c]).map(c => c.toLowerCase() + ' pada dimensi ' + (grup[c].length > 1 ? grup[c].slice(0, -1).join(', ') + ' dan ' + grup[c].slice(-1) : grup[c][0]));
  const subj = ok ? 'Ananda ' + (a.panggilan || String(a.nama).split(' ')[0]) : 'Ananda';
  const t = bag.length ? subj + ' menunjukkan capaian ' + (bag.length > 1 ? bag.slice(0, -1).join('; ') + ', serta ' + bag.slice(-1) : bag[0]) + ' melalui kegiatan "' + keg.judul + '".' : '';
  const cat = (keg.catatan || {})[a.id];
  return [t, cat ? (/[.!?]$/.test(cat) ? cat : cat + '.') : ''].filter(Boolean).join(' ');
}

/** Pilihan tema untuk formulir kegiatan (+ "Lainnya" berisi teks lama bila belum ada di daftar). */
function pilihanTema(fase, temaId, temaTeks) {
  const daftar = temaUntukFase(fase, temaId);
  const lain = !temaId && temaTeks;
  return html`<option value="">Pilih tema…</option>${daftar.map(t => html`<option value="${t.id}" ${t.id === temaId ? raw('selected') : ''}>${t.nama}</option>`)}
    ${lain ? html`<option value="" selected data-teks="${temaTeks}">${temaTeks} (belum ada di Daftar Tema)</option>` : ''}`;
}
/** Centang dimensi saran tema bila belum ada dimensi yang dicentang. */
function ikatSaranDimensi(bg) {
  const s = $('[name=tema_id]', bg); if (!s) return;
  s.addEventListener('change', () => {
    const t = (S.boot.temaKoku || []).find(x => x.id === s.value);
    const cb = $$('[name=dimensi_ids]', bg);
    if (t && t.dimensi_ids.length && !cb.some(c => c.checked)) cb.forEach(c => { c.checked = t.dimensi_ids.includes(c.value); });
  });
}
const pilihDimensi = (terpilih = []) => html`<fieldset class="field"><legend>Dimensi profil lulusan yang dikuatkan</legend><div class="grid2">${S.boot.dimensi.map(d =>
  html`<label class="check card pad" style="box-shadow:none;border:1px solid var(--line)"><input type="checkbox" name="dimensi_ids" data-multi="1" value="${d.id}" ${terpilih.includes(d.id) ? raw('checked') : ''}>${d.nama}</label>`)}</div></fieldset>`;

/* ============================================================
   DATA KOKURIKULER (operator)
   ============================================================ */
route('/data-koku', {
  judul: 'Data Kokurikuler', shell: true, auth: 'staf', peran: ['operator'],
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    let tab = S.ctx.tabKoku || 'tema', dk = null, kegId = S.ctx.kegLintas || null;
    mount(view, html`${kepalaHalaman('Administrasi · Kurikulum Merdeka', 'Data Kokurikuler', 'Daftar tema, kegiatan per fase, dan kelompok lintas kelas dengan guru koordinator, seperti menu Data Kokurikuler di e-Rapor.')}
      <div class="seg mb-12" data-tabkoku>${[['tema', 'Daftar Tema'], ['kegiatan', 'Kegiatan'], ['kelompok', 'Kelompok']].map(([v, t]) => html`<button data-v="${v}" class="${v === tab ? 'on' : ''}">${t}</button>`)}</div>
      <div data-isi>${skeleton(5)}</div>`);
    const isi = $('[data-isi]', view), seg = $('[data-tabkoku]', view);
    Tab.pasang(seg, isi, tab, { kunci: 'koku', label: 'Data kokurikuler' });
    const muat = () => API.swr('dataKoku', { periode_id: S.periodeId }, d => { if (!p.alive()) return; dk = d; gambar(); }, { ttl: 5000, ketat: true });
    const segarTema = async () => { await muatBoot(true); await muat(); };

    const gambarTema = () => html`<div class="card"><div class="card-h"><div><h3>${ic('category')}Daftar tema</h3><div class="small muted">Tema dipilih saat membuat kegiatan. Tema nonaktif tidak muncul di pilihan, kegiatan lama tetap aman.</div></div>
        <button class="btn sm primary" data-tema-baru>${ic('add', 'sm')}Tema</button></div>
      ${dk.tema.length ? html`<div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th class="c">No</th><th>Tema</th><th>Fase</th><th>Dimensi yang disarankan</th><th>Status</th><th></th></tr></thead><tbody>
        ${dk.tema.map((t, i) => html`<tr><td class="c">${i + 1}</td><td><b>${t.nama}</b><div class="xs muted">${t.deskripsi || ''}</div></td><td class="nowrap">${labelFaseTema(t.fase)}</td>
          <td class="small">${t.dimensi_ids.map(namaDimensi).join(', ') || html`<span class="muted">–</span>`}</td>
          <td>${t.aktif !== false ? html`<span class="badge ok">Aktif</span>` : html`<span class="badge">Nonaktif</span>`}</td>
          <td class="right nowrap"><button class="btn sm ghost" data-tema="${t.id}" aria-label="Ubah tema ${t.nama}">${ic('edit', 'sm')}</button><button class="btn sm ghost" data-tema-hapus="${t.id}" aria-label="Hapus tema ${t.nama}">${ic('delete', 'sm err-t')}</button></td></tr>`)}
      </tbody></table></div>` : html`<div class="pad">${kosong('category', 'Belum ada tema', 'Tambahkan tema kokurikuler sekolah, mis. Gaya Hidup Berkelanjutan atau Kearifan Lokal.')}</div>`}</div>`;

    const gambarKegiatan = () => html`<div class="card"><div class="card-h"><div><h3>${ic('hub')}Kegiatan lintas kelas</h3><div class="small muted">Satu kegiatan untuk satu fase. Siswa dari beberapa kelas dibagi ke kelompok, tiap kelompok dinilai guru koordinatornya.</div></div>
        <button class="btn sm primary" data-keg-baru>${ic('add', 'sm')}Kegiatan</button></div>
      ${dk.kegiatan.length ? html`<div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th>Kegiatan</th><th>Fase</th><th>Dimensi</th><th class="c">Kelompok</th><th class="c">Sudah dinilai</th><th></th></tr></thead><tbody>
        ${dk.kegiatan.map(k => html`<tr><td><b>${k.judul}</b><div class="xs muted">Tema: ${k.tema || '–'}</div></td><td>Fase ${k.fase}</td><td class="small">${k.dimensi_ids.map(namaDimensi).join(', ')}</td>
          <td class="c">${k.jumlah_kelompok} · ${k.jumlah_siswa} siswa</td><td class="c">${k.dinilai}/${k.jumlah_siswa}</td>
          <td class="right nowrap"><button class="btn sm ghost" data-ke-kelompok="${k.id}">${ic('groups', 'sm')}Kelompok</button><button class="btn sm ghost" data-keg="${k.id}" aria-label="Ubah kegiatan ${k.judul}">${ic('edit', 'sm')}</button><button class="btn sm ghost" data-keg-hapus="${k.id}" aria-label="Hapus kegiatan ${k.judul}">${ic('delete', 'sm err-t')}</button></td></tr>`)}
      </tbody></table></div>` : html`<div class="pad">${kosong('hub', 'Belum ada kegiatan lintas kelas', 'Buat kegiatan, lalu bagi siswa fase itu ke beberapa kelompok dengan guru koordinator.')}</div>`}</div>
      <div class="card mt-12"><div class="card-h"><div><h3>${ic('meeting_room')}Kegiatan per kelas</h3><div class="small muted">Dibuat dan dinilai wali kelas di menu Kokurikuler Kelas. Ditampilkan di sini untuk pemantauan.</div></div></div>
      ${dk.kegiatanKelas.length ? html`<div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th>Kelas</th><th>Kegiatan</th><th>Tema</th><th>Dimensi</th><th class="c">Siswa dinilai</th></tr></thead><tbody>
        ${sortBy(dk.kegiatanKelas, k => String(k.rombel).padStart(4, '0')).map(k => html`<tr><td>${k.rombel}</td><td><b>${k.judul}</b></td><td>${k.tema || '–'}${k.tema && !k.tema_id ? html` <span class="badge warn" title="Teks tema belum ada di Daftar Tema">teks lama</span>` : ''}</td>
          <td class="small">${k.dimensi_ids.map(namaDimensi).join(', ')}</td><td class="c">${k.dinilai}</td></tr>`)}
      </tbody></table></div>` : html`<p class="pad small muted">Belum ada kegiatan per kelas semester ini.</p>`}</div>`;

    const gambarKelompok = () => {
      if (!dk.kegiatan.length) return html`<div class="card pad">${kosong('groups', 'Belum ada kegiatan lintas kelas', 'Buat kegiatan dulu di tab Kegiatan.', html`<button class="btn primary" data-v-ke="kegiatan">${ic('add', 'sm')}Buat kegiatan</button>`)}</div>`;
      const keg = dk.kegiatan.find(k => k.id === kegId) || dk.kegiatan[0];
      kegId = keg.id;
      const kel = dk.kelompok.filter(g => g.kegiatan_id === keg.id);
      const masuk = new Set(kel.flatMap(g => g.anggota_ids));
      const calon = Object.values(dk.siswa || {}).filter(s => s.fase === keg.fase && s.status !== 'keluar' && s.status !== 'pindah');
      const belum = sortBy(calon.filter(s => !masuk.has(s.id)), s => s.rombel + String(s.no_absen).padStart(3, '0'));
      return html`<div class="card ctxbar"><div class="field utama"><label for="pilih-keg">Kegiatan lintas kelas</label><select class="select" id="pilih-keg" data-pilih-keg>${dk.kegiatan.map(k => html`<option value="${k.id}" ${k.id === keg.id ? raw('selected') : ''}>${k.judul} · Fase ${k.fase}</option>`)}</select></div>
        <div class="field"><label>Siswa Fase ${keg.fase}</label><div class="row isi"><span class="badge pri">${masuk.size}/${calon.length} sudah berkelompok</span></div></div><span class="grow"></span>
        <button class="btn primary" data-kel-baru>${ic('group_add', 'sm')}Kelompok baru</button></div>
        ${belum.length && kel.length ? html`<div class="alert warn mt-12">${ic('person_search')}<div><b>${belum.length} siswa Fase ${keg.fase} belum masuk kelompok:</b> ${belum.slice(0, 12).map(s => s.nama + ' (' + s.rombel + ')').join(', ')}${belum.length > 12 ? ', dan ' + (belum.length - 12) + ' lainnya' : ''}. Siswa tanpa kelompok tidak mendapat kegiatan ini di rapor.</div></div>` : ''}
        <div class="grid2 mt-12" style="align-items:start">${kel.length ? kel.map(g => {
          const per = {};
          g.anggota_ids.forEach(a => { const s = dk.siswa[a]; if (s) per[s.rombel] = (per[s.rombel] || 0) + 1; });
          return html`<div class="card"><div class="card-h"><div><h3>${g.nama}</h3><div class="small muted">${ic('person', 'sm')}Koordinator: <b>${g.koordinator || '–'}</b></div></div>
            <div class="row nowrap"><button class="btn sm ghost" data-kel="${g.id}" aria-label="Ubah kelompok ${g.nama}">${ic('edit', 'sm')}</button><button class="btn sm ghost" data-kel-hapus="${g.id}" aria-label="Hapus kelompok ${g.nama}">${ic('delete', 'sm err-t')}</button></div></div>
            <div class="pad small">${g.anggota_ids.length} siswa · ${Object.keys(per).sort().map(r => 'Kelas ' + r + ': ' + per[r]).join(' · ') || 'belum ada anggota'}</div></div>`;
        }) : html`<div class="card pad">${kosong('groups', 'Belum ada kelompok', 'Buat kelompok, pilih guru koordinator, lalu centang siswa dari kelas mana saja di Fase ' + keg.fase + '.')}</div>`}</div>`;
    };

    const gambar = () => {
      if (!dk) return;
      mount(isi, tab === 'tema' ? gambarTema() : tab === 'kegiatan' ? gambarKegiatan() : gambarKelompok());
      const pk = $('[data-pilih-keg]', isi);
      if (pk) pk.onchange = () => { kegId = pk.value; S.ctx.kegLintas = kegId; S.simpanCtx(); gambar(); };
    };
    const pindahTab = v => { tab = v; S.ctx.tabKoku = v; S.simpanCtx(); $$('button[data-v]', seg).forEach(b => b.classList.toggle('on', b.dataset.v === v)); Tab.pasang(seg, isi, v, { kunci: 'koku' }); gambar(); };
    seg.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) pindahTab(b.dataset.v); });

    const formTema = async t => {
      t = t || { aktif: true, dimensi_ids: [], fase: '' };
      const fase = String(t.fase || '').split(/[^ABC]+/).filter(Boolean);
      const v = await modal({ judul: t.id ? 'Ubah tema' : 'Tema baru', lebar: 'wide', isi: html`<div class="col gap-12">
        <div class="field"><label>Nama tema</label><input class="input" name="nama" value="${t.nama || ''}" placeholder="Mis. Gaya Hidup Berkelanjutan"></div>
        <div class="field"><label>Deskripsi (opsional)</label><textarea class="textarea" name="deskripsi" rows="2">${t.deskripsi || ''}</textarea></div>
        <fieldset class="field"><legend>Untuk fase</legend><div class="row wrap gap-12">${FASE_KOKU.map(([f, l]) => html`<label class="check"><input type="checkbox" name="fase" data-multi="1" value="${f}" ${!fase.length || fase.includes(f) ? raw('checked') : ''}>${l}</label>`)}</div></fieldset>
        ${pilihDimensi(t.dimensi_ids)}
        <span class="xs muted">Dimensi di atas hanya saran: otomatis tercentang saat tema dipilih untuk kegiatan baru.</span>
        <label class="check"><input type="checkbox" name="aktif" ${t.aktif !== false ? raw('checked') : ''}>Aktif (muncul di pilihan tema)</label></div>`,
        aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null }, { label: 'Simpan', kelas: 'primary', onClick: bg => {
          const f = nilaiForm(bg);
          if (!f.fase.length) { toast('Centang minimal satu fase.', 'warn'); return false; }
          return API.call('simpanTemaKoku', Object.assign({ id: t.id }, f));
        } }] });
      if (v) { toast('Tema disimpan.', 'ok'); await segarTema(); }
    };
    const formKegiatan = async k => {
      k = k || { fase: 'B', dimensi_ids: [], tema_id: '' };
      const v = await modal({ judul: k.id ? 'Ubah kegiatan lintas kelas' : 'Kegiatan lintas kelas baru', lebar: 'wide', isi: html`<div class="col gap-12">
        <div class="form-grid"><div class="field span2"><label>Nama kegiatan</label><input class="input" name="judul" value="${k.judul || ''}" placeholder="Mis. Festival Pangan Lokal"></div>
          <div class="field"><label>Fase</label><select class="select" name="fase">${FASE_KOKU.map(([f, l]) => html`<option value="${f}" ${k.fase === f ? raw('selected') : ''}>${l}</option>`)}</select></div>
          <div class="field"><label>Tema</label><select class="select" name="tema_id" data-tema-sel>${pilihanTema(k.fase, k.tema_id, k.tema_id ? '' : k.tema)}</select></div></div>
        <div class="field"><label>Deskripsi singkat (opsional)</label><textarea class="textarea" name="deskripsi" rows="2">${k.deskripsi || ''}</textarea></div>
        ${pilihDimensi(k.dimensi_ids)}</div>`,
        onBuka: bg => {
          ikatSaranDimensi(bg);
          $('[name=fase]', bg).onchange = e => { const s = $('[data-tema-sel]', bg), lama = s.value; mount(s, pilihanTema(e.target.value, lama, '')); };
        },
        aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null }, { label: 'Simpan kegiatan', kelas: 'primary', onClick: bg => {
          const f = nilaiForm(bg), opsi = $('[data-tema-sel]', bg).selectedOptions[0];
          if (opsi && opsi.dataset.teks) f.tema = opsi.dataset.teks;
          return API.call('simpanKegiatanLintas', Object.assign({ id: k.id, periode_id: S.periodeId }, f));
        } }] });
      if (v) { toast('Kegiatan disimpan.', 'ok'); kegId = v.id; S.ctx.kegLintas = v.id; S.simpanCtx(); await muat(); }
    };
    const formKelompok = async g => {
      const keg = dk.kegiatan.find(k => k.id === kegId);
      g = g || { nama: 'Kelompok ' + (dk.kelompok.filter(x => x.kegiatan_id === keg.id).length + 1), anggota_ids: [], koordinator_id: '' };
      const lain = {};
      dk.kelompok.filter(x => x.kegiatan_id === keg.id && x.id !== g.id).forEach(x => x.anggota_ids.forEach(a => { lain[a] = x.nama; }));
      const calon = Object.values(dk.siswa || {}).filter(s => s.fase === keg.fase && s.status !== 'keluar' && s.status !== 'pindah');
      const perRb = {};
      calon.forEach(s => (perRb[s.rombel] = perRb[s.rombel] || []).push(s));
      const guru = sortBy(S.boot.pengguna.filter(u => u.aktif !== false && !u.peran.includes('superadmin') && u.peran.some(x => ['guru', 'kepsek', 'operator'].includes(x))), u => u.nama);
      const v = await modal({ judul: (g.id ? 'Ubah ' : 'Buat ') + 'kelompok · ' + keg.judul, lebar: 'wide', isi: html`<div class="col gap-12">
        <div class="form-grid"><div class="field"><label>Nama kelompok</label><input class="input" name="nama" value="${g.nama}"></div>
          <div class="field"><label>Guru koordinator</label><select class="select" name="koordinator_id"><option value="">Pilih guru…</option>${guru.map(u => html`<option value="${u.id}" ${u.id === g.koordinator_id ? raw('selected') : ''}>${u.nama}</option>`)}</select></div></div>
        <div class="row wrap"><b class="small">Anggota (siswa Fase ${keg.fase})</b><span class="grow"></span><span class="badge pri" data-jml>${g.anggota_ids.length} dipilih</span></div>
        <div class="col gap-12" data-calon>${Object.keys(perRb).sort((a, b) => a.localeCompare(b, 'id', { numeric: true })).map(rb => html`<fieldset class="card pad" style="box-shadow:none;border:1px solid var(--line)">
          <legend class="row"><label class="check"><input type="checkbox" data-semua-rb="${rb}">Kelas ${rb}</label></legend>
          <div class="grid2">${sortBy(perRb[rb], s => s.no_absen).map(s => html`<label class="check"><input type="checkbox" value="${s.id}" data-rb="${rb}" ${g.anggota_ids.includes(s.id) ? raw('checked') : ''} ${lain[s.id] ? raw('disabled') : ''}>${s.nama}${lain[s.id] ? html` <span class="xs muted">(${lain[s.id]})</span>` : ''}</label>`)}</div></fieldset>`)}</div></div>`,
        onBuka: bg => {
          const hitung = () => { $('[data-jml]', bg).textContent = $$('[data-calon] input[value]:checked', bg).length + ' dipilih'; };
          bg.addEventListener('change', e => {
            const r = e.target.dataset.semuaRb;
            if (r) $$('input[data-rb="' + r + '"]:not([disabled])', bg).forEach(c => { c.checked = e.target.checked; });
            hitung();
          });
        },
        aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null }, { label: 'Simpan kelompok', kelas: 'primary', onClick: bg => {
          const f = nilaiForm(bg);
          return API.call('simpanKelompokKoku', { id: g.id, kegiatan_id: keg.id, nama: f.nama, koordinator_id: f.koordinator_id,
            anggota_ids: $$('[data-calon] input[value]:checked', bg).map(c => c.value) });
        } }] });
      if (v) { toast('Kelompok disimpan.', 'ok'); await muat(); }
    };

    isi.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      try {
        if (d.temaBaru !== undefined) return formTema(null);
        if (d.tema) return formTema(dk.tema.find(t => t.id === d.tema));
        if (d.temaHapus) {
          const t = dk.tema.find(x => x.id === d.temaHapus);
          if (!await konfirmasi('Hapus tema?', 'Tema "' + t.nama + '" dihapus dari daftar. Tema yang sudah dipakai kegiatan tidak bisa dihapus (nonaktifkan saja).', 'Hapus', 'danger')) return;
          await API.call('hapusTemaKoku', { id: t.id }); toast('Tema dihapus.', 'ok'); return segarTema();
        }
        if (d.kegBaru !== undefined) return formKegiatan(null);
        if (d.keg) return formKegiatan(dk.kegiatan.find(k => k.id === d.keg));
        if (d.kegHapus) {
          const k = dk.kegiatan.find(x => x.id === d.kegHapus);
          if (!await konfirmasi('Hapus kegiatan?', 'Kegiatan "' + k.judul + '", ' + k.jumlah_kelompok + ' kelompoknya, dan semua capaian yang sudah diisi koordinator ikut terhapus.', 'Hapus', 'danger')) return;
          await API.call('hapusKegiatan', { id: k.id }); toast('Kegiatan dihapus.', 'ok'); return muat();
        }
        if (d.keKelompok) { kegId = d.keKelompok; S.ctx.kegLintas = kegId; S.simpanCtx(); return pindahTab('kelompok'); }
        if (d.vKe) return pindahTab(d.vKe);
        if (d.kelBaru !== undefined) return formKelompok(null);
        if (d.kel) return formKelompok(dk.kelompok.find(g => g.id === d.kel));
        if (d.kelHapus) {
          const g = dk.kelompok.find(x => x.id === d.kelHapus);
          if (!await konfirmasi('Hapus kelompok?', 'Kelompok "' + g.nama + '" dihapus. Siswanya tidak lagi mendapat kegiatan ini di rapor sampai dimasukkan ke kelompok lain.', 'Hapus', 'danger')) return;
          await API.call('hapusKelompokKoku', { id: g.id }); toast('Kelompok dihapus.', 'ok'); return muat();
        }
      } catch (ex) { toast(ex.message, 'err'); }
    });
    await muat();
  }
});

/* ============================================================
   NILAI KOKURIKULER KELOMPOK (guru koordinator)
   ============================================================ */
route('/koku-kelompok', {
  judul: 'Nilai Kokurikuler Kelompok', shell: true, auth: 'staf',
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    mount(view, html`${kepalaHalaman('Koordinator kelompok · Kokurikuler', 'Nilai Kokurikuler Kelompok', 'Isi capaian tiap siswa di kelompok yang Anda koordinasikan. Narasi rapor tersusun otomatis dan tampil di rapor kelas masing-masing siswa.')}
      <div data-isi>${skeleton(6)}</div>`);
    const isi = $('[data-isi]', view);
    let kk = null, kelId = S.ctx.kelKoku || '';
    const arg = () => ({ periode_id: S.periodeId, kelompok_id: kelId });
    const kirim = (keg, a, d, v) => {
      if (d === '_catatan') { if (v) keg.catatan[a] = v; else delete keg.catatan[a]; }
      else { keg.nilai[a] = keg.nilai[a] || {}; if (v) keg.nilai[a][d] = v; else delete keg.nilai[a][d]; }
      Simpan.tambah('koku|' + keg.id, 'simpanNilaiKoku', { kegiatan_id: keg.id }, [[a + '|' + d, { a, d, v }]], { onError: () => { API.invalidate('kokuKelompok'); muat(); } });
    };
    const narasi = () => {
      const el = $('[data-narasi]', isi); if (!el || !kk.kelompok) return;
      const g = kk.kelompok;
      mount(el, html`${g.anggota.slice(0, 4).map(a => html`<div><b>${a.nama}:</b> ${narasiKokuTeks(g.kegiatan, a) || html`<span class="muted">belum diisi</span>`}</div>`)}
        ${g.anggota.length > 4 ? html`<div class="muted xs">…dan ${g.anggota.length - 4} siswa lain.</div>` : ''}`);
    };
    const gambar = () => {
      if (!kk.daftar.length) {
        return mount(isi, kosong('groups', 'Anda belum menjadi koordinator kelompok', 'Operator menetapkan guru koordinator di menu Data Kokurikuler → Kelompok.'));
      }
      const g = kk.kelompok, keg = g.kegiatan;
      kelId = g.id;
      const kunciSemua = !g.bisaTulis;
      mount(isi, html`<div class="card ctxbar"><div class="field utama"><label for="pilih-kel">Kelompok</label><select class="select" id="pilih-kel" data-pilih-kel>${kk.daftar.map(x => html`<option value="${x.id}" ${x.id === g.id ? raw('selected') : ''}>${x.nama} · ${x.kegiatan} (${x.dinilai}/${x.jumlah})</option>`)}</select></div>
        <div class="field"><label>Koordinator</label><div class="row isi"><span class="badge pri">${ic('person', 'sm')}${g.koordinator || '–'}</span></div></div></div>
        ${kunciSemua ? html`<div class="alert warn mt-12">${ic('lock')}<div>Mode lihat saja: hanya koordinator kelompok ini atau operator yang bisa mengisi.</div></div>` : ''}
        ${g.anggota.some(a => a.terkunci) ? html`<div class="alert info mt-12">${ic('lock')}<div>Siswa dari kelas yang rapornya sudah diajukan atau dikunci tidak bisa diubah.</div></div>` : ''}
        <div class="card mt-12"><div class="card-h"><div><h3>${keg.judul}</h3><div class="small muted">Fase ${keg.fase} · Tema: ${keg.tema || '–'} · ${keg.dimensi_ids.map(namaDimensi).join(', ')}</div></div></div>
          ${keg.deskripsi ? html`<p class="pad small" style="padding-top:0">${keg.deskripsi}</p>` : ''}
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="c">No</th><th>Nama</th><th>Kelas</th>${keg.dimensi_ids.map(d => html`<th style="min-width:150px">${namaDimensi(d)}
            ${!kunciSemua ? html`<select class="select mini" data-isisemua="${d}" aria-label="Isi semua ${namaDimensi(d)}"><option value="">Isi semua…</option>${labelKoku().map(c => html`<option>${c}</option>`)}</select>` : ''}</th>`)}
            <th style="min-width:240px">Catatan proses</th></tr></thead>
            <tbody>${g.anggota.map((a, i) => { const dis = kunciSemua || a.terkunci ? raw('disabled') : ''; return html`<tr data-aid="${a.id}"><td class="c muted">${i + 1}</td><td><b>${a.nama}</b></td><td>${a.rombel}</td>
              ${keg.dimensi_ids.map(d => { const v = ((keg.nilai || {})[a.id] || {})[d] || ''; return html`<td><select class="select" data-d="${d}" aria-label="${namaDimensi(d)} ${a.nama}" ${dis}><option value="">–</option>${labelKoku().map(c => html`<option ${v === c ? raw('selected') : ''}>${c}</option>`)}</select></td>`; })}
              <td><input class="input" data-d="_catatan" aria-label="Catatan ${a.nama}" value="${(keg.catatan || {})[a.id] || ''}" placeholder="Mis. Aktif berbagi tugas" ${dis}></td></tr>`; })}</tbody></table></div></div>
        <div class="card pad mt-12"><h3 class="row">${ic('auto_stories')}Pratinjau narasi rapor</h3><div class="col mt-12 small" data-narasi></div></div>`);
      $('[data-pilih-kel]', isi).onchange = e => { kelId = e.target.value; S.ctx.kelKoku = kelId; S.simpanCtx(); muat(); };
      narasi();
    };
    isi.addEventListener('change', e => {
      if (!kk || !kk.kelompok) return;
      const g = kk.kelompok, keg = g.kegiatan;
      if (e.target.dataset.isisemua) {
        const d = e.target.dataset.isisemua, v = e.target.value;
        if (!v) return;
        g.anggota.filter(a => !a.terkunci).forEach(a => { if (!((keg.nilai[a.id] || {})[d])) kirim(keg, a.id, d, v); });
        gambar(); toast('Sel kosong pada dimensi ini diisi "' + v + '".', 'ok'); return;
      }
      const d = e.target.dataset.d; if (!d) return;
      kirim(keg, e.target.closest('[data-aid]').dataset.aid, d, e.target.value.trim());
      narasi();
    });
    const muat = async () => {
      // isian langsung diubah di objek ini, jadi salinan < 30 detik (mis. diambil lebih dulu saat menu disentuh) sudah memuat isian terakhir
      try { kk = API.segar('kokuKelompok', arg(), 30000) || await API.call('kokuKelompok', arg()); }
      catch (ex) { if (p.alive()) mount(isi, html`<div class="alert err">${ic('error')}<div>${ex.message}</div></div>`); return; }
      if (!p.alive()) return;
      if (kk.kelompok) Simpan.pending('koku|' + kk.kelompok.kegiatan.id).forEach(c => {
        const k = kk.kelompok.kegiatan;
        if (c.d === '_catatan') k.catatan[c.a] = c.v; else { k.nilai[c.a] = k.nilai[c.a] || {}; k.nilai[c.a][c.d] = c.v; }
      });
      gambar();
    };
    await muat();
  }
});

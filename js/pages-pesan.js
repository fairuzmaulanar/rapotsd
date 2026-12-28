/* ============================================================
   RaporKilat SD — v1.14.0 KOMUNIKASI:
   - #/pesan  : tulis blast WhatsApp/email (bertahap, jeda acak, opt-out),
                riwayat blast, antrean pesan (operator & kepala sekolah).
   - #/kontak : CRM kontak orang tua, guru & kontak lain: tag, catatan,
                berhenti menerima pesan (opt-out), riwayat interaksi,
                cek nomor terdaftar WhatsApp, gabung kontak ganda.
   Guru hanya menjangkau orang tua siswa di kelas yang ia ajar/walikan.
   ============================================================ */
'use strict';

const VAR_PESAN = [['{nama}', 'nama penerima'], ['{nama_siswa}', 'nama siswa'], ['{panggilan}', 'nama panggilan'], ['{kelas}', 'kelas'], ['{sekolah}', 'nama sekolah'], ['{link}', 'tautan portal ortu'], ['{pengirim}', 'nama Anda']];
const LABEL_SASARAN = { ortu: 'Orang tua siswa', staf: 'Guru & staf', kontak: 'Kontak CRM (segmen/tag)' };
const BADGE_STATUS_PESAN = { Antri: '', Kirim: 'info', Terkirim: 'ok', Gagal: 'err', Batal: '', Demo: 'warn', Berjalan: 'info', Selesai: 'ok', Dihentikan: 'err' };
const tglJam = s => s ? tglID(s) + ' ' + jamID(s) : '–';
function contohPesan(teks, c) {
  const v = { nama: c ? c.nama : 'Bapak/Ibu Siti', nama_siswa: c && c.siswa ? c.siswa : 'Ahmad', panggilan: c && c.siswa ? c.siswa.split(' ')[0] : 'Ahmad', kelas: c && c.kelas ? c.kelas : '4A',
    sekolah: S.pengaturan.nama_sekolah || 'Sekolah', link: (S.pengaturan.url_aplikasi || location.origin + location.pathname).replace(/#.*$/, '') + '#/ortu', pengirim: S.user.nama };
  return String(teks || '').replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
}

route('/pesan', {
  judul: 'Pesan & Blast WA', shell: true, auth: 'staf',
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    mount(view, html`${kepalaHalaman('Komunikasi', 'Pesan & Blast WhatsApp', 'Kirim pengumuman ke banyak orang tua sekaligus. Pesan dikirim bertahap agar nomor sekolah aman dari blokir WhatsApp.')}<div data-isi>${skeleton(4)}</div>`);
    const isi = $('[data-isi]', view);
    const info = await API.ambil('pesanInfo', {}, { ttl: 60000 }, x => Object.assign(info, x));   // pembaruan tidak menggambar ulang, agar pesan yang sedang ditulis aman
    if (!p.alive()) return;
    if (!info.blast) { mount(isi, kosong('block', 'Kirim pesan massal dimatikan', 'Superadmin sekolah mematikan fitur blast untuk peran Anda. Anda tetap bisa melihat kontak orang tua di menu Kontak.', html`<a class="btn primary" href="#/kontak">${ic('contacts', 'sm')}Buka Kontak</a>`)); return; }
    let tab = S.ctx.tabPesan || 'tulis';
    const f = { judul: '', kanal: 'WA', jenis: 'ortu', rombel: [], peran: ['guru'], segmen: '', tag: '', terdaftar: false, pesan: '', batch: 20, jeda: '3-8' };
    let pratinjau = null, timer = null;
    const tabs = [['tulis', 'Tulis blast'], ['riwayat', 'Riwayat blast'], ...(info.riwayat ? [['antrean', 'Antrean pesan']] : [])];
    const kanalNyala = k => info.demo || (k === 'WA' ? info.wa : info.email);
    const kepala = () => html`${info.demo ? html`<div class="alert warn mb-12">${ic('science')}<div><b>Mode demo:</b> pesan hanya dicatat dengan status "Demo" dan tidak pernah benar-benar dikirim.</div></div>` : ''}
      <div class="row wrap gap-8 mb-12"><span class="badge ${info.wa ? 'ok' : ''}">${ic('chat', 'sm')}WhatsApp ${info.wa ? 'aktif' : 'belum aktif'}</span>
        <span class="badge ${info.email ? 'ok' : ''}">${ic('mail', 'sm')}Email ${info.email ? 'aktif' : 'mati'}</span>
        ${!info.wa && !info.demo ? html`<span class="xs muted">WhatsApp aktif setelah superadmin memasang token Fonnte dan operator menyalakan notifikasi WhatsApp.</span>` : ''}</div>
      <div class="seg mb-12" data-tab>${tabs.map(([v, l]) => html`<button class="${tab === v ? 'on' : ''}" data-v="${v}">${l}</button>`)}</div><div data-isi-pesan></div>`;
    mount(isi, kepala());
    Tab.pasang($('[data-tab]', isi), $('[data-isi-pesan]', isi), tab, { kunci: 'pesan', label: 'Bagian halaman pesan' });
    const panel = () => $('[data-isi-pesan]', isi);
    $('[data-tab]', isi).addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; tab = b.dataset.v; S.ctx.tabPesan = tab; S.simpanCtx(); $$('[data-tab] button', isi).forEach(x => x.classList.toggle('on', x === b)); tampil(); });

    function tampil() {
      clearTimeout(timer);
      if (tab === 'tulis') return tulis();
      if (tab === 'riwayat') return riwayat();
      return antrean();
    }

    /* ---------- Tulis ---------- */
    function tulis() {
      const rombel = sortBy(info.rombel, r => Number(r.tingkat) * 100 + r.nama.charCodeAt(1));
      mount(panel(), html`<div class="grid2" style="align-items:start"><form class="card" data-blast novalidate><div class="card-h"><h3>${ic('edit_note')}Pesan baru</h3></div>
        <div class="pad col gap-12">
          <div class="field"><label for="bj">Judul (hanya terlihat di riwayat)</label><input class="input" id="bj" name="judul" maxlength="120" value="${f.judul}" placeholder="mis. Undangan pembagian rapor"></div>
          <div class="field"><label>Kirim lewat</label><div class="seg" data-kanal>${['WA', 'EMAIL'].map(k => html`<button type="button" class="${f.kanal === k ? 'on' : ''}" data-v="${k}" ${kanalNyala(k) ? '' : raw('disabled')}>${k === 'WA' ? 'WhatsApp' : 'Email'}</button>`)}</div></div>
          <div class="field"><label for="bs">Kepada</label><select class="select" id="bs" name="jenis">${info.sasaran.map(j => html`<option value="${j}" ${f.jenis === j ? raw('selected') : ''}>${LABEL_SASARAN[j]}</option>`)}</select></div>
          <div data-sasaran></div>
          ${f.kanal === 'WA' ? html`<label class="check small"><input type="checkbox" name="terdaftar" ${f.terdaftar ? raw('checked') : ''}>Lewati nomor yang tercatat <b>tidak terdaftar</b> di WhatsApp</label>` : ''}
          <div class="field"><label for="bp">Isi pesan</label><textarea class="textarea" id="bp" name="pesan" rows="7" maxlength="2000" placeholder="Yth. Bapak/Ibu {nama}, …">${f.pesan}</textarea>
            <div class="row wrap gap-4 mt-4">${VAR_PESAN.filter(([v]) => f.jenis === 'ortu' || !/siswa|panggilan|kelas/.test(v)).map(([v, l]) => html`<button type="button" class="btn sm ghost" data-var="${v}" title="Sisipkan ${l}">${v}</button>`)}</div>
            <span class="xs muted" data-hitung>${f.pesan.length}/2000 karakter · *teks* = tebal di WhatsApp</span></div>
          <div class="form-grid">
            <div class="field"><label>Pesan per menit</label><div class="seg" data-batch>${info.ukuranBatch.map(n => html`<button type="button" class="${f.batch === n ? 'on' : ''}" data-v="${n}">${n}</button>`)}</div></div>
            <div class="field"><label for="bjd">Jeda antarpesan</label><select class="select" id="bjd" name="jeda">${info.jeda.map(j => html`<option value="${j}" ${f.jeda === j ? raw('selected') : ''}>${j} detik (acak)</option>`)}</select></div></div>
          <p class="xs muted" style="margin:0">Makin kecil & makin lambat makin aman dari blokir WhatsApp. Kontak yang memilih <b>berhenti menerima pesan</b> otomatis dilewati. Satu nomor hanya menerima satu pesan (kakak-adik digabung).</p>
          <div class="row wrap gap-8"><button class="btn ghost" type="button" data-pratinjau>${ic('visibility', 'sm')}Lihat penerima</button>
            <button class="btn primary" type="submit" ${pratinjau && pratinjau.total ? '' : raw('disabled')}>${ic('send', 'sm')}${pratinjau ? 'Kirim ke ' + pratinjau.total + ' penerima' : 'Kirim'}</button></div></div></form>
        <div class="col gap-16"><div class="card"><div class="card-h"><h3>${ic('smartphone')}Contoh pesan</h3></div><div class="pad"><div class="wa-bubble" data-contoh>${contohPesan(f.pesan || 'Isi pesan akan tampil di sini.', pratinjau && pratinjau.contoh[0])}</div></div></div>
          <div data-hasil>${hasilPratinjau()}</div></div></div>`);
      const form = $('[data-blast]', panel());
      sasaran();
      const segarkan = () => { const v = $('#bp', form).value; f.pesan = v; $('[data-hitung]', form).textContent = v.length + '/2000 karakter · *teks* = tebal di WhatsApp'; $('[data-contoh]', panel()).textContent = contohPesan(v || 'Isi pesan akan tampil di sini.', pratinjau && pratinjau.contoh[0]); };
      form.addEventListener('input', e => {
        if (e.target.name === 'judul') f.judul = e.target.value;
        if (e.target.name === 'pesan') segarkan();
      });
      form.addEventListener('change', e => {
        const n = e.target.name;
        if (n === 'jenis') { f.jenis = e.target.value; batal(); tulis(); }
        if (n === 'jeda') f.jeda = e.target.value;
        if (n === 'terdaftar') { f.terdaftar = e.target.checked; batal(); }
        if (n === 'segmen') { f.segmen = e.target.value; batal(); }
        if (n === 'tag') { f.tag = e.target.value; batal(); }
        if (e.target.dataset.rb !== undefined) { f.rombel = $$('[data-rb]:checked', form).map(c => c.value); batal(); }
        if (e.target.dataset.pr !== undefined) { f.peran = $$('[data-pr]:checked', form).map(c => c.value); batal(); }
      });
      form.addEventListener('click', e => {
        const v = e.target.closest('[data-var]');
        if (v) { const ta = $('#bp', form), a = ta.selectionStart || ta.value.length; ta.setRangeText(v.dataset.var, a, ta.selectionEnd || a, 'end'); ta.focus(); segarkan(); }
        const k = e.target.closest('[data-kanal] [data-v]');
        if (k && !k.disabled) { f.kanal = k.dataset.v; batal(); tulis(); }
        const bt = e.target.closest('[data-batch] [data-v]');
        if (bt) { f.batch = Number(bt.dataset.v); $$('[data-batch] button', form).forEach(x => x.classList.toggle('on', x === bt)); }
        if (e.target.closest('[data-pratinjau]')) lihat(e.target.closest('[data-pratinjau]'));
      });
      form.onsubmit = async e => { e.preventDefault(); kirim($('button[type=submit]', form)); };
      function sasaran() {
        const el = $('[data-sasaran]', form);
        if (f.jenis === 'ortu') mount(el, html`<fieldset class="field"><legend class="small bold">Kelas ${rombel.length > 1 ? html`<span class="xs muted">(kosong = semua kelas ${S.peran('operator') || S.peran('kepsek') ? '' : 'Anda'})</span>` : ''}</legend>
          <div class="row wrap gap-8">${rombel.map(r => html`<label class="check pill"><input type="checkbox" data-rb value="${r.id}" ${f.rombel.includes(r.id) ? raw('checked') : ''}>${r.nama}</label>`)}</div></fieldset>`);
        else if (f.jenis === 'staf') mount(el, html`<fieldset class="field"><legend class="small bold">Peran</legend><div class="row wrap gap-8">${[['guru', 'Guru'], ['kepsek', 'Kepala sekolah'], ['operator', 'Operator']].map(([v, l]) => html`<label class="check pill"><input type="checkbox" data-pr value="${v}" ${f.peran.includes(v) ? raw('checked') : ''}>${l}</label>`)}</div></fieldset>`);
        else mount(el, html`<div class="form-grid"><div class="field"><label for="bsg">Segmen</label><select class="select" id="bsg" name="segmen"><option value="">Semua segmen</option>${info.segmen.map(s => html`<option ${f.segmen === s ? raw('selected') : ''}>${s}</option>`)}</select></div>
          <div class="field"><label for="btg">Tag</label><select class="select" id="btg" name="tag"><option value="">Semua tag</option>${info.tag.map(s => html`<option ${f.tag === s ? raw('selected') : ''}>${s}</option>`)}</select></div></div>`);
      }
    }
    const dataSasaran = () => ({ jenis: f.jenis, rombel_ids: f.rombel, peran: f.peran, segmen: f.segmen, tag: f.tag, hanya_terdaftar: f.terdaftar });
    function batal() {
      pratinjau = null;
      const h = $('[data-hasil]', panel()); if (h) mount(h, hasilPratinjau());
      const s = $('[data-blast] button[type=submit]', panel()); if (s) { s.disabled = true; mount(s, html`${ic('send', 'sm')}Kirim`); }
    }
    function hasilPratinjau() {
      if (!pratinjau) return html`<div class="card pad small muted">${ic('info', 'sm')} Tekan <b>Lihat penerima</b> untuk menghitung penerima sebelum mengirim.</div>`;
      const d = pratinjau.dilewati;
      return html`<div class="card"><div class="card-h"><h3>${ic('group')}${pratinjau.total} penerima</h3></div><div class="pad col gap-8">
        ${d.optout || d.tanpaKontak || d.tidakTerdaftar ? html`<div class="xs muted">Dilewati: ${[d.tanpaKontak ? d.tanpaKontak + ' tanpa nomor/email' : '', d.optout ? d.optout + ' berhenti menerima pesan' : '', d.tidakTerdaftar ? d.tidakTerdaftar + ' tidak terdaftar WA' : ''].filter(Boolean).join(' · ')}</div>` : ''}
        <ul class="list-ringkas">${pratinjau.contoh.map(c => html`<li><b>${c.nama}</b> <span class="mono xs muted">${c.tujuan}</span>${c.siswa ? html`<div class="xs muted">${c.siswa}${c.kelas ? ' · ' + c.kelas : ''}</div>` : ''}</li>`)}</ul>
        ${pratinjau.total > pratinjau.contoh.length ? html`<div class="xs muted">… dan ${pratinjau.total - pratinjau.contoh.length} lainnya.</div>` : ''}
        <div class="xs muted">Perkiraan selesai ± ${Math.max(1, Math.ceil(pratinjau.total / f.batch))} menit.</div></div></div>`;
    }
    async function lihat(btn) {
      btn.classList.add('busy');
      try {
        pratinjau = await API.call('blastSasaran', { kanal: f.kanal, sasaran: dataSasaran() });
        mount($('[data-hasil]', panel()), hasilPratinjau());
        const s = $('[data-blast] button[type=submit]', panel());
        s.disabled = !pratinjau.total; mount(s, html`${ic('send', 'sm')}Kirim ke ${pratinjau.total} penerima`);
        $('[data-contoh]', panel()).textContent = contohPesan(f.pesan || 'Isi pesan akan tampil di sini.', pratinjau.contoh[0]);
      } catch (ex) { toast(ex.message, 'err'); } finally { btn.classList.remove('busy'); }
    }
    async function kirim(btn) {
      const form = $('[data-blast]', panel());
      f.judul = $('#bj', form).value.trim(); f.pesan = $('#bp', form).value.trim();
      if (!f.judul) return galatForm(form, 'Judul wajib diisi.', [$('#bj', form)]);
      if (f.pesan.length < 5) return galatForm(form, 'Isi pesan terlalu pendek.', [$('#bp', form)]);
      if (!pratinjau) return;
      if (!await konfirmasi('Kirim ke ' + pratinjau.total + ' penerima?', html`Pesan <b>${f.judul}</b> dikirim lewat ${f.kanal === 'WA' ? 'WhatsApp' : 'email'} secara bertahap (${f.batch} pesan per menit). Anda bisa menghentikannya di tab Riwayat.`, 'Kirim sekarang')) return;
      btn.classList.add('busy');
      try {
        const r = await API.call('buatBlast', { judul: f.judul, pesan: f.pesan, kanal: f.kanal, ukuran_batch: f.batch, jeda: f.jeda, sasaran: dataSasaran() });
        toast(r.demo ? 'Mode demo: ' + r.blast.total + ' pesan dicatat, tidak dikirim.' : r.blast.total + ' pesan masuk antrean. Perkiraan selesai ± ' + r.perkiraanMenit + ' menit.', 'ok');
        f.judul = ''; f.pesan = ''; pratinjau = null;
        tab = 'riwayat'; S.ctx.tabPesan = tab; S.simpanCtx();
        $$('[data-tab] button', isi).forEach(x => x.classList.toggle('on', x.dataset.v === 'riwayat'));
        Tab.pasang($('[data-tab]', isi), panel(), tab, { kunci: 'pesan' });
        tampil();
      } catch (ex) { toast(ex.message, 'err'); } finally { btn.classList.remove('busy'); }
    }

    /* ---------- Riwayat blast ---------- */
    async function riwayat() {
      mount(panel(), skeleton(3));
      let ada = false;
      try { await API.swr('daftarBlast', {}, d => { ada = true; gambarRiwayat(d); }, { ttl: 3000, ketat: true }); }
      catch (ex) { if (!ada && p.alive() && tab === 'riwayat') mount(panel(), kosong('error', 'Gagal memuat riwayat', ex.message)); }
    }
    function gambarRiwayat(daftar) {
      if (!p.alive() || tab !== 'riwayat') return;
      clearTimeout(timer);
      if (!daftar.length) { mount(panel(), kosong('campaign', 'Belum ada blast', 'Pesan massal yang Anda kirim akan tampil di sini beserta jumlah terkirim.')); return; }
      mount(panel(), html`<div class="row between wrap gap-8 mb-12"><span class="small muted">${daftar.length} blast terakhir${S.peran('operator') || S.peran('kepsek') ? ' (semua pengirim)' : ''}</span>
        <button class="btn sm ghost" type="button" data-muat>${ic('refresh', 'sm')}Muat ulang</button></div>
        <div class="col gap-12">${daftar.map(b => { const persen = b.total ? Math.round((Number(b.terkirim) + Number(b.gagal)) / b.total * 100) : 0;
          return html`<div class="card pad col gap-8"><div class="row between wrap gap-8"><b>${b.judul}</b><span class="badge ${BADGE_STATUS_PESAN[b.status] || ''}">${b.status}</span></div>
            <div class="xs muted">${b.kanal === 'WA' ? 'WhatsApp' : 'Email'} · ${LABEL_SASARAN[b.sasaran.jenis] || ''}${b.kelas.length ? ' ' + b.kelas.join(', ') : ''} · ${b.dibuat_nama} · ${tglJam(b.dibuat_at)}</div>
            <div class="row gap-8"><div class="bar grow ${b.gagal > 0 ? 'warn' : 'ok'}"><i style="width:${persen}%"></i></div><span class="small bold nowrap">${b.terkirim}/${b.total}</span></div>
            ${Number(b.gagal) ? html`<div class="xs err-t">${b.gagal} gagal dikirim</div>` : ''}
            <details class="small"><summary>Isi pesan</summary><div class="wa-bubble mt-8">${b.pesan}</div></details>
            ${b.bisaHenti ? html`<div><button class="btn sm ghost" type="button" data-henti="${b.id}">${ic('stop_circle', 'sm')}Hentikan</button></div>` : ''}</div>`; })}</div>`);
      $('[data-muat]', panel()).onclick = () => { API.invalidate('daftarBlast'); riwayat(); };
      panel().onclick = async e => {
        const h = e.target.closest('[data-henti]');
        if (!h) return;
        if (!await konfirmasi('Hentikan blast?', 'Pesan yang belum terkirim dibatalkan. Yang sudah terkirim tidak bisa ditarik.', 'Hentikan', 'danger')) return;
        try { await API.call('hentikanBlast', { id: h.dataset.henti }); toast('Blast dihentikan.', 'ok'); riwayat(); } catch (ex) { toast(ex.message, 'err'); }
      };
      if (daftar.some(b => b.status === 'Berjalan')) timer = setTimeout(() => { if (p.alive() && tab === 'riwayat') riwayat(); }, 20000);
    }

    /* ---------- Antrean ---------- */
    async function antrean(status = '') {
      mount(panel(), skeleton(3));
      statusAntrean = status;
      let ada = false;
      try { await API.swr('riwayatPesan', { status }, d => { ada = true; gambarAntrean(d, status); }, { ttl: 3000, ketat: true }); }
      catch (ex) { if (!ada && p.alive() && tab === 'antrean') mount(panel(), kosong('error', 'Gagal memuat antrean', ex.message)); }
    }
    let statusAntrean = '';
    function gambarAntrean(r, status) {
      if (!p.alive() || tab !== 'antrean' || status !== statusAntrean) return;
      const h = r.hitung || {};
      mount(panel(), html`<div class="row wrap gap-8 mb-12" data-st>${['', 'Antri', 'Terkirim', 'Gagal', 'Batal', 'Demo'].map(s => html`<button type="button" class="btn sm ${status === s ? 'primary' : 'ghost'}" data-v="${s}">${s || 'Semua'}${s && h[s] ? ' (' + h[s] + ')' : ''}</button>`)}
        <span class="grow"></span>${S.peran('operator') && !info.demo ? html`<button class="btn sm ghost" type="button" data-proses>${ic('bolt', 'sm')}Proses sekarang</button>` : ''}</div>
        ${r.baris.length ? html`<div class="card"><div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th>Penerima</th><th>Kanal</th><th>Pesan</th><th>Status</th><th>Waktu</th></tr></thead>
          <tbody>${r.baris.map(x => html`<tr><td><b class="small">${x.nama || '–'}</b><div class="xs mono muted">${x.tujuan}</div></td><td class="small">${x.kanal === 'WA' ? 'WhatsApp' : 'Email'}</td>
            <td class="small">${x.ringkas}<div class="xs muted">${x.event === 'BLAST' ? 'Blast' : x.event} · ${x.oleh || ''}</div></td>
            <td><span class="badge ${BADGE_STATUS_PESAN[x.status] || ''}">${x.status}</span>${x.status === 'Gagal' ? html`<div class="xs err-t">${x.respon}</div>` : ''}</td>
            <td class="xs muted nowrap">${tglJam(x.dikirim_at || x.dibuat_at)}</td></tr>`)}</tbody></table></div></div>` : kosong('outbox', 'Antrean kosong', 'Belum ada pesan dengan status ini.')}`);
      $('[data-st]', panel()).onclick = async e => {
        const b = e.target.closest('[data-v]');
        if (b) return antrean(b.dataset.v);
        const pr = e.target.closest('[data-proses]');
        if (pr) { pr.classList.add('busy'); try { const x = await API.call('prosesAntrian', {}); toast((x.dikirim || 0) + ' terkirim, ' + (x.gagal || 0) + ' gagal.', 'ok'); antrean(status); } catch (ex) { toast(ex.message, 'err'); } finally { pr.classList.remove('busy'); } }
      };
    }
    tampil();
  }
});

/* ============================================================
   KONTAK & CRM
   ============================================================ */
route('/kontak', {
  judul: 'Kontak & CRM', shell: true, auth: 'staf',
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    const ps = (S.boot && S.boot.pesan) || {};
    const ops = S.peran('operator'), bisaSinkron = ops || S.peran('kepsek');
    mount(view, html`${kepalaHalaman('Komunikasi', ps.crmSemua ? 'Kontak & CRM' : 'Kontak Orang Tua', ps.crmSemua ? 'Kontak orang tua, guru & staf, dan kontak lain. Data orang tua & guru diambil otomatis dari Data Siswa dan Pengguna.' : 'Kontak orang tua siswa di kelas yang Anda ajar. Catat interaksi dan tandai orang tua yang tidak ingin menerima pesan massal.')}<div data-isi>${skeleton(5)}</div>`);
    const isi = $('[data-isi]', view);
    let data = null, cari = '', segmen = '', saring = 'semua', batas = 100;
    async function muat() {
      try { await API.swr('crmDaftar', {}, d => { if (!p.alive()) return; data = d; jagaKetikan(isi, gambar); }, { ttl: 15000, ketat: true }); }
      catch (ex) { if (p.alive() && !data) mount(isi, kosong('error', 'Gagal memuat kontak', ex.message)); else if (p.alive()) toast(ex.message, 'err'); }
    }
    const cocok = k => (!cari || (k.nama + ' ' + k.info + ' ' + k.no_wa + ' ' + k.email + ' ' + k.tag).toLowerCase().includes(cari)) && (!segmen || k.segmen === segmen)
      && (saring === 'semua' || (saring === 'terdaftar' && k.status_wa === 'Terdaftar') || (saring === 'tidak' && k.status_wa === 'Tidak Terdaftar')
        || (saring === 'belum' && k.no_wa && !k.status_wa) || (saring === 'optout' && k.opt_out) || (saring === 'duplikat' && k.duplikat) || (saring === 'kosong' && !k.no_wa && !k.email));
    function gambar() {
      const semua = data.kontak, tampil = semua.filter(cocok);
      const seg = [...new Set(semua.map(k => k.segmen).filter(Boolean))].sort();
      const n = f => semua.filter(k => { const s = saring; saring = f; const r = cocok(k); saring = s; return r; }).length;
      mount(isi, html`<div class="card toolbar mb-12"><input class="input" style="max-width:260px" type="search" placeholder="Cari nama, siswa, nomor, tag" data-cari value="${cari}" aria-label="Cari kontak">
        ${seg.length > 1 ? html`<select class="select" style="max-width:180px" data-segmen aria-label="Segmen"><option value="">Semua segmen</option>${seg.map(s => html`<option ${segmen === s ? raw('selected') : ''}>${s}</option>`)}</select>` : ''}
        <span class="grow"></span>
        ${bisaSinkron ? html`<button class="btn sm ghost" type="button" data-sinkron title="Ambil ulang dari Data Siswa & Pengguna">${ic('sync', 'sm')}Sinkronkan</button>
          <button class="btn sm ghost" type="button" data-cek-wa title="Cek 50 nomor yang belum dicek">${ic('verified_user', 'sm')}Cek nomor WA</button>` : ''}
        ${ops ? html`<button class="btn sm primary" type="button" data-baru>${ic('person_add', 'sm')}Tambah kontak</button>` : ''}</div>
        <div class="row wrap gap-8 mb-12" data-saring>${[['semua', 'Semua'], ['terdaftar', 'WA terdaftar'], ['tidak', 'Tidak terdaftar'], ['belum', 'Belum dicek'], ['optout', 'Berhenti menerima'], ['duplikat', 'Nomor ganda'], ['kosong', 'Tanpa nomor']]
          .map(([v, l]) => html`<button type="button" class="btn sm ${saring === v ? 'primary' : 'ghost'}" data-v="${v}">${l} (${n(v)})</button>`)}</div>
        ${data.sinkronAt ? html`<div class="xs muted mb-8">Disinkronkan ${tglJam(data.sinkronAt)} · ${tampil.length} dari ${semua.length} kontak</div>` : ''}
        ${tampil.length ? html`<div class="card"><div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Segmen & tag</th><th>Pesan</th><th></th></tr></thead>
          <tbody>${tampil.slice(0, batas).map(k => html`<tr><td><b>${k.nama}</b>${k.opt_out ? html` <span class="badge err" title="Tidak dikirimi blast">Berhenti</span>` : ''}<div class="xs muted">${k.info || k.email || ''}</div></td>
            <td class="small">${k.no_wa ? html`<span class="mono">${k.no_wa}</span> ${k.status_wa ? html`<span class="badge ${k.status_wa === 'Terdaftar' ? 'ok' : 'err'}">${k.status_wa === 'Terdaftar' ? 'WA' : 'Bukan WA'}</span>` : ''}${k.duplikat ? html`<div class="xs warn-t">dipakai ${k.duplikat} kontak</div>` : ''}` : html`<span class="muted">–</span>`}</td>
            <td class="small">${k.segmen}${k.tag ? html`<div>${k.tag.split(',').map(t => html`<span class="pill xs">${t.trim()}</span> `)}</div>` : ''}</td>
            <td class="small">${Number(k.jumlah_pesan) || 0}×${k.terakhir_dihubungi ? html`<div class="xs muted">${tglID(k.terakhir_dihubungi)}</div>` : ''}</td>
            <td class="right"><button class="btn sm ghost" type="button" data-detail="${k.id}" aria-label="Detail ${k.nama}">${ic('open_in_new', 'sm')}Detail</button></td></tr>`)}</tbody></table></div></div>
          ${tampil.length > batas ? html`<div class="row mt-12"><button class="btn ghost" type="button" data-lagi>Tampilkan ${Math.min(100, tampil.length - batas)} lagi</button></div>` : ''}`
        : kosong('contacts', 'Tidak ada kontak', semua.length ? 'Tidak ada kontak yang cocok dengan pencarian/saringan.' : 'Kontak orang tua muncul otomatis dari nomor HP orang tua di Data Siswa.')}`);
    }
    isi.addEventListener('input', debounce(e => { if (e.target.matches('[data-cari]')) { cari = e.target.value.trim().toLowerCase(); batas = 100; gambar(); const c = $('[data-cari]', isi); c.focus(); c.setSelectionRange(c.value.length, c.value.length); } }, 250));
    isi.addEventListener('change', e => { if (e.target.matches('[data-segmen]')) { segmen = e.target.value; gambar(); } });
    isi.addEventListener('click', async e => {
      const sv = e.target.closest('[data-saring] [data-v]');
      if (sv) { saring = sv.dataset.v; batas = 100; return gambar(); }
      if (e.target.closest('[data-lagi]')) { batas += 100; return gambar(); }
      const sk = e.target.closest('[data-sinkron]');
      if (sk) { sk.classList.add('busy'); try { const r = await API.call('crmSinkron', {}); toast(r.baru + ' kontak baru, ' + r.diperbarui + ' diperbarui, ' + r.dihapus + ' dihapus.', 'ok'); await muat(); } catch (ex) { toast(ex.message, 'err'); } finally { sk.classList.remove('busy'); } return; }
      const cw = e.target.closest('[data-cek-wa]');
      if (cw) { cw.classList.add('busy'); try { const r = await API.call('cekNomorWA', {}); toast(r.dicek ? r.dicek + ' nomor dicek: ' + r.terdaftar + ' terdaftar WA, ' + r.tidak + ' tidak.' : 'Semua nomor sudah pernah dicek.', 'ok'); await muat(); } catch (ex) { toast(ex.message, 'err'); } finally { cw.classList.remove('busy'); } return; }
      if (e.target.closest('[data-baru]')) return kontakBaru();
      const d = e.target.closest('[data-detail]');
      if (d) detail(data.kontak.find(k => k.id === d.dataset.detail));
    });
    async function kontakBaru() {
      const v = await modal({ judul: 'Kontak baru', isi: html`<div class="form-grid">
        <div class="field span2"><label>Nama</label><input class="input" name="nama" maxlength="120" placeholder="mis. Ketua Komite"></div>
        <div class="field"><label>No. WhatsApp</label><input class="input" name="no_wa" inputmode="tel" placeholder="0812…"></div>
        <div class="field"><label>Email</label><input class="input" name="email" type="email"></div>
        <div class="field"><label>Segmen</label><input class="input" name="segmen" list="dl-segmen" placeholder="Komite, Dinas, Mitra…"><datalist id="dl-segmen">${['Komite', 'Dinas', 'Mitra', 'Alumni', 'Lainnya'].map(s => html`<option value="${s}">`)}</datalist></div>
        <div class="field"><label>Tag (pisahkan koma)</label><input class="input" name="tag"></div>
        <div class="field span2"><label>Catatan</label><textarea class="textarea" name="catatan" rows="2"></textarea></div></div>`,
        aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null }, { label: 'Simpan', kelas: 'primary', onClick: bg => API.call('crmSimpan', nilaiForm(bg)) }] });
      if (v) { toast('Kontak ditambahkan.', 'ok'); muat(); }
    }
    async function detail(k) {
      if (!k) return;
      let riw = [];
      try { riw = await API.call('crmInteraksi', { id: k.id }); } catch (ex) { toast(ex.message, 'err'); }
      const manual = k.sumber === 'manual' && ops;
      const ganda = manual && k.duplikat ? data.kontak.filter(x => x.id !== k.id && x.no_wa === k.no_wa && x.sumber === 'manual') : [];
      const v = await modal({ judul: k.nama, lebar: 'wide', isi: html`<div class="col gap-12">
        <div class="small muted">${k.info || ''}${k.segmen ? ' · ' + k.segmen : ''}</div>
        <div class="row wrap gap-8">${k.no_wa ? html`<a class="btn sm ok" href="https://wa.me/${'62' + k.no_wa.slice(1)}" target="_blank" rel="noopener">${ic('chat', 'sm')}Chat ${k.no_wa}</a>` : ''}
          ${k.email ? html`<a class="btn sm ghost" href="mailto:${k.email}">${ic('mail', 'sm')}${k.email}</a>` : ''}
          ${k.status_wa ? html`<span class="badge ${k.status_wa === 'Terdaftar' ? 'ok' : 'err'}">${k.status_wa} WA</span>` : ''}</div>
        <div class="form-grid">
          ${manual ? html`<div class="field"><label>Nama</label><input class="input" name="nama" value="${k.nama}"></div><div class="field"><label>No. WhatsApp</label><input class="input" name="no_wa" value="${k.no_wa}" inputmode="tel"></div>` : ''}
          <div class="field span2"><label>Tag (pisahkan koma)</label><input class="input" name="tag" value="${k.tag || ''}" placeholder="Komite, Paguyuban…"></div>
          <div class="field span2"><label>Catatan</label><textarea class="textarea" name="catatan" rows="2">${k.catatan || ''}</textarea></div>
          <label class="check span2"><input type="checkbox" name="opt_out" ${k.opt_out ? raw('checked') : ''}>Berhenti menerima pesan massal (blast). Notifikasi rapor tetap dikirim.</label></div>
        <div class="card pad col gap-8" style="box-shadow:none;border:1px solid var(--line)"><b class="small">Catat interaksi</b>
          <div class="row wrap gap-8"><select class="select" style="max-width:140px" data-ik aria-label="Kanal">${['WA', 'Telepon', 'Kunjungan', 'Tatap muka', 'Email', 'Lainnya'].map(x => html`<option>${x}</option>`)}</select>
            <select class="select" style="max-width:130px" data-ia aria-label="Arah"><option value="Keluar">Sekolah → ortu</option><option value="Masuk">Ortu → sekolah</option></select></div>
          <div class="row gap-8"><input class="input grow" data-ir maxlength="500" placeholder="Ringkasan, mis. menanyakan jadwal rapor" aria-label="Ringkasan interaksi"><button class="btn sm primary" type="button" data-icatat>Catat</button></div></div>
        <div><b class="small">Riwayat (${riw.length})</b><ul class="list-ringkas mt-8" data-riw>${riw.length ? riw.map(x => html`<li><span class="badge">${x.kanal}</span> ${x.ringkasan}<div class="xs muted">${x.arah} · ${x.oleh} · ${tglJam(x.tanggal)}</div></li>`) : html`<li class="muted small">Belum ada interaksi.</li>`}</ul></div>
        ${manual ? html`<div class="row wrap gap-8">${ganda.length ? html`<button class="btn sm ghost" type="button" data-gabung>${ic('merge', 'sm')}Gabungkan ${ganda.length} kontak bernomor sama ke sini</button>` : ''}
          <button class="btn sm ghost err-t" type="button" data-hapus>${ic('delete', 'sm')}Hapus kontak</button></div>` : ''}</div>`,
        onBuka: dlg => {
          dlg.addEventListener('click', async e => {
            const c = e.target.closest('[data-icatat]');
            if (c) {
              c.classList.add('busy');
              try {
                const x = await API.call('crmCatatInteraksi', { id: k.id, kanal: $('[data-ik]', dlg).value, arah: $('[data-ia]', dlg).value, ringkasan: $('[data-ir]', dlg).value });
                $('[data-ir]', dlg).value = '';
                const ul = $('[data-riw]', dlg); if (!riw.length) ul.textContent = ''; riw.unshift(x);
                ul.insertAdjacentHTML('afterbegin', TT.html(html`<li><span class="badge">${x.kanal}</span> ${x.ringkasan}<div class="xs muted">${x.arah} · ${x.oleh} · baru saja</div></li>`));
                toast('Interaksi dicatat.', 'ok');
              } catch (ex) { toast(ex.message, 'err'); } finally { c.classList.remove('busy'); }
            }
            if (e.target.closest('[data-hapus]')) {
              if (!await konfirmasi('Hapus kontak?', 'Kontak dan riwayat interaksinya dihapus.', 'Hapus', 'danger')) return;
              try { await API.call('crmHapus', { ids: [k.id] }); dlg.close(); toast('Kontak dihapus.', 'ok'); muat(); } catch (ex) { toast(ex.message, 'err'); }
            }
            if (e.target.closest('[data-gabung]')) {
              try { await API.call('crmGabung', { utama: k.id, ids: [k.id, ...ganda.map(x => x.id)] }); dlg.close(); toast('Kontak digabung.', 'ok'); muat(); } catch (ex) { toast(ex.message, 'err'); }
            }
          });
        },
        aksi: [{ label: 'Tutup', kelas: 'ghost', nilai: null }, { label: 'Simpan', kelas: 'primary', onClick: bg => {
          const f = nilaiForm(bg); delete f.undefined;
          return API.call('crmSimpan', Object.assign({ id: k.id }, f));
        } }] });
      if (v) { toast('Kontak disimpan.', 'ok'); muat(); }
    }
    muat();
  }
});

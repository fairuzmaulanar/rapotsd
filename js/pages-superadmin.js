/* ============================================================
   RaporKilat SD — v1.14.0 halaman SUPERADMIN:
   - #/masuk-superadmin : pintu masuk khusus superadmin (+ tur demo)
   - #/superadmin       : token WhatsApp Fonnte, saklar & matriks notifikasi,
                          template pesan orang tua, hak blast guru/kepsek,
                          pemicu antrean, ringkasan sistem.
   Akun operator dikelola di #/pengguna (hanya superadmin yang bisa
   menambah/mencabut peran operator).
   ============================================================ */
'use strict';

route('/masuk-superadmin', {
  judul: 'Masuk Superadmin',
  async render(view) {
    if (S.token && S.peran('superadmin')) return go('/superadmin');
    mount(view, html`<div class="auth-wrap sa">
      <div class="auth-art"><a class="brand" href="#/" data-sk-brand></a>
        <div><h2>Ruang kendali sekolah.</h2><p class="mt-8">Kelola akun operator, token WhatsApp, dan aturan notifikasi untuk seluruh aplikasi rapor.</p></div>
        <div class="small" style="opacity:.75">Hanya untuk pengelola sistem. Setiap masuk tercatat di Audit Log.</div></div>
      <div class="auth-form"><form class="box col gap-16" data-f novalidate>
        <a class="sk-kepala" href="#/"><span data-sk-logo></span><span><b data-sk-nama></b><small data-sk-ta></small></span></a>
        <div><span class="badge dark">${ic('admin_panel_settings', 'sm')}Superadmin</span><h1 class="mt-8">Masuk Superadmin</h1>
          <p class="muted mt-8">Akun superadmin dibuat saat <code>setupAppEnvironment</code> dijalankan. Email & sandinya ada di log editor Apps Script.</p></div>
        <div data-sk-demo="superadmin" hidden></div>
        <div class="field"><label for="sa-em">Email superadmin</label><input class="input" id="sa-em" name="email" type="email" autocomplete="username" required maxlength="254"
          spellcheck="false" autocapitalize="none" enterkeyhint="next" aria-invalid="false" value="${LS.get('rk:sa-email') || ''}" placeholder="superadmin@sekolah.id"></div>
        <div class="field"><label for="sa-pw">Kata sandi</label><div class="row"><input class="input" id="sa-pw" name="password" type="password" autocomplete="current-password" required maxlength="200"
          spellcheck="false" autocapitalize="none" enterkeyhint="go" aria-invalid="false">
          <button class="btn icon ghost" type="button" data-lihat aria-label="Tampilkan kata sandi" aria-controls="sa-pw">${ic('visibility', 'sm')}</button></div></div>
        <div class="errmsg err-t small" data-err id="err-sa"></div>
        <button class="btn primary lg" type="submit">${ic('shield_person', 'sm')}Masuk sebagai Superadmin</button>
        <div class="col gap-8 small muted"><span>Lupa sandi superadmin? Jalankan fungsi <code>resetSandiSuperadmin</code> di editor Apps Script; sandi baru tampil di log.</span>
          <span><a href="#/masuk">Masuk sebagai guru/staf</a> · <a href="#/ortu">Portal Orang Tua</a></span></div>
      </form></div></div>`);
    Sekolah.pasang(view);
    LS.del('rk:sa-email');
    const f = $('[data-f]', view), em = $('#sa-em', view), pw = $('#sa-pw', view);
    ikatLihatSandi($('[data-lihat]', view), pw);
    if (em.value) pw.focus();
    f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') galatForm(f, ''); });
    f.onsubmit = async e => {
      e.preventDefault();
      const d = nilaiForm(f), btn = $('button[type=submit]', f);
      galatForm(f, '');
      if (!d.email.trim() || !d.password) return galatForm(f, 'Email dan kata sandi wajib diisi.', [!d.email.trim() && em, !d.password && pw]);
      btn.classList.add('busy');
      try {
        const o = SAAT_MASUK(), r = await API.call('loginSuperadmin', { email: d.email.trim(), password: d.password }, o);
        simpanSesi(r.token, r.user, true);   // sesi superadmin selalu "perangkat bersama": hilang saat browser ditutup
        await setelahMasuk(r, o);
        go('/superadmin');
        if (r.wajibGanti) setTimeout(() => { toast('Ganti sandi awal superadmin sekarang.', 'warn'); Shell.gantiSandi(true); }, 400);
      } catch (ex) { galatForm(f, ex.message, [pw]); }
      finally { btn.classList.remove('busy'); }
    };
  }
});

route('/superadmin', {
  judul: 'Pengaturan Global & WA', shell: true, auth: 'staf', peran: ['superadmin'],
  async render(view, p) {
    await muatBoot();
    if (!p.alive()) return;
    mount(view, html`${kepalaHalaman('Superadmin', 'Pengaturan Global & WhatsApp', 'Berlaku untuk seluruh sekolah. Token & aturan disimpan di Script Properties, bukan di spreadsheet atau GitHub.')}<div data-isi>${skeleton(5)}</div>`);
    const isi = $('[data-isi]', view);
    // salinan terakhir tampil dulu; versi server menggantikannya kecuali formulir sudah disentuh
    let disentuh = false;
    ['input', 'click'].forEach(ev => isi.addEventListener(ev, () => { disentuh = true; }));
    let info = await API.ambil('saInfo', {}, { ttl: 30000, ketat: true }, x => { if (p.alive() && !disentuh) { info = x; gambar(); } });
    if (!p.alive()) return;
    const gambar = () => {
      const a = info, m = a.matriks, ant = a.antrian || {};
      const kejadian = Object.keys(m);
      const pemicuAntrian = (a.pemicu.find(x => x.fungsi === 'prosesAntrianNotif') || {}).aktif;
      mount(isi, html`${a.demo ? html`<div class="alert warn mb-12">${ic('science')}<div><b>Tur demo superadmin.</b> Anda bisa melihat semua pengaturan, tetapi perubahan tidak disimpan dan tidak ada pesan yang dikirim.</div></div>` : ''}
      <div class="kpis mb-12">
        <div class="card kpi"><div class="k-l">WhatsApp<span class="k-ic">${ic('chat', 'sm')}</span></div><div class="k-v ${a.token.ada && a.kanal.wa ? 'ok-t' : 'err-t'}">${a.token.ada && a.kanal.wa ? 'Aktif' : 'Mati'}</div>
          <div class="k-s">${a.token.ada ? 'Token terpasang' : 'Token belum ada'} · saklar ${a.kanal.wa ? 'nyala' : 'mati'}</div></div>
        <div class="card kpi"><div class="k-l">Antrean pesan<span class="k-ic">${ic('outbox', 'sm')}</span></div><div class="k-v">${(ant.Antri || 0) + (ant.Kirim || 0)}</div>
          <div class="k-s">${ant.Terkirim || 0} terkirim · ${ant.Gagal || 0} gagal (500 terakhir)</div></div>
        <div class="card kpi"><div class="k-l">Akun<span class="k-ic">${ic('manage_accounts', 'sm')}</span></div><div class="k-v">${a.akun.total}</div>
          <div class="k-s">${a.akun.superadmin} superadmin · ${a.akun.operator} operator</div></div>
        <div class="card kpi"><div class="k-l">Kontak CRM<span class="k-ic">${ic('contacts', 'sm')}</span></div><div class="k-v">${a.kontak}</div>
          <div class="k-s">${a.blastBerjalan} blast berjalan · kuota email ${a.kuotaEmail === null ? '–' : a.kuotaEmail}</div></div></div>
      <div class="grid2" style="align-items:start"><div class="col gap-16">
        <form class="card" data-token><div class="card-h"><h3>${ic('key')}Token WhatsApp (Fonnte)</h3></div>
          <div class="pad col gap-12">
            <p class="small muted" style="margin:0">Daftar di <b>fonnte.com</b>, hubungkan nomor WhatsApp sekolah, lalu salin token dari menu <b>Device</b>. Token disimpan di Script Properties dan hanya tampil tersamar.</p>
            <div class="row wrap gap-8"><span class="badge ${a.token.ada ? 'ok' : 'err'}">${a.token.ada ? 'Terpasang' : 'Belum ada'}</span>${a.token.ada ? html`<code class="mono">${a.token.samar}</code>` : ''}</div>
            <div class="field"><label for="tk">Token baru</label><input class="input mono" id="tk" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="Tempel token di sini"></div>
            <div class="row wrap gap-8"><button class="btn primary" type="submit">${ic('save', 'sm')}Simpan token</button>
              ${a.token.ada ? html`<button class="btn ghost err-t" type="button" data-hapus-token>${ic('delete', 'sm')}Hapus token</button>` : ''}</div>
            <div class="field"><label for="uji-no">Kirim WhatsApp uji ke</label><div class="row gap-8"><input class="input grow" id="uji-no" inputmode="tel" placeholder="0812…" data-uji-no>
              <button class="btn ghost" type="button" data-uji-wa>${ic('send', 'sm')}Kirim</button></div></div></div></form>
        <div class="card"><div class="card-h"><h3>${ic('toggle_on')}Saklar kanal</h3><a class="btn sm ghost" href="#/sekolah">${ic('open_in_new', 'sm')}Ubah di Profil</a></div>
          <div class="pad col gap-8 small">
            <div class="row between"><span>WhatsApp (notif_wa)</span><span class="badge ${a.kanal.wa ? 'ok' : ''}">${a.kanal.wa ? 'Nyala' : 'Mati'}</span></div>
            <div class="row between"><span>Email (notif_email)</span><span class="badge ${a.kanal.email ? 'ok' : ''}">${a.kanal.email ? 'Nyala' : 'Mati'}</span></div>
            <div class="row between"><span>Alamat aplikasi untuk tautan</span><span class="${a.kanal.urlAplikasi ? 'ok-t' : 'err-t'} trunc" style="max-width:60%">${a.kanal.urlAplikasi || 'belum diisi'}</span></div>
            <p class="xs muted" style="margin:0">Saklar kanal mematikan semua pesan di kanal itu. Matriks di samping mengatur per kejadian.</p></div></div>
        <div class="card"><div class="card-h"><h3>${ic('schedule')}Pemicu otomatis</h3><button class="btn sm primary" type="button" data-pemicu>${ic('bolt', 'sm')}Pasang semua</button></div>
          <div class="pad col gap-8 small">${a.pemicu.map(t => html`<div class="row between"><code>${t.fungsi}</code><span class="badge ${t.aktif ? 'ok' : 'err'}">${t.aktif ? 'Terpasang' : 'Belum'}</span></div>`)}
            ${pemicuAntrian ? '' : html`<div class="alert warn small">${ic('warning', 'sm')}<div>Tanpa pemicu <code>prosesAntrianNotif</code>, pesan WA/email hanya menunggu di antrean. Tekan <b>Pasang semua</b>, atau jalankan <code>setupAppEnvironment</code> sekali di editor.</div></div>`}</div></div>
      </div><div class="col gap-16">
        <form class="card" data-matriks><div class="card-h"><h3>${ic('notifications_active')}Notifikasi per kejadian</h3><button class="btn sm primary" type="submit">${ic('save', 'sm')}Simpan</button></div>
          <div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th>Kejadian</th><th class="c">WhatsApp</th><th class="c">Email</th></tr></thead>
          <tbody>${kejadian.map(k => html`<tr><td><b class="small">${m[k].label}</b><div class="xs muted">${m[k].untuk === 'ortu' ? 'ke orang tua siswa' : 'ke guru & staf'}</div></td>
            <td class="c"><label class="check"><input type="checkbox" data-m="${k}" data-k="wa" ${m[k].wa ? raw('checked') : ''}><span class="sr-only">WhatsApp ${m[k].label}</span></label></td>
            <td class="c"><label class="check"><input type="checkbox" data-m="${k}" data-k="email" ${m[k].email ? raw('checked') : ''}><span class="sr-only">Email ${m[k].label}</span></label></td></tr>`)}</tbody></table></div>
          ${kejadian.filter(k => m[k].pesan !== undefined).map(k => html`<div class="pad col gap-8" style="border-top:1px solid var(--line)">
            <label class="small bold" for="tpl-${k}">Template pesan: ${m[k].label}</label>
            <textarea class="textarea" id="tpl-${k}" data-tpl="${k}" rows="6">${m[k].pesan}</textarea>
            <div class="row wrap gap-8"><span class="xs muted grow">Variabel: {nama} {nama_siswa} {panggilan} {kelas} {jenis} {link} {sekolah}. *teks* = tebal di WhatsApp. PIN tidak pernah dikirim.</span>
              <button class="btn sm ghost" type="button" data-tpl-bawaan="${k}">Kembalikan bawaan</button></div></div>`)}</form>
        <form class="card" data-akses><div class="card-h"><h3>${ic('campaign')}Hak kirim pesan massal (blast)</h3><button class="btn sm primary" type="submit">${ic('save', 'sm')}Simpan</button></div>
          <div class="pad col gap-12">
            <label class="check"><input type="checkbox" name="kepsek" ${a.aksesBlast.kepsek ? raw('checked') : ''}>Kepala sekolah boleh blast ke orang tua, guru & kontak</label>
            <label class="check"><input type="checkbox" name="guru" ${a.aksesBlast.guru ? raw('checked') : ''}>Guru boleh blast ke orang tua siswa di kelasnya sendiri (maks. 3 blast/hari)</label>
            <p class="xs muted" style="margin:0">Operator & superadmin selalu boleh. Semua blast dikirim bertahap (10/20/50 pesan per menit, jeda acak antarpesan) dan melewati kontak yang memilih berhenti menerima pesan.</p></div></form>
      </div></div>`);
      const simpanTpl = {};
      $('[data-token]', isi).onsubmit = async e => {
        e.preventDefault();
        const t = $('#tk', isi).value.trim();
        if (!t) return toast('Tempel token Fonnte dulu.', 'warn');
        const b = $('button[type=submit]', e.target); b.classList.add('busy');
        try { const r = await API.call('saSimpanToken', { token: t }); info.token = r; await segarkanBoot(); gambar(); toast('Token Fonnte disimpan.', 'ok'); }
        catch (ex) { toast(ex.message, 'err'); } finally { b.classList.remove('busy'); }
      };
      const hapus = $('[data-hapus-token]', isi);
      if (hapus) hapus.onclick = async () => {
        if (!await konfirmasi('Hapus token Fonnte?', 'Semua pesan WhatsApp berhenti dikirim sampai token baru dipasang.', 'Hapus', 'danger')) return;
        try { info.token = await API.call('saSimpanToken', { hapus: true }); await segarkanBoot(); gambar(); toast('Token dihapus.', 'ok'); } catch (ex) { toast(ex.message, 'err'); }
      };
      $('[data-uji-wa]', isi).onclick = async e => {
        const b = e.currentTarget; b.classList.add('busy');
        try { await API.call('saUjiWA', { nomor: $('[data-uji-no]', isi).value }); toast('WhatsApp uji dikirim. Periksa HP tujuan.', 'ok'); }
        catch (ex) { toast(ex.message, 'err', 'WhatsApp uji gagal'); } finally { b.classList.remove('busy'); }
      };
      $('[data-pemicu]', isi).onclick = async e => {
        const b = e.currentTarget; b.classList.add('busy');
        try { const r = await API.call('saPasangPemicu', {}); info.pemicu = r.pemicu; gambar(); toast('Pemicu terpasang.', 'ok'); }
        catch (ex) { toast(ex.message, 'err'); } finally { b.classList.remove('busy'); }
      };
      isi.addEventListener('click', e => {
        const t = e.target.closest('[data-tpl-bawaan]');
        if (t) { const k = t.dataset.tplBawaan; $('[data-tpl="' + k + '"]', isi).value = info.matriks[k].pesanBawaan || ''; }
      });
      $('[data-matriks]', isi).onsubmit = async e => {
        e.preventDefault();
        const matriks = {};
        $$('[data-m]', isi).forEach(c => { (matriks[c.dataset.m] = matriks[c.dataset.m] || {})[c.dataset.k] = c.checked; });
        $$('[data-tpl]', isi).forEach(t => { (matriks[t.dataset.tpl] = matriks[t.dataset.tpl] || {}).pesan = t.value; });
        Object.assign(simpanTpl, matriks);
        const b = $('button[type=submit]', e.target); b.classList.add('busy');
        try { const r = await API.call('saSimpanNotif', { matriks }); info.matriks = r.matriks; gambar(); toast('Aturan notifikasi disimpan.', 'ok'); }
        catch (ex) { toast(ex.message, 'err'); } finally { b.classList.remove('busy'); }
      };
      $('[data-akses]', isi).onsubmit = async e => {
        e.preventDefault();
        const f = nilaiForm(e.target), b = $('button[type=submit]', e.target); b.classList.add('busy');
        try { const r = await API.call('saSimpanNotif', { aksesBlast: { guru: f.guru, kepsek: f.kepsek } }); info.aksesBlast = r.aksesBlast; gambar(); toast('Hak blast disimpan.', 'ok'); }
        catch (ex) { toast(ex.message, 'err'); } finally { b.classList.remove('busy'); }
      };
    };
    gambar();
  }
});

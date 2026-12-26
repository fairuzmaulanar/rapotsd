/* ============================================================
   RaporKilat SD — halaman publik: portal sekolah, masuk, portal
   orang tua (login), verifikasi QR, panduan & fitur.
   ============================================================ */
'use strict';

const DIMENSI8 = ['Keimanan & Ketakwaan', 'Kewargaan', 'Penalaran Kritis', 'Kreativitas', 'Kolaborasi', 'Kemandirian', 'Kesehatan', 'Komunikasi'];

/* ---------- P2.1: identitas sekolah dari server (tampil seketika dari cache, diperbarui tiap 10 menit) ---------- */
const Sekolah = {
  dulu() { const c = API.cacheGet('infoSekolah', {}); return c ? c.d : null; },
  /** Isi semua penanda [data-sk-*] di dalam `root` dengan identitas sekolah. */
  pasang(root) {
    const terapkan = i => { if (root.isConnected) terapkanSekolah(root, i); };
    const c = Sekolah.dulu();
    if (c) terapkan(c);
    API.swr('infoSekolah', {}, terapkan, { ttl: 10 * 60e3 }).catch(() => { if (!c) terapkan(null); });
  }
};
function logoSekolah(i, besar) {
  return i && i.logo
    ? html`<img class="logo-img${besar ? ' besar' : ''}" src="${i.logo}" alt="Logo ${i.nama}" referrerpolicy="no-referrer">`
    : html`<span class="logo${besar ? ' besar' : ''}">${ic('auto_stories')}</span>`;
}
function waOperator(i, pesan) {
  return i && i.wa ? 'https://wa.me/' + i.wa + '?text=' + encodeURIComponent(pesan.replace('{sekolah}', i.nama || 'sekolah')) : '';
}
function terapkanSekolah(root, i) {
  const nama = (i && i.nama) || 'Rapor Digital Sekolah';
  $$('[data-sk-brand]', root).forEach(el => { mount(el, html`${logoSekolah(i)}<span class="brand-t"><b>${nama}</b><small>Rapor Digital</small></span>`); el.setAttribute('aria-label', nama + ' — halaman depan'); });
  $$('[data-sk-logo]', root).forEach(el => mount(el, logoSekolah(i, true)));
  $$('[data-sk-nama]', root).forEach(el => { el.textContent = nama; });
  $$('[data-sk-alamat]', root).forEach(el => { const t = i ? [i.alamat, i.kota].filter(Boolean).join(', ') : ''; el.textContent = t; el.hidden = !t; });
  $$('[data-sk-logo-kecil]', root).forEach(el => mount(el, logoSekolah(i)));
  $$('[data-sk-ta]', root).forEach(el => { el.textContent = (i && i.ta) || ''; el.hidden = !(i && i.ta); });
  $$('[data-sk-demo]', root).forEach(el => {
    const panel = el.classList.contains('gl-demo');
    mount(el, (panel ? panelDemo : kotakDemo)(i && i.demo, el.dataset.skDemo));
    if (panel) aturPanelDemo(el); else el.hidden = !el.firstElementChild;
    el.onclick = e => { const b = e.target.closest('[data-demo]'); if (b && !b.disabled) masukDemo(b.dataset.demo, b); };
  });
  // P2.6: lupa sandi/PIN → WhatsApp operator (bila nomor WA operator diisi di pengaturan)
  $$('[data-sk-wa]', root).forEach(el => {
    const url = waOperator(i, el.dataset.skWa);
    mount(el, url
      ? html`<a class="btn ghost sm" href="${url}" target="_blank" rel="noopener">${ic('chat', 'sm')}${el.dataset.label || 'Hubungi operator via WhatsApp'}</a>`
      : html`<span>${'tanpa' in el.dataset ? el.dataset.tanpa : 'Hubungi operator sekolah.'}</span>`);
  });
}

/* ---------- Mode demo: masuk satu klik ke akun contoh (aktif bila operator menyalakannya) ---------- */
function pilihDemo(list, jenis) {
  // v1.14.0: tur superadmin hanya di halaman Masuk Superadmin & halaman depan
  return (list || []).filter(p => jenis === 'semua' || (jenis === 'ortu' ? p.k === 'ortu' : jenis === 'superadmin' ? p.k === 'superadmin' : p.k !== 'ortu' && p.k !== 'superadmin'));
}
function kotakDemo(list, jenis) {
  const pilih = pilihDemo(list, jenis);
  if (!pilih.length) return '';
  const judul = jenis === 'ortu' ? 'Coba portal tanpa PIN' : jenis === 'superadmin' ? 'Lihat-lihat halaman superadmin' : 'Coba aplikasi tanpa sandi';
  return html`<section class="demo-box" aria-label="${judul}">
    <div class="row between wrap gap-8"><b class="row">${ic('science', 'sm')}${judul}</b><span class="badge warn">Mode demo</span></div>
    <p class="xs muted">Data contoh fiktif. Pilih peran untuk langsung masuk.</p>
    <div class="demo-grid">${pilih.map(p => html`<button type="button" class="demo-btn${p.k === 'ortu' ? ' ortu' : ''}" data-demo="${p.k}">
      <span class="ic" aria-hidden="true">${p.ikon || 'person'}</span><span class="t"><b>${p.label}</b><small>${p.nama}</small><small class="ket">${p.ket}</small></span></button>`)}</div>
    ${jenis === 'semua' ? '' : html`<div class="demo-atau"><span>atau masuk dengan ${jenis === 'ortu' ? 'NISN & PIN' : jenis === 'superadmin' ? 'akun superadmin' : 'akun'}</span></div>`}</section>`;
}
/* v1.16.1: panel demo mengambang di halaman depan & masuk (kanan di komputer, lembar bawah di HP) */
function panelDemo(list, jenis) {
  const pilih = pilihDemo(list, jenis);
  if (!pilih.length) return '';
  return html`<div class="gl-demo-h"><div><b>Mode Demo</b><p>Data contoh fiktif di server sekolah ini. Pilih peran untuk langsung masuk, tanpa sandi.</p></div>
      <button type="button" class="gl-x" data-demo-tutup aria-label="Tutup panel demo">${ic('close', 'sm')}</button></div>
    <div class="gl-demo-isi">${pilih.map(p => html`<button type="button" class="gl-demo-btn" data-demo="${p.k}">
      <span class="gl-demo-ic" aria-hidden="true">${ic(p.ikon || 'person')}</span>
      <span class="t"><b>${p.label}</b><small>${p.nama}</small><small class="ket">${p.ket}</small></span>
      <span class="gl-isi" aria-hidden="true">${ic('login', 'sm')}Masuk</span></button>`)}
      <p class="xs">Pesan WhatsApp & email tidak benar-benar dikirim di mode demo.</p></div>`;
}
function aturPanelDemo(el) {
  const gl = el.closest('.gl'), tombol = gl && $('[data-demo-buka]', gl);
  if (!tombol) return;
  const ada = !!el.firstElementChild;
  if (!('tutup' in el.dataset)) el.dataset.tutup = 'awalTutup' in el.dataset || !matchMedia('(min-width: 75em)').matches ? '1' : '';
  const tutup = el.dataset.tutup === '1';
  el.hidden = !ada || tutup;
  tombol.hidden = !ada || !tutup;
  tombol.setAttribute('aria-expanded', String(ada && !tutup));
  tombol.onclick = () => { el.dataset.tutup = ''; aturPanelDemo(el); const b = $('[data-demo]', el); if (b) b.focus(); };
  const x = $('[data-demo-tutup]', el);
  if (x) x.onclick = () => { el.dataset.tutup = '1'; aturPanelDemo(el); tombol.focus(); };
}
async function masukDemo(k, btn) {
  btn.classList.add('busy');
  $$('[data-demo]').forEach(b => { b.disabled = true; });
  try {
    const r = await API.call('loginDemo', { k });
    const cb = $('[data-bersama]');
    if (cb) LS.set('rk:perangkat-bersama', cb.checked);
    simpanSesi(r.token, r.user, k !== 'ortu' && !!(cb && cb.checked));
    if (k === 'ortu') return go('/portal');
    S.periodeId = LS.get('rk:periode:' + r.user.id);
    if (r.boot) terapkanBoot(r.boot); else await muatBoot(true);
    Simpan.pulihkan();
    go('/beranda');
    toast('Anda masuk sebagai ' + r.user.nama + ' (mode demo).', 'info');
  } catch (ex) { toast(ex.message, 'err'); }
  finally { btn.classList.remove('busy'); $$('[data-demo]').forEach(b => { b.disabled = false; }); }
}

/** v1.17.0: lupa sandi → permintaan masuk ke menu Pengguna & Peran operator. Jawaban server sama untuk email yang tidak terdaftar. */
async function mintaReset(email) {
  const r = await modal({ judul: 'Lupa kata sandi',
    isi: html`<p class="mb-12">Permintaan dikirim ke operator sekolah. Operator akan membuat sandi baru dan memberikannya langsung kepada Anda.</p>
      <div class="field"><label for="mr-email">Email akun Anda</label><input class="input" id="mr-email" name="email" type="email" required maxlength="254" autocomplete="username"
        spellcheck="false" autocapitalize="none" enterkeyhint="send" placeholder="nama@sekolah.sch.id" value="${email}"></div>`,
    onBuka: d => { $('#mr-email', d).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('.modal-f [data-i="1"]', d).click(); } }; },
    aksi: [{ label: 'Batal', kelas: 'ghost', nilai: null }, { label: 'Kirim permintaan', kelas: 'primary', onClick: async d => {
      const el = $('#mr-email', d);
      el.setAttribute('aria-invalid', String(!el.checkValidity()));
      if (!el.checkValidity()) { el.focus(); throw new Error('Isi email akun Anda, mis. nama@sekolah.sch.id.'); }
      try { return await API.call('mintaReset', { email: el.value.trim() }); }
      catch (ex) { throw ex.code === 'AKSI' ? new Error('Server sekolah belum mendukung permintaan ini. Hubungi operator sekolah secara langsung.') : ex; }
    } }] });
  if (r) await modal({ judul: 'Permintaan terkirim', isi: html`<p>Bila email itu terdaftar, operator sekolah akan melihat permintaan Anda di aplikasi. Agar lebih cepat, beri tahu operator secara langsung.</p>`,
    aksi: [{ label: 'Mengerti', kelas: 'primary', nilai: true }] });
}

function navPublik() {
  // P2.4 + P2.5: tombol Orang Tua berlabel di HP; tombol Fitur/Alur dihapus (bagiannya pindah ke Panduan)
  return html`<nav class="pub-nav"><div class="in">
    <a class="brand" href="#/" data-sk-brand>${logoSekolah(Sekolah.dulu())}<span class="brand-t"><b>${(Sekolah.dulu() || {}).nama || 'Rapor Digital Sekolah'}</b><small>Rapor Digital</small></span></a>
    <span class="grow"></span>
    <a class="btn ghost" href="#/ortu" aria-label="Portal Orang Tua">${ic('family_restroom', 'sm')}Orang Tua</a>
    <a class="btn primary" href="#/masuk">${ic('login', 'sm')}Masuk</a></div></nav>`;
}

/* ---------- v1.16.1: kulit halaman publik — foto/ilustrasi gedung sekolah + panel kaca ----------
   Latar bawaan: img/latar-sekolah.svg. Untuk memakai foto sekolah sendiri, unggah fotonya ke repo
   (mis. img/foto-sekolah.jpg) lalu tambahkan LATAR: './img/foto-sekolah.jpg' di js/config.js. */
function latarSekolah(el) {
  const src = window.CONFIG && typeof CONFIG.LATAR === 'string' ? CONFIG.LATAR.trim() : '';
  if (src && /^(\.{0,2}\/|https:\/\/)[^"'()\s\\]+$/.test(src)) el.style.setProperty('--latar', 'url("' + src + '")');
}
function kulitKaca(kelas, isi, demo) {
  return html`<div class="gl ${kelas}"><div class="gl-latar" aria-hidden="true"></div>${isi}
    ${demo ? html`<aside class="gl-demo" data-sk-demo="${demo.jenis}" ${demo.tutup ? raw('data-awal-tutup') : ''} aria-label="Mode demo" hidden></aside>
    <button type="button" class="gl-demo-buka" data-demo-buka hidden aria-expanded="false">${ic('science', 'sm')}Mode Demo</button>` : ''}</div>`;
}
function tabMasuk(aktif) {
  return html`<nav class="gl-tab" aria-label="Pilih jenis akun">
    <a href="#/masuk" ${aktif === 'staf' ? raw('aria-current="page"') : ''}>${ic('co_present', 'sm')}Guru & Staf</a>
    <a href="#/ortu" ${aktif === 'ortu' ? raw('aria-current="page"') : ''}>${ic('family_restroom', 'sm')}Orang Tua</a></nav>`;
}
function kepalaKartu() {
  const i = Sekolah.dulu();
  return html`<a class="gl-kepala" href="#/" aria-label="Kembali ke halaman depan sekolah"><span class="gl-logo" data-sk-logo-kecil>${logoSekolah(i)}</span>
    <span class="t"><b data-sk-nama>${(i && i.nama) || 'Rapor Digital Sekolah'}</b><small>Rapor Digital</small></span></a>`;
}

/* ---------- P2.3: cek keaslian rapor dengan mengetik kode (tanpa scan QR) ---------- */
function formCekKode(nilai = '') {
  return html`<form class="row gap-8 cek-kode" data-cek novalidate>
    <label class="sr-only" for="kode-rapor">Kode verifikasi rapor</label>
    <input class="input mono" id="kode-rapor" name="kode" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Kode di bawah QR rapor" value="${nilai}">
    <button class="btn primary" type="submit">${ic('search', 'sm')}Cek</button></form>`;
}
function ikatCekKode(root) {
  $$('[data-cek]', root).forEach(f => {
    f.onsubmit = e => {
      e.preventDefault();
      const k = f.kode.value.replace(/[^0-9a-z]/gi, '').toUpperCase();
      if (k.length < 6) { toast('Ketik kode verifikasi yang tercetak di bawah QR rapor.', 'warn'); f.kode.focus(); return; }
      go('/v/' + k);
    };
  });
}

/* ---------- P2.2 + v1.16.1: halaman depan = portal sekolah ---------- */
route('/', {
  judul: 'Rapor Digital Sekolah',
  async render(view, p) {
    if (S.token && !S.isOrtu) return go('/beranda');
    if (S.token && S.isOrtu) return go('/portal');
    const i = Sekolah.dulu();
    mount(view, kulitKaca('gl-depan', html`
      <nav class="gl-nav"><div class="in">
        <a class="gl-kepala" href="#/"><span class="gl-logo" data-sk-logo-kecil>${logoSekolah(i)}</span>
          <span class="t"><b data-sk-nama>${(i && i.nama) || 'Rapor Digital Sekolah'}</b><small>Rapor Digital</small></span></a>
        <span class="grow"></span>
        <a class="gl-btn kaca" href="#/ortu" aria-label="Portal Orang Tua">${ic('family_restroom', 'sm')}<span class="gl-lbl">Orang Tua</span></a>
        <a class="gl-btn kuning" href="#/masuk">${ic('login', 'sm')}Masuk</a></div></nav>
      <main class="portal-sk gl-hero"><div class="kontainer">
        <div class="gl-judul">
          <span class="gl-pill" data-sk-ta ${i && i.ta ? '' : raw('hidden')}>${(i && i.ta) || ''}</span>
          <div class="gl-id"><span class="gl-logo besar" data-sk-logo>${logoSekolah(i, true)}</span>
            <div><h1 data-sk-nama>${(i && i.nama) || 'Rapor Digital Sekolah'}</h1>
              <p class="gl-alamat" data-sk-alamat ${i && (i.alamat || i.kota) ? '' : raw('hidden')}>${i ? [i.alamat, i.kota].filter(Boolean).join(', ') : ''}</p></div></div>
          <p class="lead">Layanan rapor digital Kurikulum Merdeka. Guru mengisi nilai dari laptop atau HP, kepala sekolah menyetujui, dan orang tua melihat rapor ananda secara langsung.</p>
        </div>
        <div class="pintu">
          <div class="gl-kartu"><div class="fi">${ic('co_present')}</div><h2>Guru & Staf</h2>
            <p>Isi nilai, susun rapor, ajukan, dan setujui rapor.</p>
            <a class="gl-btn hijau lg" href="#/masuk">${ic('login', 'sm')}Masuk Guru / Staf</a></div>
          <div class="gl-kartu"><div class="fi ortu">${ic('family_restroom')}</div><h2>Orang Tua / Wali</h2>
            <p>Lihat rapor ananda dengan NISN dan PIN dari sekolah.</p>
            <a class="gl-btn kuning lg" href="#/ortu">${ic('visibility', 'sm')}Buka Portal Orang Tua</a></div>
          <div class="gl-kartu"><div class="fi cek">${ic('qr_code_scanner')}</div><h2>Cek Keaslian Rapor</h2>
            <p>Scan QR pada rapor, atau ketik kode yang tercetak di bawahnya.</p>
            ${formCekKode()}</div>
        </div>
        <div class="gl-tautan">
          <a href="#/panduan">${ic('menu_book', 'sm')} Panduan & fitur aplikasi</a>
          <a href="#/privasi">${ic('shield_person', 'sm')} Privasi & data pribadi</a>
          <span data-sk-wa="Halo operator {sekolah}, saya ingin bertanya tentang rapor digital." data-label="Hubungi operator via WhatsApp" data-tanpa=""></span></div>
      </div></main>
      <footer class="gl-kaki"><div class="kontainer"><span><span data-sk-nama>${(i && i.nama) || 'Rapor Digital Sekolah'}</span> · Rapor digital Kurikulum Merdeka</span><span>Data tersimpan di Google Sheets milik sekolah · <a href="#/privasi">Privasi</a></span></div></footer>`,
      { jenis: 'semua', tutup: true }));
    latarSekolah($('.gl', view));
    ikatCekKode(view);
    Sekolah.pasang(view);
  }
});

route('/masuk', {
  judul: 'Masuk',
  async render(view) {
    if (S.token && !S.isOrtu) return go('/beranda');
    mount(view, kulitKaca('gl-auth', html`<main class="gl-tengah">
      <form class="gl-form" data-f novalidate>
        ${kepalaKartu()}
        <div><h1>Masuk</h1><p class="gl-sub">Selamat datang. Masuk untuk operator, guru, wali kelas, dan kepala sekolah.</p></div>
        ${tabMasuk('staf')}
        <div class="gl-field"><label for="em">Email</label><div class="gl-input"><input id="em" name="email" type="email" autocomplete="username" required maxlength="254"
          spellcheck="false" autocapitalize="none" enterkeyhint="next" aria-invalid="false" placeholder="nama@sekolah.sch.id">${ic('mail', 'sm')}</div></div>
        <div class="gl-field"><label for="pw">Kata sandi</label><div class="gl-input"><input id="pw" name="password" type="password" autocomplete="current-password" required maxlength="200"
          spellcheck="false" autocapitalize="none" enterkeyhint="go" aria-invalid="false" placeholder="Kata sandi">
          <button class="gl-lihat" type="button" data-lihat aria-label="Tampilkan kata sandi" aria-controls="pw">${ic('visibility', 'sm')}</button></div></div>
        <label class="check gl-cek"><input type="checkbox" data-bersama ${LS.get('rk:perangkat-bersama') ? raw('checked') : ''}><span>Ini komputer bersama (lab, ruang guru)<small>Keluar otomatis setelah 30 menit tidak dipakai atau saat browser ditutup.</small></span></label>
        <div class="errmsg gl-err small" data-err id="err-masuk"></div>
        <button class="gl-btn hijau lg gl-kirim" type="submit">${ic('login', 'sm')}Masuk</button>
        <div class="gl-bantu"><button class="gl-lupa" type="button" data-lupa>Lupa kata sandi?</button>
          <span data-sk-wa="Halo operator {sekolah}, saya lupa kata sandi Rapor Digital. Nama saya: " data-label="Minta reset sandi via WhatsApp" data-tanpa=""></span>
          <span>Pengelola sistem? <a href="#/masuk-superadmin">Masuk Superadmin</a></span></div>
        <p class="gl-catatan"><span data-sk-ta></span><span><a href="#/privasi">Privasi</a></span></p>
      </form></main>`, { jenis: 'staf' }));
    latarSekolah($('.gl', view));
    Sekolah.pasang(view);
    const f = $('[data-f]', view);
    ikatLihatSandi($('[data-lihat]', view), $('#pw', view));
    const em = $('#em', view), pw = $('#pw', view);
    $('[data-lupa]', view).onclick = () => mintaReset(em.value.trim());
    f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') galatForm(f, ''); });
    f.onsubmit = async e => {
      e.preventDefault();
      const d = nilaiForm(f), btn = $('button[type=submit]', f);
      galatForm(f, '');
      const kosongE = !d.email.trim(), kosongP = !d.password;
      if (kosongE || kosongP) return galatForm(f, kosongE && kosongP ? 'Email dan kata sandi wajib diisi.' : kosongE ? 'Email wajib diisi.' : 'Kata sandi wajib diisi.', [kosongE && em, kosongP && pw]);
      if (!em.checkValidity()) return galatForm(f, 'Format email belum benar, contoh: nama@sekolah.sch.id', [em]);
      btn.classList.add('busy');
      const lambat = setTimeout(() => toast('Menghubungkan ke server sekolah… pertama kali bisa sampai 10 detik.', 'info'), 3000);
      try {
        const r = await API.call('login', { email: d.email.trim(), password: d.password });
        const bersama = !!($('[data-bersama]', f) || {}).checked;
        LS.set('rk:perangkat-bersama', bersama);
        simpanSesi(r.token, r.user, bersama);
        S.periodeId = LS.get('rk:periode:' + r.user.id);
        if (r.boot) terapkanBoot(r.boot); else await muatBoot(true);
        Simpan.pulihkan();
        go('/beranda');
        // P1.4: sandi awal dari operator wajib diganti
        if (r.wajibGanti) setTimeout(() => { toast('Demi keamanan, ganti sandi awal Anda sekarang.', 'warn'); Shell.gantiSandi(true); }, 400);
      } catch (ex) {
        if (ex.code === 'SUPERADMIN') { toast('Akun superadmin masuk lewat halaman khusus. Silakan ketik ulang sandi di sana.', 'info'); LS.set('rk:sa-email', d.email.trim()); return go('/masuk-superadmin'); }
        galatForm(f, ex.message, /sandi|email|akun|pengguna/i.test(ex.message) ? [pw] : []);
      }
      finally { clearTimeout(lambat); btn.classList.remove('busy'); }
    };
  }
});

route('/ortu', {
  judul: 'Portal Orang Tua',
  async render(view) {
    if (S.token && S.isOrtu) return go('/portal');
    mount(view, kulitKaca('gl-auth', html`<main class="gl-tengah">
      <form class="gl-form" data-f novalidate>
        ${kepalaKartu()}
        <div><h1>Portal Orang Tua</h1><p class="gl-sub">Lihat rapor ananda dengan NISN dan PIN (6–8 angka) dari wali kelas atau operator.</p></div>
        ${tabMasuk('ortu')}
        <div class="gl-field"><label for="ns">NISN ananda</label><div class="gl-input"><input id="ns" name="nisn" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="10" autocomplete="username" required
          spellcheck="false" enterkeyhint="next" aria-invalid="false" aria-describedby="ns-h" placeholder="10 digit angka">${ic('badge', 'sm')}</div>
          <small class="gl-h" id="ns-h">Ada di kartu pelajar atau rapor.</small></div>
        <div class="gl-field"><label for="pn">PIN</label><div class="gl-input"><input id="pn" name="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password" required
          spellcheck="false" enterkeyhint="go" aria-invalid="false" placeholder="PIN dari sekolah">
          <button class="gl-lihat" type="button" data-lihat aria-label="Tampilkan PIN" aria-controls="pn">${ic('visibility', 'sm')}</button></div></div>
        <div class="errmsg gl-err small" data-err id="err-ortu"></div>
        <button class="gl-btn kuning lg gl-kirim" type="submit">${ic('login', 'sm')}Lihat Rapor</button>
        <div class="gl-bantu"><span>Belum punya PIN atau lupa PIN? Minta ke wali kelas atau operator sekolah.</span>
          <span data-sk-wa="Halo operator {sekolah}, saya orang tua siswa dan lupa PIN Portal Orang Tua. Nama ananda: , kelas: " data-label="Minta PIN via WhatsApp" data-tanpa=""></span>
          <span><a href="#/privasi">Cara sekolah menjaga data ananda</a></span></div>
        <p class="gl-catatan"><span data-sk-ta></span><span>Rapor tampil setelah disetujui kepala sekolah</span></p>
      </form></main>`, { jenis: 'ortu' }));
    latarSekolah($('.gl', view));
    Sekolah.pasang(view);
    const f = $('[data-f]', view), ns = $('#ns', view), pn = $('#pn', view);
    ikatLihatSandi($('[data-lihat]', view), pn);
    f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') galatForm(f, ''); });
    f.onsubmit = async e => {
      e.preventDefault();
      const d = nilaiForm(f), btn = $('button[type=submit]', f);
      galatForm(f, '');
      d.nisn = d.nisn.replace(/\s+/g, ''); d.pin = d.pin.trim();
      if (!d.nisn || !d.pin) return galatForm(f, !d.nisn && !d.pin ? 'NISN dan PIN wajib diisi.' : !d.nisn ? 'NISN wajib diisi.' : 'PIN wajib diisi.', [!d.nisn && ns, !d.pin && pn]);
      if (!/^\d+$/.test(d.nisn)) return galatForm(f, 'NISN hanya berisi angka.', [ns]);
      btn.classList.add('busy');
      const lambat = setTimeout(() => toast('Menghubungkan ke server sekolah… pertama kali bisa sampai 10 detik.', 'info'), 3000);
      try {
        const r = await API.call('loginOrtu', { nisn: d.nisn, pin: d.pin });
        simpanSesi(r.token, r.user);
        go('/portal');
      } catch (ex) { galatForm(f, ex.message, /pin|nisn/i.test(ex.message) ? [pn] : []); }
      finally { clearTimeout(lambat); btn.classList.remove('busy'); }
    };
  }
});

route('/v/:kode', {
  judul: 'Verifikasi Rapor',
  async render(view, p) {
    mount(view, html`<div class="pub">${navPublik()}<div class="kontainer" style="max-width:640px;padding-top:40px">${skeleton(5)}</div></div>`);
    let r;
    try { r = await API.call('verifikasi', { kode: p.kode }); }
    catch (e) { r = { valid: false, pesan: e.message }; }
    if (!p.alive()) return;
    mount($('.kontainer', view), html`<div class="card pad col gap-12" style="text-align:center">
      <div style="margin:0 auto;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:${r.valid ? 'var(--ok-50)' : 'var(--err-50)'}">${ic(r.valid ? 'verified' : 'gpp_bad', 'xl ' + (r.valid ? 'ok-t' : 'err-t'))}</div>
      <h1>${r.valid ? 'Rapor Terverifikasi' : 'Tidak Terverifikasi'}</h1><p class="muted">${r.pesan}</p>
      ${r.nama ? html`<table class="tbl" style="text-align:left"><tbody>
        <tr><td class="muted">Sekolah</td><td><b>${r.sekolah}</b></td></tr><tr><td class="muted">Nama</td><td><b>${r.nama}</b></td></tr>
        <tr><td class="muted">Kelas</td><td>${r.kelas}</td></tr><tr><td class="muted">Rapor</td><td>${r.jenis} · ${r.periode}</td></tr>
        <tr><td class="muted">Rata-rata</td><td>${r.rata}</td></tr><tr><td class="muted">Diterbitkan</td><td>${tglID(String(r.diterbitkan).slice(0, 10))}</td></tr>
        <tr><td class="muted">Sidik digital</td><td class="mono small">${r.hash}…</td></tr></tbody></table>` : ''}
      <p class="xs muted">Kode: ${p.kode}</p>
      <div class="col gap-8" style="text-align:left"><span class="small muted">Cek kode lain:</span>${formCekKode()}</div></div>`);
    ikatCekKode(view);
    Sekolah.pasang(view);
  }
});

route('/panduan', {
  judul: 'Panduan Singkat',
  render(view) {
    const langkah = [
      ['Operator', 'Isi profil sekolah & periode → tambah pengguna (guru, kepala sekolah) → impor siswa → buat rombel & pilih wali kelas → atur pengampu, KKTP, dan bobot per mapel.'],
      ['Guru mapel', 'Buka "Lingkup Materi & TP", isi LM dan TP tiap mapel → isi nilai di "Grid Nilai TP & LM" (bisa tempel dari Excel) → isi STS/SAS di "Nilai Sumatif" → cek kalimat di "Capaian & Deskripsi".'],
      ['Wali kelas', 'Isi absensi, ekskul, catatan, dan kenaikan → isi kokurikuler 8 dimensi → buka "Leger & Rapor", periksa, lalu ajukan ke kepala sekolah.'],
      ['Kepala sekolah', 'Buka "Review & Persetujuan" → periksa kelengkapan & contoh rapor → setujui (konfirmasi kata sandi) atau kembalikan dengan catatan.'],
      ['Setelah disetujui', 'Wali kelas mencetak rapor sekelas (Simpan sebagai PDF di dialog cetak) → operator membuat PIN orang tua → orang tua melihat rapor di portal.']];
    mount(view, html`<div class="pub">${navPublik()}<div class="kontainer" style="max-width:820px;padding:32px 20px">
      <h1>Panduan Singkat</h1><p class="muted mt-8">Urutan kerja satu semester.</p>
      <div class="col gap-12 mt-16">${langkah.map((l, i) => html`<div class="card pad row" style="align-items:flex-start"><div class="step" style="padding:0"><div class="n">${i + 1}</div></div><div><h3>${l[0]}</h3><p class="muted mt-8">${l[1]}</p></div></div>`)}</div>
      <h2 class="mt-24" id="fitur">Fitur aplikasi</h2>
      <div class="feat mt-12">
        ${[['grid_on', 'Grid nilai mirip Excel', 'Navigasi panah/Enter/Tab, tempel langsung dari Excel (Ctrl+V), simpan otomatis per sel.'],
           ['auto_awesome', 'Deskripsi otomatis', 'Capaian tertinggi & terendah disusun dari teks TP dan predikat. Guru tetap bisa mengubah kalimatnya.'],
           ['diversity_3', 'Kokurikuler 8 dimensi', 'Capaian per dimensi profil lulusan (Permendikdasmen No. 13 Tahun 2025) dan narasi rapor otomatis.'],
           ['verified', 'Persetujuan & kunci', 'Wali kelas mengajukan, kepala sekolah menyetujui, nilai terkunci dan tercatat di audit log.'],
           ['qr_code_2', 'QR verifikasi', 'Setiap rapor yang disetujui punya kode unik untuk mengecek keaslian dokumen.'],
           ['family_restroom', 'Portal orang tua', 'Orang tua melihat rapor anaknya dengan NISN + PIN dan mengirim tanda terima.']]
          .map(f => html`<div class="card"><div class="fi">${ic(f[0])}</div><h3>${f[1]}</h3><p class="muted small mt-8">${f[2]}</p></div>`)}
      </div>
      <p class="small muted mt-12">8 dimensi profil lulusan: ${DIMENSI8.join(' · ')}.</p>
      <div class="alert mt-16">${ic('keyboard')}<div><b>Pintasan grid nilai:</b> panah/Enter/Tab pindah sel · ketik angka langsung menimpa · Delete menghapus · Ctrl+V menempel blok dari Excel · Ctrl+Z membatalkan · Esc membatalkan ketikan.</div></div>
      <p class="mt-16"><a class="btn primary" href="${S.token ? '#/beranda' : '#/'}">${ic('arrow_back', 'sm')}Kembali</a></p></div></div>`);
    Sekolah.pasang(view);
  }
});

/* ---------- v1.11.0: pemberitahuan privasi (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi) ---------- */
function isiPrivasi(i) {
  const nama = (i && i.nama) || 'Sekolah';
  const pv = (i && i.privasi) || {};
  const bulan = Number(pv.bulan) || 12;
  const wa = waOperator(i, 'Halo operator {sekolah}, saya ingin bertanya tentang data pribadi ananda di rapor digital. Nama ananda: , kelas: ');
  const kontak = [];
  if (pv.kontak) kontak.push(html`<li>${pv.kontak}</li>`);
  if (pv.email) kontak.push(html`<li>Email sekolah: <a href="mailto:${pv.email}">${pv.email}</a></li>`);
  if (pv.telepon) kontak.push(html`<li>Telepon sekolah: ${pv.telepon}</li>`);
  if (wa) kontak.push(html`<li><a href="${wa}" target="_blank" rel="noopener">WhatsApp operator sekolah</a></li>`);
  if (!kontak.length) kontak.push(html`<li>Wali kelas atau operator ${nama}.</li>`);
  const bagian = [
    ['badge', 'Siapa yang mengelola data', html`<p><b>${nama}</b> mengelola data di aplikasi rapor ini dan bertanggung jawab atasnya. Semua data tersimpan di Google Sheets milik akun Google sekolah, bukan di server pihak lain. Data tidak dijual dan tidak dipakai untuk iklan.</p>`],
    ['folder_shared', 'Data yang disimpan', html`<ul>
      <li><b>Identitas siswa:</b> nama, NIS, NISN, jenis kelamin, tempat dan tanggal lahir, agama, alamat, serta tanggal masuk, pindah, atau keluar.</li>
      <li><b>Orang tua/wali:</b> nama, pekerjaan, alamat, dan nomor HP.</li>
      <li><b>Hasil belajar:</b> nilai, deskripsi capaian, kehadiran, ekstrakurikuler, kokurikuler, catatan wali kelas, dan keputusan kenaikan kelas.</li>
      <li><b>Catatan sistem:</b> siapa mengubah nilai atau menyetujui rapor dan kapan, untuk menjaga keaslian rapor.</li></ul>`],
    ['task_alt', 'Untuk apa data dipakai', html`<ul>
      <li>Menyusun dan mencetak rapor, leger, dan buku induk siswa.</li>
      <li>Menampilkan rapor kepada orang tua di Portal Orang Tua.</li>
      <li>Menghubungi orang tua tentang rapor dan kegiatan sekolah.</li>
      <li>Membuat surat keterangan pindah bila siswa pindah sekolah, dan menyalin nilai ke aplikasi e-Rapor/Dapodik sesuai kewajiban sekolah.</li></ul>`],
    ['group', 'Siapa yang bisa melihat', html`<ul>
      <li><b>Guru mapel</b> hanya kelas dan mata pelajaran yang diampu.</li>
      <li><b>Wali kelas</b> hanya siswa di kelasnya.</li>
      <li><b>Kepala sekolah dan operator</b> seluruh data sekolah.</li>
      <li><b>Orang tua</b> hanya rapor anaknya sendiri, dengan NISN dan PIN. PIN disimpan dalam bentuk tersandi sehingga tidak bisa dibaca, termasuk oleh operator.</li>
      <li><b>Siapa saja yang memegang rapor</b> bisa mengecek keaslian rapor itu dengan kode QR. Pengecekan hanya menampilkan nama, kelas, periode, dan rata-rata nilai rapor tersebut.</li></ul>`],
    ['schedule', 'Berapa lama data disimpan', html`<ul>
      <li>Nilai, rapor, dan buku induk adalah arsip sekolah yang wajib disimpan, juga setelah siswa lulus atau pindah.</li>
      <li>Nomor HP orang tua dan PIN Portal Orang Tua dihapus <b>${bulan} bulan</b> setelah siswa pindah, keluar, atau lulus. Setelah itu portal tidak bisa dibuka lagi dengan PIN lama.</li></ul>`],
    ['how_to_reg', 'Hak orang tua dan siswa', html`<ul>
      <li>Menanyakan data apa saja yang disimpan tentang ananda.</li>
      <li>Meminta data yang salah diperbaiki, misalnya ejaan nama, tanggal lahir, atau nomor HP.</li>
      <li>Meminta nomor HP atau PIN portal dihapus lebih cepat. Nilai dan rapor tetap disimpan sebagai arsip sekolah.</li>
      <li>Menyampaikan keberatan bila data dipakai di luar tujuan di atas.</li></ul>`],
    ['support_agent', 'Hubungi sekolah', html`<p>Pertanyaan atau permintaan tentang data pribadi dapat disampaikan ke:</p><ul>${kontak}</ul>`]];
  return html`<h1>Privasi & Data Pribadi</h1>
    <p class="muted mt-8">Penjelasan singkat cara ${nama} menyimpan dan menjaga data siswa dan orang tua di aplikasi rapor digital, sesuai Undang-Undang No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.</p>
    <div class="col gap-12 mt-16 privasi">${bagian.map(b => html`<section class="card pad"><h2 class="row gap-8">${ic(b[0])}${b[1]}</h2><div class="mt-8">${b[2]}</div></section>`)}</div>`;
}
route('/privasi', {
  judul: 'Privasi & Data Pribadi',
  render(view) {
    const kembali = S.token ? (S.isOrtu ? '#/portal' : '#/beranda') : '#/';
    mount(view, html`<div class="pub">${navPublik()}<div class="kontainer" style="max-width:820px;padding:32px 20px">
      <div data-privasi>${isiPrivasi(Sekolah.dulu())}</div>
      <p class="mt-16"><a class="btn primary" href="${kembali}">${ic('arrow_back', 'sm')}Kembali</a></p></div></div>`);
    Sekolah.pasang(view);
    API.swr('infoSekolah', {}, i => { const el = $('[data-privasi]', view); if (el && el.isConnected) mount(el, isiPrivasi(i)); }, { ttl: 10 * 60e3 }).catch(() => {});
  }
});

route('/404', {
  judul: 'Tidak ditemukan',
  render(view) {
    mount(view, html`<div class="pub">${navPublik()}<div class="kontainer">${kosong('travel_explore', 'Halaman tidak ditemukan', 'Alamat yang Anda buka tidak tersedia.', html`<a class="btn primary" href="#/">Ke beranda</a>`)}</div></div>`);
    Sekolah.pasang(view);
  }
});

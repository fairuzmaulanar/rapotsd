/* ============================================================
   RaporKilat SD — app.js
   Titik masuk: service worker (PWA), tombol pasang aplikasi,
   pemulihan antrean simpan, dan render pertama.
   ============================================================ */
'use strict';

/* ---------- PWA: service worker + pemberitahuan versi baru ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(TT.url('./sw.js')).then(reg => {
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) tawarkanMuatUlang();
        });
      });
      // periksa versi baru tiap 30 menit selama aplikasi terbuka
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
      // v1.14.0 (gas-pwa-github): HP sering membiarkan aplikasi terbuka berhari-hari → periksa juga saat aplikasi dibuka lagi
      let cekTerakhir = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - cekTerakhir > 5 * 60 * 1000) { cekTerakhir = Date.now(); reg.update().catch(() => {}); }
      });
      // pembaruan yang sudah terunduh sebelum halaman ini dibuka tetap ditawarkan
      if (reg.waiting && navigator.serviceWorker.controller) tawarkanMuatUlang();
    }).catch(e => console.warn('Service worker gagal:', e));
  });
}
function tawarkanMuatUlang() {
  const el = document.createElement('div');
  el.className = 'toast info pwa-baru';
  mount(el, html`${ic('system_update')}<div><b>Versi baru tersedia</b>Muat ulang untuk memakai pembaruan.</div><button class="btn sm primary">Muat ulang</button>`);
  el.querySelector('button').onclick = async () => {
    if (Simpan.info().pending) { Simpan.flushAll(); await new Promise(r => setTimeout(r, 1500)); }
    location.reload();
  };
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  box.appendChild(el);
}

/* ---------- Tombol "Pasang aplikasi" (Add to Home Screen) ---------- */
const Pasang = (() => {
  // modern-web-guidance (pwa/install): utamakan navigator.install() bila ada; cadangan beforeinstallprompt.
  // Event prompt hanya bisa dipakai sekali → dikosongkan SEBELUM menunggu jawaban pengguna.
  let prompt = null;
  const adaInstall = typeof Navigator !== 'undefined' && 'install' in Navigator.prototype;
  const sudahTerpasang = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const btn = () => $('#btnPasang');
  /** v1.18.0: tombol di header selalu ada selama aplikasi belum terpasang; pil melayang hanya di halaman tanpa header. */
  const tandai = () => document.documentElement.classList.toggle('terpasang', sudahTerpasang() || !!LS.get('rk:terpasang'));
  const tampil = v => { const b = btn(); if (b) b.hidden = !v || !!LS.get('rk:pasang-tutup') || sudahTerpasang(); };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; LS.del('rk:terpasang'); tandai(); tampil(true); });
  window.addEventListener('appinstalled', () => { prompt = null; LS.set('rk:terpasang', 1); tandai(); tampil(false); toast('Aplikasi terpasang di perangkat Anda.', 'ok'); });
  tandai();
  if (adaInstall) tampil(true);   // skrip defer: #btnPasang sudah ada di DOM

  /** Peramban tanpa jendela pasang otomatis (iPhone/iPad, Firefox, peramban di dalam WhatsApp) → tunjukkan langkahnya. */
  function panduan() {
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const dalamApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua);
    const langkah = dalamApp ? ['Buka menu di pojok kanan atas, lalu pilih "Buka di ' + (ios ? 'Safari' : 'Chrome') + '".', 'Setelah terbuka, masuk lagi dan ketuk tombol Pasang aplikasi.']
      : ios ? ['Ketuk tombol Bagikan (kotak dengan panah ke atas) di Safari.', 'Gulir ke bawah, pilih "Tambahkan ke Layar Utama".', 'Ketuk "Tambah". Ikon aplikasi muncul di layar utama.']
      : /Android/.test(ua) ? ['Ketuk menu titik tiga di pojok kanan atas peramban.', 'Pilih "Instal aplikasi" atau "Tambahkan ke layar utama".', 'Ketuk "Instal". Ikon aplikasi muncul di layar utama.']
      : ['Buka situs ini di Chrome atau Edge.', 'Klik ikon pasang di ujung kanan kotak alamat, atau buka menu peramban dan pilih pasang aplikasi.', 'Klik "Instal". Aplikasi terbuka di jendela sendiri.'];
    modal({ judul: 'Pasang aplikasi', isi: html`<div class="col gap-12"><ol class="langkah-pasang">${langkah.map(x => html`<li>${x}</li>`)}</ol>
      <p class="small muted" style="margin:0">Jika ikon aplikasi sudah ada di perangkat ini, buka saja dari ikon tersebut.</p></div>`,
      aksi: [{ label: 'Mengerti', kelas: 'primary', nilai: null }] });
  }
  async function mulai() {
    if (adaInstall) {
      try { await navigator.install(); tampil(false); return; }   // dipanggil langsung di klik (butuh aktivasi pengguna)
      catch (ex) { if (ex && ex.name === 'AbortError') return; }
    }
    if (!prompt) return panduan();
    const p = prompt; prompt = null; tampil(false);
    p.prompt();
    await p.userChoice;
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#btnPasang [data-tutup]')) { LS.set('rk:pasang-tutup', 1); tampil(false); return; }
    if (e.target.closest('[data-pasang]')) mulai();
  });
  return { bisa: () => !!prompt || adaInstall };
})();

/* ---------- Lembar rapor menyesuaikan lebar layar (tanpa geser horizontal) ---------- */
(() => {
  if (!('ResizeObserver' in window)) return;
  const ro = new ResizeObserver(es => es.forEach(en => {
    const st = en.target, p = st.querySelector('.paper');
    if (!p) return;
    const lebarKertas = p.offsetWidth || 794;           // 210 mm ≈ 794 px
    const ruang = st.clientWidth - 16;
    st.style.setProperty('--fit', Math.min(1, Math.max(0.3, ruang / lebarKertas)).toFixed(3));
  }));
  const pantau = () => $$('.paper-stage:not([data-fit])').forEach(st => { st.dataset.fit = '1'; ro.observe(st); });
  new MutationObserver(pantau).observe(document.body, { childList: true, subtree: true });
})();

/* ---------- v1.12 · Tabel daftar → kartu di layar sempit ----------
   modern-web-guidance (responsive-table): tiap sel diberi label dari judul kolomnya (data-label),
   CSS @container menampilkannya sebagai kartu bila lebar tabel sempit. Tabel tetap <table> asli. */
(() => {
  const teksJudul = th => [...th.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !n.matches('select, input, button, .ic'))).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const labeli = tbl => {
    const ths = [...tbl.querySelectorAll('thead tr:last-child th')];
    if (!ths.length) return;
    const judul = ths.map(teksJudul);
    let pertama = judul.findIndex(j => j && !/^(no|urut)$/i.test(j));   // kolom utama (nama) → judul kartu
    tbl.querySelectorAll('tbody tr').forEach(tr => {
      if (tr.dataset.kartu) return;
      tr.dataset.kartu = '1';
      [...tr.children].forEach((td, i) => {
        if (td.colSpan > 1) return;
        td.dataset.label = judul[i] || '';
        if (i === pertama) td.classList.add('k-judul');
        else if (!judul[i] && i === tr.children.length - 1) td.classList.add('k-aksi');
        else if (/^(no|urut)$/i.test(judul[i] || '')) td.classList.add('k-no');
      });
    });
  };
  let jadwal = 0;
  const pantau = () => { if (!jadwal) jadwal = requestAnimationFrame(() => { jadwal = 0; document.querySelectorAll('table.kartu-hp').forEach(labeli); }); };
  new MutationObserver(pantau).observe(document.body, { childList: true, subtree: true });
})();

/* ---------- Galat tak tertangkap → beri tahu pengguna, jangan diam ---------- */
window.addEventListener('unhandledrejection', e => {
  const m = e.reason && e.reason.message;
  if (m && !/AbortError|Load failed/.test(m)) toast(m, 'err');
  // galat dari server sudah punya kode (dan sudah tercatat di server); yang tanpa kode = galat JavaScript
  if (m && !e.reason.code) LaporGalat(m, '', e.reason.stack);
});
window.addEventListener('error', e => {
  if (!e.message) return;
  LaporGalat(e.message, String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0) + ':' + (e.colno || 0), e.error && e.error.stack);
});

/* ---------- Anti clickjacking ----------
   GitHub Pages tidak bisa mengirim header X-Frame-Options / frame-ancestors, jadi aplikasi menolak tampil
   di dalam bingkai (iframe) situs lain — mencegah pengguna ditipu mengeklik tombol yang disamarkan. */
function dibingkai() { try { return window.top !== window.self; } catch (e) { return true; } }

/* ---------- Mulai ---------- */
(function mulai() {
  if (dibingkai()) {
    const v = $('#view') || document.body;
    mount(v, html`<div class="kosong" style="padding:40px 20px;text-align:center"><h2>Buka langsung di browser</h2>
      <p class="muted">Demi keamanan, aplikasi rapor tidak bisa dibuka di dalam situs lain.</p>
      <a class="btn primary" href="${location.href}" target="_blank" rel="noopener">Buka di tab baru</a></div>`);
    return;
  }
  if (S.token && !S.isOrtu) Simpan.pulihkan();
  if (!location.hash || location.hash === '#') {
    history.replaceState(null, '', '#' + (S.token ? (S.isOrtu ? '/portal' : '/beranda') : '/'));
  }
  render();
  // P1.2: bangunkan server Apps Script selagi orang membaca halaman / mengetik sandi
  if (!S.token && window.CONFIG && CONFIG.GAS_URL && !/GANTI_DENGAN/.test(CONFIG.GAS_URL)) {
    fetch(CONFIG.GAS_URL + '?action=ping').catch(() => {});
  }
})();

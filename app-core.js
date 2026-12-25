// ============================================================================
// ASIX RENTAL MOBIL SENDIRI (ASX-RNT) — Hybrid White-Label v1.1
// File Frontend 3 dari 5: app-core.js
//
// Tanggung jawab:
// - State global (window.APP), koneksi API dual-mode (?api= / localStorage)
// - Layar Onboarding 7 Elemen Standar Asix Studio + Validasi `ping`
// - Pop-Up Ikon Kunci Khusus Owner (Ganti Backend / Putus & Reset)
// - Tema Light/Dark + Custom Color Picker Auto-Kontras (Luminance)
// - Favicon, Apple Touch Icon, Running Text Sticky & Hero Executive Reveal
// - Cache lokal instan (stale-while-revalidate) & Sesi persisten
// - Generator Kartu QR Code Katalog Penyewa (Canvas -> Unduh PNG)
// - Utilitas Modal, Lightbox, Toast, Kompresi Gambar & Password Toggle
// ============================================================================

(function () {
  'use strict';

  var LS_KEYS = {
    API_URL: 'asix_rnt_api_url_v1',
    THEME: 'asix_rnt_theme_v1',
    SIDEBAR: 'asix_rnt_sidebar_collapsed_v1',
    SESSION_PREFIX: 'asix_rnt_sess_',
    CACHE_PREFIX: 'asix_rnt_cache_',
    VIEW_PREFIX: 'asix_rnt_view_'
  };

  var DEFAULT_PENGATURAN = {
    nama_rental: 'Asix Rental Mobil',
    tagline: 'Sewa Mobil Nyaman, Aman & Terpercaya',
    hero_subjudul: 'Pilihan armada terawat, harga transparan, lepas kunci atau dengan sopir berpengalaman. Booking instan tanpa perlu membuat akun.',
    promo_banner: 'Sewa Harian & Mingguan — Booking Instan 24 Jam',
    pengumuman: '',
    wa_admin: '6285113148357',
    wa_support: '0851-1314-8357',
    logo_url: 'placeholder',
    qris_url: '',
    theme: 'light',
    accent_color: '#0D9488',
    jam_operasional: 'Setiap Hari, 07.00 - 22.00 WIB (Booking Online 24 Jam)',
    link_medsos: '{"instagram":"","tiktok":"","facebook":""}',
    nama_garasi: 'Garasi Utama Asix Rental Mobil',
    alamat_garasi: 'Alamat garasi belum diatur',
    lokasi_koordinat: '-7.4539179, 112.6833862',
    rekening_info: '-',
    syarat_ketentuan: '-',
    biaya_antar: '50000',
    tarif_sopir_harian: '150000'
  };

  window.APP = {
    apiUrl: '',
    deploymentId: '',
    token: '',
    user: null,
    pengaturan: Object.assign({}, DEFAULT_PENGATURAN),
    publicFleet: { items: [], page: 1, hasMore: false, loading: false },
    adminArmada: { items: [], page: 1, hasMore: false },
    adminBookings: { items: [], page: 1, hasMore: false },
    adminPelanggan: { items: [], page: 1, hasMore: false },
    adminSopir: [],
    selectedArmada: null,
    lastBookingSukses: null,
    uploads: {
      bk_ktp: '',
      bk_sim: '',
      bk_bukti: '',
      arm_utama: '',
      arm_galeri: [],
      logo: '',
      reset_logo: false,
      qris: '',
      reset_qris: false
    },
    confirmCallback: null
  };

  // ==========================================================================
  // 1. PARSER KONEKSI DUAL-MODE (FULL URL /exec ATAU ID DEPLOYMENT AKfycb...)
  // ==========================================================================

  function parseBackendInput(raw) {
    var val = String(raw || '').trim();
    if (!val) return null;

    // Jika ditempel link full Apps Script: https://script.google.com/macros/s/{ID}/exec
    var mUrl = val.match(/https?:\/\/script\.google\.com\/macros\/(?:u\/\d+\/)?s\/([a-zA-Z0-9_-]{20,})\/exec/i);
    if (mUrl && mUrl[1]) {
      return {
        deploymentId: mUrl[1],
        apiUrl: 'https://script.google.com/macros/s/' + mUrl[1] + '/exec'
      };
    }

    // Jika ditempel link Vercel yang berisi ?api=...
    if (val.indexOf('api=') !== -1) {
      try {
        var u = new URL(val);
        var pApi = u.searchParams.get('api');
        if (pApi) return parseBackendInput(pApi);
      } catch (e) {}
    }

    // Jika ditempel ID Deployment saja (contoh: AKfycb...)
    if (/^[a-zA-Z0-9_-]{20,}$/.test(val)) {
      return {
        deploymentId: val,
        apiUrl: 'https://script.google.com/macros/s/' + val + '/exec'
      };
    }

    // Fallback URL https generik
    if (/^https:\/\/.+\/exec(\?.*)?$/i.test(val)) {
      var cleanUrl = val.split('?')[0];
      return {
        deploymentId: cleanUrl,
        apiUrl: cleanUrl
      };
    }

    return null;
  }

  function storageKey(prefix) {
    var suffix = (window.APP.deploymentId || 'default').slice(-24);
    return prefix + suffix;
  }

  function saveBackendConnection(parsed) {
    window.APP.apiUrl = parsed.apiUrl;
    window.APP.deploymentId = parsed.deploymentId;
    try {
      localStorage.setItem(LS_KEYS.API_URL, parsed.apiUrl);
    } catch (e) {}
  }

  function saveSessionLocal(token, user, viewMode) {
    window.APP.token = token || '';
    window.APP.user = user || null;
    try {
      var kSess = storageKey(LS_KEYS.SESSION_PREFIX);
      var kView = storageKey(LS_KEYS.VIEW_PREFIX);
      if (token && user) {
        localStorage.setItem(kSess, JSON.stringify({ token: token, user: user }));
        if (viewMode) localStorage.setItem(kView, viewMode);
      } else {
        localStorage.removeItem(kSess);
        localStorage.setItem(kView, 'public');
      }
    } catch (e) {}
  }

  function saveActiveViewMode(mode) {
    try {
      localStorage.setItem(storageKey(LS_KEYS.VIEW_PREFIX), mode || 'public');
    } catch (e) {}
  }

  function readSessionLocal() {
    try {
      var raw = localStorage.getItem(storageKey(LS_KEYS.SESSION_PREFIX));
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.token ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function readActiveViewMode() {
    try {
      return localStorage.getItem(storageKey(LS_KEYS.VIEW_PREFIX)) || 'public';
    } catch (e) {
      return 'public';
    }
  }

  function savePublicCache(initRes) {
    try {
      localStorage.setItem(storageKey(LS_KEYS.CACHE_PREFIX), JSON.stringify({
        ts: Date.now(),
        data: initRes
      }));
    } catch (e) {}
  }

  function readPublicCache() {
    try {
      var raw = localStorage.getItem(storageKey(LS_KEYS.CACHE_PREFIX));
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return obj && obj.data ? obj.data : null;
    } catch (e) {
      return null;
    }
  }

  // ==========================================================================
  // 2. REST API CLIENT (TANPA API_TOKEN STATIS — SESUAI Code.gs)
  // ==========================================================================

  function apiCall(action, args, onSuccess, onError, customUrl) {
    var targetUrl = customUrl || window.APP.apiUrl;
    if (!targetUrl) {
      var errNoUrl = new Error('Backend Apps Script belum terhubung.');
      if (onError) onError(errNoUrl);
      return;
    }

    fetch(targetUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: action,
        args: Array.isArray(args) ? args : []
      })
    })
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error('Server mengembalikan status HTTP ' + resp.status + '.');
        }
        return resp.text();
      })
      .then(function (rawText) {
        var data = null;
        try {
          data = JSON.parse(rawText);
        } catch (parseErr) {
          throw new Error('Respon server bukan JSON. Pastikan Web App Apps Script di-deploy dengan akses Anyone.');
        }

        if (data && data.ok === false && !data.success) {
          var errMsg = data.message || data.error || 'Permintaan ditolak server.';
          if (errMsg.indexOf('Sesi berakhir') !== -1 || errMsg.indexOf('tidak valid') !== -1) {
            saveSessionLocal('', null, 'public');
          }
          showToast(errMsg, 'error');
          if (onError) onError(new Error(errMsg));
          return;
        }

        if (onSuccess) onSuccess(data);
      })
      .catch(function (err) {
        var msg = (err && err.message) ? err.message : 'Koneksi ke server gagal. Periksa internet atau URL Apps Script.';
        showToast(msg, 'error');
        if (onError) onError(err);
      });
  }

  // ==========================================================================
  // 3. HELPER UMUM (XSS ESCAPE, RUPIAH, TANGGAL, TOAST, MODAL, KOMPRESI)
  // ==========================================================================

  function escHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRupiah(angka) {
    var n = Math.round(Number(angka) || 0);
    var neg = n < 0 ? '-Rp ' : 'Rp ';
    return neg + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function normalizePhoneDigits(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (!d) return '6285113148357';
    if (d.indexOf('0') === 0) return '62' + d.substring(1);
    if (d.indexOf('8') === 0) return '62' + d;
    return d;
  }

  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function addDaysIso(isoStr, days) {
    var dt = new Date(isoStr + 'T00:00:00');
    dt.setDate(dt.getDate() + days);
    return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
  }

  function showToast(msg, type) {
    var wrap = document.getElementById('toastContainer');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'ar-toast ' + (type || 'info');
    var icon = type === 'success' ? 'check_circle' : (type === 'error' ? 'error' : 'info');
    el.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">' + icon + '</span><span>' + escHtml(msg) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () { el.classList.add('show'); }, 15);
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
    }, 3600);
  }

  function setBtnLoading(btnId, loading, textLoading) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    if (loading) {
      if (!btn.getAttribute('data-orig-html')) {
        btn.setAttribute('data-orig-html', btn.innerHTML);
      }
      btn.disabled = true;
      btn.innerHTML = '<span class="ar-spinner"></span><span>' + escHtml(textLoading || 'Memproses...') + '</span>';
    } else {
      btn.disabled = false;
      var orig = btn.getAttribute('data-orig-html');
      if (orig) {
        btn.innerHTML = orig;
        btn.removeAttribute('data-orig-html');
      }
    }
  }

  function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg || 'Berhasil disalin.', 'success');
      }, function () {
        fallbackCopyText(text, successMsg);
      });
    } else {
      fallbackCopyText(text, successMsg);
    }
  }

  function fallbackCopyText(text, successMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Berhasil disalin.', 'success');
    } catch (e) {
      showToast('Gagal menyalin otomatis. Salin manual ya.', 'error');
    }
    document.body.removeChild(ta);
  }

  function getStatusBadgeClass(status) {
    var s = String(status || '').toLowerCase();
    if (s === 'tersedia' || s === 'selesai' || s === 'langganan' || s === 'lunas') return 'ar-badge-success';
    if (s === 'menunggu konfirmasi' || s === 'bertugas' || s === 'dp') return 'ar-badge-warning';
    if (s === 'sedang disewa' || s === 'ditolak' || s === 'blacklist' || s === 'maintenance' || s === 'belum bayar') return 'ar-badge-danger';
    if (s === 'dikonfirmasi' || s === 'sedang berjalan') return 'ar-badge-info';
    return 'ar-badge-dark';
  }

  // Modal, Lightbox, Confirm & Password Eye
  function openModal(id) {
    var el = document.getElementById(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }

  function openConfirmModal(message, onOk) {
    var msgEl = document.getElementById('confirmMessage');
    if (msgEl) msgEl.textContent = message;
    window.APP.confirmCallback = onOk;
    openModal('modalConfirm');
  }

  function openLightbox(url, title) {
    if (!url) return;
    document.getElementById('lightboxTitle').textContent = title || 'Preview Dokumen';
    document.getElementById('lightboxImg').src = url;
    document.getElementById('lightboxOpenTab').href = url;
    openModal('modalLightbox');
  }

  function togglePasswordVis(inputId, btnEl) {
    var input = document.getElementById(inputId);
    if (!input) return;
    var isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    var iconSpan = btnEl.querySelector('.material-symbols-rounded');
    if (iconSpan) iconSpan.textContent = isHidden ? 'visibility_off' : 'visibility';
  }

  // Kompresi Gambar di Browser (<canvas>)
  function compressImageFile(file, maxSideInput, callback) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      showToast('File harus berupa gambar (JPG/PNG/WEBP).', 'error');
      return;
    }
    var maxSide = Number(maxSideInput) || 800;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var w = img.width;
        var h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w > h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        var isPngLogo = maxSide <= 400 && file.type === 'image/png';
        var dataUrl = isPngLogo ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.78);
        callback(dataUrl);
      };
      img.onerror = function () {
        showToast('Gagal memproses file gambar.', 'error');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handlePreviewCompressFile(inputEl, previewId, storeKey, maxSide) {
    if (!inputEl.files || !inputEl.files[0]) return;
    compressImageFile(inputEl.files[0], maxSide || 800, function (dataUrl) {
      window.APP.uploads[storeKey] = dataUrl;
      if (storeKey === 'logo') window.APP.uploads.reset_logo = false;
      if (storeKey === 'qris') window.APP.uploads.reset_qris = false;
      var img = document.getElementById(previewId);
      if (img) {
        img.src = dataUrl;
        img.classList.remove('ar-hidden');
      }
      showToast('Gambar berhasil dikompres & siap dikirim.', 'success');
    });
  }

  function handleArmadaGaleriUpload(inputEl) {
    var files = inputEl.files;
    if (!files || files.length === 0) return;
    window.APP.uploads.arm_galeri = [];
    var maxFiles = Math.min(3, files.length);
    var doneCount = 0;
    for (var i = 0; i < maxFiles; i++) {
      compressImageFile(files[i], 800, function (dataUrl) {
        window.APP.uploads.arm_galeri.push(dataUrl);
        doneCount++;
        var lbl = document.getElementById('armGaleriCount');
        if (lbl) lbl.textContent = doneCount + ' foto galeri baru siap diunggah.';
      });
    }
  }

  // ==========================================================================
  // 4. TEMA DINAMIS, AUTO-KONTRAS LUMINANCE, FAVICON, RUNNING TEXT & HERO
  // ==========================================================================

  function hexToRgb(hex) {
    var clean = String(hex || '#0D9488').replace('#', '');
    if (clean.length !== 6) clean = '0D9488';
    return {
      r: parseInt(clean.substring(0, 2), 16) || 13,
      g: parseInt(clean.substring(2, 4), 16) || 148,
      b: parseInt(clean.substring(4, 6), 16) || 136
    };
  }

  function darkenHex(hex, amount) {
    var rgb = hexToRgb(hex);
    var f = 1 - (amount || 0.14);
    var r = Math.max(0, Math.round(rgb.r * f));
    var g = Math.max(0, Math.round(rgb.g * f));
    var b = Math.max(0, Math.round(rgb.b * f));
    return '#' + ('0' + r.toString(16)).slice(-2) + ('0' + g.toString(16)).slice(-2) + ('0' + b.toString(16)).slice(-2);
  }

  function applyAccentColor(hexColor) {
    var valid = /^#[0-9A-Fa-f]{6}$/.test(hexColor || '') ? hexColor : '#0D9488';
    var rgb = hexToRgb(valid);
    // Hitung relative luminance untuk auto-kontras teks tombol/badge
    var luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    var onAccent = luminance > 0.62 ? '#0F172A' : '#FFFFFF';

    var root = document.documentElement;
    root.style.setProperty('--brand-accent', valid);
    root.style.setProperty('--brand-accent-hover', darkenHex(valid, 0.15));
    root.style.setProperty('--brand-accent-rgb', rgb.r + ', ' + rgb.g + ', ' + rgb.b);
    root.style.setProperty('--brand-on-accent', onAccent);

    var metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) metaTheme.setAttribute('content', valid);
  }

  function applyTheme(mode, saveLocal) {
    var finalMode = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', finalMode);
    var iconName = finalMode === 'dark' ? 'light_mode' : 'dark_mode';
    ['pubThemeIcon', 'adminThemeIcon', 'sopirThemeIcon'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = iconName;
    });
    if (saveLocal) {
      try { localStorage.setItem(LS_KEYS.THEME, finalMode); } catch (e) {}
    }
  }

  function toggleAppTheme() {
    var cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark', true);
  }

  function updateDynamicFavicon(logoUrl) {
    var fav = document.getElementById('appFavicon');
    var apple = document.getElementById('appAppleIcon');
    if (!logoUrl || logoUrl === 'placeholder') {
      if (fav) fav.href = '/icon-192.png';
      if (apple) apple.href = '/icon-192.png';
      return;
    }
    var iconUrl = logoUrl;
    if (iconUrl.indexOf('lh3.googleusercontent.com/d/') !== -1 && iconUrl.indexOf('=s') === -1) {
      iconUrl = iconUrl + '=s192';
    }
    if (fav) fav.href = iconUrl;
    if (apple) apple.href = iconUrl;
  }

  function renderRunningText(text) {
    var bar = document.getElementById('runningTextBar');
    var track = document.getElementById('runningTextTrack');
    if (!bar || !track) return;
    var clean = String(text || '').trim();
    if (!clean) {
      bar.classList.add('ar-hidden');
      track.innerHTML = '';
      return;
    }
    var itemHtml = '<span class="ar-running-item"><span class="material-symbols-rounded" aria-hidden="true">campaign</span><span>' + escHtml(clean) + '</span></span>';
    // Duplikasi 4x agar marquee berjalan langsung mulus tanpa jeda kosong
    track.innerHTML = itemHtml + itemHtml + itemHtml + itemHtml;
    bar.classList.remove('ar-hidden');
  }

  function renderHeroBrandExecutive(brandName) {
    var wrap = document.getElementById('heroBrandAnimated');
    if (!wrap) return;
    var words = String(brandName || 'ASIX RENTAL MOBIL').trim().split(/\s+/).filter(Boolean);
    var html = '';
    var charIdx = 0;
    for (var i = 0; i < words.length; i++) {
      var charsHtml = '';
      var word = words[i];
      for (var c = 0; c < word.length; c++) {
        charsHtml += '<span class="ar-hero-char" style="--c:' + charIdx + ';">' + escHtml(word.charAt(c)) + '</span>';
        charIdx++;
      }
      html += '<span class="ar-hero-word">' + charsHtml + '</span>' + (i < words.length - 1 ? ' ' : '');
      charIdx++;
    }
    html += '<span class="ar-hero-underline" aria-hidden="true"></span>';
    wrap.innerHTML = html;
  }

  function parseMedsosObj(raw) {
    var out = { instagram: '', tiktok: '', facebook: '' };
    if (!raw) return out;
    var obj = raw;
    if (typeof raw === 'string') {
      try { obj = JSON.parse(raw); } catch (e) { return out; }
    }
    if (obj && typeof obj === 'object') {
      out.instagram = String(obj.instagram || '').trim();
      out.tiktok = String(obj.tiktok || '').trim();
      out.facebook = String(obj.facebook || '').trim();
    }
    return out;
  }

  function normalizeSocialUrl(raw, platform) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (s.indexOf('.') !== -1) return 'https://' + s;
    var handle = s.replace(/^@+/, '');
    if (platform === 'instagram') return 'https://instagram.com/' + handle;
    if (platform === 'tiktok') return 'https://tiktok.com/@' + handle;
    if (platform === 'facebook') return 'https://facebook.com/' + handle;
    return 'https://' + s;
  }

  function renderInfoRentalPanel(cfg, logoInner) {
    var brandName = cfg.nama_rental || 'Asix Rental Mobil';
    var tagline = cfg.tagline || 'Sewa Mobil Nyaman, Aman & Terpercaya';
    var jamOp = cfg.jam_operasional || 'Setiap Hari, 07.00 - 22.00 WIB (Booking Online 24 Jam)';
    var namaGarasi = cfg.nama_garasi || ('Garasi ' + brandName);
    var alamat = cfg.alamat_garasi || '-';
    var waAdminDigits = normalizePhoneDigits(cfg.wa_admin);
    var waDisplay = String(cfg.wa_admin || waAdminDigits).trim();

    var elLogo = document.getElementById('infoLogoWrap');
    var elNama = document.getElementById('infoNamaRental');
    var elTag = document.getElementById('infoTagline');
    var elJam = document.getElementById('infoJamOperasional');
    var elWaText = document.getElementById('infoWaAdminText');
    var elWaBtn = document.getElementById('infoWaAdminBtn');
    var elGarasiRingkas = document.getElementById('infoNamaGarasiRingkas');
    var elAlamatSingkat = document.getElementById('infoAlamatSingkat');
    var elSocial = document.getElementById('infoSocialWrap');

    if (elLogo && logoInner) elLogo.innerHTML = logoInner;
    if (elNama) elNama.textContent = brandName;
    if (elTag) elTag.textContent = tagline;
    if (elJam) elJam.textContent = jamOp;
    if (elWaText) elWaText.textContent = '+' + waAdminDigits.replace(/^62/, '62 ');
    if (elWaBtn) {
      elWaBtn.href = 'https://wa.me/' + waAdminDigits + '?text=' + encodeURIComponent('Halo Admin ' + brandName + ', saya ingin menanyakan info sewa mobil.');
    }
    if (elGarasiRingkas) elGarasiRingkas.textContent = namaGarasi;
    if (elAlamatSingkat) elAlamatSingkat.textContent = alamat;

    if (elSocial) {
      var medsos = parseMedsosObj(cfg.link_medsos);
      var links = [
        { key: 'instagram', label: 'Instagram', icon: 'photo_camera', url: normalizeSocialUrl(medsos.instagram, 'instagram') },
        { key: 'tiktok', label: 'TikTok', icon: 'music_note', url: normalizeSocialUrl(medsos.tiktok, 'tiktok') },
        { key: 'facebook', label: 'Facebook', icon: 'thumb_up', url: normalizeSocialUrl(medsos.facebook, 'facebook') }
      ];
      var html = '';
      for (var i = 0; i < links.length; i++) {
        if (!links[i].url) continue;
        html += '<a href="' + escHtml(links[i].url) + '" target="_blank" rel="noopener noreferrer" class="ar-social-btn">' +
          '<span class="material-symbols-rounded" style="font-size:16px;" aria-hidden="true">' + links[i].icon + '</span>' +
          '<span>' + links[i].label + '</span>' +
        '</a>';
      }
      elSocial.innerHTML = html;
      elSocial.classList.toggle('ar-hidden', !html);
    }
  }

  function updateLokasiPanel(cfg) {
    var namaGarasi = cfg.nama_garasi || ('Garasi ' + (cfg.nama_rental || 'Rental Mobil'));
    var alamat = cfg.alamat_garasi || '-';
    var koord = String(cfg.lokasi_koordinat || '-7.4539179, 112.6833862').trim();
    var queryEncoded = encodeURIComponent(koord);

    var elNama = document.getElementById('lokasiNamaGarasi');
    var elAlamat = document.getElementById('lokasiAlamatGarasi');
    var elKoord = document.getElementById('lokasiKoordinatText');
    var iframe = document.getElementById('lokasiMapIframe');
    var btnDir = document.getElementById('btnMapsDirection');
    var btnOpen = document.getElementById('btnMapsOpen');

    if (elNama) elNama.textContent = namaGarasi;
    if (elAlamat) elAlamat.textContent = alamat;
    if (elKoord) elKoord.textContent = koord;
    if (iframe) iframe.src = 'https://maps.google.com/maps?q=' + queryEncoded + '&z=16&output=embed';
    if (btnDir) btnDir.href = 'https://www.google.com/maps/dir/?api=1&destination=' + queryEncoded;
    if (btnOpen) btnOpen.href = 'https://www.google.com/maps?q=' + queryEncoded;
  }

  function applyBrandingPengaturan(cfg) {
    if (!cfg) return;
    window.APP.pengaturan = Object.assign({}, DEFAULT_PENGATURAN, cfg);
    var p = window.APP.pengaturan;

    // Title & Meta PWA
    var brandName = p.nama_rental || 'Asix Rental Mobil';
    document.title = brandName + (p.tagline ? ' — ' + p.tagline : '');
    var metaAppTitle = document.getElementById('metaAppTitle');
    if (metaAppTitle) metaAppTitle.setAttribute('content', brandName.slice(0, 18));

    // Accent color & default theme (hormati pilihan lokal user jika sudah pernah toggle manual)
    applyAccentColor(p.accent_color || '#0D9488');
    var localTheme = null;
    try { localTheme = localStorage.getItem(LS_KEYS.THEME); } catch (e) {}
    applyTheme(localTheme || p.theme || 'light', false);

    // Logo & Favicon Dinamis
    updateDynamicFavicon(p.logo_url);
    var logoInner = (p.logo_url && p.logo_url !== 'placeholder')
      ? '<img src="' + escHtml(p.logo_url) + '" alt="Logo ' + escHtml(brandName) + '" referrerpolicy="no-referrer" loading="lazy" onerror="this.parentNode.innerHTML=\'<span class=\\\'material-symbols-rounded\\\'>directions_car</span>\'">'
      : '<span class="material-symbols-rounded" aria-hidden="true">directions_car</span>';

    ['navLogoWrap', 'adminLogoWrap'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = logoInner;
    });

    // Teks Header, Sidebar, Hero & Running Text
    var elNavTitle = document.getElementById('navBrandTitle');
    var elNavTag = document.getElementById('navBrandTagline');
    var elAdmTitle = document.getElementById('adminBrandTitle');
    var elSopirTitle = document.getElementById('sopirPortalBrand');
    if (elNavTitle) elNavTitle.textContent = brandName;
    if (elNavTag) elNavTag.textContent = p.tagline || 'Sewa Mobil Nyaman, Aman & Terpercaya';
    if (elAdmTitle) elAdmTitle.textContent = brandName;
    if (elSopirTitle) elSopirTitle.textContent = 'Portal Sopir — ' + brandName;

    var elPromo = document.getElementById('heroPromoText');
    var elHeroSub = document.getElementById('heroSubText');
    if (elPromo) elPromo.textContent = p.promo_banner || 'Sewa Harian & Mingguan — Booking Instan 24 Jam';
    if (elHeroSub) elHeroSub.textContent = p.hero_subjudul || DEFAULT_PENGATURAN.hero_subjudul;
    renderHeroBrandExecutive(brandName);
    renderRunningText(p.pengumuman);

    // Info Rental, Lokasi, S&K, Rekening, Biaya & Kartu QR Publik
    updateLokasiPanel(p);
    renderInfoRentalPanel(p, logoInner);
    renderRentalQrCard();
    var elSk = document.getElementById('skPublicText');
    var elRek = document.getElementById('rekeningPublicText');
    var elAntar = document.getElementById('infoBiayaAntar');
    var elSopir = document.getElementById('infoTarifSopir');
    if (elSk) elSk.textContent = p.syarat_ketentuan || '-';
    if (elRek) elRek.textContent = p.rekening_info || '-';
    if (elAntar) elAntar.textContent = formatRupiah(p.biaya_antar || 0);
    if (elSopir) elSopir.textContent = formatRupiah(p.tarif_sopir_harian || 0);

    // Floating WA Admin Rental
    var waAdminDigits = normalizePhoneDigits(p.wa_admin);
    var waFab = document.getElementById('waFloatingBtn');
    var waFabLbl = document.getElementById('waFabLabel');
    if (waFab) {
      waFab.href = 'https://wa.me/' + waAdminDigits + '?text=' + encodeURIComponent('Halo Admin ' + brandName + ', saya ingin menanyakan ketersediaan sewa mobil.');
    }
    if (waFabLbl) waFabLbl.textContent = 'Chat Admin';

    // Watermark WA Support (default 0851-1314-8357, bisa diubah klien)
    var waSupportDisp = String(p.wa_support || '0851-1314-8357').trim() || '0851-1314-8357';
    var waSupportDigits = normalizePhoneDigits(waSupportDisp);
    var wmLink = document.getElementById('pubWatermarkLink');
    var wmWa = document.getElementById('pubWatermarkWa');
    if (wmLink) wmLink.href = 'https://wa.me/' + waSupportDigits;
    if (wmWa) wmWa.textContent = waSupportDisp;
  }

  function syncColorHexInput(val) {
    var hex = document.getElementById('setAccentHex');
    if (hex) hex.value = String(val || '#0D9488').toUpperCase();
    applyAccentColor(val);
  }

  function syncColorPickerInput(val) {
    var v = String(val || '').trim();
    if (v && v.charAt(0) !== '#') v = '#' + v;
    if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
      var picker = document.getElementById('setAccentColor');
      if (picker) picker.value = v;
      applyAccentColor(v);
    }
  }

  // ==========================================================================
  // 5. KARTU QR CODE KATALOG PENYEWA (CANVAS -> PNG SIAP CETAK / SHARE WA)
  // ==========================================================================

  function getRentalShareUrl() {
    var base = window.location.origin + window.location.pathname;
    if (base.indexOf('index.html') !== -1) base = base.replace('index.html', '');
    var code = window.APP.deploymentId || window.APP.apiUrl;
    return base + '?api=' + encodeURIComponent(code);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawQrCardBase(ctx, W, H, accent, brandName, tagline, qrUrl, logoImg) {
    // Background putih bersih
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Header gradient warna brand
    var grad = ctx.createLinearGradient(0, 0, W, 200);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 195);

    // Lingkaran Logo / Inisial di tengah atas
    var cx = W / 2;
    var cy = 74;
    var rad = 38;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();

    if (logoImg) {
      ctx.drawImage(logoImg, cx - rad, cy - rad, rad * 2, rad * 2);
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(brandName.slice(0, 2).toUpperCase(), cx, cy + 2);
    }
    ctx.restore();

    // Nama Rental & Tagline
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 28px sans-serif';
    ctx.fillText(brandName.slice(0, 30), cx, 148);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '500 15px sans-serif';
    ctx.fillText(String(tagline || 'Booking Instan & Katalog Armada').slice(0, 48), cx, 174);

    // Kotak Bingkai QR
    var qrBoxSize = 356;
    var qrBoxX = (W - qrBoxSize) / 2;
    var qrBoxY = 228;
    ctx.save();
    drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.restore();

    // Gambar Matriks QR Code Tajam
    if (typeof window.qrcode === 'function') {
      var qr = window.qrcode(0, 'M');
      qr.addData(qrUrl);
      qr.make();
      var count = qr.getModuleCount();
      var innerSize = 308;
      var cell = innerSize / count;
      var startX = qrBoxX + (qrBoxSize - innerSize) / 2;
      var startY = qrBoxY + (qrBoxSize - innerSize) / 2;

      ctx.fillStyle = '#0F172A';
      for (var r = 0; r < count; r++) {
        for (var c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(
              Math.floor(startX + c * cell),
              Math.floor(startY + r * cell),
              Math.ceil(cell),
              Math.ceil(cell)
            );
          }
        }
      }
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = '600 16px sans-serif';
      ctx.fillText('Memuat generator QR Code...', cx, qrBoxY + 178);
    }

    // Teks Instruksi Scan
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 22px sans-serif';
    ctx.fillText('SCAN UNTUK LIHAT ARMADA', cx, 634);
    ctx.fillStyle = '#475569';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('Booking Instan & Cek Harga Real-Time Tanpa Aplikasi', cx, 664);

    // Garis pemisah halus & Watermark Asix Studio
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(60, 704);
    ctx.lineTo(W - 60, 704);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Powered by Asix Studio  •  ' + (window.APP.pengaturan.wa_support || '0851-1314-8357'), cx, 742);
  }

  function renderSingleQrCanvas(canvas, skipRemoteLogo) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = canvas.width;
    var H = canvas.height;
    var p = window.APP.pengaturan || DEFAULT_PENGATURAN;
    var accent = /^#[0-9A-Fa-f]{6}$/.test(p.accent_color || '') ? p.accent_color : '#0D9488';
    var brandName = p.nama_rental || 'Asix Rental Mobil';
    var qrUrl = getRentalShareUrl();

    // Render instan dulu tanpa menunggu logo eksternal
    drawQrCardBase(ctx, W, H, accent, brandName, p.tagline, qrUrl, null);

    if (!skipRemoteLogo && p.logo_url && p.logo_url !== 'placeholder') {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          drawQrCardBase(ctx, W, H, accent, brandName, p.tagline, qrUrl, img);
        } catch (e) {}
      };
      img.src = p.logo_url;
    }
  }

  function renderRentalQrCard(skipRemoteLogo, specificCanvasId) {
    var ids = specificCanvasId ? [specificCanvasId] : ['qrCardCanvas', 'publicQrCardCanvas'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) renderSingleQrCanvas(el, !!skipRemoteLogo);
    }
  }

  function downloadRentalQrPng(canvasId) {
    var targetId = (typeof canvasId === 'string' && canvasId) ? canvasId : 'qrCardCanvas';
    var canvas = document.getElementById(targetId) || document.getElementById('qrCardCanvas') || document.getElementById('publicQrCardCanvas');
    if (!canvas) return;
    var slug = String(window.APP.pengaturan.nama_rental || 'Rental_Mobil').replace(/[^a-zA-Z0-9_-]+/g, '_');
    var filename = 'QR_Katalog_' + slug + '.png';

    function triggerDownload(dataUrl) {
      var a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Gambar Kartu QR Code PNG berhasil diunduh!', 'success');
    }

    try {
      triggerDownload(canvas.toDataURL('image/png'));
    } catch (secErr) {
      // Jika logo eksternal memicu CORS taint, gambar ulang tanpa remote logo lalu ekspor PNG
      renderSingleQrCanvas(canvas, true);
      try {
        triggerDownload(canvas.toDataURL('image/png'));
      } catch (e2) {
        showToast('Gagal mengekspor gambar QR.', 'error');
      }
    }
  }

  // ==========================================================================
  // 6. ONBOARDING 7 ELEMEN & POP-UP IKON KUNCI KHUSUS OWNER
  // ==========================================================================

  function showOnboardingView() {
    document.body.classList.remove('admin-mode');
    document.body.classList.add('onboard-mode');
    document.getElementById('publicView').classList.add('ar-hidden');
    document.getElementById('adminView').classList.add('ar-hidden');
    document.getElementById('sopirView').classList.add('ar-hidden');
    document.getElementById('onboardingView').classList.remove('ar-hidden');
  }

  function hideOnboardingView() {
    document.body.classList.remove('onboard-mode');
    document.getElementById('onboardingView').classList.add('ar-hidden');
  }

  function handleOnboardingSubmit() {
    var inputEl = document.getElementById('onboardApiInput');
    var parsed = parseBackendInput(inputEl ? inputEl.value : '');
    if (!parsed) {
      showToast('Format tidak valid. Tempel link /exec atau ID Deployment (AKfycb...) dari Team Asix.', 'error');
      return;
    }

    setBtnLoading('btnOnboardingConnect', true, 'Menghubungkan...');
    apiCall('ping', [], function (res) {
      setBtnLoading('btnOnboardingConnect', false);
      if (!res || !res.success) {
        showToast((res && res.message) || 'Backend tidak merespon. Periksa akses deployment Anyone.', 'error');
        return;
      }
      saveBackendConnection(parsed);
      showToast('Terhubung ke ' + (res.nama_rental || 'Rental Mobil') + '!', 'success');
      hideOnboardingView();
      bootConnectedApp(false);
    }, function () {
      setBtnLoading('btnOnboardingConnect', false);
    }, parsed.apiUrl);
  }

  function openOwnerBackendModal() {
    var inp = document.getElementById('ownerBackendInput');
    var st = document.getElementById('ownerBackendStatus');
    if (inp) inp.value = window.APP.deploymentId || window.APP.apiUrl || '';
    if (st) st.textContent = 'Aktif: ' + (window.APP.apiUrl || '-');
    openModal('modalOwnerBackend');
  }

  function handleSaveOwnerBackend() {
    var inp = document.getElementById('ownerBackendInput');
    var parsed = parseBackendInput(inp ? inp.value : '');
    if (!parsed) {
      showToast('Masukkan URL /exec atau ID Deployment (AKfycb...) yang valid.', 'error');
      return;
    }

    setBtnLoading('btnSaveOwnerBackend', true, 'Menguji Koneksi...');
    apiCall('ping', [], function (res) {
      setBtnLoading('btnSaveOwnerBackend', false);
      if (!res || !res.success) {
        showToast((res && res.message) || 'Gagal terhubung ke backend baru.', 'error');
        return;
      }
      saveSessionLocal('', null, 'public');
      saveBackendConnection(parsed);
      closeModal('modalOwnerBackend');
      showToast('Backend berhasil diganti ke ' + (res.nama_rental || 'server baru') + '! Memuat ulang...', 'success');
      setTimeout(function () {
        var cleanUrl = window.location.origin + window.location.pathname;
        window.location.href = cleanUrl;
      }, 600);
    }, function () {
      setBtnLoading('btnSaveOwnerBackend', false);
    }, parsed.apiUrl);
  }

  function confirmResetBackendToOnboarding() {
    openConfirmModal('Putuskan koneksi backend saat ini dan kembali ke halaman Onboarding Asix Studio?', function () {
      saveSessionLocal('', null, 'public');
      try {
        localStorage.removeItem(LS_KEYS.API_URL);
      } catch (e) {}
      window.APP.apiUrl = '';
      window.APP.deploymentId = '';
      closeModal('modalOwnerBackend');
      var cleanUrl = window.location.origin + window.location.pathname;
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, cleanUrl);
      }
      showOnboardingView();
      showToast('Koneksi diputus. Silakan masukkan kode backend baru.', 'info');
    });
  }

  // ==========================================================================
  // 7. BOOTSTRAP APLIKASI (QR ?api= -> LANGSUNG KATALOG TANPA ONBOARDING)
  // ==========================================================================

  function bootConnectedApp(openedFromQrParam) {
    hideOnboardingView();

    // Muat publik (dari cache dulu biar instan, lalu refresh live dari GAS)
    if (typeof window.initPublicView === 'function') {
      window.initPublicView();
    }

    // Jika dibuka lewat scan QR (?api=...), selalu tampilkan Katalog Publik
    if (openedFromQrParam) {
      saveActiveViewMode('public');
      return;
    }

    // Cek sesi persisten jika sebelumnya Admin/Sopir sedang membuka panel lalu refresh
    var savedSess = readSessionLocal();
    var lastView = readActiveViewMode();
    if (savedSess && savedSess.token && (lastView === 'admin' || lastView === 'sopir')) {
      apiCall('checkSession', [savedSess.token], function (res) {
        if (res && res.success && res.user) {
          window.APP.token = savedSess.token;
          window.APP.user = res.user;
          if (res.user.role === 'sopir' && typeof window.enterSopirView === 'function') {
            window.enterSopirView();
          } else if (res.user.role !== 'sopir' && typeof window.enterAdminView === 'function') {
            window.enterAdminView();
          }
        } else {
          saveSessionLocal('', null, 'public');
        }
      }, function () {
        // Jika offline/error, biarkan di tampilan publik
      });
    }
  }

  function bootstrapApp() {
    // Pasang theme lokal awal agar tidak kedip
    try {
      var savedTheme = localStorage.getItem(LS_KEYS.THEME);
      if (savedTheme === 'dark' || savedTheme === 'light') applyTheme(savedTheme, false);
    } catch (e) {}

    // Pulihkan status sidebar collapsed di laptop
    try {
      if (localStorage.getItem(LS_KEYS.SIDEBAR) === '1') {
        var sb = document.getElementById('adminSidebar');
        if (sb) sb.classList.add('collapsed');
      }
    } catch (e) {}

    // Listener tombol konfirmasi modal
    var btnOk = document.getElementById('btnConfirmOk');
    if (btnOk) {
      btnOk.addEventListener('click', function () {
        closeModal('modalConfirm');
        if (typeof window.APP.confirmCallback === 'function') {
          var cb = window.APP.confirmCallback;
          window.APP.confirmCallback = null;
          cb();
        }
      });
    }

    // Shortcut ESC menutup modal teratas
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var openModals = document.querySelectorAll('.ar-modal-backdrop.open');
        if (openModals.length > 0) {
          openModals[openModals.length - 1].classList.remove('open');
        }
      }
    });

    // Daftarkan Service Worker PWA (Network-First)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js').catch(function () {});
      });
    }

    // Prioritas 1: Parameter ?api= di URL (hasil scan QR Code penyewa)
    var urlParams = new URLSearchParams(window.location.search);
    var paramApi = urlParams.get('api');
    if (paramApi) {
      var parsedParam = parseBackendInput(paramApi);
      if (parsedParam) {
        saveBackendConnection(parsedParam);
        bootConnectedApp(true);
        return;
      }
    }

    // Prioritas 2: Backend tersimpan di localStorage
    var savedUrl = '';
    try { savedUrl = localStorage.getItem(LS_KEYS.API_URL) || ''; } catch (e) {}
    if (savedUrl) {
      var parsedSaved = parseBackendInput(savedUrl);
      if (parsedSaved) {
        saveBackendConnection(parsedSaved);
        bootConnectedApp(false);
        return;
      }
    }

    // Prioritas 3: Belum terhubung -> Tampilkan Onboarding Standar Asix Studio (7 Elemen)
    showOnboardingView();
  }

  // Expose global untuk dipakai app-public.js, app-admin.js & inline HTML handlers
  window.AR = {
    LS_KEYS: LS_KEYS,
    DEFAULT_PENGATURAN: DEFAULT_PENGATURAN,
    apiCall: apiCall,
    escHtml: escHtml,
    formatRupiah: formatRupiah,
    normalizePhoneDigits: normalizePhoneDigits,
    todayIso: todayIso,
    addDaysIso: addDaysIso,
    showToast: showToast,
    setBtnLoading: setBtnLoading,
    copyTextToClipboard: copyTextToClipboard,
    getStatusBadgeClass: getStatusBadgeClass,
    openConfirmModal: openConfirmModal,
    applyBrandingPengaturan: applyBrandingPengaturan,
    applyAccentColor: applyAccentColor,
    applyTheme: applyTheme,
    saveSessionLocal: saveSessionLocal,
    saveActiveViewMode: saveActiveViewMode,
    parseMedsosObj: parseMedsosObj,
    savePublicCache: savePublicCache,
    readPublicCache: readPublicCache
  };

  window.openModal = openModal;
  window.closeModal = closeModal;
  window.openLightbox = openLightbox;
  window.togglePasswordVis = togglePasswordVis;
  window.toggleAppTheme = toggleAppTheme;
  window.handlePreviewCompressFile = handlePreviewCompressFile;
  window.handleArmadaGaleriUpload = handleArmadaGaleriUpload;
  window.syncColorHexInput = syncColorHexInput;
  window.syncColorPickerInput = syncColorPickerInput;
  window.renderRentalQrCard = renderRentalQrCard;
  window.downloadRentalQrPng = downloadRentalQrPng;
  window.handleOnboardingSubmit = handleOnboardingSubmit;
  window.openOwnerBackendModal = openOwnerBackendModal;
  window.handleSaveOwnerBackend = handleSaveOwnerBackend;
  window.confirmResetBackendToOnboarding = confirmResetBackendToOnboarding;

  // Dengan atribut defer, readyState sudah 'interactive' saat script jalan,
  // sedangkan DOMContentLoaded baru aktif SETELAH semua script defer (core, public, admin) selesai dimuat.
  if (document.readyState === 'complete') {
    bootstrapApp();
  } else {
    document.addEventListener('DOMContentLoaded', bootstrapApp);
  }
})();

// ============================================================================
// ASIX RENTAL MOBIL SENDIRI (ASX-RNT) — Hybrid White-Label v1.1
// File Frontend 4 dari 5: app-public.js
//
// Tanggung jawab:
// - Inisialisasi Tampilan Publik (Stale-While-Revalidate Cache + Live GAS)
// - Navigasi 4 Panel Publik (Home, Lokasi, S&K, Cek Status) & Bottom Nav HP
// - Quick Search, Filter Real-Time, Load More, Skeleton & Error Recovery
// - Detail Armada, Galeri Foto, Kalkulator Sewa + Sopir + Antar & Booking Instan
// - Modal Sukses Booking, Salin Kode/Rekening/Koordinat, & Link WA Admin
// - Cek Status Pesanan (Stepper 4 Tahap + Rincian Bayar/DP/Overtime/Diskon/Sisa)
// - Unduh Invoice PDF Dinamis Berbranding Rental Klien
// ============================================================================

(function () {
  'use strict';

  function getAR() {
    return window.AR;
  }

  // ==========================================================================
  // 1. NAVIGASI 4 PANEL PUBLIK & UTILITAS LOKASI
  // ==========================================================================

  function switchPublicTab(tabName) {
    var normalizedTab = tabName === 'lokasi' ? 'info' : tabName;
    var panelMap = {
      home: 'panelPublicHome',
      sk: 'panelPublicSk',
      tracking: 'panelPublicTracking',
      info: 'panelPublicInfo'
    };
    var targetId = panelMap[normalizedTab] || 'panelPublicHome';
    var panels = document.querySelectorAll('.ar-public-panel');
    for (var i = 0; i < panels.length; i++) {
      panels[i].classList.toggle('ar-hidden', panels[i].id !== targetId);
    }

    var btns = document.querySelectorAll('[data-pub-tab]');
    for (var j = 0; j < btns.length; j++) {
      btns[j].classList.toggle('active', btns[j].getAttribute('data-pub-tab') === normalizedTab);
    }

    if (normalizedTab === 'info' && typeof window.renderRentalQrCard === 'function') {
      window.renderRentalQrCard(false, 'publicQrCardCanvas');
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function scrollToSection(id) {
    if (id === 'katalogSection' || id === 'heroSection') {
      var homePanel = document.getElementById('panelPublicHome');
      if (homePanel && homePanel.classList.contains('ar-hidden')) {
        switchPublicTab('home');
      }
    }
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function salinLokasiGarasi() {
    var AR = getAR();
    var koord = (window.APP.pengaturan && window.APP.pengaturan.lokasi_koordinat) || '';
    if (!koord) {
      AR.showToast('Koordinat garasi belum diatur.', 'error');
      return;
    }
    var brand = (window.APP.pengaturan && window.APP.pengaturan.nama_rental) || 'Rental Mobil';
    AR.copyTextToClipboard(koord, 'Koordinat lokasi ' + brand + ' disalin!');
  }

  // ==========================================================================
  // 2. SKELETON, ERROR STATE & RENDER KATALOG ARMADA
  // ==========================================================================

  function renderFleetSkeleton(count) {
    var grid = document.getElementById('fleetGrid');
    if (!grid) return;
    var total = count || 3;
    var html = '';
    for (var i = 0; i < total; i++) {
      html += '<div class="ar-skeleton-card" aria-hidden="true">' +
        '<div class="ar-skel-block ar-skel-img"></div>' +
        '<div class="ar-skel-body">' +
          '<div class="ar-skel-block ar-skel-title"></div>' +
          '<div class="ar-skel-block ar-skel-sub"></div>' +
          '<div class="ar-skel-foot">' +
            '<div class="ar-skel-block ar-skel-price"></div>' +
            '<div class="ar-skel-block ar-skel-btn"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }
    grid.innerHTML = html;
  }

  function renderFleetError(msg) {
    var AR = getAR();
    var grid = document.getElementById('fleetGrid');
    if (!grid) return;
    grid.innerHTML = '<div class="ar-empty" style="grid-column:1/-1;">' +
      '<span class="material-symbols-rounded" style="font-size:38px; color:var(--st-danger); margin-bottom:8px;" aria-hidden="true">cloud_off</span>' +
      '<p style="font-weight:700; color:var(--text-main); margin:0 0 6px;">Gagal Memuat Data Armada</p>' +
      '<p style="font-size:13px; margin:0 0 14px;">' + AR.escHtml(msg || 'Periksa koneksi internet atau status Web App Apps Script Anda.') + '</p>' +
      '<button type="button" class="ar-btn ar-btn-dark ar-btn-sm" onclick="initPublicView()">Coba Muat Ulang</button>' +
    '</div>';
    var fc = document.getElementById('fleetCount');
    if (fc) fc.textContent = 'Gagal memuat';
  }

  function populateKategoriFilter(kategoriList) {
    var AR = getAR();
    var selKat = document.getElementById('fltKategori');
    if (!selKat) return;
    var currentVal = selKat.value || 'semua';
    var kats = Array.isArray(kategoriList) ? kategoriList : [];
    var optHtml = '<option value="semua">Semua Kategori</option>';
    for (var i = 0; i < kats.length; i++) {
      optHtml += '<option value="' + AR.escHtml(kats[i]) + '">' + AR.escHtml(kats[i]) + '</option>';
    }
    selKat.innerHTML = optHtml;
    if (currentVal && currentVal !== 'semua') {
      selKat.value = currentVal;
    }
  }

  function renderPublicFleet(items, append) {
    var AR = getAR();
    var grid = document.getElementById('fleetGrid');
    if (!grid) return;
    if (!append) grid.innerHTML = '';

    if (!items || items.length === 0) {
      if (!append) {
        grid.innerHTML = '<div class="ar-empty" style="grid-column:1/-1;">' +
          '<span class="material-symbols-rounded" style="font-size:38px; margin-bottom:6px;" aria-hidden="true">directions_car</span>' +
          '<p style="margin:0;">Tidak ada unit armada yang sesuai dengan filter Anda.</p>' +
        '</div>';
      }
      return;
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
      var car = items[i];
      var badgeCls = AR.getStatusBadgeClass(car.status);
      var mediaHtml = car.foto_utama_url
        ? '<img src="' + AR.escHtml(car.foto_utama_url) + '" alt="' + AR.escHtml(car.nama) + '" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">' +
          '<div class="ar-car-placeholder" style="display:none;"><span class="material-symbols-rounded" aria-hidden="true">directions_car</span><span>' + AR.escHtml(car.merek) + '</span></div>'
        : '<div class="ar-car-placeholder"><span class="material-symbols-rounded" aria-hidden="true">directions_car</span><span>' + AR.escHtml(car.merek) + '</span></div>';

      var btnDisabled = car.status === 'Maintenance' ? ' disabled' : '';
      var btnLabel = car.status === 'Tersedia' ? 'Pilih Unit' : 'Lihat Detail';

      html += '<article class="ar-car-card">' +
        '<div class="ar-car-media">' + mediaHtml +
          '<div class="ar-car-badge-wrap">' +
            '<span class="ar-badge ' + badgeCls + '">' + AR.escHtml(car.status) + '</span>' +
            '<span class="ar-badge ar-badge-dark">' + AR.escHtml(car.kategori) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="ar-car-body">' +
          '<h3 class="ar-car-title">' + AR.escHtml(car.nama) + '</h3>' +
          '<div class="ar-car-meta">' +
            '<span class="ar-car-chip"><span class="material-symbols-rounded" aria-hidden="true">settings</span>' + AR.escHtml(car.transmisi) + '</span>' +
            '<span class="ar-car-chip"><span class="material-symbols-rounded" aria-hidden="true">group</span>' + AR.escHtml(car.kapasitas) + ' Kursi</span>' +
            '<span class="ar-car-chip"><span class="material-symbols-rounded" aria-hidden="true">calendar_today</span>' + AR.escHtml(car.tahun) + '</span>' +
          '</div>' +
          '<p style="margin:0; font-size:12.5px; color:var(--text-muted);">' + AR.escHtml(car.spesifikasi || 'Unit bersih & terawat siap jalan.') + '</p>' +
          '<div class="ar-car-footer">' +
            '<div class="ar-price">' + AR.formatRupiah(car.harga_harian) + ' <small>/hari</small></div>' +
            '<button type="button" class="ar-btn ar-btn-primary ar-btn-sm" onclick="openDetailArmada(\'' + AR.escHtml(car.id_mobil) + '\')"' + btnDisabled + '>' + btnLabel + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }

    if (append) {
      grid.insertAdjacentHTML('beforeend', html);
    } else {
      grid.innerHTML = html;
    }
  }

  function applyPublicInitData(res) {
    var AR = getAR();
    if (!res || !res.success) return;

    if (res.pengaturan) {
      AR.applyBrandingPengaturan(res.pengaturan);
    }
    populateKategoriFilter(res.kategoriList || []);

    var katData = res.katalog || { items: [], total: 0, hasMore: false };
    window.APP.publicFleet.items = katData.items || [];
    window.APP.publicFleet.page = katData.page || 1;
    window.APP.publicFleet.hasMore = !!katData.hasMore;

    renderPublicFleet(window.APP.publicFleet.items, false);
    var fc = document.getElementById('fleetCount');
    if (fc) fc.textContent = (katData.total || 0) + ' Unit Tersedia';
    var moreWrap = document.getElementById('fleetLoadMoreWrap');
    if (moreWrap) moreWrap.classList.toggle('ar-hidden', !katData.hasMore);
  }

  function initPublicView() {
    var AR = getAR();
    var adminEl = document.getElementById('adminView');
    var sopirEl = document.getElementById('sopirView');
    var pubEl = document.getElementById('publicView');

    // Tampilkan publicView hanya jika admin/sopir tidak sedang aktif
    if (adminEl && adminEl.classList.contains('ar-hidden') && sopirEl && sopirEl.classList.contains('ar-hidden')) {
      if (pubEl) pubEl.classList.remove('ar-hidden');
    }

    // Set tanggal filter awal (hari ini -> besok) jika belum terisi
    var today = AR.todayIso();
    var elStart = document.getElementById('fltTglMulai');
    var elEnd = document.getElementById('fltTglSelesai');
    if (elStart && !elStart.value) elStart.value = today;
    if (elEnd && !elEnd.value) elEnd.value = AR.addDaysIso(today, 1);

    // Stale-While-Revalidate: tampilkan cache lokal dulu biar instan, lalu refresh live
    var cached = AR.readPublicCache();
    if (cached && cached.success) {
      applyPublicInitData(cached);
    } else {
      renderFleetSkeleton(3);
    }

    AR.apiCall('getPublicInit', [], function (res) {
      if (!res || !res.success) {
        var errMsg = (res && (res.message || res.error)) || 'Gagal memuat data awal dari server.';
        if (!cached) renderFleetError(errMsg);
        AR.showToast(errMsg, 'error');
        return;
      }
      AR.savePublicCache(res);
      applyPublicInitData(res);
    }, function (err) {
      if (!cached) {
        renderFleetError((err && err.message) || 'Tidak dapat terhubung ke server Apps Script.');
      }
    });
  }

  function applyPublicFilter(reset) {
    var AR = getAR();
    if (window.APP.publicFleet.loading) return;
    window.APP.publicFleet.loading = true;

    if (reset) {
      window.APP.publicFleet.page = 1;
      window.APP.publicFleet.items = [];
      renderFleetSkeleton(3);
    }

    var params = {
      page: window.APP.publicFleet.page,
      limit: 12,
      search: (document.getElementById('fltSearch').value || '').trim(),
      tglMulai: document.getElementById('fltTglMulai').value || '',
      tglSelesai: document.getElementById('fltTglSelesai').value || '',
      transmisi: document.getElementById('fltTransmisi').value || 'semua',
      kategori: document.getElementById('fltKategori').value || 'semua',
      hideMaintenance: true
    };

    if (!reset) {
      AR.setBtnLoading('btnLoadMoreFleet', true, 'Memuat...');
    }

    AR.apiCall('getKatalogArmada', [params], function (res) {
      window.APP.publicFleet.loading = false;
      if (!reset) AR.setBtnLoading('btnLoadMoreFleet', false);

      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat katalog armada.', 'error');
        if (reset) renderFleetError((res && res.message) || 'Gagal memuat katalog.');
        return;
      }

      window.APP.publicFleet.items = reset ? res.items : window.APP.publicFleet.items.concat(res.items);
      window.APP.publicFleet.hasMore = !!res.hasMore;
      renderPublicFleet(res.items, !reset);

      var fc = document.getElementById('fleetCount');
      if (fc) fc.textContent = (res.total || 0) + ' Unit Ditemukan';
      var moreWrap = document.getElementById('fleetLoadMoreWrap');
      if (moreWrap) moreWrap.classList.toggle('ar-hidden', !res.hasMore);
    }, function (err) {
      window.APP.publicFleet.loading = false;
      if (!reset) AR.setBtnLoading('btnLoadMoreFleet', false);
      if (reset) renderFleetError((err && err.message) || 'Gagal memuat katalog.');
    });
  }

  function loadMorePublicFleet() {
    if (!window.APP.publicFleet.hasMore || window.APP.publicFleet.loading) return;
    window.APP.publicFleet.page += 1;
    applyPublicFilter(false);
  }

  // ==========================================================================
  // 3. DETAIL ARMADA, GALERI, KALKULATOR & BOOKING INSTAN
  // ==========================================================================

  function setDetailMainPhoto(url) {
    var img = document.getElementById('detFotoUtama');
    var ph = document.getElementById('detFotoPlaceholder');
    if (!img || !ph) return;
    if (url) {
      img.src = url;
      img.classList.remove('ar-hidden');
      ph.classList.add('ar-hidden');
    } else {
      img.classList.add('ar-hidden');
      ph.classList.remove('ar-hidden');
    }
  }

  function openDetailArmada(idMobil) {
    var AR = getAR();
    var car = null;
    for (var i = 0; i < window.APP.publicFleet.items.length; i++) {
      if (window.APP.publicFleet.items[i].id_mobil === idMobil) {
        car = window.APP.publicFleet.items[i];
        break;
      }
    }
    if (!car) return;

    window.APP.selectedArmada = car;
    window.APP.uploads.bk_ktp = '';
    window.APP.uploads.bk_sim = '';
    window.APP.uploads.bk_bukti = '';

    var form = document.getElementById('formBookingInstan');
    if (form) form.reset();
    ['bkPreviewKtp', 'bkPreviewSim', 'bkPreviewBukti'].forEach(function (id) {
      var prev = document.getElementById(id);
      if (prev) prev.classList.add('ar-hidden');
    });

    document.getElementById('bkIdMobil').value = car.id_mobil;
    document.getElementById('detNamaMobil').textContent = car.nama;
    document.getElementById('detHargaLabel').innerHTML = AR.formatRupiah(car.harga_harian) + ' <small>/ hari</small>';

    var badge = document.getElementById('detStatusBadge');
    badge.textContent = car.status;
    badge.className = 'ar-badge ' + AR.getStatusBadgeClass(car.status);

    document.getElementById('detMetaChips').innerHTML =
      '<span class="ar-car-chip">' + AR.escHtml(car.transmisi) + '</span>' +
      '<span class="ar-car-chip">' + AR.escHtml(car.kapasitas) + ' Kursi</span>' +
      '<span class="ar-car-chip">' + AR.escHtml(car.tahun) + '</span>' +
      '<span class="ar-car-chip ar-mono">' + AR.escHtml(car.plat_nomor) + '</span>';

    document.getElementById('detSpesifikasi').textContent = car.spesifikasi || 'Armada terawat dan bersih.';
    document.getElementById('bkRekeningInfo').textContent = window.APP.pengaturan.rekening_info || '-';

    // Galeri Foto
    var allPhotos = [];
    if (car.foto_utama_url) allPhotos.push(car.foto_utama_url);
    if (Array.isArray(car.galeri_urls)) {
      for (var g = 0; g < car.galeri_urls.length; g++) {
        if (car.galeri_urls[g] && allPhotos.indexOf(car.galeri_urls[g]) === -1) {
          allPhotos.push(car.galeri_urls[g]);
        }
      }
    }
    setDetailMainPhoto(allPhotos[0] || '');

    var strip = document.getElementById('detGaleriStrip');
    strip.innerHTML = '';
    for (var p = 0; p < allPhotos.length; p++) {
      var thumb = document.createElement('img');
      thumb.src = allPhotos[p];
      thumb.alt = car.nama;
      thumb.className = 'ar-gallery-thumb' + (p === 0 ? ' active' : '');
      thumb.setAttribute('referrerpolicy', 'no-referrer');
      thumb.setAttribute('loading', 'lazy');
      thumb.onclick = (function (u, el) {
        return function () {
          setDetailMainPhoto(u);
          var all = strip.querySelectorAll('.ar-gallery-thumb');
          for (var t = 0; t < all.length; t++) all[t].classList.remove('active');
          el.classList.add('active');
        };
      })(allPhotos[p], thumb);
      strip.appendChild(thumb);
    }

    // Tanggal default mengikuti filter beranda
    var startVal = document.getElementById('fltTglMulai').value || AR.todayIso();
    var endVal = document.getElementById('fltTglSelesai').value || AR.addDaysIso(startVal, 1);
    document.getElementById('bkTglMulai').value = startVal;
    document.getElementById('bkTglSelesai').value = endVal;
    document.getElementById('bkPakaiAntar').checked = true;

    hitungEstimasiBooking();
    toggleBookingQrisBox();
    window.openModal('modalDetailBooking');
  }

  function toggleBookingQrisBox() {
    var selMetode = document.getElementById('bkMetodeBayar');
    var qrisWrap = document.getElementById('bkQrisWrap');
    var qrisImg = document.getElementById('bkQrisImg');
    var qrisOpenBtn = document.getElementById('bkQrisOpenBtn');
    var qrisEmptyNote = document.getElementById('bkQrisEmptyNote');
    if (!selMetode || !qrisWrap) return;

    var metode = selMetode.value || 'Transfer';
    var qrisUrl = (window.APP.pengaturan && window.APP.pengaturan.qris_url)
      ? String(window.APP.pengaturan.qris_url).trim()
      : '';

    if (metode === 'QRIS') {
      if (qrisUrl) {
        if (qrisImg) qrisImg.src = qrisUrl;
        if (qrisOpenBtn) qrisOpenBtn.href = qrisUrl;
        qrisWrap.classList.remove('ar-hidden');
        if (qrisEmptyNote) qrisEmptyNote.classList.add('ar-hidden');
      } else {
        qrisWrap.classList.add('ar-hidden');
        if (qrisEmptyNote) qrisEmptyNote.classList.remove('ar-hidden');
      }
    } else if (metode === 'DP') {
      if (qrisUrl) {
        if (qrisImg) qrisImg.src = qrisUrl;
        if (qrisOpenBtn) qrisOpenBtn.href = qrisUrl;
        qrisWrap.classList.remove('ar-hidden');
      } else {
        qrisWrap.classList.add('ar-hidden');
      }
      if (qrisEmptyNote) qrisEmptyNote.classList.add('ar-hidden');
    } else {
      qrisWrap.classList.add('ar-hidden');
      if (qrisEmptyNote) qrisEmptyNote.classList.add('ar-hidden');
    }
  }

  function openQrisLightbox() {
    var qrisUrl = (window.APP.pengaturan && window.APP.pengaturan.qris_url)
      ? String(window.APP.pengaturan.qris_url).trim()
      : '';
    if (!qrisUrl) return;
    var brand = (window.APP.pengaturan && window.APP.pengaturan.nama_rental) || 'Rental Mobil';
    if (typeof window.openLightbox === 'function') {
      window.openLightbox(qrisUrl, 'QRIS Pembayaran — ' + brand);
    }
  }

  function salinRekeningBooking() {
    var AR = getAR();
    var text = (document.getElementById('bkRekeningInfo').textContent || '').trim();
    if (!text) return;
    AR.copyTextToClipboard(text, 'Info rekening berhasil disalin!');
  }

  function hitungEstimasiBooking() {
    var AR = getAR();
    if (!window.APP.selectedArmada) return;
    var t1 = document.getElementById('bkTglMulai').value;
    var t2 = document.getElementById('bkTglSelesai').value;
    var durasi = 1;
    if (t1 && t2) {
      var d1 = new Date(t1 + 'T00:00:00');
      var d2 = new Date(t2 + 'T00:00:00');
      var diff = Math.ceil((d2.getTime() - d1.getTime()) / 86400000);
      durasi = diff < 1 ? 1 : diff;
    }

    var harga = Number(window.APP.selectedArmada.harga_harian) || 0;
    var layanan = document.getElementById('bkLayanan').value;
    var pakaiAntar = document.getElementById('bkPakaiAntar').checked;
    var tarifSopir = Number(window.APP.pengaturan.tarif_sopir_harian) || 0;
    var biayaAntar = pakaiAntar ? (Number(window.APP.pengaturan.biaya_antar) || 0) : 0;

    var biayaSewa = harga * durasi;
    var biayaSopir = layanan === 'Dengan Sopir' ? (tarifSopir * durasi) : 0;
    var total = biayaSewa + biayaSopir + biayaAntar;

    document.getElementById('calcSewaLabel').textContent = 'Sewa Unit (' + durasi + ' hari)';
    document.getElementById('calcSewa').textContent = AR.formatRupiah(biayaSewa);
    document.getElementById('calcSopirLabel').textContent = layanan === 'Dengan Sopir' ? ('Jasa Sopir (' + durasi + ' hari)') : 'Jasa Sopir (Lepas Kunci)';
    document.getElementById('calcSopir').textContent = AR.formatRupiah(biayaSopir);
    document.getElementById('calcAntar').textContent = AR.formatRupiah(biayaAntar);
    document.getElementById('calcTotal').textContent = AR.formatRupiah(total);
  }

  function handleSubmitBooking() {
    var AR = getAR();
    var nikRaw = String(document.getElementById('bkNik').value || '').replace(/\D/g, '');
    if (nikRaw.length !== 16) {
      AR.showToast('Nomor identitas / KTP harus tepat 16 digit angka (saat ini ' + nikRaw.length + ' digit).', 'error');
      document.getElementById('bkNik').focus();
      return;
    }

    var tglMulai = document.getElementById('bkTglMulai').value;
    var tglSelesai = document.getElementById('bkTglSelesai').value;
    if (tglSelesai < tglMulai) {
      AR.showToast('Tanggal selesai tidak boleh sebelum tanggal mulai.', 'error');
      return;
    }

    var payload = {
      id_mobil: document.getElementById('bkIdMobil').value,
      nama_pelanggan: document.getElementById('bkNama').value.trim(),
      no_hp: document.getElementById('bkNoHp').value.trim(),
      nik: nikRaw,
      alamat_jemput: document.getElementById('bkAlamat').value.trim(),
      tgl_mulai: tglMulai,
      tgl_selesai: tglSelesai,
      layanan: document.getElementById('bkLayanan').value,
      metode_bayar: document.getElementById('bkMetodeBayar').value,
      pakai_antar: document.getElementById('bkPakaiAntar').checked,
      catatan: document.getElementById('bkCatatan').value.trim(),
      foto_ktp_base64: window.APP.uploads.bk_ktp,
      foto_sim_base64: window.APP.uploads.bk_sim,
      bukti_bayar_base64: window.APP.uploads.bk_bukti
    };

    AR.setBtnLoading('btnSubmitBooking', true, 'Mengirim Booking...');
    AR.apiCall('submitBooking', [payload], function (res) {
      AR.setBtnLoading('btnSubmitBooking', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal mengirim booking.', 'error');
        return;
      }

      window.closeModal('modalDetailBooking');
      window.APP.lastBookingSukses = res.booking;

      document.getElementById('suksesKodeBooking').textContent = res.booking.kode_booking;
      document.getElementById('suksesRingkasan').innerHTML =
        '<div><strong>Unit:</strong> ' + AR.escHtml(res.booking.nama_mobil) + '</div>' +
        '<div><strong>Jadwal:</strong> ' + AR.escHtml(res.booking.tgl_mulai + ' s/d ' + res.booking.tgl_selesai + ' (' + res.booking.durasi + ' hari)') + '</div>' +
        '<div><strong>Layanan:</strong> ' + AR.escHtml(res.booking.layanan) + ' | <strong>Bayar:</strong> ' + AR.escHtml(res.booking.metode_bayar) + '</div>' +
        '<div><strong>Total Biaya:</strong> <span class="ar-mono">' + AR.formatRupiah(res.booking.total_biaya) + '</span></div>';

      document.getElementById('suksesWaBtn').href = res.waAdminUrl || '#';
      window.openModal('modalBookingSukses');
      AR.showToast('Booking berhasil dikirim!', 'success');
    }, function () {
      AR.setBtnLoading('btnSubmitBooking', false);
    });
  }

  function salinKodeBookingSukses() {
    var AR = getAR();
    var kode = document.getElementById('suksesKodeBooking').textContent || '';
    if (!kode) return;
    AR.copyTextToClipboard(kode, 'Kode Booking ' + kode + ' disalin!');
  }

  function lacakDariSukses() {
    window.closeModal('modalBookingSukses');
    if (window.APP.lastBookingSukses) {
      document.getElementById('trkKode').value = window.APP.lastBookingSukses.kode_booking;
      document.getElementById('trkNoHp').value = window.APP.lastBookingSukses.no_hp;
      switchPublicTab('tracking');
      handleCekStatus();
    }
  }

  // ==========================================================================
  // 4. CEK STATUS PESANAN (STEPPER + RINCIAN BAYAR/DP/SISA) & INVOICE PDF
  // ==========================================================================

  function handleCekStatus() {
    var AR = getAR();
    var kode = (document.getElementById('trkKode').value || '').trim();
    var hp = (document.getElementById('trkNoHp').value || '').trim();

    AR.setBtnLoading('btnCekStatus', true, 'Mencari...');
    AR.apiCall('cekStatusBooking', [kode, hp], function (res) {
      AR.setBtnLoading('btnCekStatus', false);
      var box = document.getElementById('trackingResult');
      if (!res || !res.success) {
        if (box) box.classList.add('ar-hidden');
        AR.showToast((res && res.message) || 'Pesanan tidak ditemukan.', 'error');
        return;
      }

      var b = res.booking;
      var steps = ['Menunggu Konfirmasi', 'Dikonfirmasi', 'Sedang Berjalan', 'Selesai'];
      var curIdx = steps.indexOf(b.status);
      var stepHtml = '<div class="ar-stepper">';
      for (var i = 0; i < steps.length; i++) {
        var cls = 'ar-step';
        if (b.status !== 'Ditolak') {
          if (i < curIdx) cls += ' done';
          else if (i === curIdx) cls += ' active';
        }
        stepHtml += '<div class="' + cls + '">' + AR.escHtml(steps[i]) + '</div>';
      }
      stepHtml += '</div>';

      var sopirInfo = b.sopir
        ? '<div><strong>Sopir Ditugaskan:</strong> ' + AR.escHtml(b.sopir.nama) + ' (<span class="ar-mono">' + AR.escHtml(b.sopir.no_hp) + '</span>)</div>'
        : '';

      var extraFinance = '';
      if (Number(b.biaya_tambahan) > 0) {
        extraFinance += '<div class="ar-calc-row"><span>Biaya Tambahan / Overtime / BBM</span><strong class="ar-mono">' + AR.formatRupiah(b.biaya_tambahan) + '</strong></div>';
      }
      if (Number(b.diskon) > 0) {
        extraFinance += '<div class="ar-calc-row"><span>Diskon</span><strong class="ar-mono" style="color:var(--st-success);">- ' + AR.formatRupiah(b.diskon) + '</strong></div>';
      }

      var brandName = res.nama_rental || window.APP.pengaturan.nama_rental || 'Rental Mobil';
      var waAdminDigits = AR.normalizePhoneDigits(res.wa_admin || window.APP.pengaturan.wa_admin);
      var waMsg = 'Halo Admin ' + brandName + ', saya ingin menanyakan pesanan ' + b.kode_booking;

      box.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
          '<div><strong class="ar-mono" style="font-size:16px;">' + AR.escHtml(b.kode_booking) + '</strong></div>' +
          '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
            '<span class="ar-badge ' + AR.getStatusBadgeClass(b.status_bayar) + '">' + AR.escHtml(b.status_bayar || 'Belum Bayar') + '</span>' +
            '<span class="ar-badge ' + AR.getStatusBadgeClass(b.status) + '">' + AR.escHtml(b.status) + '</span>' +
          '</div>' +
        '</div>' +
        stepHtml +
        '<div class="ar-form-grid-2" style="font-size:13px; margin-top:10px;">' +
          '<div>' +
            '<div><strong>Pelanggan:</strong> ' + AR.escHtml(b.nama_pelanggan) + '</div>' +
            '<div><strong>Unit:</strong> ' + AR.escHtml(b.nama_mobil) + ' (<span class="ar-mono">' + AR.escHtml(b.plat_nomor) + '</span>)</div>' +
            '<div><strong>Jadwal:</strong> <span class="ar-mono">' + AR.escHtml(b.tgl_mulai + ' s/d ' + b.tgl_selesai + ' (' + b.durasi + ' hari)') + '</span></div>' +
          '</div>' +
          '<div>' +
            '<div><strong>Layanan:</strong> ' + AR.escHtml(b.layanan) + ' | <strong>Metode:</strong> ' + AR.escHtml(b.metode_bayar) + '</div>' +
            '<div><strong>Alamat Jemput:</strong> ' + AR.escHtml(b.alamat_jemput || '-') + '</div>' +
            sopirInfo +
          '</div>' +
        '</div>' +
        '<div class="ar-calc-box" style="margin-top:14px;">' +
          '<div class="ar-calc-row"><span>Biaya Sewa Dasar</span><strong class="ar-mono">' + AR.formatRupiah(b.biaya_dasar) + '</strong></div>' +
          extraFinance +
          '<div class="ar-calc-row"><span>Total Tagihan Akhir</span><strong class="ar-mono">' + AR.formatRupiah(b.total_biaya) + '</strong></div>' +
          '<div class="ar-calc-row"><span>Sudah Dibayar / DP</span><strong class="ar-mono" style="color:var(--st-success);">' + AR.formatRupiah(b.nominal_dp) + '</strong></div>' +
          '<div class="ar-calc-total"><span>Sisa Tagihan</span><span class="ar-mono" style="color:' + (Number(b.sisa_bayar) > 0 ? 'var(--st-danger)' : 'var(--st-success)') + ';">' + AR.formatRupiah(b.sisa_bayar) + '</span></div>' +
        '</div>' +
        '<div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">' +
          '<button id="btnUnduhInvoice" type="button" class="ar-btn ar-btn-primary ar-btn-sm" onclick="unduhInvoicePelanggan(\'' + AR.escHtml(b.kode_booking) + '\', \'' + AR.escHtml(b.no_hp) + '\')">' +
            '<span class="material-symbols-rounded" aria-hidden="true">picture_as_pdf</span><span>Unduh Invoice PDF</span>' +
          '</button>' +
          '<a href="https://wa.me/' + AR.escHtml(waAdminDigits) + '?text=' + encodeURIComponent(waMsg) + '" target="_blank" rel="noopener noreferrer" class="ar-btn ar-btn-success ar-btn-sm">' +
            '<span class="material-symbols-rounded" aria-hidden="true">chat</span><span>Hubungi Admin WA</span>' +
          '</a>' +
        '</div>';

      box.classList.remove('ar-hidden');
    }, function () {
      AR.setBtnLoading('btnCekStatus', false);
    });
  }

  function unduhInvoicePelanggan(kode, noHp) {
    var AR = getAR();
    AR.setBtnLoading('btnUnduhInvoice', true, 'Membuat PDF...');
    AR.apiCall('generateInvoicePDF', [kode, noHp], function (res) {
      AR.setBtnLoading('btnUnduhInvoice', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal membuat invoice PDF.', 'error');
        return;
      }
      AR.showToast('Invoice PDF siap diunduh!', 'success');
      window.open(res.downloadUrl || res.pdfUrl, '_blank');
    }, function () {
      AR.setBtnLoading('btnUnduhInvoice', false);
    });
  }

  // Expose global functions untuk dipanggil app-core.js, app-admin.js & HTML onclick
  window.initPublicView = initPublicView;
  window.switchPublicTab = switchPublicTab;
  window.scrollToSection = scrollToSection;
  window.salinLokasiGarasi = salinLokasiGarasi;
  window.applyPublicFilter = applyPublicFilter;
  window.loadMorePublicFleet = loadMorePublicFleet;
  window.openDetailArmada = openDetailArmada;
  window.toggleBookingQrisBox = toggleBookingQrisBox;
  window.openQrisLightbox = openQrisLightbox;
  window.salinRekeningBooking = salinRekeningBooking;
  window.hitungEstimasiBooking = hitungEstimasiBooking;
  window.handleSubmitBooking = handleSubmitBooking;
  window.salinKodeBookingSukses = salinKodeBookingSukses;
  window.lacakDariSukses = lacakDariSukses;
  window.handleCekStatus = handleCekStatus;
  window.unduhInvoicePelanggan = unduhInvoicePelanggan;
})();

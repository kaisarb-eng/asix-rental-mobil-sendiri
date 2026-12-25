// ============================================================================
// ASIX RENTAL MOBIL SENDIRI (ASX-RNT) — Hybrid White-Label v1.1
// File Frontend 5 dari 5: app-admin.js
//
// Tanggung jawab:
// - Login, Logout, Sesi Persisten & Ganti Password (Admin/Owner & Sopir)
// - Panel Admin 8 Tab + Collapsible Sidebar (>= 768px) & Drawer HP (< 768px)
// - Dashboard Utama (5 KPI, Pengingat Jadwal Kembali 06:00 WIB, Booking Terbaru)
// - Badge Merah Notifikasi Pesanan Baru (otomatis update di sidebar)
// - Manajemen Armada (CRUD + Upload Foto/Galeri + Ubah Status Cepat)
// - Manajemen Booking & Validasi (+ Status Bayar, DP, Overtime, Diskon, Sisa)
// - Kalender Ketersediaan 7/30 Hari (Freeze Pane Laptop saja, Bebas Scroll HP)
// - Manajemen Data Sopir + Portal Login Sopir (Update Status Perjalanan)
// - Database & Riwayat Pelanggan (Reguler / Langganan / Blacklist)
// - Laporan Keuangan (Omzet Bersih, Diterima, Piutang, CSV & PDF Drive)
// - Pengaturan White-Label Lengkap + Kartu QR Code PNG Penyewa
// ============================================================================

(function () {
  'use strict';

  function getAR() {
    return window.AR;
  }

  // ==========================================================================
  // 1. AUTENTIKASI: LOGIN, LOGOUT & GANTI PASSWORD
  // ==========================================================================

  function handleLogin() {
    var AR = getAR();
    var u = (document.getElementById('loginUsername').value || '').trim();
    var p = document.getElementById('loginPassword').value || '';
    if (!u || !p) {
      AR.showToast('Username dan password wajib diisi.', 'error');
      return;
    }

    AR.setBtnLoading('btnSubmitLogin', true, 'Masuk...');
    AR.apiCall('loginUser', [u, p], function (res) {
      AR.setBtnLoading('btnSubmitLogin', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Login gagal.', 'error');
        return;
      }

      var viewMode = res.user && res.user.role === 'sopir' ? 'sopir' : 'admin';
      AR.saveSessionLocal(res.token, res.user, viewMode);

      var form = document.getElementById('formLogin');
      if (form) form.reset();
      window.closeModal('modalLogin');
      AR.showToast('Selamat datang, ' + res.user.nama + '!', 'success');

      if (viewMode === 'sopir') {
        enterSopirView();
      } else {
        enterAdminView();
      }
    }, function () {
      AR.setBtnLoading('btnSubmitLogin', false);
    });
  }

  function handleLogout() {
    var AR = getAR();
    var tok = window.APP.token;
    AR.apiCall('logoutUser', [tok], function () {
      finishLogoutClient();
    }, function () {
      finishLogoutClient();
    });
  }

  function finishLogoutClient() {
    var AR = getAR();
    AR.saveSessionLocal('', null, 'public');
    document.body.classList.remove('admin-mode');
    document.getElementById('adminView').classList.add('ar-hidden');
    document.getElementById('sopirView').classList.add('ar-hidden');
    document.getElementById('publicView').classList.remove('ar-hidden');
    if (typeof window.switchPublicTab === 'function') {
      window.switchPublicTab('home');
    }
    AR.showToast('Anda telah keluar.', 'info');
  }

  function handleGantiPassword() {
    var AR = getAR();
    var lama = document.getElementById('gpPassLama').value || '';
    var baru = document.getElementById('gpPassBaru').value || '';
    var konf = document.getElementById('gpPassKonfirm').value || '';

    if (baru.length < 6) {
      AR.showToast('Password baru minimal 6 karakter.', 'error');
      return;
    }
    if (baru !== konf) {
      AR.showToast('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }

    AR.setBtnLoading('btnSubmitGantiPass', true, 'Menyimpan...');
    AR.apiCall('gantiPassword', [window.APP.token, lama, baru], function (res) {
      AR.setBtnLoading('btnSubmitGantiPass', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal mengganti password.', 'error');
        return;
      }
      var form = document.getElementById('formGantiPassword');
      if (form) form.reset();
      window.closeModal('modalGantiPassword');
      AR.showToast(res.message || 'Password berhasil diperbarui.', 'success');
    }, function () {
      AR.setBtnLoading('btnSubmitGantiPass', false);
    });
  }

  // ==========================================================================
  // 2. NAVIGASI PANEL ADMIN, COLLAPSIBLE SIDEBAR & BADGE PESANAN BARU
  // ==========================================================================

  function updatePesananBaruBadge(count) {
    var el = document.getElementById('badgePesananBaru');
    if (!el) return;
    var n = Number(count) || 0;
    if (n > 0) {
      el.textContent = n > 99 ? '99+' : String(n);
      el.classList.remove('ar-hidden');
    } else {
      el.textContent = '0';
      el.classList.add('ar-hidden');
    }
  }

  function enterAdminView() {
    var AR = getAR();
    AR.saveActiveViewMode('admin');
    document.body.classList.add('admin-mode');
    document.getElementById('publicView').classList.add('ar-hidden');
    document.getElementById('sopirView').classList.add('ar-hidden');
    document.getElementById('adminView').classList.remove('ar-hidden');

    var lbl = document.getElementById('adminUserLabel');
    if (lbl) lbl.textContent = window.APP.user ? window.APP.user.nama : 'Owner';

    var today = AR.todayIso();
    var elCal = document.getElementById('calStartDate');
    var elLapBln = document.getElementById('lapBulan');
    var elLapTgl = document.getElementById('lapTanggal');
    if (elCal && !elCal.value) elCal.value = today;
    if (elLapBln && !elLapBln.value) elLapBln.value = today.slice(0, 7);
    if (elLapTgl && !elLapTgl.value) elLapTgl.value = today;

    switchAdminTab('dashboard');
  }

  function showPublicFromAdmin() {
    var AR = getAR();
    AR.saveActiveViewMode('public');
    document.body.classList.remove('admin-mode');
    document.getElementById('adminView').classList.add('ar-hidden');
    document.getElementById('publicView').classList.remove('ar-hidden');
    if (typeof window.switchPublicTab === 'function') window.switchPublicTab('home');
    if (typeof window.applyPublicFilter === 'function') window.applyPublicFilter(true);
  }

  function toggleAdminSidebar(forceState) {
    var AR = getAR();
    var sb = document.getElementById('adminSidebar');
    var bd = document.getElementById('sidebarBackdrop');
    if (!sb) return;

    if (window.innerWidth >= 768) {
      var collapsed = sb.classList.toggle('collapsed');
      try {
        localStorage.setItem(AR.LS_KEYS.SIDEBAR, collapsed ? '1' : '0');
      } catch (e) {}
    } else {
      var open = typeof forceState === 'boolean' ? forceState : !sb.classList.contains('open');
      sb.classList.toggle('open', open);
      if (bd) bd.classList.toggle('open', open);
    }
  }

  function switchAdminTab(tabName) {
    var tabs = document.querySelectorAll('.ar-admin-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.add('ar-hidden');

    var navs = document.querySelectorAll('.ar-side-item[data-tab]');
    for (var j = 0; j < navs.length; j++) {
      navs[j].classList.toggle('active', navs[j].getAttribute('data-tab') === tabName);
    }

    var map = {
      dashboard: { id: 'tabDashboard', title: 'Dashboard Utama', fn: loadAdminDashboard },
      armada: { id: 'tabArmada', title: 'Manajemen Armada', fn: function () { loadAdminArmada(true); } },
      booking: { id: 'tabBooking', title: 'Manajemen Booking', fn: function () { loadAdminBookings(true); loadAdminSopir(true); } },
      kalender: { id: 'tabKalender', title: 'Kalender Ketersediaan', fn: loadAdminKalender },
      sopir: { id: 'tabSopir', title: 'Data Sopir', fn: function () { loadAdminSopir(false); } },
      pelanggan: { id: 'tabPelanggan', title: 'Database Pelanggan', fn: function () { loadAdminPelanggan(true); } },
      laporan: { id: 'tabLaporan', title: 'Laporan Keuangan', fn: loadAdminLaporan },
      pengaturan: { id: 'tabPengaturan', title: 'Pengaturan & QR Code', fn: loadAdminPengaturan }
    };

    var cfg = map[tabName];
    if (!cfg) return;
    document.getElementById(cfg.id).classList.remove('ar-hidden');
    document.getElementById('adminPageTitle').textContent = cfg.title;
    if (window.innerWidth < 768) toggleAdminSidebar(false);
    cfg.fn();
  }

  // ==========================================================================
  // 3. TAB 1: DASHBOARD UTAMA & PENGINGAT JADWAL KEMBALI
  // ==========================================================================

  function loadAdminDashboard() {
    var AR = getAR();
    AR.apiCall('getAdminDashboard', [window.APP.token], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat dashboard.', 'error');
        return;
      }

      var st = res.stats || {};
      document.getElementById('kpiPendapatan').textContent = AR.formatRupiah(st.pendapatanBulanIni || 0);
      document.getElementById('kpiKeluar').textContent = st.mobilKeluar || 0;
      document.getElementById('kpiReady').textContent = st.mobilReady || 0;
      document.getElementById('kpiPesananBaru').textContent = st.pesananBaru || 0;
      document.getElementById('kpiKembali').textContent = st.kembaliHariIniCount || 0;
      updatePesananBaruBadge(st.pesananBaru || 0);

      var updLbl = document.getElementById('pengingatUpdatedLabel');
      if (updLbl && res.pengingatTerakhirUpdate) {
        updLbl.textContent = 'Terakhir diperbarui: ' + res.pengingatTerakhirUpdate + ' WIB';
      }

      var kembaliBox = document.getElementById('dashboardKembaliList');
      var listK = res.jadwalKembaliHariIni || [];
      if (!listK.length) {
        kembaliBox.innerHTML = '<div style="font-size:13px; color:var(--text-muted);">Tidak ada unit yang jatuh tempo kembali hari ini.</div>';
      } else {
        var kHtml = '<div style="display:flex; flex-direction:column; gap:8px;">';
        for (var i = 0; i < listK.length; i++) {
          var item = listK[i];
          var badgeTipe = item.tipe_pengingat === 'Lewat Jadwal' ? 'ar-badge-danger' : 'ar-badge-warning';
          kHtml += '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:var(--bg-surface); padding:10px 12px; border-radius:10px; border:1px solid var(--border-color);">' +
            '<div><strong>' + AR.escHtml(item.nama_mobil) + '</strong> (<span class="ar-mono">' + AR.escHtml(item.plat_nomor) + '</span>) &mdash; ' + AR.escHtml(item.nama_pelanggan) + '</div>' +
            '<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">' +
              '<span class="ar-badge ' + badgeTipe + '">' + AR.escHtml(item.tipe_pengingat) + ' (' + AR.escHtml(item.tgl_selesai) + ')</span>' +
              '<button type="button" class="ar-btn ar-btn-outline ar-btn-sm" onclick="kirimWaBooking(\'' + AR.escHtml(item.kode_booking) + '\')">WA</button>' +
            '</div>' +
          '</div>';
        }
        kHtml += '</div>';
        kembaliBox.innerHTML = kHtml;
      }

      var recBody = document.getElementById('dashboardRecentBody');
      var recs = res.recentBookings || [];
      if (!recs.length) {
        recBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Belum ada transaksi booking.</td></tr>';
      } else {
        var rHtml = '';
        for (var r = 0; r < recs.length; r++) {
          var b = recs[r];
          rHtml += '<tr>' +
            '<td class="ar-mono">' + AR.escHtml(b.kode_booking) + '</td>' +
            '<td>' + AR.escHtml(b.nama_pelanggan) + '</td>' +
            '<td>' + AR.escHtml(b.nama_mobil) + '</td>' +
            '<td class="ar-mono">' + AR.escHtml(b.tgl_mulai + ' → ' + b.tgl_selesai) + '</td>' +
            '<td class="ar-mono">' + AR.formatRupiah(b.total_biaya) + '<br><span class="ar-badge ' + AR.getStatusBadgeClass(b.status_bayar) + '" style="margin-top:3px;">' + AR.escHtml(b.status_bayar || 'Belum Bayar') + '</span></td>' +
            '<td><span class="ar-badge ' + AR.getStatusBadgeClass(b.status) + '">' + AR.escHtml(b.status) + '</span></td>' +
          '</tr>';
        }
        recBody.innerHTML = rHtml;
      }
    });
  }

  function refreshPengingatHarian() {
    var AR = getAR();
    AR.showToast('Memperbarui pengingat jadwal kembali...', 'info');
    AR.apiCall('jalankanPengingatJadwalKembali', [], function (res) {
      if (res && res.success) {
        AR.showToast('Pengingat diperbarui: ' + res.jumlah + ' unit jatuh tempo/lewat jadwal.', 'success');
        loadAdminDashboard();
      } else {
        AR.showToast((res && res.message) || 'Gagal memperbarui pengingat.', 'error');
      }
    });
  }

  // ==========================================================================
  // 4. TAB 2: MANAJEMEN ARMADA (CRUD + QUICK STATUS)
  // ==========================================================================

  function loadAdminArmada(reset) {
    var AR = getAR();
    if (reset) {
      window.APP.adminArmada.page = 1;
      window.APP.adminArmada.items = [];
    } else {
      window.APP.adminArmada.page += 1;
    }

    var params = {
      page: window.APP.adminArmada.page,
      limit: 15,
      search: (document.getElementById('admArmadaSearch').value || '').trim(),
      status: document.getElementById('admArmadaStatus').value || 'semua'
    };

    AR.apiCall('getAdminArmada', [window.APP.token, params], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat armada.', 'error');
        return;
      }
      window.APP.adminArmada.items = reset ? res.items : window.APP.adminArmada.items.concat(res.items);
      window.APP.adminArmada.hasMore = !!res.hasMore;
      renderAdminArmadaTable();
      document.getElementById('admArmadaMoreWrap').classList.toggle('ar-hidden', !res.hasMore);
    });
  }

  function renderAdminArmadaTable() {
    var AR = getAR();
    var body = document.getElementById('admArmadaBody');
    var list = window.APP.adminArmada.items || [];
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;">Tidak ada data armada.</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var stVal = a.status_sheet || a.status || 'Tersedia';
      html += '<tr>' +
        '<td><strong>' + AR.escHtml(a.nama) + '</strong><br><small style="color:var(--text-muted);">' + AR.escHtml(a.merek + ' • ' + a.kategori) + '</small></td>' +
        '<td class="ar-mono">' + AR.escHtml(a.plat_nomor) + '<br><small>' + AR.escHtml(a.tahun) + '</small></td>' +
        '<td>' + AR.escHtml(a.transmisi + ' • ' + a.kapasitas + ' Kursi') + '</td>' +
        '<td class="ar-mono">' + AR.formatRupiah(a.harga_harian) + '</td>' +
        '<td><select class="ar-select" style="padding:6px 8px; font-size:12px;" onchange="quickStatusArmada(\'' + AR.escHtml(a.id_mobil) + '\', this.value)">' +
          '<option value="Tersedia"' + (stVal === 'Tersedia' ? ' selected' : '') + '>Tersedia</option>' +
          '<option value="Sedang Disewa"' + (stVal === 'Sedang Disewa' ? ' selected' : '') + '>Sedang Disewa</option>' +
          '<option value="Maintenance"' + (stVal === 'Maintenance' ? ' selected' : '') + '>Maintenance</option>' +
        '</select></td>' +
        '<td style="white-space:nowrap;">' +
          '<button type="button" class="ar-btn ar-btn-outline ar-btn-sm" onclick="editArmadaById(\'' + AR.escHtml(a.id_mobil) + '\')">Edit</button> ' +
          '<button type="button" class="ar-btn ar-btn-danger ar-btn-sm" onclick="confirmDeleteArmada(\'' + AR.escHtml(a.id_mobil) + '\', \'' + AR.escHtml(a.nama) + '\')">Hapus</button>' +
        '</td>' +
      '</tr>';
    }
    body.innerHTML = html;
  }

  function openFormArmada(arm) {
    document.getElementById('formArmada').reset();
    window.APP.uploads.arm_utama = '';
    window.APP.uploads.arm_galeri = [];
    document.getElementById('armGaleriCount').textContent = 'Belum ada foto galeri baru dipilih.';
    var prev = document.getElementById('armFotoPreview');

    if (arm) {
      document.getElementById('armModalTitle').textContent = 'Edit Unit Armada';
      document.getElementById('armId').value = arm.id_mobil;
      document.getElementById('armNama').value = arm.nama;
      document.getElementById('armMerek').value = arm.merek;
      document.getElementById('armPlat').value = arm.plat_nomor;
      document.getElementById('armTahun').value = arm.tahun;
      document.getElementById('armKapasitas').value = arm.kapasitas;
      document.getElementById('armTransmisi').value = arm.transmisi;
      document.getElementById('armKategori').value = arm.kategori;
      document.getElementById('armHarga').value = arm.harga_harian;
      document.getElementById('armStatus').value = arm.status_sheet || arm.status;
      document.getElementById('armSpek').value = arm.spesifikasi || '';
      if (arm.foto_utama_url) {
        prev.src = arm.foto_utama_url;
        prev.classList.remove('ar-hidden');
      } else {
        prev.classList.add('ar-hidden');
      }
    } else {
      document.getElementById('armModalTitle').textContent = 'Tambah Unit Armada';
      document.getElementById('armId').value = '';
      prev.classList.add('ar-hidden');
    }
    window.openModal('modalArmada');
  }

  function editArmadaById(idMobil) {
    var list = window.APP.adminArmada.items || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id_mobil === idMobil) {
        openFormArmada(list[i]);
        return;
      }
    }
  }

  function handleSaveArmada() {
    var AR = getAR();
    var existing = null;
    var idVal = document.getElementById('armId').value;
    var list = window.APP.adminArmada.items || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id_mobil === idVal) existing = list[i];
    }

    var payload = {
      id_mobil: idVal,
      nama: document.getElementById('armNama').value.trim(),
      merek: document.getElementById('armMerek').value.trim(),
      plat_nomor: document.getElementById('armPlat').value.trim(),
      tahun: document.getElementById('armTahun').value,
      kapasitas: document.getElementById('armKapasitas').value,
      transmisi: document.getElementById('armTransmisi').value,
      kategori: document.getElementById('armKategori').value.trim(),
      harga_harian: document.getElementById('armHarga').value,
      status: document.getElementById('armStatus').value,
      spesifikasi: document.getElementById('armSpek').value.trim(),
      foto_utama_url: existing ? existing.foto_utama_url : '',
      galeri_urls: existing ? existing.galeri_urls : [],
      foto_utama_base64: window.APP.uploads.arm_utama,
      galeri_base64_list: window.APP.uploads.arm_galeri
    };

    AR.setBtnLoading('btnSaveArmada', true, 'Menyimpan...');
    AR.apiCall('saveArmada', [window.APP.token, payload], function (res) {
      AR.setBtnLoading('btnSaveArmada', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal menyimpan armada.', 'error');
        return;
      }
      var saved = res.armada;
      var updated = false;
      for (var j = 0; j < window.APP.adminArmada.items.length; j++) {
        if (window.APP.adminArmada.items[j].id_mobil === saved.id_mobil) {
          window.APP.adminArmada.items[j] = saved;
          updated = true;
          break;
        }
      }
      if (!updated) window.APP.adminArmada.items.unshift(saved);
      renderAdminArmadaTable();
      window.closeModal('modalArmada');
      AR.showToast(res.message, 'success');
    }, function () {
      AR.setBtnLoading('btnSaveArmada', false);
    });
  }

  function quickStatusArmada(idMobil, statusBaru) {
    var AR = getAR();
    var list = window.APP.adminArmada.items || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id_mobil === idMobil) {
        list[i].status = statusBaru;
        list[i].status_sheet = statusBaru;
        break;
      }
    }
    AR.apiCall('updateStatusArmada', [window.APP.token, idMobil, statusBaru], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal mengubah status.', 'error');
        loadAdminArmada(true);
        return;
      }
      AR.showToast(res.message, 'success');
    });
  }

  function confirmDeleteArmada(idMobil, nama) {
    var AR = getAR();
    AR.openConfirmModal('Hapus unit armada "' + nama + '" secara permanen?', function () {
      AR.apiCall('deleteArmada', [window.APP.token, idMobil], function (res) {
        if (!res || !res.success) {
          AR.showToast((res && res.message) || 'Gagal menghapus armada.', 'error');
          return;
        }
        window.APP.adminArmada.items = window.APP.adminArmada.items.filter(function (x) {
          return x.id_mobil !== idMobil;
        });
        renderAdminArmadaTable();
        AR.showToast(res.message, 'success');
      });
    });
  }

  // ==========================================================================
  // 5. TAB 3: MANAJEMEN BOOKING, VALIDASI, DP / OVERTIME / DISKON & WA
  // ==========================================================================

  function loadAdminBookings(reset) {
    var AR = getAR();
    if (reset) {
      window.APP.adminBookings.page = 1;
      window.APP.adminBookings.items = [];
    } else {
      window.APP.adminBookings.page += 1;
    }

    var params = {
      page: window.APP.adminBookings.page,
      limit: 15,
      search: (document.getElementById('admBookingSearch').value || '').trim(),
      status: document.getElementById('admBookingStatus').value || 'semua',
      status_bayar: document.getElementById('admBookingBayar').value || 'semua'
    };

    AR.apiCall('getAdminBookings', [window.APP.token, params], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat booking.', 'error');
        return;
      }
      window.APP.adminBookings.items = reset ? res.items : window.APP.adminBookings.items.concat(res.items);
      window.APP.adminBookings.hasMore = !!res.hasMore;
      if (typeof res.pesananBaruCount === 'number') {
        updatePesananBaruBadge(res.pesananBaruCount);
      }
      renderAdminBookingsTable();
      document.getElementById('admBookingMoreWrap').classList.toggle('ar-hidden', !res.hasMore);
    });
  }

  function renderAdminBookingsTable() {
    var AR = getAR();
    var body = document.getElementById('admBookingBody');
    var list = window.APP.adminBookings.items || [];
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="7" style="text-align:center;">Tidak ada data booking.</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var sisaHtml = Number(b.sisa_bayar) > 0
        ? '<br><small style="color:var(--st-danger);">Sisa: ' + AR.formatRupiah(b.sisa_bayar) + '</small>'
        : '<br><small style="color:var(--st-success);">Lunas</small>';

      html += '<tr>' +
        '<td><strong class="ar-mono">' + AR.escHtml(b.kode_booking) + '</strong><br><small style="color:var(--text-muted);">' + AR.escHtml(b.tanggal_buat) + '</small></td>' +
        '<td><strong>' + AR.escHtml(b.nama_pelanggan) + '</strong><br><small class="ar-mono">' + AR.escHtml(b.no_hp) + '</small></td>' +
        '<td>' + AR.escHtml(b.nama_mobil) + '<br><small class="ar-mono">' + AR.escHtml(b.tgl_mulai + ' → ' + b.tgl_selesai) + '</small></td>' +
        '<td>' + AR.escHtml(b.layanan) + (b.nama_sopir ? '<br><small>Sopir: ' + AR.escHtml(b.nama_sopir) + '</small>' : '') + '</td>' +
        '<td class="ar-mono">' + AR.formatRupiah(b.total_biaya) + ' <span class="ar-badge ' + AR.getStatusBadgeClass(b.status_bayar) + '" style="margin-left:4px;">' + AR.escHtml(b.status_bayar || 'Belum Bayar') + '</span>' + sisaHtml + '</td>' +
        '<td><span class="ar-badge ' + AR.getStatusBadgeClass(b.status) + '">' + AR.escHtml(b.status) + '</span></td>' +
        '<td style="white-space:nowrap;">' +
          '<button type="button" class="ar-btn ar-btn-primary ar-btn-sm" onclick="openValidasiBooking(\'' + AR.escHtml(b.kode_booking) + '\')">Validasi</button> ' +
          '<button type="button" class="ar-btn ar-btn-success ar-btn-sm" onclick="kirimWaBooking(\'' + AR.escHtml(b.kode_booking) + '\')">WA</button>' +
        '</td>' +
      '</tr>';
    }
    body.innerHTML = html;
  }

  function hitungPreviewValidasiFinance() {
    var AR = getAR();
    var dasar = Math.max(0, Number(document.getElementById('valBiayaDasar').value) || 0);
    var tambahan = Math.max(0, Number(document.getElementById('valBiayaTambahan').value) || 0);
    var diskon = Math.max(0, Number(document.getElementById('valDiskon').value) || 0);
    var totalAkhir = Math.max(0, dasar + tambahan - diskon);

    var statusBayar = document.getElementById('valStatusBayar').value;
    var dpInput = document.getElementById('valNominalDp');
    var dpVal = Math.max(0, Number(dpInput.value) || 0);
    var sisa = totalAkhir;

    if (statusBayar === 'Lunas') {
      dpInput.value = totalAkhir;
      dpInput.disabled = true;
      sisa = 0;
    } else if (statusBayar === 'Belum Bayar') {
      dpInput.value = 0;
      dpInput.disabled = true;
      sisa = totalAkhir;
    } else {
      dpInput.disabled = false;
      if (dpVal > totalAkhir) {
        dpVal = totalAkhir;
        dpInput.value = dpVal;
      }
      sisa = Math.max(0, totalAkhir - dpVal);
    }

    document.getElementById('valCalcDasar').textContent = AR.formatRupiah(dasar);
    document.getElementById('valCalcTotal').textContent = AR.formatRupiah(totalAkhir);
    var sisaEl = document.getElementById('valCalcSisa');
    sisaEl.textContent = AR.formatRupiah(sisa);
    sisaEl.style.color = sisa > 0 ? 'var(--st-danger)' : 'var(--st-success)';
  }

  function openValidasiBooking(kodeBooking) {
    var AR = getAR();
    var b = null;
    var list = window.APP.adminBookings.items || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].kode_booking === kodeBooking) {
        b = list[i];
        break;
      }
    }
    if (!b) return;

    document.getElementById('valKodeBooking').value = b.kode_booking;
    document.getElementById('valBiayaDasar').value = Number(b.biaya_dasar !== undefined ? b.biaya_dasar : b.total_biaya) || 0;
    document.getElementById('valModalTitle').textContent = 'Validasi Pesanan — ' + b.kode_booking;
    document.getElementById('valCatatan').value = b.catatan || '';
    document.getElementById('valStatusBayar').value = b.status_bayar || 'Belum Bayar';
    document.getElementById('valNominalDp').value = Number(b.nominal_dp) || 0;
    document.getElementById('valBiayaTambahan').value = Number(b.biaya_tambahan) || 0;
    document.getElementById('valDiskon').value = Number(b.diskon) || 0;

    document.getElementById('valInfoDetail').innerHTML =
      '<div class="ar-form-grid-2">' +
        '<div>' +
          '<div><strong>Pelanggan:</strong> ' + AR.escHtml(b.nama_pelanggan) + '</div>' +
          '<div><strong>No WA / Identitas:</strong> <span class="ar-mono">' + AR.escHtml(b.no_hp) + ' / ' + AR.escHtml(b.nik) + '</span></div>' +
          '<div><strong>Alamat Jemput:</strong> ' + AR.escHtml(b.alamat_jemput || '-') + '</div>' +
        '</div>' +
        '<div>' +
          '<div><strong>Unit:</strong> ' + AR.escHtml(b.nama_mobil + ' (' + b.plat_nomor + ')') + '</div>' +
          '<div><strong>Jadwal:</strong> <span class="ar-mono">' + AR.escHtml(b.tgl_mulai + ' s/d ' + b.tgl_selesai + ' (' + b.durasi + ' hari)') + '</span></div>' +
          '<div><strong>Layanan &amp; Metode:</strong> ' + AR.escHtml(b.layanan) + ' &bull; ' + AR.escHtml(b.metode_bayar) + '</div>' +
        '</div>' +
      '</div>';

    var selSopir = document.getElementById('valIdSopir');
    var optHtml = '<option value="">— Tanpa Sopir / Belum Ditugaskan —</option>';
    var sopirs = window.APP.adminSopir || [];
    for (var s = 0; s < sopirs.length; s++) {
      var sp = sopirs[s];
      optHtml += '<option value="' + AR.escHtml(sp.id_sopir) + '"' + (b.id_sopir === sp.id_sopir ? ' selected' : '') + '>' + AR.escHtml(sp.nama + ' (' + sp.status + ')') + '</option>';
    }
    selSopir.innerHTML = optHtml;

    var docs = [
      { label: 'Dokumen Identitas (KTP)', url: b.foto_ktp_url },
      { label: 'Dokumen SIM A', url: b.foto_sim_url },
      { label: 'Bukti Pembayaran', url: b.bukti_bayar_url }
    ];
    var docHtml = '';
    for (var d = 0; d < docs.length; d++) {
      var item = docs[d];
      if (item.url) {
        docHtml += '<div class="ar-upload-box">' +
          '<strong style="font-size:12px;">' + AR.escHtml(item.label) + '</strong>' +
          '<img src="' + AR.escHtml(item.url) + '" alt="' + AR.escHtml(item.label) + '" class="ar-upload-preview" style="cursor:zoom-in;" referrerpolicy="no-referrer" loading="lazy" onclick="openLightbox(\'' + AR.escHtml(item.url) + '\', \'' + AR.escHtml(item.label + ' — ' + b.kode_booking) + '\')">' +
        '</div>';
      } else {
        docHtml += '<div class="ar-upload-box"><strong style="font-size:12px;">' + AR.escHtml(item.label) + '</strong><small style="color:var(--text-muted);">Tidak diunggah</small></div>';
      }
    }
    document.getElementById('valDocsGrid').innerHTML = docHtml;

    hitungPreviewValidasiFinance();
    window.openModal('modalValidasiBooking');
  }

  function aksiValidasiBooking(aksi) {
    var AR = getAR();
    var payload = {
      kode_booking: document.getElementById('valKodeBooking').value,
      aksi: aksi,
      id_sopir: document.getElementById('valIdSopir').value,
      catatan: document.getElementById('valCatatan').value.trim(),
      status_bayar: document.getElementById('valStatusBayar').value,
      nominal_dp: document.getElementById('valNominalDp').value,
      biaya_tambahan: document.getElementById('valBiayaTambahan').value,
      diskon: document.getElementById('valDiskon').value
    };

    AR.apiCall('validasiBooking', [window.APP.token, payload], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memvalidasi booking.', 'error');
        return;
      }

      // Cari nama sopir untuk sinkronisasi tabel
      var namaSopirBaru = '';
      var sopirs = window.APP.adminSopir || [];
      for (var s = 0; s < sopirs.length; s++) {
        if (sopirs[s].id_sopir === res.id_sopir) {
          namaSopirBaru = sopirs[s].nama;
          break;
        }
      }

      var pendingCount = 0;
      for (var i = 0; i < window.APP.adminBookings.items.length; i++) {
        var row = window.APP.adminBookings.items[i];
        if (row.kode_booking === res.kode_booking) {
          row.status = res.status;
          row.id_sopir = res.id_sopir;
          row.nama_sopir = namaSopirBaru;
          row.catatan = res.catatan;
          row.biaya_dasar = res.biaya_dasar;
          row.biaya_tambahan = res.biaya_tambahan;
          row.diskon = res.diskon;
          row.total_biaya = res.total_biaya;
          row.status_bayar = res.status_bayar;
          row.nominal_dp = res.nominal_dp;
          row.sisa_bayar = res.sisa_bayar;
        }
        if (row.status === 'Menunggu Konfirmasi') pendingCount++;
      }

      updatePesananBaruBadge(pendingCount);
      renderAdminBookingsTable();
      window.closeModal('modalValidasiBooking');
      AR.showToast(res.message, 'success');
    });
  }

  function kirimWaBooking(kodeBooking) {
    var AR = getAR();
    AR.apiCall('buatLinkWaBooking', [kodeBooking, 'konfirmasi'], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal membuat link WhatsApp.', 'error');
        return;
      }
      AR.showToast('Membuka WhatsApp...', 'info');
      window.open(res.waUrl, '_blank');
    });
  }

  function kirimWaDariValidasi() {
    var kode = document.getElementById('valKodeBooking').value;
    if (kode) kirimWaBooking(kode);
  }

  // ==========================================================================
  // 6. TAB 4: KALENDER KETERSEDIAAN ARMADA
  // ==========================================================================

  function loadAdminKalender() {
    var AR = getAR();
    var params = {
      mode: document.getElementById('calMode').value || 'minggu',
      startDate: document.getElementById('calStartDate').value || AR.todayIso()
    };

    AR.apiCall('getKalenderArmada', [window.APP.token, params], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat kalender.', 'error');
        return;
      }
      var dates = res.dates || [];
      var armada = res.armada || [];
      var bookings = res.bookings || [];

      var html = '<table class="ar-cal-table"><thead><tr><th class="ar-cal-sticky">Unit Armada</th>';
      for (var d = 0; d < dates.length; d++) {
        html += '<th class="ar-mono">' + AR.escHtml(dates[d].slice(5)) + '</th>';
      }
      html += '</tr></thead><tbody>';

      for (var a = 0; a < armada.length; a++) {
        var unit = armada[a];
        html += '<tr><td class="ar-cal-sticky">' + AR.escHtml(unit.nama) + '<br><small class="ar-mono">' + AR.escHtml(unit.plat_nomor) + '</small></td>';
        for (var j = 0; j < dates.length; j++) {
          var dt = dates[j];
          if (unit.status === 'Maintenance') {
            html += '<td class="ar-cal-maint">Maint</td>';
            continue;
          }
          var hit = null;
          for (var b = 0; b < bookings.length; b++) {
            var bk = bookings[b];
            if (bk.id_mobil === unit.id_mobil && bk.tgl_mulai <= dt && bk.tgl_selesai >= dt) {
              hit = bk;
              break;
            }
          }
          if (hit) {
            var cls = hit.status === 'Menunggu Konfirmasi' ? 'ar-cal-wait' : 'ar-cal-busy';
            html += '<td class="' + cls + '" title="' + AR.escHtml(hit.kode_booking + ' - ' + hit.nama_pelanggan) + '">' + AR.escHtml(String(hit.nama_pelanggan || '').split(' ')[0]) + '</td>';
          } else {
            html += '<td class="ar-cal-ok">&#10003;</td>';
          }
        }
        html += '</tr>';
      }
      html += '</tbody></table>';
      document.getElementById('kalenderContainer').innerHTML = html;
    });
  }

  // ==========================================================================
  // 7. TAB 5: DATA SOPIR (ADMIN) & PORTAL LOGIN SOPIR
  // ==========================================================================

  function loadAdminSopir(silentOnly) {
    var AR = getAR();
    var searchEl = document.getElementById('admSopirSearch');
    var search = (!silentOnly && searchEl) ? (searchEl.value || '').trim() : '';

    AR.apiCall('getAdminSopir', [window.APP.token, { search: search }], function (res) {
      if (!res || !res.success) return;
      window.APP.adminSopir = res.items || [];
      if (!silentOnly) renderAdminSopirTable();
    });
  }

  function renderAdminSopirTable() {
    var AR = getAR();
    var body = document.getElementById('admSopirBody');
    var list = window.APP.adminSopir || [];
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;">Belum ada data sopir.</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      html += '<tr>' +
        '<td class="ar-mono">' + AR.escHtml(s.id_sopir) + '</td>' +
        '<td><strong>' + AR.escHtml(s.nama) + '</strong></td>' +
        '<td class="ar-mono">' + AR.escHtml(s.no_hp) + '</td>' +
        '<td class="ar-mono">' + AR.escHtml(s.username) + '</td>' +
        '<td><span class="ar-badge ' + AR.getStatusBadgeClass(s.status) + '">' + AR.escHtml(s.status) + '</span></td>' +
        '<td style="white-space:nowrap;">' +
          '<button type="button" class="ar-btn ar-btn-outline ar-btn-sm" onclick="editSopirById(\'' + AR.escHtml(s.id_sopir) + '\')">Edit</button> ' +
          '<button type="button" class="ar-btn ar-btn-danger ar-btn-sm" onclick="confirmDeleteSopir(\'' + AR.escHtml(s.id_sopir) + '\', \'' + AR.escHtml(s.nama) + '\')">Hapus</button>' +
        '</td>' +
      '</tr>';
    }
    body.innerHTML = html;
  }

  function openFormSopir(spr) {
    document.getElementById('formSopir').reset();
    if (spr) {
      document.getElementById('sprModalTitle').textContent = 'Edit Data Sopir';
      document.getElementById('sprId').value = spr.id_sopir;
      document.getElementById('sprNama').value = spr.nama;
      document.getElementById('sprNoHp').value = spr.no_hp;
      document.getElementById('sprUsername').value = spr.username;
      document.getElementById('sprStatus').value = spr.status;
      document.getElementById('sprPassHint').textContent = '(Kosongkan jika tidak diganti)';
    } else {
      document.getElementById('sprModalTitle').textContent = 'Tambah Sopir Baru';
      document.getElementById('sprId').value = '';
      document.getElementById('sprPassHint').textContent = '(Wajib untuk sopir baru)';
    }
    window.openModal('modalSopir');
  }

  function editSopirById(idSopir) {
    var list = window.APP.adminSopir || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id_sopir === idSopir) {
        openFormSopir(list[i]);
        return;
      }
    }
  }

  function handleSaveSopir() {
    var AR = getAR();
    var payload = {
      id_sopir: document.getElementById('sprId').value,
      nama: document.getElementById('sprNama').value.trim(),
      no_hp: document.getElementById('sprNoHp').value.trim(),
      username: document.getElementById('sprUsername').value.trim(),
      password: document.getElementById('sprPassword').value,
      status: document.getElementById('sprStatus').value
    };

    AR.setBtnLoading('btnSaveSopir', true, 'Menyimpan...');
    AR.apiCall('saveSopir', [window.APP.token, payload], function (res) {
      AR.setBtnLoading('btnSaveSopir', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal menyimpan sopir.', 'error');
        return;
      }
      window.closeModal('modalSopir');
      loadAdminSopir(false);
      AR.showToast(res.message, 'success');
    }, function () {
      AR.setBtnLoading('btnSaveSopir', false);
    });
  }

  function confirmDeleteSopir(idSopir, nama) {
    var AR = getAR();
    AR.openConfirmModal('Hapus data sopir "' + nama + '"?', function () {
      AR.apiCall('deleteSopir', [window.APP.token, idSopir], function (res) {
        if (!res || !res.success) {
          AR.showToast((res && res.message) || 'Gagal menghapus sopir.', 'error');
          return;
        }
        window.APP.adminSopir = window.APP.adminSopir.filter(function (x) {
          return x.id_sopir !== idSopir;
        });
        renderAdminSopirTable();
        AR.showToast(res.message, 'success');
      });
    });
  }

  function enterSopirView() {
    var AR = getAR();
    AR.saveActiveViewMode('sopir');
    document.body.classList.add('admin-mode');
    document.getElementById('publicView').classList.add('ar-hidden');
    document.getElementById('adminView').classList.add('ar-hidden');
    document.getElementById('sopirView').classList.remove('ar-hidden');
    document.getElementById('sopirNamaHeader').textContent = window.APP.user ? window.APP.user.nama : 'Sopir';
    loadTugasSopir();
  }

  function loadTugasSopir() {
    var AR = getAR();
    AR.apiCall('getTugasSopir', [window.APP.token], function (res) {
      var wrap = document.getElementById('sopirTaskList');
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat tugas.', 'error');
        return;
      }
      var list = res.tugas || [];
      if (!list.length) {
        wrap.innerHTML = '<div class="ar-empty" style="grid-column:1/-1;"><p style="margin:0;">Belum ada jadwal tugas perjalanan untuk Anda saat ini.</p></div>';
        return;
      }

      var html = '';
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        html += '<div class="ar-card" style="margin-bottom:0;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">' +
            '<strong class="ar-mono">' + AR.escHtml(t.kode_booking) + '</strong>' +
            '<span class="ar-badge ' + AR.getStatusBadgeClass(t.status) + '">' + AR.escHtml(t.status) + '</span>' +
          '</div>' +
          '<div><strong>Unit:</strong> ' + AR.escHtml(t.nama_mobil + ' (' + t.plat_nomor + ')') + '</div>' +
          '<div><strong>Pelanggan:</strong> ' + AR.escHtml(t.nama_pelanggan) + '</div>' +
          '<div><strong>Jemput:</strong> ' + AR.escHtml(t.alamat_jemput || '-') + '</div>' +
          '<div><strong>Jadwal:</strong> <span class="ar-mono">' + AR.escHtml(t.tgl_mulai + ' s/d ' + t.tgl_selesai) + '</span></div>' +
          (t.catatan ? '<div style="margin-top:4px; font-size:12px; color:var(--text-muted);"><strong>Catatan:</strong> ' + AR.escHtml(t.catatan) + '</div>' : '') +
          '<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;">' +
            '<a href="https://wa.me/' + AR.escHtml(AR.normalizePhoneDigits(t.no_hp)) + '" target="_blank" rel="noopener noreferrer" class="ar-btn ar-btn-outline ar-btn-sm">WA Pelanggan</a>' +
            (t.status === 'Dikonfirmasi' ? '<button type="button" class="ar-btn ar-btn-primary ar-btn-sm" onclick="updateStatusSopir(\'' + AR.escHtml(t.kode_booking) + '\', \'Sedang Berjalan\')">Mulai Jalan</button>' : '') +
            (t.status === 'Sedang Berjalan' ? '<button type="button" class="ar-btn ar-btn-success ar-btn-sm" onclick="updateStatusSopir(\'' + AR.escHtml(t.kode_booking) + '\', \'Selesai\')">Selesai Perjalanan</button>' : '') +
          '</div>' +
        '</div>';
      }
      wrap.innerHTML = html;
    });
  }

  function updateStatusSopir(kodeBooking, statusBaru) {
    var AR = getAR();
    AR.apiCall('updateStatusPerjalananSopir', [window.APP.token, kodeBooking, statusBaru, ''], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memperbarui status.', 'error');
        return;
      }
      AR.showToast(res.message, 'success');
      loadTugasSopir();
    });
  }

  // ==========================================================================
  // 8. TAB 6: DATABASE & RIWAYAT PELANGGAN
  // ==========================================================================

  function loadAdminPelanggan(reset) {
    var AR = getAR();
    if (reset) {
      window.APP.adminPelanggan.page = 1;
      window.APP.adminPelanggan.items = [];
    } else {
      window.APP.adminPelanggan.page += 1;
    }

    var params = {
      page: window.APP.adminPelanggan.page,
      limit: 20,
      search: (document.getElementById('admPelangganSearch').value || '').trim(),
      tag_status: document.getElementById('admPelangganTag').value || 'semua'
    };

    AR.apiCall('getAdminPelanggan', [window.APP.token, params], function (res) {
      if (!res || !res.success) return;
      window.APP.adminPelanggan.items = reset ? res.items : window.APP.adminPelanggan.items.concat(res.items);
      window.APP.adminPelanggan.hasMore = !!res.hasMore;
      renderAdminPelangganTable();
      document.getElementById('admPelangganMoreWrap').classList.toggle('ar-hidden', !res.hasMore);
    });
  }

  function renderAdminPelangganTable() {
    var AR = getAR();
    var body = document.getElementById('admPelangganBody');
    var list = window.APP.adminPelanggan.items || [];
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;">Belum ada data pelanggan.</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      html += '<tr>' +
        '<td><strong>' + AR.escHtml(p.nama) + '</strong><br><small class="ar-mono">' + AR.escHtml(p.id_pelanggan) + '</small></td>' +
        '<td class="ar-mono">' + AR.escHtml(p.no_hp) + '<br><small>ID: ' + AR.escHtml(p.nik) + '</small></td>' +
        '<td class="ar-mono">' + AR.escHtml(p.total_sewa) + 'x</td>' +
        '<td><span class="ar-badge ' + AR.getStatusBadgeClass(p.tag_status) + '">' + AR.escHtml(p.tag_status) + '</span></td>' +
        '<td>' + AR.escHtml(p.catatan || '-') + '</td>' +
        '<td><button type="button" class="ar-btn ar-btn-outline ar-btn-sm" onclick="openModalPelanggan(\'' + AR.escHtml(p.id_pelanggan) + '\')">Detail &amp; Tag</button></td>' +
      '</tr>';
    }
    body.innerHTML = html;
  }

  function openModalPelanggan(idPelanggan) {
    var AR = getAR();
    var plg = null;
    var list = window.APP.adminPelanggan.items || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id_pelanggan === idPelanggan) {
        plg = list[i];
        break;
      }
    }
    if (!plg) return;

    document.getElementById('plgId').value = plg.id_pelanggan;
    document.getElementById('plgHeaderInfo').innerHTML =
      '<strong>' + AR.escHtml(plg.nama) + '</strong> &bull; WA: <span class="ar-mono">' + AR.escHtml(plg.no_hp) + '</span> &bull; ID: <span class="ar-mono">' + AR.escHtml(plg.nik) + '</span> &bull; Total Sewa: <strong>' + AR.escHtml(plg.total_sewa) + 'x</strong>';
    document.getElementById('plgTagStatus').value = plg.tag_status;
    document.getElementById('plgCatatan').value = plg.catatan || '';
    document.getElementById('plgRiwayatWrap').innerHTML = '<div style="padding:12px;">Memuat riwayat...</div>';
    window.openModal('modalPelanggan');

    AR.apiCall('getRiwayatPelanggan', [window.APP.token, plg.no_hp, plg.nik], function (res) {
      var wrap = document.getElementById('plgRiwayatWrap');
      var items = (res && res.success) ? res.items : [];
      if (!items.length) {
        wrap.innerHTML = '<div style="padding:12px; color:var(--text-muted);">Belum ada riwayat transaksi.</div>';
        return;
      }
      var html = '<table class="ar-table" style="min-width:520px;"><thead><tr><th>Kode</th><th>Unit</th><th>Jadwal</th><th>Total</th><th>Bayar</th><th>Status</th></tr></thead><tbody>';
      for (var j = 0; j < items.length; j++) {
        var r = items[j];
        html += '<tr>' +
          '<td class="ar-mono">' + AR.escHtml(r.kode_booking) + '</td>' +
          '<td>' + AR.escHtml(r.nama_mobil) + '</td>' +
          '<td class="ar-mono">' + AR.escHtml(r.tgl_mulai + ' → ' + r.tgl_selesai) + '</td>' +
          '<td class="ar-mono">' + AR.formatRupiah(r.total_biaya) + '</td>' +
          '<td><span class="ar-badge ' + AR.getStatusBadgeClass(r.status_bayar) + '">' + AR.escHtml(r.status_bayar || 'Belum Bayar') + '</span></td>' +
          '<td><span class="ar-badge ' + AR.getStatusBadgeClass(r.status) + '">' + AR.escHtml(r.status) + '</span></td>' +
        '</tr>';
      }
      html += '</tbody></table>';
      wrap.innerHTML = html;
    });
  }

  function handleSavePelangganTag() {
    var AR = getAR();
    var id = document.getElementById('plgId').value;
    var tag = document.getElementById('plgTagStatus').value;
    var cat = document.getElementById('plgCatatan').value.trim();

    AR.setBtnLoading('btnSavePelanggan', true, 'Menyimpan...');
    AR.apiCall('updatePelangganTag', [window.APP.token, id, tag, cat], function (res) {
      AR.setBtnLoading('btnSavePelanggan', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memperbarui pelanggan.', 'error');
        return;
      }
      for (var i = 0; i < window.APP.adminPelanggan.items.length; i++) {
        if (window.APP.adminPelanggan.items[i].id_pelanggan === id) {
          window.APP.adminPelanggan.items[i].tag_status = tag;
          window.APP.adminPelanggan.items[i].catatan = cat;
          break;
        }
      }
      renderAdminPelangganTable();
      window.closeModal('modalPelanggan');
      AR.showToast(res.message, 'success');
    }, function () {
      AR.setBtnLoading('btnSavePelanggan', false);
    });
  }

  // ==========================================================================
  // 9. TAB 7: LAPORAN KEUANGAN (OMZET BERSIH, DITERIMA, PIUTANG) + CSV & PDF
  // ==========================================================================

  function toggleLaporanDateInput() {
    var p = document.getElementById('lapPeriode').value;
    document.getElementById('lapBulan').classList.toggle('ar-hidden', p !== 'bulanan');
    document.getElementById('lapTanggal').classList.toggle('ar-hidden', p === 'bulanan');
  }

  function getLaporanParams() {
    var AR = getAR();
    return {
      periode: document.getElementById('lapPeriode').value || 'bulanan',
      bulan: document.getElementById('lapBulan').value || AR.todayIso().slice(0, 7),
      tanggal: document.getElementById('lapTanggal').value || AR.todayIso()
    };
  }

  function loadAdminLaporan() {
    var AR = getAR();
    AR.apiCall('getLaporanKeuangan', [window.APP.token, getLaporanParams()], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal memuat laporan.', 'error');
        return;
      }
      var lap = res.laporan || {};
      document.getElementById('lapTotalPendapatan').textContent = AR.formatRupiah(lap.totalPendapatan || 0);
      document.getElementById('lapTotalDiterima').textContent = AR.formatRupiah(lap.totalDiterima || 0);
      document.getElementById('lapTotalPiutang').textContent = AR.formatRupiah(lap.totalPiutang || 0);
      document.getElementById('lapJumlahTransaksi').textContent = lap.jumlahTransaksi || 0;

      var body = document.getElementById('admLaporanBody');
      var items = lap.items || [];
      if (!items.length) {
        body.innerHTML = '<tr><td colspan="8" style="text-align:center;">Tidak ada transaksi pada periode ini.</td></tr>';
        return;
      }
      var html = '';
      for (var i = 0; i < items.length; i++) {
        var r = items[i];
        html += '<tr>' +
          '<td class="ar-mono">' + AR.escHtml(r.kode_booking) + '</td>' +
          '<td>' + AR.escHtml(r.nama_pelanggan) + '</td>' +
          '<td>' + AR.escHtml(r.nama_mobil) + '</td>' +
          '<td class="ar-mono">' + AR.escHtml(r.tgl_mulai + ' → ' + r.tgl_selesai) + '</td>' +
          '<td><span class="ar-badge ' + AR.getStatusBadgeClass(r.status_bayar) + '">' + AR.escHtml(r.status_bayar || 'Belum Bayar') + '</span></td>' +
          '<td class="ar-mono">' + AR.formatRupiah(r.total_biaya) + '</td>' +
          '<td class="ar-mono" style="color:' + (Number(r.sisa_bayar) > 0 ? 'var(--st-danger)' : 'var(--st-success)') + ';">' + AR.formatRupiah(r.sisa_bayar) + '</td>' +
          '<td><span class="ar-badge ' + AR.getStatusBadgeClass(r.status) + '">' + AR.escHtml(r.status) + '</span></td>' +
        '</tr>';
      }
      body.innerHTML = html;
    });
  }

  function handleExportCSV() {
    var AR = getAR();
    AR.showToast('Menyiapkan file CSV...', 'info');
    AR.apiCall('exportLaporanCSV', [window.APP.token, getLaporanParams()], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal ekspor CSV.', 'error');
        return;
      }
      var blob = new Blob([res.csvContent], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      AR.showToast('CSV berhasil diunduh.', 'success');
    });
  }

  function handleExportPDF() {
    var AR = getAR();
    AR.showToast('Membuat PDF laporan di Google Drive...', 'info');
    AR.apiCall('exportLaporanPDF', [window.APP.token, getLaporanParams()], function (res) {
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal ekspor PDF.', 'error');
        return;
      }
      AR.showToast('PDF tersimpan di Drive! Membuka link unduh...', 'success');
      window.open(res.downloadUrl || res.pdfUrl, '_blank');
    });
  }

  // ==========================================================================
  // 10. TAB 8: PENGATURAN WHITE-LABEL & KARTU QR CODE PENYEWA
  // ==========================================================================

  function loadAdminPengaturan() {
    var AR = getAR();
    // Render kartu QR langsung dari data aktif
    if (typeof window.renderRentalQrCard === 'function') {
      window.renderRentalQrCard();
    }

    AR.apiCall('getPengaturan', [], function (res) {
      if (!res || !res.success || !res.pengaturan) return;
      var p = res.pengaturan;
      window.APP.uploads.logo = '';
      window.APP.uploads.reset_logo = false;
      window.APP.uploads.qris = '';
      window.APP.uploads.reset_qris = false;

      document.getElementById('setNamaRental').value = p.nama_rental || '';
      document.getElementById('setTagline').value = p.tagline || '';
      document.getElementById('setPromoBanner').value = p.promo_banner || '';
      document.getElementById('setHeroSubjudul').value = p.hero_subjudul || '';
      document.getElementById('setPengumuman').value = p.pengumuman || '';
      document.getElementById('setWaAdmin').value = p.wa_admin || '';
      document.getElementById('setWaSupport').value = p.wa_support || '0851-1314-8357';
      document.getElementById('setBiayaAntar').value = p.biaya_antar || '50000';
      document.getElementById('setTarifSopir').value = p.tarif_sopir_harian || '150000';
      document.getElementById('setTheme').value = p.theme === 'dark' ? 'dark' : 'light';

      var accent = /^#[0-9A-Fa-f]{6}$/.test(p.accent_color || '') ? p.accent_color.toUpperCase() : '#0D9488';
      document.getElementById('setAccentColor').value = accent;
      document.getElementById('setAccentHex').value = accent;

      document.getElementById('setNamaGarasi').value = p.nama_garasi || '';
      document.getElementById('setAlamatGarasi').value = p.alamat_garasi || '';
      document.getElementById('setLokasiKoordinat').value = p.lokasi_koordinat || '';
      document.getElementById('setJamOperasional').value = p.jam_operasional || '';

      var medsos = AR.parseMedsosObj ? AR.parseMedsosObj(p.link_medsos) : { instagram: '', tiktok: '', facebook: '' };
      document.getElementById('setIgUrl').value = medsos.instagram || '';
      document.getElementById('setTiktokUrl').value = medsos.tiktok || '';
      document.getElementById('setFbUrl').value = medsos.facebook || '';

      document.getElementById('setRekening').value = p.rekening_info || '';
      document.getElementById('setSyarat').value = p.syarat_ketentuan || '';

      var prev = document.getElementById('setLogoPreview');
      if (p.logo_url && p.logo_url !== 'placeholder') {
        prev.src = p.logo_url;
        prev.classList.remove('ar-hidden');
      } else {
        prev.classList.add('ar-hidden');
      }

      var prevQris = document.getElementById('setQrisPreview');
      if (prevQris) {
        if (p.qris_url) {
          prevQris.src = p.qris_url;
          prevQris.classList.remove('ar-hidden');
        } else {
          prevQris.classList.add('ar-hidden');
        }
      }

      AR.applyBrandingPengaturan(p);
      if (typeof window.renderRentalQrCard === 'function') {
        window.renderRentalQrCard();
      }
    });
  }

  function resetLogoSetting() {
    var AR = getAR();
    window.APP.uploads.logo = '';
    window.APP.uploads.reset_logo = true;
    document.getElementById('setLogoFile').value = '';
    document.getElementById('setLogoPreview').classList.add('ar-hidden');
    AR.showToast('Logo akan direset ke default saat Anda klik Simpan.', 'info');
  }

  function resetQrisSetting() {
    var AR = getAR();
    window.APP.uploads.qris = '';
    window.APP.uploads.reset_qris = true;
    document.getElementById('setQrisFile').value = '';
    document.getElementById('setQrisPreview').classList.add('ar-hidden');
    AR.showToast('Gambar QRIS akan dihapus saat Anda klik Simpan.', 'info');
  }

  function handleSavePengaturan() {
    var AR = getAR();
    var accentHex = (document.getElementById('setAccentHex').value || document.getElementById('setAccentColor').value || '#0D9488').trim();
    if (accentHex.charAt(0) !== '#') accentHex = '#' + accentHex;
    if (!/^#[0-9A-Fa-f]{6}$/.test(accentHex)) accentHex = '#0D9488';

    var themeChoice = document.getElementById('setTheme').value === 'dark' ? 'dark' : 'light';

    var payload = {
      nama_rental: document.getElementById('setNamaRental').value.trim(),
      tagline: document.getElementById('setTagline').value.trim(),
      hero_subjudul: document.getElementById('setHeroSubjudul').value.trim(),
      promo_banner: document.getElementById('setPromoBanner').value.trim(),
      pengumuman: document.getElementById('setPengumuman').value.trim(),
      wa_admin: document.getElementById('setWaAdmin').value.trim(),
      wa_support: document.getElementById('setWaSupport').value.trim() || '0851-1314-8357',
      biaya_antar: document.getElementById('setBiayaAntar').value,
      tarif_sopir_harian: document.getElementById('setTarifSopir').value,
      theme: themeChoice,
      accent_color: accentHex,
      jam_operasional: document.getElementById('setJamOperasional').value.trim(),
      link_medsos: {
        instagram: document.getElementById('setIgUrl').value.trim(),
        tiktok: document.getElementById('setTiktokUrl').value.trim(),
        facebook: document.getElementById('setFbUrl').value.trim()
      },
      nama_garasi: document.getElementById('setNamaGarasi').value.trim(),
      alamat_garasi: document.getElementById('setAlamatGarasi').value.trim(),
      lokasi_koordinat: document.getElementById('setLokasiKoordinat').value.trim(),
      rekening_info: document.getElementById('setRekening').value.trim(),
      syarat_ketentuan: document.getElementById('setSyarat').value.trim(),
      logo_base64: window.APP.uploads.logo,
      reset_logo: window.APP.uploads.reset_logo,
      qris_base64: window.APP.uploads.qris,
      reset_qris: window.APP.uploads.reset_qris
    };

    AR.setBtnLoading('btnSimpanPengaturan', true, 'Menyimpan...');
    AR.apiCall('savePengaturan', [window.APP.token, payload], function (res) {
      AR.setBtnLoading('btnSimpanPengaturan', false);
      if (!res || !res.success) {
        AR.showToast((res && res.message) || 'Gagal menyimpan pengaturan.', 'error');
        return;
      }

      window.APP.uploads.logo = '';
      window.APP.uploads.reset_logo = false;
      window.APP.uploads.qris = '';
      window.APP.uploads.reset_qris = false;
      document.getElementById('setLogoFile').value = '';
      document.getElementById('setQrisFile').value = '';

      // Terapkan tema pilihan admin langsung pada perangkat ini juga
      AR.applyTheme(themeChoice, true);
      AR.applyBrandingPengaturan(res.pengaturan);

      // Update preview logo & QRIS bila baru upload atau dihapus
      var prev = document.getElementById('setLogoPreview');
      if (res.pengaturan.logo_url && res.pengaturan.logo_url !== 'placeholder') {
        prev.src = res.pengaturan.logo_url;
        prev.classList.remove('ar-hidden');
      } else {
        prev.classList.add('ar-hidden');
      }

      var prevQris = document.getElementById('setQrisPreview');
      if (prevQris) {
        if (res.pengaturan.qris_url) {
          prevQris.src = res.pengaturan.qris_url;
          prevQris.classList.remove('ar-hidden');
        } else {
          prevQris.classList.add('ar-hidden');
        }
      }

      // Refresh cache publik agar langsung sinkron saat pindah ke beranda
      var cached = AR.readPublicCache();
      if (cached && cached.success) {
        cached.pengaturan = res.pengaturan;
        AR.savePublicCache(cached);
      }

      // Perbarui Kartu QR Code PNG (Admin & Publik) dengan brand & warna terbaru
      if (typeof window.renderRentalQrCard === 'function') {
        window.renderRentalQrCard();
      }

      AR.showToast(res.message || 'Pengaturan berhasil disimpan.', 'success');
    }, function () {
      AR.setBtnLoading('btnSimpanPengaturan', false);
    });
  }

  // Expose global functions untuk dipanggil app-core.js & inline HTML handlers
  window.enterAdminView = enterAdminView;
  window.enterSopirView = enterSopirView;
  window.showPublicFromAdmin = showPublicFromAdmin;
  window.toggleAdminSidebar = toggleAdminSidebar;
  window.switchAdminTab = switchAdminTab;
  window.handleLogin = handleLogin;
  window.handleLogout = handleLogout;
  window.handleGantiPassword = handleGantiPassword;
  window.refreshPengingatHarian = refreshPengingatHarian;
  window.loadAdminArmada = loadAdminArmada;
  window.openFormArmada = openFormArmada;
  window.editArmadaById = editArmadaById;
  window.handleSaveArmada = handleSaveArmada;
  window.quickStatusArmada = quickStatusArmada;
  window.confirmDeleteArmada = confirmDeleteArmada;
  window.loadAdminBookings = loadAdminBookings;
  window.openValidasiBooking = openValidasiBooking;
  window.hitungPreviewValidasiFinance = hitungPreviewValidasiFinance;
  window.aksiValidasiBooking = aksiValidasiBooking;
  window.kirimWaBooking = kirimWaBooking;
  window.kirimWaDariValidasi = kirimWaDariValidasi;
  window.loadAdminKalender = loadAdminKalender;
  window.loadAdminSopir = loadAdminSopir;
  window.openFormSopir = openFormSopir;
  window.editSopirById = editSopirById;
  window.handleSaveSopir = handleSaveSopir;
  window.confirmDeleteSopir = confirmDeleteSopir;
  window.loadTugasSopir = loadTugasSopir;
  window.updateStatusSopir = updateStatusSopir;
  window.loadAdminPelanggan = loadAdminPelanggan;
  window.openModalPelanggan = openModalPelanggan;
  window.handleSavePelangganTag = handleSavePelangganTag;
  window.toggleLaporanDateInput = toggleLaporanDateInput;
  window.loadAdminLaporan = loadAdminLaporan;
  window.handleExportCSV = handleExportCSV;
  window.handleExportPDF = handleExportPDF;
  window.resetLogoSetting = resetLogoSetting;
  window.resetQrisSetting = resetQrisSetting;
  window.handleSavePengaturan = handleSavePengaturan;
})();

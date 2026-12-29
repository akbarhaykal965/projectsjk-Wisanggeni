/**
 * Router Utama, Autentikasi & Chrome Navigasi ThriftHub (Live MariaDB)
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  function getNavItemsForRole(role) {
    const all = [
      { id: 'dashboard', label: 'Dashboard & Analitik', section: 'Ringkasan', roles: ['ADMIN', 'KASIR', 'GUDANG', 'MITRA_KONSINYASI', 'PEMBELI'] },
      { id: 'storefront', label: 'Etalase & Kurasi Premium', section: 'Omnichannel', roles: ['ADMIN', 'PEMBELI', 'KASIR'] },
      { id: 'qrStudio', label: 'Label QR & Scanner', section: 'Omnichannel', roles: ['ADMIN', 'KASIR', 'GUDANG', 'MITRA_KONSINYASI', 'PEMBELI'] },
      { id: 'pos', label: 'Kasir (POS) & Transaksi', section: 'Omnichannel', roles: ['ADMIN', 'KASIR', 'PEMBELI'] },
      { id: 'inventory', label: 'Katalog & Multi-Gudang', section: 'Operasional Gudang', roles: ['ADMIN', 'GUDANG', 'KASIR'] },
      { id: 'mutations', label: 'Mutasi Stok Gudang', section: 'Operasional Gudang', roles: ['ADMIN', 'GUDANG'] },
      { id: 'consignment', label: 'Konsinyasi & Bagi Hasil', section: 'Keuangan & Mitra', roles: ['ADMIN', 'MITRA_KONSINYASI'] },
      { id: 'master', label: 'Pengguna, Lokasi & Skema', section: 'Sistem', roles: ['ADMIN'] }
    ];
    return all.filter((item) => item.roles.includes(role));
  }

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard Operasional ThriftHub',
      subtitle: 'Ringkasan inventaris multi-gudang, penjualan omnichannel, dan bagi hasil konsinyasi'
    },
    storefront: {
      title: 'Etalase Pembeli & Kurasi Premium',
      subtitle: 'Katalog online produk thrift dengan penanda kurasi premium (Query 4) & checkout keranjang'
    },
    qrStudio: {
      title: 'Label QR Produk & QR Scanner',
      subtitle: 'Generate hang-tag QR untuk setiap produk dan scan untuk langsung membuka halaman produk tersebut'
    },
    productDetail: {
      title: 'Detail Produk Hasil Scan QR',
      subtitle: 'Informasi kurasi, stok multi-gudang, label QR, dan aksi transaksi langsung'
    },
    pos: {
      title: 'Kasir (POS) & Riwayat Transaksi',
      subtitle: 'Penjualan walk-in / member di cabang toko serta rekap transaksi POS & ONLINE (Query 5)'
    },
    inventory: {
      title: 'Katalog Produk & Stok Multi-Gudang',
      subtitle: 'Distribusi stok tiap lokasi (Query 1) dan evaluasi produk dead-stock (Query 2)'
    },
    mutations: {
      title: 'Mutasi Stok Antar Gudang & Toko',
      subtitle: 'Catat penerimaan barang masuk/mitra dan perpindahan stok beserta audit log (Query 6)'
    },
    consignment: {
      title: 'Konsinyasi & Pencairan Bagi Hasil Mitra',
      subtitle: 'Kelola kontrak titip jual serta pantau hak mitra belum dicairkan (Query 3)'
    },
    master: {
      title: 'Master Data & Skema Database',
      subtitle: 'Daftar pengguna (RBAC), cabang lokasi gudang/toko, kategori, dan struktur 11 tabel SQL'
    }
  };

  function showAuthGate(mode = 'login') {
    document.getElementById('appShell').style.display = 'none';
    document.getElementById('authGate').style.display = 'grid';
    switchAuthTab(mode);
  }

  function showAppShell() {
    document.getElementById('authGate').style.display = 'none';
    document.getElementById('appShell').style.display = '';
  }

  function setAuthError(msg) {
    const box = document.getElementById('authErrorBox');
    if (!msg) {
      box.style.display = 'none';
      box.textContent = '';
    } else {
      box.style.display = 'block';
      box.textContent = msg;
    }
  }

  function switchAuthTab(mode) {
    const isReg = mode === 'register';
    document.getElementById('authLoginForm').style.display = isReg ? 'none' : 'block';
    document.getElementById('authRegisterForm').style.display = isReg ? 'block' : 'none';
    document.getElementById('authTabLogin').className = `btn btn-sm ${isReg ? 'btn-outline' : 'btn-primary'}`;
    document.getElementById('authTabRegister').className = `btn btn-sm ${isReg ? 'btn-primary' : 'btn-outline'}`;
    setAuthError('');
  }

  function renderActiveUserCard() {
    const { esc, getActiveUser, getActiveRoleName } = UI;
    const activeUser = getActiveUser();
    const role = getActiveRoleName();
    document.getElementById('activeUserName').textContent = activeUser ? activeUser.nama : '-';
    document.getElementById('activeRoleBadge').innerHTML = `
      <span class="badge badge-slate">${esc(role)}</span>
      <span style="opacity:.8">${esc(activeUser ? activeUser.email : '')}</span>
    `;
    const crudBtn = document.getElementById('crudLinkBtn');
    if (crudBtn) {
      crudBtn.style.display = ['ADMIN', 'GUDANG', 'KASIR'].includes(role) ? '' : 'none';
    }
  }

  function renderNav() {
    const { state, esc, getActiveRoleName, closeMobileSidebar } = UI;
    const role = getActiveRoleName();
    const items = getNavItemsForRole(role);
    if (state.activeView !== 'productDetail' && !items.some((i) => i.id === state.activeView)) {
      state.activeView = items[0] ? items[0].id : 'dashboard';
    }

    const q2Count = Store.runQuery2().length;
    const q3Count = Store.runQuery3(100000).length;
    const pendingTrx = Store.getDb().transaksi.filter((t) => t.status_pembayaran === 'PENDING').length;

    const pillFor = (id) => {
      if (id === 'inventory' && q2Count > 0) return `${q2Count} dead`;
      if (id === 'consignment' && q3Count > 0) return `${q3Count} cair`;
      if (id === 'pos' && pendingTrx > 0) return `${pendingTrx} pending`;
      return '';
    };

    let lastSection = '';
    const html = items
      .map((item) => {
        let secHtml = '';
        if (item.section !== lastSection) {
          lastSection = item.section;
          secHtml = `<div class="nav-section-label">${esc(item.section)}</div>`;
        }
        const pill = pillFor(item.id);
        return `
          ${secHtml}
          <button class="nav-btn ${state.activeView === item.id ? 'active' : ''}" data-view="${item.id}">
            <span>${esc(item.label)}</span>
            ${pill ? `<span class="nav-pill">${esc(pill)}</span>` : ''}
          </button>
        `;
      })
      .join('');

    const navList = document.getElementById('navList');
    navList.innerHTML = html;
    navList.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeView = btn.dataset.view;
        closeMobileSidebar();
        renderAll();
      });
    });
  }

  function updateHeaderAndBadges() {
    const { state } = UI;
    const meta = VIEW_META[state.activeView] || VIEW_META.dashboard;
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSubtitle').textContent = meta.subtitle;

    const totalCartQty = state.onlineCart.reduce((s, c) => s + c.jumlah, 0);
    document.getElementById('cartCountBadge').textContent = String(totalCartQty);
  }

  function renderMainContent() {
    const { state } = UI;
    if (state.activeView !== 'qrStudio' && typeof Features.stopScannerCamera === 'function') {
      Features.stopScannerCamera();
    }
    const container = document.getElementById('mainContent');
    const viewRenderer = Features[state.activeView] || Features.dashboard;
    if (typeof viewRenderer === 'function') {
      viewRenderer(container);
    }
  }

  function renderAll() {
    renderActiveUserCard();
    renderNav();
    updateHeaderAndBadges();
    renderMainContent();
  }

  function checkInitialQrRoute() {
    const { state } = UI;
    const params = new URLSearchParams(window.location.search);
    const qrQuery = params.get('qr');
    const hashMatch = window.location.hash.match(/qr=([^&]+)/i);
    const rawQr = qrQuery || (hashMatch ? decodeURIComponent(hashMatch[1]) : '');
    if (rawQr) {
      const prod = Store.findProdukByQr(rawQr);
      if (prod) {
        state.selectedProductId = prod.produk_id;
        state.lastScannedQr = prod.kode_qr;
        state.activeView = 'productDetail';
      }
    }
  }

  async function enterAuthenticatedApp(user) {
    const { state, showToast } = UI;
    await Store.syncFromServer();
    state.activeUserId = user.pengguna_id;
    state.onlinePembeliId = user.pengguna_id;
    if (!Store.findLokasi(state.posLokasiId)) {
      const firstStore = Store.getDb().lokasi_gudang.find((l) => l.tipe_lokasi === 'TOKO') || Store.getDb().lokasi_gudang[0];
      if (firstStore) state.posLokasiId = firstStore.lokasi_id;
    }
    showAppShell();
    checkInitialQrRoute();
    renderAll();
    showToast(`Selamat datang, ${user.nama} (${user.nama_peran}).`, 'success');
  }

  async function init() {
    const { state, showToast, openCartDrawer, closeCartDrawer, closeModal } = UI;

    UI.renderAll = renderAll;
    UI.updateHeaderAndBadges = updateHeaderAndBadges;

    document.getElementById('authTabLogin').addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('authTabRegister').addEventListener('click', () => switchAuthTab('register'));

    document.getElementById('authLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthError('');
      const btn = document.getElementById('loginSubmitBtn');
      btn.disabled = true;
      try {
        const user = await Store.login({
          email: document.getElementById('loginEmail').value,
          password: document.getElementById('loginPassword').value
        });
        document.getElementById('loginPassword').value = '';
        await enterAuthenticatedApp(user);
      } catch (err) {
        setAuthError(err.message);
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('authRegisterForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthError('');
      const btn = document.getElementById('regSubmitBtn');
      btn.disabled = true;
      try {
        const user = await Store.register({
          nama: document.getElementById('regNama').value,
          email: document.getElementById('regEmail').value,
          no_hp: document.getElementById('regNoHp').value,
          password: document.getElementById('regPassword').value
        });
        document.getElementById('regPassword').value = '';
        await enterAuthenticatedApp(user);
      } catch (err) {
        setAuthError(err.message);
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      try {
        await Store.logout();
      } catch (_err) {
        // Tetap kembali ke layar login
      }
      state.posCart = [];
      state.onlineCart = [];
      state.activeView = 'dashboard';
      showAuthGate('login');
      showToast('Anda telah logout.', 'info');
    });

    document.getElementById('refreshDataBtn').addEventListener('click', async () => {
      try {
        await Store.syncFromServer();
        showToast('Data berhasil dimuat ulang dari MariaDB.', 'info');
        renderAll();
      } catch (err) {
        showToast(err.message, 'error');
        if (err.status === 401) showAuthGate('login');
      }
    });

    document.getElementById('openQrScanBtn').addEventListener('click', () => {
      state.activeView = 'qrStudio';
      renderAll();
    });
    document.getElementById('openSqlModalBtn').addEventListener('click', () => {
      if (typeof Features.openSqlExplorerModal === 'function') {
        Features.openSqlExplorerModal();
      }
    });
    document.getElementById('openCartBtn').addEventListener('click', openCartDrawer);
    document.getElementById('closeCartBtn').addEventListener('click', closeCartDrawer);
    document.getElementById('cartBackdrop').addEventListener('click', closeCartDrawer);

    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    document.getElementById('openSidebarBtn').addEventListener('click', () => {
      const sidebar = document.getElementById('sidebar');
      if (window.innerWidth <= 860) {
        sidebar.classList.toggle('open');
      } else {
        sidebar.classList.toggle('collapsed');
      }
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', () => {
      const sidebar = document.getElementById('sidebar');
      sidebar.classList.remove('open');
      if (window.innerWidth > 860) {
        sidebar.classList.add('collapsed');
      }
    });

    window.addEventListener('hashchange', () => {
      const m = window.location.hash.match(/qr=([^&]+)/i);
      if (m && m[1] && typeof Features.navigateToProductByQr === 'function') {
        Features.navigateToProductByQr(decodeURIComponent(m[1]), true);
      }
    });

    try {
      const auth = await Store.checkAuth();
      if (auth.authenticated && auth.user) {
        await enterAuthenticatedApp(auth.user);
      } else {
        showAuthGate('login');
      }
    } catch (err) {
      showAuthGate('login');
      setAuthError(err.message);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);

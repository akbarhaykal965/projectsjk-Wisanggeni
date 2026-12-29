/**
 * Router Utama — Clean Top-Navbar Storefront (Urban Threads Style) + Staff Ops Menu
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  function getOpsItemsForRole(role) {
    const all = [
      { id: 'dashboard', label: 'Dashboard', roles: ['ADMIN', 'KASIR', 'GUDANG', 'MITRA_KONSINYASI'] },
      { id: 'pos', label: 'Kasir Toko (POS) & Pesanan', roles: ['ADMIN', 'KASIR'] },
      { id: 'inventory', label: 'Stok & Tambah Produk', roles: ['ADMIN', 'GUDANG', 'KASIR'] },
      { id: 'mutations', label: 'Pindah / Restock Barang', roles: ['ADMIN', 'GUDANG'] },
      { id: 'consignment', label: 'Mitra & Bagi Hasil', roles: ['ADMIN', 'MITRA_KONSINYASI'] },
      { id: 'master', label: 'Pengguna & Cabang Toko', roles: ['ADMIN'] }
    ];
    return all.filter((i) => i.roles.includes(role));
  }

  const VIEW_META = {
    dashboard: { title: 'Dashboard ThriftHub', subtitle: 'Panel interaktif Bimo, penjualan, stok cabang, dan pesanan terbaru' },
    checkout: { title: 'Pembayaran Pesanan', subtitle: 'Pilih metode bayar: QRIS, Transfer Bank, E-Wallet, atau Bayar di Toko' },
    qrStudio: { title: 'QR & Scan Barang', subtitle: 'Cetak label QR atau scan barang untuk langsung membuka detail produk' },
    productDetail: { title: 'Detail Produk', subtitle: 'Foto produk, kondisi, ukuran, stok tiap cabang, dan tombol beli' },
    pos: { title: 'Kasir & Pesanan', subtitle: 'Riwayat pesanan Anda atau proses transaksi langsung di toko' },
    inventory: { title: 'Stok & Produk', subtitle: 'Kelola daftar produk, foto, stok cabang, dan barang belum laku' },
    mutations: { title: 'Pindah / Restock Barang', subtitle: 'Catat barang masuk baru atau transfer stok antar gudang dan toko' },
    consignment: { title: 'Mitra & Bagi Hasil', subtitle: 'Kelola barang titipan mitra dan pencairan hasil penjualan' },
    master: { title: 'Pengguna & Cabang Toko', subtitle: 'Atur peran pengguna dan lihat daftar lokasi toko maupun gudang' }
  };

  function showAuthGate(mode = 'login') {
    if (typeof Features.stopHeroAuto === 'function') Features.stopHeroAuto();
    if (typeof Features.stopScannerCamera === 'function') Features.stopScannerCamera();
    document.getElementById('appShell').style.display = 'none';
    document.getElementById('authGate').style.display = 'grid';
    if (global.ThriftHubMascot && typeof global.ThriftHubMascot.setFloatingVisible === 'function') {
      global.ThriftHubMascot.setFloatingVisible(false);
    }
    switchAuthTab(mode);
  }

  function showAppShell() {
    document.getElementById('authGate').style.display = 'none';
    document.getElementById('appShell').style.display = 'flex';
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

  function closeAllMenus() {
    document.querySelectorAll('.nav-menu.open').forEach((m) => m.classList.remove('open'));
    const nav = document.getElementById('topNavLinks');
    if (nav) nav.classList.remove('open');
  }

  function renderAccountAndOpsMenu() {
    const { esc, getActiveUser, getActiveRoleName } = UI;
    const activeUser = getActiveUser();
    const role = getActiveRoleName();

    document.getElementById('activeUserName').textContent = activeUser ? activeUser.nama : '-';
    document.getElementById('activeRoleBadge').innerHTML = `
      <span class="badge badge-slate">${esc(role)}</span>
      <span class="muted-text" style="font-size:11px">${esc(activeUser ? activeUser.email : '')}</span>
    `;

    const dashItem = document.getElementById('accountDashItem');
    if (dashItem) {
      dashItem.style.display = ['ADMIN', 'KASIR', 'GUDANG', 'MITRA_KONSINYASI'].includes(role) ? '' : 'none';
    }

    const opsWrap = document.getElementById('opsDropdownWrap');
    const opsMenu = document.getElementById('opsDropdownMenu');
    const opsItems = getOpsItemsForRole(role);

    if (opsItems.length === 0) {
      opsWrap.style.display = 'none';
      opsMenu.innerHTML = '';
    } else {
      opsWrap.style.display = '';
      opsMenu.innerHTML = opsItems
        .map((i) => `<button type="button" class="nav-menu-item" data-ops-view="${i.id}">${esc(i.label)}</button>`)
        .join('');
      opsMenu.querySelectorAll('[data-ops-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
          UI.state.activeView = btn.dataset.opsView;
          closeAllMenus();
          renderAll();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
    }
  }

  function updateActiveTopLinks() {
    const { state } = UI;
    const isStore = state.activeView === 'storefront';
    document.querySelectorAll('[data-cat-nav]').forEach((el) => {
      if (!el.classList.contains('top-link')) return;
      el.classList.toggle('active', isStore && String(state.storeFilter.kategoriId) === String(el.dataset.catNav));
    });
    const opsBtn = document.getElementById('opsDropdownBtn');
    if (opsBtn) {
      opsBtn.classList.toggle('active', !isStore && state.activeView !== 'checkout' && state.activeView !== 'productDetail');
    }
  }

  function updateHeaderAndBadges() {
    const { state } = UI;
    const sub = document.getElementById('subpageHeader');
    if (state.activeView === 'storefront') {
      sub.style.display = 'none';
    } else {
      const meta = VIEW_META[state.activeView] || { title: 'ThriftHub', subtitle: '' };
      document.getElementById('pageTitle').textContent = meta.title;
      document.getElementById('pageSubtitle').textContent = meta.subtitle;
      sub.style.display = 'block';
    }
    const totalCartQty = state.onlineCart.reduce((s, c) => s + c.jumlah, 0);
    document.getElementById('cartCountBadge').textContent = String(totalCartQty);
    updateActiveTopLinks();
  }

  function clearQrHash() {
    if (window.location.hash && /qr=/i.test(window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  function renderMainContent() {
    const { state } = UI;
    if (state.activeView !== 'productDetail') {
      clearQrHash();
    }
    if (state.activeView !== 'qrStudio' && typeof Features.stopScannerCamera === 'function') {
      Features.stopScannerCamera();
    }
    if (state.activeView !== 'storefront' && typeof Features.stopHeroAuto === 'function') {
      Features.stopHeroAuto();
    }
    // Sembunyikan Bimo melayang di halaman Dashboard (sudah ada panel Bimo besar interaktif)
    if (global.ThriftHubMascot && typeof global.ThriftHubMascot.setFloatingVisible === 'function') {
      global.ThriftHubMascot.setFloatingVisible(state.activeView !== 'dashboard');
    }
    const container = document.getElementById('mainContent');
    if (state.activeView === 'storefront') {
      container.className = 'store-main';
    } else {
      container.className = 'store-main subpage-content';
    }
    const viewRenderer = Features[state.activeView] || Features.storefront;
    if (typeof viewRenderer === 'function') {
      viewRenderer(container);
    }
  }

  function renderAll() {
    renderAccountAndOpsMenu();
    updateHeaderAndBadges();
    renderMainContent();
  }

  function navigateToCategory(catVal) {
    const { state } = UI;
    state.storeFilter.kategoriId = catVal;
    state.storeFilter.search = '';
    state.storeFilter.lokasiId = 'ALL';
    state.storeFilter.onlyAvailable = false;
    state.storeShowAll = catVal !== 'ALL';
    state.activeView = 'storefront';
    closeAllMenus();
    renderAll();
    if (catVal !== 'ALL') {
      setTimeout(() => {
        const el = document.getElementById('featuredSection');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function checkInitialQrRoute() {
    const { state } = UI;
    const params = new URLSearchParams(window.location.search);
    // Hanya otomatis buka detail produk bila URL memang dibuka lewat hasil scan (?qr=...)
    // Bukan karena hash #qr=... sisa navigasi lama sebelum logout.
    const qrQuery = params.get('qr');
    if (qrQuery) {
      const prod = Store.findProdukByQr(qrQuery);
      if (prod) {
        state.selectedProductId = prod.produk_id;
        state.lastScannedQr = prod.kode_qr;
        state.activeView = 'productDetail';
        return;
      }
    }
    clearQrHash();
  }

  async function enterAuthenticatedApp(user) {
    const { state, showToast } = UI;
    await Store.syncFromServer();
    state.activeUserId = user.pengguna_id;
    state.onlinePembeliId = user.pengguna_id;
    state.storeFilter.onlyAvailable = false;
    // Staff/Admin/Mitra langsung masuk ke Dashboard, Pembeli masuk ke halaman Belanja (Storefront)
    const isStaffOrMitra = ['ADMIN', 'KASIR', 'GUDANG', 'MITRA_KONSINYASI'].includes(user.nama_peran);
    state.activeView = isStaffOrMitra ? 'dashboard' : 'storefront';
    if (!Store.findLokasi(state.posLokasiId)) {
      const firstStore = Store.getDb().lokasi_gudang.find((l) => l.tipe_lokasi === 'TOKO') || Store.getDb().lokasi_gudang[0];
      if (firstStore) state.posLokasiId = firstStore.lokasi_id;
    }
    showAppShell();
    checkInitialQrRoute();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'auto' });
    showToast(`Selamat datang, ${user.nama}!`, 'info');
  }

  async function init() {
    const { state, showToast, openCartDrawer, closeCartDrawer, closeModal } = UI;

    UI.renderAll = renderAll;
    UI.updateHeaderAndBadges = updateHeaderAndBadges;
    UI.navigateToCategory = navigateToCategory;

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

    document.getElementById('navLogoBtn').addEventListener('click', () => navigateToCategory('ALL'));
    document.getElementById('backToShopBtn').addEventListener('click', () => {
      state.activeView = 'storefront';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.querySelectorAll('[data-cat-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigateToCategory(btn.dataset.catNav));
    });

    document.querySelectorAll('[data-nav-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeView = btn.dataset.navView;
        closeAllMenus();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.getElementById('opsDropdownBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = document.getElementById('opsDropdownMenu');
      const wasOpen = menu.classList.contains('open');
      closeAllMenus();
      if (!wasOpen) menu.classList.add('open');
    });

    document.getElementById('accountDropdownBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = document.getElementById('accountDropdownMenu');
      const wasOpen = menu.classList.contains('open');
      closeAllMenus();
      if (!wasOpen) menu.classList.add('open');
    });

    document.getElementById('mobileNavBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('topNavLinks').classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-dropdown') && !e.target.closest('.mobile-nav-toggle')) {
        closeAllMenus();
      }
    });

    // Global Search bar
    const searchBar = document.getElementById('navSearchBar');
    const searchInput = document.getElementById('globalSearchInput');
    const runGlobalSearch = () => {
      state.storeFilter.search = searchInput.value.trim();
      state.storeFilter.kategoriId = 'ALL';
      state.storeShowAll = true;
      state.activeView = 'storefront';
      searchBar.classList.remove('open');
      renderAll();
      setTimeout(() => {
        const el = document.getElementById('featuredSection');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    };

    document.getElementById('toggleSearchBtn').addEventListener('click', () => {
      searchBar.classList.toggle('open');
      if (searchBar.classList.contains('open')) searchInput.focus();
    });
    document.getElementById('closeSearchBtn').addEventListener('click', () => searchBar.classList.remove('open'));
    document.getElementById('globalSearchBtn').addEventListener('click', runGlobalSearch);
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runGlobalSearch();
    });

    document.getElementById('footerCartLink').addEventListener('click', openCartDrawer);
    document.getElementById('newsletterForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const mail = document.getElementById('newsletterEmail');
      showToast(`Email ${mail.value} terdaftar untuk info drop terbaru!`);
      mail.value = '';
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      try {
        await Store.logout();
      } catch (_err) {
        // tetap keluar ke halaman login
      }
      state.posCart = [];
      state.onlineCart = [];
      state.activeUserId = null;
      state.onlinePembeliId = null;
      state.checkout.mode = 'cart';
      state.checkout.existingTransaksiId = null;
      state.checkout.receipt = null;
      state.checkout.alamat = '';
      state.activeView = 'storefront';
      state.trxFilter.status = 'ALL';
      state.trxFilter.kanal = 'ALL';
      clearQrHash();
      closeAllMenus();
      showAuthGate('login');
      showToast('Anda telah logout.', 'info');
    });

    document.getElementById('refreshDataBtn').addEventListener('click', async () => {
      closeAllMenus();
      try {
        await Store.syncFromServer();
        showToast('Data terbaru berhasil dimuat.', 'info');
        renderAll();
      } catch (err) {
        showToast(err.message, 'error');
        if (err.status === 401) showAuthGate('login');
      }
    });

    document.getElementById('openCartBtn').addEventListener('click', openCartDrawer);
    document.getElementById('closeCartBtn').addEventListener('click', closeCartDrawer);
    document.getElementById('cartBackdrop').addEventListener('click', closeCartDrawer);

    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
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

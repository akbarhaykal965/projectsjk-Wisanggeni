/**
 * Storefront Utama — Full-Width Hero Carousel + 4-Column Featured Grid (Urban Threads Style)
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  const HERO_SLIDES = [
    {
      eyebrow: 'WISANGGENI. REAL THRIFT.',
      title: 'BUILT IN THE CITY.<br /><span>MADE TO STAND OUT.</span>',
      sub: 'Streetwear thrift terkurasi — jaket vintage, sepatu retro, dan aksesoris pilihan dengan stok asli tiap cabang.',
      cta: 'SHOP NEW ARRIVALS →',
      target: 'ALL',
      bg: 'img/hero-owner.jpg?v=12',
      bgPos: '72% 10%',
      hotspots: [
        { x: 75, y: 34, qr: 'QR-TH-014', label: 'Hoodie' },
        { x: 73, y: 71, qr: 'QR-TH-004', label: 'Cargo' },
        { x: 67, y: 90, qr: 'QR-TH-009', label: 'Sneakers' }
      ]
    },
    {
      eyebrow: 'FOOTWEAR DROP.',
      title: 'RETRO KICKS.<br /><span>READY TO WALK.</span>',
      sub: 'Koleksi chunky sneakers, canvas high-top, hingga penny loafers kulit yang siap melengkapi outfit skena kamu.',
      cta: 'SHOP SHOES →',
      target: '6',
      bg: 'img/products/qr-th-009.jpg',
      bgPos: '64% 48%',
      hotspots: [
        { x: 62, y: 52, qr: 'QR-TH-009', label: 'Chunky Sneakers' }
      ]
    },
    {
      eyebrow: 'VINTAGE OUTERWEAR.',
      title: 'LAYER UP.<br /><span>ZERO FAST-FASHION.</span>',
      sub: 'Denim trucker 90s, windbreaker colorblock, hingga harrington klasik. Setiap piece cuma ada sedikit.',
      cta: 'SHOP OUTERWEAR →',
      target: '1',
      bg: 'img/products/qr-th-008.jpg',
      bgPos: '66% 42%',
      hotspots: [
        { x: 64, y: 46, qr: 'QR-TH-008', label: 'Harrington Jacket' }
      ]
    }
  ];

  let heroAutoTimer = null;

  const CATEGORY_TITLES = {
    ALL: 'FEATURED PRODUCTS',
    '1': 'OUTERWEAR',
    TOPS: 'TOPS & HOODIES',
    '4': 'BOTTOMS & CARGO',
    '6': 'SHOES & FOOTWEAR',
    '5': 'ACCESSORIES'
  };

  function addToOnlineCart(produkId, lokasiId) {
    const { state, showToast } = UI;
    const prod = Store.findProduk(produkId);
    const stokMax = Store.getStokDiLokasi(produkId, lokasiId);
    const existing = state.onlineCart.find((c) => c.produk_id === produkId && c.lokasi_id === lokasiId);
    const currentQty = existing ? existing.jumlah : 0;

    if (currentQty + 1 > stokMax) {
      showToast(`Stok "${prod.nama_produk}" di lokasi tersebut hanya ${stokMax}.`, 'error');
      return;
    }

    if (existing) {
      existing.jumlah += 1;
    } else {
      state.onlineCart.push({ produk_id: produkId, lokasi_id: lokasiId, jumlah: 1 });
    }
    UI.updateHeaderAndBadges();
    renderCartDrawer();
    showToast(`"${prod.nama_produk}" masuk ke keranjang.`);
  }

  function renderCartDrawer() {
    const { state, esc, formatRp, getActiveUser, getActiveRoleName, showToast } = UI;
    const body = document.getElementById('cartDrawerBody');
    const db = Store.getDb();
    const buyers = db.pengguna.filter((u) => {
      const r = Store.findPeran(u.peran_id);
      return r && r.nama_peran === 'PEMBELI';
    });

    const activeUser = getActiveUser();
    if (getActiveRoleName() === 'PEMBELI') {
      state.onlinePembeliId = activeUser.pengguna_id;
    }

    if (state.onlineCart.length === 0) {
      body.innerHTML = `
        <div class="empty-state">
          <p><strong>Keranjang masih kosong.</strong></p>
          <p class="muted-text" style="margin-top:6px">Pilih produk lalu klik <strong>ADD TO CART</strong>.</p>
        </div>
      `;
      return;
    }

    const uniqueLocs = [...new Set(state.onlineCart.map((c) => c.lokasi_id))];
    const multiLocWarning = uniqueLocs.length > 1
      ? `<div class="banner banner-amber" style="padding:10px 12px;font-size:12px">
           Barang Anda berasal dari <strong>${uniqueLocs.length} cabang berbeda</strong>. Saat checkout, pesanan dibuat terpisah per lokasi.
         </div>`
      : '';

    const total = state.onlineCart.reduce((sum, item) => {
      const p = Store.findProduk(item.produk_id);
      return sum + (p ? Number(p.harga_jual) * item.jumlah : 0);
    }, 0);

    body.innerHTML = `
      ${multiLocWarning}
      <div style="display:flex;flex-direction:column;gap:10px">
        ${state.onlineCart.map((item, idx) => {
          const p = Store.findProduk(item.produk_id);
          const l = Store.findLokasi(item.lokasi_id);
          const stokMax = Store.getStokDiLokasi(item.produk_id, item.lokasi_id);
          return `
            <div class="cart-item">
              <div class="cart-item-head">
                <div style="display:flex;gap:10px;align-items:center">
                  <img src="${UI.getProductImageUrl(p.kode_qr)}" alt="${esc(p.nama_produk)}" class="mini-thumb" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                  <div>
                    <div style="font-weight:700;font-size:13px">${esc(p.nama_produk)}</div>
                    <div class="muted-text" style="font-size:11.5px">${esc(p.ukuran)} &bull; ${esc(l ? l.nama_lokasi : '-')} (stok ${stokMax})</div>
                  </div>
                </div>
                <button class="btn btn-ghost btn-sm" data-cart-remove="${idx}">&times;</button>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div class="qty-control">
                  <button class="qty-btn" data-cart-dec="${idx}">-</button>
                  <span>${item.jumlah}</span>
                  <button class="qty-btn" data-cart-inc="${idx}">+</button>
                </div>
                <strong>${formatRp(Number(p.harga_jual) * item.jumlah)}</strong>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px">
        ${getActiveRoleName() !== 'PEMBELI' ? `
          <div class="field">
            <label for="onlineBuyerSelect">Pesan Atas Nama</label>
            <select id="onlineBuyerSelect" class="select-input">
              <option value="${activeUser.pengguna_id}" ${Number(state.onlinePembeliId) === activeUser.pengguna_id ? 'selected' : ''}>Akun saya: ${esc(activeUser.nama)}</option>
              ${buyers.map((b) => `<option value="${b.pengguna_id}" ${Number(state.onlinePembeliId) === b.pengguna_id ? 'selected' : ''}>${esc(b.nama)} (${esc(b.email)})</option>`).join('')}
            </select>
          </div>
        ` : `<div class="muted-text">Pembeli: <strong>${esc(activeUser.nama)}</strong></div>`}
        <div class="summary-line summary-total">
          <span>Total Belanja</span>
          <span>${formatRp(total)}</span>
        </div>
        <button class="btn btn-primary btn-full" id="goToPaymentBtn">Lanjut ke Pembayaran &rarr;</button>
        <p class="muted-text" style="font-size:11px;text-align:center">QRIS &bull; Transfer Bank &bull; E-Wallet &bull; COD</p>
      </div>
    `;

    body.querySelectorAll('[data-cart-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.onlineCart.splice(Number(btn.dataset.cartRemove), 1);
        UI.updateHeaderAndBadges();
        renderCartDrawer();
      });
    });

    body.querySelectorAll('[data-cart-dec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cartDec);
        if (state.onlineCart[idx].jumlah > 1) state.onlineCart[idx].jumlah -= 1;
        else state.onlineCart.splice(idx, 1);
        UI.updateHeaderAndBadges();
        renderCartDrawer();
      });
    });

    body.querySelectorAll('[data-cart-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cartInc);
        const item = state.onlineCart[idx];
        const max = Store.getStokDiLokasi(item.produk_id, item.lokasi_id);
        if (item.jumlah + 1 > max) {
          showToast(`Maksimal stok di lokasi ini adalah ${max}.`, 'error');
          return;
        }
        item.jumlah += 1;
        UI.updateHeaderAndBadges();
        renderCartDrawer();
      });
    });

    const buyerSel = document.getElementById('onlineBuyerSelect');
    if (buyerSel) {
      buyerSel.addEventListener('change', (e) => {
        state.onlinePembeliId = Number(e.target.value);
      });
    }

    document.getElementById('goToPaymentBtn').addEventListener('click', () => {
      if (typeof Features.openCheckoutFromCart === 'function') {
        Features.openCheckoutFromCart();
      }
    });
  }

  function renderStorefront(container) {
    const { state, esc, formatRp } = UI;
    const db = Store.getDb();
    const slideIdx = Number(state.heroSlide || 0) % HERO_SLIDES.length;
    const slide = HERO_SLIDES[slideIdx];
    const { search, kategoriId, onlyAvailable } = state.storeFilter;
    const term = String(search || '').trim().toLowerCase();

    const filtered = db.produk.filter((p) => {
      if (onlyAvailable && p.status_produk !== 'TERSEDIA') return false;
      if (kategoriId === 'TOPS') {
        if (![2, 3].includes(Number(p.kategori_id))) return false;
      } else if (kategoriId !== 'ALL') {
        if (Number(p.kategori_id) !== Number(kategoriId)) return false;
      }
      if (term && !p.nama_produk.toLowerCase().includes(term) && !p.kode_qr.toLowerCase().includes(term)) {
        return false;
      }
      return true;
    });

    // Di halaman utama tanpa filter, tampilkan produk TERSEDIA di depan
    const sorted = [...filtered].sort((a, b) => {
      if (a.status_produk !== b.status_produk) return a.status_produk === 'TERSEDIA' ? -1 : 1;
      return b.produk_id - a.produk_id;
    });

    const showAll = Boolean(state.storeShowAll || term || kategoriId !== 'ALL');
    const displayList = showAll ? sorted : sorted.slice(0, 8);
    const heading = term
      ? `HASIL PENCARIAN "${esc(search.toUpperCase())}"`
      : (CATEGORY_TITLES[String(kategoriId)] || 'FEATURED PRODUCTS');

    const cartIconSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.4 11h11l2-8H6.5"/></svg>';

    // Berita terbaru live dari MariaDB untuk diumumkan Bimo langsung di dashboard utama
    const newestItems = [...db.produk].sort((a, b) => Number(b.produk_id) - Number(a.produk_id)).slice(0, 3);
    const readyCount = db.produk.filter((p) => p.status_produk === 'TERSEDIA').length;
    const pendingMine = db.transaksi.filter((t) => t.status_pembayaran === 'PENDING').length;
    const shoesCount = db.produk.filter((p) => Number(p.kategori_id) === 6 && p.status_produk === 'TERSEDIA').length;
    const bimoSvg = global.ThriftHubMascot && typeof global.ThriftHubMascot.createMascotSvg === 'function'
      ? global.ThriftHubMascot.createMascotSvg('strip-size')
      : '';
    const defaultNews = newestItems.length
      ? `Yo bro! Drop baru mendarat nih: <strong>${esc(newestItems[0].nama_produk)}</strong> (${formatRp(newestItems[0].harga_jual)}) &amp; total <strong>${readyCount} item</strong> siap lo sikat!`
      : `Yo bro! Lagi ada <strong>${readyCount} item</strong> kece siap checkout hari ini!`;

    const hotspotsHtml = (slide.hotspots || []).map((hs) => {
      const prod = db.produk.find((p) => p.kode_qr === hs.qr);
      if (!prod) return '';
      return `
        <div class="ut-hotspot" style="left:${hs.x}%;top:${hs.y}%">
          <button type="button" class="ut-hotspot-pin" aria-label="${esc(hs.label)}" data-open-detail="${prod.produk_id}">
            <span class="ut-hotspot-ring"></span>
            <span class="ut-hotspot-dot"></span>
          </button>
          <div class="ut-hotspot-card">
            <img src="${UI.getProductImageUrl(prod.kode_qr)}" alt="${esc(prod.nama_produk)}" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
            <div>
              <strong>${esc(prod.nama_produk)}</strong>
              <span>${formatRp(prod.harga_jual)}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <!-- Interactive Full-Width Streetwear Hero (Unified Seamless Motion) -->
      <section class="ut-hero" id="utHero">
        <div class="ut-hero-bg-wrap" id="utHeroBgWrap">
          <div class="ut-hero-bg" id="utHeroBg" style="background-image: url('${slide.bg}'); background-position: ${slide.bgPos || '72% 10%'};"></div>
        </div>
        <div class="ut-hero-ambient"></div>
        <div class="ut-hero-scrim"></div>
        <div class="ut-hero-spotlight" id="utHeroSpotlight"></div>

        <div class="ut-hero-hotspots">${hotspotsHtml}</div>

        <button type="button" class="ut-hero-arrow prev" id="heroPrevBtn" aria-label="Slide sebelumnya">&#8249;</button>
        <button type="button" class="ut-hero-arrow next" id="heroNextBtn" aria-label="Slide berikutnya">&#8250;</button>

        <div class="ut-hero-inner" id="utHeroCopy">
          <div class="ut-hero-eyebrow">${esc(slide.eyebrow)}</div>
          <h1 class="ut-hero-title">${slide.title}</h1>
          <p class="ut-hero-sub">${esc(slide.sub)}</p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:24px">
            <button type="button" class="ut-hero-cta" style="margin-top:0" id="heroCtaBtn">${esc(slide.cta)}</button>
            <button type="button" class="ut-hero-ghost-btn" id="heroBimoWaveBtn">Cek Info Drop</button>
          </div>

          <div class="ut-hero-dots" role="tablist" aria-label="Slide hero">
            ${HERO_SLIDES.map((_, i) => `
              <button type="button" class="ut-dot ${i === slideIdx ? 'active' : ''}" data-hero-dot="${i}" aria-label="Slide ${i + 1}">
                ${i === slideIdx ? '<span class="ut-dot-fill"></span>' : ''}
              </button>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- Interactive Bimo News Strip (langsung tampil di halaman utama!) -->
      <section class="ut-bimo-section">
        <div class="ut-bimo-strip" id="homeBimoStrip">
          <button type="button" class="ut-bimo-avatar" id="homeBimoBtn" title="Tap Bimo buat denger celoteh gaulnya!">
            ${bimoSvg}
            <span class="ut-bimo-tap">TAP &bull; YO!</span>
          </button>

          <div class="ut-bimo-content">
            <div class="ut-bimo-top">
              <span class="badge badge-green">BIMO LIVE</span>
              <span class="muted-text" style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;">Kabar Drop &amp; Update Terbaru</span>
            </div>
            <div class="ut-bimo-msg" id="homeBimoMsg">${defaultNews}</div>
            <div class="ut-bimo-chips">
              <button type="button" class="bimo-chip active" data-home-bimo="new">Yang Baru (${newestItems.length})</button>
              <button type="button" class="bimo-chip" data-home-bimo="shoes">Sepatu (${shoesCount})</button>
              <button type="button" class="bimo-chip" data-home-bimo="pick">Pilihin Barang</button>
              ${pendingMine > 0 ? `<button type="button" class="bimo-chip" data-home-bimo="pending">Pending (${pendingMine})</button>` : ''}
            </div>
            <div id="homeBimoExtra" class="ut-bimo-extra"></div>
          </div>
        </div>
      </section>

      <!-- Featured / Category Products Grid -->
      <section class="ut-section" id="featuredSection">
        <div class="ut-section-head">
          <h2>${heading}</h2>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
            ${term ? `<button type="button" class="ut-view-all" id="clearSearchBtn">RESET CARI</button>` : ''}
            <button type="button" class="ut-view-all" id="toggleViewAllBtn">
              ${showAll ? `SHOW LESS` : `VIEW ALL (${sorted.length}) →`}
            </button>
          </div>
        </div>

        <div class="ut-grid-4">
          ${displayList.length ? displayList.map((p) => {
            const stokList = Store.getStokListProduk(p.produk_id).filter((s) => s.jumlah_stok > 0);
            const canBuy = p.status_produk === 'TERSEDIA' && stokList.length > 0;
            const totalStok = stokList.reduce((acc, s) => acc + Number(s.jumlah_stok), 0);
            return `
              <article class="ut-card">
                <div class="ut-card-img-wrap" data-open-detail="${p.produk_id}">
                  <img
                    src="${UI.getProductImageUrl(p.kode_qr)}"
                    alt="${esc(p.nama_produk)}"
                    class="ut-card-img"
                    loading="lazy"
                    onerror="this.onerror=null;this.src='img/products/placeholder.svg';"
                  />
                  ${!canBuy ? '<span class="ut-sold-tag">SOLD OUT</span>' : ''}
                </div>
                <div class="ut-card-body">
                  <h3 class="ut-card-title" data-open-detail="${p.produk_id}">${esc(p.nama_produk)}</h3>
                  <div class="ut-card-meta">${esc(p.kondisi)} &bull; Size ${esc(p.ukuran)}${canBuy ? ` &bull; Stok ${totalStok}` : ''}</div>
                  <div class="ut-card-price">${formatRp(p.harga_jual)}</div>
                  ${canBuy ? `
                    <button type="button" class="ut-add-btn" data-add-online="${p.produk_id}" data-default-loc="${stokList[0].lokasi_id}">
                      <span>ADD TO CART</span>
                      ${cartIconSvg}
                    </button>
                  ` : `
                    <button type="button" class="ut-add-btn sold" disabled>SOLD OUT</button>
                  `}
                </div>
              </article>
            `;
          }).join('') : `
            <div class="card empty-state" style="grid-column:1/-1">
              <p><strong>Produk tidak ditemukan.</strong></p>
              <button type="button" class="btn btn-outline btn-sm" style="margin-top:10px" id="resetFilterEmptyBtn">Tampilkan Semua Produk</button>
            </div>
          `}
        </div>
      </section>
    `;

    document.getElementById('heroCtaBtn').addEventListener('click', () => {
      if (slide.target === 'ALL') {
        state.storeShowAll = true;
        state.storeFilter.kategoriId = 'ALL';
        renderStorefront(container);
        document.getElementById('featuredSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        UI.navigateToCategory(slide.target);
      }
    });

    document.getElementById('heroBimoWaveBtn').addEventListener('click', () => {
      const strip = document.getElementById('homeBimoStrip');
      const bimo = document.getElementById('homeBimoBtn');
      if (strip) strip.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => { if (bimo) bimo.click(); }, 350);
    });

    const goSlide = (idx) => {
      state.heroSlide = (idx + HERO_SLIDES.length) % HERO_SLIDES.length;
      clearInterval(heroAutoTimer);
      heroAutoTimer = null;
      renderStorefront(container);
    };

    document.getElementById('heroPrevBtn').addEventListener('click', () => goSlide(slideIdx - 1));
    document.getElementById('heroNextBtn').addEventListener('click', () => goSlide(slideIdx + 1));

    container.querySelectorAll('[data-hero-dot]').forEach((dot) => {
      dot.addEventListener('click', () => goSlide(Number(dot.dataset.heroDot)));
    });

    // Parallax mouse move + scroll depth on wrapper (never overrides CSS Ken Burns on .ut-hero-bg!)
    const heroEl = document.getElementById('utHero');
    const heroBgWrap = document.getElementById('utHeroBgWrap');
    const heroCopy = document.getElementById('utHeroCopy');
    const heroSpot = document.getElementById('utHeroSpotlight');
    let heroPaused = false;
    let mouseDx = 0;
    let mouseDy = 0;

    const applyHeroTransform = () => {
      if (!heroEl || !heroBgWrap) return;
      const sy = Math.min(window.scrollY || 0, 700);
      const scrollYOffset = sy * 0.24;
      const scrollScale = 1 + (sy / 700) * 0.06;
      heroBgWrap.style.transform = `translate3d(${-mouseDx * 16}px, ${-mouseDy * 10 + scrollYOffset}px, 0) scale(${scrollScale})`;
      if (heroCopy) {
        heroCopy.style.transform = `translate3d(${mouseDx * 8}px, ${mouseDy * 5 - sy * 0.08}px, 0)`;
        heroCopy.style.opacity = String(Math.max(0.25, 1 - sy / 620));
      }
    };

    if (heroEl && heroBgWrap && heroSpot) {
      heroEl.addEventListener('mousemove', (e) => {
        const rect = heroEl.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        mouseDx = (px - 0.5) * 2;
        mouseDy = (py - 0.5) * 2;
        applyHeroTransform();
        heroSpot.style.background = `radial-gradient(460px circle at ${px * 100}% ${py * 100}%, rgba(224, 168, 118, 0.24), transparent 62%)`;
      });
      heroEl.addEventListener('mouseenter', () => { heroPaused = true; heroEl.classList.add('paused'); });
      heroEl.addEventListener('mouseleave', () => {
        heroPaused = false;
        mouseDx = 0;
        mouseDy = 0;
        heroEl.classList.remove('paused');
        applyHeroTransform();
        heroSpot.style.background = '';
      });
    }

    // Bind single scroll handler (cleaned up automatically when heroEl is detached)
    if (global.__thHeroScrollHandler) {
      window.removeEventListener('scroll', global.__thHeroScrollHandler);
    }
    global.__thHeroScrollHandler = () => {
      if (document.getElementById('utHero')) applyHeroTransform();
    };
    window.addEventListener('scroll', global.__thHeroScrollHandler, { passive: true });

    // Auto-advance hero slide every 6.5s (pauses on hover or when leaving storefront)
    clearInterval(heroAutoTimer);
    heroAutoTimer = setInterval(() => {
      if (heroPaused || state.activeView !== 'storefront' || !document.getElementById('utHero')) return;
      state.heroSlide = (Number(state.heroSlide || 0) + 1) % HERO_SLIDES.length;
      renderStorefront(container);
    }, 6500);

    document.getElementById('toggleViewAllBtn').addEventListener('click', () => {
      state.storeShowAll = !showAll;
      renderStorefront(container);
    });

    const clearSearch = document.getElementById('clearSearchBtn');
    if (clearSearch) {
      clearSearch.addEventListener('click', () => {
        state.storeFilter.search = '';
        renderStorefront(container);
      });
    }

    const resetEmpty = document.getElementById('resetFilterEmptyBtn');
    if (resetEmpty) {
      resetEmpty.addEventListener('click', () => UI.navigateToCategory('ALL'));
    }

    container.querySelectorAll('[data-open-detail]').forEach((el) => {
      el.addEventListener('click', () => {
        if (typeof Features.openProductDetail === 'function') {
          Features.openProductDetail(Number(el.dataset.openDetail), false);
        }
      });
    });

    container.querySelectorAll('[data-add-online]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addToOnlineCart(Number(btn.dataset.addOnline), Number(btn.dataset.defaultLoc));
      });
    });

    // ===== Interaktivitas Bimo langsung di Storefront Utama =====
    const bimoBtn = document.getElementById('homeBimoBtn');
    const bimoMsg = document.getElementById('homeBimoMsg');
    const bimoExtra = document.getElementById('homeBimoExtra');
    const bimoStrip = document.getElementById('homeBimoStrip');

    const triggerAwBounce = (mood, voiceText) => {
      if (global.ThriftHubMascot) {
        if (typeof global.ThriftHubMascot.triggerReaction === 'function') {
          global.ThriftHubMascot.triggerReaction(bimoBtn, mood, voiceText);
        } else {
          global.ThriftHubMascot.playAwSound(mood);
          global.ThriftHubMascot.showPopTag(bimoBtn, 'YO!');
        }
      }
      if (bimoBtn) {
        bimoBtn.classList.remove('bimo-bounce');
        void bimoBtn.offsetWidth;
        bimoBtn.classList.add('bimo-bounce');
      }
    };

    if (bimoStrip && bimoBtn) {
      bimoStrip.addEventListener('mousemove', (e) => {
        const rect = bimoBtn.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / 240));
        const ny = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height / 2)) / 180));
        const svg = bimoBtn.querySelector('svg');
        if (svg) svg.style.transform = `translate(${nx * 5}px, ${ny * 3}px) rotate(${nx * 5}deg)`;
      });
      bimoStrip.addEventListener('mouseleave', () => {
        const svg = bimoBtn.querySelector('svg');
        if (svg) svg.style.transform = '';
      });
      bimoBtn.addEventListener('click', () => {
        const msgs = [
          { mood: 'hyped', html: `Yo bro! Ada <strong>${newestItems.length} drop paling gres</strong> baru masuk — gas cek tombol <strong>Yang Baru</strong>!` },
          { mood: 'smug',  html: `Koleksi <strong>${shoesCount} sepatu retro</strong> lagi ready nih, sikat sebelum keburu sold out!` },
          { mood: 'chill', html: `Hoodie oversized + cargo olive + chunky sneakers = auto skena parah, no debat.` },
          { mood: 'happy', html: `Kalem bro pencetnya haha, nih bentar lagi gw pilihin outfit paling goks.` }
        ];
        const chosen = msgs[Math.floor(Math.random() * msgs.length)];
        bimoMsg.innerHTML = chosen.html;
        triggerAwBounce(chosen.mood, bimoMsg.textContent);
      });
    }

    container.querySelectorAll('[data-home-bimo]').forEach((chip) => {
      chip.addEventListener('click', () => {
        container.querySelectorAll('[data-home-bimo]').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const act = chip.dataset.homeBimo;
        bimoExtra.innerHTML = '';

        if (act === 'new') {
          bimoMsg.innerHTML = `Nih bro, <strong>${newestItems.length} drop terbaru</strong> yang paling fresh di katalog:`;
          triggerAwBounce('hyped', bimoMsg.textContent);
          bimoExtra.innerHTML = `
            <div class="ut-bimo-thumbs">
              ${newestItems.map((p) => `
                <button type="button" class="ut-bimo-item" data-bimo-detail="${p.produk_id}">
                  <img src="${UI.getProductImageUrl(p.kode_qr)}" alt="${esc(p.nama_produk)}" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                  <span>
                    <strong>${esc(p.nama_produk)}</strong>
                    <small>${formatRp(p.harga_jual)}</small>
                  </span>
                </button>
              `).join('')}
            </div>`;
          bimoExtra.querySelectorAll('[data-bimo-detail]').forEach((el) => {
            el.addEventListener('click', () => Features.openProductDetail(Number(el.dataset.bimoDetail), false));
          });
        } else if (act === 'shoes') {
          bimoMsg.innerHTML = `Lagi ada <strong>${shoesCount} sepatu kece</strong> siap diajak nongkrong nih. Mau kepoin semua?`;
          triggerAwBounce('smug', bimoMsg.textContent);
          bimoExtra.innerHTML = `<button type="button" class="btn btn-primary btn-sm" id="bimoGoShoesBtn">Gas Lihat Sepatu &rarr;</button>`;
          document.getElementById('bimoGoShoesBtn').addEventListener('click', () => UI.navigateToCategory('6'));
        } else if (act === 'pick') {
          const avail = db.produk.filter((p) => p.status_produk === 'TERSEDIA' && Store.getTotalStokProduk(p.produk_id) > 0);
          if (!avail.length) return;
          const pick = avail[Math.floor(Math.random() * avail.length)];
          const stokList = Store.getStokListProduk(pick.produk_id).filter((s) => s.jumlah_stok > 0);
          bimoMsg.innerHTML = `Menurut gw sih sikat <strong>${esc(pick.nama_produk)}</strong> (${formatRp(pick.harga_jual)}) bro, auto keren!`;
          triggerAwBounce('happy', bimoMsg.textContent);
          bimoExtra.innerHTML = `
            <div class="bimo-pick-card">
              <img src="${UI.getProductImageUrl(pick.kode_qr)}" alt="${esc(pick.nama_produk)}" class="mini-thumb" style="width:48px;height:48px" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
              <div style="flex:1;min-width:140px">
                <div style="font-weight:700">${esc(pick.nama_produk)}</div>
                <div class="muted-text" style="font-size:11px">Size ${esc(pick.ukuran)} &bull; ${esc(pick.kondisi)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="bimoPickAddBtn">+ Add to Cart</button>
            </div>`;
          document.getElementById('bimoPickAddBtn').addEventListener('click', () => addToOnlineCart(pick.produk_id, stokList[0].lokasi_id));
        } else if (act === 'pending') {
          bimoMsg.innerHTML = `Eh bro, masih ada <strong>${pendingMine} orderan pending</strong> nih. Gas selesain lewat QRIS atau Bank!`;
          triggerAwBounce('alert', bimoMsg.textContent);
          bimoExtra.innerHTML = `<button type="button" class="btn btn-outline btn-sm" id="bimoGoOrdersBtn">Cek Orderan Pending &rarr;</button>`;
          document.getElementById('bimoGoOrdersBtn').addEventListener('click', () => {
            state.activeView = 'pos';
            state.trxFilter.status = 'PENDING';
            UI.renderAll();
          });
        }
      });
    });
  }

  function stopHeroAuto() {
    if (heroAutoTimer) {
      clearInterval(heroAutoTimer);
      heroAutoTimer = null;
    }
    if (global.__thHeroScrollHandler) {
      window.removeEventListener('scroll', global.__thHeroScrollHandler);
      global.__thHeroScrollHandler = null;
    }
  }

  Features.storefront = renderStorefront;
  Features.renderCartDrawer = renderCartDrawer;
  Features.addToOnlineCart = addToOnlineCart;
  Features.stopHeroAuto = stopHeroAuto;
})(window);

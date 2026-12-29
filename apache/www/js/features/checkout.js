/**
 * Halaman Pembayaran Lengkap — QRIS (QR Dinamis), Transfer Bank / VA, E-Wallet, COD
 * Terhubung langsung ke MariaDB (`transaksi` + `pembayaran`).
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  const BANK_ACCOUNTS = {
    BCA:     { label: 'BCA Virtual Account', prefix: '3901', holder: 'ThriftHub Wisanggeni' },
    BNI:     { label: 'BNI Virtual Account', prefix: '8808', holder: 'ThriftHub Wisanggeni' },
    BRI:     { label: 'BRI Virtual Account', prefix: '7720', holder: 'ThriftHub Wisanggeni' },
    Mandiri: { label: 'Mandiri Virtual Account', prefix: '8950', holder: 'ThriftHub Wisanggeni' }
  };

  const EWALLET_CHANNELS = {
    GoPay:     { label: 'GoPay', number: '0812-2026-7701', holder: 'ThriftHub Wisanggeni' },
    OVO:       { label: 'OVO', number: '0812-2026-7702', holder: 'ThriftHub Wisanggeni' },
    DANA:      { label: 'DANA', number: '0812-2026-7703', holder: 'ThriftHub Wisanggeni' },
    ShopeePay: { label: 'ShopeePay', number: '0812-2026-7704', holder: 'ThriftHub Wisanggeni' }
  };

  const METHOD_LABELS = {
    QRIS: 'QRIS',
    BANK_TRANSFER: 'Transfer Bank',
    EWALLET: 'E-Wallet',
    COD: 'Bayar di Toko (COD)',
    TUNAI: 'Tunai'
  };

  function formatPaymentBadge(metode, channel) {
    if (!metode) return '<span class="badge badge-neutral">Belum dipilih</span>';
    const label = METHOD_LABELS[metode] || metode;
    const text = channel && channel !== label ? `${label} · ${channel}` : label;
    const cls = metode === 'QRIS' ? 'badge-green' : metode === 'BANK_TRANSFER' ? 'badge-slate' : metode === 'EWALLET' ? 'badge-amber' : 'badge-rust';
    return `<span class="badge ${cls}">${UI.esc(text)}</span>`;
  }

  function buildVaNumber(bankKey, seed) {
    const info = BANK_ACCOUNTS[bankKey] || BANK_ACCOUNTS.BCA;
    const tail = String(seed || 1001).padStart(8, '0').slice(-8);
    return `${info.prefix} ${tail.slice(0, 4)} ${tail.slice(4)}`;
  }

  function buildQrisSvg(payload, size = 188) {
    if (global.ThriftHubQR && typeof global.ThriftHubQR.toSvg === 'function') {
      return global.ThriftHubQR.toSvg(payload, { sizePx: size, quiet: 2, fg: '#0b0c0b', bg: '#ffffff' });
    }
    return `<div style="width:${size}px;height:${size}px;display:grid;place-items:center;background:#fff;color:#000;font-family:monospace;font-size:11px;padding:12px;text-align:center">${UI.esc(payload)}</div>`;
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      UI.showToast(`${label} berhasil disalin: ${text}`, 'info');
    } catch (_err) {
      UI.showToast(`Salin manual: ${text}`, 'info');
    }
  }

  function openCheckoutFromCart() {
    const { state, showToast } = UI;
    if (!state.onlineCart.length) {
      showToast('Keranjang masih kosong. Pilih produk dulu ya!', 'error');
      return;
    }
    state.checkout.mode = 'cart';
    state.checkout.existingTransaksiId = null;
    state.checkout.receipt = null;
    state.activeView = 'checkout';
    UI.closeCartDrawer();
    UI.renderAll();
  }

  function openCheckoutForTransaction(transaksiId) {
    const { state } = UI;
    state.checkout.mode = 'existing';
    state.checkout.existingTransaksiId = Number(transaksiId);
    state.checkout.receipt = null;
    state.activeView = 'checkout';
    UI.renderAll();
  }

  function renderReceipt(container, receipt) {
    const { esc, formatRp, state } = UI;
    const isPaid = receipt.status_pembayaran === 'LUNAS';
    const codesText = receipt.codes ? receipt.codes.join(', ') : receipt.kode_transaksi;

    container.innerHTML = `
      <div class="pay-steps">
        <div class="pay-step done"><span>1</span> Keranjang</div>
        <div class="pay-step done"><span>2</span> Pembayaran</div>
        <div class="pay-step active"><span>3</span> Selesai</div>
      </div>

      <section class="card pay-receipt-card">
        <div class="pay-receipt-icon ${isPaid ? 'paid' : 'pending'}">${isPaid ? '✓' : '◷'}</div>
        <h2 style="font-family:var(--font-display);font-size:28px;letter-spacing:0.03em;text-transform:uppercase;margin-top:8px">
          ${isPaid ? 'Pembayaran Berhasil!' : 'Pesanan Menunggu Pembayaran'}
        </h2>
        <p class="muted-text" style="max-width:460px;margin:6px auto 0">
          ${isPaid
            ? 'Terima kasih! Pesanan Anda sudah tercatat <strong>LUNAS</strong> di database MariaDB dan stok produk otomatis diperbarui.'
            : 'Pesanan sudah tersimpan dengan status <strong>PENDING</strong>. Anda dapat melanjutkan pembayaran kapan saja dari menu <strong>Pesanan</strong>.'}
        </p>

        <div class="pay-receipt-meta">
          <div class="summary-line"><span class="muted-text">Kode Transaksi</span><code>${esc(codesText)}</code></div>
          <div class="summary-line"><span class="muted-text">Metode Bayar</span><span>${formatPaymentBadge(receipt.metode_pembayaran, receipt.channel_pembayaran)}</span></div>
          ${receipt.nomor_referensi ? `<div class="summary-line"><span class="muted-text">No. Referensi / VA</span><code class="mono">${esc(receipt.nomor_referensi)}</code></div>` : ''}
          <div class="summary-line"><span class="muted-text">Status</span><span class="badge ${isPaid ? 'badge-green' : 'badge-amber'}">${esc(receipt.status_pembayaran)}</span></div>
          <div class="summary-line summary-total"><span>Total</span><span style="color:var(--volt)">${formatRp(receipt.total_harga)}</span></div>
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px">
          <button type="button" class="btn btn-primary" id="receiptShopBtn">Belanja Lagi</button>
          <button type="button" class="btn btn-outline" id="receiptOrdersBtn">Lihat Riwayat Pesanan</button>
        </div>
      </section>
    `;

    document.getElementById('receiptShopBtn').addEventListener('click', () => {
      state.activeView = 'storefront';
      UI.renderAll();
    });
    document.getElementById('receiptOrdersBtn').addEventListener('click', () => {
      state.activeView = 'pos';
      UI.renderAll();
    });
  }

  function renderMethodDetailPanel(co, total, seed) {
    const { esc, formatRp } = UI;

    if (co.metode === 'QRIS') {
      const payload = `THRIFTHUB-QRIS|TOTAL:${Math.round(total)}|REF:${seed}`;
      return `
        <div class="pay-detail-box">
          <div class="pay-qris-layout">
            <div class="qr-frame">${buildQrisSvg(payload, 176)}</div>
            <div style="display:flex;flex-direction:column;gap:8px;flex:1;min-width:200px">
              <div class="badge badge-green" style="align-self:flex-start">QRIS — Semua Bank &amp; E-Wallet</div>
              <div style="font-weight:700;font-size:15px">ThriftHub Wisanggeni Store</div>
              <p class="muted-text">Scan QR di samping menggunakan aplikasi m-Banking (BCA, BRI, Mandiri, BNI) atau e-wallet (GoPay, OVO, DANA, ShopeePay).</p>
              <div class="pay-copy-row">
                <div>
                  <div class="role-label" style="margin:0">Total Nominal</div>
                  <strong style="font-size:18px;color:var(--volt)">${formatRp(total)}</strong>
                </div>
                <button type="button" class="btn btn-outline btn-sm" id="copyAmountBtn">Salin Nominal</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (co.metode === 'BANK_TRANSFER') {
      const info = BANK_ACCOUNTS[co.bank] || BANK_ACCOUNTS.BCA;
      const va = buildVaNumber(co.bank, seed);
      return `
        <div class="pay-detail-box">
          <div class="pay-chip-row">
            ${Object.keys(BANK_ACCOUNTS).map((k) => `
              <button type="button" class="tab-btn ${co.bank === k ? 'active' : ''}" data-pick-bank="${k}">${k}</button>
            `).join('')}
          </div>
          <div class="pay-copy-row" style="margin-top:12px">
            <div>
              <div class="role-label" style="margin:0">${esc(info.label)}</div>
              <div class="mono" style="font-size:20px;font-weight:700;letter-spacing:0.06em;color:var(--volt)">${esc(va)}</div>
              <div class="muted-text">a.n. ${esc(info.holder)}</div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="copyVaBtn" data-copy-val="${esc(va.replaceAll(' ', ''))}">Salin No. VA</button>
          </div>
          <ol class="pay-guide-list">
            <li>Buka aplikasi m-Banking <strong>${esc(co.bank)}</strong> Anda.</li>
            <li>Pilih menu <strong>Transfer &rarr; Virtual Account</strong>.</li>
            <li>Masukkan nomor VA di atas dan pastikan nominal <strong>${formatRp(total)}</strong>.</li>
            <li>Setelah transfer berhasil, klik <strong>Konfirmasi Sudah Bayar</strong>.</li>
          </ol>
        </div>
      `;
    }

    if (co.metode === 'EWALLET') {
      const info = EWALLET_CHANNELS[co.ewallet] || EWALLET_CHANNELS.GoPay;
      return `
        <div class="pay-detail-box">
          <div class="pay-chip-row">
            ${Object.keys(EWALLET_CHANNELS).map((k) => `
              <button type="button" class="tab-btn ${co.ewallet === k ? 'active' : ''}" data-pick-ew="${k}">${k}</button>
            `).join('')}
          </div>
          <div class="pay-copy-row" style="margin-top:12px">
            <div>
              <div class="role-label" style="margin:0">Nomor ${esc(info.label)}</div>
              <div class="mono" style="font-size:20px;font-weight:700;color:var(--volt)">${esc(info.number)}</div>
              <div class="muted-text">a.n. ${esc(info.holder)}</div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="copyEwBtn" data-copy-val="${esc(info.number.replaceAll('-', ''))}">Salin Nomor</button>
          </div>
          <p class="muted-text" style="margin-top:10px">Kirim sebesar <strong>${formatRp(total)}</strong> ke nomor ${esc(info.label)} di atas, lalu klik tombol <strong>Konfirmasi Sudah Bayar</strong>.</p>
        </div>
      `;
    }

    return `
      <div class="pay-detail-box">
        <div class="badge badge-rust">Bayar di Tempat / Ambil di Toko</div>
        <p class="muted-text" style="margin-top:8px">
          Tidak perlu transfer sekarang. Pesanan akan disimpan sebagai <strong>PENDING</strong> dan Anda bisa membayar sebesar <strong>${formatRp(total)}</strong> langsung saat mengambil barang di cabang toko atau ketika kurir tiba.
        </p>
      </div>
    `;
  }

  function renderCheckout(container) {
    const { state, esc, formatRp, getActiveUser, getActiveRoleName, showToast } = UI;
    const db = Store.getDb();
    const co = state.checkout;

    if (co.mode === 'receipt' && co.receipt) {
      renderReceipt(container, co.receipt);
      return;
    }

    const activeUser = getActiveUser();
    const role = getActiveRoleName();
    let items = [];
    let total = 0;
    let existingTrx = null;
    let seed = '20260001';

    if (co.mode === 'existing' && co.existingTransaksiId) {
      existingTrx = db.transaksi.find((t) => t.transaksi_id === Number(co.existingTransaksiId));
      if (!existingTrx) {
        container.innerHTML = `<div class="card empty-state"><p>Pesanan tidak ditemukan.</p><button class="btn btn-outline" id="backToOrdersBtn">Kembali</button></div>`;
        document.getElementById('backToOrdersBtn').addEventListener('click', () => { state.activeView = 'pos'; UI.renderAll(); });
        return;
      }
      seed = String(existingTrx.transaksi_id).padStart(6, '0');
      const details = db.detail_transaksi.filter((d) => d.transaksi_id === existingTrx.transaksi_id);
      const loc = Store.findLokasi(existingTrx.lokasi_id);
      items = details.map((d) => {
        const p = Store.findProduk(d.produk_id);
        return {
          nama: p ? p.nama_produk : 'Produk',
          kode_qr: p ? p.kode_qr : '-',
          lokasi: loc ? loc.nama_lokasi : '-',
          jumlah: d.jumlah,
          harga: Number(d.harga_satuan),
          subtotal: Number(d.subtotal)
        };
      });
      total = Number(existingTrx.total_harga);
    } else {
      if (!state.onlineCart.length) {
        container.innerHTML = `
          <div class="card empty-state">
            <p><strong>Keranjang Anda masih kosong.</strong></p>
            <p class="muted-text" style="margin:6px 0 14px">Pilih produk terlebih dahulu di halaman Belanja Produk.</p>
            <button class="btn btn-primary" id="goShopBtn">Mulai Belanja</button>
          </div>
        `;
        document.getElementById('goShopBtn').addEventListener('click', () => { state.activeView = 'storefront'; UI.renderAll(); });
        return;
      }
      items = state.onlineCart.map((c) => {
        const p = Store.findProduk(c.produk_id);
        const l = Store.findLokasi(c.lokasi_id);
        const harga = p ? Number(p.harga_jual) : 0;
        return {
          nama: p ? p.nama_produk : 'Produk',
          kode_qr: p ? p.kode_qr : '-',
          lokasi: l ? l.nama_lokasi : '-',
          jumlah: c.jumlah,
          harga,
          subtotal: harga * c.jumlah
        };
      });
      total = items.reduce((s, i) => s + i.subtotal, 0);
      seed = String(Date.now()).slice(-6);
    }

    const pembeliId = (role === 'PEMBELI' || !state.onlinePembeliId) ? activeUser.pengguna_id : state.onlinePembeliId;
    const isCod = co.metode === 'COD';
    const currentChannel = co.metode === 'BANK_TRANSFER' ? co.bank : co.metode === 'EWALLET' ? co.ewallet : co.metode === 'QRIS' ? 'QRIS ThriftHub' : 'Bayar di Toko';

    container.innerHTML = `
      <div class="pay-steps">
        <div class="pay-step done"><span>1</span> Keranjang</div>
        <div class="pay-step active"><span>2</span> Pembayaran</div>
        <div class="pay-step"><span>3</span> Selesai</div>
      </div>

      <div class="grid-pos">
        <div style="display:flex;flex-direction:column;gap:16px">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">${existingTrx ? `Bayar Pesanan ${esc(existingTrx.kode_transaksi)}` : '1. Pilihan Pengambilan / Pengiriman'}</h2>
                <p class="card-subtitle">${existingTrx ? 'Pilih metode pembayaran untuk menyelesaikan tagihan ini.' : 'Tentukan cara Anda menerima barang thrift.'}</p>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" id="backFromCheckoutBtn">&larr; Kembali</button>
            </div>
            ${existingTrx ? '' : `
              <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
                <div class="pay-method-grid" style="grid-template-columns:repeat(2, minmax(0, 1fr))">
                  <button type="button" class="pay-method-card ${co.pengiriman === 'AMBIL' ? 'active' : ''}" data-ship="AMBIL">
                    <strong>Ambil di Toko</strong>
                    <span class="muted-text">Gratis &bull; Langsung cek kondisi barang</span>
                  </button>
                  <button type="button" class="pay-method-card ${co.pengiriman === 'KURIR' ? 'active' : ''}" data-ship="KURIR">
                    <strong>Kirim Kurir</strong>
                    <span class="muted-text">Antar ke alamat rumah / kos</span>
                  </button>
                </div>
                <div class="field">
                  <label for="coAlamat">${co.pengiriman === 'KURIR' ? 'Alamat Pengiriman Lengkap' : 'Catatan Pengambilan (opsional)'}</label>
                  <input id="coAlamat" class="text-input" type="text" value="${esc(co.alamat)}" placeholder="${co.pengiriman === 'KURIR' ? 'Contoh: Jl. Kaliurang Km 14 No. 10, Sleman' : 'Contoh: Ambil besok sore jam 16.00'}" />
                </div>
              </div>
            `}
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">${existingTrx ? 'Pilih Metode Pembayaran' : '2. Pilih Metode Pembayaran'}</h2>
                <p class="card-subtitle">Pilih metode pembayaran favorit Anda — aman dan langsung terkonfirmasi.</p>
              </div>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
              <div class="pay-method-grid">
                <button type="button" class="pay-method-card ${co.metode === 'QRIS' ? 'active' : ''}" data-pay-method="QRIS">
                  <strong>QRIS</strong>
                  <span class="muted-text">Scan QR instan</span>
                </button>
                <button type="button" class="pay-method-card ${co.metode === 'BANK_TRANSFER' ? 'active' : ''}" data-pay-method="BANK_TRANSFER">
                  <strong>Transfer Bank</strong>
                  <span class="muted-text">BCA / BNI / BRI / Mandiri</span>
                </button>
                <button type="button" class="pay-method-card ${co.metode === 'EWALLET' ? 'active' : ''}" data-pay-method="EWALLET">
                  <strong>E-Wallet</strong>
                  <span class="muted-text">GoPay / OVO / DANA</span>
                </button>
                <button type="button" class="pay-method-card ${co.metode === 'COD' ? 'active' : ''}" data-pay-method="COD">
                  <strong>Bayar di Toko</strong>
                  <span class="muted-text">COD saat ambil</span>
                </button>
              </div>

              ${renderMethodDetailPanel(co, total, seed)}
            </div>
          </section>
        </div>

        <section class="card" style="position:sticky;top:84px">
          <div class="card-header">
            <div>
              <h2 class="card-title">Ringkasan Pesanan</h2>
              <p class="card-subtitle">${items.length} produk dipilih</p>
            </div>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;flex-direction:column;gap:8px">
              ${items.map((it) => `
                <div class="pay-item-row">
                  <div style="display:flex;gap:10px;align-items:center">
                    <img src="${UI.getProductImageUrl(it.kode_qr)}" alt="${esc(it.nama)}" class="mini-thumb" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                    <div>
                      <div style="font-weight:600">${esc(it.nama)}</div>
                      <div class="muted-text" style="font-size:11.5px">${esc(it.kode_qr)} &bull; ${esc(it.lokasi)} &bull; ${it.jumlah}x</div>
                    </div>
                  </div>
                  <strong>${formatRp(it.subtotal)}</strong>
                </div>
              `).join('')}
            </div>

            <div style="border-top:1px dashed var(--border-strong);padding-top:10px">
              <div class="summary-line"><span class="muted-text">Metode</span><strong>${esc(METHOD_LABELS[co.metode])} ${co.metode === 'BANK_TRANSFER' ? `(${co.bank})` : co.metode === 'EWALLET' ? `(${co.ewallet})` : ''}</strong></div>
              <div class="summary-line"><span class="muted-text">Ongkir</span><span class="badge badge-green">GRATIS</span></div>
              <div class="summary-line summary-total">
                <span>Total Bayar</span>
                <span style="color:var(--volt);font-size:20px">${formatRp(total)}</span>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-full" id="confirmPayBtn">
              ${isCod ? 'Buat Pesanan (Bayar di Toko) →' : 'Konfirmasi Sudah Bayar ✓'}
            </button>
            ${!existingTrx && !isCod ? `
              <button type="button" class="btn btn-outline btn-full" id="payLaterBtn">
                Simpan Pesanan &amp; Bayar Nanti
              </button>
            ` : ''}
          </div>
        </section>
      </div>
    `;

    document.getElementById('backFromCheckoutBtn').addEventListener('click', () => {
      state.activeView = existingTrx ? 'pos' : 'storefront';
      UI.renderAll();
    });

    const addrInp = document.getElementById('coAlamat');
    if (addrInp) {
      addrInp.addEventListener('input', (e) => { co.alamat = e.target.value; });
    }

    container.querySelectorAll('[data-ship]').forEach((btn) => {
      btn.addEventListener('click', () => {
        co.pengiriman = btn.dataset.ship;
        renderCheckout(container);
      });
    });

    container.querySelectorAll('[data-pay-method]').forEach((btn) => {
      btn.addEventListener('click', () => {
        co.metode = btn.dataset.payMethod;
        renderCheckout(container);
      });
    });

    container.querySelectorAll('[data-pick-bank]').forEach((btn) => {
      btn.addEventListener('click', () => {
        co.bank = btn.dataset.pickBank;
        renderCheckout(container);
      });
    });

    container.querySelectorAll('[data-pick-ew]').forEach((btn) => {
      btn.addEventListener('click', () => {
        co.ewallet = btn.dataset.pickEw;
        renderCheckout(container);
      });
    });

    const copyAmt = document.getElementById('copyAmountBtn');
    if (copyAmt) copyAmt.addEventListener('click', () => copyText(String(Math.round(total)), 'Nominal'));
    const copyVa = document.getElementById('copyVaBtn');
    if (copyVa) copyVa.addEventListener('click', () => copyText(copyVa.dataset.copyVal, 'No. VA'));
    const copyEw = document.getElementById('copyEwBtn');
    if (copyEw) copyEw.addEventListener('click', () => copyText(copyEw.dataset.copyVal, 'Nomor E-Wallet'));

    async function submitOrder(markPaid) {
      const btn = document.getElementById('confirmPayBtn');
      const btnLater = document.getElementById('payLaterBtn');
      if (btn) btn.disabled = true;
      if (btnLater) btnLater.disabled = true;

      try {
        const catatan = existingTrx
          ? undefined
          : `${co.pengiriman === 'KURIR' ? 'Kirim Kurir' : 'Ambil di Toko'}${co.alamat.trim() ? `: ${co.alamat.trim()}` : ''}`;

        if (existingTrx) {
          const res = await Store.markTransaksiLunas(existingTrx.transaksi_id, {
            metode_pembayaran: co.metode,
            channel_pembayaran: currentChannel,
            nomor_referensi: co.metode === 'BANK_TRANSFER' ? buildVaNumber(co.bank, seed).replaceAll(' ', '') : ''
          });
          co.receipt = Object.assign({ total_harga: total }, res);
          co.mode = 'receipt';
          showToast(`Pembayaran ${existingTrx.kode_transaksi} berhasil!`);
          UI.renderAll();
          return;
        }

        const groups = new Map();
        for (const item of state.onlineCart) {
          if (!groups.has(item.lokasi_id)) groups.set(item.lokasi_id, []);
          groups.get(item.lokasi_id).push({ produk_id: item.produk_id, jumlah: item.jumlah });
        }
        const codes = [];
        let lastRes = null;
        for (const [locId, grpItems] of groups.entries()) {
          lastRes = await Store.createTransaksi({
            kanal: 'ONLINE',
            lokasi_id: locId,
            pembeli_id: pembeliId,
            kasir_id: null,
            status_pembayaran: markPaid ? 'LUNAS' : 'PENDING',
            metode_pembayaran: co.metode,
            channel_pembayaran: currentChannel,
            catatan_pembeli: catatan,
            items: grpItems
          });
          codes.push(lastRes.kode_transaksi);
        }
        state.onlineCart = [];
        co.alamat = '';
        co.receipt = {
          codes,
          kode_transaksi: codes[0],
          total_harga: total,
          status_pembayaran: markPaid ? 'LUNAS' : 'PENDING',
          metode_pembayaran: co.metode,
          channel_pembayaran: currentChannel,
          nomor_referensi: lastRes ? lastRes.nomor_referensi : ''
        };
        co.mode = 'receipt';
        showToast(markPaid ? `Pembayaran berhasil (${codes.join(', ')})!` : `Pesanan disimpan (${codes.join(', ')}).`);
        UI.renderAll();
      } catch (err) {
        showToast(err.message, 'error');
        if (btn) btn.disabled = false;
        if (btnLater) btnLater.disabled = false;
      }
    }

    document.getElementById('confirmPayBtn').addEventListener('click', () => submitOrder(!isCod));
    const payLaterBtn = document.getElementById('payLaterBtn');
    if (payLaterBtn) payLaterBtn.addEventListener('click', () => submitOrder(false));
  }

  Features.checkout = renderCheckout;
  Features.openCheckoutFromCart = openCheckoutFromCart;
  Features.openCheckoutForTransaction = openCheckoutForTransaction;
  Features.formatPaymentBadge = formatPaymentBadge;
})(window);

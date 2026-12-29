/**
 * Fitur Kasir (POS), Struk & Riwayat Transaksi Omnichannel (F07)
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  function addPosItem(produkId, maxStok) {
    const { state, showToast } = UI;
    const existing = state.posCart.find((c) => c.produk_id === produkId);
    const cur = existing ? existing.jumlah : 0;
    if (cur + 1 > maxStok) {
      showToast(`Stok di toko hanya ${maxStok}.`, 'error');
      return;
    }
    if (existing) existing.jumlah += 1;
    else state.posCart.push({ produk_id: produkId, jumlah: 1 });
  }

  function openTransactionDetailModal(transaksiId) {
    const { esc, formatRp, openModal } = UI;
    const db = Store.getDb();
    const trx = db.transaksi.find((t) => t.transaksi_id === transaksiId);
    if (!trx) return;
    const pembeli = Store.findPengguna(trx.pembeli_id);
    const kasir = Store.findPengguna(trx.kasir_id);
    const lokasi = Store.findLokasi(trx.lokasi_id);
    const details = db.detail_transaksi.filter((d) => d.transaksi_id === transaksiId);
    const bagiHasilList = db.bagi_hasil.filter((b) => b.transaksi_id === transaksiId);

    const pay = Store.findPembayaranByTransaksi(transaksiId);
    const payBadge = pay && typeof Features.formatPaymentBadge === 'function'
      ? Features.formatPaymentBadge(pay.metode, pay.channel)
      : '<span class="badge badge-neutral">-</span>';

    openModal(`Detail Struk ${trx.kode_transaksi}`, `
      <div class="grid-2" style="gap:12px">
        <div class="card" style="padding:14px">
          <div class="summary-line"><span class="muted-text">Kode Pesanan</span><code>${esc(trx.kode_transaksi)}</code></div>
          <div class="summary-line"><span class="muted-text">Tanggal</span><span class="mono">${esc(trx.tanggal_transaksi)}</span></div>
          <div class="summary-line"><span class="muted-text">Kanal</span><span class="badge ${trx.kanal === 'POS' ? 'badge-slate' : 'badge-rust'}">${esc(trx.kanal === 'POS' ? 'Kasir Toko' : 'Online')}</span></div>
          <div class="summary-line"><span class="muted-text">Metode Bayar</span><span>${payBadge}</span></div>
          ${pay && pay.nomor_referensi ? `<div class="summary-line"><span class="muted-text">No. Referensi</span><code class="mono">${esc(pay.nomor_referensi)}</code></div>` : ''}
        </div>
        <div class="card" style="padding:14px">
          <div class="summary-line"><span class="muted-text">Pembeli</span><strong>${pembeli ? esc(pembeli.nama) : 'Pembeli Langsung'}</strong></div>
          <div class="summary-line"><span class="muted-text">Kasir</span><span>${kasir ? esc(kasir.nama) : '- (Online)'}</span></div>
          <div class="summary-line"><span class="muted-text">Lokasi</span><span>${esc(lokasi ? lokasi.nama_lokasi : '-')}</span></div>
          <div class="summary-line"><span class="muted-text">Status</span><span class="badge ${trx.status_pembayaran === 'LUNAS' ? 'badge-green' : 'badge-amber'}">${esc(trx.status_pembayaran)}</span></div>
          ${pay && pay.catatan ? `<div class="summary-line"><span class="muted-text">Catatan</span><span style="font-size:12px;text-align:right">${esc(pay.catatan)}</span></div>` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Barang Dibeli</h3></div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode QR</th>
                <th>Produk</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Harga Satuan</th>
                <th class="text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${details.map((d) => {
                const p = Store.findProduk(d.produk_id);
                return `
                  <tr>
                    <td><span class="qr-chip">${esc(p ? p.kode_qr : '-')}</span></td>
                    <td>${esc(p ? p.nama_produk : '-')}</td>
                    <td class="text-right">${d.jumlah}</td>
                    <td class="text-right">${formatRp(d.harga_satuan)}</td>
                    <td class="text-right"><strong>${formatRp(d.subtotal)}</strong></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      ${bagiHasilList.length ? `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Pembagian Hasil Mitra</h3></div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Produk</th>
                  <th class="text-right">Nominal Jual</th>
                  <th class="text-right">Bagian Toko</th>
                  <th class="text-right">Bagian Mitra</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${bagiHasilList.map((b) => {
                  const p = Store.findProduk(b.produk_id);
                  return `
                    <tr>
                      <td>${esc(p ? p.nama_produk : '-')}</td>
                      <td class="text-right">${formatRp(b.nominal_jual)}</td>
                      <td class="text-right">${formatRp(b.bagian_toko)}</td>
                      <td class="text-right"><strong>${formatRp(b.bagian_mitra)}</strong></td>
                      <td><span class="badge ${b.status_pencairan === 'SUDAH_CAIR' ? 'badge-green' : 'badge-amber'}">${esc(b.status_pencairan)}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `);
  }

  function renderPos(container) {
    const { state, esc, formatRp, getActiveUser, getActiveRoleName, showToast } = UI;
    const db = Store.getDb();
    const role = getActiveRoleName();
    const activeUser = getActiveUser();
    const stores = db.lokasi_gudang.filter((l) => l.tipe_lokasi === 'TOKO');
    const buyers = db.pengguna.filter((u) => {
      const r = Store.findPeran(u.peran_id);
      return r && r.nama_peran === 'PEMBELI';
    });
    const kasirUsers = db.pengguna.filter((u) => {
      const r = Store.findPeran(u.peran_id);
      return r && (r.nama_peran === 'KASIR' || r.nama_peran === 'ADMIN');
    });

    const selectedKasirId = (role === 'KASIR' || role === 'ADMIN') ? activeUser.pengguna_id : (kasirUsers[0]?.pengguna_id || 2);

    const availableInStore = db.produk
      .map((p) => ({
        produk: p,
        stok: Store.getStokDiLokasi(p.produk_id, state.posLokasiId)
      }))
      .filter((x) => x.stok > 0);

    const posTotal = state.posCart.reduce((s, item) => {
      const p = Store.findProduk(item.produk_id);
      return s + (p ? Number(p.harga_jual) * item.jumlah : 0);
    }, 0);

    let trxRows = Store.runQuery5();
    if (role === 'PEMBELI') {
      trxRows = trxRows.filter((t) => t.pembeli_id === activeUser.pengguna_id);
    }
    if (state.trxFilter.kanal !== 'ALL') {
      trxRows = trxRows.filter((t) => t.kanal === state.trxFilter.kanal);
    }
    if (state.trxFilter.status !== 'ALL') {
      trxRows = trxRows.filter((t) => t.status_pembayaran === state.trxFilter.status);
    }

    const posSectionHtml = role === 'PEMBELI' ? '' : `
      <div class="grid-pos">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Input Kasir (POS) — Pilih Item Toko</h2>
              <p class="card-subtitle">Hanya menampilkan produk dengan stok &gt; 0 di cabang toko aktif</p>
            </div>
            <div style="min-width:210px">
              <select id="posLokasiSelect" class="select-input">
                ${stores.map((s) => `<option value="${s.lokasi_id}" ${s.lokasi_id === state.posLokasiId ? 'selected' : ''}>${esc(s.nama_lokasi)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
            <form id="posQrForm" style="display:flex;gap:8px">
              <input id="posQrInput" class="text-input" type="text" placeholder="Scan / ketik Kode QR (misal QR-TH-002) lalu Enter..." />
              <button class="btn btn-outline" type="submit">Scan QR</button>
            </form>

            <div class="grid-products" style="grid-template-columns:repeat(auto-fill, minmax(220px, 1fr))">
              ${availableInStore.length ? availableInStore.map(({ produk: p, stok }) => `
                <div class="product-card" style="padding:10px;gap:8px">
                  <div style="display:flex;gap:10px;align-items:center">
                    <img src="${UI.getProductImageUrl(p.kode_qr)}" alt="${esc(p.nama_produk)}" class="mini-thumb" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                    <div style="min-width:0;flex:1">
                      <div style="display:flex;justify-content:space-between;gap:4px;align-items:center">
                        <span class="qr-chip" style="font-size:9.5px">${esc(p.kode_qr)}</span>
                        <span class="badge badge-green">Stok: ${stok}</span>
                      </div>
                      <div style="font-weight:700;font-size:13px;margin-top:3px">${esc(p.nama_produk)}</div>
                    </div>
                  </div>
                  <div class="muted-text">Size ${esc(p.ukuran)} &bull; ${esc(p.kondisi)}</div>
                  <div class="product-price-row">
                    <div class="product-price-head">
                      <span class="price" style="font-size:17px">${formatRp(p.harga_jual)}</span>
                      <button class="btn btn-primary btn-sm" data-pos-add="${p.produk_id}">+ Tambah</button>
                    </div>
                  </div>
                </div>
              `).join('') : '<div class="empty-state" style="grid-column:1/-1">Stok produk di cabang toko ini kosong. Lakukan mutasi stok dari gudang terlebih dahulu.</div>'}
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Struk Aktif (<code>POS</code>)</h2>
              <p class="card-subtitle">Kasir: ${esc(Store.findPengguna(selectedKasirId)?.nama || '-')}</p>
            </div>
            ${state.posCart.length ? '<button class="btn btn-ghost btn-sm" id="clearPosCartBtn">Kosongkan</button>' : ''}
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
            <div class="field">
              <label for="posPembeliSelect">Pembeli</label>
              <select id="posPembeliSelect" class="select-input">
                <option value="" ${state.posPembeliId === '' ? 'selected' : ''}>Walk-In Customer (NULL)</option>
                ${buyers.map((b) => `<option value="${b.pengguna_id}" ${String(state.posPembeliId) === String(b.pengguna_id) ? 'selected' : ''}>${esc(b.nama)} (${esc(b.email)})</option>`).join('')}
              </select>
            </div>

            ${state.posCart.length ? `
              <div style="display:flex;flex-direction:column;gap:8px">
                ${state.posCart.map((it, idx) => {
                  const p = Store.findProduk(it.produk_id);
                  return `
                    <div class="cart-item" style="padding:10px">
                      <div class="cart-item-head">
                        <div>
                          <div style="font-weight:600">${esc(p.nama_produk)}</div>
                          <div class="muted-text">${esc(p.kode_qr)} &bull; ${formatRp(p.harga_jual)}</div>
                        </div>
                        <button class="btn btn-ghost btn-sm" data-pos-rm="${idx}">&times;</button>
                      </div>
                      <div style="display:flex;justify-content:space-between;align-items:center">
                        <div class="qty-control">
                          <button class="qty-btn" data-pos-dec="${idx}">-</button>
                          <span>${it.jumlah}</span>
                          <button class="qty-btn" data-pos-inc="${idx}">+</button>
                        </div>
                        <strong>${formatRp(Number(p.harga_jual) * it.jumlah)}</strong>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="summary-line summary-total">
                <span>Total Bayar</span>
                <span>${formatRp(posTotal)}</span>
              </div>
              <button class="btn btn-primary btn-full" id="posPayBtn">Pilih Pembayaran &amp; Bayar &rarr;</button>
            ` : '<div class="empty-state">Belum ada item dipilih di struk POS.</div>'}
          </div>
        </section>
      </div>
    `;

    container.innerHTML = `
      ${posSectionHtml}

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${role === 'PEMBELI' ? 'Pesanan Saya' : 'Riwayat Pesanan & Transaksi'}</h2>
            <p class="card-subtitle">Klik <strong>Bayar</strong> pada pesanan berstatus <strong>PENDING</strong> untuk membayar lewat QRIS, Transfer Bank, atau E-Wallet.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="trxFilterKanal" class="select-input" style="width:auto">
              <option value="ALL" ${state.trxFilter.kanal === 'ALL' ? 'selected' : ''}>Semua Kanal</option>
              <option value="POS" ${state.trxFilter.kanal === 'POS' ? 'selected' : ''}>POS</option>
              <option value="ONLINE" ${state.trxFilter.kanal === 'ONLINE' ? 'selected' : ''}>ONLINE</option>
            </select>
            <select id="trxFilterStatus" class="select-input" style="width:auto">
              <option value="ALL" ${state.trxFilter.status === 'ALL' ? 'selected' : ''}>Semua Status</option>
              <option value="LUNAS" ${state.trxFilter.status === 'LUNAS' ? 'selected' : ''}>LUNAS</option>
              <option value="PENDING" ${state.trxFilter.status === 'PENDING' ? 'selected' : ''}>PENDING</option>
              <option value="BATAL" ${state.trxFilter.status === 'BATAL' ? 'selected' : ''}>BATAL</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="exportTrxCsvBtn">Export CSV</button>
            <button type="button" class="btn btn-outline btn-sm" id="printTrxBtn">Cetak</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tanggal</th>
                <th>Pembeli</th>
                <th>Metode Bayar</th>
                <th>Lokasi</th>
                <th class="text-right">Total</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${trxRows.length ? trxRows.map((t) => {
                const canPay = t.status_pembayaran === 'PENDING' && (role !== 'PEMBELI' || t.pembeli_id === activeUser.pengguna_id);
                const statusBadgeCls = t.status_pembayaran === 'LUNAS' ? 'badge-green' : t.status_pembayaran === 'BATAL' ? 'badge-danger' : 'badge-amber';
                const payBadge = typeof Features.formatPaymentBadge === 'function'
                  ? Features.formatPaymentBadge(t.metode_pembayaran, t.channel_pembayaran)
                  : '<span class="badge badge-neutral">-</span>';
                return `
                  <tr>
                    <td><code>${esc(t.kode_transaksi)}</code><div class="muted-text" style="font-size:11px">${esc(t.kanal === 'POS' ? 'Kasir Toko' : 'Online')}</div></td>
                    <td class="mono" style="font-size:11.5px">${esc(t.tanggal_transaksi)}</td>
                    <td>${t.pembeli_id === null ? '<em>Pembeli Langsung</em>' : esc(t.nama_pembeli)}</td>
                    <td>${payBadge}</td>
                    <td>${esc(t.nama_lokasi)}</td>
                    <td class="text-right"><strong>${formatRp(t.total_harga)}</strong></td>
                    <td><span class="badge ${statusBadgeCls}">${esc(t.status_pembayaran)}</span></td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap">
                        <button class="btn btn-outline btn-sm" data-trx-detail="${t.transaksi_id}">Struk</button>
                        ${canPay ? `
                          <button class="btn btn-primary btn-sm" data-trx-pay="${t.transaksi_id}">Bayar</button>
                          <button class="btn btn-danger-outline btn-sm" data-trx-cancel="${t.transaksi_id}" data-trx-code="${esc(t.kode_transaksi)}">Batal</button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') : '<tr><td colspan="8" class="empty-state">Belum ada pesanan ditemukan.</td></tr>'}
            </tbody>
          </table>
        </div>
      </section>
    `;

    if (role !== 'PEMBELI') {
      document.getElementById('posLokasiSelect').addEventListener('change', (e) => {
        state.posLokasiId = Number(e.target.value);
        state.posCart = [];
        renderPos(container);
      });

      document.getElementById('posPembeliSelect').addEventListener('change', (e) => {
        state.posPembeliId = e.target.value;
      });

      document.getElementById('posQrForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const code = document.getElementById('posQrInput').value.trim().toUpperCase();
        if (!code) return;
        const found = availableInStore.find((x) => x.produk.kode_qr.toUpperCase() === code);
        if (!found) {
          showToast(`Kode QR "${code}" tidak tersedia di cabang toko ini.`, 'error');
          return;
        }
        addPosItem(found.produk.produk_id, found.stok);
        renderPos(container);
      });

      container.querySelectorAll('[data-pos-add]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = Number(btn.dataset.posAdd);
          const stok = Store.getStokDiLokasi(pid, state.posLokasiId);
          addPosItem(pid, stok);
          renderPos(container);
        });
      });

      const clearBtn = document.getElementById('clearPosCartBtn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          state.posCart = [];
          renderPos(container);
        });
      }

      container.querySelectorAll('[data-pos-rm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.posCart.splice(Number(btn.dataset.posRm), 1);
          renderPos(container);
        });
      });
      container.querySelectorAll('[data-pos-dec]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.posDec);
          if (state.posCart[i].jumlah > 1) state.posCart[i].jumlah -= 1;
          else state.posCart.splice(i, 1);
          renderPos(container);
        });
      });
      container.querySelectorAll('[data-pos-inc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.posInc);
          const item = state.posCart[i];
          const max = Store.getStokDiLokasi(item.produk_id, state.posLokasiId);
          if (item.jumlah + 1 > max) {
            showToast(`Stok tersedia hanya ${max}.`, 'error');
            return;
          }
          item.jumlah += 1;
          renderPos(container);
        });
      });

      const payBtn = document.getElementById('posPayBtn');
      if (payBtn) {
        payBtn.addEventListener('click', () => {
          let chosenMethod = 'TUNAI';
          let chosenChannel = 'Tunai';
          const qrisSvg = global.ThriftHubQR && typeof global.ThriftHubQR.toSvg === 'function'
            ? global.ThriftHubQR.toSvg(`THRIFTHUB-POS|TOTAL:${Math.round(posTotal)}`, { sizePx: 150, quiet: 2, fg: '#0b0c0b', bg: '#ffffff' })
            : '';

          UI.openModal('Pembayaran Kasir (POS)', `
            <div class="summary-line" style="padding:12px 14px;background:#101210;border:1px solid var(--border-strong);border-radius:8px">
              <span class="muted-text" style="font-weight:600">TOTAL TAGIHAN</span>
              <strong style="font-family:var(--font-display);font-size:28px;color:var(--volt)">${formatRp(posTotal)}</strong>
            </div>

            <div class="pay-method-grid" style="grid-template-columns:repeat(3, minmax(0, 1fr))">
              <button type="button" class="pay-method-card active" data-pos-method="TUNAI">
                <strong>Tunai (Cash)</strong>
                <span class="muted-text">Hitung kembalian</span>
              </button>
              <button type="button" class="pay-method-card" data-pos-method="QRIS">
                <strong>QRIS</strong>
                <span class="muted-text">Scan QR langsung</span>
              </button>
              <button type="button" class="pay-method-card" data-pos-method="BANK_TRANSFER">
                <strong>Debit / Transfer</strong>
                <span class="muted-text">BCA / BNI / BRI</span>
              </button>
            </div>

            <div id="posMethodPanel">
              <div class="pay-detail-box">
                <div class="field">
                  <label for="posCashInput">Uang Diterima dari Pembeli</label>
                  <input id="posCashInput" type="number" class="text-input" min="0" value="${Math.round(posTotal)}" />
                </div>
                <div class="pay-chip-row" style="margin-top:8px">
                  <button type="button" class="tab-btn" data-cash-quick="${Math.round(posTotal)}">Uang Pas</button>
                  <button type="button" class="tab-btn" data-cash-quick="100000">Rp100rb</button>
                  <button type="button" class="tab-btn" data-cash-quick="200000">Rp200rb</button>
                  <button type="button" class="tab-btn" data-cash-quick="500000">Rp500rb</button>
                </div>
                <div class="summary-line" style="margin-top:12px;padding-top:10px;border-top:1px dashed var(--border-strong)">
                  <span class="muted-text">Kembalian</span>
                  <strong id="posChangeText" style="font-size:20px;color:var(--volt)">Rp0</strong>
                </div>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-full" id="posConfirmPayBtn">Selesaikan Transaksi (LUNAS) &checkmark;</button>
          `);

          const updateChange = () => {
            const inp = document.getElementById('posCashInput');
            const out = document.getElementById('posChangeText');
            if (!inp || !out) return;
            const diff = Number(inp.value || 0) - posTotal;
            out.textContent = diff >= 0 ? formatRp(diff) : `Kurang ${formatRp(Math.abs(diff))}`;
            out.style.color = diff >= 0 ? 'var(--volt)' : 'var(--danger)';
          };

          const bindCashEvents = () => {
            const inp = document.getElementById('posCashInput');
            if (inp) inp.addEventListener('input', updateChange);
            document.querySelectorAll('[data-cash-quick]').forEach((qb) => {
              qb.addEventListener('click', () => {
                if (inp) inp.value = qb.dataset.cashQuick;
                updateChange();
              });
            });
            updateChange();
          };
          bindCashEvents();

          document.querySelectorAll('[data-pos-method]').forEach((mb) => {
            mb.addEventListener('click', () => {
              document.querySelectorAll('[data-pos-method]').forEach((x) => x.classList.remove('active'));
              mb.classList.add('active');
              chosenMethod = mb.dataset.posMethod;
              const panel = document.getElementById('posMethodPanel');
              if (chosenMethod === 'TUNAI') {
                chosenChannel = 'Tunai';
                panel.innerHTML = `
                  <div class="pay-detail-box">
                    <div class="field">
                      <label for="posCashInput">Uang Diterima dari Pembeli</label>
                      <input id="posCashInput" type="number" class="text-input" min="0" value="${Math.round(posTotal)}" />
                    </div>
                    <div class="pay-chip-row" style="margin-top:8px">
                      <button type="button" class="tab-btn" data-cash-quick="${Math.round(posTotal)}">Uang Pas</button>
                      <button type="button" class="tab-btn" data-cash-quick="100000">Rp100rb</button>
                      <button type="button" class="tab-btn" data-cash-quick="200000">Rp200rb</button>
                      <button type="button" class="tab-btn" data-cash-quick="500000">Rp500rb</button>
                    </div>
                    <div class="summary-line" style="margin-top:12px;padding-top:10px;border-top:1px dashed var(--border-strong)">
                      <span class="muted-text">Kembalian</span>
                      <strong id="posChangeText" style="font-size:20px;color:var(--volt)">Rp0</strong>
                    </div>
                  </div>`;
                bindCashEvents();
              } else if (chosenMethod === 'QRIS') {
                chosenChannel = 'QRIS Kasir';
                panel.innerHTML = `<div class="pay-detail-box" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div class="qr-frame">${qrisSvg}</div><div><strong>Scan QRIS Kasir</strong><p class="muted-text" style="margin-top:4px">Tunjukkan QR ini ke pembeli untuk discan, lalu klik Selesaikan Transaksi.</p></div></div>`;
              } else {
                chosenChannel = 'BCA EDC';
                panel.innerHTML = `<div class="pay-detail-box"><div class="field"><label for="posBankSel">Pilih Bank / EDC</label><select id="posBankSel" class="select-input"><option>BCA EDC</option><option>BNI EDC</option><option>BRI EDC</option><option>Mandiri EDC</option></select></div></div>`;
                document.getElementById('posBankSel').addEventListener('change', (ev) => { chosenChannel = ev.target.value; });
              }
            });
          });

          document.getElementById('posConfirmPayBtn').addEventListener('click', async () => {
            const confirmBtn = document.getElementById('posConfirmPayBtn');
            confirmBtn.disabled = true;
            try {
              const cashInp = document.getElementById('posCashInput');
              const uangDiterima = chosenMethod === 'TUNAI' && cashInp ? Number(cashInp.value || 0) : null;
              if (chosenMethod === 'TUNAI' && uangDiterima < posTotal) {
                showToast('Uang diterima kurang dari total tagihan.', 'error');
                confirmBtn.disabled = false;
                return;
              }
              const trx = await Store.createTransaksi({
                kanal: 'POS',
                lokasi_id: state.posLokasiId,
                pembeli_id: state.posPembeliId ? Number(state.posPembeliId) : null,
                kasir_id: selectedKasirId,
                status_pembayaran: 'LUNAS',
                metode_pembayaran: chosenMethod,
                channel_pembayaran: chosenChannel,
                uang_diterima: uangDiterima,
                items: state.posCart
              });
              state.posCart = [];
              UI.closeModal();
              const infoKembali = trx.kembalian != null ? ` Kembalian: ${formatRp(trx.kembalian)}.` : '';
              showToast(`Transaksi ${trx.kode_transaksi} berhasil (${chosenChannel})!${infoKembali}`);
              UI.renderAll();
            } catch (err) {
              showToast(err.message, 'error');
              confirmBtn.disabled = false;
            }
          });
        });
      }
    }

    document.getElementById('trxFilterKanal').addEventListener('change', (e) => {
      state.trxFilter.kanal = e.target.value;
      renderPos(container);
    });
    document.getElementById('trxFilterStatus').addEventListener('change', (e) => {
      state.trxFilter.status = e.target.value;
      renderPos(container);
    });

    const expTrxBtn = document.getElementById('exportTrxCsvBtn');
    if (expTrxBtn) {
      expTrxBtn.addEventListener('click', () => {
        UI.downloadCsv(
          `thrifthub-transaksi-${new Date().toISOString().slice(0, 10)}.csv`,
          ['Kode Transaksi', 'Tanggal', 'Kanal', 'Pembeli', 'Metode Bayar', 'Channel', 'Lokasi', 'Total', 'Status'],
          trxRows.map((t) => [
            t.kode_transaksi,
            t.tanggal_transaksi,
            t.kanal,
            t.pembeli_id === null ? 'Pembeli Langsung' : t.nama_pembeli,
            t.metode_pembayaran || '-',
            t.channel_pembayaran || '-',
            t.nama_lokasi,
            t.total_harga,
            t.status_pembayaran
          ])
        );
        showToast('Riwayat transaksi berhasil diunduh (CSV).');
      });
    }
    const prTrxBtn = document.getElementById('printTrxBtn');
    if (prTrxBtn) {
      prTrxBtn.addEventListener('click', () => {
        UI.printReport(
          'Laporan Riwayat Transaksi ThriftHub',
          `Filter Kanal: ${state.trxFilter.kanal} | Status: ${state.trxFilter.status}`,
          ['Kode', 'Tanggal', 'Kanal', 'Pembeli', 'Metode', 'Lokasi', 'Total', 'Status'],
          trxRows.map((t) => [
            t.kode_transaksi,
            t.tanggal_transaksi,
            t.kanal,
            t.pembeli_id === null ? 'Pembeli Langsung' : t.nama_pembeli,
            [t.metode_pembayaran, t.channel_pembayaran].filter(Boolean).join(' ') || '-',
            t.nama_lokasi,
            formatRp(t.total_harga),
            t.status_pembayaran
          ])
        );
      });
    }

    container.querySelectorAll('[data-trx-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openTransactionDetailModal(Number(btn.dataset.trxDetail)));
    });
    container.querySelectorAll('[data-trx-pay]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof Features.openCheckoutForTransaction === 'function') {
          Features.openCheckoutForTransaction(Number(btn.dataset.trxPay));
        }
      });
    });
    container.querySelectorAll('[data-trx-cancel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.trxCode;
        if (!window.confirm(`Batalkan pesanan ${code}? Stok barang akan dikembalikan otomatis.`)) return;
        btn.disabled = true;
        try {
          await Store.cancelTransaksi(Number(btn.dataset.trxCancel));
          showToast(`Pesanan ${code} dibatalkan dan stok sudah dikembalikan.`, 'info');
          UI.renderAll();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });
  }

  Features.pos = renderPos;
  Features.addPosItem = addPosItem;
  Features.openTransactionDetailModal = openTransactionDetailModal;
})(window);

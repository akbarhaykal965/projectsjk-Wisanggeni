/**
 * Shared UI state, helpers, dan registry fitur ThriftHub.
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;

  const state = {
    activeView: 'storefront',
    heroSlide: 0,
    storeShowAll: false,
    activeUserId: 1,
    inventoryTab: 'stock', // 'stock' | 'products' | 'deadstock'
    selectedProductId: 1,
    lastScannedQr: null,
    qrSearch: '',
    qrStatusFilter: 'ALL',
    qrPayloadMode: 'auto', // 'auto' | 'code' | 'url'
    storeFilter: {
      search: '',
      kategoriId: 'ALL',
      lokasiId: 'ALL',
      onlyAvailable: false
    },
    trxFilter: {
      kanal: 'ALL',
      status: 'ALL'
    },
    bagiHasilFilter: 'ALL',
    posLokasiId: 3, // Default: Store Gejayan
    posPembeliId: '',
    posCart: [], // [{ produk_id, jumlah }]
    onlineCart: [], // [{ produk_id, lokasi_id, jumlah }]
    onlinePembeliId: 6,
    onlineStatusBayar: 'LUNAS',
    activeSqlQueryId: 'q1',
    checkout: {
      mode: 'cart', // 'cart' | 'existing' | 'receipt'
      existingTransaksiId: null,
      metode: 'QRIS', // 'QRIS' | 'BANK_TRANSFER' | 'EWALLET' | 'COD'
      bank: 'BCA',
      ewallet: 'GoPay',
      pengiriman: 'AMBIL', // 'AMBIL' | 'KURIR'
      alamat: '',
      receipt: null
    }
  };

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function formatRp(num) {
    return 'Rp' + Number(num || 0).toLocaleString('id-ID');
  }

  function getActiveUser() {
    return Store.getCurrentUser() || Store.findPengguna(state.activeUserId) || Store.getDb().pengguna[0] || null;
  }

  function getActiveRoleName() {
    const user = getActiveUser();
    if (user && user.nama_peran) return user.nama_peran;
    const peran = user ? Store.findPeran(user.peran_id) : null;
    return peran ? peran.nama_peran : 'PEMBELI';
  }

  function showToast(message, type = 'success') {
    const stack = document.getElementById('toastStack');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  function openModal(title, html) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modalBackdrop').classList.add('open');
  }

  function closeModal() {
    document.getElementById('modalBackdrop').classList.remove('open');
  }

  function openCartDrawer() {
    if (typeof global.ThriftHubFeatures.renderCartDrawer === 'function') {
      global.ThriftHubFeatures.renderCartDrawer();
    }
    document.getElementById('cartBackdrop').classList.add('open');
    document.getElementById('cartDrawer').classList.add('open');
  }

  function closeCartDrawer() {
    document.getElementById('cartBackdrop').classList.remove('open');
    document.getElementById('cartDrawer').classList.remove('open');
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    sidebar.classList.remove('open');
  }

  const features = {};

  function getProductImageUrl(kodeQr, explicitUrl) {
    if (explicitUrl) return String(explicitUrl);
    const targetQr = String(kodeQr || '').trim().toUpperCase();
    if (targetQr && Store && typeof Store.getDb === 'function') {
      const match = (Store.getDb().produk || []).find(
        (p) => String(p.kode_qr || '').trim().toUpperCase() === targetQr
      );
      if (match && match.foto_url) return String(match.foto_url);
    }
    const clean = String(kodeQr || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    return `img/products/${clean}.jpg`;
  }

  function csvCell(val) {
    let s = val === null || val === undefined ? '' : String(val);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replaceAll('"', '""')}"`;
  }

  function downloadCsv(filename, headers, rows) {
    const lines = [
      headers.map(csvCell).join(','),
      ...rows.map((r) => r.map(csvCell).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printReport(title, subtitle, headers, rows) {
    const w = window.open('', '_blank', 'width=960,height=720');
    if (!w) {
      showToast('Izinkan popup browser untuk mencetak laporan.', 'error');
      return;
    }
    const now = new Date().toLocaleString('id-ID');
    w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8" /><title>${esc(title)}</title>
      <style>
        body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#111;margin:24px;font-size:12px}
        h1{margin:0 0 4px;font-size:20px;letter-spacing:.02em}
        .meta{color:#555;margin-bottom:16px;font-size:12px}
        table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #d4d4d4;padding:7px 9px;text-align:left;vertical-align:top}
        th{background:#f3f3f3;font-weight:700}
        tr:nth-child(even) td{background:#fafafa}
        .foot{margin-top:14px;color:#666;font-size:11px;display:flex;justify-content:space-between}
        @media print{button{display:none}body{margin:12px}}
      </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
        <div><h1>${esc(title)}</h1><div class="meta">${esc(subtitle)} &bull; Dicetak: ${esc(now)}</div></div>
        <button onclick="window.print()" style="padding:7px 14px;cursor:pointer">Cetak / Simpan PDF</button>
      </div>
      <table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}" style="text-align:center;padding:18px;color:#666">Tidak ada data.</td></tr>`}</tbody></table>
      <div class="foot"><span>ThriftHub — Kelompok 7 Wisanggeni</span><span>Total baris: ${rows.length}</span></div>
      <script>setTimeout(()=>window.print(),300);<\/script></body></html>`);
    w.document.close();
  }

  const UI = {
    state,
    esc,
    formatRp,
    getProductImageUrl,
    downloadCsv,
    printReport,
    getActiveUser,
    getActiveRoleName,
    showToast,
    openModal,
    closeModal,
    openCartDrawer,
    closeCartDrawer,
    closeMobileSidebar,
    renderAll: function () {},
    updateHeaderAndBadges: function () {}
  };

  global.ThriftHubUI = UI;
  global.ThriftHubFeatures = features;
})(window);

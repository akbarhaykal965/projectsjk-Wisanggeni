/**
 * Live MariaDB Store + Query Engine (menggunakan /api/db_api.php, TANPA localStorage/SEED_DB demo)
 */
(function (global) {
  'use strict';

  const EMPTY_DB = {
    peran: [],
    pengguna: [],
    kategori_produk: [],
    lokasi_gudang: [],
    konsinyasi: [],
    produk: [],
    stok_produk: [],
    transaksi: [],
    detail_transaksi: [],
    mutasi_stok: [],
    bagi_hasil: [],
    pembayaran: []
  };

  let db = JSON.parse(JSON.stringify(EMPTY_DB));
  let csrfToken = '';
  let currentUser = null;

  function setSessionState({ user, csrf }) {
    currentUser = user || null;
    if (typeof csrf === 'string') csrfToken = csrf;
  }

  function getCurrentUser() {
    return currentUser;
  }

  function getCsrfToken() {
    return csrfToken;
  }

  async function apiRequest(url, options = {}) {
    const headers = Object.assign({ 'Accept': 'application/json' }, options.headers || {});
    if (options.method === 'POST') {
      headers['Content-Type'] = 'application/json';
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    }
    const res = await fetch(url, Object.assign({ credentials: 'same-origin' }, options, { headers }));
    let data = null;
    try {
      data = await res.json();
    } catch (_err) {
      throw new Error(`Respons server tidak valid (HTTP ${res.status}).`);
    }
    if (!res.ok || data.status === 'error') {
      const err = new Error(data.message || `Gagal memproses permintaan (HTTP ${res.status}).`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function checkAuth() {
    const data = await apiRequest('api/auth.php?action=me');
    setSessionState({ user: data.authenticated ? data.user : null, csrf: data.csrf_token });
    return data;
  }

  async function login({ email, password }) {
    const data = await apiRequest('api/auth.php?action=login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setSessionState({ user: data.user, csrf: data.csrf_token });
    return data.user;
  }

  async function register({ nama, email, no_hp, password }) {
    const data = await apiRequest('api/auth.php?action=register', {
      method: 'POST',
      body: JSON.stringify({ nama, email, no_hp, password })
    });
    setSessionState({ user: data.user, csrf: data.csrf_token });
    return data.user;
  }

  async function logout() {
    await apiRequest('api/auth.php?action=logout', { method: 'POST', body: JSON.stringify({}) });
    currentUser = null;
    db = JSON.parse(JSON.stringify(EMPTY_DB));
  }

  async function syncFromServer() {
    const data = await apiRequest('api/db_api.php?action=snapshot');
    setSessionState({ user: data.user, csrf: data.csrf_token });
    db = data.db;
    return db;
  }

  async function postMutation(action, payload) {
    const data = await apiRequest(`api/db_api.php?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
    if (data.db) db = data.db;
    return data.result;
  }

  async function uploadProductPhoto(produkId, file) {
    const fd = new FormData();
    fd.append('produk_id', String(produkId));
    fd.append('foto', file);
    const headers = { 'Accept': 'application/json' };
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    const res = await fetch('api/upload_foto.php', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: fd
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_err) {
      throw new Error(`Respons upload tidak valid (HTTP ${res.status}).`);
    }
    if (!res.ok || data.status === 'error') {
      throw new Error(data.message || `Gagal mengunggah foto (HTTP ${res.status}).`);
    }
    await syncFromServer();
    return data;
  }

  function resetDb() {
    return syncFromServer();
  }

  function getDb() {
    return db;
  }

  // Lookup Helpers
  function findPeran(peran_id) {
    return db.peran.find((p) => p.peran_id === Number(peran_id)) || null;
  }

  function findPengguna(pengguna_id) {
    if (pengguna_id == null) return null;
    return db.pengguna.find((u) => u.pengguna_id === Number(pengguna_id)) || null;
  }

  function findKategori(kategori_id) {
    return db.kategori_produk.find((k) => k.kategori_id === Number(kategori_id)) || null;
  }

  function findLokasi(lokasi_id) {
    if (lokasi_id == null) return null;
    return db.lokasi_gudang.find((l) => l.lokasi_id === Number(lokasi_id)) || null;
  }

  function findKonsinyasi(konsinyasi_id) {
    if (konsinyasi_id == null) return null;
    return db.konsinyasi.find((k) => k.konsinyasi_id === Number(konsinyasi_id)) || null;
  }

  function findPembayaranByTransaksi(transaksi_id) {
    return (db.pembayaran || []).find((p) => p.transaksi_id === Number(transaksi_id)) || null;
  }

  function findProduk(produk_id) {
    return db.produk.find((p) => p.produk_id === Number(produk_id)) || null;
  }

  function getTotalStokProduk(produk_id) {
    return db.stok_produk
      .filter((s) => s.produk_id === Number(produk_id))
      .reduce((acc, s) => acc + Number(s.jumlah_stok), 0);
  }

  function getStokDiLokasi(produk_id, lokasi_id) {
    const row = db.stok_produk.find(
      (s) => s.produk_id === Number(produk_id) && s.lokasi_id === Number(lokasi_id)
    );
    return row ? Number(row.jumlah_stok) : 0;
  }

  function getStokListProduk(produk_id) {
    return db.stok_produk
      .filter((s) => s.produk_id === Number(produk_id))
      .map((s) => ({
        ...s,
        lokasi: findLokasi(s.lokasi_id)
      }));
  }

  // =========================================================================
  // 6 Query Bisnis dari 03_query.sql (dijalankan di atas snapshot live MariaDB)
  // =========================================================================

  function runQuery1() {
    const rows = [];
    for (const sp of db.stok_produk) {
      if (Number(sp.jumlah_stok) <= 0) continue;
      const p = findProduk(sp.produk_id);
      const k = p ? findKategori(p.kategori_id) : null;
      const l = findLokasi(sp.lokasi_id);
      if (!p || !k || !l) continue;
      rows.push({
        produk_id: p.produk_id,
        lokasi_id: l.lokasi_id,
        kode_qr: p.kode_qr,
        nama_produk: p.nama_produk,
        nama_kategori: k.nama_kategori,
        nama_lokasi: l.nama_lokasi,
        tipe_lokasi: l.tipe_lokasi,
        jumlah_stok: sp.jumlah_stok,
        harga_jual: p.harga_jual
      });
    }
    rows.sort((a, b) =>
      a.nama_lokasi.localeCompare(b.nama_lokasi, 'id') ||
      a.nama_produk.localeCompare(b.nama_produk, 'id')
    );
    return rows;
  }

  function runQuery2() {
    const soldSet = new Set(db.detail_transaksi.map((dt) => dt.produk_id));
    return db.produk
      .filter((p) => !soldSet.has(p.produk_id))
      .map((p) => {
        const k = findKategori(p.kategori_id);
        return {
          produk_id: p.produk_id,
          kode_qr: p.kode_qr,
          nama_produk: p.nama_produk,
          ukuran: p.ukuran,
          harga_jual: p.harga_jual,
          nama_kategori: k ? k.nama_kategori : '-'
        };
      });
  }

  function runQuery3(minAmount = 100000) {
    const map = new Map();
    for (const bh of db.bagi_hasil) {
      if (bh.status_pencairan !== 'BELUM_CAIR') continue;
      const ks = findKonsinyasi(bh.konsinyasi_id);
      if (!ks) continue;
      const u = findPengguna(ks.mitra_id);
      if (!u) continue;
      if (!map.has(u.pengguna_id)) {
        map.set(u.pengguna_id, {
          mitra_id: u.pengguna_id,
          nama_mitra: u.nama,
          jumlah_item_terjual: 0,
          total_omzet: 0,
          total_hak_mitra: 0
        });
      }
      const entry = map.get(u.pengguna_id);
      entry.jumlah_item_terjual += 1;
      entry.total_omzet += Number(bh.nominal_jual);
      entry.total_hak_mitra += Number(bh.bagian_mitra);
    }
    return Array.from(map.values())
      .filter((r) => r.total_hak_mitra >= minAmount)
      .sort((a, b) => b.total_hak_mitra - a.total_hak_mitra);
  }

  function runQuery4() {
    const available = db.produk.filter((p) => p.status_produk === 'TERSEDIA');
    if (available.length === 0) return { avgHarga: 0, rows: [] };
    const avgHarga = available.reduce((s, p) => s + Number(p.harga_jual), 0) / available.length;
    const rows = available
      .filter((p) => Number(p.harga_jual) > avgHarga)
      .sort((a, b) => Number(b.harga_jual) - Number(a.harga_jual))
      .map((p) => ({
        produk_id: p.produk_id,
        kode_qr: p.kode_qr,
        nama_produk: p.nama_produk,
        ukuran: p.ukuran,
        kondisi: p.kondisi,
        harga_jual: p.harga_jual
      }));
    return { avgHarga, rows };
  }

  function runQuery5() {
    return db.transaksi
      .map((t) => {
        const pembeli = findPengguna(t.pembeli_id);
        const kasir = findPengguna(t.kasir_id);
        const lokasi = findLokasi(t.lokasi_id);
        const pay = findPembayaranByTransaksi(t.transaksi_id);
        return {
          transaksi_id: t.transaksi_id,
          kode_transaksi: t.kode_transaksi,
          tanggal_transaksi: t.tanggal_transaksi,
          kanal: t.kanal,
          pembeli_id: t.pembeli_id,
          nama_pembeli: pembeli ? pembeli.nama : 'Pembeli Langsung',
          nama_kasir: kasir ? kasir.nama : '-',
          lokasi_id: t.lokasi_id,
          nama_lokasi: lokasi ? lokasi.nama_lokasi : '-',
          total_harga: t.total_harga,
          status_pembayaran: t.status_pembayaran,
          metode_pembayaran: pay ? pay.metode : null,
          channel_pembayaran: pay ? pay.channel : null,
          nomor_referensi: pay ? pay.nomor_referensi : null
        };
      })
      .sort((a, b) => b.tanggal_transaksi.localeCompare(a.tanggal_transaksi));
  }

  function runQuery6() {
    return db.mutasi_stok
      .map((ms) => {
        const p = findProduk(ms.produk_id);
        const la = findLokasi(ms.lokasi_asal_id);
        const lt = findLokasi(ms.lokasi_tujuan_id);
        const u = findPengguna(ms.petugas_id);
        return {
          mutasi_id: ms.mutasi_id,
          tanggal_mutasi: ms.tanggal_mutasi,
          kode_qr: p ? p.kode_qr : '-',
          nama_produk: p ? p.nama_produk : '-',
          lokasi_asal: la ? la.nama_lokasi : 'Barang Masuk Awal / Mitra',
          lokasi_tujuan: lt ? lt.nama_lokasi : '-',
          petugas_gudang: u ? u.nama : '-',
          jumlah: ms.jumlah
        };
      })
      .sort((a, b) => b.tanggal_mutasi.localeCompare(a.tanggal_mutasi));
  }

  // =========================================================================
  // Mutasi & Transaksi (langsung ke MariaDB lewat PHP PDO Transaction)
  // =========================================================================

  function createTransaksi(payload) {
    return postMutation('createTransaksi', payload);
  }

  function markTransaksiLunas(transaksi_id, extra = {}) {
    return postMutation('markTransaksiLunas', Object.assign({ transaksi_id }, extra));
  }

  function cancelTransaksi(transaksi_id) {
    return postMutation('cancelTransaksi', { transaksi_id });
  }

  function updateUserRole(pengguna_id, peran_id) {
    return postMutation('updateUserRole', { pengguna_id, peran_id });
  }

  function createMutasiStok(payload) {
    return postMutation('createMutasiStok', payload);
  }

  function addProduk(payload) {
    return postMutation('addProduk', payload);
  }

  function applyDeadStockDiscount(produk_id, percent = 15) {
    return postMutation('applyDeadStockDiscount', { produk_id, percent });
  }

  function addKonsinyasi(payload) {
    return postMutation('addKonsinyasi', payload);
  }

  function cairkanBagiHasil(bagi_hasil_id) {
    return postMutation('cairkanBagiHasil', { bagi_hasil_id });
  }

  function cairkanSemuaMitra(mitra_id) {
    return postMutation('cairkanSemuaMitra', { mitra_id });
  }

  function extractQrCode(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) return '';
    try {
      if (raw.includes('qr=')) {
        const match = raw.match(/[?&#]qr=([^&#]+)/i);
        if (match && match[1]) {
          return decodeURIComponent(match[1]).trim().toUpperCase();
        }
      }
    } catch (_err) {
      // Abaikan dan fallback ke string mentah
    }
    return raw.toUpperCase();
  }

  function findProdukByQr(rawInput) {
    const code = extractQrCode(rawInput);
    if (!code) return null;
    return db.produk.find((p) => String(p.kode_qr).trim().toUpperCase() === code) || null;
  }

  global.ThriftHubStore = {
    checkAuth,
    login,
    register,
    logout,
    syncFromServer,
    getCurrentUser,
    getCsrfToken,
    getDb,
    resetDb,
    uploadProductPhoto,
    findPeran,
    findPengguna,
    findKategori,
    findLokasi,
    findKonsinyasi,
    findPembayaranByTransaksi,
    findProduk,
    extractQrCode,
    findProdukByQr,
    getTotalStokProduk,
    getStokDiLokasi,
    getStokListProduk,
    runQuery1,
    runQuery2,
    runQuery3,
    runQuery4,
    runQuery5,
    runQuery6,
    createTransaksi,
    markTransaksiLunas,
    cancelTransaksi,
    updateUserRole,
    createMutasiStok,
    addProduk,
    applyDeadStockDiscount,
    addKonsinyasi,
    cairkanBagiHasil,
    cairkanSemuaMitra
  };
})(window);

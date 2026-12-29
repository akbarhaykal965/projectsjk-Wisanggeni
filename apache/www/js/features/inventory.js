/**
 * Fitur Katalog Produk, Stok Multi-Gudang & Evaluasi Dead-Stock (F02, F05)
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  function renderInventory(container) {
    const { state, esc, formatRp, showToast } = UI;
    const db = Store.getDb();
    const q1Rows = Store.runQuery1();
    const q2Rows = Store.runQuery2();

    const tabsHtml = `
      <div class="tab-strip">
        <button class="tab-btn ${state.inventoryTab === 'stock' ? 'active' : ''}" data-inv-tab="stock">
          Stok per Lokasi (${q1Rows.length})
        </button>
        <button class="tab-btn ${state.inventoryTab === 'products' ? 'active' : ''}" data-inv-tab="products">
          Semua Produk &amp; Tambah Produk (${db.produk.length})
        </button>
        <button class="tab-btn ${state.inventoryTab === 'deadstock' ? 'active' : ''}" data-inv-tab="deadstock">
          Barang Belum Laku (${q2Rows.length})
        </button>
      </div>
    `;

    let bodyHtml = '';

    if (state.inventoryTab === 'stock') {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Stok Tersedia per Toko &amp; Gudang</h2>
              <p class="card-subtitle">Daftar barang yang masih memiliki stok aktif di tiap cabang</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-outline btn-sm" id="exportStockCsvBtn">Export CSV</button>
              <button type="button" class="btn btn-outline btn-sm" id="printStockBtn">Cetak Laporan</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lokasi</th>
                  <th>Tipe</th>
                  <th>Kode QR</th>
                  <th>Nama Produk</th>
                  <th>Kategori</th>
                  <th class="text-right">Stok</th>
                  <th class="text-right">Harga Jual</th>
                </tr>
              </thead>
              <tbody>
                ${q1Rows.map((r) => `
                  <tr>
                    <td><strong>${esc(r.nama_lokasi)}</strong></td>
                    <td><span class="badge ${r.tipe_lokasi === 'GUDANG' ? 'badge-slate' : 'badge-green'}">${esc(r.tipe_lokasi)}</span></td>
                    <td><span class="qr-chip">${esc(r.kode_qr)}</span></td>
                    <td>
                      <div style="display:flex;gap:10px;align-items:center">
                        <img src="${UI.getProductImageUrl(r.kode_qr)}" alt="${esc(r.nama_produk)}" class="mini-thumb" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                        <span>${esc(r.nama_produk)}</span>
                      </div>
                    </td>
                    <td>${esc(r.nama_kategori)}</td>
                    <td class="text-right"><strong>${r.jumlah_stok}</strong></td>
                    <td class="text-right">${formatRp(r.harga_jual)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else if (state.inventoryTab === 'products') {
      const maxQrNum = db.produk.reduce((max, p) => {
        const m = String(p.kode_qr || '').match(/(\d+)$/);
        return Math.max(max, m ? Number(m[1]) : 0);
      }, db.produk.length);
      const suggestedQr = `QR-TH-${String(maxQrNum + 1).padStart(3, '0')}`;
      const activeKonsinyasi = db.konsinyasi.filter((k) => k.status_konsinyasi === 'AKTIF');

      bodyHtml = `
        <div class="grid-pos">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Daftar Produk</h2>
                <p class="card-subtitle">Semua item kurasi, status, dan upload foto langsung ke Garage S3</p>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn btn-outline btn-sm" id="exportProductsCsvBtn">Export CSV</button>
                <button type="button" class="btn btn-outline btn-sm" id="printProductsBtn">Cetak Katalog</button>
              </div>
            </div>
            <input type="file" id="rowPhotoUploadInput" accept="image/jpeg,image/png,image/webp" style="display:none" />
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>QR</th>
                    <th>Nama Produk</th>
                    <th>Kategori</th>
                    <th>Kepemilikan</th>
                    <th class="text-right">Harga</th>
                    <th class="text-right">Total Stok</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${db.produk.map((p) => {
                    const k = Store.findKategori(p.kategori_id);
                    const ks = p.konsinyasi_id ? Store.findKonsinyasi(p.konsinyasi_id) : null;
                    const mitra = ks ? Store.findPengguna(ks.mitra_id) : null;
                    const totStok = Store.getTotalStokProduk(p.produk_id);
                    return `
                      <tr>
                        <td><button class="qr-mini-btn" data-inv-qr="${p.produk_id}" title="Lihat Label QR">${esc(p.kode_qr)}</button></td>
                        <td>
                          <div style="display:flex;gap:10px;align-items:center">
                            <img src="${UI.getProductImageUrl(p.kode_qr, p.foto_url)}" alt="${esc(p.nama_produk)}" class="mini-thumb" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                            <div>
                              <strong class="product-title-link" data-inv-detail="${p.produk_id}">${esc(p.nama_produk)}</strong>
                              <div class="muted-text">${esc(p.ukuran)} &bull; ${esc(p.kondisi)}</div>
                              <div style="display:flex;gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">
                                <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:11px;border:1px solid var(--border)" data-upload-photo="${p.produk_id}" data-upload-qr="${esc(p.kode_qr)}">${p.foto_url ? 'Ganti Foto' : 'Upload Foto'}</button>
                                ${p.foto_url ? '<span class="badge badge-green" style="font-size:9.5px;padding:1px 6px">Garage S3</span>' : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>${esc(k ? k.nama_kategori : '-')}</td>
                        <td>${mitra ? `<span class="badge badge-rust">Konsinyasi: ${esc(mitra.nama)}</span>` : '<span class="badge badge-neutral">Milik Toko</span>'}</td>
                        <td class="text-right">${formatRp(p.harga_jual)}</td>
                        <td class="text-right">${totStok}</td>
                        <td><span class="badge ${p.status_produk === 'TERSEDIA' ? 'badge-green' : 'badge-neutral'}">${esc(p.status_produk)}</span></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Tambah Produk Kurasi Baru</h2>
                <p class="card-subtitle">Stok awal dan riwayat barang masuk otomatis tercatat</p>
              </div>
            </div>
            <div class="card-body">
              <form id="addProductForm" class="form-grid">
                <div class="field">
                  <label for="npQr">Kode QR Produk</label>
                  <input id="npQr" class="text-input" required value="${esc(suggestedQr)}" />
                </div>
                <div class="field">
                  <label for="npKategori">Kategori</label>
                  <select id="npKategori" class="select-input">
                    ${db.kategori_produk.map((k) => `<option value="${k.kategori_id}">${esc(k.nama_kategori)}</option>`).join('')}
                  </select>
                </div>
                <div class="field full">
                  <label for="npNama">Nama Produk</label>
                  <input id="npNama" class="text-input" required placeholder="Contoh: Jaket Bomber Alpha Industries" />
                </div>
                <div class="field">
                  <label for="npUkuran">Ukuran</label>
                  <input id="npUkuran" class="text-input" required value="L" />
                </div>
                <div class="field">
                  <label for="npKondisi">Kondisi</label>
                  <input id="npKondisi" class="text-input" required value="Grade A (95%)" />
                </div>
                <div class="field">
                  <label for="npHarga">Harga Jual (Rp)</label>
                  <input id="npHarga" class="text-input" type="number" min="0" step="1000" required value="175000" />
                </div>
                <div class="field">
                  <label for="npStok">Jumlah Stok Awal</label>
                  <input id="npStok" class="text-input" type="number" min="1" required value="1" />
                </div>
                <div class="field">
                  <label for="npLokasi">Simpan di Lokasi</label>
                  <select id="npLokasi" class="select-input">
                    ${db.lokasi_gudang.map((l) => `<option value="${l.lokasi_id}">${esc(l.nama_lokasi)} (${esc(l.tipe_lokasi)})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="npKonsinyasi">Sumber / Konsinyasi</label>
                  <select id="npKonsinyasi" class="select-input">
                    <option value="">Milik Toko</option>
                    ${activeKonsinyasi.map((k) => {
                      const m = Store.findPengguna(k.mitra_id);
                      return `<option value="${k.konsinyasi_id}">#${k.konsinyasi_id} - ${esc(m ? m.nama : '')} (${k.persen_komisi_toko}%)</option>`;
                    }).join('')}
                  </select>
                </div>
                <div class="field full">
                  <label for="npFoto">Foto Produk (Opsional — disimpan ke Garage S3)</label>
                  <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                    <input id="npFoto" class="text-input" type="file" accept="image/jpeg,image/png,image/webp" style="flex:1;min-width:180px" />
                    <img id="npFotoPreview" src="img/products/placeholder.svg" alt="Preview" class="mini-thumb" style="width:46px;height:46px" />
                  </div>
                  <div class="muted-text" style="font-size:11px">Format JPG, PNG, atau WEBP &bull; maksimal 5 MB.</div>
                </div>
                <div class="full">
                  <button class="btn btn-primary btn-full" type="submit">Simpan Produk &amp; Catat Barang Masuk</button>
                </div>
              </form>
            </div>
          </section>
        </div>
      `;
    } else {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Barang Belum Pernah Terjual</h2>
              <p class="card-subtitle">Pertimbangkan beri diskon agar stok cepat berputar</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kode QR</th>
                  <th>Nama Produk</th>
                  <th>Kategori</th>
                  <th>Ukuran</th>
                  <th class="text-right">Harga Saat Ini</th>
                  <th>Rekomendasi Admin</th>
                </tr>
              </thead>
              <tbody>
                ${q2Rows.length ? q2Rows.map((r) => `
                  <tr>
                    <td><span class="qr-chip">${esc(r.kode_qr)}</span></td>
                    <td><strong>${esc(r.nama_produk)}</strong></td>
                    <td>${esc(r.nama_kategori)}</td>
                    <td>${esc(r.ukuran)}</td>
                    <td class="text-right"><strong>${formatRp(r.harga_jual)}</strong></td>
                    <td>
                      <button class="btn btn-outline btn-sm" data-discount-id="${r.produk_id}">
                        Terapkan Diskon 15%
                      </button>
                    </td>
                  </tr>
                `).join('') : '<tr><td colspan="6" class="empty-state">Semua produk sudah pernah terjual!</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
      `;
    }

    container.innerHTML = `${tabsHtml}${bodyHtml}`;

    container.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.inventoryTab = btn.dataset.invTab;
        renderInventory(container);
      });
    });

    const npFotoInput = document.getElementById('npFoto');
    const npFotoPreview = document.getElementById('npFotoPreview');
    if (npFotoInput && npFotoPreview) {
      npFotoInput.addEventListener('change', () => {
        const f = npFotoInput.files && npFotoInput.files[0];
        if (!f) {
          npFotoPreview.src = 'img/products/placeholder.svg';
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => { npFotoPreview.src = String(ev.target.result || ''); };
        reader.readAsDataURL(f);
      });
    }

    const rowUploadInput = document.getElementById('rowPhotoUploadInput');
    let pendingUploadProdukId = null;
    if (rowUploadInput) {
      container.querySelectorAll('[data-upload-photo]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pendingUploadProdukId = Number(btn.dataset.uploadPhoto);
          rowUploadInput.value = '';
          rowUploadInput.click();
        });
      });
      rowUploadInput.addEventListener('change', async () => {
        const file = rowUploadInput.files && rowUploadInput.files[0];
        if (!file || !pendingUploadProdukId) return;
        try {
          showToast('Mengunggah foto ke Garage S3...', 'info');
          const res = await Store.uploadProductPhoto(pendingUploadProdukId, file);
          showToast(`Foto ${res.kode_qr} berhasil disimpan ke Garage S3!`);
          UI.renderAll();
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          pendingUploadProdukId = null;
        }
      });
    }

    const exportStockBtn = document.getElementById('exportStockCsvBtn');
    if (exportStockBtn) {
      exportStockBtn.addEventListener('click', () => {
        UI.downloadCsv(
          `thrifthub-stok-lokasi-${new Date().toISOString().slice(0, 10)}.csv`,
          ['Lokasi', 'Tipe', 'Kode QR', 'Nama Produk', 'Kategori', 'Stok', 'Harga Jual'],
          q1Rows.map((r) => [r.nama_lokasi, r.tipe_lokasi, r.kode_qr, r.nama_produk, r.nama_kategori, r.jumlah_stok, r.harga_jual])
        );
        showToast('Laporan stok per cabang berhasil diunduh (CSV).');
      });
    }
    const printStockBtn = document.getElementById('printStockBtn');
    if (printStockBtn) {
      printStockBtn.addEventListener('click', () => {
        UI.printReport(
          'Laporan Stok per Toko & Gudang',
          'Daftar barang aktif yang memiliki stok tersedia di tiap cabang',
          ['Lokasi', 'Tipe', 'Kode QR', 'Nama Produk', 'Kategori', 'Stok', 'Harga Jual'],
          q1Rows.map((r) => [r.nama_lokasi, r.tipe_lokasi, r.kode_qr, r.nama_produk, r.nama_kategori, r.jumlah_stok, formatRp(r.harga_jual)])
        );
      });
    }

    const exportProdBtn = document.getElementById('exportProductsCsvBtn');
    if (exportProdBtn) {
      exportProdBtn.addEventListener('click', () => {
        const rows = db.produk.map((p) => {
          const k = Store.findKategori(p.kategori_id);
          const ks = p.konsinyasi_id ? Store.findKonsinyasi(p.konsinyasi_id) : null;
          const mitra = ks ? Store.findPengguna(ks.mitra_id) : null;
          return [p.kode_qr, p.nama_produk, k ? k.nama_kategori : '-', p.ukuran, p.kondisi, mitra ? `Konsinyasi: ${mitra.nama}` : 'Milik Toko', p.harga_jual, Store.getTotalStokProduk(p.produk_id), p.status_produk];
        });
        UI.downloadCsv(
          `thrifthub-katalog-produk-${new Date().toISOString().slice(0, 10)}.csv`,
          ['Kode QR', 'Nama Produk', 'Kategori', 'Ukuran', 'Kondisi', 'Kepemilikan', 'Harga Jual', 'Total Stok', 'Status'],
          rows
        );
        showToast('Katalog produk berhasil diunduh (CSV).');
      });
    }
    const printProdBtn = document.getElementById('printProductsBtn');
    if (printProdBtn) {
      printProdBtn.addEventListener('click', () => {
        const rows = db.produk.map((p) => {
          const k = Store.findKategori(p.kategori_id);
          return [p.kode_qr, p.nama_produk, k ? k.nama_kategori : '-', p.ukuran, p.kondisi, formatRp(p.harga_jual), Store.getTotalStokProduk(p.produk_id), p.status_produk];
        });
        UI.printReport(
          'Laporan Katalog Produk ThriftHub',
          `Total ${db.produk.length} item kurasi`,
          ['Kode QR', 'Nama Produk', 'Kategori', 'Ukuran', 'Kondisi', 'Harga Jual', 'Stok', 'Status'],
          rows
        );
      });
    }

    const addForm = document.getElementById('addProductForm');
    if (addForm) {
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const prod = await Store.addProduk({
            kode_qr: document.getElementById('npQr').value,
            nama_produk: document.getElementById('npNama').value,
            ukuran: document.getElementById('npUkuran').value,
            kondisi: document.getElementById('npKondisi').value,
            harga_jual: document.getElementById('npHarga').value,
            kategori_id: document.getElementById('npKategori').value,
            konsinyasi_id: document.getElementById('npKonsinyasi').value || null,
            lokasi_id: document.getElementById('npLokasi').value,
            jumlah_stok: document.getElementById('npStok').value,
            petugas_id: state.activeUserId
          });
          const photoFile = npFotoInput && npFotoInput.files && npFotoInput.files[0];
          if (photoFile) {
            try {
              await Store.uploadProductPhoto(prod.produk_id, photoFile);
              showToast(`Produk "${prod.nama_produk}" & fotonya berhasil disimpan ke Garage S3!`);
            } catch (uploadErr) {
              showToast(`Produk disimpan, tapi foto gagal diunggah: ${uploadErr.message}`, 'error');
            }
          } else {
            showToast(`Produk "${prod.nama_produk}" (${prod.kode_qr}) berhasil ditambahkan!`);
          }
          UI.renderAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    container.querySelectorAll('[data-discount-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const prod = await Store.applyDeadStockDiscount(Number(btn.dataset.discountId), 15);
          showToast(`Diskon 15% diterapkan pada ${prod.nama_produk} -> ${formatRp(prod.harga_jual)}.`);
          UI.renderAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-inv-qr]').forEach((btn) => {
      btn.addEventListener('click', () => Features.openProductQrModal(Number(btn.dataset.invQr)));
    });
    container.querySelectorAll('[data-inv-detail]').forEach((el) => {
      el.addEventListener('click', () => Features.openProductDetail(Number(el.dataset.invDetail), false));
    });
  }

  Features.inventory = renderInventory;
})(window);

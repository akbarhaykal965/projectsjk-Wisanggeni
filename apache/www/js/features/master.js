/**
 * Halaman Pengguna & Cabang Toko (khusus ADMIN — termasuk ubah peran user)
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  function renderMaster(container) {
    const { esc, getActiveUser, showToast } = UI;
    const db = Store.getDb();
    const activeUser = getActiveUser();

    container.innerHTML = `
      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Daftar Akun Pengguna</h2>
              <p class="card-subtitle">Atur peran tim atau naikkan peran pengguna yang baru mendaftar</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>No. HP</th>
                  <th>Peran</th>
                </tr>
              </thead>
              <tbody>
                ${db.pengguna.map((u) => {
                  const isSelf = activeUser && u.pengguna_id === activeUser.pengguna_id;
                  return `
                    <tr>
                      <td class="mono">${u.pengguna_id}</td>
                      <td><strong>${esc(u.nama)}</strong>${isSelf ? ' <span class="badge badge-green">Anda</span>' : ''}</td>
                      <td class="mono" style="font-size:12px">${esc(u.email)}</td>
                      <td>${u.no_hp ? esc(u.no_hp) : '<span class="muted-text">-</span>'}</td>
                      <td>
                        <select class="select-input" style="padding:5px 8px;font-size:12px;min-width:140px" data-role-user="${u.pengguna_id}" ${isSelf ? 'disabled title="Tidak dapat menurunkan peran akun sendiri"' : ''}>
                          ${db.peran.map((p) => `<option value="${p.peran_id}" ${u.peran_id === p.peran_id ? 'selected' : ''}>${esc(p.nama_peran)}</option>`).join('')}
                        </select>
                      </td>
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
              <h2 class="card-title">Cabang Toko &amp; Gudang</h2>
              <p class="card-subtitle">Daftar lokasi penyimpanan dan penjualan produk</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama Lokasi</th>
                  <th>Alamat</th>
                  <th>Tipe</th>
                </tr>
              </thead>
              <tbody>
                ${db.lokasi_gudang.map((l) => `
                  <tr>
                    <td class="mono">${l.lokasi_id}</td>
                    <td><strong>${esc(l.nama_lokasi)}</strong></td>
                    <td>${esc(l.alamat)}</td>
                    <td><span class="badge ${l.tipe_lokasi === 'GUDANG' ? 'badge-slate' : 'badge-green'}">${esc(l.tipe_lokasi)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-role-user]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const uid = Number(sel.dataset.roleUser);
        const peranId = Number(sel.value);
        sel.disabled = true;
        try {
          const res = await Store.updateUserRole(uid, peranId);
          showToast(`Peran pengguna #${uid} diubah menjadi ${res.nama_peran}.`);
          UI.renderAll();
        } catch (err) {
          showToast(err.message, 'error');
          UI.renderAll();
        }
      });
    });
  }

  Features.master = renderMaster;
})(window);

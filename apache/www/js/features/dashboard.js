/**
 * Dashboard Interaktif ThriftHub — Bimo Mascot Command Hub (Live MariaDB)
 */
(function (global) {
  'use strict';

  const Store = global.ThriftHubStore;
  const UI = global.ThriftHubUI;
  const Features = global.ThriftHubFeatures;

  function renderDashboard(container) {
    const { state, esc, formatRp, getActiveUser, getActiveRoleName } = UI;
    const db = Store.getDb();
    const role = getActiveRoleName();
    const activeUser = getActiveUser();

    const totalOmzetLunas = db.transaksi
      .filter((t) => t.status_pembayaran === 'LUNAS')
      .reduce((s, t) => s + Number(t.total_harga), 0);
    const totalPending = db.transaksi.filter((t) => t.status_pembayaran === 'PENDING').length;
    const totalLunas = db.transaksi.filter((t) => t.status_pembayaran === 'LUNAS').length;
    const totalBatal = db.transaksi.filter((t) => t.status_pembayaran === 'BATAL').length;

    const produkTersediaList = db.produk.filter((p) => p.status_produk === 'TERSEDIA');
    const produkTersedia = produkTersediaList.length;
    const totalUnitStok = db.stok_produk.reduce((s, sp) => s + Number(sp.jumlah_stok), 0);
    const lowStockItems = db.produk.filter((p) => p.status_produk === 'TERSEDIA' && Store.getTotalStokProduk(p.produk_id) <= 1);
    const outOfStockItems = db.produk.filter((p) => p.status_produk !== 'TERSEDIA' || Store.getTotalStokProduk(p.produk_id) <= 0);

    const belumCairTotal = db.bagi_hasil
      .filter((b) => b.status_pencairan === 'BELUM_CAIR')
      .reduce((s, b) => s + Number(b.bagian_mitra), 0);

    const q2Rows = Store.runQuery2();
    const q3Rows = Store.runQuery3(100000);
    const q4 = Store.runQuery4();
    const q5Rows = Store.runQuery5();

    // Stok per cabang untuk bar chart interaktif
    const branchStats = db.lokasi_gudang.map((l) => {
      const units = db.stok_produk
        .filter((s) => Number(s.lokasi_id) === Number(l.lokasi_id))
        .reduce((sum, s) => sum + Number(s.jumlah_stok), 0);
      return { ...l, units };
    });
    const maxUnits = Math.max(1, ...branchStats.map((b) => b.units));

    // Default pick & greeting
    const greetingLine = totalPending > 0 && lowStockItems.length > 0
      ? `Yo ${esc(activeUser ? activeUser.nama : 'Bro')}! Ada <strong>${totalPending} orderan pending</strong> sama <strong>${lowStockItems.length} item stok tipis</strong> nih. Mau gw bantuin cek yang mana dulu?`
      : totalPending > 0
        ? `Yo ${esc(activeUser ? activeUser.nama : 'Bro')}! Ada <strong>${totalPending} orderan</strong> belum kelar bayar nih. Gas kita cek sat-set!`
        : lowStockItems.length > 0
          ? `Yo ${esc(activeUser ? activeUser.nama : 'Bro')}! Orderan aman jaya, tapi ada <strong>${lowStockItems.length} barang stok sekarat</strong> (&le; 1 unit). Gas restock!`
          : `Yo ${esc(activeUser ? activeUser.nama : 'Bro')}! Semua beres, no drama! Lagi ada <strong>${produkTersedia} item</strong> (${totalUnitStok} unit) siap disikat.`;

    const mascotSvg = global.ThriftHubMascot && typeof global.ThriftHubMascot.createMascotSvg === 'function'
      ? global.ThriftHubMascot.createMascotSvg('dash-size')
      : '';

    const lowStockAlert = (lowStockItems.length > 0 || outOfStockItems.length > 0) && (role === 'ADMIN' || role === 'GUDANG')
      ? `
        <div class="banner banner-amber">
          <div>
            <strong>Alert Stok Menipis &bull; Bimo Restock Watch</strong>
            <div class="muted-text">
              ${lowStockItems.length > 0 ? `<strong>${lowStockItems.length} produk</strong> tersisa &le; 1 unit` : ''}
              ${lowStockItems.length > 0 && outOfStockItems.length > 0 ? ' &bull; ' : ''}
              ${outOfStockItems.length > 0 ? `<strong>${outOfStockItems.length} produk</strong> sudah habis terjual` : ''}.
              ${lowStockItems.length ? ` Contoh: <strong>${esc(lowStockItems.slice(0, 2).map((p) => p.nama_produk).join(', '))}</strong>.` : ''}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-outline btn-sm" data-goto="inventory" data-inv-target="products">Cek Produk</button>
            <button class="btn btn-primary btn-sm" data-goto="mutations">Restock / Mutasi</button>
          </div>
        </div>
      `
      : '';

    const q3Alert = q3Rows.length > 0 && (role === 'ADMIN' || role === 'MITRA_KONSINYASI')
      ? `
        <div class="banner banner-amber">
          <div>
            <strong>Pengingat Pencairan Mitra</strong>
            <div class="muted-text">
              Ada <strong>${q3Rows.length} mitra</strong> dengan hak belum cair &ge; Rp100.000
              (terbesar: <strong>${esc(q3Rows[0].nama_mitra)}</strong> — ${formatRp(q3Rows[0].total_hak_mitra)}).
            </div>
          </div>
          <button class="btn btn-outline btn-sm" data-goto="consignment">Kelola Pencairan</button>
        </div>
      `
      : '';

    container.innerHTML = `
      <!-- Interactive Bimo Mascot Command Hub -->
      <section class="bimo-hub" id="bimoHub">
        <div class="bimo-stage" id="bimoStage" title="Gerakkan kursor atau klik Bimo untuk ganti ekspresi!">
          <div class="bimo-stage-glow"></div>
          <div id="bimoDashAvatar" class="bimo-dash-avatar">${mascotSvg}</div>
          <div class="bimo-mood-bar" id="bimoMoodBar" aria-label="Pilih ekspresi Bimo">
            <button type="button" class="bimo-mood-btn active" data-bimo-mood="chill" title="Chill">😎</button>
            <button type="button" class="bimo-mood-btn" data-bimo-mood="happy" title="Happy">😄</button>
            <button type="button" class="bimo-mood-btn" data-bimo-mood="hyped" title="Hyped">🤩</button>
            <button type="button" class="bimo-mood-btn" data-bimo-mood="smug" title="Smug">😏</button>
            <button type="button" class="bimo-mood-btn" data-bimo-mood="alert" title="Alert">😲</button>
            <button type="button" class="bimo-mood-btn" id="bimoMuteBtn" title="Nyalakan / matikan suara Bimo">${global.ThriftHubMascot && global.ThriftHubMascot.isMuted && global.ThriftHubMascot.isMuted() ? '🔇' : '🔊'}</button>
          </div>
          <span class="bimo-stage-hint">KLIK BIMO &bull; LIVE</span>
        </div>

        <div class="bimo-hub-body">
          <div class="bimo-hub-eyebrow">
            <span class="status-dot"></span>
            <span>Bimo &bull; Asisten Interaktif ThriftHub</span>
          </div>

          <div class="bimo-speech" id="bimoSpeech">${greetingLine}</div>

          <div class="bimo-actions">
            <button type="button" class="bimo-chip active" data-bimo-act="orders">Cek Pesanan (${totalPending})</button>
            <button type="button" class="bimo-chip" data-bimo-act="stock">Cek Stok Tipis (${lowStockItems.length})</button>
            <button type="button" class="bimo-chip" data-bimo-act="pick">Rekomendasi Acak</button>
            ${(role === 'ADMIN' || role === 'MITRA_KONSINYASI') ? `<button type="button" class="bimo-chip" data-bimo-act="mitra">Dana Mitra</button>` : ''}
            <button type="button" class="bimo-chip" data-bimo-act="bounce">Sapa Bimo</button>
          </div>

          <div id="bimoDynamicCard" class="bimo-dynamic-slot"></div>
        </div>
      </section>

      ${lowStockAlert}
      ${q3Alert}

      <!-- Clickable Live KPI Cards -->
      <div class="kpi-grid">
        <button type="button" class="kpi-card kpi-interactive" data-goto="pos">
          <span class="kpi-label">Penjualan Lunas</span>
          <span class="kpi-value">${formatRp(totalOmzetLunas)}</span>
          <span class="kpi-meta">${totalLunas} lunas &bull; ${totalPending} pending &bull; ${totalBatal} batal</span>
        </button>
        <button type="button" class="kpi-card kpi-interactive" data-goto="inventory">
          <span class="kpi-label">Barang Siap Jual</span>
          <span class="kpi-value">${produkTersedia} Produk</span>
          <span class="kpi-meta">${totalUnitStok} unit di ${db.lokasi_gudang.length} lokasi</span>
        </button>
        <button type="button" class="kpi-card kpi-interactive" data-goto="consignment">
          <span class="kpi-label">Dana Mitra Belum Cair</span>
          <span class="kpi-value">${formatRp(belumCairTotal)}</span>
          <span class="kpi-meta">${q3Rows.length} mitra siap cair (&ge; Rp100rb)</span>
        </button>
        <button type="button" class="kpi-card kpi-interactive" data-goto="inventory" data-inv-target="deadstock">
          <span class="kpi-label">Belum Pernah Laku</span>
          <span class="kpi-value">${q2Rows.length} Item</span>
          <span class="kpi-meta">Klik untuk beri diskon</span>
        </button>
      </div>

      <div class="grid-2">
        <!-- Interactive Stock Distribution by Branch -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Distribusi Stok per Cabang</h2>
              <p class="card-subtitle">Klik cabang untuk langsung membuka halaman stok &amp; gudang</p>
            </div>
            <button class="btn btn-outline btn-sm" data-goto="mutations">Pindah Stok</button>
          </div>
          <div class="card-body">
            <div class="bimo-branch-list">
              ${branchStats.map((b) => {
                const pct = Math.round((b.units / maxUnits) * 100);
                return `
                  <button type="button" class="bimo-branch-row" data-goto="inventory">
                    <div class="bimo-branch-meta">
                      <span class="bimo-branch-name">${esc(b.nama_lokasi)}</span>
                      <span class="mono" style="font-size:12px;color:var(--ink)">${b.units} unit</span>
                    </div>
                    <div class="bimo-branch-track">
                      <div class="bimo-branch-fill ${b.tipe_lokasi === 'GUDANG' ? 'gudang' : 'toko'}" style="width:${pct}%"></div>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </section>

        <!-- Pesanan Terbaru (clickable to view receipt) -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Pesanan Terbaru</h2>
              <p class="card-subtitle">Klik baris pesanan untuk membuka struk &amp; metode bayar</p>
            </div>
            <button class="btn btn-outline btn-sm" data-goto="pos">Lihat Semua</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Pembeli</th>
                  <th class="text-right">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${q5Rows.slice(0, 5).map((t) => {
                  const statusCls = t.status_pembayaran === 'LUNAS' ? 'badge-green' : t.status_pembayaran === 'BATAL' ? 'badge-danger' : 'badge-amber';
                  return `
                    <tr class="row-clickable" data-open-trx="${t.transaksi_id}">
                      <td><code>${esc(t.kode_transaksi)}</code><div class="muted-text" style="font-size:10.5px">${esc(t.kanal === 'POS' ? 'Kasir Toko' : 'Online')}</div></td>
                      <td>${esc(t.nama_pembeli)}</td>
                      <td class="text-right"><strong>${formatRp(t.total_harga)}</strong></td>
                      <td><span class="badge ${statusCls}">${esc(t.status_pembayaran)}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <!-- Curated Recommendations -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rekomendasi Pilihan</h2>
            <p class="card-subtitle">Barang premium di atas harga rata-rata (${formatRp(Math.round(q4.avgHarga))}) — klik produk untuk melihat detail</p>
          </div>
          <button class="btn btn-primary btn-sm" data-goto="storefront">Buka Toko</button>
        </div>
        <div class="card-body">
          <div class="ut-grid-4">
            ${q4.rows.length ? q4.rows.slice(0, 4).map((r) => `
              <article class="ut-card">
                <div class="ut-card-img-wrap" data-dash-detail="${r.produk_id}">
                  <img src="${UI.getProductImageUrl(r.kode_qr)}" alt="${esc(r.nama_produk)}" class="ut-card-img" loading="lazy" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                </div>
                <div class="ut-card-body">
                  <h3 class="ut-card-title" data-dash-detail="${r.produk_id}">${esc(r.nama_produk)}</h3>
                  <div class="ut-card-meta">${esc(r.kondisi)} &bull; Size ${esc(r.ukuran)}</div>
                  <div class="ut-card-price">${formatRp(r.harga_jual)}</div>
                </div>
              </article>
            `).join('') : '<div class="empty-state" style="grid-column:1/-1">Belum ada produk rekomendasi.</div>'}
          </div>
        </div>
      </section>
    `;

    // ===== Interaktivitas Maskot Bimo =====
    const stage = document.getElementById('bimoStage');
    const avatar = document.getElementById('bimoDashAvatar');
    const speech = document.getElementById('bimoSpeech');
    const dynSlot = document.getElementById('bimoDynamicCard');

    const bounceBimo = (mood, voiceText) => {
      let chosenMood = mood;
      if (global.ThriftHubMascot) {
        if (typeof global.ThriftHubMascot.triggerReaction === 'function') {
          chosenMood = global.ThriftHubMascot.triggerReaction(avatar || stage, mood, voiceText);
        } else {
          global.ThriftHubMascot.playAwSound();
          global.ThriftHubMascot.showPopTag(stage, 'AW!');
        }
      }
      container.querySelectorAll('[data-bimo-mood]').forEach((mb) => {
        mb.classList.toggle('active', mb.dataset.bimoMood === chosenMood);
      });
      if (!avatar) return;
      avatar.classList.remove('bimo-bounce');
      void avatar.offsetWidth;
      avatar.classList.add('bimo-bounce');
    };

    // Quick mood picker buttons (clicking emoji doesn't bubble to stage click)
    container.querySelectorAll('[data-bimo-mood]').forEach((mb) => {
      mb.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = mb.dataset.bimoMood;
        const moodLines = {
          chill: 'Kalem bro, outfit skena tetep on point no debat.',
          happy: 'Aww mantap jiwa! Mood lagi gacor banget buat jaga toko nih.',
          hyped: 'GASKEUN! Cek rekomendasi acak buat drop paling goks!',
          smug:  'Siapa sih yang nggak kece parah pake ThriftHub?',
          alert: totalPending > 0 || lowStockItems.length > 0
            ? `Waspada bro! Ada <strong>${totalPending} pending</strong> &amp; <strong>${lowStockItems.length} stok sekarat</strong> nih.`
            : 'Aman terkendali bro, nggak ada yang bikin panik!'
        };
        const line = moodLines[m] || 'Yo bro!';
        speech.innerHTML = line;
        bounceBimo(m, line);
      });
    });

    const muteBtn = document.getElementById('bimoMuteBtn');
    if (muteBtn && global.ThriftHubMascot && typeof global.ThriftHubMascot.toggleMute === 'function') {
      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const muted = global.ThriftHubMascot.toggleMute();
        muteBtn.textContent = muted ? '🔇' : '🔊';
        muteBtn.title = muted ? 'Suara Bimo mati (klik untuk nyalakan)' : 'Suara Bimo aktif (klik untuk mute)';
      });
    }

    // Subtle cursor-follow tilt so Bimo feels alive!
    if (stage && avatar) {
      stage.addEventListener('mousemove', (e) => {
        const rect = stage.getBoundingClientRect();
        const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        avatar.style.transform = `translate(${nx * 6}px, ${ny * 4}px) rotate(${nx * 5}deg)`;
      });
      stage.addEventListener('mouseleave', () => {
        avatar.style.transform = '';
      });
      stage.addEventListener('click', () => {
        const lines = [
          `Gaskeun terus, <strong>${esc(activeUser ? activeUser.nama : 'Bro')}</strong>! Ada <strong>${produkTersedia} barang</strong> siap diangkut hari ini.`,
          `Omzet lunas udah tembus <strong>${formatRp(totalOmzetLunas)}</strong> nih. Goks parah!`,
          `Cobain tombol <strong>Rekomendasi Acak</strong> deh, biar gw pilihin piece paling skena.`,
          `Kalo ada barang nganggur belum laku, mampir ke <strong>Stok &amp; Produk</strong> buat kasih diskon sat-set.`
        ];
        const picked = lines[Math.floor(Math.random() * lines.length)];
        speech.innerHTML = picked;
        bounceBimo(undefined, picked);
      });
    }

    function runBimoAction(act) {
      container.querySelectorAll('[data-bimo-act]').forEach((b) => {
        b.classList.toggle('active', b.dataset.bimoAct === act);
      });
      const actionMood = act === 'orders' ? (totalPending > 0 ? 'alert' : 'happy')
        : act === 'stock' ? (lowStockItems.length > 0 ? 'alert' : 'chill')
        : act === 'pick' ? 'hyped'
        : act === 'mitra' ? 'smug'
        : undefined;
      dynSlot.innerHTML = '';

      if (act === 'orders') {
        const pendingList = q5Rows.filter((t) => t.status_pembayaran === 'PENDING').slice(0, 2);
        speech.innerHTML = totalPending > 0
          ? `Lagi ada <strong>${totalPending} orderan PENDING</strong> nih bro. Total lunas: <strong>${totalLunas} transaksi</strong> (${formatRp(totalOmzetLunas)}).`
          : `Gacor! Nggak ada orderan pending. Semua <strong>${totalLunas} transaksi</strong> udah kelar!`;
        bounceBimo(actionMood, speech.textContent);
        if (pendingList.length) {
          dynSlot.innerHTML = `
            <div class="bimo-mini-list">
              ${pendingList.map((t) => `
                <button type="button" class="bimo-mini-item" data-bimo-pay="${t.transaksi_id}">
                  <span><code>${esc(t.kode_transaksi)}</code> &bull; ${esc(t.nama_pembeli)}</span>
                  <strong>${formatRp(t.total_harga)} &rarr;</strong>
                </button>
              `).join('')}
            </div>`;
          dynSlot.querySelectorAll('[data-bimo-pay]').forEach((b) => {
            b.addEventListener('click', () => {
              if (typeof Features.openCheckoutForTransaction === 'function') {
                Features.openCheckoutForTransaction(Number(b.dataset.bimoPay));
              }
            });
          });
        }
      } else if (act === 'stock') {
        speech.innerHTML = lowStockItems.length > 0
          ? `Eh hati-hati bro! Ada <strong>${lowStockItems.length} item</strong> sisa stok &le; 1 unit. Gas restock sebelum kehabisan!`
          : `Aman jaya bro! Total <strong>${totalUnitStok} unit</strong> rapih di ${db.lokasi_gudang.length} cabang.`;
        bounceBimo(actionMood, speech.textContent);
        if (lowStockItems.length) {
          dynSlot.innerHTML = `
            <div class="bimo-mini-list">
              ${lowStockItems.slice(0, 3).map((p) => `
                <button type="button" class="bimo-mini-item" data-dash-detail="${p.produk_id}">
                  <span style="display:flex;align-items:center;gap:8px">
                    <img src="${UI.getProductImageUrl(p.kode_qr)}" class="mini-thumb" style="width:28px;height:28px" alt="${esc(p.nama_produk)}" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
                    <span>${esc(p.nama_produk)}</span>
                  </span>
                  <span class="badge badge-amber">Sisa ${Store.getTotalStokProduk(p.produk_id)}</span>
                </button>
              `).join('')}
            </div>`;
          dynSlot.querySelectorAll('[data-dash-detail]').forEach((b) => {
            b.addEventListener('click', () => Features.openProductDetail(Number(b.dataset.dashDetail), false));
          });
        }
      } else if (act === 'pick') {
        const pool = produkTersediaList.length ? produkTersediaList : db.produk;
        if (!pool.length) {
          speech.innerHTML = 'Katalog masih kosong nih bro.';
          bounceBimo('alert', speech.textContent);
          return;
        }
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const stokList = Store.getStokListProduk(pick.produk_id).filter((s) => s.jumlah_stok > 0);
        speech.innerHTML = `Rekomendasi goks dari gw: <strong>${esc(pick.nama_produk)}</strong> (${formatRp(pick.harga_jual)}). Auto ganteng parah!`;
        bounceBimo(actionMood, speech.textContent);
        dynSlot.innerHTML = `
          <div class="bimo-pick-card">
            <img src="${UI.getProductImageUrl(pick.kode_qr)}" alt="${esc(pick.nama_produk)}" class="mini-thumb" style="width:54px;height:54px" onerror="this.onerror=null;this.src='img/products/placeholder.svg';" />
            <div style="flex:1;min-width:0">
              <div style="font-weight:700">${esc(pick.nama_produk)}</div>
              <div class="muted-text" style="font-size:11.5px">${esc(pick.kondisi)} &bull; Size ${esc(pick.ukuran)} &bull; <strong>${formatRp(pick.harga_jual)}</strong></div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn btn-outline btn-sm" id="bimoViewPickBtn">Detail</button>
              ${stokList.length ? `<button type="button" class="btn btn-primary btn-sm" id="bimoAddPickBtn">+ Cart</button>` : ''}
            </div>
          </div>`;
        document.getElementById('bimoViewPickBtn').addEventListener('click', () => Features.openProductDetail(pick.produk_id, false));
        const addBtn = document.getElementById('bimoAddPickBtn');
        if (addBtn) {
          addBtn.addEventListener('click', () => Features.addToOnlineCart(pick.produk_id, stokList[0].lokasi_id));
        }
      } else if (act === 'mitra') {
        speech.innerHTML = q3Rows.length > 0
          ? `Ada <strong>${q3Rows.length} mitra</strong> udah siap dicairin bro (total belum cair: <strong>${formatRp(belumCairTotal)}</strong>).`
          : `Santai bro, belum ada tunggakan pencairan mitra di atas Rp100.000.`;
        bounceBimo(actionMood, speech.textContent);
        dynSlot.innerHTML = `
          <button type="button" class="btn btn-outline btn-sm" id="bimoGoMitraBtn">Buka Mitra &amp; Bagi Hasil &rarr;</button>`;
        document.getElementById('bimoGoMitraBtn').addEventListener('click', () => {
          state.activeView = 'consignment';
          UI.renderAll();
        });
      } else {
        const quips = [
          'Gas terus bro! Jangan lupa ngopi atau minum biar tetep fokus.',
          'Tips skena hari ini: hoodie washed + cargo olive + belt kulit = fix goks.',
          'Tenang bro, tiap transaksi sama stok udah auto kesimpen real-time.',
          'Klik logo <strong>TH THRIFTHUB</strong> kapan aja buat balik ke etalase!'
        ];
        speech.innerHTML = quips[Math.floor(Math.random() * quips.length)];
        bounceBimo(actionMood, speech.textContent);
      }
    }

    container.querySelectorAll('[data-bimo-act]').forEach((btn) => {
      btn.addEventListener('click', () => runBimoAction(btn.dataset.bimoAct));
    });

    // Navigasi kartu & baris tabel
    container.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.invTarget) state.inventoryTab = btn.dataset.invTarget;
        state.activeView = btn.dataset.goto;
        UI.renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    container.querySelectorAll('[data-open-trx]').forEach((row) => {
      row.addEventListener('click', () => {
        if (typeof Features.openTransactionDetailModal === 'function') {
          Features.openTransactionDetailModal(Number(row.dataset.openTrx));
        }
      });
    });

    container.querySelectorAll('[data-dash-detail]').forEach((el) => {
      el.addEventListener('click', () => {
        if (typeof Features.openProductDetail === 'function') {
          Features.openProductDetail(Number(el.dataset.dashDetail), false);
        }
      });
    });
  }

  Features.dashboard = renderDashboard;
})(window);

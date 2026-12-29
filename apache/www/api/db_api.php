<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/security.php';

startSecureSession();
header('Content-Type: application/json; charset=utf-8');

function apiJson(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function getJsonInput(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function requireApiUser(array $allowedRoles = []): array
{
    if (empty($_SESSION['user'])) {
        apiJson(['status' => 'error', 'message' => 'Silakan login terlebih dahulu.'], 401);
    }
    $user = $_SESSION['user'];
    if ($allowedRoles !== [] && !in_array($user['nama_peran'], $allowedRoles, true)) {
        apiJson(['status' => 'error', 'message' => 'Peran Anda tidak memiliki izin untuk aksi ini.'], 403);
    }
    return $user;
}

function requireCsrfHeader(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    if (!verifyCsrfToken(is_string($token) ? $token : null)) {
        apiJson(['status' => 'error', 'message' => 'Token keamanan tidak valid. Muat ulang halaman.'], 403);
    }
}

function ensurePembayaranTable(PDO $pdo): void
{
    $col = $pdo->query("SHOW COLUMNS FROM produk LIKE 'foto_url'");
    if (!$col->fetch()) {
        $pdo->exec("ALTER TABLE produk ADD COLUMN foto_url VARCHAR(255) NULL DEFAULT NULL AFTER konsinyasi_id");
    }
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS pembayaran (
            pembayaran_id INT AUTO_INCREMENT NOT NULL,
            transaksi_id INT NOT NULL,
            metode VARCHAR(30) NOT NULL,
            channel VARCHAR(40) NULL,
            nomor_referensi VARCHAR(60) NOT NULL,
            jumlah_bayar DECIMAL(12,2) NOT NULL,
            uang_diterima DECIMAL(12,2) NULL,
            kembalian DECIMAL(12,2) NULL,
            catatan VARCHAR(255) NULL,
            status_bayar VARCHAR(20) NOT NULL DEFAULT 'MENUNGGU',
            waktu_bayar DATETIME NULL,
            PRIMARY KEY (pembayaran_id),
            CONSTRAINT uq_pembayaran_trx UNIQUE (transaksi_id),
            CONSTRAINT fk_pembayaran_trx
                FOREIGN KEY (transaksi_id) REFERENCES transaksi(transaksi_id)
                ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB"
    );
}

function generatePaymentRef(string $metode, int $trxId): string
{
    $suffix = str_pad((string) $trxId, 4, '0', STR_PAD_LEFT);
    return match ($metode) {
        'BANK_TRANSFER' => '8808' . substr(date('ymd'), 2) . $suffix . random_int(10, 99),
        'EWALLET'       => 'EW-' . date('ymd') . '-' . $suffix,
        'QRIS'          => 'QRIS-' . date('ymd') . '-' . $suffix,
        'COD'           => 'COD-' . date('ymd') . '-' . $suffix,
        default         => 'PAY-' . date('ymd') . '-' . $suffix,
    };
}

/**
 * Mengambil snapshot live MariaDB yang SUDAH disaring sesuai peran (mencegah kebocoran data/IDOR).
 */
function fetchSnapshot(PDO $pdo, array $user): array
{
    $role = (string) ($user['nama_peran'] ?? 'PEMBELI');
    $uid = (int) ($user['pengguna_id'] ?? 0);
    $isStaff = in_array($role, ['ADMIN', 'KASIR', 'GUDANG'], true);

    $peran = array_map(static fn (array $r): array => [
        'peran_id'   => (int) $r['peran_id'],
        'nama_peran' => (string) $r['nama_peran'],
    ], $pdo->query('SELECT peran_id, nama_peran FROM peran ORDER BY peran_id')->fetchAll());

    // Data pengguna disaring: staff lihat semua, non-staff lihat diri sendiri + nama mitra/petugas tanpa email/no_hp orang lain
    if ($isStaff) {
        $pengguna = array_map(static fn (array $r): array => [
            'pengguna_id' => (int) $r['pengguna_id'],
            'nama'        => (string) $r['nama'],
            'email'       => (string) $r['email'],
            'no_hp'       => $r['no_hp'] !== null ? (string) $r['no_hp'] : null,
            'peran_id'    => (int) $r['peran_id'],
        ], $pdo->query('SELECT pengguna_id, nama, email, no_hp, peran_id FROM pengguna ORDER BY pengguna_id')->fetchAll());
    } else {
        $stmt = $pdo->prepare('SELECT pengguna_id, nama, email, no_hp, peran_id FROM pengguna WHERE pengguna_id = :uid OR peran_id IN (1, 2, 3, 4) ORDER BY pengguna_id');
        $stmt->execute(['uid' => $uid]);
        $pengguna = array_map(static fn (array $r): array => [
            'pengguna_id' => (int) $r['pengguna_id'],
            'nama'        => (string) $r['nama'],
            'email'       => ((int) $r['pengguna_id'] === $uid) ? (string) $r['email'] : '',
            'no_hp'       => ((int) $r['pengguna_id'] === $uid && $r['no_hp'] !== null) ? (string) $r['no_hp'] : null,
            'peran_id'    => (int) $r['peran_id'],
        ], $stmt->fetchAll());
    }

    $kategoriProduk = array_map(static fn (array $r): array => [
        'kategori_id'   => (int) $r['kategori_id'],
        'nama_kategori' => (string) $r['nama_kategori'],
    ], $pdo->query('SELECT kategori_id, nama_kategori FROM kategori_produk ORDER BY kategori_id')->fetchAll());

    $lokasiGudang = array_map(static fn (array $r): array => [
        'lokasi_id'   => (int) $r['lokasi_id'],
        'nama_lokasi' => (string) $r['nama_lokasi'],
        'alamat'      => (string) $r['alamat'],
        'tipe_lokasi' => (string) $r['tipe_lokasi'],
    ], $pdo->query('SELECT lokasi_id, nama_lokasi, alamat, tipe_lokasi FROM lokasi_gudang ORDER BY lokasi_id')->fetchAll());

    if ($isStaff) {
        $konsinyasiRaw = $pdo->query('SELECT konsinyasi_id, mitra_id, tanggal_titip, persen_komisi_toko, status_konsinyasi FROM konsinyasi ORDER BY konsinyasi_id')->fetchAll();
    } elseif ($role === 'MITRA_KONSINYASI') {
        $ksStmt = $pdo->prepare('SELECT konsinyasi_id, mitra_id, tanggal_titip, persen_komisi_toko, status_konsinyasi FROM konsinyasi WHERE mitra_id = :uid ORDER BY konsinyasi_id');
        $ksStmt->execute(['uid' => $uid]);
        $konsinyasiRaw = $ksStmt->fetchAll();
    } else {
        // Pembeli cukup tahu relasi nama mitra tanpa rincian kontrak komisi
        $konsinyasiRaw = $pdo->query('SELECT konsinyasi_id, mitra_id, tanggal_titip, 0 AS persen_komisi_toko, status_konsinyasi FROM konsinyasi ORDER BY konsinyasi_id')->fetchAll();
    }

    $konsinyasi = array_map(static fn (array $r): array => [
        'konsinyasi_id'      => (int) $r['konsinyasi_id'],
        'mitra_id'           => (int) $r['mitra_id'],
        'tanggal_titip'      => (string) $r['tanggal_titip'],
        'persen_komisi_toko' => (float) $r['persen_komisi_toko'],
        'status_konsinyasi'  => (string) $r['status_konsinyasi'],
    ], $konsinyasiRaw);

    $produk = array_map(static fn (array $r): array => [
        'produk_id'     => (int) $r['produk_id'],
        'kode_qr'       => (string) $r['kode_qr'],
        'nama_produk'   => (string) $r['nama_produk'],
        'ukuran'        => (string) $r['ukuran'],
        'kondisi'       => (string) $r['kondisi'],
        'harga_jual'    => (float) $r['harga_jual'],
        'status_produk' => (string) $r['status_produk'],
        'kategori_id'   => (int) $r['kategori_id'],
        'konsinyasi_id' => $r['konsinyasi_id'] !== null ? (int) $r['konsinyasi_id'] : null,
        'foto_url'      => !empty($r['foto_url']) ? (string) $r['foto_url'] : null,
    ], $pdo->query('SELECT produk_id, kode_qr, nama_produk, ukuran, kondisi, harga_jual, status_produk, kategori_id, konsinyasi_id, foto_url FROM produk ORDER BY produk_id')->fetchAll());

    $stokProduk = array_map(static fn (array $r): array => [
        'produk_id'   => (int) $r['produk_id'],
        'lokasi_id'   => (int) $r['lokasi_id'],
        'jumlah_stok' => (int) $r['jumlah_stok'],
    ], $pdo->query('SELECT produk_id, lokasi_id, jumlah_stok FROM stok_produk ORDER BY produk_id, lokasi_id')->fetchAll());

    // Transaksi, detail, pembayaran, dan bagi hasil disaring sesuai peran
    if ($isStaff) {
        $trxRaw = $pdo->query('SELECT transaksi_id, kode_transaksi, tanggal_transaksi, kanal, pembeli_id, kasir_id, lokasi_id, total_harga, status_pembayaran FROM transaksi ORDER BY transaksi_id')->fetchAll();
        $detRaw = $pdo->query('SELECT transaksi_id, produk_id, jumlah, harga_satuan, subtotal FROM detail_transaksi ORDER BY transaksi_id, produk_id')->fetchAll();
        $payRaw = $pdo->query('SELECT pembayaran_id, transaksi_id, metode, channel, nomor_referensi, jumlah_bayar, uang_diterima, kembalian, catatan, status_bayar, waktu_bayar FROM pembayaran ORDER BY pembayaran_id')->fetchAll();
        $bhRaw = $pdo->query('SELECT bagi_hasil_id, transaksi_id, produk_id, konsinyasi_id, nominal_jual, bagian_toko, bagian_mitra, status_pencairan, tanggal_hitung FROM bagi_hasil ORDER BY bagi_hasil_id')->fetchAll();
        $mutRaw = $pdo->query('SELECT mutasi_id, produk_id, lokasi_asal_id, lokasi_tujuan_id, petugas_id, jumlah, tanggal_mutasi FROM mutasi_stok ORDER BY mutasi_id')->fetchAll();
    } elseif ($role === 'MITRA_KONSINYASI') {
        $bhStmt = $pdo->prepare(
            'SELECT bh.bagi_hasil_id, bh.transaksi_id, bh.produk_id, bh.konsinyasi_id, bh.nominal_jual, bh.bagian_toko, bh.bagian_mitra, bh.status_pencairan, bh.tanggal_hitung
             FROM bagi_hasil bh
             JOIN konsinyasi k ON k.konsinyasi_id = bh.konsinyasi_id
             WHERE k.mitra_id = :uid
             ORDER BY bh.bagi_hasil_id'
        );
        $bhStmt->execute(['uid' => $uid]);
        $bhRaw = $bhStmt->fetchAll();

        $trxIds = array_values(array_unique(array_map(static fn (array $r): int => (int) $r['transaksi_id'], $bhRaw)));
        if ($trxIds) {
            $ph = implode(',', array_fill(0, count($trxIds), '?'));
            $ts = $pdo->prepare("SELECT transaksi_id, kode_transaksi, tanggal_transaksi, kanal, NULL AS pembeli_id, NULL AS kasir_id, lokasi_id, total_harga, status_pembayaran FROM transaksi WHERE transaksi_id IN ($ph) ORDER BY transaksi_id");
            $ts->execute($trxIds);
            $trxRaw = $ts->fetchAll();
            $ds = $pdo->prepare("SELECT transaksi_id, produk_id, jumlah, harga_satuan, subtotal FROM detail_transaksi WHERE transaksi_id IN ($ph) ORDER BY transaksi_id, produk_id");
            $ds->execute($trxIds);
            $detRaw = $ds->fetchAll();
        } else {
            $trxRaw = [];
            $detRaw = [];
        }
        $payRaw = [];
        $mutRaw = [];
    } else {
        // PEMBELI hanya melihat transaksi & pembayaran miliknya sendiri
        $ts = $pdo->prepare('SELECT transaksi_id, kode_transaksi, tanggal_transaksi, kanal, pembeli_id, kasir_id, lokasi_id, total_harga, status_pembayaran FROM transaksi WHERE pembeli_id = :uid ORDER BY transaksi_id');
        $ts->execute(['uid' => $uid]);
        $trxRaw = $ts->fetchAll();

        $ds = $pdo->prepare(
            'SELECT d.transaksi_id, d.produk_id, d.jumlah, d.harga_satuan, d.subtotal
             FROM detail_transaksi d
             JOIN transaksi t ON t.transaksi_id = d.transaksi_id
             WHERE t.pembeli_id = :uid
             ORDER BY d.transaksi_id, d.produk_id'
        );
        $ds->execute(['uid' => $uid]);
        $detRaw = $ds->fetchAll();

        $ps = $pdo->prepare(
            'SELECT pb.pembayaran_id, pb.transaksi_id, pb.metode, pb.channel, pb.nomor_referensi, pb.jumlah_bayar, pb.uang_diterima, pb.kembalian, pb.catatan, pb.status_bayar, pb.waktu_bayar
             FROM pembayaran pb
             JOIN transaksi t ON t.transaksi_id = pb.transaksi_id
             WHERE t.pembeli_id = :uid
             ORDER BY pb.pembayaran_id'
        );
        $ps->execute(['uid' => $uid]);
        $payRaw = $ps->fetchAll();

        $bhRaw = [];
        $mutRaw = [];
    }

    $transaksi = array_map(static fn (array $r): array => [
        'transaksi_id'      => (int) $r['transaksi_id'],
        'kode_transaksi'    => (string) $r['kode_transaksi'],
        'tanggal_transaksi' => (string) $r['tanggal_transaksi'],
        'kanal'             => (string) $r['kanal'],
        'pembeli_id'        => $r['pembeli_id'] !== null ? (int) $r['pembeli_id'] : null,
        'kasir_id'          => $r['kasir_id'] !== null ? (int) $r['kasir_id'] : null,
        'lokasi_id'         => (int) $r['lokasi_id'],
        'total_harga'       => (float) $r['total_harga'],
        'status_pembayaran' => (string) $r['status_pembayaran'],
    ], $trxRaw);

    $detailTransaksi = array_map(static fn (array $r): array => [
        'transaksi_id' => (int) $r['transaksi_id'],
        'produk_id'    => (int) $r['produk_id'],
        'jumlah'       => (int) $r['jumlah'],
        'harga_satuan' => (float) $r['harga_satuan'],
        'subtotal'     => (float) $r['subtotal'],
    ], $detRaw);

    $mutasiStok = array_map(static fn (array $r): array => [
        'mutasi_id'        => (int) $r['mutasi_id'],
        'produk_id'        => (int) $r['produk_id'],
        'lokasi_asal_id'   => $r['lokasi_asal_id'] !== null ? (int) $r['lokasi_asal_id'] : null,
        'lokasi_tujuan_id' => (int) $r['lokasi_tujuan_id'],
        'petugas_id'       => (int) $r['petugas_id'],
        'jumlah'           => (int) $r['jumlah'],
        'tanggal_mutasi'   => (string) $r['tanggal_mutasi'],
    ], $mutRaw);

    $bagiHasil = array_map(static fn (array $r): array => [
        'bagi_hasil_id'    => (int) $r['bagi_hasil_id'],
        'transaksi_id'     => (int) $r['transaksi_id'],
        'produk_id'        => (int) $r['produk_id'],
        'konsinyasi_id'    => (int) $r['konsinyasi_id'],
        'nominal_jual'     => (float) $r['nominal_jual'],
        'bagian_toko'      => (float) $r['bagian_toko'],
        'bagian_mitra'     => (float) $r['bagian_mitra'],
        'status_pencairan' => (string) $r['status_pencairan'],
        'tanggal_hitung'   => (string) $r['tanggal_hitung'],
    ], $bhRaw);

    $pembayaran = array_map(static fn (array $r): array => [
        'pembayaran_id'   => (int) $r['pembayaran_id'],
        'transaksi_id'    => (int) $r['transaksi_id'],
        'metode'          => (string) $r['metode'],
        'channel'         => $r['channel'] !== null ? (string) $r['channel'] : null,
        'nomor_referensi' => (string) $r['nomor_referensi'],
        'jumlah_bayar'    => (float) $r['jumlah_bayar'],
        'uang_diterima'   => $r['uang_diterima'] !== null ? (float) $r['uang_diterima'] : null,
        'kembalian'       => $r['kembalian'] !== null ? (float) $r['kembalian'] : null,
        'catatan'         => $r['catatan'] !== null ? (string) $r['catatan'] : null,
        'status_bayar'    => (string) $r['status_bayar'],
        'waktu_bayar'     => $r['waktu_bayar'] !== null ? (string) $r['waktu_bayar'] : null,
    ], $payRaw);

    return [
        'peran'            => $peran,
        'pengguna'         => $pengguna,
        'kategori_produk'  => $kategoriProduk,
        'lokasi_gudang'    => $lokasiGudang,
        'konsinyasi'       => $konsinyasi,
        'produk'           => $produk,
        'stok_produk'      => $stokProduk,
        'transaksi'        => $transaksi,
        'detail_transaksi' => $detailTransaksi,
        'mutasi_stok'      => $mutasiStok,
        'bagi_hasil'       => $bagiHasil,
        'pembayaran'       => $pembayaran,
    ];
}

$action = (string) ($_GET['action'] ?? 'snapshot');
$method = (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET');

try {
    $pdo = getDbConnection();
    ensurePembayaranTable($pdo);

    if ($action === 'snapshot' && $method === 'GET') {
        $user = requireApiUser();
        apiJson([
            'status'     => 'ok',
            'user'       => $user,
            'csrf_token' => csrfToken(),
            'db'         => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($method !== 'POST') {
        apiJson(['status' => 'error', 'message' => 'Method tidak diizinkan.'], 405);
    }

    requireCsrfHeader();
    $body = getJsonInput();

    if ($action === 'createTransaksi') {
        $user = requireApiUser(['ADMIN', 'KASIR', 'PEMBELI']);
        $kanal = (string) ($body['kanal'] ?? '');
        $lokasiId = (int) ($body['lokasi_id'] ?? 0);
        $pembeliId = !empty($body['pembeli_id']) ? (int) $body['pembeli_id'] : null;
        $kasirId = ($kanal === 'POS' && !empty($body['kasir_id'])) ? (int) $body['kasir_id'] : null;
        $statusBayar = (($body['status_pembayaran'] ?? '') === 'PENDING') ? 'PENDING' : 'LUNAS';
        $items = $body['items'] ?? [];

        $allowedMethods = ['QRIS', 'BANK_TRANSFER', 'EWALLET', 'COD', 'TUNAI'];
        $metodeBayar = strtoupper(trim((string) ($body['metode_pembayaran'] ?? ($kanal === 'POS' ? 'TUNAI' : 'QRIS'))));
        if (!in_array($metodeBayar, $allowedMethods, true)) {
            $metodeBayar = $kanal === 'POS' ? 'TUNAI' : 'QRIS';
        }
        $channelBayar = mb_substr(trim((string) ($body['channel_pembayaran'] ?? '')), 0, 40) ?: null;
        $catatan = mb_substr(trim((string) ($body['catatan_pembeli'] ?? '')), 0, 255) ?: null;
        $uangDiterima = isset($body['uang_diterima']) && $body['uang_diterima'] !== null && $body['uang_diterima'] !== '' ? (float) $body['uang_diterima'] : null;

        if (!in_array($kanal, ['POS', 'ONLINE'], true)) {
            apiJson(['status' => 'error', 'message' => 'Kanal transaksi tidak valid.'], 422);
        }
        if ($user['nama_peran'] === 'PEMBELI') {
            $kanal = 'ONLINE';
            $pembeliId = (int) $user['pengguna_id'];
            $kasirId = null;
        }
        if ($kanal === 'POS') {
            $kasirId = (int) $user['pengguna_id'];
        }
        if (!is_array($items) || count($items) === 0) {
            apiJson(['status' => 'error', 'message' => 'Keranjang belanja masih kosong.'], 422);
        }
        if ($metodeBayar === 'COD') {
            $statusBayar = 'PENDING';
        }

        // Gabungkan item dengan produk_id sama agar validasi stok akurat
        $mergedQty = [];
        foreach ($items as $it) {
            $pid = (int) ($it['produk_id'] ?? 0);
            $qty = filter_var($it['jumlah'] ?? null, FILTER_VALIDATE_INT);
            if ($pid <= 0 || $qty === false || $qty <= 0) {
                apiJson(['status' => 'error', 'message' => 'Jumlah produk harus bilangan bulat lebih dari 0.'], 422);
            }
            $mergedQty[$pid] = ($mergedQty[$pid] ?? 0) + $qty;
        }

        $pdo->beginTransaction();

        $locStmt = $pdo->prepare('SELECT lokasi_id, nama_lokasi FROM lokasi_gudang WHERE lokasi_id = :id');
        $locStmt->execute(['id' => $lokasiId]);
        $lokasi = $locStmt->fetch();
        if (!$lokasi) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Lokasi toko/gudang tidak valid.'], 422);
        }

        $normalized = [];
        $totalHarga = 0.0;
        $prodStmt = $pdo->prepare('SELECT produk_id, nama_produk, harga_jual, konsinyasi_id FROM produk WHERE produk_id = :id FOR UPDATE');
        $stokStmt = $pdo->prepare('SELECT jumlah_stok FROM stok_produk WHERE produk_id = :pid AND lokasi_id = :lid FOR UPDATE');

        foreach ($mergedQty as $pid => $qty) {
            $prodStmt->execute(['id' => $pid]);
            $prod = $prodStmt->fetch();
            if (!$prod) {
                $pdo->rollBack();
                apiJson(['status' => 'error', 'message' => 'Produk tidak ditemukan.'], 404);
            }
            $stokStmt->execute(['pid' => $pid, 'lid' => $lokasiId]);
            $stokRow = $stokStmt->fetch();
            $stok = $stokRow ? (int) $stokRow['jumlah_stok'] : 0;
            if ($stok < $qty) {
                $pdo->rollBack();
                apiJson(['status' => 'error', 'message' => 'Stok "' . $prod['nama_produk'] . '" di ' . $lokasi['nama_lokasi'] . ' hanya tersisa ' . $stok . '.'], 409);
            }
            $harga = (float) $prod['harga_jual'];
            $subtotal = $harga * $qty;
            $totalHarga += $subtotal;
            $normalized[] = [
                'produk_id'     => $pid,
                'konsinyasi_id' => $prod['konsinyasi_id'] !== null ? (int) $prod['konsinyasi_id'] : null,
                'jumlah'        => $qty,
                'harga_satuan'  => $harga,
                'subtotal'      => $subtotal,
            ];
        }

        if ($metodeBayar === 'TUNAI' && $uangDiterima !== null && $uangDiterima < $totalHarga) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Uang diterima kurang dari total tagihan.'], 422);
        }
        $kembalian = ($metodeBayar === 'TUNAI' && $uangDiterima !== null) ? max(0, $uangDiterima - $totalHarga) : null;

        $tempCode = 'TRX-' . date('Ymd') . '-' . bin2hex(random_bytes(3));
        $now = date('Y-m-d H:i:s');
        $trxIns = $pdo->prepare(
            'INSERT INTO transaksi (kode_transaksi, tanggal_transaksi, kanal, pembeli_id, kasir_id, lokasi_id, total_harga, status_pembayaran)
             VALUES (:kode, :tgl, :kanal, :pembeli, :kasir, :lokasi, :total, :status)'
        );
        $trxIns->execute([
            'kode'    => $tempCode,
            'tgl'     => $now,
            'kanal'   => $kanal,
            'pembeli' => $pembeliId,
            'kasir'   => $kasirId,
            'lokasi'  => $lokasiId,
            'total'   => $totalHarga,
            'status'  => $statusBayar,
        ]);
        $trxId = (int) $pdo->lastInsertId();
        $finalCode = sprintf('TRX-%s-%03d', date('Ymd'), $trxId);
        $pdo->prepare('UPDATE transaksi SET kode_transaksi = :kode WHERE transaksi_id = :id')
            ->execute(['kode' => $finalCode, 'id' => $trxId]);

        $noRef = mb_substr(trim((string) ($body['nomor_referensi'] ?? '')), 0, 60) ?: generatePaymentRef($metodeBayar, $trxId);
        $payStatus = $statusBayar === 'LUNAS' ? 'LUNAS' : 'MENUNGGU';
        $waktuBayar = $statusBayar === 'LUNAS' ? $now : null;

        $pdo->prepare(
            'INSERT INTO pembayaran (transaksi_id, metode, channel, nomor_referensi, jumlah_bayar, uang_diterima, kembalian, catatan, status_bayar, waktu_bayar)
             VALUES (:tid, :metode, :channel, :ref, :jumlah, :terima, :kembali, :catatan, :status, :waktu)'
        )->execute([
            'tid'     => $trxId,
            'metode'  => $metodeBayar,
            'channel' => $channelBayar,
            'ref'     => $noRef,
            'jumlah'  => $totalHarga,
            'terima'  => $uangDiterima,
            'kembali' => $kembalian,
            'catatan' => $catatan,
            'status'  => $payStatus,
            'waktu'   => $waktuBayar,
        ]);

        $detIns = $pdo->prepare(
            'INSERT INTO detail_transaksi (transaksi_id, produk_id, jumlah, harga_satuan, subtotal)
             VALUES (:tid, :pid, :qty, :harga, :subtotal)'
        );
        $stokUpd = $pdo->prepare('UPDATE stok_produk SET jumlah_stok = jumlah_stok - :qty WHERE produk_id = :pid AND lokasi_id = :lid');
        $sumStokStmt = $pdo->prepare('SELECT COALESCE(SUM(jumlah_stok), 0) FROM stok_produk WHERE produk_id = :pid');
        $ksStmt = $pdo->prepare('SELECT persen_komisi_toko FROM konsinyasi WHERE konsinyasi_id = :kid');
        $bhIns = $pdo->prepare(
            'INSERT INTO bagi_hasil (transaksi_id, produk_id, konsinyasi_id, nominal_jual, bagian_toko, bagian_mitra, status_pencairan, tanggal_hitung)
             VALUES (:tid, :pid, :kid, :nominal, :toko, :mitra, :status, :tgl)'
        );

        foreach ($normalized as $n) {
            $detIns->execute([
                'tid'      => $trxId,
                'pid'      => $n['produk_id'],
                'qty'      => $n['jumlah'],
                'harga'    => $n['harga_satuan'],
                'subtotal' => $n['subtotal'],
            ]);
            $stokUpd->execute([
                'qty' => $n['jumlah'],
                'pid' => $n['produk_id'],
                'lid' => $lokasiId,
            ]);
            $sumStokStmt->execute(['pid' => $n['produk_id']]);
            if ((int) $sumStokStmt->fetchColumn() <= 0) {
                $pdo->prepare("UPDATE produk SET status_produk = 'TERJUAL' WHERE produk_id = :pid")
                    ->execute(['pid' => $n['produk_id']]);
            }
            if ($n['konsinyasi_id'] !== null) {
                $ksStmt->execute(['kid' => $n['konsinyasi_id']]);
                $persen = (float) ($ksStmt->fetchColumn() ?: 20.0);
                $bagianToko = round(($n['subtotal'] * $persen) / 100);
                $bagianMitra = $n['subtotal'] - $bagianToko;
                $bhIns->execute([
                    'tid'     => $trxId,
                    'pid'     => $n['produk_id'],
                    'kid'     => $n['konsinyasi_id'],
                    'nominal' => $n['subtotal'],
                    'toko'    => $bagianToko,
                    'mitra'   => $bagianMitra,
                    'status'  => 'BELUM_CAIR',
                    'tgl'     => $now,
                ]);
            }
        }

        $pdo->commit();
        apiJson([
            'status' => 'ok',
            'result' => [
                'transaksi_id'       => $trxId,
                'kode_transaksi'     => $finalCode,
                'tanggal_transaksi'  => $now,
                'kanal'              => $kanal,
                'total_harga'        => $totalHarga,
                'status_pembayaran'  => $statusBayar,
                'metode_pembayaran'  => $metodeBayar,
                'channel_pembayaran' => $channelBayar,
                'nomor_referensi'    => $noRef,
                'uang_diterima'      => $uangDiterima,
                'kembalian'          => $kembalian,
            ],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'markTransaksiLunas') {
        $user = requireApiUser(['ADMIN', 'KASIR', 'PEMBELI']);
        $trxId = (int) ($body['transaksi_id'] ?? 0);

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('SELECT transaksi_id, kode_transaksi, pembeli_id, total_harga, status_pembayaran FROM transaksi WHERE transaksi_id = :id FOR UPDATE');
        $stmt->execute(['id' => $trxId]);
        $trx = $stmt->fetch();
        if (!$trx) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Pesanan tidak ditemukan.'], 404);
        }
        if ($user['nama_peran'] === 'PEMBELI' && (int) $trx['pembeli_id'] !== (int) $user['pengguna_id']) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Anda hanya bisa membayar pesanan milik sendiri.'], 403);
        }
        if ($trx['status_pembayaran'] !== 'PENDING') {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Pesanan ini tidak lagi berstatus menunggu pembayaran.'], 409);
        }

        $allowedMethods = ['QRIS', 'BANK_TRANSFER', 'EWALLET', 'COD', 'TUNAI'];
        $metodeBayar = strtoupper(trim((string) ($body['metode_pembayaran'] ?? 'QRIS')));
        if (!in_array($metodeBayar, $allowedMethods, true)) {
            $metodeBayar = 'QRIS';
        }
        $channelBayar = mb_substr(trim((string) ($body['channel_pembayaran'] ?? '')), 0, 40) ?: null;
        $catatan = mb_substr(trim((string) ($body['catatan_pembeli'] ?? '')), 0, 255) ?: null;
        $noRef = mb_substr(trim((string) ($body['nomor_referensi'] ?? '')), 0, 60) ?: generatePaymentRef($metodeBayar, $trxId);
        $now = date('Y-m-d H:i:s');

        $pdo->prepare("UPDATE transaksi SET status_pembayaran = 'LUNAS' WHERE transaksi_id = :id")
            ->execute(['id' => $trxId]);

        $pdo->prepare(
            "INSERT INTO pembayaran (transaksi_id, metode, channel, nomor_referensi, jumlah_bayar, catatan, status_bayar, waktu_bayar)
             VALUES (:tid, :metode, :channel, :ref, :jumlah, :catatan, 'LUNAS', :waktu)
             ON DUPLICATE KEY UPDATE
               metode = VALUES(metode),
               channel = COALESCE(VALUES(channel), channel),
               nomor_referensi = VALUES(nomor_referensi),
               catatan = COALESCE(VALUES(catatan), catatan),
               status_bayar = 'LUNAS',
               waktu_bayar = VALUES(waktu_bayar)"
        )->execute([
            'tid'     => $trxId,
            'metode'  => $metodeBayar,
            'channel' => $channelBayar,
            'ref'     => $noRef,
            'jumlah'  => (float) $trx['total_harga'],
            'catatan' => $catatan,
            'waktu'   => $now,
        ]);
        $pdo->commit();

        apiJson([
            'status' => 'ok',
            'result' => [
                'transaksi_id'       => $trxId,
                'kode_transaksi'     => (string) $trx['kode_transaksi'],
                'status_pembayaran'  => 'LUNAS',
                'metode_pembayaran'  => $metodeBayar,
                'channel_pembayaran' => $channelBayar,
                'nomor_referensi'    => $noRef,
                'waktu_bayar'        => $now,
            ],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'cancelTransaksi') {
        $user = requireApiUser(['ADMIN', 'KASIR', 'PEMBELI']);
        $trxId = (int) ($body['transaksi_id'] ?? 0);

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('SELECT transaksi_id, kode_transaksi, pembeli_id, lokasi_id, status_pembayaran FROM transaksi WHERE transaksi_id = :id FOR UPDATE');
        $stmt->execute(['id' => $trxId]);
        $trx = $stmt->fetch();
        if (!$trx) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Pesanan tidak ditemukan.'], 404);
        }
        if ($user['nama_peran'] === 'PEMBELI' && (int) $trx['pembeli_id'] !== (int) $user['pengguna_id']) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Anda hanya bisa membatalkan pesanan milik sendiri.'], 403);
        }
        if ($trx['status_pembayaran'] !== 'PENDING') {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Hanya pesanan yang belum dibayar (PENDING) yang dapat dibatalkan.'], 409);
        }

        // Kembalikan stok setiap item yang ada di detail_transaksi
        $detStmt = $pdo->prepare('SELECT produk_id, jumlah FROM detail_transaksi WHERE transaksi_id = :tid');
        $detStmt->execute(['tid' => $trxId]);
        $details = $detStmt->fetchAll();

        $restoreStok = $pdo->prepare(
            'INSERT INTO stok_produk (produk_id, lokasi_id, jumlah_stok) VALUES (:pid, :lid, :qty)
             ON DUPLICATE KEY UPDATE jumlah_stok = jumlah_stok + VALUES(jumlah_stok)'
        );
        $setAvail = $pdo->prepare("UPDATE produk SET status_produk = 'TERSEDIA' WHERE produk_id = :pid");
        foreach ($details as $d) {
            $restoreStok->execute([
                'pid' => (int) $d['produk_id'],
                'lid' => (int) $trx['lokasi_id'],
                'qty' => (int) $d['jumlah'],
            ]);
            $setAvail->execute(['pid' => (int) $d['produk_id']]);
        }

        // Hapus catatan bagi hasil yang belum dicairkan untuk pesanan batal
        $pdo->prepare("DELETE FROM bagi_hasil WHERE transaksi_id = :tid AND status_pencairan = 'BELUM_CAIR'")
            ->execute(['tid' => $trxId]);

        $pdo->prepare("UPDATE transaksi SET status_pembayaran = 'BATAL' WHERE transaksi_id = :tid")
            ->execute(['tid' => $trxId]);
        $pdo->prepare("UPDATE pembayaran SET status_bayar = 'BATAL' WHERE transaksi_id = :tid")
            ->execute(['tid' => $trxId]);

        $pdo->commit();
        apiJson([
            'status' => 'ok',
            'result' => [
                'transaksi_id'      => $trxId,
                'kode_transaksi'    => (string) $trx['kode_transaksi'],
                'status_pembayaran' => 'BATAL',
            ],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'createMutasiStok') {
        $user = requireApiUser(['ADMIN', 'GUDANG']);
        $prodId = (int) ($body['produk_id'] ?? 0);
        $asalId = !empty($body['lokasi_asal_id']) ? (int) $body['lokasi_asal_id'] : null;
        $tujuanId = (int) ($body['lokasi_tujuan_id'] ?? 0);
        $petugasId = !empty($body['petugas_id']) ? (int) $body['petugas_id'] : (int) $user['pengguna_id'];
        $qty = filter_var($body['jumlah'] ?? null, FILTER_VALIDATE_INT);

        if ($prodId <= 0 || $tujuanId <= 0 || $qty === false || $qty <= 0) {
            apiJson(['status' => 'error', 'message' => 'Produk, lokasi tujuan, dan jumlah (> 0) wajib valid.'], 422);
        }
        if ($asalId !== null && $asalId === $tujuanId) {
            apiJson(['status' => 'error', 'message' => 'Lokasi asal dan tujuan tidak boleh sama.'], 422);
        }

        $pdo->beginTransaction();
        $pChk = $pdo->prepare('SELECT 1 FROM produk WHERE produk_id = :pid FOR UPDATE');
        $pChk->execute(['pid' => $prodId]);
        if (!$pChk->fetch()) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Produk tidak ditemukan.'], 404);
        }

        $lChk = $pdo->prepare('SELECT 1 FROM lokasi_gudang WHERE lokasi_id = :lid');
        $lChk->execute(['lid' => $tujuanId]);
        if (!$lChk->fetch()) {
            $pdo->rollBack();
            apiJson(['status' => 'error', 'message' => 'Lokasi tujuan tidak ditemukan.'], 422);
        }

        if ($asalId !== null) {
            $asalStmt = $pdo->prepare('SELECT jumlah_stok FROM stok_produk WHERE produk_id = :pid AND lokasi_id = :lid FOR UPDATE');
            $asalStmt->execute(['pid' => $prodId, 'lid' => $asalId]);
            $asalRow = $asalStmt->fetch();
            $stokAsal = $asalRow ? (int) $asalRow['jumlah_stok'] : 0;
            if ($stokAsal < $qty) {
                $pdo->rollBack();
                apiJson(['status' => 'error', 'message' => "Stok di lokasi asal tidak mencukupi (tersedia: {$stokAsal})."], 409);
            }
            $pdo->prepare('UPDATE stok_produk SET jumlah_stok = jumlah_stok - :qty WHERE produk_id = :pid AND lokasi_id = :lid')
                ->execute(['qty' => $qty, 'pid' => $prodId, 'lid' => $asalId]);
        }

        $pdo->prepare(
            'INSERT INTO stok_produk (produk_id, lokasi_id, jumlah_stok) VALUES (:pid, :lid, :qty)
             ON DUPLICATE KEY UPDATE jumlah_stok = jumlah_stok + VALUES(jumlah_stok)'
        )->execute(['pid' => $prodId, 'lid' => $tujuanId, 'qty' => $qty]);

        $pdo->prepare("UPDATE produk SET status_produk = 'TERSEDIA' WHERE produk_id = :pid")
            ->execute(['pid' => $prodId]);

        $now = date('Y-m-d H:i:s');
        $pdo->prepare(
            'INSERT INTO mutasi_stok (produk_id, lokasi_asal_id, lokasi_tujuan_id, petugas_id, jumlah, tanggal_mutasi)
             VALUES (:pid, :asal, :tujuan, :petugas, :qty, :tgl)'
        )->execute([
            'pid'     => $prodId,
            'asal'    => $asalId,
            'tujuan'  => $tujuanId,
            'petugas' => $petugasId,
            'qty'     => $qty,
            'tgl'     => $now,
        ]);
        $mutasiId = (int) $pdo->lastInsertId();
        $pdo->commit();

        apiJson([
            'status' => 'ok',
            'result' => ['mutasi_id' => $mutasiId],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'addProduk') {
        $user = requireApiUser(['ADMIN', 'GUDANG']);
        $qr = strtoupper(trim((string) ($body['kode_qr'] ?? '')));
        $nama = trim((string) ($body['nama_produk'] ?? ''));
        $ukuran = trim((string) ($body['ukuran'] ?? 'All Size')) ?: 'All Size';
        $kondisi = trim((string) ($body['kondisi'] ?? 'Grade A (95%)')) ?: 'Grade A (95%)';
        $harga = (float) ($body['harga_jual'] ?? -1);
        $kategoriId = (int) ($body['kategori_id'] ?? 0);
        $konsinyasiId = !empty($body['konsinyasi_id']) ? (int) $body['konsinyasi_id'] : null;
        $lokasiId = (int) ($body['lokasi_id'] ?? 0);
        $stok = filter_var($body['jumlah_stok'] ?? null, FILTER_VALIDATE_INT);
        $petugasId = !empty($body['petugas_id']) ? (int) $body['petugas_id'] : (int) $user['pengguna_id'];

        if ($qr === '' || $nama === '' || $harga < 0 || $stok === false || $stok <= 0 || $kategoriId <= 0 || $lokasiId <= 0) {
            apiJson(['status' => 'error', 'message' => 'Data produk, harga (>= 0), kategori, lokasi, dan stok (>= 1) wajib valid.'], 422);
        }

        $dup = $pdo->prepare('SELECT 1 FROM produk WHERE UPPER(kode_qr) = :qr LIMIT 1');
        $dup->execute(['qr' => $qr]);
        if ($dup->fetch()) {
            apiJson(['status' => 'error', 'message' => "Kode QR \"{$qr}\" sudah terdaftar."], 409);
        }

        $kChk = $pdo->prepare('SELECT 1 FROM kategori_produk WHERE kategori_id = :id');
        $kChk->execute(['id' => $kategoriId]);
        $lChk = $pdo->prepare('SELECT 1 FROM lokasi_gudang WHERE lokasi_id = :id');
        $lChk->execute(['id' => $lokasiId]);
        if (!$kChk->fetch() || !$lChk->fetch()) {
            apiJson(['status' => 'error', 'message' => 'Kategori atau lokasi penyimpanan tidak valid.'], 422);
        }

        $pdo->beginTransaction();
        $pdo->prepare(
            'INSERT INTO produk (kode_qr, nama_produk, ukuran, kondisi, harga_jual, status_produk, kategori_id, konsinyasi_id)
             VALUES (:qr, :nama, :ukuran, :kondisi, :harga, :status, :kat, :kon)'
        )->execute([
            'qr'      => $qr,
            'nama'    => $nama,
            'ukuran'  => $ukuran,
            'kondisi' => $kondisi,
            'harga'   => $harga,
            'status'  => 'TERSEDIA',
            'kat'     => $kategoriId,
            'kon'     => $konsinyasiId,
        ]);
        $prodId = (int) $pdo->lastInsertId();

        $pdo->prepare('INSERT INTO stok_produk (produk_id, lokasi_id, jumlah_stok) VALUES (:pid, :lid, :qty)')
            ->execute(['pid' => $prodId, 'lid' => $lokasiId, 'qty' => $stok]);

        $pdo->prepare(
            'INSERT INTO mutasi_stok (produk_id, lokasi_asal_id, lokasi_tujuan_id, petugas_id, jumlah, tanggal_mutasi)
             VALUES (:pid, NULL, :lid, :pet, :qty, :tgl)'
        )->execute([
            'pid' => $prodId,
            'lid' => $lokasiId,
            'pet' => $petugasId,
            'qty' => $stok,
            'tgl' => date('Y-m-d H:i:s'),
        ]);
        $pdo->commit();

        apiJson([
            'status' => 'ok',
            'result' => ['produk_id' => $prodId, 'kode_qr' => $qr, 'nama_produk' => $nama],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'applyDeadStockDiscount') {
        $user = requireApiUser(['ADMIN', 'GUDANG']);
        $prodId = (int) ($body['produk_id'] ?? 0);
        $percent = (float) ($body['percent'] ?? 15);
        if ($percent <= 0 || $percent >= 100) {
            apiJson(['status' => 'error', 'message' => 'Persentase diskon harus di antara 1% sampai 99%.'], 422);
        }
        $stmt = $pdo->prepare('SELECT produk_id, nama_produk, harga_jual FROM produk WHERE produk_id = :id');
        $stmt->execute(['id' => $prodId]);
        $prod = $stmt->fetch();
        if (!$prod) {
            apiJson(['status' => 'error', 'message' => 'Produk tidak ditemukan.'], 404);
        }
        $factor = 1 - ($percent / 100);
        $newPrice = max(1000, round(((float) $prod['harga_jual'] * $factor) / 1000) * 1000);
        $pdo->prepare('UPDATE produk SET harga_jual = :harga WHERE produk_id = :id')
            ->execute(['harga' => $newPrice, 'id' => $prodId]);

        apiJson([
            'status' => 'ok',
            'result' => ['produk_id' => $prodId, 'nama_produk' => (string) $prod['nama_produk'], 'harga_jual' => $newPrice],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'addKonsinyasi') {
        $user = requireApiUser(['ADMIN']);
        $mitraId = (int) ($body['mitra_id'] ?? 0);
        $komisi = (float) ($body['persen_komisi_toko'] ?? -1);
        $tgl = trim((string) ($body['tanggal_titip'] ?? date('Y-m-d'))) ?: date('Y-m-d');
        if ($mitraId <= 0 || $komisi < 0 || $komisi > 100) {
            apiJson(['status' => 'error', 'message' => 'Mitra valid dan komisi antara 0 sampai 100 wajib diisi.'], 422);
        }
        $mChk = $pdo->prepare("SELECT 1 FROM pengguna u JOIN peran p ON p.peran_id = u.peran_id WHERE u.pengguna_id = :id AND p.nama_peran = 'MITRA_KONSINYASI'");
        $mChk->execute(['id' => $mitraId]);
        if (!$mChk->fetch()) {
            apiJson(['status' => 'error', 'message' => 'Akun yang dipilih bukan Mitra Konsinyasi.'], 422);
        }
        $pdo->prepare(
            "INSERT INTO konsinyasi (mitra_id, tanggal_titip, persen_komisi_toko, status_konsinyasi)
             VALUES (:mitra, :tgl, :komisi, 'AKTIF')"
        )->execute(['mitra' => $mitraId, 'tgl' => $tgl, 'komisi' => $komisi]);
        $kid = (int) $pdo->lastInsertId();

        apiJson([
            'status' => 'ok',
            'result' => ['konsinyasi_id' => $kid],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'cairkanBagiHasil') {
        $user = requireApiUser(['ADMIN']);
        $bhId = (int) ($body['bagi_hasil_id'] ?? 0);
        $stmt = $pdo->prepare("UPDATE bagi_hasil SET status_pencairan = 'SUDAH_CAIR' WHERE bagi_hasil_id = :id");
        $stmt->execute(['id' => $bhId]);
        apiJson([
            'status' => 'ok',
            'result' => ['bagi_hasil_id' => $bhId],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'cairkanSemuaMitra') {
        $user = requireApiUser(['ADMIN']);
        $mitraId = (int) ($body['mitra_id'] ?? 0);
        $stmt = $pdo->prepare(
            "UPDATE bagi_hasil bh
             JOIN konsinyasi k ON k.konsinyasi_id = bh.konsinyasi_id
             SET bh.status_pencairan = 'SUDAH_CAIR'
             WHERE k.mitra_id = :mid AND bh.status_pencairan = 'BELUM_CAIR'"
        );
        $stmt->execute(['mid' => $mitraId]);
        apiJson([
            'status' => 'ok',
            'result' => ['count' => $stmt->rowCount()],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    if ($action === 'updateUserRole') {
        $user = requireApiUser(['ADMIN']);
        $targetId = (int) ($body['pengguna_id'] ?? 0);
        $newPeranId = (int) ($body['peran_id'] ?? 0);
        if ($targetId <= 0 || $newPeranId <= 0) {
            apiJson(['status' => 'error', 'message' => 'Pengguna dan peran wajib valid.'], 422);
        }
        if ($targetId === (int) $user['pengguna_id'] && $newPeranId !== (int) $user['peran_id']) {
            apiJson(['status' => 'error', 'message' => 'Anda tidak dapat menurunkan peran akun Anda sendiri.'], 422);
        }
        $rChk = $pdo->prepare('SELECT nama_peran FROM peran WHERE peran_id = :id');
        $rChk->execute(['id' => $newPeranId]);
        $roleName = $rChk->fetchColumn();
        if (!$roleName) {
            apiJson(['status' => 'error', 'message' => 'Peran tidak ditemukan.'], 404);
        }
        $upd = $pdo->prepare('UPDATE pengguna SET peran_id = :pid WHERE pengguna_id = :uid');
        $upd->execute(['pid' => $newPeranId, 'uid' => $targetId]);
        if ($upd->rowCount() === 0) {
            $uChk = $pdo->prepare('SELECT 1 FROM pengguna WHERE pengguna_id = :uid');
            $uChk->execute(['uid' => $targetId]);
            if (!$uChk->fetch()) {
                apiJson(['status' => 'error', 'message' => 'Pengguna tidak ditemukan.'], 404);
            }
        }
        apiJson([
            'status' => 'ok',
            'result' => ['pengguna_id' => $targetId, 'peran_id' => $newPeranId, 'nama_peran' => (string) $roleName],
            'db'     => fetchSnapshot($pdo, $user),
        ]);
    }

    apiJson(['status' => 'error', 'message' => 'Aksi tidak dikenali.'], 400);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[ThriftHub db_api] ' . $e->getMessage());
    apiJson(['status' => 'error', 'message' => 'Terjadi gangguan pada server database. Silakan coba lagi.'], 500);
}

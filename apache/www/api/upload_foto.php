<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/security.php';
require_once __DIR__ . '/../includes/garage_s3.php';

startSecureSession();
header('Content-Type: application/json; charset=utf-8');

function ufJson(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function ensureProdukFotoColumn(PDO $pdo): void
{
    $stmt = $pdo->query("SHOW COLUMNS FROM produk LIKE 'foto_url'");
    if (!$stmt->fetch()) {
        $pdo->exec("ALTER TABLE produk ADD COLUMN foto_url VARCHAR(255) NULL DEFAULT NULL AFTER konsinyasi_id");
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    ufJson(['status' => 'error', 'message' => 'Method tidak diizinkan.'], 405);
}

if (empty($_SESSION['user'])) {
    ufJson(['status' => 'error', 'message' => 'Silakan login terlebih dahulu.'], 401);
}
$user = $_SESSION['user'];
if (!in_array($user['nama_peran'], ['ADMIN', 'GUDANG'], true)) {
    ufJson(['status' => 'error', 'message' => 'Hanya Admin atau Gudang yang dapat mengunggah foto produk.'], 403);
}

$csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
if (!verifyCsrfToken(is_string($csrf) ? $csrf : null)) {
    ufJson(['status' => 'error', 'message' => 'Token keamanan tidak valid. Muat ulang halaman.'], 403);
}

if (!garageIsConfigured()) {
    ufJson(['status' => 'error', 'message' => 'Penyimpanan Garage S3 belum dikonfigurasi di server.'], 500);
}

$produkId = (int) ($_POST['produk_id'] ?? 0);
if ($produkId <= 0) {
    ufJson(['status' => 'error', 'message' => 'Produk tujuan wajib dipilih.'], 422);
}

if (!isset($_FILES['foto']) || !is_array($_FILES['foto'])) {
    ufJson(['status' => 'error', 'message' => 'File foto belum dipilih.'], 422);
}

$file = $_FILES['foto'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    ufJson(['status' => 'error', 'message' => 'Gagal menerima file foto. Coba lagi.'], 422);
}

$maxBytes = 5 * 1024 * 1024; // 5 MB
if ((int) $file['size'] <= 0 || (int) $file['size'] > $maxBytes) {
    ufJson(['status' => 'error', 'message' => 'Ukuran foto maksimal 5 MB.'], 422);
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = (string) $finfo->file((string) $file['tmp_name']);
$allowed = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
];
if (!isset($allowed[$mime])) {
    ufJson(['status' => 'error', 'message' => 'Format foto harus JPG, PNG, atau WEBP.'], 422);
}

$binary = file_get_contents((string) $file['tmp_name']);
if ($binary === false) {
    ufJson(['status' => 'error', 'message' => 'Tidak dapat membaca file foto.'], 500);
}

try {
    $pdo = getDbConnection();
    ensureProdukFotoColumn($pdo);

    $stmt = $pdo->prepare('SELECT produk_id, kode_qr, nama_produk FROM produk WHERE produk_id = :id LIMIT 1');
    $stmt->execute(['id' => $produkId]);
    $produk = $stmt->fetch();
    if (!$produk) {
        ufJson(['status' => 'error', 'message' => 'Produk tidak ditemukan.'], 404);
    }

    $slug = strtolower(preg_replace('/[^a-zA-Z0-9-]/', '', (string) $produk['kode_qr']) ?: ('produk-' . $produkId));
    $ext = $allowed[$mime];
    $version = time();
    $objectKey = "products/{$slug}-{$version}.{$ext}";

    $put = garagePutObject($objectKey, $binary, $mime);
    if (!$put['ok']) {
        error_log('[ThriftHub upload_foto] ' . $put['error'] . ' body=' . substr($put['body'], 0, 200));
        ufJson(['status' => 'error', 'message' => 'Gagal menyimpan foto ke Garage S3. Pastikan layanan penyimpanan aktif.'], 502);
    }

    $fotoUrl = 'api/foto.php?key=' . rawurlencode($objectKey);
    $pdo->prepare('UPDATE produk SET foto_url = :url WHERE produk_id = :id')
        ->execute(['url' => $fotoUrl, 'id' => $produkId]);

    ufJson([
        'status'      => 'ok',
        'produk_id'   => $produkId,
        'kode_qr'     => (string) $produk['kode_qr'],
        'nama_produk' => (string) $produk['nama_produk'],
        'object_key'  => $objectKey,
        'foto_url'    => $fotoUrl,
        'storage'     => 'garage-s3',
        'bytes'       => strlen($binary),
    ]);
} catch (Throwable $e) {
    error_log('[ThriftHub upload_foto] ' . $e->getMessage());
    ufJson(['status' => 'error', 'message' => 'Terjadi kesalahan saat menyimpan foto produk.'], 500);
}

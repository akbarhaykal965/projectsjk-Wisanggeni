<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/garage_s3.php';

$key = trim((string) ($_GET['key'] ?? ''));

// Izinkan hanya file foto produk di prefix products/ dengan ekstensi gambar aman
if (!preg_match('#^products/[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$#i', $key)) {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Key foto tidak valid.';
    exit;
}

$res = garageGetObject($key);
if (!$res['ok']) {
    http_response_code($res['status'] === 404 ? 404 : 502);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Foto tidak ditemukan.';
    exit;
}

$ext = strtolower(pathinfo($key, PATHINFO_EXTENSION));
$mimeMap = [
    'jpg'  => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png'  => 'image/png',
    'webp' => 'image/webp',
];
$mime = $mimeMap[$ext] ?? 'application/octet-stream';

header('Content-Type: ' . $mime);
header('X-Storage-Backend: garage-s3');
header('Cache-Control: public, max-age=86400');
header('Content-Length: ' . strlen($res['body']));
echo $res['body'];

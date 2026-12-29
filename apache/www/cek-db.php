<?php
declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

try {
    $pdo = getDbConnection();
    $row = $pdo->query('SELECT NOW() AS db_time, DATABASE() AS db_name')->fetch();
    $produkCount = (int) $pdo->query('SELECT COUNT(*) FROM produk')->fetchColumn();

    echo '<h1>Koneksi ke MariaDB BERHASIL</h1>';
    echo '<p>Database: ' . htmlspecialchars((string) $row['db_name']) . '</p>';
    echo '<p>Waktu di database: ' . htmlspecialchars((string) $row['db_time']) . '</p>';
    echo '<p>Total produk ThriftHub: ' . $produkCount . '</p>';
} catch (Throwable $e) {
    http_response_code(500);
    echo '<h1>Koneksi ke MariaDB GAGAL</h1>';
    echo '<p>Error: ' . htmlspecialchars($e->getMessage()) . '</p>';
}

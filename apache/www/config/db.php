<?php
declare(strict_types=1);

/**
 * Muat variabel lingkungan dari file .env jika tersedia.
 */
function loadEnvFile(string $path): void
{
    if (!is_file($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $parts = explode('=', $trimmed, 2);
        if (count($parts) !== 2) {
            continue;
        }
        $key = trim($parts[0]);
        $value = trim($parts[1]);
        if ($key !== '' && getenv($key) === false) {
            putenv("$key=$value");
            $_ENV[$key] = $value;
        }
    }
}

loadEnvFile(dirname(__DIR__) . '/.env');

/**
 * Sinkronisasi satu kali akun login tim Wisanggeni pada database yang sudah berjalan,
 * sehingga akun lama otomatis terganti tanpa perlu reset volume Docker.
 */
function ensureTeamAccounts(PDO $pdo): void
{
    $zeinHash = '$2y$10$zEBRs8O4ax2e0hL3cwWGAeFUqEufinvnwxRM1xU//WZMEfgl1xPpa';

    try {
        if (!$pdo->query("SHOW TABLES LIKE 'pengguna'")->fetch() || !$pdo->query("SHOW TABLES LIKE 'peran'")->fetch()) {
            return;
        }

        $chk = $pdo->prepare('SELECT password_hash FROM pengguna WHERE email = :email LIMIT 1');
        $chk->execute(['email' => 'zein@thrifthub.id']);
        if ($chk->fetchColumn() === $zeinHash) {
            return;
        }

        $mitraIds = [];
        if ($pdo->query("SHOW TABLES LIKE 'konsinyasi'")->fetch()) {
            $mitraIds = array_map(
                'intval',
                $pdo->query('SELECT DISTINCT mitra_id FROM konsinyasi ORDER BY konsinyasi_id')->fetchAll(PDO::FETCH_COLUMN)
            );
        }

        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        try {
            $pdo->beginTransaction();

            $pdo->exec(
                "INSERT INTO peran (peran_id, nama_peran) VALUES
                 (1, 'ADMIN'),
                 (2, 'KASIR'),
                 (3, 'GUDANG'),
                 (4, 'MITRA_KONSINYASI'),
                 (5, 'PEMBELI')
                 ON DUPLICATE KEY UPDATE nama_peran = VALUES(nama_peran)"
            );

            $pdo->exec('DELETE FROM pengguna');

            $accounts = [
                [1, 'Zein',    'zein@thrifthub.id',    $zeinHash,                                                      '081211110001', 1],
                [2, 'Pascal',  'pascal@thrifthub.id',  '$2y$10$fyNblFN7vs083ws1ne6mNOawK2Dhqwq55Cj0dGt4cXY0K0RncIzda', '081211110002', 1],
                [3, 'Haikal',  'haikal@thrifthub.id',  '$2y$10$7WqZb6YiN/IQxR98m2TXou1cthnmyj6oaYcTFGX5dXtswjbqb/peK', '081211110003', 1],
                [4, 'Sulthan', 'sulthan@thrifthub.id', '$2y$10$DwkmBk2qgZI99B29cW4PdeFIKMprsarTSU7MacaBU/JcrnU5XituS', '081211110004', 1],
                [5, 'Vebyan',  'vebyan@thrifthub.id',  '$2y$10$Ko1OkuvbvEiebthyZUb1leD29BuAhp5Ao3yvv9JqA0EBqGgx2HFu6', '081211110005', 2],
                [6, 'Meswa',   'meswa@thrifthub.id',   '$2y$10$ZvlNLJGN7ZCEvT1JiyHpH.ULWzY3moDVEy0WVxXBGqc/mkyftC0Ku', null,           3],
                [7, 'Ludra',   'ludra@thrifthub.id',   '$2y$10$tfbtFjteG9sseYJp0kq5EukZZ7u3RDwd1k5g4ngJI54y.ybuZOBrm', '081211110007', 4],
                [8, 'Ricko',   'ricko@thrifthub.id',   '$2y$10$5THKxW9eTadSb6PjmH2ZKupVYF2tB/vtH7pvA6P1tfpGyqYHtLma.', null,           4],
            ];

            $ins = $pdo->prepare(
                'INSERT INTO pengguna (pengguna_id, nama, email, password_hash, no_hp, peran_id)
                 VALUES (:id, :nama, :email, :hash, :hp, :peran)'
            );
            foreach ($accounts as [$id, $nama, $email, $hash, $hp, $peran]) {
                $ins->execute([
                    'id'    => $id,
                    'nama'  => $nama,
                    'email' => $email,
                    'hash'  => $hash,
                    'hp'    => $hp,
                    'peran' => $peran,
                ]);
            }

            if ($pdo->query("SHOW TABLES LIKE 'konsinyasi'")->fetch()) {
                if (count($mitraIds) >= 1) {
                    $pdo->prepare('UPDATE konsinyasi SET mitra_id = CASE WHEN mitra_id = :first THEN 7 ELSE 8 END')
                        ->execute(['first' => $mitraIds[0]]);
                } else {
                    $pdo->exec('UPDATE konsinyasi SET mitra_id = 7 WHERE mitra_id NOT IN (7, 8)');
                }
            }

            if ($pdo->query("SHOW TABLES LIKE 'mutasi_stok'")->fetch()) {
                $pdo->exec('UPDATE mutasi_stok SET petugas_id = 6');
            }

            if ($pdo->query("SHOW TABLES LIKE 'transaksi'")->fetch()) {
                $pdo->exec('UPDATE transaksi SET kasir_id = 5 WHERE kasir_id IS NOT NULL');
                $pdo->exec('UPDATE transaksi SET pembeli_id = NULL WHERE pembeli_id IS NOT NULL');
            }

            $pdo->commit();
            $pdo->exec('ALTER TABLE pengguna AUTO_INCREMENT = 9');
        } catch (Throwable $inner) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $inner;
        } finally {
            $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        }
    } catch (Throwable $e) {
        error_log('[ThriftHub ensureTeamAccounts] ' . $e->getMessage());
    }
}

/**
 * Mengembalikan instance PDO yang terhubung ke database thrifthub.
 */
function getDbConnection(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST') ?: 'dbserver';
    $port = getenv('DB_PORT') ?: '3306';
    $name = getenv('DB_NAME') ?: 'thrifthub';
    $user = getenv('DB_USER') ?: 'appuser';
    $pass = getenv('DB_PASSWORD') ?: '';

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    ensureTeamAccounts($pdo);

    return $pdo;
}

<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/security.php';

startSecureSession();
header('Content-Type: application/json; charset=utf-8');

function jsonResponse(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return $_POST;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $_POST;
}

$action = (string) ($_GET['action'] ?? 'me');
$method = (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET');

try {
    if ($action === 'me') {
        $user = $_SESSION['user'] ?? null;
        jsonResponse([
            'status'        => 'ok',
            'authenticated' => is_array($user),
            'user'          => $user,
            'csrf_token'    => csrfToken(),
        ]);
    }

    if ($method !== 'POST') {
        jsonResponse(['status' => 'error', 'message' => 'Method tidak diizinkan.'], 405);
    }

    $body = readJsonBody();

    if ($action === 'login') {
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            jsonResponse(['status' => 'error', 'message' => 'Email dan password wajib diisi.'], 422);
        }

        $pdo = getDbConnection();
        $stmt = $pdo->prepare(
            'SELECT u.pengguna_id, u.nama, u.email, u.password_hash, u.no_hp, u.peran_id, p.nama_peran
             FROM pengguna u
             JOIN peran p ON p.peran_id = u.peran_id
             WHERE u.email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => $email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            jsonResponse(['status' => 'error', 'message' => 'Email atau password salah.'], 401);
        }

        session_regenerate_id(true);
        $_SESSION['user'] = [
            'pengguna_id' => (int) $user['pengguna_id'],
            'nama'        => (string) $user['nama'],
            'email'       => (string) $user['email'],
            'no_hp'       => $user['no_hp'] !== null ? (string) $user['no_hp'] : null,
            'peran_id'    => (int) $user['peran_id'],
            'nama_peran'  => (string) $user['nama_peran'],
        ];
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

        jsonResponse([
            'status'        => 'ok',
            'authenticated' => true,
            'user'          => $_SESSION['user'],
            'csrf_token'    => $_SESSION['csrf_token'],
        ]);
    }

    if ($action === 'register') {
        $nama = trim((string) ($body['nama'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $noHp = trim((string) ($body['no_hp'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if ($nama === '' || $email === '' || $password === '') {
            jsonResponse(['status' => 'error', 'message' => 'Nama, email, dan password wajib diisi.'], 422);
        }
        if (mb_strlen($nama) < 2 || mb_strlen($nama) > 100) {
            jsonResponse(['status' => 'error', 'message' => 'Nama lengkap harus antara 2 sampai 100 karakter.'], 422);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['status' => 'error', 'message' => 'Format email tidak valid.'], 422);
        }
        if (strlen($password) < 6) {
            jsonResponse(['status' => 'error', 'message' => 'Password minimal 6 karakter.'], 422);
        }

        $pdo = getDbConnection();
        $check = $pdo->prepare('SELECT 1 FROM pengguna WHERE email = :email LIMIT 1');
        $check->execute(['email' => $email]);
        if ($check->fetch()) {
            jsonResponse(['status' => 'error', 'message' => 'Email sudah terdaftar.'], 409);
        }

        $roleStmt = $pdo->prepare("SELECT peran_id, nama_peran FROM peran WHERE nama_peran = 'PEMBELI' LIMIT 1");
        $roleStmt->execute();
        $role = $roleStmt->fetch();
        if (!$role) {
            jsonResponse(['status' => 'error', 'message' => 'Peran PEMBELI belum tersedia di database.'], 500);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $ins = $pdo->prepare(
            'INSERT INTO pengguna (nama, email, password_hash, no_hp, peran_id)
             VALUES (:nama, :email, :password_hash, :no_hp, :peran_id)'
        );
        $ins->execute([
            'nama'          => $nama,
            'email'         => $email,
            'password_hash' => $hash,
            'no_hp'         => $noHp !== '' ? $noHp : null,
            'peran_id'      => (int) $role['peran_id'],
        ]);

        $newId = (int) $pdo->lastInsertId();
        session_regenerate_id(true);
        $_SESSION['user'] = [
            'pengguna_id' => $newId,
            'nama'        => $nama,
            'email'       => $email,
            'no_hp'       => $noHp !== '' ? $noHp : null,
            'peran_id'    => (int) $role['peran_id'],
            'nama_peran'  => (string) $role['nama_peran'],
        ];
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

        jsonResponse([
            'status'        => 'ok',
            'authenticated' => true,
            'user'          => $_SESSION['user'],
            'csrf_token'    => $_SESSION['csrf_token'],
        ], 201);
    }

    if ($action === 'logout') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        jsonResponse([
            'status'        => 'ok',
            'authenticated' => false,
        ]);
    }

    jsonResponse(['status' => 'error', 'message' => 'Aksi tidak dikenali.'], 400);
} catch (Throwable $e) {
    jsonResponse(['status' => 'error', 'message' => 'Terjadi kesalahan server database.'], 500);
}

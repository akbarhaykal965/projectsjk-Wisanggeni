<?php
declare(strict_types=1);

require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/includes/security.php';

startSecureSession();

if (isset($_GET['action']) && $_GET['action'] === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    header('Location: auth.php');
    exit;
}

$tab = (($_GET['mode'] ?? '') === 'register') ? 'register' : 'login';
$error = $_SESSION['flash_error'] ?? '';
unset($_SESSION['flash_error']);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $error = 'Token CSRF tidak valid. Muat ulang halaman dan coba lagi.';
    } else {
        $mode = (string) ($_POST['mode'] ?? 'login');
        $pdo = getDbConnection();

        if ($mode === 'register') {
            $tab = 'register';
            $nama = trim((string) ($_POST['nama'] ?? ''));
            $email = strtolower(trim((string) ($_POST['email'] ?? '')));
            $noHp = trim((string) ($_POST['no_hp'] ?? ''));
            $password = (string) ($_POST['password'] ?? '');

            if ($nama === '' || $email === '' || $password === '') {
                $error = 'Nama, email, dan password wajib diisi.';
            } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $error = 'Format email tidak valid.';
            } elseif (strlen($password) < 6) {
                $error = 'Password minimal 6 karakter.';
            } else {
                $cek = $pdo->prepare('SELECT 1 FROM pengguna WHERE email = :email LIMIT 1');
                $cek->execute(['email' => $email]);
                if ($cek->fetch()) {
                    $error = 'Email sudah terdaftar.';
                } else {
                    $role = $pdo->query("SELECT peran_id, nama_peran FROM peran WHERE nama_peran = 'PEMBELI' LIMIT 1")->fetch();
                    $ins = $pdo->prepare(
                        'INSERT INTO pengguna (nama, email, password_hash, no_hp, peran_id)
                         VALUES (:nama, :email, :password_hash, :no_hp, :peran_id)'
                    );
                    $ins->execute([
                        'nama'          => $nama,
                        'email'         => $email,
                        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                        'no_hp'         => $noHp !== '' ? $noHp : null,
                        'peran_id'      => (int) $role['peran_id'],
                    ]);
                    session_regenerate_id(true);
                    $_SESSION['user'] = [
                        'pengguna_id' => (int) $pdo->lastInsertId(),
                        'nama'        => $nama,
                        'email'       => $email,
                        'no_hp'       => $noHp !== '' ? $noHp : null,
                        'peran_id'    => (int) $role['peran_id'],
                        'nama_peran'  => (string) $role['nama_peran'],
                    ];
                    header('Location: index.html');
                    exit;
                }
            }
        } else {
            $tab = 'login';
            $email = trim((string) ($_POST['email'] ?? ''));
            $password = (string) ($_POST['password'] ?? '');

            if ($email === '' || $password === '') {
                $error = 'Email dan password wajib diisi.';
            } else {
                $stmt = $pdo->prepare(
                    'SELECT u.pengguna_id, u.nama, u.email, u.password_hash, u.no_hp, u.peran_id, p.nama_peran
                     FROM pengguna u
                     JOIN peran p ON p.peran_id = u.peran_id
                     WHERE u.email = :email
                     LIMIT 1'
                );
                $stmt->execute(['email' => $email]);
                $user = $stmt->fetch();

                if ($user && password_verify($password, (string) $user['password_hash'])) {
                    session_regenerate_id(true);
                    $_SESSION['user'] = [
                        'pengguna_id' => (int) $user['pengguna_id'],
                        'nama'        => (string) $user['nama'],
                        'email'       => (string) $user['email'],
                        'no_hp'       => $user['no_hp'] !== null ? (string) $user['no_hp'] : null,
                        'peran_id'    => (int) $user['peran_id'],
                        'nama_peran'  => (string) $user['nama_peran'],
                    ];
                    header('Location: index.html');
                    exit;
                }
                $error = 'Email atau password salah.';
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Login — ThriftHub</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='10' fill='%230c0c0c'/%3E%3Ctext x='32' y='44' text-anchor='middle' font-family='Impact,sans-serif' font-size='34' fill='%23f2efe9'%3ETH%3C/text%3E%3C/svg%3E" />
  <link href="https://fonts.googleapis.com/css2?family=Anton&family=JetBrains+Mono:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="css/styles.css?v=19" />
</head>
<body style="min-height: 100vh; display: grid; place-items: center; padding: 1.5rem;">
  <div class="card" style="padding: 1.75rem; width: 100%; max-width: 440px;">
    <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem;">
      <div class="brand-mark" aria-hidden="true">TH</div>
      <div>
        <h1 style="margin: 0; font-size: 1.35rem;">ThriftHub</h1>
        <p style="margin: 0; font-size: 0.85rem; opacity: 0.75;">Masuk atau daftar akun ThriftHub</p>
      </div>
    </div>

    <?php if (!empty($_SESSION['user'])): ?>
      <p>Sudah login sebagai <strong><?= e($_SESSION['user']['nama']) ?></strong> (<code><?= e($_SESSION['user']['nama_peran']) ?></code>).</p>
      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
        <a class="btn btn-primary btn-sm" href="index.html">Buka Aplikasi ThriftHub</a>
        <a class="btn btn-ghost btn-sm" href="auth.php?action=logout">Logout</a>
      </div>
    <?php else: ?>
      <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem;">
        <a class="btn btn-sm <?= $tab === 'login' ? 'btn-primary' : 'btn-outline' ?>" href="auth.php?mode=login">Login</a>
        <a class="btn btn-sm <?= $tab === 'register' ? 'btn-primary' : 'btn-outline' ?>" href="auth.php?mode=register">Daftar Akun</a>
      </div>

      <?php if ($error !== ''): ?>
        <div style="padding: 0.75rem; background: #fee2e2; color: #991b1b; border-radius: 6px; margin-bottom: 1rem; font-size: 0.9rem;">
          <?= e($error) ?>
        </div>
      <?php endif; ?>

      <form method="post" action="auth.php?mode=<?= e($tab) ?>">
        <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>" />
        <input type="hidden" name="mode" value="<?= e($tab) ?>" />

        <?php if ($tab === 'register'): ?>
          <div style="margin-bottom: 0.85rem;">
            <label for="nama">Nama Lengkap</label>
            <input id="nama" name="nama" type="text" required class="select-input" style="margin-top: 0.25rem;" />
          </div>
          <div style="margin-bottom: 0.85rem;">
            <label for="no_hp">No. HP (opsional)</label>
            <input id="no_hp" name="no_hp" type="text" class="select-input" style="margin-top: 0.25rem;" />
          </div>
        <?php endif; ?>

        <div style="margin-bottom: 0.85rem;">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" required class="select-input" style="margin-top: 0.25rem;" placeholder="zein@thrifthub.id" />
        </div>
        <div style="margin-bottom: 1.1rem;">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" required minlength="<?= $tab === 'register' ? '6' : '1' ?>" class="select-input" style="margin-top: 0.25rem;" />
        </div>
        <button type="submit" class="btn btn-primary btn-full"><?= $tab === 'register' ? 'Daftar & Masuk' : 'Masuk' ?></button>
      </form>
    <?php endif; ?>
  </div>
  <script defer src="js/bg-motion.js?v=16"></script>
</body>
</html>

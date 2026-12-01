<?php
require 'koneksi.php';

$aksi = $_GET['aksi'] ?? '';
$input = json_decode(file_get_contents('php://input'), true) ?? [];

// 1. CEK SESI LOGIN SAAT INI
if ($aksi === 'cek') {
    if (!isset($_SESSION['user'])) {
        respon(['ok' => false]);
    }
    $stmt = $pdo->prepare("SELECT id_user, username, nama_lengkap, no_telp, role, status_aktif FROM tbl_user WHERE id_user = ?");
    $stmt->execute([$_SESSION['user']['id_user']]);
    $user = $stmt->fetch();

    if (!$user || (int)$user['status_aktif'] !== 1) {
        session_destroy();
        respon(['ok' => false]);
    }
    $_SESSION['user'] = $user;
    respon(['ok' => true, 'user' => $user]);
}

// 2. LOGIN
if ($aksi === 'login') {
    $username = strtolower(trim($input['username'] ?? ''));
    $password = $input['password'] ?? '';

    $stmt = $pdo->prepare("SELECT * FROM tbl_user WHERE username = ? LIMIT 1");
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        respon(['ok' => false, 'pesan' => 'Username atau password salah.'], 401);
    }
    if ((int)$user['status_aktif'] !== 1) {
        respon(['ok' => false, 'pesan' => 'Akun belum aktif. Hubungi Admin Sarpras.'], 403);
    }

    unset($user['password']);
    $_SESSION['user'] = $user;
    respon(['ok' => true, 'user' => $user]);
}

// 3. REGISTRASI AKUN BARU KE MYSQL
if ($aksi === 'register') {
    $nama     = trim($input['nama'] ?? '');
    $username = strtolower(trim($input['username'] ?? ''));
    $telp     = trim($input['telp'] ?? '');
    $role     = $input['role'] ?? '';
    $password = $input['password'] ?? '';
    $ulangi   = $input['ulangi'] ?? '';

    $roleValid = ['pelapor', 'admin', 'teknisi', 'pimpinan'];
    if (!$nama) respon(['ok' => false, 'pesan' => 'Isi nama lengkap.'], 400);
    if (!preg_match('/^[a-z0-9_.]{4,50}$/', $username)) {
        respon(['ok' => false, 'pesan' => 'Username 4 sampai 50 karakter: huruf, angka, titik, atau garis bawah.'], 400);
    }
    if ($telp && !preg_match('/^[0-9+][0-9 -]{7,19}$/', $telp)) {
        respon(['ok' => false, 'pesan' => 'Nomor telepon tidak valid.'], 400);
    }
    if (!in_array($role, $roleValid, true)) respon(['ok' => false, 'pesan' => 'Pilih peran akun.'], 400);
    if (strlen($password) < 8) respon(['ok' => false, 'pesan' => 'Password minimal 8 karakter.'], 400);
    if ($password !== $ulangi) respon(['ok' => false, 'pesan' => 'Ulangi password belum sama.'], 400);

    // Cek username duplikat di database
    $cek = $pdo->prepare("SELECT id_user FROM tbl_user WHERE username = ?");
    $cek->execute([$username]);
    if ($cek->fetch()) {
        respon(['ok' => false, 'pesan' => 'Username sudah dipakai. Pilih yang lain.'], 409);
    }

    // Cek apakah sudah ada admin di database; jika belum ada sama sekali, admin pertama otomatis aktif
    $aktif = ($role === 'pelapor') ? 1 : 0;
    if ($role === 'admin') {
        $jmlAdmin = $pdo->query("SELECT COUNT(*) FROM tbl_user WHERE role = 'admin'")->fetchColumn();
        if ((int)$jmlAdmin === 0) $aktif = 1;
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO tbl_user (username, password, nama_lengkap, no_telp, role, status_aktif) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->execute([$username, $hash, $nama, $telp, $role, $aktif]);

    respon(['ok' => true, 'aktif' => $aktif]);
}

// 4. LOGOUT
if ($aksi === 'logout') {
    session_destroy();
    respon(['ok' => true]);
}
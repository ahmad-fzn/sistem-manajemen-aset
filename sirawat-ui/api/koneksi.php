<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

$host = 'localhost';
$db   = 'db_pemeliharaan_aset';
$user = 'root';
$pass = '';

try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$db;charset=utf8mb4",
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'pesan' => 'Koneksi database gagal: ' . $e->getMessage()]);
    exit;
}

function respon($data, $kode = 200) {
    http_response_code($kode);
    echo json_encode($data);
    exit;
}
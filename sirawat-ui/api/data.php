<?php
require 'koneksi.php';

if (!isset($_SESSION['user'])) {
    respon(['ok' => false, 'pesan' => 'Sesi habis, silakan login kembali.'], 401);
}

$tabelList = [
    'tbl_user'               => 'SELECT id_user, username, nama_lengkap, no_telp, role, status_aktif FROM tbl_user',
    'tbl_kategori_aset'      => 'SELECT * FROM tbl_kategori_aset',
    'tbl_lokasi'             => 'SELECT * FROM tbl_lokasi',
    'tbl_vendor'             => 'SELECT * FROM tbl_vendor',
    'tbl_aset'               => 'SELECT * FROM tbl_aset',
    'tbl_laporan_kerusakan'  => 'SELECT * FROM tbl_laporan_kerusakan',
    'tbl_jadwal_maintenance' => 'SELECT * FROM tbl_jadwal_maintenance',
    'tbl_pemeliharaan'       => 'SELECT * FROM tbl_pemeliharaan',
    'tbl_sparepart'          => 'SELECT * FROM tbl_sparepart',
    'tbl_detail_sparepart'   => 'SELECT * FROM tbl_detail_sparepart',
    'tbl_approval_biaya'     => 'SELECT * FROM tbl_approval_biaya',
];

$hasil = [];
foreach ($tabelList as $nama => $sql) {
    $rows = $pdo->query($sql)->fetchAll();
    // Konversi kolom numerik agar tetap bertipe number di JavaScript
    foreach ($rows as &$r) {
        foreach ($r as $k => $v) {
            if ($v !== null && preg_match('/^(id_|status_aktif|interval_hari|stok|jumlah_pakai)/', $k)) {
                $r[$k] = (int)$v;
            } elseif ($v !== null && preg_match('/^(nilai_perolehan|biaya_jasa|total_biaya|harga_satuan|subtotal_biaya)/', $k)) {
                $r[$k] = (float)$v;
            }
        }
    }
    $hasil[$nama] = $rows;
}

respon(['ok' => true, 'data' => $hasil]);
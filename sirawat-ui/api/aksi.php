<?php
require 'koneksi.php';

if (!isset($_SESSION['user'])) {
    respon(['ok' => false, 'pesan' => 'Belum login.'], 401);
}

$user = $_SESSION['user'];
$aksi = $_GET['aksi'] ?? '';
$input = json_decode(file_get_contents('php://input'), true) ?? [];
$hariIni = date('Y-m-d'); // Menggunakan tanggal real-time server

try {
    // 1. PELAPOR: KIRIM LAPORAN KERUSAKAN (+ UPLOAD FOTO)
    if ($aksi === 'lapor_kerusakan') {
        $idAset    = (int)($_POST['id_aset'] ?? 0);
        $keluhan   = trim($_POST['keluhan_kerusakan'] ?? '');
        $prioritas = $_POST['prioritas'] ?? 'sedang';

        if (!$keluhan) respon(['ok' => false, 'pesan' => 'Isi keluhan kerusakan terlebih dahulu.'], 400);

        $namaFoto = '';
        if (!empty($_FILES['foto']['name']) && $_FILES['foto']['error'] === UPLOAD_ERR_OK) {
            $ext = strtolower(pathinfo($_FILES['foto']['name'], PATHINFO_EXTENSION));
            if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp'])) {
                if (!is_dir('../uploads')) mkdir('../uploads', 0755, true);
                $namaFoto = 'bukti_' . time() . '_' . rand(100, 999) . '.' . $ext;
                move_uploaded_file($_FILES['foto']['tmp_name'], '../uploads/' . $namaFoto);
            }
        }

        // Generate nomor tiket otomatis
        $prefix = 'TKT-' . date('Ym') . '-';
        $lastId = (int)$pdo->query("SELECT COALESCE(MAX(id_laporan), 0) + 1 FROM tbl_laporan_kerusakan")->fetchColumn();
        $noTiket = $prefix . str_pad($lastId, 3, '0', STR_PAD_LEFT);

        $stmt = $pdo->prepare("INSERT INTO tbl_laporan_kerusakan (no_tiket, id_aset, id_pelapor, tgl_lapor, keluhan_kerusakan, foto_bukti, prioritas, status_tiket) VALUES (?, ?, ?, ?, ?, ?, ?, 'menunggu')");
        $stmt->execute([$noTiket, $idAset, $user['id_user'], $hariIni, $keluhan, $namaFoto, $prioritas]);

        respon(['ok' => true, 'no_tiket' => $noTiket]);
    }

    // 2. ADMIN: VERIFIKASI / TOLAK TIKET
    if ($aksi === 'verifikasi_tiket') {
        $idLaporan = (int)$input['id_laporan'];
        $status    = $input['status_tiket']; // 'diverifikasi' atau 'ditolak'

        $pdo->beginTransaction();
        $stmt = $pdo->prepare("UPDATE tbl_laporan_kerusakan SET status_tiket = ? WHERE id_laporan = ?");
        $stmt->execute([$status, $idLaporan]);

        if ($status === 'diverifikasi') {
            $idAset = $pdo->prepare("SELECT id_aset FROM tbl_laporan_kerusakan WHERE id_laporan = ?");
            $idAset->execute([$idLaporan]);
            $asetId = $idAset->fetchColumn();
            $pdo->prepare("UPDATE tbl_aset SET status = 'maintenance' WHERE id_aset = ?")->execute([$asetId]);
        }
        $pdo->commit();
        respon(['ok' => true]);
    }

    // 3. ADMIN: TAMBAH JADWAL PERAWATAN
    if ($aksi === 'tambah_jadwal') {
        $stmt = $pdo->prepare("INSERT INTO tbl_jadwal_maintenance (id_aset, id_teknisi, tgl_rencana, interval_hari, jenis_perawatan, status_jadwal, keterangan) VALUES (?, ?, ?, ?, ?, 'terjadwal', ?)");
        $stmt->execute([
            (int)$input['id_aset'],
            (int)$input['id_teknisi'],
            $input['tgl_rencana'],
            (int)$input['interval_hari'],
            trim($input['jenis_perawatan']),
            trim($input['keterangan'] ?? '')
        ]);
        respon(['ok' => true]);
    }

    // 4. ADMIN: TAMBAH ASET BARU
    if ($aksi === 'tambah_aset') {
        $kode = trim($input['kode_aset']);
        $cek = $pdo->prepare("SELECT id_aset FROM tbl_aset WHERE LOWER(kode_aset) = LOWER(?)");
        $cek->execute([$kode]);
        if ($cek->fetch()) respon(['ok' => false, 'pesan' => 'Kode aset sudah dipakai. Gunakan kode lain.'], 409);

        $stmt = $pdo->prepare("INSERT INTO tbl_aset (kode_aset, id_kategori, id_lokasi, nama_aset, merk_tipe, tgl_perolehan, nilai_perolehan, kondisi, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'baik', 'aktif')");
        $stmt->execute([
            $kode,
            (int)$input['id_kategori'],
            (int)$input['id_lokasi'],
            trim($input['nama_aset']),
            trim($input['merk_tipe'] ?? ''),
            $input['tgl_perolehan'],
            (float)($input['nilai_perolehan'] ?? 0)
        ]);
        respon(['ok' => true]);
    }

    // 5. ADMIN: AKTIFKAN / NONAKTIFKAN AKUN PENGGUNA
    if ($aksi === 'toggle_akun') {
        $idTarget = (int)$input['id_user'];
        if ($idTarget === (int)$user['id_user']) respon(['ok' => false, 'pesan' => 'Tidak bisa menonaktifkan akun sendiri.'], 400);

        $pdo->prepare("UPDATE tbl_user SET status_aktif = IF(status_aktif = 1, 0, 1) WHERE id_user = ?")->execute([$idTarget]);
        respon(['ok' => true]);
    }

    // 6. TEKNISI: JADWAL KONDISI BAIK
    if ($aksi === 'kondisi_baik') {
        $pdo->beginTransaction();
        $pdo->prepare("UPDATE tbl_jadwal_maintenance SET status_jadwal = 'selesai' WHERE id_jadwal = ?")->execute([(int)$input['id_jadwal']]);
        $pdo->prepare("UPDATE tbl_aset SET kondisi = 'baik', status = 'aktif' WHERE id_aset = ?")->execute([(int)$input['id_aset']]);
        $pdo->commit();
        respon(['ok' => true]);
    }

    // 7. TEKNISI: SIMPAN HASIL PEMERIKSAAN / REVISI ESTIMASI
    if ($aksi === 'simpan_pemeliharaan') {
        $batasApproval = 1000000;
        $biayaJasa = (float)($input['biaya_jasa'] ?? 0);
        $parts = $input['parts'] ?? []; // [{id_sparepart, jumlah}]

        // Hitung total biaya dari harga resmi di database
        $totalPart = 0;
        $detailValid = [];
        $stmtPart = $pdo->prepare("SELECT harga_satuan FROM tbl_sparepart WHERE id_sparepart = ?");
        foreach ($parts as $p) {
            $qty = (int)$p['jumlah'];
            if ($qty > 0) {
                $stmtPart->execute([(int)$p['id_sparepart']]);
                $harga = (float)$stmtPart->fetchColumn();
                $sub = $harga * $qty;
                $totalPart += $sub;
                $detailValid[] = ['id_sparepart' => (int)$p['id_sparepart'], 'jumlah' => $qty, 'subtotal' => $sub];
            }
        }

        $totalBiaya = $biayaJasa + $totalPart;
        $idPemeliharaan = !empty($input['id_pemeliharaan']) ? (int)$input['id_pemeliharaan'] : null;

        // Cek apakah pernah ditolak sebelumnya
        $pernahDitolak = false;
        if ($idPemeliharaan) {
            $cekApp = $pdo->prepare("SELECT COUNT(*) FROM tbl_approval_biaya WHERE id_pemeliharaan = ?");
            $cekApp->execute([$idPemeliharaan]);
            $pernahDitolak = (int)$cekApp->fetchColumn() > 0;
        }

        $perluApproval = ($totalBiaya > $batasApproval) || $pernahDitolak;
        $statusKerja = $perluApproval ? 'menunggu_approval' : 'proses';

        $pdo->beginTransaction();
        if ($idPemeliharaan) {
            $stmt = $pdo->prepare("UPDATE tbl_pemeliharaan SET id_vendor = ?, tgl_tindakan = ?, deskripsi_kerusakan = ?, tindakan_perbaikan = ?, biaya_jasa = ?, total_biaya = ?, status_pemeliharaan = ? WHERE id_pemeliharaan = ?");
            $stmt->execute([
                $input['id_vendor'] ?: null,
                $hariIni,
                trim($input['diagnosa']),
                trim($input['tindakan']),
                $biayaJasa,
                $totalBiaya,
                $statusKerja,
                $idPemeliharaan
            ]);
            $pdo->prepare("DELETE FROM tbl_detail_sparepart WHERE id_pemeliharaan = ?")->execute([$idPemeliharaan]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO tbl_pemeliharaan (id_aset, id_jadwal, id_laporan, id_teknisi, id_vendor, tgl_tindakan, deskripsi_kerusakan, tindakan_perbaikan, biaya_jasa, total_biaya, status_pemeliharaan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                (int)$input['id_aset'],
                $input['id_jadwal'] ?: null,
                $input['id_laporan'] ?: null,
                $user['id_user'],
                $input['id_vendor'] ?: null,
                $hariIni,
                trim($input['diagnosa']),
                trim($input['tindakan']),
                $biayaJasa,
                $totalBiaya,
                $statusKerja
            ]);
            $idPemeliharaan = (int)$pdo->lastInsertId();
        }

        // Simpan detail sparepart
        $insDetail = $pdo->prepare("INSERT INTO tbl_detail_sparepart (id_pemeliharaan, id_sparepart, jumlah_pakai, subtotal_biaya) VALUES (?, ?, ?, ?)");
        foreach ($detailValid as $d) {
            $insDetail->execute([$idPemeliharaan, $d['id_sparepart'], $d['jumlah'], $d['subtotal']]);
        }

        // Buat pengajuan approval ke pimpinan jika perlu
        if ($perluApproval) {
            $idPimpinan = $pdo->query("SELECT id_user FROM tbl_user WHERE role = 'pimpinan' AND status_aktif = 1 LIMIT 1")->fetchColumn();
            $insApp = $pdo->prepare("INSERT INTO tbl_approval_biaya (id_pemeliharaan, id_pimpinan, tgl_pengajuan, status_approval, catatan_pimpinan) VALUES (?, ?, ?, 'pending', '')");
            $insApp->execute([$idPemeliharaan, $idPimpinan ?: null, $hariIni]);
        }

        if (!empty($input['id_jadwal'])) {
            $pdo->prepare("UPDATE tbl_jadwal_maintenance SET status_jadwal = 'proses' WHERE id_jadwal = ?")->execute([(int)$input['id_jadwal']]);
        }
        $pdo->prepare("UPDATE tbl_aset SET status = 'maintenance' WHERE id_aset = ?")->execute([(int)$input['id_aset']]);

        $pdo->commit();
        respon(['ok' => true, 'menunggu' => $perluApproval]);
    }

    // 8. TEKNISI: SELESAIKAN PEKERJAAN & POTONG STOK SPAREPART
    if ($aksi === 'selesaikan_kerja') {
        $idPem = (int)$input['id_pemeliharaan'];
        $pdo->beginTransaction();

        // Cek stok terlebih dahulu
        $details = $pdo->prepare("SELECT d.id_sparepart, d.jumlah_pakai, s.stok FROM tbl_detail_sparepart d JOIN tbl_sparepart s ON d.id_sparepart = s.id_sparepart WHERE d.id_pemeliharaan = ?");
        $details->execute([$idPem]);
        $rows = $details->fetchAll();

        foreach ($rows as $r) {
            if ((int)$r['stok'] < (int)$r['jumlah_pakai']) {
                $pdo->rollBack();
                respon(['ok' => false, 'pesan' => 'Stok suku cadang tidak cukup.'], 400);
            }
        }

        // Potong stok
        $updStok = $pdo->prepare("UPDATE tbl_sparepart SET stok = stok - ? WHERE id_sparepart = ?");
        foreach ($rows as $r) {
            $updStok->execute([(int)$r['jumlah_pakai'], (int)$r['id_sparepart']]);
        }

        // Update status pemeliharaan, aset, laporan, dan jadwal
        $pdo->prepare("UPDATE tbl_pemeliharaan SET status_pemeliharaan = 'selesai' WHERE id_pemeliharaan = ?")->execute([$idPem]);

        $kerja = $pdo->prepare("SELECT id_aset, id_laporan, id_jadwal FROM tbl_pemeliharaan WHERE id_pemeliharaan = ?");
        $kerja->execute([$idPem]);
        $k = $kerja->fetch();

        $pdo->prepare("UPDATE tbl_aset SET kondisi = 'baik', status = 'aktif' WHERE id_aset = ?")->execute([$k['id_aset']]);
        if ($k['id_laporan']) {
            $pdo->prepare("UPDATE tbl_laporan_kerusakan SET status_tiket = 'selesai' WHERE id_laporan = ?")->execute([$k['id_laporan']]);
        }
        if ($k['id_jadwal']) {
            $pdo->prepare("UPDATE tbl_jadwal_maintenance SET status_jadwal = 'selesai' WHERE id_jadwal = ?")->execute([$k['id_jadwal']]);
        }

        $pdo->commit();
        respon(['ok' => true]);
    }

    // 9. PIMPINAN: SETUJUI / TOLAK ANGGARAN
    if ($aksi === 'keputusan_approval') {
        $idApp   = (int)$input['id_approval'];
        $status  = $input['status_approval']; // 'disetujui' atau 'ditolak'
        $catatan = trim($input['catatan_pimpinan'] ?? '');

        $pdo->beginTransaction();
        $stmt = $pdo->prepare("UPDATE tbl_approval_biaya SET status_approval = ?, tgl_keputusan = ?, id_pimpinan = ?, catatan_pimpinan = ? WHERE id_approval = ?");
        $stmt->execute([$status, $hariIni, $user['id_user'], $catatan, $idApp]);

        if ($status === 'disetujui') {
            $getPem = $pdo->prepare("SELECT id_pemeliharaan FROM tbl_approval_biaya WHERE id_approval = ?");
            $getPem->execute([$idApp]);
            $idPem = $getPem->fetchColumn();
            $pdo->prepare("UPDATE tbl_pemeliharaan SET status_pemeliharaan = 'proses' WHERE id_pemeliharaan = ?")->execute([$idPem]);
        }
        $pdo->commit();
        respon(['ok' => true]);
    }

} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    respon(['ok' => false, 'pesan' => 'Terjadi kesalahan server: ' . $e->getMessage()], 500);
}
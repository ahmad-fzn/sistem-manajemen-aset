-- Database : db_pemeliharaan_aset (MySQL / MariaDB - XAMPP)
-- Sistem Pengolahan Data & Penjadwalan Pemeliharaan Aset Sarana Prasarana (Kelompok 9)
-- PERHATIAN: import ini MENGHAPUS tabel lama bernama sama lalu membuatnya ulang.
-- Semua akun contoh memakai password: password123 (hash bcrypt, cek dengan password_verify)

CREATE DATABASE IF NOT EXISTS db_pemeliharaan_aset CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE db_pemeliharaan_aset;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS tbl_approval_biaya, tbl_detail_sparepart, tbl_sparepart, tbl_pemeliharaan,
  tbl_jadwal_maintenance, tbl_laporan_kerusakan, tbl_aset, tbl_vendor, tbl_lokasi, tbl_kategori_aset, tbl_user;
SET FOREIGN_KEY_CHECKS = 1;

-- ===================== STRUKTUR (11 TABEL) =====================
CREATE TABLE tbl_user (
  id_user INT(11) AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  no_telp VARCHAR(20) NULL,
  role ENUM('admin','teknisi','pimpinan','pelapor') NOT NULL,
  status_aktif TINYINT(1) DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE tbl_kategori_aset (
  id_kategori INT(11) AUTO_INCREMENT PRIMARY KEY,
  kode_kategori VARCHAR(15) NOT NULL UNIQUE,
  nama_kategori VARCHAR(100) NOT NULL,
  deskripsi TEXT NULL
) ENGINE=InnoDB;

CREATE TABLE tbl_lokasi (
  id_lokasi INT(11) AUTO_INCREMENT PRIMARY KEY,
  kode_ruangan VARCHAR(20) NOT NULL UNIQUE,
  nama_lokasi VARCHAR(100) NOT NULL,
  lantai_gedung VARCHAR(50) NOT NULL,
  penanggung_jawab VARCHAR(100) NULL
) ENGINE=InnoDB;

CREATE TABLE tbl_vendor (
  id_vendor INT(11) AUTO_INCREMENT PRIMARY KEY,
  nama_vendor VARCHAR(100) NOT NULL,
  spesialisasi VARCHAR(100) NOT NULL,
  kontak_person VARCHAR(100) NULL,
  no_telepon VARCHAR(20) NOT NULL,
  alamat TEXT NULL
) ENGINE=InnoDB;

CREATE TABLE tbl_aset (
  id_aset INT(11) AUTO_INCREMENT PRIMARY KEY,
  kode_aset VARCHAR(30) NOT NULL UNIQUE,
  id_kategori INT(11) NOT NULL,
  id_lokasi INT(11) NOT NULL,
  nama_aset VARCHAR(100) NOT NULL,
  merk_tipe VARCHAR(100) NULL,
  tgl_perolehan DATE NOT NULL,
  nilai_perolehan DECIMAL(15,2) DEFAULT 0.00,
  kondisi ENUM('baik','rusak_ringan','rusak_berat') NOT NULL DEFAULT 'baik',
  status ENUM('aktif','maintenance','nonaktif') NOT NULL DEFAULT 'aktif',
  FOREIGN KEY (id_kategori) REFERENCES tbl_kategori_aset(id_kategori) ON UPDATE CASCADE,
  FOREIGN KEY (id_lokasi) REFERENCES tbl_lokasi(id_lokasi) ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tbl_laporan_kerusakan (
  id_laporan INT(11) AUTO_INCREMENT PRIMARY KEY,
  no_tiket VARCHAR(25) NOT NULL UNIQUE,
  id_aset INT(11) NOT NULL,
  id_pelapor INT(11) NOT NULL,
  tgl_lapor DATETIME NOT NULL,
  keluhan_kerusakan TEXT NOT NULL,
  foto_bukti VARCHAR(255) NULL,
  prioritas ENUM('rendah','sedang','darurat') NOT NULL DEFAULT 'sedang',
  status_tiket ENUM('menunggu','diverifikasi','ditolak','selesai') NOT NULL DEFAULT 'menunggu',
  FOREIGN KEY (id_aset) REFERENCES tbl_aset(id_aset) ON UPDATE CASCADE,
  FOREIGN KEY (id_pelapor) REFERENCES tbl_user(id_user) ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tbl_jadwal_maintenance (
  id_jadwal INT(11) AUTO_INCREMENT PRIMARY KEY,
  id_aset INT(11) NOT NULL,
  id_teknisi INT(11) NOT NULL,
  tgl_rencana DATE NOT NULL,
  interval_hari INT(5) DEFAULT 90,
  jenis_perawatan VARCHAR(100) NOT NULL,
  status_jadwal ENUM('terjadwal','proses','selesai','batal') NOT NULL DEFAULT 'terjadwal',
  keterangan TEXT NULL,
  FOREIGN KEY (id_aset) REFERENCES tbl_aset(id_aset) ON UPDATE CASCADE,
  FOREIGN KEY (id_teknisi) REFERENCES tbl_user(id_user) ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tbl_pemeliharaan (
  id_pemeliharaan INT(11) AUTO_INCREMENT PRIMARY KEY,
  id_aset INT(11) NOT NULL,
  id_jadwal INT(11) NULL,
  id_laporan INT(11) NULL,
  id_teknisi INT(11) NOT NULL,
  id_vendor INT(11) NULL,
  tgl_tindakan DATE NOT NULL,
  deskripsi_kerusakan TEXT NOT NULL,
  tindakan_perbaikan TEXT NOT NULL,
  biaya_jasa DECIMAL(12,2) DEFAULT 0.00,
  total_biaya DECIMAL(12,2) DEFAULT 0.00,
  status_pemeliharaan ENUM('proses','menunggu_approval','selesai') NOT NULL DEFAULT 'proses',
  FOREIGN KEY (id_aset) REFERENCES tbl_aset(id_aset) ON UPDATE CASCADE,
  FOREIGN KEY (id_jadwal) REFERENCES tbl_jadwal_maintenance(id_jadwal),
  FOREIGN KEY (id_laporan) REFERENCES tbl_laporan_kerusakan(id_laporan),
  FOREIGN KEY (id_teknisi) REFERENCES tbl_user(id_user) ON UPDATE CASCADE,
  FOREIGN KEY (id_vendor) REFERENCES tbl_vendor(id_vendor)
) ENGINE=InnoDB;

CREATE TABLE tbl_sparepart (
  id_sparepart INT(11) AUTO_INCREMENT PRIMARY KEY,
  kode_sparepart VARCHAR(30) NOT NULL UNIQUE,
  nama_sparepart VARCHAR(100) NOT NULL,
  satuan VARCHAR(20) NOT NULL,
  stok INT(11) DEFAULT 0,
  harga_satuan DECIMAL(12,2) DEFAULT 0.00
) ENGINE=InnoDB;

CREATE TABLE tbl_detail_sparepart (
  id_detail INT(11) AUTO_INCREMENT PRIMARY KEY,
  id_pemeliharaan INT(11) NOT NULL,
  id_sparepart INT(11) NOT NULL,
  jumlah_pakai INT(11) NOT NULL,
  subtotal_biaya DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (id_pemeliharaan) REFERENCES tbl_pemeliharaan(id_pemeliharaan) ON DELETE CASCADE,
  FOREIGN KEY (id_sparepart) REFERENCES tbl_sparepart(id_sparepart)
) ENGINE=InnoDB;

CREATE TABLE tbl_approval_biaya (
  id_approval INT(11) AUTO_INCREMENT PRIMARY KEY,
  id_pemeliharaan INT(11) NOT NULL,
  id_pimpinan INT(11) NOT NULL,
  tgl_pengajuan DATETIME NOT NULL,
  tgl_keputusan DATETIME NULL,
  status_approval ENUM('pending','disetujui','ditolak') NOT NULL DEFAULT 'pending',
  catatan_pimpinan TEXT NULL,
  FOREIGN KEY (id_pemeliharaan) REFERENCES tbl_pemeliharaan(id_pemeliharaan) ON DELETE CASCADE,
  FOREIGN KEY (id_pimpinan) REFERENCES tbl_user(id_user) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ===================== TRIGGER OTOMATIS (tambahan sesuai alur sistem usulan) =====================
DELIMITER $$

-- Tiket diverifikasi: status aset menjadi maintenance
CREATE TRIGGER trg_tiket_verifikasi AFTER UPDATE ON tbl_laporan_kerusakan FOR EACH ROW
BEGIN
  IF NEW.status_tiket = 'diverifikasi' AND OLD.status_tiket <> 'diverifikasi' THEN
    UPDATE tbl_aset SET status = 'maintenance' WHERE id_aset = NEW.id_aset;
  END IF;
END$$

-- Subtotal dihitung otomatis; rincian dikunci setelah pemeliharaan selesai
CREATE TRIGGER trg_detail_bi BEFORE INSERT ON tbl_detail_sparepart FOR EACH ROW
BEGIN
  IF (SELECT status_approval FROM tbl_approval_biaya WHERE id_pemeliharaan = NEW.id_pemeliharaan
      ORDER BY id_approval DESC LIMIT 1) = 'disetujui' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Anggaran sudah disetujui, rincian dikunci';
  END IF;
  IF (SELECT status_pemeliharaan FROM tbl_pemeliharaan WHERE id_pemeliharaan = NEW.id_pemeliharaan) = 'selesai' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pemeliharaan sudah selesai, rincian dikunci';
  END IF;
  IF NEW.jumlah_pakai <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Jumlah pakai harus lebih dari 0';
  END IF;
  SET NEW.subtotal_biaya = NEW.jumlah_pakai * (SELECT harga_satuan FROM tbl_sparepart WHERE id_sparepart = NEW.id_sparepart);
END$$

CREATE TRIGGER trg_detail_bu BEFORE UPDATE ON tbl_detail_sparepart FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Ubah rincian dengan cara hapus lalu tambah ulang';
END$$

CREATE TRIGGER trg_detail_bd BEFORE DELETE ON tbl_detail_sparepart FOR EACH ROW
BEGIN
  IF (SELECT status_approval FROM tbl_approval_biaya WHERE id_pemeliharaan = OLD.id_pemeliharaan
      ORDER BY id_approval DESC LIMIT 1) = 'disetujui' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Anggaran sudah disetujui, rincian dikunci';
  END IF;
  IF (SELECT status_pemeliharaan FROM tbl_pemeliharaan WHERE id_pemeliharaan = OLD.id_pemeliharaan) = 'selesai' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pemeliharaan sudah selesai, rincian dikunci';
  END IF;
END$$

CREATE TRIGGER trg_detail_ai AFTER INSERT ON tbl_detail_sparepart FOR EACH ROW
BEGIN
  UPDATE tbl_pemeliharaan SET total_biaya = biaya_jasa +
    (SELECT COALESCE(SUM(subtotal_biaya),0) FROM tbl_detail_sparepart WHERE id_pemeliharaan = NEW.id_pemeliharaan)
  WHERE id_pemeliharaan = NEW.id_pemeliharaan;
END$$

CREATE TRIGGER trg_detail_ad AFTER DELETE ON tbl_detail_sparepart FOR EACH ROW
BEGIN
  UPDATE tbl_pemeliharaan SET total_biaya = biaya_jasa +
    (SELECT COALESCE(SUM(subtotal_biaya),0) FROM tbl_detail_sparepart WHERE id_pemeliharaan = OLD.id_pemeliharaan)
  WHERE id_pemeliharaan = OLD.id_pemeliharaan;
END$$

CREATE TRIGGER trg_pemeliharaan_bi BEFORE INSERT ON tbl_pemeliharaan FOR EACH ROW
BEGIN
  IF NEW.status_pemeliharaan = 'selesai' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Simpan sebagai proses dulu, lalu ubah menjadi selesai';
  END IF;
  SET NEW.total_biaya = NEW.biaya_jasa;
END$$

-- Pekerjaan dibuat: aset masuk maintenance, jadwal terkait berstatus proses
CREATE TRIGGER trg_pemeliharaan_ai AFTER INSERT ON tbl_pemeliharaan FOR EACH ROW
BEGIN
  UPDATE tbl_aset SET status = 'maintenance' WHERE id_aset = NEW.id_aset;
  UPDATE tbl_jadwal_maintenance SET status_jadwal = 'proses' WHERE id_jadwal = NEW.id_jadwal;
END$$

-- Validasi sebelum selesai: approval harus disetujui dan stok harus cukup
CREATE TRIGGER trg_pemeliharaan_bu BEFORE UPDATE ON tbl_pemeliharaan FOR EACH ROW
BEGIN
  IF OLD.status_pemeliharaan = 'selesai' AND NEW.status_pemeliharaan <> 'selesai' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pemeliharaan selesai tidak dapat dibuka kembali';
  END IF;
  IF NEW.biaya_jasa <> OLD.biaya_jasa AND (SELECT status_approval FROM tbl_approval_biaya
      WHERE id_pemeliharaan = OLD.id_pemeliharaan ORDER BY id_approval DESC LIMIT 1) = 'disetujui' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Anggaran sudah disetujui, biaya jasa dikunci';
  END IF;
  SET NEW.total_biaya = NEW.biaya_jasa +
    (SELECT COALESCE(SUM(subtotal_biaya),0) FROM tbl_detail_sparepart WHERE id_pemeliharaan = OLD.id_pemeliharaan);
  IF NEW.status_pemeliharaan = 'selesai' AND OLD.status_pemeliharaan <> 'selesai' THEN
    IF COALESCE((SELECT status_approval FROM tbl_approval_biaya WHERE id_pemeliharaan = OLD.id_pemeliharaan
                 ORDER BY id_approval DESC LIMIT 1), 'disetujui') <> 'disetujui'
       OR (OLD.status_pemeliharaan = 'menunggu_approval' AND NOT EXISTS
           (SELECT 1 FROM tbl_approval_biaya WHERE id_pemeliharaan = OLD.id_pemeliharaan)) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Anggaran belum disetujui pimpinan';
    END IF;
    IF EXISTS (SELECT 1 FROM tbl_sparepart s JOIN
        (SELECT id_sparepart, SUM(jumlah_pakai) AS j FROM tbl_detail_sparepart
         WHERE id_pemeliharaan = OLD.id_pemeliharaan GROUP BY id_sparepart) d
        ON d.id_sparepart = s.id_sparepart WHERE s.stok < d.j) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stok sparepart tidak cukup';
    END IF;
  END IF;
END$$

-- Selesai: potong stok, aset kembali baik, tiket dan jadwal ditutup
CREATE TRIGGER trg_pemeliharaan_au AFTER UPDATE ON tbl_pemeliharaan FOR EACH ROW
BEGIN
  IF NEW.status_pemeliharaan = 'selesai' AND OLD.status_pemeliharaan <> 'selesai' THEN
    UPDATE tbl_sparepart s JOIN
      (SELECT id_sparepart, SUM(jumlah_pakai) AS j FROM tbl_detail_sparepart
       WHERE id_pemeliharaan = NEW.id_pemeliharaan GROUP BY id_sparepart) d
      ON d.id_sparepart = s.id_sparepart SET s.stok = s.stok - d.j;
    UPDATE tbl_aset SET kondisi = 'baik', status = 'aktif' WHERE id_aset = NEW.id_aset;
    UPDATE tbl_laporan_kerusakan SET status_tiket = 'selesai' WHERE id_laporan = NEW.id_laporan;
    UPDATE tbl_jadwal_maintenance SET status_jadwal = 'selesai' WHERE id_jadwal = NEW.id_jadwal;
  END IF;
END$$

-- Keputusan pimpinan: disetujui membuat pekerjaan berlanjut
CREATE TRIGGER trg_approval_au AFTER UPDATE ON tbl_approval_biaya FOR EACH ROW
BEGIN
  IF NEW.status_approval = 'disetujui' AND OLD.status_approval <> 'disetujui' THEN
    UPDATE tbl_pemeliharaan SET status_pemeliharaan = 'proses'
    WHERE id_pemeliharaan = NEW.id_pemeliharaan AND status_pemeliharaan = 'menunggu_approval';
  END IF;
END$$
DELIMITER ;

-- ===================== DATA CONTOH =====================
INSERT INTO tbl_user (username,password,nama_lengkap,no_telp,role) VALUES
('admin','$2y$10$s56RVEIN5PKDwDRWdqJjYO2PogT1Ha.8Mrbc7LkqiAwqZzUg2n5Zi','Rina Kartika','081200000001','admin'),
('teknisi1','$2y$10$s56RVEIN5PKDwDRWdqJjYO2PogT1Ha.8Mrbc7LkqiAwqZzUg2n5Zi','Budi Santoso','081200000002','teknisi'),
('teknisi2','$2y$10$s56RVEIN5PKDwDRWdqJjYO2PogT1Ha.8Mrbc7LkqiAwqZzUg2n5Zi','Dedi Pratama','081200000003','teknisi'),
('pimpinan','$2y$10$s56RVEIN5PKDwDRWdqJjYO2PogT1Ha.8Mrbc7LkqiAwqZzUg2n5Zi','Hendra Wijaya','081200000004','pimpinan'),
('pelapor','$2y$10$s56RVEIN5PKDwDRWdqJjYO2PogT1Ha.8Mrbc7LkqiAwqZzUg2n5Zi','Siti Aminah','081200000005','pelapor');

INSERT INTO tbl_kategori_aset (kode_kategori,nama_kategori,deskripsi) VALUES
('ELK','Elektronik','Perangkat elektronik dan pendingin ruangan'),
('FRN','Furnitur','Meja, kursi, dan lemari'),
('KND','Kendaraan','Kendaraan operasional');

INSERT INTO tbl_lokasi (kode_ruangan,nama_lokasi,lantai_gedung,penanggung_jawab) VALUES
('R-LAB-01','Laboratorium Komputer 1','Lantai 2, Gedung A','Siti Aminah'),
('R-DSN-01','Ruang Dosen','Lantai 1, Gedung A','Agus Salim'),
('R-AUL-01','Aula Utama','Lantai 3, Gedung B','Maya Lestari'),
('A-PRK-01','Area Parkir','Lantai Dasar, Gedung B',NULL);

INSERT INTO tbl_vendor (nama_vendor,spesialisasi,kontak_person,no_telepon,alamat) VALUES
('CV Sejuk Mandiri (contoh)','AC','Pak Anton','021-0000001','Alamat contoh 1'),
('PT Jaringan Prima (contoh)','Jaringan','Ibu Dewi','021-0000002','Alamat contoh 2');

INSERT INTO tbl_aset (kode_aset,id_kategori,id_lokasi,nama_aset,merk_tipe,tgl_perolehan,nilai_perolehan,kondisi,status) VALUES
('AST-ELK-001',1,1,'AC Split 2 PK','Daikin FTC50','2023-03-14',7500000,'rusak_ringan','aktif'),
('AST-ELK-002',1,3,'Proyektor Aula','Epson EB-X51','2022-08-02',8200000,'rusak_berat','aktif'),
('AST-ELK-003',1,1,'PC Lab 07','Lenovo ThinkCentre','2024-01-20',9000000,'baik','aktif'),
('AST-FRN-001',2,2,'Lemari Arsip','Brother B-304','2021-05-11',2100000,'baik','aktif'),
('AST-KND-001',3,4,'Motor Operasional','Honda Supra X 125','2022-02-09',19500000,'baik','aktif'),
('AST-ELK-004',1,2,'AC Split 1 PK','Panasonic YN9','2023-07-01',4300000,'baik','aktif');

INSERT INTO tbl_sparepart (kode_sparepart,nama_sparepart,satuan,stok,harga_satuan) VALUES
('SP-001','Freon R32','Kg',12,185000),
('SP-002','Kapasitor AC 35uF','Pcs',8,95000),
('SP-003','Lampu Proyektor Epson','Unit',2,1450000),
('SP-004','RAM DDR4 8 GB','Pcs',3,420000),
('SP-005','Kabel LAN Cat6','Meter',150,6500),
('SP-006','Oli Mesin Motor','Liter',2,65000);

INSERT INTO tbl_laporan_kerusakan (no_tiket,id_aset,id_pelapor,tgl_lapor,keluhan_kerusakan,prioritas) VALUES
('TKT-202611-001',3,5,'2026-11-10 09:12:00','Komputer sering restart sendiri','sedang'),
('TKT-202611-002',2,5,'2026-11-24 13:40:00','Proyektor mati, lampu indikator berkedip merah','darurat'),
('TKT-202611-003',1,5,'2026-11-28 08:05:00','AC tidak dingin dan meneteskan air','sedang');

INSERT INTO tbl_jadwal_maintenance (id_aset,id_teknisi,tgl_rencana,interval_hari,jenis_perawatan,status_jadwal,keterangan) VALUES
(6,2,'2026-11-26',90,'Cuci AC dan cek freon','terjadwal',NULL),
(5,3,'2026-12-02',60,'Servis ringan dan ganti oli','terjadwal',NULL),
(3,2,'2026-12-15',180,'Pembersihan dan cek perangkat keras','terjadwal',NULL),
(4,3,'2026-10-20',365,'Cek engsel dan kunci','selesai','Kondisi baik');

-- Tiket 001: perbaikan ringan sampai selesai
UPDATE tbl_laporan_kerusakan SET status_tiket='diverifikasi' WHERE id_laporan=1;
INSERT INTO tbl_pemeliharaan (id_aset,id_laporan,id_teknisi,tgl_tindakan,deskripsi_kerusakan,tindakan_perbaikan,biaya_jasa)
VALUES (3,1,2,'2026-11-11','RAM bermasalah','Mengganti RAM',50000);
INSERT INTO tbl_detail_sparepart (id_pemeliharaan,id_sparepart,jumlah_pakai) VALUES (1,4,1);
UPDATE tbl_pemeliharaan SET status_pemeliharaan='selesai' WHERE id_pemeliharaan=1;

-- Tiket 002: biaya besar, menunggu persetujuan pimpinan
UPDATE tbl_laporan_kerusakan SET status_tiket='diverifikasi' WHERE id_laporan=2;
INSERT INTO tbl_pemeliharaan (id_aset,id_laporan,id_teknisi,tgl_tindakan,deskripsi_kerusakan,tindakan_perbaikan,biaya_jasa,status_pemeliharaan)
VALUES (2,2,2,'2026-11-25','Lampu proyektor putus','Mengganti lampu proyektor',250000,'menunggu_approval');
INSERT INTO tbl_detail_sparepart (id_pemeliharaan,id_sparepart,jumlah_pakai) VALUES (2,3,1);
INSERT INTO tbl_approval_biaya (id_pemeliharaan,id_pimpinan,tgl_pengajuan) VALUES (2,4,'2026-11-25 15:30:00');

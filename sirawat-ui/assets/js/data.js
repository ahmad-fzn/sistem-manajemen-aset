const PENGATURAN = {
  batasApproval: 1000000,
  stokMinimum: 2,
  hariIni: new Date().toISOString().slice(0, 10)
};

let db = {
  tbl_user: [], tbl_kategori_aset: [], tbl_lokasi: [], tbl_vendor: [],
  tbl_aset: [], tbl_laporan_kerusakan: [], tbl_jadwal_maintenance: [],
  tbl_pemeliharaan: [], tbl_sparepart: [], tbl_detail_sparepart: [],
  tbl_approval_biaya: []
};
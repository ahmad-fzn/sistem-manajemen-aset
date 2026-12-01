let bulan = new Date().getMonth() + 1;
let tabMaster = 'kategori';
let userLogin = null;

function gambarRingkasan() {
  gambarStat([
    [db.tbl_aset.length, 'Total aset'],
    [db.tbl_laporan_kerusakan.filter((t) => t.status_tiket === 'menunggu').length, 'Tiket menunggu verifikasi'],
    [db.tbl_jadwal_maintenance.filter(jadwalTerlambat).length, 'Jadwal perawatan terlambat'],
    [db.tbl_sparepart.filter((p) => p.stok <= PENGATURAN.stokMinimum).length, 'Suku cadang menipis'],
    [db.tbl_user.filter((u) => u.status_aktif !== 1).length, 'Akun belum aktif']
  ]);
  gambarDenah();

  const antre = db.tbl_laporan_kerusakan.filter((t) => t.status_tiket === 'menunggu');
  $('#daftarVerifikasi').innerHTML = antre.map((t) => `
    <div class="item">
      <div class="between">
        <div class="inline"><strong>${esc(t.no_tiket)}</strong>${pill(kapital(t.prioritas), PRIORITAS[t.prioritas])}</div>
        <div class="inline">
          <button class="btn btn-primary" data-tiket="${t.id_laporan}" data-aksi="diverifikasi">Verifikasi tiket</button>
          <button class="btn btn-tolak" data-tiket="${t.id_laporan}" data-aksi="ditolak">Tolak tiket</button>
        </div>
      </div>
      <p>${esc(getAset(t.id_aset)?.nama_aset || '-')}: ${esc(t.keluhan_kerusakan)}</p>
      <p class="text-mut small">Dilaporkan ${tanggal(t.tgl_lapor)}. ${t.foto_bukti ? `<a href="uploads/${esc(t.foto_bukti)}" target="_blank">Lihat foto bukti</a>` : ''}</p>
    </div>`).join('') || '<p class="text-mut">Semua tiket sudah diverifikasi.</p>';

  $('#daftarVerifikasi').querySelectorAll('[data-tiket]').forEach((tombol) => {
    tombol.onclick = async () => {
      const json = await kirimAksi('verifikasi_tiket', {
        id_laporan: Number(tombol.dataset.tiket),
        status_tiket: tombol.dataset.aksi
      });
      if (!json.ok) return notif(json.pesan);
      await muatDatabase();
      gambarRingkasan();
      gambarAset();
      notif(`Tiket berhasil ${tombol.dataset.aksi}.`);
    };
  });
}

function gambarJadwal() {
  const tahun = new Date().getFullYear();
  const hariPertama = new Date(tahun, bulan - 1, 1).getDay();
  const jumlahHari = new Date(tahun, bulan, 0).getDate();
  const namaBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const bulanBerikut = bulan === 12 ? 1 : bulan + 1;

  $('#judulKalender').textContent = `Kalender perawatan, ${namaBulan[bulan - 1]} ${tahun}`;
  $('#btnBulan').textContent = 'Lihat ' + namaBulan[bulanBerikut - 1];

  let html = '<div class="hari kosong"></div>'.repeat(hariPertama);
  for (let n = 1; n <= jumlahHari; n++) {
    const iso = `${tahun}-${String(bulan).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    const agenda = db.tbl_jadwal_maintenance.filter((j) => j.tgl_rencana === iso).map((j) => {
      const aset = esc(getAset(j.id_aset)?.nama_aset || '-');
      return `<span class="agenda ${jadwalTerlambat(j) ? 'bad' : ''}" title="${aset}">${aset}</span>`;
    }).join('');
    html += `<div class="hari ${iso === PENGATURAN.hariIni ? 'hari-ini' : ''}">${n}${agenda}</div>`;
  }
  $('#kalender').innerHTML = html;

  $('#tabelJadwal').innerHTML = [...db.tbl_jadwal_maintenance]
    .sort((a, b) => a.tgl_rencana.localeCompare(b.tgl_rencana))
    .map((j) => `<tr><td>${tanggal(j.tgl_rencana)}</td><td>${esc(getAset(j.id_aset)?.nama_aset || '-')}</td>
      <td>${esc(j.jenis_perawatan)}</td><td>${esc(getUser(j.id_teknisi)?.nama_lengkap || '-')}</td><td>${j.interval_hari} hari</td>
      <td>${jadwalTerlambat(j) ? pill('Terlambat', 'bad') : pill(kapital(j.status_jadwal), j.status_jadwal === 'selesai' ? 'ok' : '')}</td></tr>`).join('');
}

$('#btnBulan').onclick = () => { bulan = bulan === 12 ? 1 : bulan + 1; gambarJadwal(); };

$('#formJadwal').onsubmit = async (e) => {
  e.preventDefault();
  const json = await kirimAksi('tambah_jadwal', {
    id_aset: $('#jAset').value,
    id_teknisi: $('#jTeknisi').value,
    tgl_rencana: $('#jTanggal').value,
    interval_hari: $('#jInterval').value,
    jenis_perawatan: $('#jJenis').value,
    keterangan: $('#jKet').value
  });
  if (!json.ok) return notif(json.pesan);
  e.target.reset();
  await muatDatabase();
  gambarJadwal();
  gambarRingkasan();
  notif('Jadwal tersimpan ke database.');
};

function gambarAset() {
  const kata = $('#cariAset').value.toLowerCase();
  $('#tabelAset').innerHTML = db.tbl_aset
    .filter((a) => `${a.kode_aset} ${a.nama_aset} ${getLokasi(a.id_lokasi)?.nama_lokasi || ''}`.toLowerCase().includes(kata))
    .map((a) => `<tr><td><span class="tag-aset">${esc(a.kode_aset)}</span></td>
      <td><strong>${esc(a.nama_aset)}</strong><br><span class="text-mut small">${esc(a.merk_tipe)}</span></td>
      <td>${esc(getKategori(a.id_kategori)?.nama_kategori || '-')}</td><td>${esc(getLokasi(a.id_lokasi)?.nama_lokasi || '-')}</td>
      <td>${tanggal(a.tgl_perolehan)}</td><td>${rupiah(a.nilai_perolehan)}</td>
      <td>${pill(...KONDISI[a.kondisi])}</td><td>${kapital(a.status)}</td></tr>`).join('')
    || '<tr><td colspan="8" class="text-mut">Aset tidak ditemukan.</td></tr>';
}

$('#cariAset').oninput = gambarAset;

$('#formAset').onsubmit = async (e) => {
  e.preventDefault();
  const json = await kirimAksi('tambah_aset', {
    kode_aset: $('#aKode').value,
    nama_aset: $('#aNama').value,
    merk_tipe: $('#aMerk').value,
    id_kategori: $('#aKategori').value,
    id_lokasi: $('#aLokasi').value,
    tgl_perolehan: $('#aTanggal').value,
    nilai_perolehan: $('#aNilai').value
  });
  if (!json.ok) return notif(json.pesan);
  e.target.reset();
  await muatDatabase();
  gambarSemuaAdmin();
  notif('Aset tersimpan ke database.');
};

const MASTER = {
  kategori: ['Kategori aset', 'tbl_kategori_aset', { kode_kategori: 'Kode', nama_kategori: 'Nama kategori', deskripsi: 'Deskripsi' }],
  lokasi: ['Lokasi ruangan', 'tbl_lokasi', { kode_ruangan: 'Kode ruangan', nama_lokasi: 'Nama lokasi', lantai_gedung: 'Lantai dan gedung', penanggung_jawab: 'Penanggung jawab' }],
  vendor: ['Vendor', 'tbl_vendor', { nama_vendor: 'Nama vendor', spesialisasi: 'Spesialisasi', kontak_person: 'Kontak', no_telepon: 'Telepon' }],
  user: ['Pengguna', 'tbl_user', { username: 'Username', nama_lengkap: 'Nama lengkap', no_telp: 'Telepon', role: 'Role' }]
};

function kolomAkun(u) {
  const sendiri = userLogin && u.id_user === userLogin.id_user;
  return `<td>${u.status_aktif === 1 ? pill('Aktif', 'ok') : pill('Belum aktif', 'warn')}</td>
    <td>${sendiri ? '<span class="text-mut">Akun Anda</span>'
      : `<button class="btn ${u.status_aktif === 1 ? 'btn-tolak' : 'btn-primary'}" data-akun="${u.id_user}">${u.status_aktif === 1 ? 'Nonaktifkan' : 'Aktifkan'}</button>`}</td>`;
}

function gambarMaster() {
  $('#tabMaster').innerHTML = Object.entries(MASTER).map(([id, [label]]) =>
    `<button class="btn ${id === tabMaster ? 'btn-primary' : ''}" data-tab="${id}">${label}</button>`).join('');
  const [, tabel, kolom] = MASTER[tabMaster];
  const akun = tabMaster === 'user';
  $('#kepalaMaster').innerHTML = `<tr>${Object.values(kolom).map((k) => `<th>${k}</th>`).join('')}${akun ? '<th>Status akun</th><th>Aksi</th>' : ''}</tr>`;
  $('#isiMaster').innerHTML = db[tabel].map((r) =>
    `<tr>${Object.keys(kolom).map((k) => `<td>${esc(r[k] || '-')}</td>`).join('')}${akun ? kolomAkun(r) : ''}</tr>`).join('');

  $('#isiMaster').querySelectorAll('[data-akun]').forEach((b) => {
    b.onclick = async () => {
      const json = await kirimAksi('toggle_akun', { id_user: Number(b.dataset.akun) });
      if (!json.ok) return notif(json.pesan);
      await muatDatabase();
      gambarSemuaAdmin();
      notif('Status akun berhasil diperbarui.');
    };
  });
  $('#tabMaster').querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => { tabMaster = b.dataset.tab; gambarMaster(); };
  });
}

function gambarSemuaAdmin() {
  $('#jAset').innerHTML = opsiAset();
  $('#jTeknisi').innerHTML = db.tbl_user.filter((u) => u.role === 'teknisi' && u.status_aktif === 1)
    .map((u) => `<option value="${u.id_user}">${esc(u.nama_lengkap)}</option>`).join('');
  $('#aKategori').innerHTML = db.tbl_kategori_aset
    .map((k) => `<option value="${k.id_kategori}">${esc(k.nama_kategori)}</option>`).join('');
  $('#aLokasi').innerHTML = db.tbl_lokasi
    .map((l) => `<option value="${l.id_lokasi}">${esc(l.nama_lokasi)}</option>`).join('');
  gambarRingkasan();
  gambarJadwal();
  gambarAset();
  gambarMaster();
  gambarStok();
}

siapkanHalaman('admin', [
  ['ringkasan', 'Ringkasan'], ['jadwal', 'Jadwal perawatan'], ['aset', 'Data aset'],
  ['master', 'Data master'], ['stok', 'Suku cadang']
], (user) => {
  userLogin = user;
  gambarSemuaAdmin();
});
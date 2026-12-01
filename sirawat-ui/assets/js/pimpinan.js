let pengguna;

function totalSelesai(saring = () => true) {
  return db.tbl_pemeliharaan.filter((k) => k.status_pemeliharaan === 'selesai' && saring(k))
    .reduce((total, k) => total + k.total_biaya, 0);
}

const pengajuanPending = () => db.tbl_approval_biaya.filter((a) => a.status_approval === 'pending');

function gambarApproval() {
  $('#daftarApproval').innerHTML = pengajuanPending().map((p) => {
    const k = cari('tbl_pemeliharaan', 'id_pemeliharaan', p.id_pemeliharaan);
    const parts = detailDari(k.id_pemeliharaan)
      .map((d) => `${getPart(d.id_sparepart)?.nama_sparepart} x${d.jumlah_pakai}`).join(', ') || 'tidak ada';
    return `<div class="item">
      <div class="between"><div><p class="fw-semibold">${esc(getAset(k.id_aset)?.nama_aset || '-')}</p>
        <p class="text-mut small">Diajukan ${esc(getUser(k.id_teknisi)?.nama_lengkap || '-')}, ${tanggal(p.tgl_pengajuan)}</p></div>
        <span class="angka">${rupiah(k.total_biaya)}</span></div>
      <p>Diagnosa: ${esc(k.deskripsi_kerusakan)}. Tindakan: ${esc(k.tindakan_perbaikan)}.</p>
      <p class="text-mut small">Jasa ${rupiah(k.biaya_jasa)}. Suku cadang: ${esc(parts)}</p>
      <div><label class="form-label" for="catatan${p.id_approval}">Catatan pimpinan</label>
        <input class="form-control" id="catatan${p.id_approval}"></div>
      <div class="inline">
        <button class="btn btn-primary" data-approval="${p.id_approval}" data-aksi="disetujui">Setujui anggaran</button>
        <button class="btn btn-tolak" data-approval="${p.id_approval}" data-aksi="ditolak">Tolak anggaran</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-mut">Tidak ada pengajuan yang menunggu.</p>';

  $('#daftarApproval').querySelectorAll('[data-approval]').forEach((b) => {
    b.onclick = async () => {
      const idApp = Number(b.dataset.approval);
      const json = await kirimAksi('keputusan_approval', {
        id_approval: idApp,
        status_approval: b.dataset.aksi,
        catatan_pimpinan: $('#catatan' + idApp).value
      });
      if (!json.ok) return notif(json.pesan);
      await muatDatabase();
      gambarSemuaPimpinan();
      notif('Anggaran ' + b.dataset.aksi + '.');
    };
  });
}

function gambarSemuaPimpinan() {
  gambarStat([
    [`${db.tbl_aset.filter((a) => a.kondisi === 'baik').length} dari ${db.tbl_aset.length}`, 'Aset berkondisi baik'],
    [pengajuanPending().length, 'Pengajuan menunggu Anda'],
    [rupiah(totalSelesai()), 'Realisasi biaya, pekerjaan selesai'],
    [db.tbl_jadwal_maintenance.filter(jadwalTerlambat).length, 'Jadwal perawatan terlambat']
  ]);
  gambarApproval();
  gambarDenah();

  const perKategori = db.tbl_kategori_aset.map((kat) =>
    [kat.nama_kategori, totalSelesai((k) => getAset(k.id_aset)?.id_kategori === kat.id_kategori)]);
  const terbesar = Math.max(1, ...perKategori.map((x) => x[1]));
  $('#grafikBiaya').innerHTML = perKategori.map(([nama, nilai]) => `
    <div><div class="between"><span>${esc(nama)}</span><strong>${rupiah(nilai)}</strong></div>
      <div class="bar"><span style="width: ${Math.round((nilai / terbesar) * 100)}%"></span></div></div>`).join('');

  $('#tabelLaporan').innerHTML = db.tbl_pemeliharaan.map((k) => `
    <tr><td>${tanggal(k.tgl_tindakan)}</td><td>${esc(getAset(k.id_aset)?.nama_aset || '-')}</td><td>${esc(k.tindakan_perbaikan)}</td>
      <td>${esc(getUser(k.id_teknisi)?.nama_lengkap || '-')}</td><td>${pill(...statusKerja(k))}</td><td class="fw-semibold">${rupiah(k.total_biaya)}</td></tr>`).join('');
  $('#totalRealisasi').textContent = 'Total realisasi (pekerjaan selesai): ' + rupiah(totalSelesai());
}

siapkanHalaman('pimpinan', [['dashboard', 'Dashboard'], ['laporan', 'Laporan biaya']], (user) => {
  pengguna = user;
  gambarSemuaPimpinan();
});
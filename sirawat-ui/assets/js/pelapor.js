let pengguna;

function gambarInfoAset() {
  const a = getAset($('#aset').value);
  if (!a) return;
  $('#infoAset').innerHTML = `<span class="tag-aset">${esc(a.kode_aset)}</span>
    <span class="text-mut small">${esc(getLokasi(a.id_lokasi)?.nama_lokasi || '-')}</span>`;

  const aktif = db.tbl_laporan_kerusakan.find((t) =>
    t.id_aset === a.id_aset && ['menunggu', 'diverifikasi'].includes(t.status_tiket));
  $('#peringatanGanda').innerHTML = aktif
    ? pill(`Aset ini sudah punya tiket aktif ${aktif.no_tiket}. Cek dulu agar tidak ganda.`, 'warn') : '';
}

function gambarTiket() {
  const milikSaya = db.tbl_laporan_kerusakan.filter((t) => t.id_pelapor === pengguna.id_user).reverse();

  $('#daftarTiket').innerHTML = milikSaya.map((t) => {
    const kerja = db.tbl_pemeliharaan.find((k) => k.id_laporan === t.id_laporan);
    let tahap = 1;
    if (t.status_tiket === 'diverifikasi') tahap = kerja ? 3 : 2;
    if (t.status_tiket === 'selesai') tahap = 4;

    let label = kapital(t.status_tiket);
    if (kerja && kerja.status_pemeliharaan === 'menunggu_approval') label = 'Menunggu anggaran';
    const warna = { menunggu: 'warn', ditolak: 'bad', selesai: 'ok' }[t.status_tiket] || '';

    return `<div class="item">
      <div class="between"><div class="inline"><strong>${esc(t.no_tiket)}</strong>${pill(kapital(t.prioritas), PRIORITAS[t.prioritas])}</div>${pill(label, warna)}</div>
      <p>${esc(getAset(t.id_aset)?.nama_aset || '-')}: ${esc(t.keluhan_kerusakan)}</p>
      <div class="tahap">${['Dilaporkan', 'Diverifikasi', 'Dikerjakan', 'Selesai']
        .map((n, i) => `<span class="${i < tahap ? 'lewat' : ''}">${n}</span>`).join('')}</div>
      <p class="text-mut small">Dilaporkan ${tanggal(t.tgl_lapor)}. ${t.foto_bukti ? `<a href="uploads/${esc(t.foto_bukti)}" target="_blank">Lihat foto bukti</a>` : ''}</p>
    </div>`;
  }).join('') || '<p class="text-mut">Belum ada laporan. Kirim laporan pertama lewat formulir.</p>';
}

$('#aset').onchange = gambarInfoAset;

$('#formLapor').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData();
  fd.append('id_aset', $('#aset').value);
  fd.append('keluhan_kerusakan', $('#keluhan').value.trim());
  fd.append('prioritas', $('#prioritas').value);
  if ($('#foto').files[0]) fd.append('foto', $('#foto').files[0]);

  const json = await kirimAksi('lapor_kerusakan', fd, true);
  if (!json.ok) return notif(json.pesan);

  $('#keluhan').value = '';
  $('#foto').value = '';
  await muatDatabase();
  gambarInfoAset();
  gambarTiket();
  notif('Laporan terkirim dengan nomor ' + json.no_tiket + '.');
};

siapkanHalaman('pelapor', [['lapor', 'Laporan saya']], (user) => {
  pengguna = user;
  $('#aset').innerHTML = opsiAset();
  gambarInfoAset();
  gambarTiket();
});
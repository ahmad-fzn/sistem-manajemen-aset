let pengguna;
let tugasAktif = null;
let dipakai = {};

function semuaTugas() {
  const dariTiket = db.tbl_laporan_kerusakan
    .filter((t) => t.status_tiket === 'diverifikasi' && !db.tbl_pemeliharaan.some((k) => k.id_laporan === t.id_laporan))
    .map((t) => ({
      kunci: 'T' + t.id_laporan, id_aset: t.id_aset, id_laporan: t.id_laporan, id_jadwal: null,
      sumber: t.no_tiket, ket: t.keluhan_kerusakan, label: kapital(t.prioritas), warna: PRIORITAS[t.prioritas],
      urut: t.prioritas === 'darurat' ? 0 : 2
    }));
  const dariJadwal = db.tbl_jadwal_maintenance
    .filter((j) => j.status_jadwal === 'terjadwal' && j.id_teknisi === pengguna.id_user)
    .map((j) => ({
      kunci: 'J' + j.id_jadwal, id_aset: j.id_aset, id_laporan: null, id_jadwal: j.id_jadwal,
      sumber: 'Jadwal rutin', ket: `${j.jenis_perawatan}, ${tanggal(j.tgl_rencana)}`,
      label: jadwalTerlambat(j) ? 'Terlambat' : 'Terjadwal', warna: jadwalTerlambat(j) ? 'bad' : '',
      urut: jadwalTerlambat(j) ? 1 : 3
    }));
  return [...dariTiket, ...dariJadwal].sort((a, b) => a.urut - b.urut);
}

function gambarTugas() {
  const tugas = semuaTugas();
  $('#daftarTugas').innerHTML = tugas.map((t) => {
    const a = getAset(t.id_aset);
    return `<div class="item">
      <div class="between"><strong>${esc(t.sumber)}</strong>${pill(t.label, t.warna)}</div>
      <p>${esc(a?.nama_aset || '-')} (${esc(a?.kode_aset || '-')})</p>
      <p class="text-mut small">${esc(t.ket)}</p>
      <button class="btn" data-tugas="${t.kunci}">Periksa aset</button>
    </div>`;
  }).join('') || '<p class="text-mut">Tidak ada tugas terbuka.</p>';

  $('#daftarTugas').querySelectorAll('[data-tugas]').forEach((b) => {
    b.onclick = () => bukaForm(tugas.find((t) => t.kunci === b.dataset.tugas));
  });
}

function bukaForm(tugas, kerjaLama = null) {
  tugasAktif = { ...tugas, kerjaLama };
  dipakai = {};
  $('#formPeriksa').reset();
  if (kerjaLama) {
    detailDari(kerjaLama.id_pemeliharaan).forEach((d) => { dipakai[d.id_sparepart] = d.jumlah_pakai; });
    $('#diagnosa').value = kerjaLama.deskripsi_kerusakan;
    $('#tindakan').value = kerjaLama.tindakan_perbaikan;
    $('#vendor').value = kerjaLama.id_vendor || '';
    $('#jasa').value = kerjaLama.biaya_jasa;
  }
  $('#judulPeriksa').textContent = 'Hasil pemeriksaan: ' + (getAset(tugas.id_aset)?.nama_aset || '-');
  $('#sumberPeriksa').textContent = tugas.sumber;
  $('#areaKondisiBaik').hidden = !tugas.id_jadwal || Boolean(kerjaLama);
  $('#formPeriksa').hidden = false;
  gambarPart();
  $('#formPeriksa').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function tutupForm() {
  tugasAktif = null;
  $('#formPeriksa').hidden = true;
}

function hitungTotal() {
  return (Number($('#jasa').value) || 0) + Object.entries(dipakai)
    .reduce((total, [id, jumlah]) => total + (getPart(id)?.harga_satuan || 0) * jumlah, 0);
}

function gambarEstimasi() {
  const total = hitungTotal();
  const perlu = total > PENGATURAN.batasApproval;
  $('#estimasi').textContent = rupiah(total);
  $('#rute').innerHTML = perlu
    ? pill(`Di atas ${rupiah(PENGATURAN.batasApproval)}, perlu persetujuan pimpinan`, 'warn')
    : pill('Dalam batas, bisa langsung dikerjakan', 'ok');
  $('#btnSimpanKerja').textContent = perlu ? 'Ajukan ke pimpinan' : 'Mulai perbaikan';
}

function gambarPart() {
  $('#daftarPart').innerHTML = db.tbl_sparepart.map((p) => `
    <div class="between border-bottom pb-2">
      <div><p>${esc(p.nama_sparepart)}</p><p class="text-mut small">${rupiah(p.harga_satuan)}, stok ${p.stok} ${esc(p.satuan)}</p></div>
      <div class="inline flex-nowrap">
        <button type="button" class="btn" data-part="${p.id_sparepart}" data-ubah="-1">−</button>
        <strong class="text-center" style="min-width: 28px">${dipakai[p.id_sparepart] || 0}</strong>
        <button type="button" class="btn" data-part="${p.id_sparepart}" data-ubah="1">+</button>
      </div>
    </div>`).join('');

  $('#daftarPart').querySelectorAll('[data-part]').forEach((b) => {
    b.onclick = () => {
      const p = getPart(b.dataset.part);
      const baru = (dipakai[p.id_sparepart] || 0) + Number(b.dataset.ubah);
      dipakai[p.id_sparepart] = Math.max(0, Math.min(p.stok, baru));
      gambarPart();
    };
  });
  gambarEstimasi();
}

$('#jasa').oninput = gambarEstimasi;

$('#btnBaik').onclick = async () => {
  const json = await kirimAksi('kondisi_baik', {
    id_jadwal: tugasAktif.id_jadwal,
    id_aset: tugasAktif.id_aset
  });
  if (!json.ok) return notif(json.pesan);
  tutupForm();
  await muatDatabase();
  gambarSemuaTeknisi();
  notif('Jadwal selesai. Aset tercatat dalam kondisi baik.');
};

$('#formPeriksa').onsubmit = async (e) => {
  e.preventDefault();
  const partsArray = Object.entries(dipakai)
    .filter(([, jumlah]) => jumlah > 0)
    .map(([id, jumlah]) => ({ id_sparepart: Number(id), jumlah }));

  const json = await kirimAksi('simpan_pemeliharaan', {
    id_pemeliharaan: tugasAktif.kerjaLama ? tugasAktif.kerjaLama.id_pemeliharaan : null,
    id_aset: tugasAktif.id_aset,
    id_jadwal: tugasAktif.id_jadwal,
    id_laporan: tugasAktif.id_laporan,
    id_vendor: $('#vendor').value,
    diagnosa: $('#diagnosa').value,
    tindakan: $('#tindakan').value,
    biaya_jasa: $('#jasa').value,
    parts: partsArray
  });

  if (!json.ok) return notif(json.pesan);
  tutupForm();
  await muatDatabase();
  gambarSemuaTeknisi();
  notif(json.menunggu ? 'Estimasi dikirim ke pimpinan.' : 'Perbaikan dimulai.');
};

async function selesaikan(idPemeliharaan) {
  const json = await kirimAksi('selesaikan_kerja', { id_pemeliharaan: Number(idPemeliharaan) });
  if (!json.ok) return notif(json.pesan);
  await muatDatabase();
  gambarSemuaTeknisi();
  notif('Pekerjaan selesai. Stok dipotong dan kondisi aset kembali baik.');
}

function gambarKerja() {
  const milikSaya = db.tbl_pemeliharaan.filter((k) => k.id_teknisi === pengguna.id_user).reverse();
  $('#daftarKerja').innerHTML = milikSaya.map((k) => {
    const approval = approvalTerakhir(k.id_pemeliharaan);
    const ditolak = approval && approval.status_approval === 'ditolak' && k.status_pemeliharaan !== 'selesai';
    return `<div class="item">
      <div class="between"><strong>${esc(getAset(k.id_aset)?.nama_aset || '-')}</strong>${pill(...statusKerja(k))}</div>
      <p class="text-mut small">${esc(k.tindakan_perbaikan)}. Total ${rupiah(k.total_biaya)}.
        ${approval && approval.catatan_pimpinan ? 'Catatan pimpinan: ' + esc(approval.catatan_pimpinan) : ''}</p>
      ${k.status_pemeliharaan === 'proses' ? `<button class="btn btn-primary" data-selesai="${k.id_pemeliharaan}">Tandai selesai dan potong stok</button>` : ''}
      ${ditolak ? `<button class="btn" data-revisi="${k.id_pemeliharaan}">Revisi estimasi</button>` : ''}
    </div>`;
  }).join('') || '<p class="text-mut">Belum ada pekerjaan perbaikan.</p>';

  $('#daftarKerja').querySelectorAll('[data-selesai]').forEach((b) => {
    b.onclick = () => selesaikan(b.dataset.selesai);
  });
  $('#daftarKerja').querySelectorAll('[data-revisi]').forEach((b) => {
    b.onclick = () => {
      const k = cari('tbl_pemeliharaan', 'id_pemeliharaan', b.dataset.revisi);
      bukaForm({ id_aset: k.id_aset, id_laporan: k.id_laporan, id_jadwal: k.id_jadwal, sumber: 'Revisi estimasi' }, k);
    };
  });
}

function gambarSemuaTeknisi() {
  $('#vendor').innerHTML = '<option value="">Tanpa vendor</option>' + db.tbl_vendor
    .map((v) => `<option value="${v.id_vendor}">${esc(v.nama_vendor)}</option>`).join('');
  gambarTugas();
  gambarKerja();
  gambarStok();
}

siapkanHalaman('teknisi', [['tugas', 'Tugas saya'], ['stok', 'Suku cadang']], (user) => {
  pengguna = user;
  gambarSemuaTeknisi();
});
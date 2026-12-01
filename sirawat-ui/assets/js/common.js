/* =========================================================
   FUNGSI BERSAMA: API MySQL, format, sidebar, notifikasi
   ========================================================= */

async function muatDatabase() {
  const res = await fetch('api/data.php');
  const json = await res.json();
  if (!json.ok) {
    location.replace('index.html');
    return false;
  }
  db = json.data;
  return true;
}

async function kirimAksi(aksi, payload, isFormData = false) {
  const opsi = { method: 'POST' };
  if (isFormData) {
    opsi.body = payload;
  } else {
    opsi.headers = { 'Content-Type': 'application/json' };
    opsi.body = JSON.stringify(payload);
  }
  const res = await fetch('api/aksi.php?aksi=' + encodeURIComponent(aksi), opsi);
  return await res.json();
}

/* ---------- bantuan ---------- */
const $ = (selector) => document.querySelector(selector);

const esc = (teks) => String(teks ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const rupiah = (angka) => 'Rp' + Number(angka).toLocaleString('id-ID');

const tanggal = (iso) => new Date(iso + 'T00:00:00')
  .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const kapital = (teks) => teks.charAt(0).toUpperCase() + teks.slice(1).replace('_', ' ');

const pill = (teks, jenis = '') => `<span class="pill ${jenis}">${esc(teks)}</span>`;

/* ---------- pencarian data (pengganti JOIN) ---------- */
const cari = (tabel, kolom, nilai) => db[tabel].find((r) => r[kolom] === Number(nilai));
const getAset = (id) => cari('tbl_aset', 'id_aset', id);
const getUser = (id) => cari('tbl_user', 'id_user', id);
const getLokasi = (id) => cari('tbl_lokasi', 'id_lokasi', id);
const getKategori = (id) => cari('tbl_kategori_aset', 'id_kategori', id);
const getPart = (id) => cari('tbl_sparepart', 'id_sparepart', id);
const detailDari = (idPemeliharaan) => db.tbl_detail_sparepart.filter((d) => d.id_pemeliharaan === idPemeliharaan);
const approvalTerakhir = (idPemeliharaan) =>
  db.tbl_approval_biaya.filter((a) => a.id_pemeliharaan === idPemeliharaan).pop();

const KONDISI = { baik: ['Baik', 'ok'], rusak_ringan: ['Rusak ringan', 'warn'], rusak_berat: ['Rusak berat', 'bad'] };
const PRIORITAS = { rendah: '', sedang: 'warn', darurat: 'bad' };

const jadwalTerlambat = (j) => j.status_jadwal === 'terjadwal' && j.tgl_rencana < PENGATURAN.hariIni;

function statusKerja(k) {
  const approval = approvalTerakhir(k.id_pemeliharaan);
  if (k.status_pemeliharaan === 'selesai') return ['Selesai', 'ok'];
  if (approval && approval.status_approval === 'ditolak') return ['Anggaran ditolak', 'bad'];
  if (k.status_pemeliharaan === 'menunggu_approval') return ['Menunggu approval', 'warn'];
  return ['Proses', 'warn'];
}

const opsiAset = () => db.tbl_aset.map((a) =>
  `<option value="${a.id_aset}">${esc(a.kode_aset)}, ${esc(a.nama_aset)}</option>`).join('');

/* ---------- notifikasi ---------- */
let timerNotif;
function notif(pesan) {
  const kotak = $('#notif');
  if (!kotak) return;
  kotak.textContent = pesan;
  clearTimeout(timerNotif);
  timerNotif = setTimeout(() => { kotak.textContent = ''; }, 4500);
}

/* ---------- tema ---------- */
function pasangTema(tema) {
  document.documentElement.setAttribute('data-bs-theme', tema);
}
pasangTema(localStorage.getItem('sirawat_tema') || 'light');

function gantiTema() {
  const baru = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
  localStorage.setItem('sirawat_tema', baru);
  pasangTema(baru);
}

const HALAMAN_ROLE = { pelapor: 'pelapor.html', admin: 'admin.html', teknisi: 'teknisi.html', pimpinan: 'pimpinan.html' };
const NAMA_ROLE = { pelapor: 'Pelapor', admin: 'Admin Sarpras', teknisi: 'Teknisi', pimpinan: 'Pimpinan' };

async function siapkanHalaman(role, menu, gambarUlang) {
  const cekRes = await fetch('api/auth.php?aksi=cek');
  const cekJson = await cekRes.json();

  if (!cekJson.ok) { location.replace('index.html'); return; }
  const user = cekJson.user;
  if (user.role !== role) { location.replace(HALAMAN_ROLE[user.role]); return; }

  const suksesMuat = await muatDatabase();
  if (!suksesMuat) return;

  $('#sidebar').innerHTML = `
    <span class="tag-aset align-self-start">SiRawat</span>
    <div><p class="fw-semibold">${esc(user.nama_lengkap)}</p><p class="text-mut small">${NAMA_ROLE[role]}</p></div>
    <nav class="d-grid gap-1" aria-label="Menu">
      ${menu.map(([id, label]) => `<button class="btn btn-menu" data-menu="${id}">${label}</button>`).join('')}
    </nav>
    <div class="d-grid gap-1">
      <button class="btn" id="btnTema">Ganti tema</button>
      <a class="btn btn-menu" href="index.html" id="btnKeluar">Keluar</a>
    </div>`;

  $('#btnTema').onclick = gantiTema;
  $('#btnKeluar').onclick = async (e) => {
    e.preventDefault();
    await fetch('api/auth.php?aksi=logout');
    location.replace('index.html');
  };

  function buka(id) {
    document.querySelectorAll('[data-bagian]').forEach((el) => {
      el.hidden = !el.dataset.bagian.split(' ').includes(id);
    });
    document.querySelectorAll('[data-menu]').forEach((b) => b.classList.toggle('active', b.dataset.menu === id));
    $('#judulHalaman').textContent = menu.find((m) => m[0] === id)[1];
    history.replaceState(null, '', '#' + id);
  }
  document.querySelectorAll('[data-menu]').forEach((b) => { b.onclick = () => buka(b.dataset.menu); });

  const awal = location.hash.slice(1);
  buka(menu.some((m) => m[0] === awal) ? awal : menu[0][0]);
  gambarUlang(user);
  return user;
}

/* ---------- tampilan yang dipakai lebih dari satu peran ---------- */
function gambarStat(daftar) {
  $('#stat').innerHTML = daftar.map(([nilai, label]) =>
    `<div class="panel gap-0"><span class="angka">${esc(nilai)}</span><span class="text-mut small">${esc(label)}</span></div>`).join('');
}

let asetDipilih = null;
function gambarDenah() {
  if (!db.tbl_aset.length) {
    $('#denah').innerHTML = '<p class="text-mut">Belum ada data aset.</p>';
    $('#detailAset').innerHTML = '';
    return;
  }
  if (!asetDipilih || !getAset(asetDipilih)) asetDipilih = db.tbl_aset[0].id_aset;

  $('#denah').innerHTML = db.tbl_lokasi.map((l) => `
    <div class="ruang">
      <div><p class="fw-semibold">${esc(l.nama_lokasi)}</p><p class="text-mut small">${esc(l.kode_ruangan)}, ${esc(l.lantai_gedung)}</p></div>
      <div class="inline">
        ${db.tbl_aset.filter((a) => a.id_lokasi === l.id_lokasi).map((a) =>
          `<button class="unit ${KONDISI[a.kondisi][1]} ${a.id_aset === asetDipilih ? 'dipilih' : ''}" data-aset="${a.id_aset}">${esc(a.nama_aset)}</button>`).join('')}
      </div>
    </div>`).join('');

  const a = getAset(asetDipilih);
  if (a) {
    $('#detailAset').innerHTML = `
      <div class="inline"><span class="tag-aset">${esc(a.kode_aset)}</span><strong>${esc(a.nama_aset)}</strong>
        ${pill(...KONDISI[a.kondisi])} ${pill(kapital(a.status))}</div>
      <p class="text-mut small">${esc(a.merk_tipe)}, ${esc(getLokasi(a.id_lokasi)?.nama_lokasi || '-')}. Diperoleh ${tanggal(a.tgl_perolehan)} senilai ${rupiah(a.nilai_perolehan)}.</p>`;
  }

  $('#denah').querySelectorAll('[data-aset]').forEach((b) => {
    b.onclick = () => { asetDipilih = Number(b.dataset.aset); gambarDenah(); };
  });
}

function gambarStok() {
  $('#tabelStok').innerHTML = db.tbl_sparepart.map((p) => `
    <tr><td class="fw-semibold">${esc(p.kode_sparepart)}</td><td>${esc(p.nama_sparepart)}</td>
      <td>${p.stok} ${esc(p.satuan)}</td><td>${rupiah(p.harga_satuan)}</td>
      <td>${p.stok <= PENGATURAN.stokMinimum ? pill('Stok menipis', 'warn') : pill('Tersedia', 'ok')}</td></tr>`).join('');
}
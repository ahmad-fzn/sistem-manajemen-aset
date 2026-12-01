function gambarInfoRole() {
  $('#infoRole').textContent = $('#role').value === 'pelapor'
    ? 'Akun langsung aktif.'
    : 'Akun baru bisa dipakai setelah diaktifkan Admin Sarpras (Admin pertama otomatis aktif).';
}
$('#role').onchange = gambarInfoRole;
gambarInfoRole();

$('#lihat').onchange = (e) => {
  ['#password', '#ulangi'].forEach((id) => { $(id).type = e.target.checked ? 'text' : 'password'; });
};

$('#formDaftar').onsubmit = async (e) => {
  e.preventDefault();
  $('#pesanError').innerHTML = '';

  const res = await fetch('api/auth.php?aksi=register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nama: $('#nama').value.trim(),
      username: $('#username').value.trim().toLowerCase(),
      telp: $('#telp').value.trim(),
      role: $('#role').value,
      password: $('#password').value,
      ulangi: $('#ulangi').value
    })
  });
  const json = await res.json();

  if (!json.ok) {
    $('#pesanError').innerHTML = pill(json.pesan, 'bad');
    return;
  }
  location.href = 'index.html?daftar=' + (json.aktif ? 'aktif' : 'menunggu');
};
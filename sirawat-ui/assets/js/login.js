const asal = new URLSearchParams(location.search).get('daftar');
if (asal === 'aktif') $('#pesanSukses').innerHTML = pill('Akun berhasil dibuat dan aktif. Silakan masuk.', 'ok');
if (asal === 'menunggu') $('#pesanSukses').innerHTML = pill('Akun dibuat. Tunggu aktivasi dari Admin Sarpras sebelum masuk.', 'warn');

$('#formLogin').onsubmit = async (e) => {
  e.preventDefault();
  $('#pesanSukses').innerHTML = '';
  $('#pesanError').innerHTML = '';

  const res = await fetch('api/auth.php?aksi=login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: $('#username').value.trim().toLowerCase(),
      password: $('#password').value
    })
  });
  const json = await res.json();

  if (!json.ok) {
    $('#pesanError').innerHTML = pill(json.pesan, 'bad');
    return;
  }
  location.href = HALAMAN_ROLE[json.user.role];
};
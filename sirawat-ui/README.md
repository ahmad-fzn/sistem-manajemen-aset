# SiRawat: UI Sistem Pemeliharaan Aset

HTML5, CSS3, JavaScript, dan Bootstrap 5 (CSS). Belum tersambung ke PHP/MySQL.

## Cara membuka di VS Code
1. Ekstrak ZIP.
2. VS Code: **File > Open Folder**, pilih folder `sirawat-ui`.
3. Pasang ekstensi **Live Server** (Ritwick Dey).
4. Klik kanan `index.html`, pilih **Open with Live Server**.

Bisa juga klik dua kali `index.html`. Live Server lebih disarankan agar data
terbagi antarhalaman dan halaman otomatis dimuat ulang saat file disimpan.

## Registrasi akun
Buka `register.html` (tautan **Daftar di sini** di halaman login).
Pelapor langsung aktif. Admin, Teknisi, dan Pimpinan diaktifkan lewat
Admin: **Data master > Pengguna > Aktifkan**.
Akun baru hanya tersimpan di browser itu. **Reset data demo** menghapusnya.

Akun demo: `admin`, `teknisi1`, `teknisi2`, `pimpinan`, `pelapor`. Password: `password123`.

## Struktur folder
| File | Isi |
|---|---|
| `index.html` | Login |
| `register.html`, `assets/js/register.js` | Buat akun baru |
| `pelapor.html`, `admin.html`, `teknisi.html`, `pimpinan.html` | Halaman tiap peran |
| `assets/css/style.css` | Warna dan tampilan |
| `assets/js/data.js` | Data contoh dan pengaturan |
| `assets/js/common.js` | Sidebar, notifikasi, fungsi bersama |
| `assets/js/<peran>.js` | Logika tiap halaman |
| `assets/vendor/` | Bootstrap 5.3.3 (lokal) |
| `database/` | File SQL |

## Mau mengubah apa?
| Yang diubah | Tempatnya |
|---|---|
| Warna | `style.css`, bagian 1 (`--pri` = warna utama) |
| Nama aplikasi "SiRawat" | Cari di semua file: `Ctrl+Shift+F` |
| Teks, judul, kolom form | File `.html` terkait |
| Isi tabel dan kartu | File `.js` peran terkait |
| Menu sidebar | Pemanggilan `siapkanHalaman(...)` di bagian bawah file `.js` peran |
| Data contoh, batas approval, stok minimum | `data.js` |

**Penting:** data demo disimpan di browser. Setelah mengubah `data.js`, klik
**Reset data demo** di sidebar.

## Catatan
- Jika kelak memakai PHP, akun Admin pertama dibuat dari file SQL, dan server
  harus mengisi `status_aktif = 0` untuk pendaftar selain Pelapor (default kolom: 1).
- Ini UI demo. Login dan hak akses di JavaScript **tidak aman** untuk sistem asli;
  pindahkan ke PHP (session dan `password_verify`).
- Data di UI tidak tersimpan ke MySQL. Foto hanya dicatat nama filenya.
- Tanggal demo tetap 29 November 2026 (`PENGATURAN.hariIni`). Kalender hanya
  menampilkan November dan Desember 2026.
- Di Data master, kategori, lokasi, dan vendor hanya bisa dilihat. Akun pengguna bisa diaktifkan atau dinonaktifkan.
- Font diambil dari Google Fonts; tanpa internet dipakai font bawaan komputer.

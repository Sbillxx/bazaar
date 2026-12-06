# BazaarSpace (Bazar Qini Nasional) — Dokumentasi Lengkap UI/UX & Elemen Fungsional

Dokumen ini berisi rincian lengkap seluruh halaman, tab, komponen, form input, pilihan dropdown, palet warna, tombol aksi, dan aturan dinamis yang **wajib dipertahankan** saat melakukan redesign UI/UX.

---

## 1. Peran Pengguna & Alur Utama
1. **Publik / Pengunjung**: Melihat denah bazar secara real-time (mode preview) tanpa bisa booking sendiri.
2. **Tenant (Role `USER`)**: Mendapat akun dari Panitia/Admin, menghubungi panitia via japri untuk memilih tenda, lalu menggunakan dashboard untuk Check-in kehadiran, mengisi daftar produk per tenda, mengisi omset harian (Kamis–Minggu), dan mengubah profil/password.
3. **Admin / Panitia (Role `ADMIN`)**: Mengelola denah & aset (tenda/meja), mendaftarkan tenda ke akun tenant, mengelola pembayaran invoice gabungan (DP/Lunas/Refund), mengelola akun tenant, mengatur jadwal event, mengirim reminder bot Telegram, dan export LPJ (Excel/PDF).
4. **Bot Telegram Logistik**: Mengirim notifikasi otomatis ke chat/grup panitia yang sudah `/start` setiap ada stand baru DP/Lunas, perubahan nama usaha, pembatalan, serta reminder input omset harian.

---

## 2. Komponen Global

### A. Navbar / Header (`src/components/ui/Header.tsx`)
- **Logo & Brand**: `BazaarSpace` (klik kembali ke `/`).
- **Navigasi**:
  - Link `Denah Preview` (`/`)
- **Area Akun (kanan)**:
  - **Jika belum login**: Tombol `Masuk` (`/login`).
  - **Jika login sebagai Tenant (`USER`)**: Dropdown profil (`Nama Stand / Nama`, `@username • Tenant`) berisi:
    - `Pengaturan Tenant dan Omset` (`/dashboard`)
    - `Keluar` (logout)
  - **Jika login sebagai Admin (`ADMIN`)**: Dropdown profil berisi:
    - `Panel Admin` (`/admin`)
    - `Keluar` (logout)

---

## 3. Sisi Publik & Tenant

### A. Halaman Denah Preview (`/` — `src/app/page.tsx`)
1. **Header Judul**:
   - Judul: `Denah & Ketersediaan Stand Bazar`
   - Subjudul: keterangan preview real-time & arahan hubungi panitia.
2. **Search & Filter Bar (`src/components/ui/SearchFilterBar.tsx`)**:
   - **Input Cari**: text (`Cari nomor/nama booth...`)
   - **Dropdown Kategori**: `Semua Kategori` + daftar kategori unik dari data booth
   - **Dropdown Status**:
     - `Semua Status`
     - `Tersedia`
     - `Pending`
     - `Terisi`
     - `Non-aktif`
   - **Filter Rentang Harga**: input number `Min Rp` dan `Max Rp`
   - **Legenda Warna Status**:
     - Abu-abu/Putih: `Tersedia (Kosong)`
     - Kuning/Amber: `Pending`
     - Biru: `DP`
     - Hijau: `Terisi`
     - Abu gelap: `Non-aktif`
3. **Kanvas Denah Interaktif (`InteractiveCanvas`, `MiniMap`, `ZoomControls`)**:
   - Mendukung drag/pan peta, scroll zoom, tombol `+` / `-` / `Reset`, serta mini-map navigasi.
   - Real-time update via Socket.IO tanpa refresh.
4. **Modal Detail Tenda (saat klik tenda di peta)**:
   - Info: `Kategori`, `Harga Sewa`, `Ukuran (px)`, `Rotasi (°)`, `Status Pemesanan` (`Tenda Tersedia`, `Pending`, atau `Stand Sudah Terisi` + nama tenant).
   - **Aksi Bawah**:
     - Jika status `available`: tombol `Hubungi Panitia untuk Tenda [Kode]` (link Telegram dengan pesan pre-filled). Jika login sebagai `ADMIN`, tampil juga tombol `Kelola / Assign di Panel Admin` (`/admin`).
     - Jika sudah terisi/pending: tombol non-aktif `Stand Sudah Ditempati / Dalam Proses`.

### B. Halaman Login & Registrasi
1. **Login Tenant (`/login`)**:
   - Input `Username`, input `Password` (dengan toggle lihat password), tombol `Masuk`.
2. **Registrasi Tenant (`/register`)**:
   - Input `Nama Lengkap`, `Nama Stand / Usaha`, `No. HP / WhatsApp`, `Asal / Keterangan`, `Username`, `Password`, tombol `Daftar`.
3. **Login Admin (`/admin/login`)**:
   - Input `Username` & `Password` khusus admin, tombol `Masuk Admin`.

### C. Halaman Pengaturan Tenant dan Omset (`/dashboard` — `src/app/dashboard/page.tsx`)
1. **Banner Pengingat Password Sementara**: muncul jika `user.isTempPassword === true`.
2. **Card 1 — Check-in Kehadiran Bazar**:
   - **Aturan Dinamis**:
     - Jika tenant **belum memiliki** minimal 1 tenda berstatus `dp`, `lunas`, atau `confirmed`: status **Terkunci** (`Terkunci (Belum DP/Lunas)`) dengan pesan peringatan.
     - Jika sudah memiliki tenda `DP`/`Lunas` dan belum check-in: tombol `Check-in Sekarang`.
     - Jika sudah check-in: tampil badge hijau `Sudah Check-in pada [tanggal & jam]`.
3. **Card 2 — Tenda / Stand Saya**:
   - Jika kosong: info bahwa penentuan tenda diatur panitia + link ke `Denah Preview` (`/`).
   - Untuk setiap tenda milik tenant:
     - Kode stand (misal `A1`, `A6`), badge status (`Pending / Komitmen`, `Sudah DP`, `Lunas`), tipe & ukuran, harga sewa, sisa tagihan, metode bayar (`TF`/`Cash`).
     - Input text `Daftar produk yang dijual di stand ini...` + tombol `Simpan Produk` (tersimpan per tenda untuk LPJ).
4. **Card 3 — Input Omset Harian Stand**:
   - Menampilkan `Total Omset Tercatat` (akumulasi 4 hari).
   - Grid 4 hari operasional: `Hari 1 (Kamis)`, `Hari 2 (Jum'at)`, `Hari 3 (Sabtu)`, `Hari 4 (Minggu)` beserta tanggal masing-masing (jika jadwal event sudah diatur Admin).
   - **Aturan Dinamis**:
     - Sebelum tanggal hari tsb tiba: terkunci (`Belum Waktunya` + info tanggal dibuka).
     - Saat tanggal sudah masuk / terlewati & belum diisi: input number `Nominal Rp...` + tombol `Simpan`.
     - Setelah disimpan: langsung berubah menjadi **Terkunci Permanen** (`✓ Terkunci`) dan tidak dapat diubah lagi oleh tenant.
5. **Card 4 — Pengaturan Akun & Password (`#akun`)**:
   - Input `Nama Pemilik`, `Nama Stand / Usaha` (perubahan pada akun yg sudah DP/Lunas otomatis mengirim notif update nama ke Bot Telegram), `No. HP`, `Asal / Keterangan`, tombol `Simpan Profil`.
   - Form ganti password: `Password Saat Ini`, `Password Baru`, tombol `Ubah Password`.

---

## 4. Sisi Admin / Panitia (`/admin`)

Panel Admin memiliki **4 Tab Navigasi Utama**:
1. `Denah & Aset`
2. `Komitmen & Bayar (DP/Lunas)`
3. `Manajemen User & Telegram`
4. `Omset & Laporan LPJ (Excel/PDF)`

---

### Tab 1: Denah & Aset (`src/app/admin/page.tsx`)

#### A. Workspace Kiri (Editor Denah & Daftar Aset)
1. **Toolbar Atas (`Event Denah Editor`)**:
   - Tombol `Reset Draf` (membatalkan perubahan posisi/ukuran yang belum disimpan).
   - Tombol `Simpan Layout Denah` (menyimpan seluruh posisi x/y, ukuran, rotasi ke database + broadcast real-time).
2. **Kanvas Editor (`CanvasEditor`, `MiniMap`, `ZoomControls`)**:
   - Klik aset untuk memilih, drag untuk geser, handle sudut/sisi untuk resize, handle atas untuk rotasi.
3. **Daftar Tenda / Booth Dibuat**:
   - Menampilkan total aset dan grid kartu ringkas tiap aset: titik indikator warna, nama/kode aset, tipe (`Tenda` / `Meja`), badge status (`Tersedia`, `Komitmen`, `DP`, `Lunas`, `Non-aktif`), kategori, ukuran (`W×H px`), rotasi (`°`), harga (`Rp`), dan tombol `Hapus` (ikon tempat sampah).

#### B. Panel Kontrol Kanan
1. **Section 1 — Upload Denah Event**:
   - Dropzone / file input gambar (`PNG/JPG`) + tombol `Upload Background Denah`.
2. **Section 2 — Skala Dimensi Peta (px)**:
   - Input number `Lebar (Width)` & `Tinggi (Height)` + tombol `Perbarui Luas Canvas`.
3. **Section 3 — Tambah Booth / Aset Baru**:
   - **Switcher Tipe Aset**: `⛺ Tenda / Booth` vs `🪑 Meja`
   - Input text `Nomor / Nama Booth` (atau `Nama / Kode Meja`)
   - Input text `Kategori`
   - Input number `Harga Sewa (IDR)`
   - **ColorPicker (`src/components/ui/ColorPicker.tsx`)**:
     - Native color picker (`<input type="color">`)
     - Input `Hex` (e.g. `#10b981`)
     - Input angka `R`, `G`, `B` (`0–255`)
     - **24 Preset Color Swatches** (emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink, rose, red, orange, amber, yellow, lime, green, brown, slate, white, dark).
   - Input `Lebar`, `Tinggi`, `Rotasi` (atau default otomatis) + tombol `Tambah ke Denah`.
4. **Section 4 — Properti Terpilih** (muncul saat ada aset yang diklik):
   - **Kotak Daftarkan ke Akun Tenant** *(khusus muncul jika aset bertipe `Tenda` dan status `available`)*:
     - Dropdown `-- Pilih Akun Tenant Terdaftar --` (daftar semua user non-admin)
     - Tombol `Daftarkan ke Tenant (Pending)` -> otomatis ubah tenda jadi `Pending` atas nama tenant tsb & masuk ke tab Komitmen & Bayar.
   - **Form Edit Properti Aset**:
     - Dropdown `Tipe Aset` (`Tenda / Booth`, `Meja`)
     - Input `Nama Aset`
     - `ColorPicker` (Native + Hex + RGB + 24 Preset Palette)
     - Input `Kategori`
     - Input `Harga (IDR)`
     - Dropdown `Status` (`Tersedia`, `Pending / Komitmen`, `DP`, `Lunas`, `Non-aktif`)
     - Input `Nama Penyewa (Tenant)` *(tampil jika status bukan `available`/`disabled`)*
     - Input grid `Lebar (W)`, `Tinggi (H)`, `Rotasi (°)`
     - Tombol `Simpan Properti` & tombol `Hapus Aset`.

---

### Tab 2: Komitmen & Bayar (DP/Lunas) (`src/components/admin/AdminBookingsPanel.tsx`)
1. **Bar Atas — Assign / Daftarkan Tenda ke Tenant**:
   - Dropdown `Pilih Akun Tenant`
   - Dropdown `Tenda Kosong` (hanya tenda berstatus `available`)
   - Input text `Produk Jualan (Opsional)`
   - Tombol `+ Assign Tenda`
2. **Grid Card per Tenant**:
   - Input pencarian (`Cari nama tenant / kode stand...`).
   - Tiap kartu mewakili **1 akun tenant**, berisi:
     - Nama Usaha/Stand, Nama Pemilik, `@username`
     - Badge `Hadir` (jika sudah check-in)
     - Chip status tiap tenda yang dimiliki (`A1 • Lunas`, `A6 • DP`, dll)
     - Ringkasan `Dibayar` & `Sisa` (`Lunas Semua ✓` jika lunas)
3. **Panel Detail — Invoice Pembayaran Tenant** (muncul saat kartu tenant diklik):
   - **1 Kesatuan Invoice** untuk seluruh tenda milik tenant tsb:
     - Daftar chip tenda (masing-masing punya ikon `Trash2` untuk batal/lepas per tenda) + gabungan daftar produk.
     - Ringkasan invoice: `Harga Sewa` (total gabungan), `Total Dibayarkan`, `Sisa Tagihan`.
     - **Urutan Field Input**:
       1. `Nominal DP / Bayar (+)` (dinamis; terkunci jika `Sisa Tagihan = Rp 0`)
       2. `Metode` (dinamis: `Transfer (TF)` / `Cash Teller`)
       3. `Refund (Jika Ada)`
       4. Tombol `Simpan`
     - **Aturan Dinamis**:
       - Status bayar otomatis mengikuti total pembayaran invoice (tanpa dropdown manual).
       - Pembayaran DP dialokasikan secara **proporsional** ke seluruh tenda aktif di invoice sehingga semua tenda ikut berstatus `DP` bersamaan, dan menjadi `Lunas` bersamaan saat total dibayar mencapai total harga sewa.
       - Jika `Nominal DP / Bayar (+)` melebihi `Sisa Tagihan`, muncul banner warning merah dan tombol `Simpan` dinonaktifkan.

---

### Tab 3: Manajemen User & Telegram (`src/components/admin/AdminUsersPanel.tsx`)
1. **Form Kiri — Generate Akun Tenant (Via Telegram)**:
   - Input `Nama Pemilik / Penanggung Jawab *`
   - Input `Nama Stand / Usaha`
   - Input `No. HP / Telegram`
   - Input `Asal / Keterangan` (default: `KAIL Agnia Care`)
   - Input `Username` (kosongkan = auto-generate)
   - Tombol `Buat & Generate Akun`
   - **Kartu Hasil**: menampilkan `Username`, `Password Sementara`, dan tombol `Copy Pesan untuk Telegram`.
2. **Tabel Kanan — Daftar Akun Tenant & Alumni**:
   - Input pencarian (`Cari username / stand / nama...`).
   - Kolom tabel: `Tenant / Stand`, `Username`, `Stand (jumlah unit)`, `Check-in` (waktu / `Belum`), `Total Omset`, `Aksi` (tombol `Reset Password Sementara`, tombol `Hapus Akun`).

---

### Tab 4: Omset & Laporan LPJ (Excel/PDF) (`src/components/admin/AdminReportsPanel.tsx`)
1. **Kartu Ringkasan Keuangan & Tombol Export**:
   - KPI: `Total Masuk Bersih` (rincian `Transfer (TF)` & `Cash`), `Grand Total Omset Tenant`.
   - Tombol `Export Excel (.xlsx)` (3 sheet: `Keuangan & Stand` termasuk kolom `Produk` per tenda, `Omset Harian`, `Database Alumni Tenant`).
   - Tombol `Export PDF (.pdf)`.
2. **Panel Jadwal Operasional Event Aktif & Bot Reminder**:
   - Input tanggal (`<input type="date">`) untuk **Hari 1 (Kamis)** — otomatis menghitung Hari 2 Jum'at s/d Hari 4 Minggu.
   - Tombol `Simpan Jadwal`.
   - Tombol `Kirim Reminder Omset ke Bot` (mengirim daftar tenant yang belum/sudah input omset hari ini ke Bot Telegram).
3. **Tabel Rekap Omset Harian**:
   - Kolom: `Stand`, `Pemilik`, `Asal`, `Kamis`, `Jum'at`, `Sabtu`, `Minggu`, `Total`.
4. **Panel Buat Edisi Qini Nasional Baru**:
   - Input `Nama Edisi Baru` (misal `Qini Nasional ke-165`) + tombol `Aktifkan Edisi`.

---

## 5. Bot Telegram Logistik (`src/lib/telegram-bot.ts`)
- **Perintah Bot**:
  - `/start` — Mendaftarkan chat (japri/grup) sebagai watcher aktif & menampilkan daftar `STAND SIAP CETAK BANNER`.
  - `/list` atau `/banner` — Menampilkan katalog `STAND SIAP CETAK BANNER` (status `DP` & `Lunas`, diurutkan kronologis dengan yang terbaru di paling bawah).
  - `/pending` — Menampilkan daftar stand yang masih `Komitmen (Belum DP)`.
  - `/omset` — Menampilkan reminder & status tenant yang belum/sudah input omset hari ini.
  - `/stop` — Menghentikan notifikasi watcher untuk chat tsb.
- **Notifikasi Otomatis**:
  - Stand baru masuk `DP`/`Lunas`
  - Perubahan nama usaha (`StandName`) untuk tenant yang sudah `DP`/`Lunas`
  - Pembatalan/hapus stand
  - Reminder otomatis harian input omset (sekali per hari operasional Kamis–Minggu).

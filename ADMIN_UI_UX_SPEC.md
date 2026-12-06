# BazaarSpace — Spesifikasi Redesign UI/UX Panel Admin (Gaya "Fresh")

Dokumen ini khusus untuk mendesain ulang **Panel Admin (`/admin` & `/admin/login`)** agar serasi 100% dengan desain **Gaya Fresh** pada portal tenant (`bazaarspace-gaya (1).html`), sekaligus mempertahankan seluruh fungsi, form input, opsi dropdown, palet warna, tombol aksi, dan aturan bisnis yang ada di aplikasi.

---

## 1. Design System: Gaya "Fresh" (Konsisten dengan Portal Tenant)

Gunakan token visual berikut agar Admin dan Tenant terasa satu produk yang utuh:

- **Palette Warna**:
  - Background utama: `#F4F6F3` (`--bg`, warm sage off-white)
  - Permukaan Card: `#FFFFFF` (`--card`), border halus `1px solid rgba(14,31,26,0.06)`, radius `22px` (`--r`), shadow `0 1px 2px rgba(14,31,26,.04), 0 8px 24px rgba(14,31,26,.06)`
  - Sidebar Desktop (`272px` sticky) & Hero Banner: Deep Forest `#0B2B24` (`--deep`) → `#134B3E` (`--deep2`)
  - Teks utama: `#0E1F1A` (`--ink`), Teks sekunder/muted: `#66746E` (`--muted`), Garis/border input: `#E3E8E4` (`--line`)
  - Aksen Utama: Emerald `#10B981` (`--em`) / `#0B8F63` (`--em-d`)
  - Aksen Peringatan / Aksi Penting: Coral `#FF7A59` (`--coral`), Soft `#FFEDE7`, Ink `#A63A1B`
  - **Status Pills**:
    - `Lunas / Hadir / Aktif`: Mint Soft `#DDF6EA`, Teks `#0A6B49`
    - `DP`: Sky Soft `#E3F1FF`, Teks `#14548F`
    - `Pending / Komitmen / Warning`: Coral Soft `#FFEDE7` (atau Amber Soft `#FFF1C2`), Teks `#A63A1B` (atau `#7A5A00`)
    - `Tersedia / Terkunci / Non-aktif`: Sand `#EFEDE6`, Teks `#5B5A52`
- **Tipografi**: `Plus Jakarta Sans` (body & heading, berat `500–800`, tracking `-0.02em` untuk judul), angka & kode stand pakai `tabular-nums` / monospace ringan.
- **Kontrol & Form**:
  - Tinggi input & tombol standar: `44px–52px` (untuk editor padat di sidebar kanan bisa `40px–44px` agar nyaman di desktop), radius `14px` (field) & `16px` (button).
  - Focus ring: border `#10B981` + soft ring `rgba(16,185,129,0.18)`.
- **Shell Layout Admin**:
  - **Desktop (`>=900px`)**: Sidebar kiri `#0B2B24` (`272px`) berisi Brand `BazaarSpace Admin`, 4 menu navigasi utama, link cepat `Lihat Denah Publik` (`/`), dan kartu profil Admin + tombol `Keluar` di bagian bawah.
  - **Mobile**: Topbar + Bottom Navigation atau Drawer untuk 4 tab utama.

---

## 2. Halaman Login Admin (`/admin/login`)

- **Layout Split (Desktop)** / **Hero + Card (Mobile)** (mengikuti gaya `.login` di `bazaarspace-gaya (1).html`):
  - Kiri/Atas (Deep Forest Hero): Brand `BazaarSpace Panitia`, judul portal admin, poin ringkas fungsi admin.
  - Kanan/Bawah (Card Putih):
    - Input `Username` (text, required)
    - Input `Password` (password + toggle show/hide)
    - Tombol `Masuk Panel Admin`
    - Link kembali ke `Halaman Denah Publik` (`/`).

---

## 3. Panel Admin (`/admin`) — 4 Menu / Tab Utama

Navigasi utama di Sidebar (Desktop) / Bottom Bar (Mobile):
1. **Denah & Aset** (`Event Denah Editor`)
2. **Komitmen & Bayar** (`DP / Lunas & Invoice`)
3. **User & Telegram** (`Akun Tenant & Bot Logistik`)
4. **Omset & LPJ** (`Jadwal, Rekap & Export Excel/PDF`)

---

### Menu 1: Denah & Aset (`Event Denah Editor`)

Layout 2 kolom di desktop: **Canvas Workspace + Daftar Aset (Kiri, fleksibel)** dan **Panel Kontrol Editor (Kanan, `340px–360px`)**.

#### A. Toolbar Atas Canvas
- Judul: `Event Denah Editor` + tips singkat interaksi (`Geser, putar, resize booth di canvas`).
- Tombol `Reset Draf` (membatalkan perubahan posisi/ukuran yang belum disimpan).
- Tombol `Simpan Layout Denah` (primary emerald button, loading spinner saat menyimpan ke `/api/booths/save-layout`).

#### B. Kanvas Editor Interaktif (`CanvasEditor`)
- Kanvas peta dengan background denah event, mendukung klik pilih aset, drag pindah posisi, handle sudut/sisi untuk resize, dan handle atas untuk rotasi (`°`).
- Overlay `MiniMap` & `ZoomControls` (`+`, `-`, `Reset Zoom`).
- Banner tips editor di bawah kanvas.

#### C. Daftar Tenda / Booth Dibuat (di bawah kanvas)
- Header: `Daftar Tenda / Booth Dibuat (jumlah)` + keterangan klik item untuk memilih di denah.
- Jika kosong: empty state dashed card.
- Grid kartu ringkas aset (`2–3` kolom), tiap kartu berisi:
  - Titik indikator warna (`booth.color`)
  - Nama/kode aset (`A1`, `Meja 01`, dll)
  - Badge tipe (`Tenda` / `Meja`)
  - Badge status (`Tersedia`, `Komitmen`, `DP`, `Lunas`, `Non-aktif`)
  - Kategori, ukuran (`W×H px`), rotasi (`°`), harga sewa (`Rp`)
  - Tombol `Hapus` (ikon tempat sampah, stopPropagation + konfirmasi).

#### D. Panel Kontrol Kanan (4 Section Card)
1. **Card 1 — Upload Denah Event**:
   - File dropzone (`accept="image/*"`, PNG/JPG) — otomatis trigger upload saat file dipilih atau via tombol.
   - Tombol `Upload Background Denah`.
2. **Card 2 — Skala Dimensi Peta (px)**:
   - Input number `Lebar (Width)` (default `1200`)
   - Input number `Tinggi (Height)` (default `800`)
   - Tombol `Perbarui Luas Canvas`.
3. **Card 3 — Tambah Booth / Aset Baru**:
   - **Switcher Tipe Aset**: 2 tombol segmen (`⛺ Tenda / Booth` vs `🪑 Meja`).
   - Input text `Nomor / Nama Booth` (atau `Nama / Kode Meja`).
   - Input text `Kategori` (contoh: `Standar`, `Food & Beverage`, `Aset Meja`).
   - Input number `Harga Sewa (IDR)` (default `2000000` untuk tenda, `0` untuk meja).
   - **Komponen ColorPicker (`ColorPicker.tsx`)**:
     - Native `<input type="color">` swatch
     - Input text `Hex` (e.g. `#10b981`)
     - Grid 3 input angka `R`, `G`, `B` (`0–255`)
     - **24 Preset Color Swatches**: `#10b981`, `#14b8a6`, `#06b6d4`, `#0ea5e9`, `#3b82f6`, `#6366f1`, `#8b5cf6`, `#a855f7`, `#d946ef`, `#ec4899`, `#f43f5e`, `#ef4444`, `#f97316`, `#f59e0b`, `#eab308`, `#84cc16`, `#22c55e`, `#d97706`, `#b45309`, `#78350f`, `#94a3b8`, `#e2e8f0`, `#ffffff`, `#334155`.
   - Grid 3 input: `Lebar (W)`, `Tinggi (H)`, `Rotasi (°)`.
   - Tombol `Tambah ke Denah`.
4. **Card 4 — Properti Terpilih** *(muncul saat ada aset dipilih; jika belum ada yang dipilih tampilkan empty prompt)*:
   - **Kotak Aksi Cepat: Daftarkan ke Akun Tenant** *(muncul khusus jika `assetType !== 'table'` dan `status === 'available'`)*:
     - Judul: `Daftarkan [Nama Tenda] ke Akun Tenant`
     - Dropdown `-- Pilih Akun Tenant Terdaftar --` (daftar semua user non-admin: `Nama Stand (Nama Pemilik • @username)`)
     - Tombol `Daftarkan ke Tenant (Pending)` (memanggil `POST /api/bookings` -> ubah status tenda jadi `pending` & masuk invoice tenant tsb).
   - **Form Edit Properti Aset**:
     - Dropdown `Tipe Aset` (`Tenda / Booth`, `Meja`)
     - Input `Nama Aset`
     - `ColorPicker` lengkap (Native + Hex + RGB + 24 Preset Palette)
     - Input `Kategori`
     - Input `Harga (IDR)`
     - Dropdown `Status` (`Tersedia`, `Pending / Komitmen`, `DP`, `Lunas`, `Non-aktif`)
     - Input `Nama Penyewa (Tenant)` *(tampil jika status bukan `available`/`disabled`)*
     - Grid 3 input: `Lebar (W)`, `Tinggi (H)`, `Rotasi (°)`
     - Tombol `Simpan Properti` & tombol `Hapus Aset`.

---

### Menu 2: Komitmen & Bayar (DP/Lunas) (`AdminBookingsPanel.tsx`)

#### A. Bar Atas — Assign / Daftarkan Tenda ke Tenant
- Form horizontal 4 kolom:
  1. Dropdown `Pilih Akun Tenant` (daftar user non-admin)
  2. Dropdown `Tenda Kosong (jumlah)` (daftar tenda berstatus `available` + kategori + harga)
  3. Input text `Produk Jualan (Opsional)`
  4. Tombol `+ Assign Tenda` (membuat booking `pending` & langsung membuka kartu invoice tenant tsb).

#### B. Grid Card per Tenant
- Header + Input pencarian (`Cari nama tenant / kode stand...`).
- **Kartu Tenant** (1 kartu = 1 akun tenant, bisa diklik untuk membuka panel invoice):
  - Nama Usaha/Stand, Nama Pemilik, `@username`
  - Badge `Hadir` (jika sudah check-in)
  - Chip status tiap tenda yang dimiliki (`A1 • Lunas`, `A6 • DP`, `A9 • Belum Bayar`, `A2 • Refund`)
  - Ringkasan mini: `Dibayar: Rp ...` dan `Sisa: Rp ...` (atau `Lunas Semua ✓`).

#### C. Panel Detail — Invoice Pembayaran Tenant (1 Kesatuan Invoice)
Muncul ketika salah satu kartu tenant diklik (dengan tombol tutup `X`):
- Header: `Invoice Pembayaran Tenant` — Nama Stand, Nama Pemilik, `@username`, No. HP.
- **Ringkasan Tenda & Tagihan**:
  - Daftar chip tenda yang diambil (misal `A10`, `A12` + kategori), masing-masing chip punya tombol ikon `Trash2` untuk batal/lepas tenda individual.
  - Daftar produk gabungan (`Produk: ...`).
  - Rincian kanan: `Harga Sewa` (total gabungan), `Total Dibayarkan` (live preview saat input nominal diisi + info `DP Awal`), `Sisa Tagihan`.
- **Form Input Pembayaran (urutan field wajib dipertahankan)**:
  1. `Nominal DP / Bayar (+)` (input number; otomatis disabled dengan placeholder `Sudah Lunas` jika `Sisa Tagihan = 0`).
  2. `Metode` (dropdown dinamis: `Transfer (TF)` | `Cash Teller`).
  3. `Refund (Jika Ada)` (input number).
  4. Tombol `Simpan` (disabled jika overpay).
- **Aturan Dinamis Wajib**:
  - Status bayar **otomatis** (tanpa dropdown status manual).
  - Pembayaran DP pada invoice multi-tenda dibagi **proporsional** ke seluruh tenda aktif di invoice tsb (misal 2 tenda total 4jt, DP 1,5jt → kedua tenda berstatus `DP` bersamaan; saat total bayar = 4jt → kedua tenda `Lunas` bersamaan).
  - Jika `Nominal DP / Bayar (+)` melebihi `Sisa Tagihan`, tampilkan alert warning merah dan kunci tombol `Simpan`.

---

### Menu 3: Manajemen User & Telegram (`AdminUsersPanel.tsx`)

Layout 2 kolom di desktop (`1 : 2`):
1. **Kolom Kiri — Generate Akun Tenant (Via Telegram)**:
   - Input `Nama Pemilik / Penanggung Jawab *`
   - Input `Nama Stand / Usaha`
   - Input `No. HP / Telegram`
   - Input `Asal / Keterangan` (default: `KAIL Agnia Care`)
   - Input `Username (Kosongkan = Auto-Generate)`
   - Tombol `Buat & Generate Akun`
   - **Kartu Hasil Kredensial** (muncul setelah generate / reset password): menampilkan `Username`, `Password Sementara`, dan tombol `Copy Pesan untuk Telegram`.
2. **Kolom Kanan — Daftar Akun Tenant & Alumni**:
   - Input pencarian (`Cari username / stand / nama...`).
   - Tabel / List Responsif:
     - `Tenant / Stand` (Nama Stand, badge `ADMIN` jika admin, Nama Pemilik, Asal, No HP)
     - `Username`
     - `Stand` (`X unit`)
     - `Check-in` (tanggal & jam atau `Belum`)
     - `Total Omset` (`Rp ...`)
     - `Aksi`: tombol `Reset Password Sementara` (`RefreshCw`) & tombol `Hapus Akun` (`Trash2`).

---

### Menu 4: Omset & Laporan LPJ (Excel/PDF) (`AdminReportsPanel.tsx`)

1. **Header Keuangan & Export**:
   - Kartu KPI:
     - `Total Masuk Bersih` (`Rp ...`) + rincian `Transfer (TF)` vs `Cash`
     - `Grand Total Omset Tenant` (`Rp ...`)
   - Tombol Aksi:
     - `Export Excel (.xlsx)` (3 sheet: `Keuangan & Stand` + kolom `Produk`, `Omset Harian`, `Database Alumni Tenant`)
     - `Export PDF (.pdf)`
2. **Panel Jadwal Operasional Event Aktif & Reminder Bot**:
   - Info jadwal aktif: `Kamis [tgl] s/d Minggu [tgl]`
   - Input `<input type="date">` untuk tanggal mulai **Hari 1 (Kamis)** + tombol `Simpan Jadwal`
   - Tombol `Kirim Reminder Omset ke Bot` (mengirim rekap tenant yang belum/sudah input omset hari ini ke Bot Telegram).
3. **Tabel Rekap Omset Harian Tenant**:
   - Kolom: `Stand`, `Pemilik`, `Asal`, `Kamis`, `Jum'at`, `Sabtu`, `Minggu`, `Total Omset`.
4. **Panel Buat Edisi Qini Nasional Baru (Arsip Periode Berikutnya)**:
   - Input text `Contoh: Qini Nasional ke-165` + tombol `Aktifkan Edisi`.

---

## 4. Ringkasan Endpoint API yang Terhubung (Jangan Diubah Kontraknya)
- Auth Admin: `POST /api/auth/login`, `GET /api/auth/me`
- Layout & Booths: `GET /api/layout`, `POST /api/layout`, `POST /api/layout/upload`, `GET /api/booths`, `POST /api/booths`, `PUT /api/booths/[id]`, `DELETE /api/booths/[id]`, `POST /api/booths/save-layout`
- Bookings & Invoice: `GET /api/bookings`, `POST /api/bookings`, `PUT /api/bookings/[id]`, `DELETE /api/bookings/[id]`
- Users: `GET /api/users`, `POST /api/users`, `PUT /api/users/[id]`, `DELETE /api/users/[id]`
- Events, Omset & Reminder: `GET /api/events`, `POST /api/events`, `PUT /api/events`, `GET /api/omset`, `POST /api/omset/reminder`

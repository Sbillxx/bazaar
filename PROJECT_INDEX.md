# Project Index: Bazaar Booth Booking Engine (MySQL Edition)

> **Aplikasi Sistem Reservasi & Manajemen Denah Booth Bazaar Interaktif Real-time**  
> *Arsitektur: Full-Stack Next.js 16 (App Router) + Socket.io + Classic MySQL (`mysql2` Connection Pool)*

---

## 1. Ikhtisar Arsitektur Database MySQL

Database kini secara resmi menggunakan **MySQL / MariaDB** dengan driver performa tinggi **`mysql2`** menggunakan Connection Pool. Seluruh query database dieksekusi menggunakan sintaks SQL MySQL murni tanpa ORM.

```mermaid
graph TD
    subgraph Client ["Browser Client (Port 3000)"]
        UI["Next.js App Router (React 19)"]
        Canvas["Interactive 2D Canvas (React-Konva)"]
        Zustand["Zustand Store (/api relative calls)"]
        SocketClient["Socket.io Client (Same Origin)"]
    end

    subgraph UnifiedServer ["Next.js Unified Server (server.ts / Port 3000)"]
        NextServer["Next.js Route Handlers (app/api/...)"]
        SocketServer["Socket.io WebSocket Server (globalThis.io)"]
        AuthModule["JWT Verification (src/lib/auth.ts)"]
        DbModule["MySQL Connection Pool (src/lib/db.ts)"]
    end

    subgraph Storage ["Database & Storage"]
        SchemaSQL[("DDL: database/schema.sql")]
        MySQLServer[("MySQL Server (bazaar_db:3306)")]
        Uploads[("Blueprint Uploads: uploads/")]
    end

    UI --> Zustand
    Canvas --> Zustand
    Zustand -->|Fetch /api/...| NextServer
    SocketClient <-->|WebSocket| SocketServer
    NextServer --> AuthModule
    NextServer -->|Raw SQL Queries & Transactions| DbModule
    DbModule -->|Auto Verification & Pool| MySQLServer
    DbModule -.-> SchemaSQL
    NextServer --> Uploads
    NextServer -->|Broadcast Events| SocketServer
```

---

## 2. Struktur Direktori Proyek

```
bazaar/
├── database/
│   └── schema.sql                       # DDL SQL MySQL (InnoDB, utf8mb4)
├── scripts/
│   ├── init-db.ts                       # Script pembuat database & tabel MySQL
│   └── seed.ts                          # Script pengisi data demo (admin, user, booths)
├── src/
│   ├── app/
│   │   ├── admin/page.tsx               # Studio visual denah & manajemen booth (Admin)
│   │   ├── login/page.tsx               # Halaman login
│   │   ├── register/page.tsx            # Halaman register
│   │   ├── layout.tsx                   # Root layout Next.js
│   │   ├── page.tsx                     # Halaman denah publik & booking pengunjung
│   │   ├── globals.css                  # Styling Tailwind CSS v4
│   │   ├── uploads/[filename]/route.ts  # Route Handler penyedia berkas upload
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── login/route.ts       # MySQL SELECT user & bcrypt compare
│   │       │   ├── register/route.ts    # MySQL INSERT user & bcrypt hash
│   │       │   └── me/route.ts          # MySQL SELECT user profile
│   │       ├── booths/
│   │       │   ├── route.ts             # MySQL SELECT booths & INSERT booth
│   │       │   ├── [id]/route.ts        # MySQL SELECT, UPDATE, DELETE booth
│   │       │   └── save-layout/route.ts # MySQL Transaction (beginTransaction, batch UPDATE, commit)
│   │       ├── bookings/
│   │       │   ├── route.ts             # MySQL JOIN + JSON_OBJECT (report) & Transaction Booking
│   │       │   ├── [id]/route.ts        # MySQL Transaction Cancel Booking & Release Booth
│   │       │   └── my/route.ts          # MySQL JOIN personal user bookings
│   │       └── layout/
│   │           ├── route.ts             # MySQL SELECT & ON DUPLICATE KEY UPDATE
│   │           └── upload/route.ts      # Native upload & MySQL ON DUPLICATE KEY UPDATE
│   ├── components/
│   │   ├── canvas/
│   │   │   ├── CanvasEditor.tsx         # Konva Stage editor visual admin
│   │   │   ├── InteractiveCanvas.tsx    # Konva Stage pengunjung reservasi
│   │   │   ├── MiniMap.tsx              # Radar navigasi
│   │   │   └── ZoomControls.tsx         # Tombol zoom & center pan
│   │   └── ui/
│   │       ├── GlassModal.tsx           # Modal popup dialog
│   │       ├── Header.tsx               # Navbar & profil
│   │       └── SearchFilterBar.tsx      # Filter kategori & status
│   ├── hooks/
│   │   └── useSocket.ts                 # Socket.io client sync
│   ├── lib/
│   │   ├── auth.ts                      # JWT sign & verify
│   │   ├── db.ts                        # MySQL Connection Pool & Helper (query, queryOne, execute)
│   │   └── socket-server.ts             # Event dispatcher WebSocket
│   └── store/
│       ├── authStore.ts                 # State autentikasi
│       └── boothStore.ts                # State booth, layout, zoom, & pan
├── uploads/                             # Direktori file gambar blueprint denah
├── .env                                 # Konfigurasi MySQL & JWT
├── server.ts                            # Custom Server Next.js + Socket.io
├── package.json                         # Dependensi (mysql2, bcryptjs, dll)
└── tsconfig.json                        # Konfigurasi TypeScript
```

---

## 3. Konfigurasi MySQL (`.env`)

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=bazaar_db
JWT_SECRET=bazaar-booking-app-jwt-secret-key-12345
```

---

## 4. Skema Database MySQL (`database/schema.sql`)

* Menggunakan storage engine **InnoDB** untuk dukungan penuh **Foreign Key** dan **ACID Transactions**.
* Karakter encoding menggunakan **`utf8mb4`**.

```sql
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(191) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'USER',
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booths (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(191) NOT NULL,
  x DOUBLE NOT NULL,
  y DOUBLE NOT NULL,
  width DOUBLE NOT NULL DEFAULT 100,
  height DOUBLE NOT NULL DEFAULT 80,
  rotation DOUBLE NOT NULL DEFAULT 0,
  price DOUBLE NOT NULL DEFAULT 0,
  status VARCHAR(50) NOT NULL DEFAULT 'available',
  category VARCHAR(100) NOT NULL DEFAULT 'Standard',
  ownerId VARCHAR(36) NULL,
  ownerName VARCHAR(191) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bookings (
  id VARCHAR(36) PRIMARY KEY,
  boothId VARCHAR(36) NOT NULL,
  userId VARCHAR(36) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  price DOUBLE NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  FOREIGN KEY (boothId) REFERENCES booths(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_layouts (
  id VARCHAR(50) PRIMARY KEY DEFAULT 'default',
  imageUrl TEXT NOT NULL,
  imgWidth DOUBLE NOT NULL DEFAULT 1200,
  imgHeight DOUBLE NOT NULL DEFAULT 800,
  updatedAt DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

## 5. Cara Menjalankan

Pastikan service MySQL / MariaDB lokal (misalnya XAMPP / WampServer) sedang berjalan di port `3306`.

```bash
# 1. Reset & isi database MySQL dengan data sampel awal:
npm run db:seed

# 2. Jalankan aplikasi (Next.js + Socket.io Server):
npm run dev
```

Buka di browser: **[http://localhost:3000](http://localhost:3000)**

### Akun Demo:
* **Admin**: `admin@bazaar.com` / `admin123`
* **User**: `user@bazaar.com` / `user123`

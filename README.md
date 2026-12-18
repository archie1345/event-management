# Taekwondo Event Management Portal (`TKD Arena`)

Sistem pendaftaran kontingen, verifikasi berkas atlet, pencarian kelas instan (*Smart Search* Kyorugi / Poomsae Recognized / Poomsae Freestyle), *multi-batch checkout*, *paywall* revisi data, dan jadwal timbang badan otomatis.

## Tech Stack
- **Framework:** Next.js 15 (App Router, Server Actions, Standalone Docker Output) + TypeScript
- **Styling:** Tailwind CSS (Sporty / PBTI-inspired UI)
- **Database:** PostgreSQL 16 + Drizzle ORM
- **Object Storage:** MinIO (S3-compatible private bucket, diakses aman via `/api/files/[...key]`)
- **Deployment:** Docker Compose siap untuk development lokal maupun VPS

---

## Cara Menjalankan di Lokal (Development)

> **Catatan pengguna WSL2:** Pastikan **WSL Integration** di *Docker Desktop -> Settings -> Resources -> WSL Integration* sudah diaktifkan untuk distro Linux Anda.

1. **Salin file environment:**
   ```bash
   cp .env.example .env
   ```

2. **Nyalakan PostgreSQL & MinIO via Docker:**
   ```bash
   docker compose up -d
   ```

3. **Install dependencies, sinkronkan skema database, & isi data awal (Seed):**
   ```bash
   pnpm install
   pnpm db:push
   pnpm db:seed
   ```

4. **Jalankan server development:**
   ```bash
   pnpm dev
   ```
   Buka http://localhost:3000

---

## Akun Default Panitia (Hasil `pnpm db:seed`)

Password default untuk semua akun panitia di bawah adalah: `panitia123` *(segera ganti sebelum naik ke VPS production!)*

| Email | Role | Hak Akses Utama |
| --- | --- | --- |
| `admin@tkd.local` | `SUPER_ADMIN` | Akses penuh seluruh modul |
| `verifikasi@tkd.local` | `ADMIN_VERIFIKASI` | Validasi bukti transfer (unlock kontingen, batch atlet, revisi) & berkas atlet |
| `timbang@tkd.local` | `PETUGAS_TIMBANG` | Input hasil meja timbang badan otomatis sesuai sesi |
| `operator@tkd.local` | `OPERATOR` | Manajemen urutan partai & sertifikat (Fase 2) |

---

## Alur Utama Aplikasi

1. **Tahap 1 (Lock Kontingen):** Manajer mendaftar di `/register` -> otomatis mendapat tagihan pendaftaran kontingen (`INV-KTG-...`) -> unggah bukti transfer -> divalidasi `ADMIN_VERIFIKASI` -> status kontingen berubah menjadi `UNLOCKED`.
2. **Input Atlet & Berkas:** Manajer mengisi biodata atlet + Pas Foto, Akta/KK, dan Sertifikat Sabuk. Kategori usia (*Pra-Cadet / Cadet / Junior / Senior*) terdeteksi otomatis.
3. **Smart Search Kelas & Multi-Batch Checkout:**
   - Mendukung **Kyorugi** (Prestasi & Pemula), **Poomsae Recognized** (Individual, Pair, Beregu), dan **Poomsae Freestyle** (Under 17 & Over 17: Individual, Pair, Mixed Team 5 Atlet).
   - Ketik langsung misal `kyorugi prestasi cadet M-45` atau `freestyle pair` untuk mencari kelas tanpa banyak dropdown.
   - Nomor pertandingan berstatus `DRAFT` dapat di-*checkout* berkali-kali menjadi tagihan batch (`INV-ATL-...`).
4. **Paywall Revisi / Pindah Kelas:** Nomor pertandingan yang sudah `PAID_LOCKED` tidak bisa diedit sembarangan; kontingen mengajukan **Tiket Pindah Kelas** (`INV-REV-...`), membayar biaya administrasi revisi, dan perubahan kelas otomatis berlaku begitu disetujui panitia.
5. **Timbang Badan Otomatis:** Di `/admin/weigh-in`, daftar atlet Kyorugi yang sudah lunas otomatis dikelompokkan berdasarkan jadwal sesi meja timbang dan kelas berat badan.

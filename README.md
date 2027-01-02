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
   Bila port 5432 sudah dipakai PostgreSQL lain, isi `POSTGRES_PORT=5433` di `.env` dan ganti `5432` menjadi `5433` di `DATABASE_URL`, lalu ulangi perintah ini.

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

## Akun demo

Jalankan `pnpm db:push` untuk menyiapkan skema. Gunakan `pnpm db:seed` untuk menambahkan data demo tanpa mengubah akun yang sudah ada.

**`pnpm db:reset` menghapus seluruh data aplikasi di PostgreSQL lokal `tkd_event` dan mengisi ulang data demo dalam satu transaksi.** Berkas MinIO tetap tersimpan.

Login memakai username, bukan email. Password default untuk semua akun demo di bawah adalah: `panitia123` *(segera ganti sebelum naik ke VPS production!)*

| Username | Role | Hak Akses Utama |
| --- | --- | --- |
| `admin` | `ADMIN` | Akses penuh: pengaturan event, kelas, akun pengguna, log audit JSON, publikasi, dan override data terkunci |
| `panitia` | `PANITIA` | Verifikasi pembayaran & berkas, meja timbang, penjadwalan, dan pencatatan skor |
| `kontingen` | `KONTINGEN` | Kontingen Demo Surabaya (`UNLOCKED`) lengkap dengan atlet, entri draf/lunas, dan jadwal |
| `malang` | `KONTINGEN` | Garuda Taekwondo Malang (`UNLOCKED`) untuk simulasi pertandingan & mutasi lintas tim |
| `sidoarjo` | `KONTINGEN` | Satria Muda Sidoarjo (`PENDING_VERIFICATION`) untuk simulasi verifikasi tagihan kontingen |

---

## Alur Utama Aplikasi

1. **Tahap 1 (Lock Kontingen):** Manajer mendaftar di `/register` -> otomatis mendapat tagihan pendaftaran kontingen (`INV-KTG-...`) -> unggah bukti transfer -> divalidasi `PANITIA` -> status kontingen berubah menjadi `UNLOCKED`.
2. **Input Atlet & Berkas:** Manajer mengisi biodata atlet + Pas Foto, Akta/KK, dan Sertifikat Sabuk. Kategori usia (*Pra-Cadet / Cadet / Junior / Senior*) dipilih melalui kelas tanpa batas tahun lahir.
3. **Smart Search Kelas & Multi-Batch Checkout:**
   - Mendukung **Kyorugi** (Prestasi & Pemula), **Poomsae Recognized** (Individual, Pair, Beregu), dan **Poomsae Freestyle** (Under 17 & Over 17: Individual, Pair, Mixed Team 5 Atlet).
   - Ketik langsung misal `kyorugi prestasi cadet M-45` atau `freestyle pair` untuk mencari kelas tanpa banyak dropdown.
   - Nomor pertandingan berstatus `DRAFT` dapat di-*checkout* berkali-kali menjadi tagihan batch (`INV-ATL-...`).
4. **Paywall Revisi / Pindah Kelas:** Nomor pertandingan yang sudah `PAID_LOCKED` tidak bisa diedit sembarangan; kontingen mengajukan **Tiket Pindah Kelas** (`INV-REV-...`), membayar biaya administrasi revisi, dan perubahan kelas otomatis berlaku begitu disetujui panitia.
5. **Timbang Badan Otomatis:** Di `/admin/weigh-in`, daftar atlet Kyorugi yang sudah lunas otomatis dikelompokkan berdasarkan jadwal sesi meja timbang dan kelas berat badan.

## Operasi turnamen Pengprov TI Jawa Timur

Gunakan Node 22.13+ dan PostgreSQL. Jalankan `pnpm db:push` dari root sebelum menjalankan aplikasi. Perintah ini memasang skema Drizzle, tabel dan fungsi PostgreSQL di `tournament`, serta trigger penguncian dan audit. Jangan menggantinya dengan `drizzle-kit push` saja. Untuk basis data lama, periksa duplikat nama lengkap, tanggal lahir dan gender, serta jadwal yang bentrok sebelum migrasi. Migrasi berhenti bila riwayat keanggotaan tidak dapat ditentukan dengan aman. Atur hari terakhir untuk setiap event lama di `/admin/setup`. Label tanggal bebas tidak dipakai untuk menghitung kunci.

- ADMIN mengelola event, kelas, akun pengguna, pengecualian tim, publikasi, riwayat audit JSON (`/admin/logs` dan `/admin/live?tab=history`), menyelesaikan sengketa, dan mengoreksi data terkunci dengan alasan. Perubahan tanggal atau zona waktu dapat membuka kembali event dan dicatat. Waktu kunci adalah pukul 00.00 Asia/Jakarta pada hari kalender berikutnya secara bawaan. PostgreSQL memeriksa jam saat menulis tanpa bergantung pada cron.
- PANITIA menangani pembayaran, dokumen atlet, timbang, jadwal pertandingan, skor dan permohonan mutasi. ADMIN juga dapat melakukan seluruh tugas PANITIA. KONTINGEN mengelola timnya sendiri. Peran staf berlaku lintas event.
- Saat pemutakhiran, `pnpm db:push` menghapus batas tahun lahir kelas dan menyatukan peran lama (termasuk SUPER_ADMIN) ke tiga peran: ADMIN, PANITIA, dan KONTINGEN. Akun pembaca lama dinonaktifkan sampai ADMIN meninjau peran dan mengaktifkannya di `/admin/users`.
- Pendaftaran publik memilih event terbuka paling baru. Akun kontingen dibuat melalui pendaftaran. Identitas atlet memakai nama, tanggal lahir dan gender. Keanggotaan berlaku menurut tanggal WIB. Nama dan kota tim harus konsisten antar-event. Persetujuan mutasi mengikuti kebijakan saat permohonan dibuat. Bawaan memerlukan kedua tim dengan Admin sebagai penengah. Event dapat memilih persetujuan Admin saja. Untuk peserta individu yang memenuhi syarat, Admin dapat menerapkan mutasi efektif ke pendaftaran terbuka sebelum pertandingan. Setelah penutupan atau pertandingan dimulai, Admin memerlukan alasan dan izin pengecualian event. Peserta yang sudah memiliki hasil tetap mewakili tim semula. Tim asal tetap menangani tagihan pendaftaran.
- Buka `/admin/live` untuk memilih event dan mengunduh templat. Gunakan tanggal YYYY-MM-DD, jam HH:mm lokal, kode kelas, divisi PRESTASI atau PEMULA, kategori usia dan nama sesuai pendaftaran lunas. Gunakan teks pada sel Excel. CSV, TSV, lembar pertama XLSX dan satu tabel DOCX mendukung 1.000 baris dan 2 MB. Pada bagan, jam kosong mulai 08.00 dan bertambah sepuluh menit per baris. Duplikat, peserta ambigu dan konflik waktu yang sama memblokir konfirmasi. Pratinjau berlaku satu jam.
- PDF bagan Competition Area memakai satu halaman per unggahan, judul event yang sama, nomor partai berawalan arena, dan waktu mulai 08.00 ditambah sepuluh menit per nomor berikutnya. Periksa sudut, jadwal dan lawan sebelum konfirmasi. Pemenang mengisi babak berikutnya setelah publikasi. Untuk koreksi berantai, batalkan hasil dari babak terakhir terlebih dahulu. Gunakan templat atau input manual untuk hasil pindai dan nama terpotong.
- Di `/admin/weigh-in`, pilih **Impor Excel / CSV dan jadwal**. Gunakan ID dari profil atlet untuk nama ambigu. Kolom `gender` menerima M atau F. Untuk hasil timbang, isi kg dan periksa berat di luar kelas sebelum menyimpan. Untuk jadwal saja, centang **Hanya jadwal**. Koreksi hasil tersimpan memerlukan konfirmasi dan alasan di meja timbang.
- Mode BOB 2026 membaca Kyorugi Prestasi dari lembar ketiga. Konfirmasi slug event, tanggal dan jam timbang. Berat pendaftaran bukan hasil penimbangan. Periksa hasil di meja timbang. PDF dan BOB dibatasi 5 MB.
- Klasemen menghitung kemenangan pertandingan yang diterbitkan. Sertifikat menunjukkan kemenangan per partai. Cetak laporan per halaman. Tampilan arena diperbarui setiap sepuluh detik.

Jalankan `pnpm test`. Untuk pengujian PostgreSQL, gunakan database uji kosong yang sudah dipasangi skema dengan `pnpm db:push`, lalu tetapkan `TEST_DATABASE_URL`. Data sintetis dibatalkan di akhir transaksi.

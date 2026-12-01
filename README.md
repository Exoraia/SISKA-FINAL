# Portal Sekolah — Sistem Akademik & Kedisiplinan

Aplikasi web manajemen akademik, absensi, keterlambatan, penilaian sikap, prestasi, pelanggaran, surat peringatan, dan audit log untuk lingkungan sekolah.

## Teknologi Utama
- **Backend:** PHP 8.3+, Laravel 13, Inertia.js v2
- **Frontend:** React, TypeScript, Tailwind CSS, Vite (aset produksi sudah tersedia di `public/build/`)
- **Database:** MySQL / MariaDB

## Modul & Peran Pengguna
- **Administrator:** Manajemen pengguna & peran, penugasan guru mapel/piket, Master Data (kelas, siswa, anggota kelas, arsip siswa berhenti/pindah, aturan penilaian & kedisiplinan), serta Riwayat Audit Log.
- **Wali Kelas:** Rekap siswa kelas binaan, kehadiran, penilaian sikap 8 aspek, pelanggaran, keterlambatan, cetak laporan sikap & rapor nilai, serta cetak Surat Peringatan / Pemanggilan Orang Tua (`.docx`).
- **Guru Mata Pelajaran:** Input & impor CSV nilai asesmen, pencatatan prestasi siswa, dan pelaporan pelanggaran siswa.
- **Guru Piket:** Pencatatan dan rekap keterlambatan siswa harian.
- **Sekretaris Kelas:** Pencatatan absensi harian kelas (Sakit, Izin, Alpa).
- **Struktural (Kepala Sekolah / Waka / BK):** Akses pemantauan rekap seluruh kelas.

## Panduan Instalasi & Deploy Produksi
Lihat panduan lengkap langkah demi langkah di [DEPLOY.md](DEPLOY.md).

Ringkasan singkat setelah `git clone`:
```bash
cp .env.example .env
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --class=RoleSeeder --force
php artisan db:seed --class=SettingSeeder --force
php artisan db:seed --class=ClassLevelSeeder --force
php artisan storage:link
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

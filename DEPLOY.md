# Panduan Deploy Produksi - Portal Sekolah

Paket ini sudah menyertakan aset frontend terkompilasi (`public/build/`), sehingga server **tidak wajib** memiliki Node.js/npm.

## Prasyarat Server
- PHP >= 8.3 (ekstensi: `pdo_mysql`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `bcmath`, `fileinfo`, `zip`, `gd`)
- Composer 2.x
- MySQL / MariaDB
- Web Server (Nginx / Apache) dengan Document Root diarahkan ke folder `public/`

## Langkah Deploy

1. **Salin & sesuaikan file environment:**
   ```bash
   cp .env.example .env
   ```
   Ubah konfigurasi penting di `.env`:
   - `APP_NAME="Portal Sekolah"`
   - `APP_ENV=production`
   - `APP_DEBUG=false`
   - `APP_URL=https://domain-sekolah.sch.id`
   - `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`
   - Konfigurasi `MAIL_*` bila fitur reset password via email digunakan.

2. **Install dependensi PHP produksi (tanpa paket dev):**
   ```bash
   composer install --no-dev --optimize-autoloader
   ```

3. **Generate Application Key:**
   ```bash
   php artisan key:generate
   ```

4. **Jalankan migrasi & seeder dasar:**
   ```bash
   php artisan migrate --force
   php artisan db:seed --class=RoleSeeder --force
   php artisan db:seed --class=SettingSeeder --force
   php artisan db:seed --class=ClassLevelSeeder --force
   ```
   *(Opsional, hanya jika ingin mengimpor data awal dari CSV & akun bawaan):*
   ```bash
   php artisan db:seed --class=AdminSeeder --force
   php artisan db:seed --class=CsvDataSeeder --force
   php artisan db:seed --class=SecretarySeeder --force
   ```

5. **Buat symlink storage & atur izin folder:**
   ```bash
   php artisan storage:link
   chmod -R 775 storage bootstrap/cache
   ```

6. **Aktifkan cache produksi Laravel:**
   ```bash
   php artisan config:cache
   php artisan route:cache
   php artisan view:cache
   ```

## Keamanan Pasca-Deploy
- Segera ganti password bawaan akun **Administrator**, **Guru**, dan **Sekretaris Kelas** setelah login pertama.
- Pastikan direktori root web server mengarah ke `public/` agar `.env`, `storage/`, dan `database/` tidak dapat diakses publik.
- Hapus folder `database/data/` setelah impor CSV awal selesai (jika tidak lagi diperlukan).

# Proyek Akhir SJK - Wisanggeni

Topologi: `dbserver` (MariaDB 12.3), `webserver` (Apache + PHP 8.3 — aplikasi PABW **ThriftHub**), `nagios_container` (Nagios Core 4.5.7), dan `garage` (Object Storage untuk backup S3).

Seluruh container dikelompokkan dalam **segmentasi 2 Docker network** (`wisanggeni_frontend` untuk layanan akses HTTP dan `wisanggeni_backend` untuk layanan internal database & object storage) menggunakan nama service/container (`dbserver`, `webserver`, `garage`), tanpa IP hardcoded.

## Anggota Kelompok

| NIM      | Nama                   | Tugas                                                                          |
| -------- | ---------------------- | ------------------------------------------------------------------------------ |
| 25523130 | Sulthan Arya Kusuma    | Konfigurasi Webserver (Apache + PHP) & Integrasi Database                      |
| 25523161 | Haykal Ahmadi Akbar    | Konfigurasi Repositori GitHub & Monitoring (Nagios Core)                       |
| 25523099 | Ramadani Zein Abdullah | Konfigurasi Database Server (MariaDB) & Environment (`.env`)                   |
| 25523263 | Annas Pascal Handoko   | Konfigurasi Network Docker, Pengujian Koneksi Layanan, dan Dokumentasi Proyek  |

## Arsitektur & Port

| Container          | Layanan                         | Port Container | Port Host      | Network                                      |
| ------------------ | ------------------------------- | -------------: | -------------: | -------------------------------------------- |
| `webserver`        | Apache + PHP 8.3 (ThriftHub)    | 80             | 8080           | `wisanggeni_frontend`, `wisanggeni_backend`  |
| `dbserver`         | MariaDB 12.3                    | 3306           | Internal only  | `wisanggeni_backend`                         |
| `nagios_container` | Nagios Core 4.5.7               | 80             | 8000           | `wisanggeni_frontend`, `wisanggeni_backend`  |
| `garage`           | Garage S3 Backup (opsional)     | 3900           | Internal only  | `wisanggeni_backend`                         |

## Cara Menjalankan

1. **Buat jaringan Docker (frontend & backend):**

   ```bash
   docker network create wisanggeni_frontend
   docker network create wisanggeni_backend
   ```

2. **Siapkan file environment (jangan commit file `.env`):**

   - Untuk database MariaDB:
     ```bash
     cp mariadb/.env.example mariadb/.env
     ```
     Isi `MARIADB_ROOT_PASSWORD`, `MARIADB_PASSWORD`, dan `NAGIOS_DB_PASSWORD`.
     (Pastikan `MARIADB_DATABASE=thrifthub`.)

   - Untuk webserver Apache + PHP (ThriftHub):
     ```bash
     cp apache/.env.example apache/.env
     ```
     Isi `DB_PASSWORD` sama dengan `MARIADB_PASSWORD` di `mariadb/.env`.

   - Untuk monitoring MySQL di Nagios:
     ```bash
     cp nagios/objects/dbserver_mysql.cfg.example nagios/objects/dbserver_mysql.cfg
     ```
     Isi password sesuai `NAGIOS_DB_PASSWORD` di `mariadb/.env`.

3. **Jalankan container secara berurutan:**

   - **Database MariaDB:**
     ```bash
     cd mariadb
     docker compose -f docker-compose.db.yml up -d
     ```
     Pada inisialisasi pertama volume kosong, skrip `mariadb/init/01_nagios_user.sh` akan otomatis membuat user monitoring Nagios (`NAGIOS_DB_USER`) dengan hak akses minimal (`USAGE, REPLICATION CLIENT`).

   - **Import skema & data awal ThriftHub (jika database `thrifthub` masih kosong):**
     Gunakan file `01_skema_thrifthub.sql` dan `02_data.sql` yang sudah tersedia di dalam folder `mariadb/` (file backup `.sql` baru lainnya di-ignore oleh Git agar dump database tidak ikut ter-commit):
     ```bash
     docker exec -i dbserver mariadb -uroot -p < 01_skema_thrifthub.sql
     docker exec -i dbserver mariadb -uroot -p < 02_data.sql
     ```

   - **Webserver Apache + PHP (ThriftHub):**
     ```bash
     cd ../apache
     docker compose -f docker-compose.web.yml up -d --build
     ```

   - **Monitoring Nagios Core:**
     ```bash
     cd ../nagios
     docker compose -f docker-compose.nagios.yml up -d --build
     ```
     Image dibangun lewat `nagios/Dockerfile` (sudah menyertakan `check_mysql` dari `monitoring-plugins-standard`) dan direktori `./objects` di-mount langsung ke `/opt/nagios/etc/monitor:ro`, yang otomatis dimuat oleh Nagios tanpa perlu edit manual `nagios.cfg`.

   - **(Opsional) Garage Object Storage untuk backup:**
     ```bash
     cp storage/garage.toml.example storage/garage.toml
     cd ../storage
     docker compose -f docker-compose.storage.yml up -d
     ```

## Akses Aplikasi & Monitoring dari Host

- **Aplikasi Utama (Login, Belanja, Pembayaran QRIS/Bank/E-Wallet/COD, Kasir POS, Stok & Gudang):** `http://localhost:8080/index.html`
- **Halaman Login Alternatif (PHP Native):** `http://localhost:8080/auth.php`
- **REST API JSON Produk:** `http://localhost:8080/api/produk.php`
- **Cek Koneksi Web → DB:** `http://localhost:8080/cek-db.php`
- **Nagios Web UI:** `http://localhost:8000`

## Monitoring Nagios

- **`webserver`**: `PING`, `HTTP` (`/index.html`), dan `Koneksi Web-Database` (`/api/produk.php` memeriksa respons `ok` dari query database `thrifthub`).
- **`dbserver`**: `PING`, `MariaDB Port 3306` (`check_tcp!3306`), dan `MySQL` (`check_mysql` melalui `dbserver_mysql.cfg` yang tidak di-commit).
- **`garage`**: `S3 API` (`check_tcp!3900`).

> Catatan: Pengecekan NRPE sebelumnya memerlukan instalasi manual paket `nagios-nrpe-server` di dalam container `dbserver` sehingga hilang saat container dibuat ulang. Saat ini monitoring `dbserver` menggunakan pengecekan native (`PING`, port `3306`, dan `check_mysql`) agar 100% reproducible lewat Docker Compose.

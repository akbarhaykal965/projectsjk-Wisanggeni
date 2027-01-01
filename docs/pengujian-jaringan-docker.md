# Dokumentasi Konfigurasi Jaringan Docker dan Pengujian Layanan

## 1. Tujuan

Dokumentasi ini menjelaskan konfigurasi jaringan Docker serta hasil pengujian koneksi antara `webserver` (Apache + PHP 8.3 — **ThriftHub**), `dbserver` (MariaDB 12.3), `nagios_container` (Nagios Core 4.5.7), dan `garage` (Object Storage S3) pada proyek SJK kelompok Wisanggeni.

## 2. Konfigurasi Jaringan Docker

Seluruh file Docker Compose (`apache`, `mariadb`, `nagios`, dan `storage`) menggunakan segmentasi 2 Docker network eksternal:

- **Network Frontend:** `wisanggeni_frontend` (driver: `bridge`) — jaringan layanan antarmuka HTTP yang diakses dari host.
- **Network Backend:** `wisanggeni_backend` (driver: `bridge`) — jaringan internal layanan database (`dbserver`) dan object storage (`garage`) agar terisolasi dari akses frontend langsung.

Daftar container yang terhubung:

| Container | Layanan | Port Container | Port Host | Network |
| --- | --- | ---: | ---: | --- |
| `dbserver` | MariaDB 12.3 | 3306 | Internal Docker | `wisanggeni_backend` |
| `webserver` | Apache + PHP 8.3 (ThriftHub) | 80 | 8080 | `wisanggeni_frontend`, `wisanggeni_backend` |
| `nagios_container` | Nagios Core 4.5.7 | 80 | 8000 | `wisanggeni_frontend`, `wisanggeni_backend` |
| `garage` | Garage S3 Backup | 3900 | Internal Docker | `wisanggeni_backend` |

Seluruh container berkomunikasi menggunakan **nama service/container** (`dbserver`, `webserver`, `garage`), bukan IP hardcoded.

## 3. Hasil Pengujian Koneksi & Endpoint

### 3.1 Akses Aplikasi Web ThriftHub dari Host

| Endpoint | HTTP Status | Keterangan |
| --- | ---: | --- |
| `http://localhost:8080/index.html` | 200 | Aplikasi utama ThriftHub (Login, Belanja, Pembayaran, POS, Stok) |
| `http://localhost:8080/auth.php` | 200 | Halaman login alternatif (Sesi + CSRF) |
| `http://localhost:8080/api/produk.php` | 200 | REST API JSON produk (`"status": "ok"`, 8 produk) |
| `http://localhost:8080/cek-db.php` | 200 | `Koneksi ke MariaDB BERHASIL` (`Database: thrifthub`) |

### 3.2 Pengujian dari Container Nagios

- `check_ping -H webserver -w 100.0,20% -c 500.0,60%` → `PING OK`
- `check_http -H webserver -u /index.html` → `HTTP OK: HTTP/1.1 200 OK`
- `check_http -H webserver -u /api/produk.php -s ok` → `HTTP OK: HTTP/1.1 200 OK`
- `check_ping -H dbserver -w 100.0,20% -c 500.0,60%` → `PING OK`
- `check_tcp -H dbserver -p 3306` → `TCP OK`
- `check_tcp -H garage -p 3900` → `TCP OK`

## 4. Validasi Konfigurasi Nagios

Perintah:

`docker exec nagios_container /opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg`

Hasil pemeriksaan:

- Checked 14 services.
- Checked 4 hosts.
- Checked 25 commands.
- Total Warnings: 0.
- Total Errors: 0.

## 5. Penyelesaian Kendala Sebelumnya

1. **Perbedaan Nama Network & Segmentasi Jaringan:** Sebelumnya konfigurasi sempat berbeda antara `wisanggeni_jaringan` dan `wisanggeni`. Kini seluruh file `docker-compose.*.yml` telah diseragamkan menggunakan segmentasi 2 network (`wisanggeni_frontend` untuk akses layanan HTTP dan `wisanggeni_backend` untuk komunikasi internal database & object storage).
2. **Aplikasi Web PABW:** Folder `apache/www/` sebelumnya berisi WordPress standar. Kini telah diganti dengan aplikasi PABW **ThriftHub** (PHP 8.3 + Apache) yang terhubung ke database `thrifthub` di `dbserver`.
3. **Variabel Environment & Kredensial Hardcoded:**
   - `apache/docker-compose.web.yml` kini menggunakan `env_file: .env` dengan template `apache/.env.example`.
   - `mariadb/docker-compose.db.yml` dan `mariadb/.env.example` telah diseragamkan memakai `MARIADB_*` dengan database `thrifthub`.
   - Fallback password hardcoded (`secret123`) telah dihapus dari `cek-db.php` (dan `wp-config.php` ikut terhapus bersama WordPress).
   - Kredensial `check_mysql` Nagios dipindahkan ke `nagios/objects/dbserver_mysql.cfg` (di-ignore Git) dengan template `dbserver_mysql.cfg.example`.
4. **Monitoring `dbserver` (NRPE → Native):** Pengecekan NRPE sebelumnya memerlukan instalasi manual `nagios-nrpe-server` di dalam container `dbserver` sehingga `Connection refused` setelah container dibuat ulang. Kini `dbserver` dipantau dengan `PING`, `check_tcp!3306`, dan `check_mysql`, serta `nagios/docker-compose.nagios.yml` me-mount `./objects` langsung ke `/opt/nagios/etc/monitor:ro`.

# Dokumentasi Konfigurasi Jaringan Docker dan Pengujian Layanan

## 1. Tujuan

Dokumentasi ini menjelaskan konfigurasi jaringan Docker serta hasil pengujian koneksi antara Apache, MariaDB, dan Nagios pada proyek ThriftHub.

## 2. Konfigurasi Jaringan Docker

Jaringan Docker yang digunakan oleh container adalah:

- Nama network: wisanggeni
- Driver: bridge
- Subnet: 172.18.0.0/16
- Gateway: 172.18.0.1

Daftar container yang terhubung:

| Container | Layanan | IP Address |
|---|---|---|
| dbserver | MariaDB | 172.18.0.2 |
| webserver | Apache + PHP | 172.18.0.3 |
| nagios_container | Nagios Core | 172.18.0.4 |

Ketiga container berada pada network yang sama sehingga dapat saling berkomunikasi menggunakan nama container.

## 3. Port Layanan

| Layanan | Port Container | Port Host |
|---|---:|---:|
| Apache | 80 | 8080 |
| MariaDB | 3306 | Internal Docker |
| Nagios | 80 | 8000 |

Aplikasi Apache menggunakan hostname dbserver untuk mengakses MariaDB.

## 4. Hasil Pengujian Koneksi

### 4.1 Pengujian Nagios ke Apache

Perintah:

`docker exec nagios_container /opt/nagios/libexec/check_http -H webserver -u /readme.html`

Hasil:

`HTTP OK: HTTP/1.1 200 OK`

Kesimpulan: Nagios berhasil mengakses halaman Apache.

### 4.2 Pengujian Nagios ke MariaDB

Perintah:

`docker exec nagios_container /usr/lib/nagios/plugins/check_mysql -H dbserver -u nagios -p [PASSWORD]`

Hasil: MariaDB memberikan informasi uptime, jumlah koneksi, dan query.

Kesimpulan: Nagios berhasil terhubung dan melakukan autentikasi ke MariaDB.

Catatan: Password tidak dicantumkan dalam dokumentasi.

### 4.3 Pengujian Koneksi Apache ke MariaDB

Perintah:

`docker exec nagios_container /opt/nagios/libexec/check_http -H webserver -u /cek-db.php -s BERHASIL`

Hasil:

`HTTP OK: HTTP/1.1 200 OK`

Kesimpulan: Halaman cek-db.php mengembalikan teks BERHASIL sehingga pemeriksaan koneksi database melalui aplikasi web berhasil.

## 5. Validasi Konfigurasi Nagios

Perintah:

`docker exec nagios_container /opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg`

Hasil pemeriksaan:

- Checked 15 services.
- Checked 3 hosts.
- Checked 26 commands.
- Total Warnings: 0.
- Total Errors: 0.

Kesimpulan: Konfigurasi Nagios berhasil melewati pemeriksaan validasi tanpa warning dan error.

## 6. Catatan Kendala dan Evaluasi

### 6.1 Pemeriksaan NRPE

Pada awal pengujian, koneksi NRPE ke dbserver menghasilkan Connection refused karena layanan NRPE belum berjalan.

Perbaikan yang dilakukan:
- Menginstal paket nagios-nrpe-server dan nagios-plugins pada container dbserver.
- Menjalankan layanan nagios-nrpe-server.
- Mengatur allowed_hosts agar menerima koneksi dari Nagios.
- Memastikan NRPE mendengarkan pada port 5666.

Pengujian dari container Nagios:

`docker exec nagios_container /opt/nagios/libexec/check_nrpe -H dbserver`

Hasil:

`NRPE v4.1.0`

Kesimpulan: Nagios berhasil terhubung ke layanan NRPE pada dbserver.

### 6.2 Perbedaan Nama Network

File Docker Compose Apache, MariaDB, dan Nagios menggunakan nama network wisanggeni_jaringan, sedangkan ketiga container yang sedang berjalan terhubung ke network wisanggeni.

Konfigurasi ini perlu diselaraskan agar deployment menggunakan Docker Compose dapat berjalan sesuai konfigurasi yang dimaksud.

### 6.3 Variabel Environment MariaDB

File .env.example menggunakan variabel MARIADB_ROOT_PASSWORD, MARIADB_DATABASE, MARIADB_USER, dan MARIADB_PASSWORD. Sementara itu, docker-compose.db.yml menggunakan variabel MYSQL_*.

Nama variabel perlu diselaraskan agar konfigurasi environment dapat digunakan secara konsisten.

## 7. Kesimpulan

Berdasarkan pengujian yang telah dilakukan, ketiga container berhasil terhubung ke network Docker yang sama. Pengujian koneksi Nagios ke Apache, Nagios ke MariaDB, serta pemeriksaan koneksi database melalui Apache berhasil dilakukan.

Validasi konfigurasi Nagios juga menunjukkan nol warning dan nol error. Pemeriksaan NRPE juga berhasil setelah layanan NRPE dijalankan pada container MariaDB dan koneksi dari Nagios berhasil diuji.

Dokumentasi ini dibuat sebagai catatan konfigurasi jaringan, hasil pengujian layanan, dan evaluasi kendala pada proyek ThriftHub.


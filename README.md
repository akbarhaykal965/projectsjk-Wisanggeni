# Proyek Akhir SJK - Wisanggeni

Topologi: dbserver (MariaDB), webserver (Apache + PHP), nagios_container (Nagios Core)

## Anggota Kelompok

| NIM      | Nama                   | Tugas                                                                     |
| -------- | ---------------------- | ------------------------------------------------------------------------- |
| 25523130 | Sulthan Arya Kusuma    | Konfigurasi Webserver (Apache + PHP) & Integrasi Database                 |
| 25523161 | Haykal Ahmadi Akbar    | Konfigurasi Repositori GitHub & Monitoring (Nagios Core)                  |
| 25523099 | Ramadani Zein Abdullah | Konfigurasi Database Server (MariaDB) & Environment (`.env`)              |
| 25523263 | Annas Pascal Handoko | Konfigurasi Network Docker, Pengujian Koneksi Layanan, dan Dokumentasi Proyek |

## Cara Menjalankan

1. **Membuat jaringan Docker:**

   ```bash
   docker network create wisanggeni_jaringan
   ```

2. **Menyalin file konfigurasi environment:**
   Salin file `.env.example` menjadi `.env` pada folder `mariadb`, lalu isi nilai password yang sesuai:

   ```bash
   cp mariadb/.env.example mariadb/.env
   ```

3. **Menjalankan container secara berurutan:**
   - Jalankan database MariaDB di folder `mariadb`:
     ```bash
     cd mariadb
     docker compose -f docker-compose.db.yml up -d
     ```
   - Jalankan webserver Apache + PHP di folder `apache`:
     ```bash
     cd ../apache
     docker compose -f docker-compose.web.yml up -d
     ```
   - Jalankan monitoring Nagios di folder `nagios`:
     ```bash
     cd ../nagios
     docker compose -f docker-compose.nagios.yml up -d
     ```
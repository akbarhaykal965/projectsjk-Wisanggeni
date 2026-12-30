-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1:3307
-- Waktu pembuatan: 27 Nov 2026 pada 10.27
-- Versi server: 10.4.32-MariaDB
-- Versi PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `thrifthub`
--

-- --------------------------------------------------------

--
-- Struktur dari tabel `bagi_hasil`
--

CREATE TABLE `bagi_hasil` (
  `bagi_hasil_id` int(11) NOT NULL,
  `transaksi_id` int(11) NOT NULL,
  `produk_id` int(11) NOT NULL,
  `konsinyasi_id` int(11) NOT NULL,
  `nominal_jual` decimal(12,2) NOT NULL,
  `bagian_toko` decimal(12,2) NOT NULL,
  `bagian_mitra` decimal(12,2) NOT NULL,
  `status_pencairan` varchar(20) NOT NULL DEFAULT 'BELUM_CAIR',
  `tanggal_hitung` datetime NOT NULL DEFAULT current_timestamp()
) ;

--
-- Dumping data untuk tabel `bagi_hasil`
--

INSERT INTO `bagi_hasil` (`bagi_hasil_id`, `transaksi_id`, `produk_id`, `konsinyasi_id`, `nominal_jual`, `bagian_toko`, `bagian_mitra`, `status_pencairan`, `tanggal_hitung`) VALUES
(1, 1, 1, 1, 250000.00, 50000.00, 200000.00, 'SUDAH_CAIR', '2026-10-05 13:25:00'),
(2, 2, 3, 2, 185000.00, 46250.00, 138750.00, 'SUDAH_CAIR', '2026-10-08 19:50:00'),
(3, 3, 5, 1, 275000.00, 55000.00, 220000.00, 'BELUM_CAIR', '2026-10-12 15:15:00'),
(4, 3, 4, 3, 210000.00, 42000.00, 168000.00, 'BELUM_CAIR', '2026-10-12 15:15:00'),
(5, 6, 4, 3, 210000.00, 42000.00, 168000.00, 'BELUM_CAIR', '2026-11-02 17:55:00');

-- --------------------------------------------------------

--
-- Struktur dari tabel `detail_transaksi`
--

CREATE TABLE `detail_transaksi` (
  `transaksi_id` int(11) NOT NULL,
  `produk_id` int(11) NOT NULL,
  `jumlah` int(11) NOT NULL,
  `harga_satuan` decimal(12,2) NOT NULL,
  `subtotal` decimal(12,2) NOT NULL
) ;

--
-- Dumping data untuk tabel `detail_transaksi`
--

INSERT INTO `detail_transaksi` (`transaksi_id`, `produk_id`, `jumlah`, `harga_satuan`, `subtotal`) VALUES
(1, 1, 1, 250000.00, 250000.00),
(1, 2, 1, 120000.00, 120000.00),
(2, 3, 1, 185000.00, 185000.00),
(3, 4, 1, 210000.00, 210000.00),
(3, 5, 1, 275000.00, 275000.00),
(4, 6, 1, 110000.00, 110000.00),
(5, 2, 1, 120000.00, 120000.00),
(5, 6, 1, 110000.00, 110000.00),
(6, 4, 1, 210000.00, 210000.00);

-- --------------------------------------------------------

--
-- Struktur dari tabel `kategori_produk`
--

CREATE TABLE `kategori_produk` (
  `kategori_id` int(11) NOT NULL,
  `nama_kategori` varchar(60) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data untuk tabel `kategori_produk`
--

INSERT INTO `kategori_produk` (`kategori_id`, `nama_kategori`) VALUES
(5, 'Aksesoris & Topi'),
(4, 'Celana & Denim'),
(1, 'Jaket & Outerwear'),
(3, 'Kaos & Sweatshirt'),
(2, 'Kemeja & Flanel');

-- --------------------------------------------------------

--
-- Struktur dari tabel `konsinyasi`
--

CREATE TABLE `konsinyasi` (
  `konsinyasi_id` int(11) NOT NULL,
  `mitra_id` int(11) NOT NULL,
  `tanggal_titip` date NOT NULL,
  `persen_komisi_toko` decimal(5,2) NOT NULL DEFAULT 20.00,
  `status_konsinyasi` varchar(20) NOT NULL DEFAULT 'AKTIF'
) ;

--
-- Dumping data untuk tabel `konsinyasi`
--

INSERT INTO `konsinyasi` (`konsinyasi_id`, `mitra_id`, `tanggal_titip`, `persen_komisi_toko`, `status_konsinyasi`) VALUES
(1, 7, '2026-10-01', 20.00, 'AKTIF'),
(2, 8, '2026-10-05', 25.00, 'AKTIF'),
(3, 7, '2026-10-12', 20.00, 'AKTIF'),
(4, 8, '2026-10-20', 15.00, 'AKTIF'),
(5, 7, '2026-11-01', 20.00, 'SELESAI');

-- --------------------------------------------------------

--
-- Struktur dari tabel `lokasi_gudang`
--

CREATE TABLE `lokasi_gudang` (
  `lokasi_id` int(11) NOT NULL,
  `nama_lokasi` varchar(80) NOT NULL,
  `alamat` varchar(150) NOT NULL,
  `tipe_lokasi` varchar(20) NOT NULL
) ;

--
-- Dumping data untuk tabel `lokasi_gudang`
--

INSERT INTO `lokasi_gudang` (`lokasi_id`, `nama_lokasi`, `alamat`, `tipe_lokasi`) VALUES
(1, 'Gudang Pusat Kaliurang', 'Jl. Kaliurang Km 14, Sleman', 'GUDANG'),
(2, 'Gudang Sortir Seturan', 'Jl. Seturan Raya No. 22, Sleman', 'GUDANG'),
(3, 'Store Gejayan', 'Jl. Affandi Gejayan No. 18, Yogyakarta', 'TOKO'),
(4, 'Store Jakal Bawah', 'Jl. Kaliurang Km 5 No. 45, Sleman', 'TOKO'),
(5, 'Pop-Up Store Prawirotaman', 'Jl. Prawirotaman No. 10, Yogyakarta', 'TOKO');

-- --------------------------------------------------------

--
-- Struktur dari tabel `mutasi_stok`
--

CREATE TABLE `mutasi_stok` (
  `mutasi_id` int(11) NOT NULL,
  `produk_id` int(11) NOT NULL,
  `lokasi_asal_id` int(11) DEFAULT NULL,
  `lokasi_tujuan_id` int(11) NOT NULL,
  `petugas_id` int(11) NOT NULL,
  `jumlah` int(11) NOT NULL,
  `tanggal_mutasi` datetime NOT NULL DEFAULT current_timestamp()
) ;

--
-- Dumping data untuk tabel `mutasi_stok`
--

INSERT INTO `mutasi_stok` (`mutasi_id`, `produk_id`, `lokasi_asal_id`, `lokasi_tujuan_id`, `petugas_id`, `jumlah`, `tanggal_mutasi`) VALUES
(1, 1, NULL, 1, 6, 1, '2026-10-01 09:00:00'),
(2, 1, 1, 3, 6, 1, '2026-10-02 10:30:00'),
(3, 2, NULL, 1, 6, 3, '2026-10-03 11:00:00'),
(4, 2, 1, 3, 6, 1, '2026-10-04 14:15:00'),
(5, 3, NULL, 4, 6, 1, '2026-10-06 09:45:00'),
(6, 5, 1, 3, 6, 1, '2026-10-10 16:00:00');

-- --------------------------------------------------------

--
-- Struktur dari tabel `pengguna`
--

CREATE TABLE `pengguna` (
  `pengguna_id` int(11) NOT NULL,
  `nama` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `peran_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data untuk tabel `pengguna`
--

INSERT INTO `pengguna` (`pengguna_id`, `nama`, `email`, `password_hash`, `no_hp`, `peran_id`) VALUES
(1, 'Zein', 'zein@thrifthub.id', '$2y$10$zEBRs8O4ax2e0hL3cwWGAeFUqEufinvnwxRM1xU//WZMEfgl1xPpa', '081211110001', 1),
(2, 'Pascal', 'pascal@thrifthub.id', '$2y$10$fyNblFN7vs083ws1ne6mNOawK2Dhqwq55Cj0dGt4cXY0K0RncIzda', '081211110002', 1),
(3, 'Haikal', 'haikal@thrifthub.id', '$2y$10$7WqZb6YiN/IQxR98m2TXou1cthnmyj6oaYcTFGX5dXtswjbqb/peK', '081211110003', 1),
(4, 'Sulthan', 'sulthan@thrifthub.id', '$2y$10$DwkmBk2qgZI99B29cW4PdeFIKMprsarTSU7MacaBU/JcrnU5XituS', '081211110004', 1),
(5, 'Vebyan', 'vebyan@thrifthub.id', '$2y$10$Ko1OkuvbvEiebthyZUb1leD29BuAhp5Ao3yvv9JqA0EBqGgx2HFu6', '081211110005', 2),
(6, 'Meswa', 'meswa@thrifthub.id', '$2y$10$ZvlNLJGN7ZCEvT1JiyHpH.ULWzY3moDVEy0WVxXBGqc/mkyftC0Ku', NULL, 3),
(7, 'Ludra', 'ludra@thrifthub.id', '$2y$10$tfbtFjteG9sseYJp0kq5EukZZ7u3RDwd1k5g4ngJI54y.ybuZOBrm', '081211110007', 4),
(8, 'Ricko', 'ricko@thrifthub.id', '$2y$10$5THKxW9eTadSb6PjmH2ZKupVYF2tB/vtH7pvA6P1tfpGyqYHtLma.', NULL, 4);

-- --------------------------------------------------------

--
-- Struktur dari tabel `peran`
--

CREATE TABLE `peran` (
  `peran_id` int(11) NOT NULL,
  `nama_peran` varchar(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data untuk tabel `peran`
--

INSERT INTO `peran` (`peran_id`, `nama_peran`) VALUES
(1, 'ADMIN'),
(3, 'GUDANG'),
(2, 'KASIR'),
(4, 'MITRA_KONSINYASI'),
(5, 'PEMBELI');

-- --------------------------------------------------------

--
-- Struktur dari tabel `produk`
--

CREATE TABLE `produk` (
  `produk_id` int(11) NOT NULL,
  `kode_qr` varchar(50) NOT NULL,
  `nama_produk` varchar(120) NOT NULL,
  `ukuran` varchar(20) NOT NULL,
  `kondisi` varchar(30) NOT NULL,
  `harga_jual` decimal(12,2) NOT NULL,
  `status_produk` varchar(20) NOT NULL DEFAULT 'TERSEDIA',
  `kategori_id` int(11) NOT NULL,
  `konsinyasi_id` int(11) DEFAULT NULL
) ;

--
-- Dumping data untuk tabel `produk`
--

INSERT INTO `produk` (`produk_id`, `kode_qr`, `nama_produk`, `ukuran`, `kondisi`, `harga_jual`, `status_produk`, `kategori_id`, `konsinyasi_id`) VALUES
(1, 'QR-TH-001', 'Jaket Denim Levi Vintage 90s', 'L', 'Grade A (95%)', 250000.00, 'TERJUAL', 1, 1),
(2, 'QR-TH-002', 'Kemeja Flanel Uniqlo Kotak Merah', 'M', 'Like New (98%)', 120000.00, 'TERSEDIA', 2, NULL),
(3, 'QR-TH-003', 'Crewneck Champion Reverse Weave', 'XL', 'Grade A (92%)', 185000.00, 'TERJUAL', 3, 2),
(4, 'QR-TH-004', 'Celana Cargo Carhartt Workwear', '32', 'Grade B (88%)', 210000.00, 'TERSEDIA', 4, 3),
(5, 'QR-TH-005', 'Windbreaker Nike Colorblock 90s', 'L', 'Grade A (94%)', 275000.00, 'TERJUAL', 1, 1),
(6, 'QR-TH-006', 'Kaos Band Nirvana Reprint', 'L', 'Like New (97%)', 110000.00, 'TERSEDIA', 3, NULL),
(7, 'QR-TH-007', 'Topi Corduroy Ralph Lauren Navy', 'All Size', 'Grade A (95%)', 95000.00, 'TERSEDIA', 5, 4),
(8, 'QR-TH-008', 'Jaket Harrington Burberry Klasik', 'M', 'Grade A (93%)', 320000.00, 'TERSEDIA', 1, NULL);

-- --------------------------------------------------------

--
-- Struktur dari tabel `stok_produk`
--

CREATE TABLE `stok_produk` (
  `produk_id` int(11) NOT NULL,
  `lokasi_id` int(11) NOT NULL,
  `jumlah_stok` int(11) NOT NULL DEFAULT 0
) ;

--
-- Dumping data untuk tabel `stok_produk`
--

INSERT INTO `stok_produk` (`produk_id`, `lokasi_id`, `jumlah_stok`) VALUES
(1, 3, 0),
(2, 1, 2),
(2, 3, 1),
(3, 4, 0),
(4, 1, 1),
(4, 3, 1),
(5, 3, 0),
(6, 4, 2),
(7, 2, 1),
(8, 1, 1);

-- --------------------------------------------------------

--
-- Struktur dari tabel `transaksi`
--

CREATE TABLE `transaksi` (
  `transaksi_id` int(11) NOT NULL,
  `kode_transaksi` varchar(40) NOT NULL,
  `tanggal_transaksi` datetime NOT NULL DEFAULT current_timestamp(),
  `kanal` varchar(15) NOT NULL,
  `pembeli_id` int(11) DEFAULT NULL,
  `kasir_id` int(11) DEFAULT NULL,
  `lokasi_id` int(11) NOT NULL,
  `total_harga` decimal(12,2) NOT NULL DEFAULT 0.00,
  `status_pembayaran` varchar(20) NOT NULL DEFAULT 'PENDING'
) ;

--
-- Dumping data untuk tabel `transaksi`
--

INSERT INTO `transaksi` (`transaksi_id`, `kode_transaksi`, `tanggal_transaksi`, `kanal`, `pembeli_id`, `kasir_id`, `lokasi_id`, `total_harga`, `status_pembayaran`) VALUES
(1, 'TRX-20261005-001', '2026-10-05 13:20:00', 'POS', NULL, 5, 3, 370000.00, 'LUNAS'),
(2, 'TRX-20261008-002', '2026-10-08 19:45:00', 'ONLINE', NULL, NULL, 4, 185000.00, 'LUNAS'),
(3, 'TRX-20261012-003', '2026-10-12 15:10:00', 'POS', NULL, 5, 3, 485000.00, 'LUNAS'),
(4, 'TRX-20261015-004', '2026-10-15 20:05:00', 'ONLINE', NULL, NULL, 3, 110000.00, 'LUNAS'),
(5, 'TRX-20261020-005', '2026-10-20 11:30:00', 'POS', NULL, 5, 4, 230000.00, 'LUNAS'),
(6, 'TRX-20261102-006', '2026-11-02 17:50:00', 'ONLINE', NULL, NULL, 3, 210000.00, 'PENDING');

--
-- Indexes for dumped tables
--

--
-- Indeks untuk tabel `bagi_hasil`
--
ALTER TABLE `bagi_hasil`
  ADD PRIMARY KEY (`bagi_hasil_id`),
  ADD KEY `fk_bh_transaksi` (`transaksi_id`),
  ADD KEY `fk_bh_produk` (`produk_id`),
  ADD KEY `fk_bh_konsinyasi` (`konsinyasi_id`);

--
-- Indeks untuk tabel `detail_transaksi`
--
ALTER TABLE `detail_transaksi`
  ADD PRIMARY KEY (`transaksi_id`,`produk_id`),
  ADD KEY `fk_dt_produk` (`produk_id`);

--
-- Indeks untuk tabel `kategori_produk`
--
ALTER TABLE `kategori_produk`
  ADD PRIMARY KEY (`kategori_id`),
  ADD UNIQUE KEY `uq_kategori_nama` (`nama_kategori`);

--
-- Indeks untuk tabel `konsinyasi`
--
ALTER TABLE `konsinyasi`
  ADD PRIMARY KEY (`konsinyasi_id`),
  ADD KEY `fk_konsinyasi_mitra` (`mitra_id`);

--
-- Indeks untuk tabel `lokasi_gudang`
--
ALTER TABLE `lokasi_gudang`
  ADD PRIMARY KEY (`lokasi_id`);

--
-- Indeks untuk tabel `mutasi_stok`
--
ALTER TABLE `mutasi_stok`
  ADD PRIMARY KEY (`mutasi_id`),
  ADD KEY `fk_mutasi_produk` (`produk_id`),
  ADD KEY `fk_mutasi_asal` (`lokasi_asal_id`),
  ADD KEY `fk_mutasi_tujuan` (`lokasi_tujuan_id`),
  ADD KEY `fk_mutasi_petugas` (`petugas_id`);

--
-- Indeks untuk tabel `pengguna`
--
ALTER TABLE `pengguna`
  ADD PRIMARY KEY (`pengguna_id`),
  ADD UNIQUE KEY `uq_pengguna_email` (`email`),
  ADD KEY `fk_pengguna_peran` (`peran_id`);

--
-- Indeks untuk tabel `peran`
--
ALTER TABLE `peran`
  ADD PRIMARY KEY (`peran_id`),
  ADD UNIQUE KEY `uq_peran_nama` (`nama_peran`);

--
-- Indeks untuk tabel `produk`
--
ALTER TABLE `produk`
  ADD PRIMARY KEY (`produk_id`),
  ADD UNIQUE KEY `uq_produk_qr` (`kode_qr`),
  ADD KEY `fk_produk_kategori` (`kategori_id`),
  ADD KEY `fk_produk_konsinyasi` (`konsinyasi_id`);

--
-- Indeks untuk tabel `stok_produk`
--
ALTER TABLE `stok_produk`
  ADD PRIMARY KEY (`produk_id`,`lokasi_id`),
  ADD KEY `fk_stok_lokasi` (`lokasi_id`);

--
-- Indeks untuk tabel `transaksi`
--
ALTER TABLE `transaksi`
  ADD PRIMARY KEY (`transaksi_id`),
  ADD UNIQUE KEY `uq_transaksi_kode` (`kode_transaksi`),
  ADD KEY `fk_transaksi_pembeli` (`pembeli_id`),
  ADD KEY `fk_transaksi_kasir` (`kasir_id`),
  ADD KEY `fk_transaksi_lokasi` (`lokasi_id`);

--
-- AUTO_INCREMENT untuk tabel yang dibuang
--

--
-- AUTO_INCREMENT untuk tabel `bagi_hasil`
--
ALTER TABLE `bagi_hasil`
  MODIFY `bagi_hasil_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `kategori_produk`
--
ALTER TABLE `kategori_produk`
  MODIFY `kategori_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT untuk tabel `konsinyasi`
--
ALTER TABLE `konsinyasi`
  MODIFY `konsinyasi_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `lokasi_gudang`
--
ALTER TABLE `lokasi_gudang`
  MODIFY `lokasi_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `mutasi_stok`
--
ALTER TABLE `mutasi_stok`
  MODIFY `mutasi_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `pengguna`
--
ALTER TABLE `pengguna`
  MODIFY `pengguna_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT untuk tabel `peran`
--
ALTER TABLE `peran`
  MODIFY `peran_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT untuk tabel `produk`
--
ALTER TABLE `produk`
  MODIFY `produk_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `transaksi`
--
ALTER TABLE `transaksi`
  MODIFY `transaksi_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Ketidakleluasaan untuk tabel pelimpahan (Dumped Tables)
--

--
-- Ketidakleluasaan untuk tabel `bagi_hasil`
--
ALTER TABLE `bagi_hasil`
  ADD CONSTRAINT `fk_bh_konsinyasi` FOREIGN KEY (`konsinyasi_id`) REFERENCES `konsinyasi` (`konsinyasi_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_bh_produk` FOREIGN KEY (`produk_id`) REFERENCES `produk` (`produk_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_bh_transaksi` FOREIGN KEY (`transaksi_id`) REFERENCES `transaksi` (`transaksi_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `detail_transaksi`
--
ALTER TABLE `detail_transaksi`
  ADD CONSTRAINT `fk_dt_produk` FOREIGN KEY (`produk_id`) REFERENCES `produk` (`produk_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_dt_transaksi` FOREIGN KEY (`transaksi_id`) REFERENCES `transaksi` (`transaksi_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `konsinyasi`
--
ALTER TABLE `konsinyasi`
  ADD CONSTRAINT `fk_konsinyasi_mitra` FOREIGN KEY (`mitra_id`) REFERENCES `pengguna` (`pengguna_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `mutasi_stok`
--
ALTER TABLE `mutasi_stok`
  ADD CONSTRAINT `fk_mutasi_asal` FOREIGN KEY (`lokasi_asal_id`) REFERENCES `lokasi_gudang` (`lokasi_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_mutasi_petugas` FOREIGN KEY (`petugas_id`) REFERENCES `pengguna` (`pengguna_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_mutasi_produk` FOREIGN KEY (`produk_id`) REFERENCES `produk` (`produk_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_mutasi_tujuan` FOREIGN KEY (`lokasi_tujuan_id`) REFERENCES `lokasi_gudang` (`lokasi_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `pengguna`
--
ALTER TABLE `pengguna`
  ADD CONSTRAINT `fk_pengguna_peran` FOREIGN KEY (`peran_id`) REFERENCES `peran` (`peran_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `produk`
--
ALTER TABLE `produk`
  ADD CONSTRAINT `fk_produk_kategori` FOREIGN KEY (`kategori_id`) REFERENCES `kategori_produk` (`kategori_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_produk_konsinyasi` FOREIGN KEY (`konsinyasi_id`) REFERENCES `konsinyasi` (`konsinyasi_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `stok_produk`
--
ALTER TABLE `stok_produk`
  ADD CONSTRAINT `fk_stok_lokasi` FOREIGN KEY (`lokasi_id`) REFERENCES `lokasi_gudang` (`lokasi_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_stok_produk` FOREIGN KEY (`produk_id`) REFERENCES `produk` (`produk_id`) ON UPDATE CASCADE;

--
-- Ketidakleluasaan untuk tabel `transaksi`
--
ALTER TABLE `transaksi`
  ADD CONSTRAINT `fk_transaksi_kasir` FOREIGN KEY (`kasir_id`) REFERENCES `pengguna` (`pengguna_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_transaksi_lokasi` FOREIGN KEY (`lokasi_id`) REFERENCES `lokasi_gudang` (`lokasi_id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_transaksi_pembeli` FOREIGN KEY (`pembeli_id`) REFERENCES `pengguna` (`pengguna_id`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

Set-Location $PSScriptRoot

$tgl = Get-Date -Format "yyyyMMdd-HHmm"
$namaFile = "appdb.sql.gz"
$tujuanS3 = "s3://backup-sjk/harian/appdb-$tgl.sql.gz"

# 1. Dump database appdb dari dbserver (memakai MYSQL_ROOT_PASSWORD)
docker exec dbserver sh -c 'mariadb-dump -uroot -p$MYSQL_ROOT_PASSWORD --single-transaction appdb | gzip > /tmp/appdb.sql.gz'

# 2. Salin ke folder backup lokal
docker cp dbserver:/tmp/appdb.sql.gz .\$namaFile

# 3. Unggah ke bucket Garage melalui jaringan wisanggeni
docker run --rm --network wisanggeni -v "${PWD}:/aws" --env-file .env amazon/aws-cli --endpoint-url http://garage:3900 s3 cp $namaFile $tujuanS3

# 4. Hapus file sementara di container dan lokal
docker exec dbserver sh -c 'rm -f /tmp/appdb.sql.gz'
Remove-Item .\$namaFile -ErrorAction SilentlyContinue

# 5. Tampilkan isi bucket untuk verifikasi
docker run --rm --network wisanggeni -v "${PWD}:/aws" --env-file .env amazon/aws-cli --endpoint-url http://garage:3900 s3 ls s3://backup-sjk/harian/
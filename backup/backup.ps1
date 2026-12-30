Set-Location $PSScriptRoot
$tgl = Get-Date -Format "yyyyMMdd-HHmm"

docker exec dbserver sh -c 'mariadb-dump -uroot -p$MYSQL_ROOT_PASSWORD --single-transaction appdb | gzip > /tmp/appdb.sql.gz'
docker cp dbserver:/tmp/appdb.sql.gz .\appdb.sql.gz

docker run --rm --network wisanggeni -v "${PWD}:/aws" --env-file .env amazon/aws-cli --endpoint-url http://garage:3900 s3 cp appdb.sql.gz "s3://backup-sjk/harian/appdb-$tgl.sql.gz"
docker run --rm --network wisanggeni -v "${PWD}:/aws" --env-file .env amazon/aws-cli --endpoint-url http://garage:3900 s3 ls s3://backup-sjk/harian/

docker exec dbserver sh -c 'rm /tmp/appdb.sql.gz'
Remove-Item .\appdb.sql.gz

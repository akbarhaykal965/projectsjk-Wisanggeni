<?php
declare(strict_types=1);

/**
 * Pure-PHP AWS Signature V4 client untuk Garage S3 Object Storage
 * Tanpa ketergantungan library eksternal / Composer.
 */
function garageConfig(): array
{
    return [
        'endpoint'   => rtrim((string) getenv('GARAGE_ENDPOINT'), '/'),
        'region'     => (string) (getenv('GARAGE_REGION') ?: 'garage'),
        'bucket'     => (string) getenv('GARAGE_BUCKET'),
        'access_key' => (string) getenv('GARAGE_ACCESS_KEY'),
        'secret_key' => (string) getenv('GARAGE_SECRET_KEY'),
    ];
}

function garageIsConfigured(): bool
{
    $cfg = garageConfig();
    return $cfg['endpoint'] !== ''
        && $cfg['bucket'] !== ''
        && $cfg['access_key'] !== ''
        && $cfg['secret_key'] !== '';
}

function garageCanonicalUri(string $bucket, string $objectKey): string
{
    $parts = array_filter(explode('/', ltrim($objectKey, '/')), static fn (string $s): bool => $s !== '');
    $encoded = array_map(static fn (string $s): string => rawurlencode($s), $parts);
    return '/' . rawurlencode($bucket) . '/' . implode('/', $encoded);
}

/**
 * Kirim request S3 yang sudah ditandatangani dengan AWS Signature V4 (path-style).
 *
 * @return array{ok:bool,status:int,body:string,content_type:string,error:string}
 */
function garageSignedRequest(string $method, string $objectKey, string $payload = '', string $contentType = ''): array
{
    $cfg = garageConfig();
    if (!garageIsConfigured()) {
        return ['ok' => false, 'status' => 500, 'body' => '', 'content_type' => '', 'error' => 'Garage S3 belum dikonfigurasi.'];
    }

    $parsed = parse_url($cfg['endpoint']);
    $host = ($parsed['host'] ?? 'garage') . (isset($parsed['port']) ? ':' . $parsed['port'] : '');
    $canonicalUri = garageCanonicalUri($cfg['bucket'], $objectKey);
    $url = $cfg['endpoint'] . $canonicalUri;

    $amzDate = gmdate('Ymd\THis\Z');
    $dateStamp = gmdate('Ymd');
    $payloadHash = hash('sha256', $payload);

    $headers = [
        'host'                 => $host,
        'x-amz-content-sha256' => $payloadHash,
        'x-amz-date'           => $amzDate,
    ];
    if ($contentType !== '') {
        $headers['content-type'] = $contentType;
    }
    ksort($headers);

    $canonicalHeaders = '';
    foreach ($headers as $k => $v) {
        $canonicalHeaders .= $k . ':' . trim($v) . "\n";
    }
    $signedHeaders = implode(';', array_keys($headers));

    $canonicalRequest = implode("\n", [
        strtoupper($method),
        $canonicalUri,
        '',
        $canonicalHeaders,
        $signedHeaders,
        $payloadHash,
    ]);

    $service = 's3';
    $credentialScope = "{$dateStamp}/{$cfg['region']}/{$service}/aws4_request";
    $stringToSign = implode("\n", [
        'AWS4-HMAC-SHA256',
        $amzDate,
        $credentialScope,
        hash('sha256', $canonicalRequest),
    ]);

    $kDate    = hash_hmac('sha256', $dateStamp, 'AWS4' . $cfg['secret_key'], true);
    $kRegion  = hash_hmac('sha256', $cfg['region'], $kDate, true);
    $kService = hash_hmac('sha256', $service, $kRegion, true);
    $kSigning = hash_hmac('sha256', 'aws4_request', $kService, true);
    $signature = hash_hmac('sha256', $stringToSign, $kSigning);

    $authorization = sprintf(
        'AWS4-HMAC-SHA256 Credential=%s/%s, SignedHeaders=%s, Signature=%s',
        $cfg['access_key'],
        $credentialScope,
        $signedHeaders,
        $signature
    );

    $curlHeaders = [
        'Host: ' . $host,
        'X-Amz-Date: ' . $amzDate,
        'X-Amz-Content-Sha256: ' . $payloadHash,
        'Authorization: ' . $authorization,
    ];
    if ($contentType !== '') {
        $curlHeaders[] = 'Content-Type: ' . $contentType;
    }

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => strtoupper($method),
        CURLOPT_HTTPHEADER     => $curlHeaders,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT        => 15,
    ]);
    if (strtoupper($method) === 'PUT') {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
    }

    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $respContentType = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($body === false) {
        return ['ok' => false, 'status' => 0, 'body' => '', 'content_type' => '', 'error' => $curlErr ?: 'Koneksi ke Garage S3 gagal.'];
    }

    return [
        'ok'           => $status >= 200 && $status < 300,
        'status'       => $status,
        'body'         => $body,
        'content_type' => $respContentType,
        'error'        => $status >= 200 && $status < 300 ? '' : "Garage S3 merespons HTTP {$status}",
    ];
}

function garagePutObject(string $objectKey, string $binaryData, string $contentType): array
{
    return garageSignedRequest('PUT', $objectKey, $binaryData, $contentType);
}

function garageGetObject(string $objectKey): array
{
    return garageSignedRequest('GET', $objectKey);
}

function garageDeleteObject(string $objectKey): array
{
    return garageSignedRequest('DELETE', $objectKey);
}

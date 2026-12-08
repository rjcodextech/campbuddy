<?php

namespace App\Support;

use App\Rules\NotPrivateNetworkUrl;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * Safely fetches an external image URL (or validates an uploaded image) and
 * persists a local copy on the public storage disk so attendee pages, PWA
 * offline cache, native apps, and Social Studio canvases never depend on
 * external hotlinks or CORS headers.
 */
class RemoteImageFetcher
{
    public const MAX_BYTES = 4 * 1024 * 1024;

    private const MIME_TO_EXT = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'image/avif' => 'avif',
        'image/x-icon' => 'ico',
        'image/vnd.microsoft.icon' => 'ico',
        'image/svg+xml' => 'svg',
    ];

    private const SIZE_QUERY_KEYS = [
        'w', 'h', 'width', 'height', 'resize', 'fit', 'crop', 'sz', 'size',
        'imwidth', 'imheight', 'quality', 'q', 'dpr',
    ];

    /**
     * Build ordered image URL candidates: try full-size / unsized variants first
     * (stripping WordPress "-300x200" suffixes, Photon i0.wp.com proxy, and resize
     * query parameters), then cleanly fall back to the exact original URL.
     *
     * @return list<string>
     */
    public static function candidatesFor(string $url): array
    {
        $cleanUrl = SafeUrl::web($url);
        if ($cleanUrl === null) {
            return [];
        }

        $parts = parse_url($cleanUrl);
        $host = strtolower((string) ($parts['host'] ?? ''));

        // Gravatar without ?s= shrinks to 80px; keep Gravatar URLs intact.
        if ($host === 'gravatar.com' || str_ends_with($host, '.gravatar.com')) {
            return [$cleanUrl];
        }

        $candidates = [];

        // Strip Jetpack Photon CDN prefix (https://i0.wp.com/example.com/...)
        $unphoton = (string) preg_replace('#^https?://i\d+\.wp\.com/#i', 'https://', $cleanUrl);
        $stripQuery = function (string $u): string {
            $p = parse_url($u);
            if (! is_array($p) || empty($p['query'])) {
                return $u;
            }
            parse_str($p['query'], $params);
            $kept = [];
            foreach ($params as $k => $v) {
                $lk = strtolower((string) $k);
                if (in_array($lk, self::SIZE_QUERY_KEYS, true) || $lk === 's') {
                    continue;
                }
                if ($lk === 'ssl' && (string) $v === '1' && count($params) <= 3) {
                    continue;
                }
                $kept[$k] = $v;
            }
            $base = ($p['scheme'] ?? 'https').'://'.($p['host'] ?? '')
                .(isset($p['port']) ? ':'.$p['port'] : '')
                .($p['path'] ?? '');

            return $kept !== [] ? $base.'?'.http_build_query($kept) : $base;
        };
        $stripPathSize = function (string $u): string {
            $p = parse_url($u);
            if (! is_array($p)) {
                return $u;
            }
            $path = (string) ($p['path'] ?? '');
            $unsizedPath = (string) preg_replace('/-\d{2,5}x\d{2,5}(\.(?:png|jpe?g|webp|gif|avif))$/i', '$1', $path);
            if ($unsizedPath === $path) {
                return $u;
            }
            $rebuilt = ($p['scheme'] ?? 'https').'://'.($p['host'] ?? '')
                .(isset($p['port']) ? ':'.$p['port'] : '')
                .$unsizedPath;

            return isset($p['query']) && $p['query'] !== '' ? $rebuilt.'?'.$p['query'] : $rebuilt;
        };

        foreach ([
            $stripQuery($stripPathSize($unphoton)),
            $stripPathSize($stripQuery($cleanUrl)),
            $stripPathSize($cleanUrl),
            $stripQuery($cleanUrl),
            $unphoton,
            $cleanUrl,
        ] as $candidate) {
            $safe = SafeUrl::web($candidate);
            if ($safe !== null && ! in_array($safe, $candidates, true)) {
                $candHost = (string) parse_url($safe, PHP_URL_HOST);
                if ($candHost !== '' && ! NotPrivateNetworkUrl::isPrivateHost($candHost)) {
                    $candidates[] = $safe;
                }
            }
        }

        return $candidates;
    }

    /**
     * @return array{disk: string, path: string, mime_type: string, url: string}
     */
    public static function fetchToPublicDisk(string $url, string $directory, bool $allowSvg = true): array
    {
        $cleanUrl = SafeUrl::web($url);
        if ($cleanUrl === null) {
            throw new RuntimeException('Please enter a valid http:// or https:// image URL.');
        }

        $host = (string) parse_url($cleanUrl, PHP_URL_HOST);
        if ($host === '' || NotPrivateNetworkUrl::isPrivateHost($host)) {
            throw new RuntimeException('That URL points to a private or reserved network address, which is not allowed.');
        }

        $candidates = self::candidatesFor($cleanUrl);
        if ($candidates === []) {
            $candidates = [$cleanUrl];
        }

        $lastError = null;
        foreach ($candidates as $candidate) {
            try {
                $response = WordCampRelay::request($candidate, 12)
                    ->withHeaders(['Accept' => 'image/*,*/*;q=0.8'])
                    ->get(WordCampRelay::url($candidate), WordCampRelay::query($candidate));

                if (! $response->successful()) {
                    $lastError = new RuntimeException("Could not fetch image: server returned HTTP {$response->status()}.");

                    continue;
                }

                return self::storeBytes($response->body(), (string) $response->header('Content-Type'), $directory, $allowSvg, $candidate);
            } catch (RuntimeException $e) {
                $lastError = $e;
            } catch (Throwable $e) {
                $lastError = new RuntimeException('Could not fetch image from that URL: '.FetchError::describe($e), 0, $e);
            }
        }

        throw $lastError ?? new RuntimeException('Could not fetch image from that URL.');
    }

    /**
     * @return array{disk: string, path: string, mime_type: string, url: string}
     */
    public static function storeUploadedFile(UploadedFile $file, string $directory, bool $allowSvg = true): array
    {
        if (! $file->isValid()) {
            throw new RuntimeException('The uploaded image could not be read.');
        }

        if (($file->getSize() ?? 0) > self::MAX_BYTES) {
            throw new RuntimeException('Image must be 4 MB or smaller.');
        }

        $bytes = $file->get();
        if (! is_string($bytes) || $bytes === '') {
            throw new RuntimeException('The uploaded image file is empty.');
        }

        return self::storeBytes($bytes, (string) ($file->getMimeType() ?? ''), $directory, $allowSvg);
    }

    /**
     * Store an already fetched/local file into another public path (used when syncing
     * an event-level uploaded sponsor logo into the shared Sponsor Logo Repository).
     *
     * @return array{disk: string, path: string, mime_type: string, url: string}
     */
    public static function copyPublicFile(string $sourcePath, string $targetDirectory, ?string $mimeType = null): array
    {
        $disk = Storage::disk('public');
        if (! $disk->exists($sourcePath)) {
            throw new RuntimeException('Source image file no longer exists.');
        }

        $bytes = $disk->get($sourcePath);

        return self::storeBytes($bytes, $mimeType ?? '', $targetDirectory, true);
    }

    /**
     * @return array{disk: string, path: string, mime_type: string, url: string}
     */
    public static function storeBytes(string $bytes, string $declaredMime, string $directory, bool $allowSvg = true, ?string $urlHint = null): array
    {
        if ($bytes === '') {
            throw new RuntimeException('The fetched file is empty.');
        }

        if (strlen($bytes) > self::MAX_BYTES) {
            throw new RuntimeException('Image is larger than the 4 MB limit.');
        }

        $sniffed = self::sniffMime($bytes, $declaredMime, $urlHint);
        if ($sniffed === null || ! isset(self::MIME_TO_EXT[$sniffed])) {
            throw new RuntimeException('The URL did not return a supported image (PNG, JPG, WebP, GIF, AVIF, ICO, or SVG).');
        }

        if ($sniffed === 'image/svg+xml') {
            if (! $allowSvg || ! SvgGuard::isSafe($bytes)) {
                throw new RuntimeException('SVG image was rejected by the security check.');
            }
        }

        $ext = self::MIME_TO_EXT[$sniffed];
        $dir = trim($directory, '/');
        $path = "{$dir}/".Str::uuid().'.'.$ext;

        $disk = Storage::disk('public');
        if (! $disk->put($path, $bytes)) {
            throw new RuntimeException('Failed to save the image to storage.');
        }

        return [
            'disk' => 'public',
            'path' => $path,
            'mime_type' => $sniffed,
            'url' => $disk->url($path),
        ];
    }

    private static function sniffMime(string $bytes, string $declaredMime, ?string $urlHint = null): ?string
    {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detected = strtolower((string) $finfo->buffer($bytes));
        $declared = strtolower(trim(explode(';', $declaredMime)[0]));

        if (str_contains($detected, 'svg') || (str_contains($detected, 'text/plain') && str_contains(strtolower(substr($bytes, 0, 512)), '<svg')) || (str_contains($detected, 'xml') && str_contains(strtolower(substr($bytes, 0, 512)), '<svg'))) {
            return 'image/svg+xml';
        }

        if (isset(self::MIME_TO_EXT[$detected])) {
            return $detected;
        }

        if (isset(self::MIME_TO_EXT[$declared]) && $declared !== 'image/svg+xml') {
            return $declared;
        }

        if ($urlHint !== null && preg_match('/\.svg(?:\?|$)/i', $urlHint) && str_contains(strtolower($bytes), '<svg')) {
            return 'image/svg+xml';
        }

        return null;
    }
}

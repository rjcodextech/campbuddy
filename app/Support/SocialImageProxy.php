<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Sponsor logos, the site's artwork and its font files on a WordCamp site
 * come without CORS headers, so a browser canvas that draws them can't be
 * saved as a PNG. The Social media page asks for them through this:
 * CampBuddy fetches the file once (only from WordCamp / WordPress.com /
 * Gravatar hosts, only images or .woff/.woff2 fonts, at most 4 MB, never
 * SVG), keeps a copy, and serves it from its own address.
 */
class SocialImageProxy
{
    public const HOSTS = ['wordcamp.org', 'wordpress.org', 'wordpress.com', 'wp.com', 'gravatar.com', 'w.org'];

    private const MAX_BYTES = 4 * 1024 * 1024;

    public static function allowed(string $url, ?Event $event = null): bool
    {
        if (str_starts_with($url, '/storage/') && ! str_contains($url, '..')) {
            return true;
        }

        $parts = parse_url($url);
        if (! in_array($parts['scheme'] ?? '', ['http', 'https'], true) || empty($parts['host'])) {
            return false;
        }
        $host = strtolower($parts['host']);
        foreach (self::HOSTS as $allowed) {
            if ($host === $allowed || str_ends_with($host, '.'.$allowed)) {
                return true;
            }
        }

        $appHost = strtolower((string) parse_url(config('app.url', ''), PHP_URL_HOST));
        if ($appHost && ($host === $appHost || str_ends_with($host, '.'.$appHost))) {
            return true;
        }
        if (app()->environment('local', 'testing') && in_array($host, ['localhost', '127.0.0.1'], true)) {
            return true;
        }

        if ($event !== null && self::urlBelongsToEvent($url, $event)) {
            return true;
        }

        try {
            $eventHosts = Event::whereNotNull('source_site_url')
                ->pluck('source_site_url')
                ->map(fn ($u) => strtolower((string) parse_url((string) $u, PHP_URL_HOST)))
                ->filter()
                ->unique();

            foreach ($eventHosts as $eventHost) {
                if ($host === $eventHost || str_ends_with($host, '.'.$eventHost)) {
                    return true;
                }
            }
        } catch (Throwable) {
            // DB not reachable during early boot
        }

        return false;
    }

    /** Allow third-party sponsor/speaker CDN URLs that already appear on this event's own records. */
    private static function urlBelongsToEvent(string $url, Event $event): bool
    {
        // Reject private/loopback SSRF targets using the same guard as WordCamp URLs.
        if (SafeUrl::web($url) === null) {
            return false;
        }

        $targetHost = strtolower((string) parse_url($url, PHP_URL_HOST));
        if ($targetHost === '') {
            return false;
        }

        $hosts = [];
        $collect = static function ($value) use (&$collect, &$hosts): void {
            if (is_array($value)) {
                array_walk($value, $collect);
            } elseif (is_string($value) && preg_match('#^https?://#i', $value)) {
                $h = strtolower((string) parse_url($value, PHP_URL_HOST));
                if ($h !== '') {
                    $hosts[$h] = true;
                }
            }
        };

        try {
            foreach (['sponsors', 'speakers', 'organizers', 'volunteers'] as $kind) {
                $collect(EventData::get($event->id, $kind) ?? []);
            }
            $collect($event->site_theme ?? []);
            $collect(\App\Models\EventImageOverride::where('event_id', $event->id)->pluck('source_url')->all());
            $collect(\App\Models\SponsorLogo::whereNotNull('source_url')->pluck('source_url')->all());
        } catch (Throwable) {
            return false;
        }

        return isset($hosts[$targetHost]);
    }

    /** A copy no event uses any more is removed once it is older than this. */
    public const KEEP_HOURS = 24;

    /**
     * Removes only the copies no listed event uses any more (a sponsor taken
     * off, artwork changed, an event archived), once older than `$hours` (so a
     * page open at midnight keeps working). Every copy a listed event still
     * uses stays, however old: it never has to be fetched from the WordCamp
     * site again. Type files whose copy is gone go too.
     *
     * @param  ?list<string>  $inUse  addresses still used (default: inUse())
     * @return array{files: int, bytes: int, kept: int} what was (or, with $dryRun, would be) removed, and how many stay
     */
    public static function prune(int $hours = self::KEEP_HOURS, bool $dryRun = false, ?array $inUse = null): array
    {
        $disk = Storage::disk('local');
        $keep = array_flip(array_map(fn ($url) => 'social-cache/'.sha1($url), $inUse ?? self::inUse()));
        $cutoff = now()->subHours($hours)->getTimestamp();
        $files = 0;
        $bytes = 0;
        $kept = 0;
        foreach ($disk->files('social-cache') as $path) {
            if (str_ends_with($path, '.type')) {
                continue;
            }
            if (isset($keep[$path]) || $disk->lastModified($path) >= $cutoff) {
                $kept++;

                continue;
            }
            $bytes += $disk->size($path);
            $files++;
            if (! $dryRun) {
                $disk->delete([$path, $path.'.type']);
            }
        }
        // A type file whose copy is already gone.
        foreach ($disk->files('social-cache') as $path) {
            if (str_ends_with($path, '.type') && ! $disk->exists(substr($path, 0, -5)) && ! $dryRun) {
                $disk->delete($path);
            }
        }

        // Automatic 30-day post-event cache purge: delete branding storage and application cache
        // for events whose retention window (30 days after event end) has passed.
        $publicDisk = Storage::disk('public');
        Event::query()->get()->filter(fn (Event $event) => EventTime::isOver($event) && ! EventTime::retained($event))->each(function (Event $event) use ($publicDisk, $dryRun, &$files, &$bytes) {
            $dir = "branding/{$event->id}";
            if ($publicDisk->directoryExists($dir) || $publicDisk->exists($dir)) {
                foreach ($publicDisk->allFiles($dir) as $f) {
                    try {
                        $bytes += $publicDisk->size($f);
                    } catch (Throwable) {}
                    $files++;
                }
                if (! $dryRun) {
                    $publicDisk->deleteDirectory($dir);
                }
            }
            if (! $dryRun) {
                EventData::forget($event->id);
            }
        });

        return ['files' => $files, 'bytes' => $bytes, 'kept' => $kept];
    }

    /**
     * Pre-warms/caches image URLs locally with retry on network error.
     *
     * @param string|list<string> $urls
     * @return int count of successfully cached images
     */
    public static function warm(string|array $urls): int
    {
        $urls = is_array($urls) ? $urls : [$urls];
        $disk = Storage::disk('local');
        $saved = 0;

        foreach (array_unique(array_filter($urls)) as $url) {
            if (! self::allowed($url)) {
                continue;
            }
            $path = 'social-cache/'.sha1($url);
            if ($disk->exists($path)) {
                $saved++;
                continue;
            }
            if (self::cacheRemoteAsset($url, $path, false, true)) {
                $saved++;
            }
        }

        return $saved;
    }

    /**
     * Every address the Social media pages of retained events can ask this proxy
     * for: sponsor logos, speakers' and sessions' photos, and the site's
     * artwork (in use or not) and font files. Retained = within 30 days of event end.
     *
     * @return list<string>
     */
    public static function inUse(): array
    {
        $urls = [];
        $collect = function ($value) use (&$collect, &$urls) {
            if (is_array($value)) {
                array_walk($value, $collect);
            } elseif (is_string($value) && preg_match('#^https?://#i', $value)) {
                $urls[$value] = true;
            }
        };
        Event::whereIn('status', ['approved', 'active'])->get()
            ->filter(fn (Event $event) => EventTime::retained($event))
            ->each(function (Event $event) use ($collect) {
                try {
                    $collect([SocialKit::sponsors($event), SocialKit::speakers($event), SocialKit::schedule($event), $event->site_theme]);
                } catch (Throwable $e) {
                    report($e);
                }
            });

        return array_keys($urls);
    }

    public static function respond(string $url, ?Event $event = null): Response
    {
        if ($local = self::serveOwnPublicStorage($url)) {
            return $local;
        }

        abort_unless(self::allowed($url, $event), 404);

        $path = 'social-cache/'.sha1($url);
        $disk = Storage::disk('local');

        if (! $disk->exists($path)) {
            $font = (bool) preg_match('/\.(woff2?)$/i', (string) parse_url($url, PHP_URL_PATH), $ext);
            $fontType = $font ? (strtolower($ext[1]) === 'woff2' ? 'font/woff2' : 'font/woff') : null;
            abort_unless(self::cacheRemoteAsset($url, $path, $font, false, $fontType, $event), 404);
        }

        return response($disk->get($path), 200, [
            'Content-Type' => $disk->get($path.'.type') ?: 'image/png',
            'Cache-Control' => 'private, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
            'Access-Control-Allow-Origin' => '*',
            'Access-Control-Allow-Methods' => 'GET, OPTIONS',
        ]);
    }

    private static function serveOwnPublicStorage(string $url): ?Response
    {
        $urlPath = (string) parse_url($url, PHP_URL_PATH);
        if (! str_starts_with($urlPath, '/storage/')) {
            return null;
        }

        $relative = ltrim(substr($urlPath, strlen('/storage/')), '/');
        if ($relative === '' || str_contains($relative, '..')) {
            return null;
        }

        $ext = strtolower(pathinfo($relative, PATHINFO_EXTENSION));
        $types = [
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'webp' => 'image/webp',
            'avif' => 'image/avif',
            'ico' => 'image/x-icon',
            'svg' => 'image/svg+xml',
        ];
        $publicDisk = Storage::disk('public');
        if (! isset($types[$ext]) || ! $publicDisk->exists($relative)) {
            return null;
        }

        return response($publicDisk->get($relative), 200, [
            'Content-Type' => $types[$ext],
            'Cache-Control' => 'private, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
            'Access-Control-Allow-Origin' => '*',
            'Access-Control-Allow-Methods' => 'GET, OPTIONS',
        ]);
    }

    private static function cacheRemoteAsset(string $url, string $cachePath, bool $font, bool $withRetry, ?string $fontType = null, ?Event $event = null): bool
    {
        $disk = Storage::disk('local');
        $candidates = $font ? [$url] : (RemoteImageFetcher::candidatesFor($url) ?: [$url]);

        foreach ($candidates as $candidate) {
            if (! self::allowed($candidate, $event)) {
                continue;
            }
            try {
                $client = WordCampRelay::request($candidate, 10);
                if ($withRetry) {
                    $client = $client->retry(2, 200);
                }
                $response = $client->get(WordCampRelay::url($candidate), WordCampRelay::query($candidate));
            } catch (Throwable) {
                continue;
            }
            if (! $response->successful()) {
                continue;
            }

            $body = $response->body();
            if (strlen($body) > self::MAX_BYTES || $body === '') {
                continue;
            }

            $type = $font ? (string) $fontType : self::detectImageMime($body, (string) $response->header('Content-Type'), $candidate);
            if ($type === null || ($type === 'image/svg+xml' && ! SvgGuard::isSafe($body))) {
                continue;
            }

            if ($font || str_starts_with($type, 'image/')) {
                $disk->put($cachePath, $body);
                $disk->put($cachePath.'.type', $type);

                return true;
            }
        }

        return false;
    }

    private static function detectImageMime(string $bytes, string $declaredHeader, string $url): ?string
    {
        $declared = strtolower(trim(explode(';', $declaredHeader)[0]));
        if (str_starts_with($declared, 'image/')) {
            return $declared;
        }

        // Fall back to byte inspection when a CDN serves images as application/octet-stream.
        try {
            $finfo = new \finfo(FILEINFO_MIME_TYPE);
            $detected = strtolower((string) $finfo->buffer($bytes));
            if (str_starts_with($detected, 'image/')) {
                return $detected;
            }
            if ((str_contains($detected, 'xml') || str_contains($detected, 'text/plain') || preg_match('/\.svg(?:\?|$)/i', $url)) && str_contains(strtolower(substr($bytes, 0, 512)), '<svg')) {
                return 'image/svg+xml';
            }
        } catch (Throwable) {
        }

        return null;
    }
}

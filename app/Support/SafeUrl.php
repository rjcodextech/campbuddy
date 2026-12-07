<?php

namespace App\Support;

/**
 * Third-party data (a scraped attendee link, an avatar address) ends up as an
 * href or an image source in CampBuddy's own pages. A `javascript:` or `data:`
 * value there would run in CampBuddy's origin, so only web addresses pass.
 */
class SafeUrl
{
    /** The address if it is an http(s) web address, otherwise null. */
    public static function web(mixed $url): ?string
    {
        if (! is_string($url)) {
            return null;
        }

        $url = trim($url);

        return preg_match('#^https?://[^\s<>"\']+$#i', $url) === 1 && strlen($url) <= 500 ? $url : null;
    }

    /** Accepts web http(s) URLs and CampBuddy's own /storage/ image paths. */
    public static function image(mixed $url): ?string
    {
        if (! is_string($url)) {
            return null;
        }

        $trimmed = trim($url);
        if (str_starts_with($trimmed, '/storage/') && ! str_contains($trimmed, '..')) {
            return preg_match('#^/storage/[^\s<>"\']+$#', $trimmed) === 1 && strlen($trimmed) <= 500 ? $trimmed : null;
        }

        return self::web($trimmed);
    }
}

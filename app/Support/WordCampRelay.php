<?php

namespace App\Support;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use LogicException;

class WordCampRelay
{
    /** The list of upcoming WordCamps. Keep in step with cloudflare/wordcamp-relay/worker.mjs. */
    private const DISCOVERY_HOST = 'events.wordpress.org';

    public static function request(string $targetUrl, int $timeout): PendingRequest
    {
        return self::authorize(Http::timeout($timeout), $targetUrl);
    }

    public static function authorize(PendingRequest $request, string $targetUrl): PendingRequest
    {
        return self::shouldRelay($targetUrl) ? $request->withToken(self::token()) : $request;
    }

    public static function url(string $targetUrl): string
    {
        if (! self::shouldRelay($targetUrl)) {
            return $targetUrl;
        }

        return self::endpoint();
    }

    /** Null, never an empty array: with [] Guzzle drops the query string already in the URL. */
    public static function query(string $targetUrl, array $query = []): ?array
    {
        if (! self::shouldRelay($targetUrl)) {
            return $query === [] ? null : $query;
        }

        self::endpoint();

        return ['target' => $targetUrl, ...$query];
    }

    private static function shouldRelay(string $targetUrl): bool
    {
        $endpoint = config('services.wordcamp_relay.url');
        if (! is_string($endpoint) || trim($endpoint) === '') {
            return false;
        }

        $target = parse_url($targetUrl);
        $host = strtolower((string) ($target['host'] ?? ''));

        return ($target['scheme'] ?? null) === 'https'
            && ! isset($target['user'])
            && ! isset($target['pass'])
            && (! isset($target['port']) || $target['port'] === 443)
            && ($host === 'wordcamp.org' || str_ends_with($host, '.wordcamp.org') || $host === self::DISCOVERY_HOST);
    }

    private static function endpoint(): string
    {
        $endpoint = trim((string) config('services.wordcamp_relay.url'));
        $parts = parse_url($endpoint);

        if (
            ! is_array($parts)
            || ($parts['scheme'] ?? null) !== 'https'
        ) {
            throw new LogicException('WordCamp relay URL must be an HTTPS endpoint on campbuddy.club without credentials or a query string.');
        }

        $host = strtolower((string) ($parts['host'] ?? ''));
        if (
            ($host !== 'campbuddy.club' && ! str_ends_with($host, '.campbuddy.club'))
            || isset($parts['user'])
            || isset($parts['pass'])
            || isset($parts['query'])
            || isset($parts['fragment'])
            || (isset($parts['port']) && $parts['port'] !== 443)
        ) {
            throw new LogicException('WordCamp relay URL must be an HTTPS endpoint on campbuddy.club without credentials or a query string.');
        }

        self::token();

        return rtrim($endpoint, '/');
    }

    private static function token(): string
    {
        $token = config('services.wordcamp_relay.token');
        if (! is_string($token) || strlen(trim($token)) < 32) {
            throw new LogicException('WordCamp relay token must contain at least 32 characters.');
        }

        return trim($token);
    }
}

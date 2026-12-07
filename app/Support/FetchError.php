<?php

namespace App\Support;

use App\Services\UnexpectedResponseException;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Str;
use Throwable;

/**
 * Turns noisy exceptions (Laravel HTTP client's HTML response dumps, multi-line
 * Guzzle messages, lock timeouts) into short, single-line, admin-readable
 * reasons safe for fetch logs, terminal commands and UI alerts.
 */
class FetchError
{
    public static function describe(Throwable $e): string
    {
        if ($e instanceof RequestException) {
            return 'the site answered HTTP '.$e->response->status();
        }

        if ($e instanceof ConnectionException) {
            return 'the site could not be reached';
        }

        if ($e instanceof LockTimeoutException) {
            return 'another refresh is already running';
        }

        if ($e instanceof UnexpectedResponseException) {
            return self::line($e->getMessage());
        }

        $clean = self::line($e->getMessage());

        return $clean !== '' ? $clean : class_basename($e);
    }

    public static function line(?string $message, int $limit = 500): string
    {
        $clean = Str::squish(strip_tags((string) $message));

        return mb_strlen($clean) > $limit ? mb_substr($clean, 0, $limit - 1).'…' : $clean;
    }
}

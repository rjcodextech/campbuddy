<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * An event's fetched lists (sessions, speakers, sponsors, organizers): kept
 * for good in the event_feeds table, with the cache in front as the fast
 * path. Reads fall back to the database when the cache has expired or been
 * flushed, and put the value back in the cache — so a stopped cron or a
 * cache purge never blanks a live event's schedule and sponsors.
 */
class EventData
{
    public const KINDS = ['sessions', 'speakers', 'sponsors', 'organizers', 'volunteers', 'media_partners', 'news'];

    private const CACHE_DAYS = 14;

    /**
     * Load all feeds for one event in a single SQL query into request-scoped
     * attributes so reading several kinds in one request costs one query.
     *
     * @param  list<string>  $kinds
     */
    public static function prime(int $eventId, array $kinds = self::KINDS): void
    {
        $req = app()->bound('request') ? request() : null;
        $attrKey = "event_data.primed.{$eventId}";
        $primed = $req?->attributes->get($attrKey);
        if (is_array($primed)) {
            return;
        }

        $missing = [];
        $map = [];
        foreach ($kinds as $kind) {
            $cached = Cache::get(self::key($eventId, $kind));
            if (is_array($cached)) {
                $map[$kind] = $cached;
            } else {
                $missing[] = $kind;
            }
        }

        if ($missing !== []) {
            try {
                $rows = DB::table('event_feeds')
                    ->where('event_id', $eventId)
                    ->whereIn('kind', $missing)
                    ->get(['kind', 'payload', 'fetched_at'])
                    ->keyBy('kind');
            } catch (Throwable) {
                $rows = collect();
            }

            foreach ($missing as $kind) {
                $row = $rows->get($kind);
                $value = $row ? json_decode($row->payload, true) : null;
                if (is_array($value)) {
                    $map[$kind] = $value;
                    Cache::put(self::key($eventId, $kind), $value, now()->addDays(self::CACHE_DAYS));
                    Cache::add("event:{$eventId}:fetched-at", Carbon::parse($row->fetched_at), now()->addDays(self::CACHE_DAYS));
                } else {
                    $map[$kind] = null;
                }
            }
        }

        $req?->attributes->set($attrKey, $map);
    }

    /** @return array<int, mixed>|null null = never fetched */
    public static function get(int $eventId, string $kind): ?array
    {
        if (app()->bound('request')) {
            $primed = request()->attributes->get("event_data.primed.{$eventId}");
            if (is_array($primed) && array_key_exists($kind, $primed)) {
                return $primed[$kind];
            }
        }

        $cached = Cache::get(self::key($eventId, $kind));

        if (is_array($cached)) {
            return $cached;
        }

        try {
            $row = DB::table('event_feeds')->where('event_id', $eventId)->where('kind', $kind)->first(['payload', 'fetched_at']);
        } catch (Throwable) {
            // The table isn't there yet (migrations not run) — cache only, as before.
            return null;
        }

        $value = $row ? json_decode($row->payload, true) : null;

        if (! is_array($value)) {
            return null;
        }

        Cache::put(self::key($eventId, $kind), $value, now()->addDays(self::CACHE_DAYS));
        Cache::add("event:{$eventId}:fetched-at", Carbon::parse($row->fetched_at), now()->addDays(self::CACHE_DAYS));

        return $value;
    }

    /**
     * Bulk fetch feeds for multiple events in a single database query,
     * checking cache first. Prevents N+1 database queries on dashboards.
     *
     * @param list<int> $eventIds
     * @return array<int, array<int, mixed>|null>
     */
    public static function getMany(array $eventIds, string $kind): array
    {
        if ($eventIds === []) {
            return [];
        }

        $results = [];
        $missing = [];

        foreach ($eventIds as $id) {
            $cached = Cache::get(self::key($id, $kind));
            if (is_array($cached)) {
                $results[$id] = $cached;
            } else {
                $missing[] = $id;
            }
        }

        if ($missing !== []) {
            try {
                $rows = DB::table('event_feeds')
                    ->whereIn('event_id', $missing)
                    ->where('kind', $kind)
                    ->get(['event_id', 'payload', 'fetched_at'])
                    ->keyBy('event_id');

                foreach ($missing as $id) {
                    $row = $rows->get($id);
                    $value = $row ? json_decode($row->payload, true) : null;
                    if (is_array($value)) {
                        $results[$id] = $value;
                        Cache::put(self::key($id, $kind), $value, now()->addDays(self::CACHE_DAYS));
                        Cache::add("event:{$id}:fetched-at", Carbon::parse($row->fetched_at), now()->addDays(self::CACHE_DAYS));
                    } else {
                        $results[$id] = null;
                    }
                }
            } catch (Throwable) {
                foreach ($missing as $id) {
                    $results[$id] = null;
                }
            }
        }

        return $results;
    }

    /** @param array<int, mixed> $items */
    public static function put(int $eventId, string $kind, array $items): void
    {
        if (app()->bound('request')) {
            request()->attributes->remove("event_data.primed.{$eventId}");
        }
        Cache::put(self::key($eventId, $kind), $items, now()->addDays(self::CACHE_DAYS));
        DataVersion::forget($eventId);

        try {
            DB::table('event_feeds')->upsert([[
                'event_id' => $eventId,
                'kind' => $kind,
                'payload' => json_encode($items, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                'item_count' => count($items),
                'fetched_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]], ['event_id', 'kind'], ['payload', 'item_count', 'fetched_at', 'updated_at']);
        } catch (Throwable $e) {
            // Not migrated yet: the cache still has it. Worth knowing about, not failing over.
            report($e);
        }
    }

    /**
     * Merges a fresh fetch into what's stored, item by item (matched by id):
     * new items are added, changed ones updated, and ones the site no longer
     * lists removed — within SafeSync's safeguards. Nothing is cleared first,
     * so a failed or odd fetch never leaves the app without data.
     *
     * @param  array<int, array<string, mixed>>  $items  the complete list just fetched
     * @return array{added: int, updated: int, removed: int, held: int, total: int}
     */
    public static function sync(int $eventId, string $kind, array $items): array
    {
        $old = [];
        foreach (self::get($eventId, $kind) ?? [] as $item) {
            if (is_array($item) && isset($item['id'])) {
                $old[$item['id']] = $item;
            }
        }

        $new = [];
        foreach ($items as $item) {
            if (is_array($item) && isset($item['id'])) {
                $new[$item['id']] = $item;
            }
        }

        $decision = SafeSync::removals(self::key($eventId, $kind), array_keys($old), array_keys($new));

        $added = count(array_diff_key($new, $old));
        $updated = 0;
        foreach (array_intersect_key($new, $old) as $id => $item) {
            if ($item != $old[$id]) {
                $updated++;
            }
        }

        // The site's order first, then anything held back for one more run.
        $merged = array_values($new);
        foreach ($decision['held'] as $id) {
            $merged[] = $old[$id];
        }

        self::put($eventId, $kind, $merged);

        return [
            'added' => $added,
            'updated' => $updated,
            'removed' => count($decision['remove']),
            'held' => count($decision['held']),
            'total' => count($merged),
        ];
    }

    public static function count(int $eventId, string $kind): ?int
    {
        $value = self::get($eventId, $kind);

        return $value === null ? null : count($value);
    }

    /** Clear all cached feeds and stamps for an event (e.g. after retention window). */
    public static function forget(int $eventId): void
    {
        if (app()->bound('request')) {
            request()->attributes->remove("event_data.primed.{$eventId}");
        }
        foreach (self::KINDS as $kind) {
            Cache::forget(self::key($eventId, $kind));
        }
        Cache::forget("event:{$eventId}:fetched-at");
        Cache::forget("event:{$eventId}:schedule-page");
        DataVersion::forget($eventId);
    }

    private static function key(int $eventId, string $kind): string
    {
        return "event:{$eventId}:{$kind}";
    }
}

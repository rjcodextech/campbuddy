<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Deletes an event and all event-specific data once 30 days have passed since
 * its real last day at the venue (DPDPA Act 2023, s.8(7)).
 *
 * Until RETENTION_DAYS after an event's last day nothing is touched (docs: 23 Data retention). Once the
 * 30-day retention window has ended (ERASE_AFTER_DAYS = 0), everything belonging solely to that event
 * — shared attendee uploads, roster entries, feeds, feedback, overrides, event-only offers/quests,
 * event branding files, and the Event row itself — is deleted. Shared resources used elsewhere
 * (`media_assets`, `sponsor_logos`, default/global `offers` and `quests`, `free_steals`, `users`,
 * `event_managers`, and global website analytics `consent_logs`) are never touched.
 */
class PersonalDataErasure
{
    public const ERASE_AFTER_DAYS = 0;

    /** Tables (all keyed by event_id) counted and emptied before removing the Event row. */
    private const TABLES = [
        'discovery_messages',
        'discovery_waves',
        'device_transfers',
        'discovery_reports',
        'discovery_profiles',
        'shared_camp_cards',
        'push_subscriptions',
        'native_push_tokens',
        'session_bookmarks',
        'offer_leads',
        'free_steal_suggestions',
        'sponsor_deal_submissions',
        'consent_logs',
        'event_device_visits',
        'attendee_roster',
        'roster_marks',
        'contributor_tables',
        'event_feeds',
        'event_feedback',
        'event_broadcasts',
        'event_image_overrides',
        'event_event_manager',
        'event_manager_changes',
        'offer_event_hidden',
        'offers',
        'quests',
        'fetch_log',
    ];

    /** The moment this event and its data are cleaned up, or null when it has no dates yet. */
    public static function eraseAt(Event $event): ?\DateTimeInterface
    {
        return EventTime::retentionEnd($event)?->addDays(self::ERASE_AFTER_DAYS);
    }

    public static function due(Event $event, ?\DateTimeInterface $now = null): bool
    {
        $at = self::eraseAt($event);

        return $at !== null && \Carbon\CarbonImmutable::instance($now ?? now())->gt($at);
    }

    /**
     * @return array<string, int> rows removed per table (plus 'events'), for events past retention
     */
    public static function run(bool $dryRun = false, ?\DateTimeInterface $now = null): array
    {
        $removed = array_fill_keys([...self::TABLES, 'events'], 0);

        Event::query()->get()->filter(fn (Event $event) => self::due($event, $now))->each(function (Event $event) use (&$removed, $dryRun) {
            if ($dryRun) {
                foreach (self::TABLES as $table) {
                    $removed[$table] += DB::table($table)->where('event_id', $event->id)->count();
                }
                $removed['events']++;

                return;
            }

            $files = self::collectEventFiles($event);

            DB::transaction(function () use ($event, &$removed) {
                foreach (self::TABLES as $table) {
                    $query = DB::table($table)->where('event_id', $event->id);
                    $removed[$table] += $query->delete();
                }

                Event::whereKey($event->id)->delete();
                $removed['events']++;
            });

            // Forget feed, sitemap, llms, and data/catalog version caches for the removed event.
            EventData::forget($event->id);
            DataVersion::forget($event->id);
            CatalogVersion::forget();
            \Illuminate\Support\Facades\Cache::forget('seo:sitemap');
            \Illuminate\Support\Facades\Cache::forget('seo:llms');

            self::deleteUnusedEventFiles($event->id, $files);
        });

        return $removed;
    }

    /**
     * Collect candidate storage files owned exclusively by this event before DB deletion.
     *
     * @return list<array{disk: string, path: string}>
     */
    private static function collectEventFiles(Event $event): array
    {
        $candidates = [];
        $add = static function (string $disk, ?string $path) use (&$candidates): void {
            if (is_string($path) && trim($path) !== '') {
                $candidates[$disk.'|'.$path] = ['disk' => $disk, 'path' => $path];
            }
        };

        $add('public', $event->logo_path);
        $add('public', $event->favicon_path);

        $publicDisk = Storage::disk('public');
        $brandingDir = "branding/{$event->id}";
        if ($publicDisk->directoryExists($brandingDir) || $publicDisk->exists($brandingDir)) {
            foreach ($publicDisk->allFiles($brandingDir) as $file) {
                $add('public', $file);
            }
        }

        foreach (DB::table('sponsor_deal_submissions')->where('event_id', $event->id)->pluck('logo_path') as $logoPath) {
            $add('public', $logoPath);
        }

        foreach (DB::table('event_image_overrides')->where('event_id', $event->id)->get(['disk', 'path']) as $override) {
            $add($override->disk ?: 'public', $override->path);
        }

        return array_values($candidates);
    }

    /**
     * Delete only files no longer referenced by any shared library (`media_assets`, `sponsor_logos`)
     * or any remaining event/submission/override.
     *
     * @param  list<array{disk: string, path: string}>  $files
     */
    private static function deleteUnusedEventFiles(int $eventId, array $files): void
    {
        if ($files !== []) {
            $paths = array_values(array_unique(array_column($files, 'path')));
            $used = self::referencedPaths($paths);

            foreach ($files as $file) {
                if (isset($used[$file['path']])) {
                    continue;
                }
                try {
                    Storage::disk($file['disk'])->delete($file['path']);
                } catch (\Throwable) {
                }
            }
        }

        $publicDisk = Storage::disk('public');
        foreach (["branding/{$eventId}", "event-image-overrides/{$eventId}"] as $dir) {
            try {
                if (($publicDisk->directoryExists($dir) || $publicDisk->exists($dir)) && $publicDisk->allFiles($dir) === []) {
                    $publicDisk->deleteDirectory($dir);
                }
            } catch (\Throwable) {
            }
        }
    }

    /**
     * A sponsor's uploaded logo goes with the form — unless another record still references it
     * (media_assets, sponsor_logos, remaining submissions/overrides/events).
     *
     * @param  array<int, string>  $paths
     */
    public static function deleteUnusedLogos(array $paths): void
    {
        if ($paths === []) {
            return;
        }

        $used = self::referencedPaths($paths);

        foreach ($paths as $path) {
            if (! isset($used[$path])) {
                Storage::disk('public')->delete($path);
            }
        }
    }

    /**
     * @param  array<int, string>  $paths
     * @return array<string, true>
     */
    private static function referencedPaths(array $paths): array
    {
        $used = array_merge(
            DB::table('media_assets')->whereIn('path', $paths)->pluck('path')->all(),
            DB::table('sponsor_logos')->whereIn('path', $paths)->pluck('path')->all(),
            DB::table('sponsor_deal_submissions')->whereIn('logo_path', $paths)->pluck('logo_path')->all(),
            DB::table('event_image_overrides')->whereIn('path', $paths)->pluck('path')->all(),
            DB::table('events')->whereIn('logo_path', $paths)->pluck('logo_path')->all(),
            DB::table('events')->whereIn('favicon_path', $paths)->pluck('favicon_path')->all(),
        );

        return array_flip(array_filter($used));
    }
}

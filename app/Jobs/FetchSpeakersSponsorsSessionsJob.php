<?php

namespace App\Jobs;

use App\Models\Event;
use App\Models\FetchLog;
use App\Services\WordCampNormalizer;
use App\Services\SchedulePageProbe;
use App\Services\WordCampRestClient;
use App\Support\DataVersion;
use App\Support\EventData;
use App\Support\EventTime;
use App\Support\FetchError;
use App\Support\PhotoLogoSyncService;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Queue\Jobs\SyncJob;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The primary ingestion job: pulls sessions/speakers/
 * sponsors/organizers straight from the event's own wp-json REST API and
 * caches the normalized result. Runs every 15 minutes per active event,
 * plus on-demand via the admin "Refresh now" action.
 */
class FetchSpeakersSponsorsSessionsJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 60;

    public function __construct(public readonly Event $event) {}

    /**
     * Run by the queue worker (the scheduler, campbuddy:run-all), two outcomes
     * end the run quietly instead of failing it: another refresh of this event
     * already holds the lock and is fetching the same data, or the site can't
     * be reached (already logged once below — a warning and the fetch log).
     * Retrying within the same minute only repeated the request and logged the
     * same error up to three more times; the next scheduled run tries again.
     * Run directly (admin "Refresh now", a page, the doctor), the caller still
     * gets the exception and says what happened.
     */
    public function handle(): void
    {
        try {
            Cache::lock("ingest:sessions:{$this->event->id}", 300)->block(10, function () {
                $this->fetchAndCache();
            });
        } catch (LockTimeoutException|ConnectionException $e) {
            if (! $this->runByQueueWorker()) {
                throw $e;
            }
        }
    }

    private function runByQueueWorker(): bool
    {
        return $this->job !== null && ! $this->job instanceof SyncJob;
    }

    /**
     * Each list is fetched on its own. Sessions are what the app can't do
     * without, so their failure fails the run (and the queue retries it); a
     * failing sponsors or organizers endpoint — some sites switch one off —
     * only costs that one list, which keeps its last good copy. The fetch
     * log records exactly which list failed, so an admin isn't left guessing.
     */
    private function fetchAndCache(): void
    {
        $client = new WordCampRestClient($this->event->source_site_url);
        $normalizer = new WordCampNormalizer($client);
        $problems = [];
        $counts = [];

        // Taxonomy names only label things; without them the lists still work.
        $trackNames = $this->labels($client, 'session_track', 'tracks', $problems);
        $tierNames = $this->labels($client, 'sponsor_level', 'sponsor levels', $problems);
        $categoryNames = $this->labels($client, 'session_category', 'session categories', $problems);

        $notes = [];

        try {
            $rawSessions = $client->fetchSessions();
        } catch (Throwable $e) {
            $reason = $this->describe($e);
            Log::warning('FetchSpeakersSponsorsSessionsJob failed', [
                'event_id' => $this->event->id,
                'error' => $reason,
            ]);

            $this->log('error', mb_substr('Sessions: '.$reason, 0, 500));

            throw $e;
        }

        // What the site's own schedule page shows ("6:30 AM IST"): a fallback
        // for the time zone, and a check on every session time below.
        $page = $this->schedulePage();
        $zone = $this->resolveTimezone($client, $notes, $page['zone_token'] ?? null);
        $rawTitles = array_map(fn ($s) => (string) ($s['title']['rendered'] ?? ''), $rawSessions);
        $shown = $page ? SchedulePageProbe::timesFor($page, $rawTitles) : [];
        $slots = $page ? SchedulePageProbe::slotsFor($page, $rawTitles) : [];

        try {
            $sessions = $normalizer->normalizeSessions(
                $rawSessions,
                $trackNames,
                $categoryNames,
                $zone,
                $shown,
                $this->event->starts_on?->toDateString(),
                $slots,
                $this->event->ends_on?->toDateString() ?? $this->event->starts_on?->toDateString(),
            );
            $this->verifyAgainstSchedulePage($sessions, $shown, $zone, $page['zone_token'] ?? null, $problems, $notes);
        } catch (Throwable $e) {
            $reason = $this->describe($e);
            Log::warning('FetchSpeakersSponsorsSessionsJob failed', [
                'event_id' => $this->event->id,
                'error' => $reason,
            ]);

            $this->log('error', mb_substr('Sessions: '.$reason, 0, 500));

            throw $e;
        }

        $changes = [];
        $counts['sessions'] = $this->store('sessions', $sessions, $problems, $changes);

        $sponsorsPageData = $client->fetchSponsorsPageData();

        $lists = [
            'speakers' => function () use ($client, $normalizer) {
                $restSpeakers = $normalizer->normalizeSpeakers($client->fetchSpeakers());
                $pageSpeakers = $normalizer->normalizeSpeakers($client->fetchSpeakersFromPage());

                return $normalizer->mergePagePeople($restSpeakers, $pageSpeakers);
            },
            'sponsors' => function () use ($client, $normalizer, $tierNames, $sponsorsPageData) {
                $restSponsors = $normalizer->normalizeSponsors($client->fetchSponsors(), $tierNames, $sponsorsPageData['logo_map']);

                return $normalizer->mergePageSponsors($restSponsors, $sponsorsPageData['sponsors']);
            },
            'organizers' => function () use ($client, $normalizer) {
                $restOrganizers = $normalizer->normalizeOrganizers($client->fetchOrganizers());
                $pageOrganizers = $normalizer->normalizeOrganizers($client->fetchOrganizersFromPage());

                return $normalizer->mergePagePeople($restOrganizers, $pageOrganizers);
            },
        ];

        foreach ($lists as $key => $fetch) {
            $items = $this->optional($fetch, $key, $problems);
            $counts[$key] = $items === null ? $this->cachedCount($key) : $this->store($key, $items, $problems, $changes);
        }

        // Volunteers: merge REST (wcb_volunteer / volunteers) with /volunteers/ HTML page so events
        // without REST volunteer posts still tag every volunteer cleanly on the attendee roster.
        try {
            $restVols = $normalizer->normalizeVolunteers($client->fetchVolunteers());
            $pageVols = $normalizer->normalizeVolunteers($client->fetchVolunteersFromPage());
            $this->store('volunteers', $normalizer->mergePagePeople($restVols, $pageVols), $problems, $changes);
        } catch (Throwable) {
            // Kept as it was.
        }

        // Media & Community Partners (/media-partners/, /community-partners/, or sponsor blocks)
        try {
            $mediaPartners = $normalizer->normalizeMediaPartners($sponsorsPageData['media_partners']);
            $this->store('media_partners', $mediaPartners, $problems, $changes);
        } catch (Throwable) {
            // Kept as it was.
        }

        // Latest blog / news posts from the WordCamp site (for the Event News post & reel).
        try {
            $news = $normalizer->normalizeBlogPosts($client->fetchBlogPosts());
            $this->store('news', $news, $problems, $changes);
        } catch (Throwable) {
            // Kept as it was.
        }

        $summary = sprintf(
            '%d sessions, %d speakers, %d sponsors, %d organizers',
            $counts['sessions'],
            $counts['speakers'],
            $counts['sponsors'],
            $counts['organizers']
        ).($changes === [] ? ' (no changes)' : ' ('.implode('; ', $changes).')');

        // When the data was last refreshed — pages use it to notice the
        // scheduler has stopped and refresh on their own (EventPageController).
        Cache::put("event:{$this->event->id}:fetched-at", now(), now()->addDays(14));

        $this->log(
            $problems === [] ? 'ok' : 'partial',
            mb_substr($summary.($problems === [] ? '' : ' — '.implode('; ', $problems)).($notes === [] ? '' : ' · Note: '.implode('; ', $notes)), 0, 500)
        );
    }

    /**
     * The event's time zone, which gives session times their meaning. Kept
     * as the admin set it (timezone_locked); otherwise read from the site's
     * own REST index each run. If the site doesn't say, the last known zone
     * stays — and if none was ever known, the app's (noted for the admin).
     *
     * @param  array<int, string>  $notes
     */
    private function resolveTimezone(WordCampRestClient $client, array &$notes, ?string $pageZoneToken = null): \DateTimeZone
    {
        if (! $this->event->timezone_locked) {
            try {
                $found = $client->fetchTimezone();

                if ($found !== null && $found !== $this->event->timezone) {
                    $this->event->forceFill(['timezone' => $found])->saveQuietly();
                    DataVersion::forget($this->event->id);
                }
            } catch (Throwable) {
                // Keep what we had; sessions still come through.
            }
        }

        // Last resort: the abbreviation the schedule page prints (IST, CEST…).
        if (! $this->event->timezone_locked && ! EventTime::known($this->event) && ($fromPage = EventTime::fromAbbreviation($pageZoneToken))) {
            $this->event->forceFill(['timezone' => $fromPage])->saveQuietly();
            DataVersion::forget($this->event->id);
            $notes[] = "time zone taken from the schedule page ({$pageZoneToken} → {$fromPage})";
        }

        if (! EventTime::known($this->event)) {
            $notes[] = 'time zone unknown — set it on the event page so session times are right';
        }

        return EventTime::zone($this->event);
    }

    /**
     * The site's schedule page, parsed (SchedulePageProbe) — read at most every
     * six hours, since it changes far less often than this job runs.
     *
     * @return array{zone_token: ?string, tokens: array, text: string}|null
     */
    private function schedulePage(): ?array
    {
        try {
            $page = Cache::remember("event:{$this->event->id}:schedule-page", now()->addHours(6), function () {
                return (new SchedulePageProbe($this->event->source_site_url))->read() ?? false;
            });
        } catch (Throwable) {
            return null;
        }

        return is_array($page) ? $page : null;
    }

    /**
     * Every session time, checked against what the site's schedule page shows
     * for the same title. A match is noted; a few differences are noted with
     * an example; mostly different is a problem an admin must look at.
     *
     * @param  array<int, array<string, mixed>>  $sessions  normalized
     * @param  array<string, array<int, int>>  $shown  normalized title => minutes on the page
     * @param  array<int, string>  $problems
     * @param  array<int, string>  $notes
     */
    private function verifyAgainstSchedulePage(array $sessions, array $shown, \DateTimeZone $zone, ?string $zoneToken, array &$problems, array &$notes): void
    {
        if ($shown === []) {
            return;
        }

        $checked = 0;
        $different = [];

        foreach ($sessions as $session) {
            $minutes = $shown[SchedulePageProbe::normalizeTitle((string) ($session['title'] ?? ''))] ?? null;
            if (! $minutes || empty($session['starts_at'])) {
                continue;
            }

            $local = (new \DateTimeImmutable($session['starts_at']))->setTimezone($zone);
            $ours = (int) $local->format('G') * 60 + (int) $local->format('i');
            $checked++;

            if (! in_array($ours, $minutes, true)) {
                $different[] = sprintf('“%s”: %s on the page, %s here', mb_strimwidth((string) $session['title'], 0, 40, '…'), self::clock($minutes[0]), $local->format('G:i'));
            }
        }

        if ($checked === 0) {
            return;
        }

        $label = $zoneToken ? " ({$zoneToken})" : '';

        if ($different === []) {
            $notes[] = "times match the schedule page{$label} for all {$checked} sessions checked";
        } elseif (count($different) * 2 >= $checked) {
            $problems[] = sprintf('session times differ from the schedule page%s for %d of %d — check the time zone. e.g. %s', $label, count($different), $checked, $different[0]);
        } else {
            $notes[] = sprintf('%d of %d session times match the schedule page%s; different: %s', $checked - count($different), $checked, $label, implode('; ', array_slice($different, 0, 2)));
        }
    }

    private static function clock(int $minutes): string
    {
        return sprintf('%d:%02d', intdiv($minutes, 60), $minutes % 60);
    }

    /**
     * Runs one optional fetch; on failure notes why and returns null, so the
     * caller keeps what it had.
     *
     * @param  array<int, string>  $problems
     */
    private function optional(callable $fetch, string $label, array &$problems): ?array
    {
        try {
            return $fetch();
        } catch (Throwable $e) {
            $problems[] = "{$label} not updated ({$this->describe($e)})";

            return null;
        }
    }

    /**
     * A taxonomy's term names. A 404 just means this site doesn't use that
     * taxonomy — not worth flagging on every run; anything else is noted.
     *
     * @param  array<int, string>  $problems
     * @return array<int, string>
     */
    private function labels(WordCampRestClient $client, string $taxonomy, string $label, array &$problems): array
    {
        try {
            return $client->fetchTaxonomyNames($taxonomy);
        } catch (RequestException $e) {
            if ($e->response->status() !== 404) {
                $problems[] = "{$label} not updated ({$this->describe($e)})";
            }
        } catch (Throwable $e) {
            $problems[] = "{$label} not updated ({$this->describe($e)})";
        }

        return [];
    }

    /**
     * Merges a freshly fetched list into the stored one (EventData::sync):
     * adds what's new, updates what changed, removes what the site no longer
     * lists — never clearing first. An empty answer or a sudden big drop is
     * held back (SafeSync) and noted here, so a site mid-edit can't blank a
     * live event.
     *
     * @param  array<int, mixed>  $items
     * @param  array<int, string>  $problems
     * @param  array<int, string>  $changes
     */
    private function store(string $key, array $items, array &$problems, array &$changes = []): int
    {
        $items = PhotoLogoSyncService::applyToKind($this->event, $key, $items);
        $result = EventData::sync($this->event->id, $key, $items);

        $delta = array_filter([
            $result['added'] ? "+{$result['added']} new" : null,
            $result['updated'] ? "{$result['updated']} updated" : null,
            $result['removed'] ? "{$result['removed']} removed" : null,
        ]);
        if ($delta !== []) {
            $changes[] = "{$key}: ".implode(', ', $delta);
        }

        if ($result['held'] > 0) {
            $problems[] = $items === []
                ? "{$key}: the site returned none, kept the previous {$result['held']}"
                : "{$key}: {$result['held']} no longer listed — kept until the next refresh confirms it";
        }

        return $result['total'];
    }

    private function cachedCount(string $key): int
    {
        return EventData::count($this->event->id, $key) ?? 0;
    }

    /** A short, admin-readable reason — an HTTP status beats a stack of Guzzle text. */
    private function describe(Throwable $e): string
    {
        return FetchError::describe($e);
    }

    private function log(string $status, string $message): void
    {
        FetchLog::create([
            'event_id' => $this->event->id,
            'source' => 'wordcamp_rest',
            'job_type' => 'sessions_speakers_sponsors',
            'status' => $status,
            'message' => $message,
            'fetched_at' => now(),
        ]);
    }
}

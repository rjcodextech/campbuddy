<?php

namespace App\Support;

use App\Http\Controllers\Api\RosterController;
use App\Models\AttendeeRoster;
use App\Models\Event;
use App\Models\EventImageOverride;
use App\Models\SponsorLogo;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Applies per-event missing-image overrides (organizers, speakers, volunteers,
 * sponsors) and the shared unique Sponsor Logo Repository across EventData feeds,
 * AttendeeRoster entries, Social Studio, web pages, and mobile APIs.
 */
class PhotoLogoSyncService
{
    /**
     * Save (fetch from URL or upload) an image for an event's organizer, speaker,
     * volunteer, or sponsor, then immediately apply it everywhere for the event.
     */
    public static function saveEventImage(
        Event $event,
        string $entityType,
        string $displayName,
        ?string $imageUrl,
        ?UploadedFile $uploadedFile,
        string $actorType,
        int $actorId,
        bool $saveToSponsorRepo = true,
        ?string $sponsorWebsite = null,
    ): EventImageOverride {
        $allowSvg = $entityType === 'sponsor';
        $directory = "event-images/{$event->id}";

        $stored = $uploadedFile
            ? RemoteImageFetcher::storeUploadedFile($uploadedFile, $directory, $allowSvg)
            : RemoteImageFetcher::fetchToPublicDisk((string) $imageUrl, $directory, $allowSvg);

        $entityKey = EventImageOverride::keyFor($entityType, $displayName);

        $existing = EventImageOverride::where('event_id', $event->id)
            ->where('entity_type', $entityType)
            ->where('entity_key', $entityKey)
            ->first();

        $oldPath = $existing?->path;

        $override = EventImageOverride::updateOrCreate(
            [
                'event_id' => $event->id,
                'entity_type' => $entityType,
                'entity_key' => $entityKey,
            ],
            [
                'display_name' => trim($displayName),
                'source_url' => $imageUrl ? SafeUrl::web($imageUrl) : null,
                'disk' => $stored['disk'],
                'path' => $stored['path'],
                'updated_by_type' => $actorType,
                'updated_by_id' => $actorId,
            ]
        );

        if ($oldPath && $oldPath !== $override->path) {
            Storage::disk($stored['disk'])->delete($oldPath);
        }

        if ($entityType === 'sponsor' && $saveToSponsorRepo) {
            self::upsertSponsorRepositoryFromLocal(
                name: $displayName,
                website: $sponsorWebsite,
                sourceUrl: $override->source_url,
                localPath: $override->path,
                mimeType: $stored['mime_type'],
                actorId: $actorType === 'admin' ? $actorId : null,
                overwriteManual: true,
            );
        }

        self::syncStoredEventFeeds($event);

        return $override;
    }

    /**
     * Save or update a logo in the global Sponsor Logo Repository, optionally
     * applying it to events missing a logo or across all events.
     */
    public static function saveSponsorRepositoryLogo(
        string $name,
        ?string $imageUrl,
        ?UploadedFile $uploadedFile,
        ?int $adminId,
        ?string $website = null,
        ?SponsorLogo $existing = null,
    ): SponsorLogo {
        $stored = $uploadedFile
            ? RemoteImageFetcher::storeUploadedFile($uploadedFile, 'sponsor-logos/'.now()->format('Y/m'), true)
            : RemoteImageFetcher::fetchToPublicDisk((string) $imageUrl, 'sponsor-logos/'.now()->format('Y/m'), true);

        $normalized = SponsorLogo::normalizeKey($name);
        $target = $existing ?? SponsorLogo::where('normalized_name', $normalized)->first();
        $oldPath = $target?->path;

        $logo = SponsorLogo::updateOrCreate(
            ['normalized_name' => $target ? $target->normalized_name : $normalized],
            [
                'name' => trim($name),
                'website_host' => SponsorLogo::extractHost($website) ?? $target?->website_host,
                'source_url' => $imageUrl ? SafeUrl::web($imageUrl) : $target?->source_url,
                'disk' => $stored['disk'],
                'path' => $stored['path'],
                'mime_type' => $stored['mime_type'],
                'is_manual' => true,
                'updated_by' => $adminId,
            ]
        );

        if ($oldPath && $oldPath !== $logo->path) {
            Storage::disk($logo->disk ?: 'public')->delete($oldPath);
        }

        return $logo;
    }

    /**
     * Apply a repository SponsorLogo to existing events' sponsor feeds.
     * Returns number of events updated.
     */
    public static function applySponsorLogoToEvents(SponsorLogo $logo, bool $overwriteExisting = false): int
    {
        $logoUrl = $logo->url();
        if (! $logoUrl) {
            return 0;
        }

        $updatedEvents = 0;
        $events = Event::query()->get();
        $byNormalized = collect([$logo->normalized_name => $logo]);
        $byHost = $logo->website_host ? collect([$logo->website_host => $logo]) : collect();

        foreach ($events as $event) {
            $sponsors = EventData::get($event->id, 'sponsors');
            if (! is_array($sponsors) || $sponsors === []) {
                continue;
            }

            $changed = false;
            foreach ($sponsors as $i => $sponsor) {
                if (! is_array($sponsor)) {
                    continue;
                }
                $matched = SponsorLogo::findMatch(
                    (string) ($sponsor['name'] ?? ''),
                    $sponsor['website'] ?? null,
                    $byNormalized,
                    $byHost
                );
                if (! $matched) {
                    continue;
                }
                $hasLogo = ! empty($sponsor['logo_url']);
                if ($overwriteExisting || ! $hasLogo) {
                    if (($sponsor['logo_url'] ?? null) !== $logoUrl) {
                        $sponsors[$i]['logo_url'] = $logoUrl;
                        $changed = true;
                    }
                }
            }

            if ($changed) {
                EventData::put($event->id, 'sponsors', $sponsors);
                if ($overwriteExisting) {
                    EventImageOverride::where('event_id', $event->id)
                        ->where('entity_type', 'sponsor')
                        ->where('entity_key', $logo->normalized_name)
                        ->delete();
                }
                $updatedEvents++;
            }
        }

        return $updatedEvents;
    }

    /**
     * Re-apply overrides and repository sponsor logos onto an event's stored
     * feeds and AttendeeRoster immediately (called after manual image edits).
     */
    public static function syncStoredEventFeeds(Event $event): void
    {
        foreach (['organizers', 'speakers', 'volunteers', 'sponsors'] as $kind) {
            $items = EventData::get($event->id, $kind);
            if (! is_array($items) || $items === []) {
                continue;
            }
            $updated = self::applyToKind($event, $kind, $items);
            if ($updated !== $items) {
                EventData::put($event->id, $kind, $updated);
            }
        }

        self::syncManualPhotosToRoster($event);
        RosterController::forget($event);
        DataVersion::forget($event->id);
    }

    /**
     * Apply manual per-event image overrides + global SponsorLogo repository to a
     * freshly scraped list before saving into EventData.
     *
     * @param  array<int, mixed>  $items
     * @return array<int, mixed>
     */
    public static function applyToKind(Event $event, string $kind, array $items): array
    {
        if (! in_array($kind, ['organizers', 'speakers', 'volunteers', 'sponsors'], true) || $items === []) {
            return $items;
        }

        if (! Schema::hasTable('event_image_overrides') && ! Schema::hasTable('sponsor_logos')) {
            return $items;
        }

        $typeMap = [
            'organizers' => 'organizer',
            'speakers' => 'speaker',
            'volunteers' => 'volunteer',
            'sponsors' => 'sponsor',
        ];
        $entityType = $typeMap[$kind];

        $allOverrides = Schema::hasTable('event_image_overrides')
            ? EventImageOverride::where('event_id', $event->id)->get()
            : collect();
        $typedOverrides = $allOverrides->where('entity_type', $entityType)->keyBy('entity_key');
        $anyPersonOverrides = $entityType !== 'sponsor'
            ? $allOverrides->whereIn('entity_type', ['organizer', 'speaker', 'volunteer'])->keyBy('entity_key')
            : collect();

        if ($entityType !== 'sponsor') {
            foreach ($items as $i => $item) {
                if (! is_array($item)) {
                    continue;
                }
                $name = (string) ($item['name'] ?? '');
                if ($name === '') {
                    continue;
                }
                $key = EventImageOverride::keyFor($entityType, $name);
                $override = $typedOverrides->get($key) ?? $anyPersonOverrides->get($key);
                if ($override) {
                    $items[$i]['avatar_url'] = $override->url();
                }
            }

            return $items;
        }

        // Sponsors: per-event override wins, then missing logos pull from global repository,
        // and present remote logos seed the global repository if missing.
        $repoAll = Schema::hasTable('sponsor_logos') ? SponsorLogo::query()->get() : collect();
        $byNormalized = $repoAll->keyBy('normalized_name');
        $byHost = $repoAll->filter(fn (SponsorLogo $l) => filled($l->website_host))->keyBy('website_host');

        foreach ($items as $i => $item) {
            if (! is_array($item)) {
                continue;
            }
            $name = trim((string) ($item['name'] ?? ''));
            if ($name === '') {
                continue;
            }

            $key = EventImageOverride::keyFor('sponsor', $name);
            if ($override = $typedOverrides->get($key)) {
                $items[$i]['logo_url'] = $override->url();

                continue;
            }

            $website = SafeUrl::web($item['website'] ?? null);
            $matched = SponsorLogo::findMatch($name, $website, $byNormalized, $byHost);
            $scrapedUrl = SafeUrl::image($item['logo_url'] ?? null);

            if ($scrapedUrl === null) {
                if ($matched && ($repoUrl = $matched->url())) {
                    $items[$i]['logo_url'] = $repoUrl;
                }

                continue;
            }

            if (Schema::hasTable('sponsor_logos') && ! $matched && ! self::isOwnStorageUrl($scrapedUrl)) {
                $seeded = self::seedSponsorRepositoryFromRemote($name, $website, $scrapedUrl);
                if ($seeded) {
                    $byNormalized->put($seeded->normalized_name, $seeded);
                    if ($seeded->website_host) {
                        $byHost->put($seeded->website_host, $seeded);
                    }
                }
            }
        }

        return $items;
    }

    /**
     * Shared view data for both Admin and Manager "Photos & Logos" pages.
     *
     * @return array{show: string, sections: array, overrides: \Illuminate\Support\Collection, counts: array, missingTotal: int}
     */
    public static function eventPhotosPageData(Event $event, string $show): array
    {
        $normalizedShow = $show === 'all' ? 'all' : 'missing';
        $sections = self::eventMediaSummary($event);
        $overrides = Schema::hasTable('event_image_overrides')
            ? EventImageOverride::where('event_id', $event->id)->get()->groupBy('entity_type')->map(fn ($g) => $g->keyBy('entity_key'))
            : collect();

        $counts = [];
        $missingTotal = 0;
        foreach ($sections as $type => $rows) {
            $missing = count(array_filter($rows, fn ($r) => $r['is_missing']));
            $counts[$type] = ['total' => count($rows), 'missing' => $missing];
            $missingTotal += $missing;
        }

        return [
            'show' => $normalizedShow,
            'sections' => $sections,
            'overrides' => $overrides,
            'counts' => $counts,
            'missingTotal' => $missingTotal,
        ];
    }

    /**
     * Build grouped data for the Event "Photos & Logos" page (Admin & Manager).
     *
     * @return array<string, list<array{name: string, key: string, current_url: ?string, is_missing: bool, source: string, meta: ?string, website: ?string}>>
     */
    public static function eventMediaSummary(Event $event): array
    {
        $overrides = EventImageOverride::where('event_id', $event->id)->get()
            ->groupBy('entity_type')
            ->map(fn ($group) => $group->keyBy('entity_key'));

        $rosterNoPhotoKeys = [];
        if (Schema::hasTable('attendee_roster') && Schema::hasColumn('attendee_roster', 'photo_url')) {
            AttendeeRoster::where('event_id', $event->id)
                ->where('photo_source', 'none')
                ->whereNull('photo_url')
                ->get(['name'])
                ->each(function (AttendeeRoster $entry) use (&$rosterNoPhotoKeys) {
                    $k = PersonName::loose($entry->name);
                    if ($k !== '') {
                        $rosterNoPhotoKeys[$k] = true;
                    }
                });
        }

        $repoAll = Schema::hasTable('sponsor_logos') ? SponsorLogo::query()->get() : collect();
        $repoByNormalized = $repoAll->keyBy('normalized_name');
        $repoByHost = $repoAll->filter(fn (SponsorLogo $l) => filled($l->website_host))->keyBy('website_host');

        $out = [];
        foreach ([
            'organizer' => 'organizers',
            'speaker' => 'speakers',
            'volunteer' => 'volunteers',
            'sponsor' => 'sponsors',
        ] as $type => $feedKey) {
            $raw = EventData::get($event->id, $feedKey) ?? [];
            $rows = [];
            $seen = [];
            $typedOverrides = $overrides->get($type) ?? collect();

            foreach ($raw as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $name = trim((string) ($item['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $key = EventImageOverride::keyFor($type, $name);
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;

                $override = $typedOverrides->get($key);

                if ($type === 'sponsor') {
                    $currentUrl = $override?->url() ?? SafeUrl::image($item['logo_url'] ?? null);
                    $matchedRepo = SponsorLogo::findMatch($name, $item['website'] ?? null, $repoByNormalized, $repoByHost);
                    if ($currentUrl === null && $matchedRepo) {
                        $currentUrl = $matchedRepo->url();
                    }

                    $source = $override
                        ? 'manual'
                        : ($currentUrl && $matchedRepo && $currentUrl === $matchedRepo->url() ? 'repository' : ($currentUrl ? 'site' : 'missing'));

                    $rows[] = [
                        'name' => $name,
                        'key' => $key,
                        'current_url' => $currentUrl,
                        'is_missing' => $currentUrl === null,
                        'source' => $source,
                        'meta' => implode(', ', array_filter((array) ($item['tier_names'] ?? []))) ?: null,
                        'website' => SafeUrl::web($item['website'] ?? null),
                    ];
                } else {
                    $currentUrl = $override?->url() ?? SafeUrl::image($item['avatar_url'] ?? $item['gravatar_url'] ?? null);
                    $isGravatarSilhouette = $override === null
                        && $currentUrl !== null
                        && RosterRoles::avatarHash($currentUrl) !== null
                        && isset($rosterNoPhotoKeys[$key]);

                    $source = $override ? 'manual' : (($currentUrl === null || $isGravatarSilhouette) ? 'missing' : 'site');

                    $rows[] = [
                        'name' => $name,
                        'key' => $key,
                        'current_url' => $currentUrl,
                        'is_missing' => $currentUrl === null || $isGravatarSilhouette,
                        'source' => $source,
                        'meta' => ! empty($item['wporg_username']) ? '@'.$item['wporg_username'] : null,
                        'website' => SafeUrl::web($item['link'] ?? null),
                    ];
                }
            }

            // Missing items first so organizers/admins immediately see what needs a link.
            usort($rows, fn ($a, $b) => ($b['is_missing'] <=> $a['is_missing']) ?: strcasecmp($a['name'], $b['name']));
            $out[$type] = $rows;
        }

        return $out;
    }

    private static function syncManualPhotosToRoster(Event $event): void
    {
        if (! Schema::hasTable('attendee_roster') || ! Schema::hasColumn('attendee_roster', 'photo_url')) {
            return;
        }

        $peopleOverrides = EventImageOverride::where('event_id', $event->id)
            ->whereIn('entity_type', ['organizer', 'speaker', 'volunteer'])
            ->get()
            ->keyBy('entity_key');

        if ($peopleOverrides->isEmpty()) {
            return;
        }

        $now = now();
        AttendeeRoster::where('event_id', $event->id)
            ->get(['id', 'name', 'photo_url', 'photo_source'])
            ->each(function (AttendeeRoster $entry) use ($peopleOverrides, $now) {
                $loose = PersonName::loose($entry->name);
                if ($loose === '') {
                    return;
                }
                $override = $peopleOverrides->get($loose);
                if (! $override) {
                    return;
                }
                $url = $override->url();
                if ($entry->photo_url !== $url || $entry->photo_source !== 'manual') {
                    $entry->forceFill([
                        'photo_url' => $url,
                        'photo_source' => 'manual',
                        'photo_checked_at' => $now,
                    ])->saveQuietly();
                }
            });
    }

    private static function upsertSponsorRepositoryFromLocal(
        string $name,
        ?string $website,
        ?string $sourceUrl,
        string $localPath,
        string $mimeType,
        ?int $actorId,
        bool $overwriteManual = false,
    ): SponsorLogo {
        $normalized = SponsorLogo::normalizeKey($name);
        $existing = SponsorLogo::where('normalized_name', $normalized)->first();

        if ($existing && $existing->is_manual && ! $overwriteManual) {
            return $existing;
        }

        $copied = RemoteImageFetcher::copyPublicFile($localPath, 'sponsor-logos/'.now()->format('Y/m'), $mimeType);
        $oldRepoPath = $existing?->path;

        $logo = SponsorLogo::updateOrCreate(
            ['normalized_name' => $normalized],
            [
                'name' => trim($name),
                'website_host' => SponsorLogo::extractHost($website) ?? $existing?->website_host,
                'source_url' => $sourceUrl ?? $existing?->source_url,
                'disk' => $copied['disk'],
                'path' => $copied['path'],
                'mime_type' => $copied['mime_type'],
                'is_manual' => true,
                'updated_by' => $actorId ?? $existing?->updated_by,
            ]
        );

        if ($oldRepoPath && $oldRepoPath !== $logo->path) {
            Storage::disk($logo->disk ?: 'public')->delete($oldRepoPath);
        }

        return $logo;
    }

    private static function seedSponsorRepositoryFromRemote(string $name, ?string $website, string $remoteUrl): ?SponsorLogo
    {
        $normalized = SponsorLogo::normalizeKey($name);
        if ($normalized === '') {
            return null;
        }

        $localPath = null;
        $mimeType = null;

        // Best-effort local fetch: during tests with Http::preventStrayRequests() or offline fetches,
        // record the repository metadata cleanly without failing feed ingestion.
        try {
            $fetched = RemoteImageFetcher::fetchToPublicDisk($remoteUrl, 'sponsor-logos/'.now()->format('Y/m'), true);
            $localPath = $fetched['path'];
            $mimeType = $fetched['mime_type'];
        } catch (Throwable) {
            // Keep metadata-only seed if remote fetch was blocked or unreachable
        }

        try {
            return SponsorLogo::firstOrCreate(
                ['normalized_name' => $normalized],
                [
                    'name' => trim($name),
                    'website_host' => SponsorLogo::extractHost($website),
                    'source_url' => $remoteUrl,
                    'disk' => 'public',
                    'path' => $localPath,
                    'mime_type' => $mimeType,
                    'is_manual' => false,
                    'updated_by' => null,
                ]
            );
        } catch (Throwable) {
            return null;
        }
    }

    private static function isOwnStorageUrl(string $url): bool
    {
        if (str_starts_with($url, '/storage/')) {
            return true;
        }

        $appHost = strtolower((string) parse_url((string) config('app.url'), PHP_URL_HOST));
        $urlHost = strtolower((string) parse_url($url, PHP_URL_HOST));
        $urlPath = (string) parse_url($url, PHP_URL_PATH);

        return $appHost !== '' && $urlHost === $appHost && str_starts_with($urlPath, '/storage/');
    }
}

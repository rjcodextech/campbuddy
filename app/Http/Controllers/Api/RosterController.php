<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Support\ConditionalJson;
use App\Support\RosterRoles;
use App\Support\SafeUrl;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * GET /api/v1/events/{slug}/roster — the ingested Attendees-page
 * mirror. Paginated (the attendee app fetches every page and renders
 * the full roster in one flowing list — see people.js — pagination
 * here just keeps any single response bounded) and never includes
 * suppressed entries.
 *
 * The same list for everyone, so each page is built once a minute and served
 * to every phone from that (ConditionalJson): a roster of hundreds is one
 * query per minute however many phones open Explore, and a phone that already
 * has the current page gets an empty 304. A change (someone joins discovery,
 * asks to be removed) shows within a minute.
 */
class RosterController extends Controller
{
    /** Longest a built page is reused. */
    private const TTL_SECONDS = 60;

    /** Bounds how many different pages a caller can make us keep. */
    private const MAX_PAGE = 500;

    public function __invoke(Event $event, Request $request): Response
    {
        $page = max(1, min(self::MAX_PAGE, (int) $request->query('page', 1)));

        return ConditionalJson::cached($request, "event:{$event->id}:roster:page:{$page}", self::TTL_SECONDS, 30, function () use ($event, $page) {
            try {
                return $this->page($event, $page, withOpenToMeet: true, withCards: true);
            } catch (QueryException $e) {
                // A table or column isn't there yet (a deploy that hasn't run
                // `php artisan migrate`). The attendee list must still load —
                // just without the shared Camp Cards, or the "open to meet" marks
                // too. The admin dashboard flags the pending migration.
                report($e);

                try {
                    return $this->page($event, $page, withOpenToMeet: true, withCards: false);
                } catch (QueryException) {
                    return $this->page($event, $page, withOpenToMeet: false, withCards: false);
                }
            }
        });
    }

    /**
     * Drops the built pages, so a change made by an attendee (a Camp Card put
     * on or taken off the list) shows on the next request rather than within
     * the minute. Cloudflare may still serve its own copy for up to 30 s.
     */
    public static function forget(Event $event): void
    {
        $pages = (int) ceil($event->attendeeRoster()->count() / 200) + 1;
        foreach (range(1, min($pages, self::MAX_PAGE)) as $page) {
            Cache::forget("event:{$event->id}:roster:page:{$page}");
        }
    }

    private function page(Event $event, int $page, bool $withOpenToMeet, bool $withCards): LengthAwarePaginator
    {
        $roles = $this->roles($event);

        return $event->attendeeRoster()
            ->where('is_suppressed', false)
            // "Open to meet": they picked this entry as themselves in attendee
            // discovery — their own choice to be found. One subquery, not one per row.
            ->when($withOpenToMeet, fn ($q) => $q->withExists(['discoveryProfile as open_to_meet' => fn ($q) => $q->alive($event)]))
            // "Show my Camp Card on the attendee list": the owner's own choice (SharedCampCard).
            ->when($withCards, fn ($q) => $q->with(['sharedCampCard' => fn ($q) => $q->alive($event)]))
            ->orderBy('name')
            // The same page number the cache key uses: left to read ?page itself, the paginator
            // took "02" or "2x" as page 1, and that copy was then served as page 2 to everyone.
            ->paginate(200, ['*'], 'page', $page)
            ->through(fn ($entry) => [
                // The id is what "that's me" in the discovery form sends back.
                'id' => $entry->id,
                'name' => $entry->name,
                'open_to_meet' => (bool) $entry->open_to_meet,
                // Only web addresses leave here, whatever was stored (rows
                // scraped before the scraper checked, or a future source).
                'gravatar_url' => SafeUrl::web($entry->gravatar_url),
                // The best photo found for them (FillMissingPhotosJob or manual override): show this; the Gravatar stays for matching.
                'photo_url' => SafeUrl::image($entry->photo()),
                'links' => collect($entry->links ?? [])
                    ->filter(fn ($link) => SafeUrl::web($link['url'] ?? null) !== null)
                    ->values()
                    ->all(),
                // Organizer / speaker / volunteer / microsponsor of this event, and a speaker's talks (RosterRoles).
                'roles' => $roles[$entry->id]['roles'] ?? [],
                'talks' => $roles[$entry->id]['talks'] ?? [],
                'camp_card' => $withCards && $entry->sharedCampCard ? $entry->sharedCampCard->publicCard() : null,
            ]);

    }

    /**
     * The roles marks are extra: if working them out fails, the list still
     * loads, just without them.
     *
     * @return array<int, array{roles: list<string>, talks: list<string>}>
     */
    private function roles(Event $event): array
    {
        try {
            return RosterRoles::forEvent($event);
        } catch (Throwable $e) {
            report($e);

            return [];
        }
    }
}

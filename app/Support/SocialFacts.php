<?php

namespace App\Support;

use App\Models\ContributorTable;
use App\Models\Event;
use Carbon\CarbonImmutable;
use Throwable;

/**
 * What an event's posts and reels can say about it (1 Dec 2026, owner: "more
 * informative, creative and event-relatable"): its days and what each one is
 * (Contributor Day, talks), how many sessions, workshops, tracks, speakers,
 * sponsors, organizers, volunteers and attendees, the venue and how to get
 * there, the Contributor Day tables, the ticket, the tagline and hashtag.
 * Only what the event's own data says; a fact it doesn't have is null or 0,
 * and the posts leave it out.
 */
class SocialFacts
{
    /** @return array<string, mixed> */
    public static function for(Event $event, ?CarbonImmutable $now = null): array
    {
        $info = $event->info ?? [];
        $zone = EventTime::zone($event);
        $sessions = collect(EventData::get($event->id, 'sessions') ?? [])
            ->filter(fn ($s) => is_array($s) && ! empty($s['starts_at']) && trim((string) ($s['title'] ?? '')) !== '');
        $words = fn (array $s) => mb_strtolower(implode(' ', [$s['title'] ?? '', ...($s['track_names'] ?? []), ...($s['category_names'] ?? [])]));
        $isTalk = fn (array $s) => ($s['session_type'] ?? 'session') === 'session';

        // Each day of the schedule, and whether it is Contributor Day (its sessions say so).
        $days = $sessions->groupBy(fn ($s) => CarbonImmutable::parse($s['starts_at'])->setTimezone($zone)->format('Y-m-d'))
            ->sortKeys()
            ->map(function ($list, $date) use ($zone, $words, $isTalk) {
                $contrib = $list->filter(fn ($s) => str_contains($words($s), 'contributor'))->count();
                $first = $list->sortBy('starts_at')->first();
                $day = CarbonImmutable::parse($date);

                return [
                    'date' => $date,
                    'label' => $day->format('D j M'),
                    'long' => $day->format('j F'),
                    'weekday' => $day->format('l'),
                    'kind' => $contrib > 0 && $contrib * 2 >= $list->count() ? 'contributor' : 'talks',
                    'sessions' => $list->filter($isTalk)->count(),
                    'first' => CarbonImmutable::parse($first['starts_at'])->setTimezone($zone)->format('g:i A'),
                ];
            })->values()->all();
        $contributor = collect($days)->firstWhere('kind', 'contributor');

        // The talks: sessions on the days that aren't Contributor Day (its agenda isn't talks).
        $contribDays = collect($days)->where('kind', 'contributor')->pluck('date')->all();
        $talks = $sessions->filter($isTalk)->reject(fn ($s) => in_array(CarbonImmutable::parse($s['starts_at'])->setTimezone($zone)->format('Y-m-d'), $contribDays, true));
        $workshops = $talks->filter(fn ($s) => preg_match('/workshop|hands[- ]on/', $words($s)))->count();
        $tracks = $talks->flatMap(fn ($s) => $s['track_names'] ?? [])->map(fn ($t) => trim((string) $t))->filter()->unique()->count();

        $tables = [];
        try {
            $tables = collect(ContributorTable::forEvent($event))->map->publicData()->pluck('name')->filter()->values()->all();
        } catch (Throwable) {
            // Before the tables' migration: none.
        }

        $venue = SocialKit::venue($event);
        $place = SocialKit::place($event);

        return [
            'name' => $event->display_name,
            'short' => SocialKit::shortName($event),
            'dates' => SocialKit::dates($event),
            'city' => $place,
            'venue' => $venue,
            // The venue's own name, before its address: "Dr. Ambedkar International Centre (DAIC)".
            'venueName' => trim(explode(',', $venue)[0] ?? ''),
            // The first way there the site names ("Janpath Metro (Violet Line, Exit 2 · 4 min walk)").
            'transit' => self::clean(trim(preg_split('/\s+\/\s+|;/u', (string) ($info['nearest_transit'] ?? ''))[0] ?? ''), 70),
            'wifi' => self::clean($info['wifi'] ?? null, 60),
            'socialEvent' => self::clean($info['social_event_info'] ?? null, 90),
            'days' => $days,
            'contributor' => $contributor !== null ? $contributor + ['place' => self::clean($info['contributor_day_location'] ?? null, 70)] : null,
            'sessions' => $talks->count(),
            'workshops' => $workshops,
            'tracks' => $tracks,
            'speakers' => count(EventData::get($event->id, 'speakers') ?? []),
            'sponsors' => count(EventData::get($event->id, 'sponsors') ?? []),
            'organizers' => count(EventData::get($event->id, 'organizers') ?? []),
            'volunteers' => count(EventData::get($event->id, 'volunteers') ?? []),
            'attendees' => $event->attendeeRoster()->where('is_suppressed', false)->count(),
            'tables' => $tables,
            'ticket' => self::ticket((string) ($info['registration_info'] ?? '')),
            // The event's own tickets page, from its important links ("https://delhi.wordcamp.org/2026/tickets/").
            'ticketsUrl' => collect(preg_split('/\s+/', (string) ($info['important_links'] ?? '')) ?: [])
                ->first(fn ($u) => SafeUrl::web($u) !== null && preg_match('~/tickets?/?(\?|$)~i', $u)),
            'tagline' => SiteTheme::tagline($event),
        ];
    }

    /**
     * The cheapest ticket the registration info names ("Regular Tickets (₹ 949.00, 55 left)"):
     * its price as written, without ".00", and how many are left when it says. Null without one.
     *
     * @return ?array{price: string, left: ?int}
     */
    public static function ticket(string $text): ?array
    {
        if (! preg_match_all('/([₹$€£]|Rs\.?|INR|USD|EUR)\s?([\d,]+(?:\.\d{1,2})?)(?:[^)]*?(\d+)\s+left)?/u', $text, $m, PREG_SET_ORDER)) {
            return null;
        }
        $offers = array_map(fn ($o) => [
            'value' => (float) str_replace(',', '', $o[2]),
            'price' => trim($o[1].(in_array($o[1], ['₹', '$', '€', '£'], true) ? '' : ' ').preg_replace('/\.00$/', '', $o[2])),
            'left' => isset($o[3]) && $o[3] !== '' ? (int) $o[3] : null,
        ], $m);
        $offers = array_values(array_filter($offers, fn ($o) => $o['value'] > 0));
        if ($offers === []) {
            return null;
        }
        usort($offers, fn ($a, $b) => $a['value'] <=> $b['value']);

        return ['price' => $offers[0]['price'], 'left' => $offers[0]['left']];
    }

    /** One line of the event's own info, trimmed to a sentence that fits a card; null when empty or too long to fit whole. */
    private static function clean(mixed $value, int $max): ?string
    {
        $text = trim(preg_replace('/\s+/u', ' ', strip_tags((string) $value)) ?? '');
        if ($text === '') {
            return null;
        }
        // The first sentence or part, when the whole is longer than a card line.
        if (mb_strlen($text) > $max) {
            $text = trim(preg_split('/(?<=[.;])\s|\s\/\s|\s·\s/u', $text)[0] ?? '');
        }

        return $text !== '' && mb_strlen($text) <= $max ? rtrim($text, '.;') : null;
    }
}

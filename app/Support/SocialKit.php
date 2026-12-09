<?php

namespace App\Support;

use App\Models\Event;
use App\Models\EventImageOverride;
use App\Models\SponsorLogo;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Schema;

/**
 * Admin / manager → Event → Social media: everything the page needs to draw
 * the event's posts and people cards in the browser (resources/js/social-kit.js)
 * — the facts, the brand colours, and ready captions built from templates
 * (owner's choice: templates, not AI; every caption can be edited before use).
 *
 * Captions only state what CampBuddy knows about the event: its name, dates,
 * place, links and counts. Nothing about a person beyond their public name,
 * role and talk (the people cards).
 */
class SocialKit
{
    /** Used until the brand colours are picked from the logo or set by hand. */
    public const DEFAULT_COLORS = ['primary' => '#7a1f2b', 'secondary' => '#e0a11b', 'ink' => '#231f20', 'paper' => '#fff8ee'];

    /** @return array{primary: string, secondary: string, ink: string, paper: string} */
    public static function colors(Event $event): array
    {
        $saved = is_array($event->brand_colors ?? null) ? $event->brand_colors : [];
        $colors = self::DEFAULT_COLORS;
        foreach ($colors as $key => $default) {
            if (isset($saved[$key]) && preg_match('/^#[0-9a-f]{6}$/i', $saved[$key])) {
                $colors[$key] = strtolower($saved[$key]);
            }
        }

        return $colors;
    }

    public static function hasSavedColors(Event $event): bool
    {
        return is_array($event->brand_colors ?? null) && $event->brand_colors !== [];
    }

    /** "Rajasthan" from wordcamp-rajasthan-2026 (or the short name, without a #). */
    public static function place(Event $event): string
    {
        $fromSlug = preg_replace(['/^wordcamp-/', '/-\d{4}$/'], '', (string) $event->slug);

        return ucwords(str_replace('-', ' ', (string) $fromSlug));
    }

    /** "#WordCamp #WordPress #WCRajasthan #WCRajasthan2026" */
    public static function hashtags(Event $event): string
    {
        $short = trim((string) $event->short_name);
        $local = $short !== '' && str_starts_with($short, '#') && ! str_contains($short, ' ')
            ? ltrim($short, '#')
            : 'WC'.str_replace(' ', '', self::place($event));
        $year = $event->starts_on?->format('Y');

        return implode(' ', array_values(array_unique(array_filter(['#WordCamp', '#WordPress', '#'.$local, $year ? '#'.$local.$year : null]))));
    }

    /** "3–4 Oct 2026" */
    public static function dates(Event $event): string
    {
        if (! $event->starts_on) {
            return '';
        }
        $start = $event->starts_on;
        $end = $event->ends_on;
        if (! $end || $end->isSameDay($start)) {
            return $start->format('j M Y');
        }
        if ($start->isSameMonth($end)) {
            return $start->format('j').'–'.$end->format('j M Y');
        }

        return $start->format('j M').' – '.$end->format('j M Y');
    }

    /** The venue's name, without its street address. */
    public static function venue(Event $event): string
    {
        $venue = trim((string) ($event->info['venue'] ?? ''));

        return trim(preg_split('/\s+[—–-]\s+/u', $venue)[0] ?? '');
    }

    public static function appUrl(Event $event): string
    {
        return route('event.home', $event).'?'.http_build_query(['utm_source' => 'social', 'utm_medium' => 'post', 'utm_campaign' => $event->slug]);
    }

    /** Days until the first day at the venue; null once it has started. */
    public static function daysToGo(Event $event, ?CarbonImmutable $now = null): ?int
    {
        if (! $event->starts_on) {
            return null;
        }
        $today = CarbonImmutable::parse(EventTime::today($event, $now));
        $days = (int) $today->diffInDays(CarbonImmutable::parse($event->starts_on->format('Y-m-d')), false);

        return $days > 0 ? $days : null;
    }

    /**
     * CampBuddy's own posts about an event — CampBuddy talking to the people
     * going to it, not the organizers announcing it. What the image says
     * (kicker, headline, line) and a caption; each post's QR / link carries
     * its own `utm_content` (link()).
     *
     * @return list<array<string, mixed>>
     */
    public static function posts(Event $event, ?CarbonImmutable $now = null): array
    {
        $name = $event->display_name;
        $short = self::shortName($event);
        $dates = self::dates($event);
        $place = self::venue($event) !== '' ? self::venue($event) : self::place($event);
        $when = trim($dates.($place !== '' ? ' · '.$place : ''));
        $at = $place !== '' ? " at {$place}" : '';
        $speakers = count(EventData::get($event->id, 'speakers') ?? []);
        $count = fn (int $n, string $one, string $many) => $n.' '.($n === 1 ? $one : $many);
        // The people and sponsors by name in the long captions (every name, whole), when there are 30 or fewer.
        $named = fn (array $list) => $list !== [] && count($list) <= 30 ? SocialCaptions::names(array_column($list, 'name')) : null;
        $speakerNames = $named(self::speakers($event));
        $sponsorNames = $named(self::sponsors($event));
        $organizerNames = $named(array_map(fn ($p) => ['name' => $p['name'] ?? ''], EventData::get($event->id, 'organizers') ?? []));
        $volunteerNames = $named(array_map(fn ($p) => ['name' => $p['name'] ?? ''], EventData::get($event->id, 'volunteers') ?? []));
        $newsItems = self::news($event);
        $sched = self::schedule($event, $now);
        $dayCount = count($sched['days']);
        $days = self::daysToGo($event, $now);
        // The site's own tagline ("Dil se Dilli, code se community"), as the site says it.
        $tagline = SiteTheme::tagline($event);
        $opening = $tagline !== null ? $tagline.(preg_match('/[.!?]$/u', $tagline) ? '' : '.') : null;
        // Every event gets its own wording: the same event always the same, the next one different.
        $pick = fn (string $key, array $options) => $options[crc32($event->slug.'|'.$key) % count($options)];

        // The venue's short name (before its first comma) and the event's own hashtag, for the new posts.
        $placeShort = trim(explode(',', $place)[0] ?? '') ?: $short;
        $hashtag = (string) (collect(preg_split('/\s+/', trim(self::hashtags($event))) ?: [])
            ->first(fn ($tag) => str_starts_with($tag, '#') && ! in_array(mb_strtolower($tag), ['#wordcamp', '#wordpress'], true)) ?? '');

        // What this event's own data says (SocialFacts): its days, numbers, venue and tables. The posts
        // say these facts (1 Dec 2026, owner: "more informative, creative and event-relatable"); CampBuddy
        // speaks in the call to action and the caption's last lines.
        $f = SocialFacts::for($event, $now);
        $city = $f['city'] !== '' ? $f['city'] : $short;
        $venueName = $f['venueName'] !== '' ? $f['venueName'] : $placeShort;
        $venueRest = trim(implode(',', array_slice(explode(',', $f['venue']), 1)));
        $contrib = $f['contributor'];
        $talkDays = array_values(array_filter($f['days'], fn ($d) => $d['kind'] === 'talks'));
        $dayN = count($f['days']);
        // "214 people" said as "210+" (it grows), from 20 up.
        $crowd = $f['attendees'] >= 20 ? (int) (floor($f['attendees'] / 10) * 10).'+' : null;
        $talkWords = $f['workshops'] > 0 ? 'Talks & workshops' : 'Talks';
        // The days as card rows: "Day 1 · Contributor Day — Sat 12 Dec · from 8:00 AM".
        $dayRows = array_map(fn ($d, $i) => [
            'icon' => $d['kind'] === 'contributor' ? 'laptop' : 'mic',
            'title' => ($dayN > 1 ? 'Day '.($i + 1).' · ' : '').($d['kind'] === 'contributor' ? 'Contributor Day' : $talkWords),
            'meta' => $d['label'].($d['kind'] === 'talks' && $d['sessions'] ? ' · '.$count($d['sessions'], 'session', 'sessions') : '').' · from '.$d['first'],
        ], $f['days'], array_keys($f['days']));
        $venueRow = $venueName !== '' ? ['icon' => 'map-pin', 'title' => $venueName, 'meta' => $f['transit'] ?? ($venueRest !== '' ? $venueRest : null)] : null;
        $ticketRow = $f['ticket'] ? ['icon' => 'ticket', 'title' => "Tickets from {$f['ticket']['price']}", 'meta' => 'On the official WordCamp site'] : null;
        $rows = fn (array $list) => array_values(array_filter($list));
        // The captions' fact lines (SocialCaptions 'facts'), each led by its emoji, and each post's own pick of them.
        $captionFacts = self::captionFacts($f, $speakers);
        $factsFor = [
            'save-the-date' => ['when', 'where', 'tickets'],
            'venue' => ['where', 'when', 'tickets'],
            'organizers' => ['when', 'where'],
            'tickets' => ['tickets', 'when', 'where', 'talks'],
            'speakers' => ['talks', 'when', 'tickets'],
            'news' => ['when', 'where'],
            'sponsors' => ['when', 'where'],
            'volunteers' => ['when', 'where'],
            'schedule' => ['when', 'talks'],
            'contributor' => ['contributor', 'where'],
            'app' => ['when', 'where'],
        ];
        // Each post's topic hashtag, after the event's own.
        $topicsFor = [
            'save-the-date' => ['#WordPressCommunity'], 'organizers' => ['#WordPressCommunity'],
            'tickets' => ['#WordPressCommunity'], 'speakers' => ['#WordPressCommunity'],
            'news' => ['#WordPressCommunity'], 'sponsors' => ['#OpenSource'],
            'volunteers' => ['#WordPressCommunity'], 'schedule' => ['#WordPressCommunity'],
            'contributor' => ['#ContributorDay'], 'app' => ['#WordPressCommunity'],
            'thank-you' => ['#WordPressCommunity'],
        ];
        $titles = fn (array $list) => array_map(fn ($r) => $r['title'], $rows($list));
        $first = $f['days'][0] ?? null;

        $saveRows = $rows([...array_slice($dayRows, 0, 3), $venueRow, $dayN ? null : ($dates !== '' ? ['icon' => 'calendar', 'title' => $dates] : null)]);
        $venueRows = $rows([
            $venueRow,
            $first ? ['icon' => 'clock', 'title' => "Doors open {$first['first']}", 'meta' => $first['label'].($dayN > 1 ? ' · day 1' : '')] : ($dates !== '' ? ['icon' => 'calendar', 'title' => $dates] : null),
            $contrib && $contrib['place'] ? ['icon' => 'laptop', 'title' => 'Contributor Day', 'meta' => $contrib['place']] : null,
            $ticketRow ?? ['icon' => 'phone', 'title' => 'Map, Wi-Fi and food details', 'meta' => 'In CampBuddy, also offline'],
        ]);
        $scheduleRows = $rows([
            ...array_map(fn ($r) => ['icon' => 'calendar', 'title' => $r['title'], 'meta' => $r['meta']], array_slice($dayRows, 0, 2)),
            $f['workshops'] ? ['icon' => 'book', 'title' => $count($f['workshops'], 'hands-on workshop', 'hands-on workshops')] : null,
            $f['tracks'] > 1 ? ['icon' => 'stage', 'title' => "{$f['tracks']} tracks running side by side", 'meta' => 'Pick your talks before the day'] : null,
            ['icon' => 'clock', 'title' => 'Save a talk, get a reminder before it'],
        ]);
        $appRows = $rows([
            ['icon' => 'mic', 'title' => $f['sessions'] ? "All {$f['sessions']} sessions with reminders" : 'Full schedule with talk reminders', 'meta' => 'Get a nudge before every saved talk'],
            ['icon' => 'phone', 'title' => 'Works 100% offline', 'meta' => 'Schedule, venue & notes stay on your phone'],
            ['icon' => 'users', 'title' => 'Find attendees & swap Camp Cards', 'meta' => 'See who shares your interests and connect via QR'],
            ['icon' => 'laptop', 'title' => 'Contributor Day table matcher', 'meta' => 'Three quick questions to pick your team'],
            ['icon' => 'gift', 'title' => 'Sponsor deals, venue & Wi-Fi details', 'meta' => 'First-timer guide & emergency contacts too'],
        ]);
        // What a ticket gets you (Early Bird / First Release): always shown, with price when parsed.
        $ticketRows = $rows([
            $dayN ? ['icon' => 'calendar', 'title' => $count($dayN, 'day', 'days').': '.implode(' + ', array_unique(array_map(fn ($d) => $d['kind'] === 'contributor' ? 'Contributor Day' : $talkWords, $f['days']))), 'meta' => $dates] : ($dates !== '' ? ['icon' => 'calendar', 'title' => $dates] : null),
            $f['sessions'] ? ['icon' => 'mic', 'title' => $count($f['sessions'], 'session', 'sessions').($f['tracks'] > 1 ? " in {$f['tracks']} tracks" : ''), 'meta' => $speakers ? $count($speakers, 'speaker', 'speakers') : null] : ['icon' => 'mic', 'title' => 'Talks, workshops & Q&A', 'meta' => 'Across the full event'],
            $crowd ? ['icon' => 'users', 'title' => "{$crowd} people to meet", 'meta' => 'The hallway track'] : ['icon' => 'users', 'title' => 'Meet the WordPress community', 'meta' => 'The hallway track'],
            $f['sponsors'] ? ['icon' => 'gift', 'title' => $count($f['sponsors'], 'sponsor booth', 'sponsor booths'), 'meta' => 'Deals for attendees'] : ['icon' => 'ticket', 'title' => 'Early bird & standard passes', 'meta' => 'Limited seats — book on the site'],
        ]);
        $newsRows = $newsItems !== []
            ? array_map(fn ($item) => ['icon' => 'book', 'title' => $item['title'], 'meta' => $item['date_label'] ?? $item['summary']], array_slice($newsItems, 0, 4))
            : [
                ['icon' => 'book', 'title' => 'Announcements from the organizers', 'meta' => 'Latest updates as they are published'],
                ['icon' => 'calendar', 'title' => 'Schedule & speaker news', 'meta' => 'Synced automatically into CampBuddy'],
                ['icon' => 'map-pin', 'title' => 'Venue & Contributor Day notes', 'meta' => 'Everything important in one place'],
            ];
        $price = $f['ticket']['price'] ?? null;

        $posts = [
            [
                'key' => 'save-the-date',
                'label' => 'Event announcement',
                'kicker' => trim($dates.($city !== '' ? ' · '.$city : ''), ' ·') ?: $pick('std-kicker', ['Coming up', 'Save the date', 'Mark your calendar']),
                'headline' => $dayN > 1 && $city !== '' ? $pick('std-head', ["*{$short}* is coming", "Save the date: *{$short}*", "{$dayN} days of *WordPress* in {$city}"]) : $pick('std-head', ["*{$short}* is coming", "Save the date: *{$short}*", "See you at *{$short}*"]),
                'line' => $tagline ?? ($venueName !== '' ? $venueName : $when),
                'card' => 'Save the date',
                'body' => 'points',
                'points' => $titles($saveRows),
                'rows' => $saveRows,
                'parts' => ['opening' => $opening, 'cta' => 'Plan your days in CampBuddy'] + $pick('std-caption', [
                    ['hook' => "Save the date: {$name} is on {$dates}.", 'body' => 'Going? CampBuddy is your free WordCamp companion: the schedule, the people to meet and Contributor Day tips, all in one place. No sign-up, nothing to install.'],
                    ['hook' => "{$dates}: that's {$name}. Mark your calendar.", 'body' => 'Planning to go? Save the talks you want, find people who share your interests and keep it all on your phone, even offline. Free, no sign-up.'],
                    ['hook' => "{$name} is coming".($city !== '' ? " to {$city}" : '')."! {$dates}.", 'body' => 'Get ready early with CampBuddy: the full schedule with reminders, people worth meeting and Contributor Day tips. Free, nothing to install.'],
                ]),
            ],
            [
                'key' => 'venue',
                'label' => 'Venue announcement',
                'kicker' => $pick('ven-kicker', ['Getting there', 'The venue', 'Where it happens']),
                'headline' => $venueName !== '' ? $pick('ven-head', ["See you at *{$venueName}*", "*{$short}* happens here", "Your way to *{$venueName}*"]) : "Where *{$short}* happens",
                'line' => $venueRest !== '' ? $venueRest : $when,
                'card' => 'Getting there',
                'body' => 'points',
                'points' => $titles($venueRows),
                'rows' => $venueRows,
                'parts' => ['cta' => 'Get the venue details in CampBuddy'] + $pick('ven-caption', [
                    ['hook' => "Here's how to get to {$name}.", 'body' => 'Directions, Wi-Fi, food and everything you need on the day are in CampBuddy, free and without a sign-up.'],
                    ['hook' => "Where is {$name}? Right here.", 'body' => 'Plan your way in, and find the Wi-Fi, food and help desk in CampBuddy.'],
                    ['hook' => "Mark the place for {$name}.", 'body' => 'CampBuddy has the venue details, the schedule and the people to meet, all on your phone.'],
                ]),
            ],
            [
                'key' => 'organizers',
                'label' => 'Organizers announcement',
                'kicker' => 'Organizers',
                'headline' => $f['organizers'] > 1 ? "*{$f['organizers']} organizers* behind {$short}" : "Meet the {$short} *organizers*",
                'line' => "The team making {$short} happen",
                'card' => 'Organizers',
                'body' => 'photos',
                'parts' => [
                    'hook' => "Meet the organizers of {$name}".($f['organizers'] ? ': '.$count($f['organizers'], 'person', 'people').' making it happen' : '').'.',
                    'extra' => $organizerNames !== null ? "With {$organizerNames}." : null,
                    'body' => 'Organizers are the community volunteers who plan every detail of a WordCamp. Say thanks when you see them!',
                    'cta' => 'Find the team in CampBuddy',
                ],
            ],
            [
                'key' => 'tickets',
                'label' => 'Tickets announcement',
                'kicker' => trim($dates.($city !== '' ? ' · '.$city : ''), ' ·') ?: 'Tickets',
                'headline' => $price
                    ? $pick('tix-head', ["What *{$price}* gets you", "Your *{$price}* ticket gets you", "*{$price}* for all of {$short}"])
                    : $pick('tix-eb-head', ['*Early Bird* tickets are out', "First release: *{$short}* tickets", "Grab your *{$short}* ticket"]),
                'line' => $f['ticketsUrl'] ? 'Tickets on '.preg_replace('~^https?://~', '', rtrim($f['ticketsUrl'], '/')) : "Tickets on the {$short} site",
                'card' => $price ? 'Ticket value' : 'Early bird & release',
                'body' => 'points',
                'points' => $titles($ticketRows),
                'rows' => $ticketRows,
                'parts' => [
                    'hook' => $price ? "What does a {$price} ticket to {$name} get you?" : "Tickets for {$name} are open — catch the early bird release!",
                    'body' => 'WordCamp tickets stay affordable thanks to the sponsors and volunteers. Get yours on the WordCamp site, then plan your days in CampBuddy, free and without a sign-up.',
                    'cta' => 'Plan your days in CampBuddy',
                ],
            ],
            [
                'key' => 'speakers',
                'label' => 'Speakers announcement',
                'kicker' => 'Speakers',
                'headline' => $speakers > 1 ? $pick('spk-head', ["*{$speakers} speakers* at {$short}", "Meet the {$short} *speakers*", "On stage at *{$short}*"]) : $pick('spk-head', ["Meet the {$short} *speakers*", "The voices of *{$short}*", "On stage at *{$short}*"]),
                'line' => implode(' · ', array_filter([$f['sessions'] ? $count($f['sessions'], 'session', 'sessions') : null, $f['tracks'] > 1 ? "{$f['tracks']} tracks" : null, $talkDays ? $talkDays[0]['label'] : null])) ?: $pick('spk-line', ['Their talks are in CampBuddy', 'Save their talks in CampBuddy', 'Get a reminder before each talk']),
                'card' => 'On stage',
                'body' => 'photos',
                'parts' => [
                    'hook' => "Meet the speakers of {$name}".($speakers ? ': '.$count($speakers, 'person sharing what they know', 'people sharing what they know') : '').'.',
                    'extra' => $speakerNames !== null ? "With {$speakerNames}." : null,
                    'cta' => 'Save their talks in CampBuddy',
                ] + $pick('spk-caption', [
                    ['body' => 'Find every talk, save the ones you want and get a reminder before it starts.'],
                    ['body' => "See who is talking about what, and save the talks you don't want to miss."],
                    ['body' => 'Their talks are in CampBuddy: save yours and get a nudge before they start.'],
                ]),
            ],
            [
                'key' => 'news',
                'label' => 'Event news & blog',
                'picker' => $newsItems !== [] ? 'news' : null,
                'kicker' => $newsItems !== [] && ! empty($newsItems[0]['date_label']) ? "Blog · {$newsItems[0]['date_label']}" : 'Event news',
                'headline' => $newsItems !== [] ? $newsItems[0]['title'] : "News & updates from *{$short}*",
                'line' => $newsItems !== [] ? ($newsItems[0]['summary'] ?: "Published on the {$short} blog") : 'Latest announcements from the WordCamp site',
                'card' => 'Latest news',
                'body' => 'points',
                'points' => $titles($newsRows),
                'rows' => $newsRows,
                'parts' => [
                    'hook' => $newsItems !== [] ? "Latest from {$name}: \"{$newsItems[0]['title']}\"." : "Stay up to date with {$name}.",
                    'body' => $newsItems !== [] && ! empty($newsItems[0]['summary']) ? $newsItems[0]['summary'] : 'Read the latest announcements from the organizers and keep all event details handy in CampBuddy.',
                    'cta' => "Follow {$short} updates in CampBuddy",
                ],
            ],
            [
                'key' => 'sponsors',
                'label' => 'Sponsors announcement',
                'kicker' => $pick('spo-kicker', ['Say hi at their booths', 'Sponsors', 'Thank you, sponsors']),
                'headline' => $f['sponsors'] > 1 ? $pick('spo-head', ["*{$f['sponsors']} sponsors* make {$short} happen", "The sponsors behind *{$short}*", "Thanks to these *{$f['sponsors']} sponsors*"]) : $pick('spo-head', ['The sponsors who make it *happen*', "The sponsors behind *{$short}*", 'Thanks to these *sponsors*']),
                'line' => $talkDays ? "Visit their booths on {$talkDays[0]['label']}" : 'Their deals are in CampBuddy',
                'card' => 'Made possible by',
                'body' => 'logos',
                'parts' => [
                    'extra' => $sponsorNames !== null ? "Thank you, {$sponsorNames}." : null,
                    'cta' => 'See their attendee deals in CampBuddy',
                ] + $pick('spo-caption', [
                    ['hook' => "These sponsors help keep {$name} affordable.", 'body' => 'Stop by their booths to say thanks, and find the deals they offer attendees in CampBuddy.'],
                    ['hook' => "{$name} happens with help from these sponsors.", 'body' => 'Visit their booths and see their attendee deals in CampBuddy.'],
                    ['hook' => "Say thanks to the sponsors of {$name}.", 'body' => 'Drop by their booths, and check CampBuddy for the deals they offer attendees.'],
                ]),
            ],
            [
                'key' => 'volunteers',
                'label' => 'Volunteers announcement',
                'kicker' => 'Volunteers',
                'headline' => $f['volunteers'] > 1 ? "*{$f['volunteers']} volunteers* keeping {$short} running" : "Meet the {$short} *volunteers*",
                'line' => "Say thanks when you see them at {$short}",
                'card' => 'Volunteers',
                'body' => 'photos',
                'parts' => [
                    'hook' => "Meet the volunteers of {$name}".($f['volunteers'] ? ': '.$count($f['volunteers'], 'person', 'people').' keeping the day running' : '').'.',
                    'extra' => $volunteerNames !== null ? "Thank you, {$volunteerNames}." : null,
                    'body' => 'Volunteers help at registration, rooms and hallways so everyone has a great WordCamp. Say thanks when you see them!',
                    'cta' => 'Find everyone in CampBuddy',
                ],
            ],
            [
                'key' => 'schedule',
                'label' => 'Schedule announcement',
                'kicker' => 'The schedule is out',
                'headline' => $f['sessions'] ? $pick('sch-head', ["*{$f['sessions']} sessions* to pick from", "Your {$short} schedule is *out*", "Plan your *{$short}* in minutes"]) : $pick('sch-head', ['The full schedule, in your *pocket*', 'Every talk, *one tap* away', "Plan your *{$short}* in minutes"]),
                'line' => implode(' · ', array_filter([$f['tracks'] > 1 ? "{$f['tracks']} tracks" : null, $speakers ? $count($speakers, 'speaker', 'speakers') : null, $f['workshops'] ? $count($f['workshops'], 'workshop', 'workshops') : null])) ?: $when,
                'card' => 'In the schedule',
                'body' => 'points',
                'points' => $titles($scheduleRows),
                'rows' => $scheduleRows,
                'parts' => [
                    'hook' => "The {$name} schedule is in CampBuddy".($f['sessions'] ? ': '.$count($f['sessions'], 'session', 'sessions').($speakers ? ' and '.$count($speakers, 'speaker', 'speakers') : '') : '').'.',
                    'cta' => 'See the full schedule',
                ] + $pick('sch-caption', [
                    ['body' => 'Save the talks you like and get a reminder before each one, even offline.'],
                    ['body' => 'Tap a talk to save it, and CampBuddy reminds you before it starts. Works offline too.'],
                    ['body' => 'Build your own day in a minute and never miss the talk you came for.'],
                ]),
            ],
            [
                'key' => 'contributor',
                'label' => 'Contributor Day announcement',
                'kicker' => $contrib ? "Contributor Day · {$contrib['label']}" : 'Contributor Day',
                'headline' => count($f['tables']) > 1 ? $pick('con-head', ['*'.count($f['tables']).' tables* to give back', 'Pick your table: *'.count($f['tables']).' teams*', '*'.count($f['tables']).' ways* to give back to WordPress']) : $pick('con-head', ['Find your Contributor Day *table*', 'Give back to *WordPress*', 'Pick your Contributor Day *team*']),
                'line' => $contrib ? trim($contrib['weekday'].' '.$contrib['long'].' · from '.$contrib['first'].($contrib['place'] ? ' · '.$contrib['place'] : ($venueName !== '' ? " · {$venueName}" : ''))) : $pick('con-line', ['CampBuddy matches you with a team', 'No coding needed, every table welcomes you', 'Three questions, one team for you']),
                'card' => 'Contributor Day',
                'body' => 'tables',
                'parts' => ['cta' => 'Find your table in CampBuddy', 'extra' => count($f['tables']) > 1 ? 'Tables: '.SocialCaptions::names($f['tables']).'.' : null] + $pick('con-caption', [
                    ['hook' => "Not sure which Contributor Day table to join at {$name}?", 'body' => 'Answer three quick questions in CampBuddy and it suggests a team for you. No coding needed, every table welcomes beginners.'],
                    ['hook' => "Contributor Day at {$name} has a place for you.", 'body' => 'Translators, designers, writers, testers and developers all have a table. CampBuddy asks three questions and points you to yours.'],
                    ['hook' => "Your first contribution to WordPress can happen at {$name}.", 'body' => 'On Contributor Day, let CampBuddy suggest a team that fits you. No coding needed.'],
                ]),
            ],
            [
                'key' => 'app',
                'label' => 'Get ready with CampBuddy',
                'kicker' => $days === 1 ? 'Tomorrow · Get ready' : 'Get ready with CampBuddy',
                'headline' => "Get ready for *{$short}* with CampBuddy",
                'line' => $crowd ? "Everything {$crowd} attendees need on the day" : "Your complete {$short} companion",
                'card' => 'All in CampBuddy',
                'body' => 'features',
                'rows' => $appRows,
                'parts' => ['cta' => "Open {$short} in CampBuddy", 'xbody' => 'Offline schedule, talk reminders, Camp Cards, Contributor Day matcher & sponsor deals. Free, no sign-up.'] + $pick('app-caption', [
                    ['hook' => "Ready for {$name}? Keep your entire WordCamp in CampBuddy.", 'body' => 'Full schedule with reminders, offline access, people who share your interests, Camp Card QR swap, Contributor Day table matcher, sponsor deals and venue info. Free, no sign-up.'],
                    ['hook' => "One day to go — get ready for {$name} with CampBuddy.", 'body' => 'Save your talks for reminders, browse offline when Wi-Fi is busy, match your Contributor Day table, unlock sponsor deals and meet attendees. Free and without a sign-up.'],
                    ['hook' => "Make the most of {$name} tomorrow with CampBuddy.", 'body' => 'Schedule, reminders, offline mode, attendee discovery, Contributor Day team matcher, venue guide and sponsor deals — all in one link, free and nothing to install.'],
                ]),
            ],
            [
                'key' => 'thank-you',
                'label' => 'Thank you',
                'kicker' => 'That\'s a wrap',
                'headline' => $pick('ty-head', ["Thank you, *{$short}*!", "That's a wrap, *{$short}*!", "Thanks for a great *{$short}*"]),
                'line' => implode(' · ', array_filter([$f['sessions'] ? $count($f['sessions'], 'session', 'sessions') : null, $speakers ? $count($speakers, 'speaker', 'speakers') : null, $f['volunteers'] ? $count($f['volunteers'], 'volunteer', 'volunteers') : null])) ?: 'Your day is saved in CampBuddy',
                'card' => "That's a wrap",
                'body' => 'points',
                'points' => ['Your talks and notes stay in the app', 'The people you met, all in one place', 'Save your whole day as a PDF', 'See you at the next WordCamp'],
                'rows' => [
                    ['icon' => 'book', 'title' => 'Your talks and notes stay in the app'],
                    ['icon' => 'users', 'title' => 'The people you met, all in one place'],
                    ['icon' => 'bag', 'title' => 'Save your whole day as a PDF'],
                    ['icon' => 'heart', 'title' => 'See you at the next WordCamp'],
                ],
                'parts' => [
                    'opening' => $opening,
                    'hook' => "Thank you for using CampBuddy at {$name}!",
                    'xbody' => 'See you at the next WordCamp.',
                    'cta' => 'Open your day in CampBuddy',
                ] + $pick('ty-caption', [
                    ['body' => "Your sessions, notes and the people you met stay in the app, and you can save it all as a PDF.\n\nThank you to the organizers, volunteers, speakers and sponsors who made it happen. See you at the next WordCamp."],
                    ['body' => "Everything from your day stays in the app: talks, notes and new friends. Save it as a PDF to keep.\n\nA big thank you to everyone who made {$short} happen. See you at the next WordCamp."],
                    ['body' => "Your notes and the people you met are still in the app, ready to save as a PDF.\n\nThanks to the organizers, volunteers, speakers and sponsors. See you at the next WordCamp."],
                ]),
            ],
        ];

        $plan = [
            'save-the-date' => '6+ weeks before',
            'venue' => '5 weeks before',
            'organizers' => '4–5 weeks before',
            'tickets' => '4 weeks before',
            'speakers' => '3–4 weeks before',
            'news' => '3 weeks before',
            'sponsors' => '2–3 weeks before',
            'volunteers' => '2 weeks before',
            'schedule' => '10 days before',
            'contributor' => '1 week before',
            'app' => '1 day before',
            'thank-you' => 'The day after',
        ];
        // …and the tentative day for it (SocialPlan), counted back from the event's first day.
        $dates = SocialPlan::dates($event, $now);
        $posts = collect($posts)
            ->sortBy(fn ($post) => array_search($post['key'], array_keys($plan), true))
            ->map(fn ($post) => $post + [
                'when' => $plan[$post['key']] ?? null,
                'date' => $dates[$post['key']]['date'] ?? null,
                'date_label' => $dates[$post['key']]['label'] ?? null,
            ])
            ->values()->all();

        // One caption per network (SocialCaptions), each post with its own tagged link; `caption` is the
        // LinkedIn one, the fullest, for what takes a single caption (the native app, Publish).
        $tags = self::hashtags($event);

        return array_map(function (array $post) use ($event, $tags, $captionFacts, $factsFor, $topicsFor) {
            $parts = $post['parts'] ?? null;
            unset($post['parts']);
            $extras = [
                'facts' => array_values(array_filter(array_map(fn ($k) => $captionFacts[$k] ?? null, $factsFor[$post['key']] ?? []))),
                'topics' => $topicsFor[$post['key']] ?? [],
                'link' => self::shortLink($event, $post['key']),
            ];
            $post['captions'] = $parts !== null ? SocialCaptions::make($parts + $extras, $tags) : ['instagram' => '', 'linkedin' => '', 'x' => ''];
            $post['caption'] = $post['captions']['linkedin'];

            return $post;
        }, $posts);
    }

    /**
     * The short link (ShortLinkController) a caption ends with: /q/{event id}/{post or role}, which goes on to
     * the event with the same utm_ tags as link() — shorter to read, the same in Analytics.
     */
    public static function shortLink(Event $event, string $content): string
    {
        return route('event.short', ['eventId' => $event->id, 'content' => $content]);
    }

    /**
     * The event's facts as caption lines, each led by its emoji (SocialCaptions 'facts'): when (each day and
     * what it is), where (the venue and its nearest transit), tickets (the cheapest and the event's own tickets
     * page), talks, people, Contributor Day. Only what SocialFacts knows.
     *
     * @param  array<string, mixed>  $f  SocialFacts::for()
     * @return array<string, string>
     */
    public static function captionFacts(array $f, ?int $speakers = null): array
    {
        $count = fn (int $n, string $one, string $many) => $n.' '.($n === 1 ? $one : $many);
        $speakers ??= $f['speakers'];
        $days = implode(' · ', array_map(fn ($d) => $d['label'].': '.($d['kind'] === 'contributor' ? 'Contributor Day' : ($d['sessions'] ? $count($d['sessions'], 'session', 'sessions') : 'talks')), $f['days']));
        $crowd = $f['attendees'] >= 20 ? (int) (floor($f['attendees'] / 10) * 10).'+' : null;
        $contrib = $f['contributor'];

        return array_filter([
            'when' => ($days !== '' ? $days : $f['dates']) !== '' ? '📅 '.($days !== '' ? $days : $f['dates']) : null,
            'where' => $f['venue'] !== '' ? '📍 '.$f['venue'].($f['transit'] ? ' · '.trim((string) preg_replace('/\s*\(.*$/u', '', $f['transit'])) : '') : null,
            'tickets' => $f['ticket'] ? '🎟️ Tickets from '.$f['ticket']['price'].($f['ticketsUrl'] ? ": {$f['ticketsUrl']}" : '') : ($f['ticketsUrl'] ? "🎟️ Tickets: {$f['ticketsUrl']}" : null),
            'talks' => $f['sessions'] ? '🎤 '.implode(' · ', array_filter([$count($f['sessions'], 'session', 'sessions'), $speakers ? $count($speakers, 'speaker', 'speakers') : null, $f['tracks'] > 1 ? "{$f['tracks']} tracks" : null, $f['workshops'] ? $count($f['workshops'], 'workshop', 'workshops') : null])) : null,
            'people' => $crowd ? "👋 {$crowd} people going" : null,
            'contributor' => $contrib ? '🛠️ Contributor Day: '.$contrib['label'].', from '.$contrib['first'].(count($f['tables']) > 1 ? ' · '.count($f['tables']).' team tables' : '') : null,
        ]);
    }

    /**
     * The link every card's QR (and caption) opens: the event in CampBuddy,
     * tagged with the event and the post or role it came from.
     */
    public static function link(Event $event, string $content): string
    {
        return route('event.home', $event).'?'.http_build_query([
            'utm_source' => 'campbuddy',
            'utm_medium' => 'social',
            'utm_campaign' => $event->slug,
            'utm_content' => $content,
        ]);
    }

    /** "WordCamp Rajasthan" without the year, for short headlines. */
    public static function shortName(Event $event): string
    {
        return trim((string) preg_replace('/\s+\d{4}$/', '', (string) $event->display_name));
    }

    /**
     * The schedule as the Today / Spotlight posts need it, with times already
     * in the venue's time zone (any "running late" delay included).
     *
     * @return array{days: list<array{key: string, label: string}>, sessions: list<array<string, mixed>>, next: ?int}
     */
    public static function schedule(Event $event, ?CarbonImmutable $now = null): array
    {
        $zone = EventTime::zone($event);
        $now ??= CarbonImmutable::now();
        $speakers = collect(EventData::get($event->id, 'speakers') ?? [])->map(function ($p) use ($event, &$overrides) {
            if (! is_array($p)) {
                return $p;
            }
            $overrides ??= self::resolvedOverrides($event);
            $name = trim((string) ($p['name'] ?? ''));
            $override = $name !== '' ? self::overrideForPerson($overrides, 'speaker', $name) : null;
            $p['resolved_photo'] = $override ?? SafeUrl::image($p['avatar_url'] ?? $p['gravatar_url'] ?? null);

            return $p;
        })->keyBy('id');

        $sessions = collect(ScheduleDelay::apply($event, EventData::get($event->id, 'sessions') ?? []))
            ->filter(fn ($s) => is_array($s) && ! empty($s['starts_at']) && ($s['title'] ?? '') !== '')
            ->map(function ($s) use ($zone, $speakers) {
                $start = CarbonImmutable::parse($s['starts_at'])->setTimezone($zone);
                $people = collect($s['speaker_ids'] ?? [])->map(fn ($id) => $speakers->get($id))->filter();

                return [
                    'id' => $s['id'],
                    'title' => $s['title'],
                    'at' => $start->toIso8601String(),
                    'day' => $start->format('Y-m-d'),
                    'time' => $start->format('g:i A'),
                    'track' => $s['track_names'][0] ?? null,
                    'type' => $s['session_type'] ?? null,
                    'speakers' => $people->pluck('name')->values()->all(),
                    'photos' => $people->map(fn ($p) => self::bigPhoto($p['resolved_photo'] ?? $p['avatar_url'] ?? $p['gravatar_url'] ?? null))->filter()->values()->all(),
                ];
            })
            ->sortBy('at')
            ->values();

        $days = $sessions->pluck('day')->unique()->values()
            ->map(fn ($day) => ['key' => $day, 'label' => CarbonImmutable::parse($day)->format('D j M')])->all();
        $next = $sessions->first(fn ($s) => CarbonImmutable::parse($s['at'])->greaterThan($now) && ($s['speakers'] !== []))
            ?? $sessions->first(fn ($s) => $s['speakers'] !== []) ?? $sessions->first();

        return ['days' => $days, 'sessions' => $sessions->all(), 'next' => $next['id'] ?? null];
    }

    /** A Gravatar at a size fit for a post. */
    public static function bigPhoto(?string $url, int $size = 600): ?string
    {
        if (! $url) {
            return null;
        }

        if (! str_contains($url, 'gravatar.com/')) {
            return $url;
        }
        $url = (string) preg_replace('/([?&])s=\d+/', '$1s='.$size, $url);

        // No picture of their own: Gravatar answers 404 instead of its grey silhouette, and the
        // card draws their initials in the brand colours.
        return str_contains($url, 'd=') ? (string) preg_replace('/([?&])d=[^&]*/', '$1d=404', $url) : $url.(str_contains($url, '?') ? '&' : '?').'d=404';
    }

    /** @return list<array{id: int, title: string, summary: ?string, date: ?string, date_label: ?string, link: ?string}> */
    public static function news(Event $event): array
    {
        return collect(EventData::get($event->id, 'news') ?? [])
            ->filter(fn ($p) => is_array($p) && ! empty($p['title']))
            ->take(5)
            ->values()
            ->all();
    }

    /** @return list<array{name: string, photo: ?string}> the speakers for the lineup post */
    public static function speakers(Event $event): array
    {
        $overrides = self::resolvedOverrides($event);

        return collect(EventData::get($event->id, 'speakers') ?? [])
            ->map(function ($p) use ($overrides) {
                $name = trim((string) ($p['name'] ?? ''));
                $override = $name !== '' ? self::overrideForPerson($overrides, 'speaker', $name) : null;
                $photo = $override ?? SafeUrl::image($p['avatar_url'] ?? $p['gravatar_url'] ?? null);

                return ['name' => (string) ($p['name'] ?? ''), 'photo' => self::bigPhoto($photo, 300)];
            })
            ->filter(fn ($p) => $p['name'] !== '')
            // The same person listed twice: one face.
            ->unique(fn ($p) => mb_strtolower(trim($p['name'])))
            ->values()->all();
    }

    /** @return list<array{name: string, logo: ?string, tier: ?string}> */
    public static function sponsors(Event $event): array
    {
        $overrides = self::resolvedOverrides($event);
        $sponsorOverrides = $overrides['byType']['sponsor'] ?? [];

        $repoAll = Schema::hasTable('sponsor_logos') ? SponsorLogo::query()->get() : collect();
        $repoByNormalized = $repoAll->keyBy('normalized_name');
        $repoByHost = $repoAll->filter(fn (SponsorLogo $l) => filled($l->website_host))->keyBy('website_host');

        return collect(EventData::get($event->id, 'sponsors') ?? [])
            ->map(function ($s) use ($sponsorOverrides, $repoByNormalized, $repoByHost) {
                $rawName = (string) ($s['name'] ?? '');
                $name = trim($rawName);
                $key = $name !== '' ? EventImageOverride::keyFor('sponsor', $name) : '';
                $logo = ($key !== '' ? ($sponsorOverrides[$key] ?? null) : null)
                    ?? SafeUrl::image($s['logo_url'] ?? null)
                    ?? ($name !== '' ? SponsorLogo::findMatch($name, $s['website'] ?? null, $repoByNormalized, $repoByHost)?->url() : null);

                return ['name' => $rawName, 'logo' => $logo, 'tier' => $s['tier_names'][0] ?? null];
            })
            ->filter(fn ($s) => $s['name'] !== '')
            ->unique(fn ($s) => mb_strtolower(trim($s['name'])))
            ->values()->all();
    }

    /**
     * People for the bulk cards: everyone with a role on the list, or with a
     * Camp Card they chose to show there — name, photo, roles, a speaker's
     * first talk, and a caption. The site's organizers, speakers and
     * volunteers who aren't on the attendee list get a card too, with the
     * site's photo of them (siteOnly).
     *
     * @return list<array<string, mixed>>
     */
    public static function people(Event $event): array
    {
        $roles = RosterRoles::forEvent($event);
        $overrides = self::resolvedOverrides($event);
        $sitePhotos = self::sitePeoplePhotos($event, $overrides);
        $columns = Schema::hasColumn('attendee_roster', 'photo_url') ? ['id', 'name', 'gravatar_url', 'photo_url', 'photo_source'] : ['id', 'name', 'gravatar_url'];
        $entries = $event->attendeeRoster()->where('is_suppressed', false)->orderBy('name')->get($columns);

        $cards = [];
        try {
            $cards = \App\Models\SharedCampCard::where('event_id', $event->id)->alive($event)->pluck('fields', 'attendee_roster_id')->all();
        } catch (\Throwable) {
            // Before the migration: roles only.
        }

        $tags = self::hashtags($event);
        $people = [];
        // One person, one card: two list entries for the same person (two
        // tickets) are told apart by their Gravatar, else their name, and
        // their roles are put together.
        $seen = [];
        // List entry id => their card, for the site's people below.
        $cardOf = [];
        foreach ($entries as $entry) {
            $personRoles = $roles[$entry->id]['roles'] ?? [];
            $card = $cards[$entry->id] ?? null;
            if ($personRoles === [] && ! $card) {
                continue;
            }
            $key = $entry->gravatar_url ? (string) preg_replace('/\?.*$/', '', $entry->gravatar_url) : mb_strtolower(trim($entry->name));
            if (isset($seen[$key])) {
                $i = $seen[$key];
                $cardOf[$entry->id] = $i;
                $people[$i]['roles'] = array_values(array_unique([...$people[$i]['roles'], ...$personRoles]));
                $people[$i]['role_labels'] = array_map(fn ($r) => RosterRoles::LABELS[$r] ?? $r, $people[$i]['roles']);
                $people[$i]['talk'] ??= $roles[$entry->id]['talks'][0] ?? null;
                $people[$i]['card'] ??= $card;

                continue;
            }
            $seen[$key] = count($people);
            $cardOf[$entry->id] = count($people);

            $labels = array_map(fn ($r) => RosterRoles::LABELS[$r] ?? $r, $personRoles);
            $talk = $roles[$entry->id]['talks'][0] ?? null;

            $role = $personRoles[0] ?? 'camp-card';
            $link = self::link($event, 'people-'.str_replace('_', '-', $role));
            $people[] = [
                'id' => $entry->id,
                'name' => $entry->name,
                // Match Photos & Logos priority: explicit override -> roster photo_url -> site role photo -> roster gravatar.
                'photo' => self::bigPhoto(self::resolveRosterPersonPhoto($entry, $personRoles, $overrides, $sitePhotos)),
                'roles' => $personRoles,
                'role_labels' => $labels,
                'talk' => $talk,
                'card' => $card,
                'link' => $link,
            ];
        }

        $people = self::siteOnly($event, $people, $cardOf, $overrides);

        // Their captions once their roles are all in (one person, two tickets: both roles).
        // `caption` is the LinkedIn one, for what takes a single caption (the native app).
        $facts = self::captionFacts(SocialFacts::for($event));
        $talks = collect(self::schedule($event)['sessions'] ?? [])->keyBy(fn ($s) => mb_strtolower(trim((string) $s['title'])));
        foreach ($people as $i => $person) {
            $role = $person['roles'][0] ?? 'camp-card';
            $talk = $talks->get(mb_strtolower(trim((string) ($person['talk'] ?? ''))));
            $own = array_filter([
                $talk ? '🎤 "'.$talk['title'].'" · '.implode(' · ', array_filter([CarbonImmutable::parse($talk['day'])->format('D j M'), $talk['time'], $talk['track']])) : null,
                $facts['when'] ?? null, $facts['where'] ?? null, $facts['tickets'] ?? null,
            ]);
            $parts = self::personParts($event, $person);
            // Their talk is the first fact line (with its day, time and room): not again as the body.
            if ($talk !== null && ($role === 'speaker')) {
                $parts['body'] = null;
            }
            $people[$i]['captions'] = SocialCaptions::make($parts + [
                'facts' => array_values($own),
                'topics' => ['#WordPressCommunity'],
                'link' => self::shortLink($event, 'people-'.str_replace('_', '-', $role)),
            ], $tags);
            $people[$i]['caption'] = $people[$i]['captions']['linkedin'];
        }

        return $people;
    }

    /** The roles the site's own lists give (organizers, speakers, volunteers pages). */
    private const SITE_ROLES = ['organizer', 'speaker', 'volunteer'];

    /**
     * The site's organizers, speakers and volunteers who aren't on the
     * attendee list (RosterRoles::unlisted: no ticket yet, or their name is on
     * it twice) — a card each, with the site's photo and a speaker's first
     * talk, so the studio has everyone the site lists. One person on two of
     * the site's lists is one card; so is someone whose card is already here
     * for another of those roles under the same name. Never added to the card
     * of an entry whose automatic match was taken off by hand. Ids are the
     * site's post ids, negative: never a list entry's id.
     *
     * @param  list<array<string, mixed>>  $people
     * @param  array<int, int>  $cardOf  list entry id => index in $people
     * @return list<array<string, mixed>>
     */
    private static function siteOnly(Event $event, array $people, array $cardOf, array $overrides = []): array
    {
        $unlisted = RosterRoles::unlisted($event);
        if ($unlisted === []) {
            return $people;
        }
        $overrides = $overrides !== [] ? $overrides : self::resolvedOverrides($event);

        // Cards that already carry a role from the site's lists, by loose name.
        $byName = [];
        foreach ($people as $i => $person) {
            if (array_intersect(self::SITE_ROLES, $person['roles']) !== []) {
                $byName[PersonName::loose((string) $person['name'])] ??= $i;
            }
        }
        $byHash = [];

        foreach ($unlisted as $one) {
            $person = $one['person'];
            $role = $one['role'];
            $name = trim((string) $person['name']);
            $loose = PersonName::loose($name);
            $hash = RosterRoles::avatarHash($person['gravatar_url'] ?? null);
            $taken = array_map(fn ($id) => $cardOf[$id] ?? -1, $one['ids']);
            $sitePhoto = ($name !== '' ? self::overrideForPerson($overrides, $role, $name) : null)
                ?? SafeUrl::image($person['avatar_url'] ?? $person['gravatar_url'] ?? null);

            $i = ($hash !== null ? ($byHash[$hash] ?? null) : null) ?? $byName[$loose] ?? null;
            if ($i !== null && ! in_array($i, $taken, true)) {
                $mine = array_values(array_filter(RosterRoles::ROLES, fn ($r) => $r === $role || in_array($r, $people[$i]['roles'], true)));
                $people[$i]['roles'] = $mine;
                $people[$i]['role_labels'] = array_map(fn ($r) => RosterRoles::LABELS[$r] ?? $r, $mine);
                $people[$i]['link'] = self::link($event, 'people-'.str_replace('_', '-', $mine[0]));
                $people[$i]['talk'] ??= $one['talks'][0] ?? null;
                $people[$i]['photo'] ??= self::bigPhoto($sitePhoto);

                continue;
            }

            $id = (int) ($person['id'] ?? 0);
            $i = count($people);
            $people[] = [
                'id' => $id > 0 ? -$id : -(crc32($role.':'.$name) & 0x7FFFFFFF),
                'name' => $name,
                // Override -> site's photo of them (else their Gravatar there); none: initials.
                'photo' => self::bigPhoto($sitePhoto),
                'roles' => [$role],
                'role_labels' => [RosterRoles::LABELS[$role]],
                'talk' => $one['talks'][0] ?? null,
                'card' => null,
                'link' => self::link($event, 'people-'.$role),
            ];
            $byName[$loose] ??= $i;
            if ($hash !== null) {
                $byHash[$hash] = $i;
            }
        }

        // In name order, as the list itself is.
        $collator = class_exists(\Collator::class) ? new \Collator('root') : null;
        usort($people, fn ($a, $b) => $collator ? $collator->compare((string) $a['name'], (string) $b['name']) : strcasecmp((string) $a['name'], (string) $b['name']));

        return $people;
    }

    /**
     * Load per-event manual image overrides once for consistent Photos & Logos / Studio parity.
     *
     * @return array{byType: array<string, array<string, string>>, personAny: array<string, string>}
     */
    private static function resolvedOverrides(Event $event): array
    {
        if (! Schema::hasTable('event_image_overrides')) {
            return ['byType' => [], 'personAny' => []];
        }

        $byType = [];
        $personAny = [];
        foreach (EventImageOverride::where('event_id', $event->id)->get() as $override) {
            $url = $override->url();
            if (! $url) {
                continue;
            }
            $byType[$override->entity_type][$override->entity_key] = $url;
            if (in_array($override->entity_type, self::SITE_ROLES, true)) {
                $personAny[$override->entity_key] ??= $url;
            }
        }

        return ['byType' => $byType, 'personAny' => $personAny];
    }

    /** @param array{byType: array<string, array<string, string>>, personAny: array<string, string>} $overrides */
    private static function overrideForPerson(array $overrides, string $role, string $name): ?string
    {
        $key = EventImageOverride::keyFor($role, $name);

        return $overrides['byType'][$role][$key] ?? $overrides['personAny'][$key] ?? null;
    }

    /**
     * Index organizers, speakers and volunteers' own site photos so roster entries
     * whose Gravatar is missing (d=404) still inherit their Photos & Logos portrait.
     *
     * @param  array{byType: array<string, array<string, string>>, personAny: array<string, string>}  $overrides
     * @return array{byName: array<string, string>, byHash: array<string, string>}
     */
    private static function sitePeoplePhotos(Event $event, array $overrides): array
    {
        $byName = [];
        $byHash = [];
        foreach (['organizer' => 'organizers', 'speaker' => 'speakers', 'volunteer' => 'volunteers'] as $role => $feedKey) {
            foreach (EventData::get($event->id, $feedKey) ?? [] as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $name = trim((string) ($item['name'] ?? ''));
                $photo = ($name !== '' ? self::overrideForPerson($overrides, $role, $name) : null)
                    ?? SafeUrl::image($item['avatar_url'] ?? $item['gravatar_url'] ?? null);
                if (! $photo) {
                    continue;
                }
                $loose = $name !== '' ? PersonName::loose($name) : '';
                if ($loose !== '') {
                    $byName[$loose] ??= $photo;
                }
                if ($hash = RosterRoles::avatarHash($item['gravatar_url'] ?? $item['avatar_url'] ?? null)) {
                    $byHash[$hash] ??= $photo;
                }
            }
        }

        return ['byName' => $byName, 'byHash' => $byHash];
    }

    /**
     * Resolve an attendee roster person's portrait using the same priority as Photos & Logos.
     *
     * @param  list<string>  $roles
     * @param  array{byType: array<string, array<string, string>>, personAny: array<string, string>}  $overrides
     * @param  array{byName: array<string, string>, byHash: array<string, string>}  $sitePhotos
     */
    private static function resolveRosterPersonPhoto(
        \App\Models\AttendeeRoster $entry,
        array $roles,
        array $overrides,
        array $sitePhotos,
    ): ?string {
        $name = trim((string) $entry->name);
        if ($name !== '') {
            foreach ($roles as $role) {
                if ($url = self::overrideForPerson($overrides, $role, $name)) {
                    return $url;
                }
            }
            $loose = PersonName::loose($name);
            if ($loose !== '' && isset($overrides['personAny'][$loose])) {
                return $overrides['personAny'][$loose];
            }
        }

        if (! empty($entry->photo_url)) {
            return $entry->photo_url;
        }

        $hash = RosterRoles::avatarHash($entry->gravatar_url);
        $siteMatch = ($hash !== null ? ($sitePhotos['byHash'][$hash] ?? null) : null)
            ?? (($name !== '' && ($loose = PersonName::loose($name)) !== '') ? ($sitePhotos['byName'][$loose] ?? null) : null);

        if ($siteMatch && ($entry->gravatar_url === null || ! str_contains($siteMatch, 'gravatar.com/'))) {
            return $siteMatch;
        }

        return $entry->gravatar_url;
    }

    /**
     * What a person's caption says, by their first role: a speaker's talk, an
     * organizer's or volunteer's thanks, a table lead's table… Always their
     * whole name; nothing about them beyond their public name, role and talk.
     *
     * @param  array<string, mixed>  $person
     * @return array<string, mixed>
     */
    private static function personParts(Event $event, array $person): array
    {
        $name = trim((string) $person['name']);
        $at = $event->display_name;
        $talk = trim((string) ($person['talk'] ?? ''));

        return match ($person['roles'][0] ?? 'camp-card') {
            'speaker' => $talk !== ''
                ? ['hook' => "{$name} is speaking at {$at}.", 'xhook' => "{$name} is speaking at {$at}: \"{$talk}\"", 'body' => "Talk: \"{$talk}\"", 'xbody' => 'Get a reminder before it starts.', 'cta' => 'Save the talk in CampBuddy']
                : ['hook' => "{$name} is speaking at {$at}.", 'body' => 'Find their talk in the schedule and get a reminder before it starts.', 'cta' => 'Save the talk in CampBuddy'],
            'organizer' => ['hook' => "Meet {$name}, one of the organizers of {$at}.", 'body' => 'Organizers are the people who make a WordCamp happen. Say thanks when you see them!', 'cta' => 'Find everyone worth meeting in CampBuddy'],
            'volunteer' => ['hook' => "Meet {$name}, volunteering at {$at}.", 'body' => 'Volunteers keep the day running. Say thanks when you see them!', 'cta' => 'Find everyone worth meeting in CampBuddy'],
            'sponsor' => ['hook' => "Meet {$name} from the sponsors of {$at}.", 'body' => 'Say hi when you see them at the event.', 'cta' => "See the sponsors' attendee deals in CampBuddy"],
            'microsponsor' => ['hook' => "{$name} is a microsponsor of {$at}.", 'body' => 'Thank you for supporting your WordPress community!', 'cta' => 'Find everyone worth meeting in CampBuddy'],
            'media_partner' => ['hook' => "Meet {$name}, media partner of {$at}.", 'body' => 'Follow their coverage of the event, and say hi when you see them.', 'cta' => 'Find everyone worth meeting in CampBuddy'],
            'table_lead' => ['hook' => "Meet {$name}, a Contributor Day table lead at {$at}.", 'body' => 'Join their table and give back to WordPress. Many tables need no coding at all.', 'cta' => 'Pick your table in CampBuddy'],
            default => ['hook' => "Say hi to {$name} at {$at}!", 'body' => 'CampBuddy shows who shares your interests, so the first hello is easy.', 'cta' => 'Find them in CampBuddy'],
        };
    }

    /** @return array<string, mixed> everything social-kit.js needs */
    public static function data(Event $event): array
    {
        return [
            'event' => [
                'name' => $event->display_name,
                'dates' => self::dates($event),
                'place' => self::venue($event) ?: self::place($event),
                'site' => $event->source_site_url,
                'app' => self::appUrl($event),
                'hashtags' => self::hashtags($event),
                'logo' => $event->logoUrl() ?? $event->faviconUrl(),
                'mark' => $event->faviconUrl() ?? $event->logoUrl(),
                'slug' => $event->slug,
                // The countdown counts from these in the browser, so a card drawn tomorrow says one day less.
                'starts' => $event->starts_on?->format('Y-m-d'),
                'timezone' => EventTime::zone($event)->getName(),
                // Every card's QR: the event in CampBuddy; social-kit.js adds the card's utm_content.
                'qr' => route('event.home', $event).'?'.http_build_query(['utm_source' => 'campbuddy', 'utm_medium' => 'social', 'utm_campaign' => $event->slug]),
                // The cards' QR: the short link (/q/{id}/{post}, ShortLinkController), about 29 modules instead
                // of 45, so the code still scans off a phone screen. social-kit.js adds the post or role.
                'qrShort' => (string) preg_replace('#/x$#', '', route('event.short', ['eventId' => $event->id, 'content' => 'x'])),
                // Same event, same look; another event, another (social-kit.js seeds its shapes with this).
                'seed' => crc32((string) $event->slug),
            ],
            'colors' => self::colors($event),
            'colorsSaved' => self::hasSavedColors($event),
            // The event's fact lines for the captions the browser writes (resources/js/studio/),
            // and the numbers its cards and reels promote it with (a ticket, the days, the sessions…).
            'captionFacts' => self::captionFacts($facts = SocialFacts::for($event)),
            'promo' => [
                'ticket' => $facts['ticket']['price'] ?? null,
                'tickets' => $facts['ticketsUrl'] ? preg_replace('~^https?://~', '', rtrim($facts['ticketsUrl'], '/')) : null,
                'venue' => $facts['venueName'],
                'city' => $facts['city'],
                'days' => count($facts['days']),
                'sessions' => $facts['sessions'],
                'speakers' => $facts['speakers'],
                'sponsors' => $facts['sponsors'],
                'organizers' => $facts['organizers'],
                'volunteers' => $facts['volunteers'],
                'tables' => count($facts['tables']),
                'crowd' => $facts['attendees'] >= 20 ? (int) (floor($facts['attendees'] / 10) * 10).'+' : null,
            ],
            'posts' => self::posts($event),
            'people' => self::people($event),
            'speakers' => self::speakers($event),
            'sponsors' => self::sponsors($event),
            'news' => self::news($event),
            'schedule' => self::schedule($event),
            'tables' => collect(\App\Models\ContributorTable::forEvent($event))->map->publicData()->values()->all(),
            'short' => self::shortName($event),
            // The WordCamp site's own colours, fonts and artwork (read from its home page).
            'site' => SiteTheme::get($event),
        ];
    }
}

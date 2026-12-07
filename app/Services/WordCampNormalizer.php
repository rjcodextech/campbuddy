<?php

namespace App\Services;

use App\Support\HtmlText;
use App\Support\PersonName;
use App\Support\RosterRoles;
use App\Support\SafeUrl;

/**
 * Transforms raw wp/v2 REST payloads into the flat shape CampBuddy
 * actually renders from — resolving taxonomy joins and pulling the meta
 * fields that matter (session start time, sponsor website, ...) out from
 * under WordPress's generic post envelope.
 */
class WordCampNormalizer
{
    public function __construct(private readonly WordCampRestClient $client) {}

    /** Longest session description kept — enough to decide, small enough for the page. */
    private const DESCRIPTION_LIMIT = 600;

    /**
     * @param  array<int, array<string, mixed>>  $sessions
     * @param  array<int, string>  $trackNames
     * @param  array<int, string>  $categoryNames
     * @param  array<string, array<int, int>>  $shownOnSchedule  normalized title => minutes on the site's schedule page
     * @param  ?string  $eventStartDate  the event's first and last day ("2026-11-21"), to place a page-only time
     * @param  array<string, array<int, array{minutes: int, date: ?string}>>  $scheduleSlots  SchedulePageProbe::slotsFor()
     * @return array<int, array<string, mixed>>
     */
    public function normalizeSessions(
        array $sessions,
        array $trackNames,
        array $categoryNames = [],
        ?\DateTimeZone $zone = null,
        array $shownOnSchedule = [],
        ?string $eventStartDate = null,
        array $scheduleSlots = [],
        ?string $eventEndDate = null,
    ): array {
        $clock = $zone ? self::sessionClock($sessions, $zone, $shownOnSchedule) : null;

        return array_map(function (array $session) use ($trackNames, $categoryNames, $zone, $clock, $eventStartDate, $eventEndDate, $scheduleSlots) {
            $meta = is_array($session['meta'] ?? null) ? $session['meta'] : [];
            $trackIds = $this->ids($session['session_track'] ?? []);
            $categoryIds = $this->ids($session['session_category'] ?? []);
            $startsAt = is_numeric($meta['_wcpt_session_time'] ?? null) ? (int) $meta['_wcpt_session_time'] : 0;
            $duration = is_numeric($meta['_wcpt_session_duration'] ?? null) ? (int) $meta['_wcpt_session_duration'] : null;

            // The site's own time when it has one; else, only if its schedule page shows this session at one
            // time on one of the event's days. Otherwise none ("Time to be announced") — never a guess.
            $startsAtInstant = $startsAt > 0
                ? self::sessionInstant($startsAt, $zone, $clock)
                : self::shownOnPage($session, $zone, $scheduleSlots, $eventStartDate, $eventEndDate);

            return [
                'id' => $session['id'],
                'title' => $this->decodeTitle($this->rendered($session['title'] ?? null)),
                'link' => $this->httpUrl($session['link'] ?? null),
                'speaker_ids' => $this->ids($meta['_wcpt_speaker_id'] ?? []),
                'track_ids' => $trackIds,
                'track_names' => $this->names($trackIds, $trackNames),
                'category_names' => $this->names($categoryIds, $categoryNames),
                'starts_at' => $startsAtInstant,
                'duration_seconds' => $duration !== null && $duration > 0 ? $duration : null,
                'session_type' => is_string($meta['_wcpt_session_type'] ?? null) ? $meta['_wcpt_session_type'] : null,
                // What the talk is about — the one thing a first-timer needs to
                // choose between two sessions. Plain text, never markup.
                'description' => HtmlText::plain($this->rendered($session['content'] ?? null), self::DESCRIPTION_LIMIT)
                    ?? HtmlText::plain($this->rendered($session['excerpt'] ?? null), self::DESCRIPTION_LIMIT),
                'slides_url' => $this->httpUrl($meta['_wcpt_session_slides'] ?? null),
                'video_url' => $this->httpUrl($meta['_wcpt_session_video'] ?? null),
            ];
        }, $sessions);
    }

    /**
     * @param  array<int, array<string, mixed>>  $speakers
     * @return array<int, array<string, mixed>>
     */
    public function normalizeSpeakers(array $speakers): array
    {
        return array_map(function (array $speaker) {
            $bioHtml = $this->rendered($speaker['content'] ?? null);

            return [
                'id' => $speaker['id'],
                'name' => $this->decodeTitle($this->rendered($speaker['title'] ?? null)),
                'bio_html' => $bioHtml,
                // The site's own photo of them first (organizers chose it for this WordCamp), else their Gravatar.
                'avatar_url' => $this->featuredImage($speaker, 'medium') ?? $this->avatar($speaker),
                // Kept apart: the Gravatar is how a speaker is matched to their attendee-list entry (RosterRoles).
                'gravatar_url' => $this->avatar($speaker),
                'wporg_username' => $this->username($speaker),
                'link' => $this->httpUrl($speaker['link'] ?? null),
                'social_links' => $this->client->extractSocialLinks($bioHtml),
            ];
        }, $speakers);
    }

    /**
     * @param  array<int, array<string, mixed>>  $sponsors
     * @param  array<int, string>  $tierNames
     * @param  array<string, string>  $pageLogoMap
     * @return array<int, array<string, mixed>>
     */
    public function normalizeSponsors(array $sponsors, array $tierNames, array $pageLogoMap = []): array
    {
        return array_map(function (array $sponsor) use ($tierNames, $pageLogoMap) {
            $tierIds = $this->ids($sponsor['sponsor_level'] ?? []);
            $contentHtml = $this->rendered($sponsor['content'] ?? null);
            $slug = strtolower((string) ($sponsor['slug'] ?? ''));
            $name = $this->decodeTitle($this->rendered($sponsor['title'] ?? null));
            $cleanName = strtolower(trim($name));

            $pageLogo = ($slug !== '' && isset($pageLogoMap[$slug])) ? SafeUrl::web($pageLogoMap[$slug]) : null;
            if (! $pageLogo && $slug !== '') {
                $alphanumericSlug = preg_replace('/[^a-z0-9]/', '', $slug);
                if (isset($pageLogoMap[$alphanumericSlug])) {
                    $pageLogo = SafeUrl::web($pageLogoMap[$alphanumericSlug]);
                }
            }
            if (! $pageLogo && $cleanName !== '') {
                if (isset($pageLogoMap[$cleanName])) {
                    $pageLogo = SafeUrl::web($pageLogoMap[$cleanName]);
                } else {
                    $alphanumericName = preg_replace('/[^a-z0-9]/', '', $cleanName);
                    if (isset($pageLogoMap[$alphanumericName])) {
                        $pageLogo = SafeUrl::web($pageLogoMap[$alphanumericName]);
                    }
                }
            }

            return [
                'id' => $sponsor['id'],
                'name' => $name,
                'description_html' => $contentHtml,
                'website' => $this->httpUrl($sponsor['meta']['_wcpt_sponsor_website'] ?? null),
                // Shown as an <img> in CampBuddy's pages: web addresses only.
                'logo_url' => SafeUrl::web($this->client->extractFirstImage($contentHtml))
                    ?? $this->featuredImage($sponsor)
                    ?? $pageLogo,
                'tier_ids' => $tierIds,
                'tier_names' => $this->names($tierIds, $tierNames),
                'link' => $this->httpUrl($sponsor['link'] ?? null),
            ];
        }, $sponsors);
    }

    /**
     * The post's featured image (asked for with _embed=wp:featuredmedia): a
     * copy about 768 px wide when the site made one (sharp in print, light on
     * a phone), else the file itself; web addresses only.
     *
     * @param  array<string, mixed>  $post
     */
    private function featuredImage(array $post, string $prefer = 'medium_large'): ?string
    {
        $media = $post['_embedded']['wp:featuredmedia'][0] ?? null;
        if (! is_array($media)) {
            return null;
        }
        $sizes = $media['media_details']['sizes'] ?? [];

        // A person's photo: the 300 px copy is plenty for a round picture (and light on a phone).
        return ($prefer === 'medium' ? SafeUrl::web($sizes['medium']['source_url'] ?? null) : null)
            ?? SafeUrl::web($sizes['medium_large']['source_url'] ?? null)
            ?? SafeUrl::web($sizes['large']['source_url'] ?? null)
            ?? SafeUrl::web($sizes['full']['source_url'] ?? null)
            ?? SafeUrl::web($sizes['thumbnail']['source_url'] ?? null)
            ?? SafeUrl::web($media['source_url'] ?? null);
    }

    /**
     * @param  array<int, array<string, mixed>>  $organizers
     * @return array<int, array<string, mixed>>
     */
    public function normalizeOrganizers(array $organizers): array
    {
        return array_map(function (array $organizer) {
            $bioHtml = $this->rendered($organizer['content'] ?? null);

            return [
                'id' => $organizer['id'],
                'name' => $this->decodeTitle($this->rendered($organizer['title'] ?? null)),
                'bio_html' => $bioHtml,
                'avatar_url' => $this->featuredImage($organizer, 'medium') ?? $this->avatar($organizer),
                'gravatar_url' => $this->avatar($organizer),
                'wporg_username' => $this->username($organizer),
                'link' => $this->httpUrl($organizer['link'] ?? null),
                'social_links' => $this->client->extractSocialLinks($bioHtml),
            ];
        }, $organizers);
    }

    /**
     * Volunteers carry only a name (no photo, no bio) — enough to mark them
     * on the attendee list (RosterRoles).
     *
     * @param  array<int, array<string, mixed>>  $volunteers
     * @return array<int, array{id: mixed, name: string}>
     */
    public function normalizeVolunteers(array $volunteers): array
    {
        return array_values(array_filter(array_map(function (array $volunteer) {
            $item = [
                'id' => $volunteer['id'] ?? null,
                'name' => $this->decodeTitle($this->rendered($volunteer['title'] ?? null)),
            ];
            if ($avatar = $this->featuredImage($volunteer, 'medium') ?? $this->avatar($volunteer)) {
                $item['avatar_url'] = $avatar;
            }
            if ($gravatar = $this->avatar($volunteer)) {
                $item['gravatar_url'] = $gravatar;
            }

            return $item;
        }, $volunteers), fn (array $v) => $v['id'] !== null && $v['name'] !== ''));
    }

    /**
     * Merges HTML-parsed sponsors (e.g. sponsors added via WordPress blocks without a wcb_sponsor
     * REST post) into the normalized REST sponsor list without duplicating existing entries.
     *
     * @param  array<int, array<string, mixed>>  $restSponsors
     * @param  array<int, array<string, mixed>>  $pageSponsors
     * @return array<int, array<string, mixed>>
     */
    public function mergePageSponsors(array $restSponsors, array $pageSponsors): array
    {
        if ($pageSponsors === []) {
            return $restSponsors;
        }

        $stems = [];
        $logoFiles = [];
        foreach ($restSponsors as $idx => $sp) {
            foreach ($this->sponsorMatchKeys((string) ($sp['name'] ?? ''), (string) ($sp['link'] ?? '')) as $key) {
                $stems[$key] = $idx;
            }
            if (! empty($sp['logo_url'])) {
                $file = strtolower((string) pathinfo((string) parse_url((string) $sp['logo_url'], PHP_URL_PATH), PATHINFO_FILENAME));
                $file = preg_replace('/[^a-z0-9]/', '', $file);
                if ($file !== '') {
                    $logoFiles[$file] = $idx;
                }
            }
        }

        $merged = $restSponsors;
        foreach ($pageSponsors as $pageItem) {
            $name = trim((string) ($pageItem['name'] ?? ''));
            if ($name === '') {
                continue;
            }

            $matchedIdx = null;
            foreach ($this->sponsorMatchKeys($name, (string) ($pageItem['link'] ?? '')) as $key) {
                if (isset($stems[$key])) {
                    $matchedIdx = $stems[$key];
                    break;
                }
            }
            if ($matchedIdx === null && ! empty($pageItem['logo_url'])) {
                $file = strtolower((string) pathinfo((string) parse_url((string) $pageItem['logo_url'], PHP_URL_PATH), PATHINFO_FILENAME));
                $file = preg_replace('/[^a-z0-9]/', '', $file);
                if ($file !== '' && isset($logoFiles[$file])) {
                    $matchedIdx = $logoFiles[$file];
                }
            }

            if ($matchedIdx !== null) {
                if (empty($merged[$matchedIdx]['logo_url']) && ! empty($pageItem['logo_url'])) {
                    $merged[$matchedIdx]['logo_url'] = SafeUrl::web($pageItem['logo_url']);
                }
                if (empty($merged[$matchedIdx]['website']) && ! empty($pageItem['website'])) {
                    $merged[$matchedIdx]['website'] = SafeUrl::web($pageItem['website']);
                }

                continue;
            }

            $key = preg_replace('/[^a-z0-9]/', '', strtolower($name));
            $merged[] = [
                'id' => 900000 + (abs(crc32("page_sponsor:{$key}")) % 900000),
                'name' => $name,
                'description_html' => '',
                'website' => SafeUrl::web($pageItem['website'] ?? null),
                'logo_url' => SafeUrl::web($pageItem['logo_url'] ?? null),
                'tier_ids' => [],
                'tier_names' => [trim((string) ($pageItem['tier_name'] ?? '')) ?: 'Sponsor'],
                'link' => SafeUrl::web($pageItem['link'] ?? null),
            ];
            $stems[$key] = count($merged) - 1;
        }

        return $merged;
    }

    /**
     * Normalizes media/community partners scraped from partner pages or sponsor partner blocks.
     *
     * @param  array<int, array<string, mixed>>  $rawPartners
     * @return array<int, array<string, mixed>>
     */
    public function normalizeMediaPartners(array $rawPartners): array
    {
        return array_values(array_filter(array_map(function (array $p) {
            $name = trim((string) ($p['name'] ?? ''));
            if ($name === '') {
                return null;
            }
            $key = preg_replace('/[^a-z0-9]/', '', strtolower($name));

            return [
                'id' => 950000 + (abs(crc32("media_partner:{$key}")) % 900000),
                'name' => $name,
                'description_html' => '',
                'website' => SafeUrl::web($p['website'] ?? null),
                'logo_url' => SafeUrl::web($p['logo_url'] ?? null),
                'tier_ids' => [],
                'tier_names' => [trim((string) ($p['tier_name'] ?? '')) ?: 'Media Partner'],
                'link' => SafeUrl::web($p['link'] ?? null),
            ];
        }, $rawPartners)));
    }

    /**
     * Merges normalized REST people (speakers/organizers/volunteers) with HTML-scraped people,
     * enriching missing avatars and adding any individuals missing from REST.
     *
     * @param  array<int, array<string, mixed>>  $restItems
     * @param  array<int, array<string, mixed>>  $pageItems
     * @return array<int, array<string, mixed>>
     */
    public function mergePagePeople(array $restItems, array $pageItems): array
    {
        if ($pageItems === []) {
            return $restItems;
        }

        $byKey = [];
        foreach ($restItems as $idx => $person) {
            $name = (string) ($person['name'] ?? '');
            foreach ([RosterRoles::nameKey($name), PersonName::loose($name)] as $k) {
                if ($k !== '') {
                    $byKey[$k] = $idx;
                }
            }
        }

        $merged = $restItems;
        foreach ($pageItems as $person) {
            $name = (string) ($person['name'] ?? '');
            $exact = RosterRoles::nameKey($name);
            $loose = PersonName::loose($name);
            if ($exact === '' && $loose === '') {
                continue;
            }

            $matchedIdx = $byKey[$exact] ?? $byKey[$loose] ?? null;
            if ($matchedIdx !== null) {
                if (empty($merged[$matchedIdx]['avatar_url']) && ! empty($person['avatar_url'])) {
                    $merged[$matchedIdx]['avatar_url'] = $person['avatar_url'];
                }
                if (empty($merged[$matchedIdx]['social_links']) && ! empty($person['social_links'])) {
                    $merged[$matchedIdx]['social_links'] = $person['social_links'];
                }

                continue;
            }

            $merged[] = $person;
            if ($exact !== '') {
                $byKey[$exact] = count($merged) - 1;
            }
            if ($loose !== '') {
                $byKey[$loose] = count($merged) - 1;
            }
        }

        return $merged;
    }

    /** @return list<string> */
    private function sponsorMatchKeys(string $name, string $link = ''): array
    {
        $keys = [];
        $lower = strtolower(trim($name));
        if ($lower !== '') {
            $keys[] = preg_replace('/[^a-z0-9]/', '', $lower);
            $stripped = preg_replace('/\b(ltd|limited|inc|llc|infotech|technologies|technology|solutions|seo|group|co)\b/i', '', $lower);
            $strippedKey = preg_replace('/[^a-z0-9]/', '', trim((string) $stripped));
            if ($strippedKey !== '') {
                $keys[] = $strippedKey;
            }
        }
        if ($link !== '' && preg_match('#/sponsor/([^/]+)/?#i', $link, $m)) {
            $keys[] = preg_replace('/[^a-z0-9]/', '', strtolower($m[1]));
        }

        return array_values(array_unique(array_filter($keys, fn ($k) => $k !== '')));
    }

    /** A WordPress `{ rendered: "…" }` field's string, or "" for anything else. */
    private function rendered(mixed $field): string
    {
        return is_array($field) && is_string($field['rendered'] ?? null) ? $field['rendered'] : '';
    }

    /**
     * A list of positive integer ids out of whatever the site sent — a
     * single id, a list, numeric strings — never a crash on odd data.
     *
     * @return array<int, int>
     */
    private function ids(mixed $value): array
    {
        $list = is_array($value) ? $value : [$value];

        return array_values(array_unique(array_map('intval', array_filter(
            $list,
            fn ($id) => is_numeric($id) && (int) $id > 0
        ))));
    }

    /**
     * @param  array<int, int>  $ids
     * @param  array<int, string>  $lookup
     * @return array<int, string>
     */
    private function names(array $ids, array $lookup): array
    {
        return array_values(array_filter(array_map(
            fn ($id) => isset($lookup[$id]) ? $this->decodeTitle((string) $lookup[$id]) : null,
            $ids
        )));
    }

    /** Their WordPress.org username (the site's `_wcpt_user_name` field), when the organizers filled it in. */
    private function username(array $person): ?string
    {
        $name = trim((string) ($person['meta']['_wcpt_user_name'] ?? ''));

        return preg_match('/^[A-Za-z0-9._@-]{1,60}$/', $name) ? $name : null;
    }

    /** The largest Gravatar the site offers, as a safe web address. */
    private function avatar(array $person): ?string
    {
        $urls = is_array($person['avatar_urls'] ?? null) ? $person['avatar_urls'] : [];

        return SafeUrl::web($urls[96] ?? $urls['96'] ?? $urls[48] ?? $urls['48'] ?? $urls[24] ?? $urls['24'] ?? null);
    }

    /**
     * These URLs come from a third-party site and end up as link targets and
     * the in-app browser's iframe src — so only real web addresses get through.
     * A `javascript:` (or `data:`) value would otherwise run in CampBuddy's
     * own origin. Also absorbs a missing/empty meta key without an
     * "undefined array key" error aborting the whole event's ingestion.
     */
    private function httpUrl(mixed $url): ?string
    {
        if (! is_string($url)) {
            return null;
        }

        $url = trim($url);

        return preg_match('#^https?://#i', $url) === 1 ? $url : null;
    }

    /**
     * A session the site has not timed in its settings, timed from its own schedule page — only when
     * the page shows it at exactly one time on one of the event's days.
     *
     * @param  array<string, array<int, array{minutes: int, date: ?string}>>  $slots
     */
    private static function shownOnPage(array $session, ?\DateTimeZone $zone, array $slots, ?string $start, ?string $end): ?string
    {
        if ($zone === null) {
            return null;
        }

        $placed = [];
        foreach ($slots[SchedulePageProbe::normalizeTitle((string) ($session['title']['rendered'] ?? ''))] ?? [] as $slot) {
            $date = self::slotDate($slot['date'] ?? null, $start, $end);
            if ($date !== null && isset($slot['minutes'])) {
                $placed["{$date} {$slot['minutes']}"] = [$date, (int) $slot['minutes']];
            }
        }
        // Not on the page, or on it at two different times: no time rather than a wrong one.
        if (count($placed) !== 1) {
            return null;
        }

        [$date, $minutes] = reset($placed);

        return (new \DateTimeImmutable(sprintf('%s %02d:%02d:00', $date, intdiv($minutes, 60), $minutes % 60), $zone))->format('c');
    }

    /**
     * Which of the event's days a schedule-page date heading means: "2026-11-22" if it is one of them,
     * "--11-22" (no year on the page) in the event's own year, no heading only for a one-day event.
     */
    public static function slotDate(?string $date, ?string $start, ?string $end): ?string
    {
        if ($start === null) {
            return null;
        }
        $end ??= $start;

        if ($date === null) {
            return $start === $end ? $start : null;
        }

        if (str_starts_with($date, '--')) {
            foreach (array_unique([substr($start, 0, 4), substr($end, 0, 4)]) as $year) {
                $candidate = $year.substr($date, 1);
                if ($candidate >= $start && $candidate <= $end) {
                    return $candidate;
                }
            }

            return null;
        }

        return $date >= $start && $date <= $end ? $date : null;
    }

    /**
     * WordPress's REST API returns `title.rendered` (and any other
     * "rendered" field meant for display) with HTML entities already
     * encoded — e.g. a real apostrophe comes through as `&#8217;`. That's
     * fine if you inject it as HTML, but everywhere this app treats a
     * title as plain text (JS's textContent-based escaping, Blade's
     * {{ }}) it would otherwise double-encode: the literal `&` gets
     * re-escaped to `&amp;`, and the raw entity code shows up on screen
     * instead of the character it represents.
     *
     * We strip all tags and recursively decode HTML entities up to 5 passes
     * until the string stabilizes, cleanly resolving double/triple encoded
     * feeds (`&amp;amp;`, `&amp;#8211;`, etc.) without leaving entity noise.
     */
    public function decodeTitle(string $title): string
    {
        $title = strip_tags($title);
        for ($i = 0; $i < 5; $i++) {
            $decoded = html_entity_decode($title, ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($decoded === $title) {
                break;
            }
            $title = $decoded;
        }

        return trim(preg_replace('/\s+/u', ' ', $title) ?? '');
    }

    /**
     * WordCamp saves a session's time as the clock time at the venue, packed
     * into a Unix timestamp as if that clock time were UTC ("10:00" in Jaipur
     * is stored as 10:00 UTC). So the real moment is that clock time *in the
     * event's zone*. $clock 'instant' is the other reading (a true UTC
     * timestamp), used only when the site itself shows otherwise.
     */
    public static function sessionInstant(int $timestamp, ?\DateTimeZone $zone, ?string $clock = 'wall'): string
    {
        if ($zone === null) {
            return gmdate('c', $timestamp);
        }

        if ($clock === 'instant') {
            return (new \DateTimeImmutable('@'.$timestamp))->setTimezone($zone)->format('c');
        }

        return (new \DateTimeImmutable(gmdate('Y-m-d H:i:s', $timestamp), $zone))->format('c');
    }

    /**
     * Double-checks which reading the site uses, against the time it shows
     * for the same sessions (its session_date_time field, e.g. "10:00 am"):
     * does that match the timestamp read as clock time ('wall', WordCamp's
     * normal behaviour) or as a true UTC moment shown in the event's zone
     * ('instant')? 'wall' unless the site clearly says otherwise.
     *
     * When the REST field is missing, the times printed on the site's own
     * schedule page (SchedulePageProbe, $shownOnSchedule: title => minutes)
     * cast the votes instead.
     *
     * @param  array<int, array<string, mixed>>  $sessions  raw REST items
     * @param  array<string, array<int, int>>  $shownOnSchedule
     */
    public static function sessionClock(array $sessions, \DateTimeZone $zone, array $shownOnSchedule = []): string
    {
        $votes = ['rest' => ['wall' => 0, 'instant' => 0], 'page' => ['wall' => 0, 'instant' => 0]];

        foreach (array_slice($sessions, 0, 60) as $session) {
            $timestamp = $session['meta']['_wcpt_session_time'] ?? null;

            if (! is_numeric($timestamp) || (int) $timestamp <= 0) {
                continue;
            }

            $asWall = (int) gmdate('G', (int) $timestamp) * 60 + (int) gmdate('i', (int) $timestamp);
            $local = (new \DateTimeImmutable('@'.(int) $timestamp))->setTimezone($zone);
            $asInstant = (int) $local->format('G') * 60 + (int) $local->format('i');

            if ($asWall === $asInstant) {
                continue; // a UTC event: both readings agree
            }

            $shown = $session['session_date_time']['time'] ?? null;
            $minutes = is_string($shown) ? self::minutesOfDay($shown) : null;
            if ($minutes !== null) {
                $votes['rest']['wall'] += (int) ($minutes === $asWall);
                $votes['rest']['instant'] += (int) ($minutes === $asInstant);
            }

            $title = SchedulePageProbe::normalizeTitle((string) ($session['title']['rendered'] ?? ''));
            foreach ($shownOnSchedule[$title] ?? [] as $pageMinutes) {
                $votes['page']['wall'] += (int) ($pageMinutes === $asWall);
                $votes['page']['instant'] += (int) ($pageMinutes === $asInstant);
            }
        }

        // The REST field decides when it spoke; otherwise the schedule page.
        foreach (['rest', 'page'] as $source) {
            if ($votes[$source]['wall'] + $votes[$source]['instant'] > 0) {
                return $votes[$source]['instant'] > $votes[$source]['wall'] ? 'instant' : 'wall';
            }
        }

        return 'wall';
    }

    /**
     * Latest WordCamp blog / news posts, for the Social Studio's Event News reel and post.
     *
     * @param  array<int, array<string, mixed>>  $posts
     * @return array<int, array{id: int, title: string, summary: ?string, date: ?string, date_label: ?string, link: ?string}>
     */
    public function normalizeBlogPosts(array $posts): array
    {
        return array_values(array_filter(array_map(function (array $post) {
            $title = $this->decodeTitle($this->rendered($post['title'] ?? null));
            if ($title === '') {
                return null;
            }

            $rawDate = is_string($post['date'] ?? null) ? $post['date'] : null;
            $date = null;
            $dateLabel = null;
            if ($rawDate !== null && $rawDate !== '') {
                try {
                    $parsed = new \DateTimeImmutable($rawDate);
                    $date = $parsed->format('Y-m-d');
                    $dateLabel = $parsed->format('j M Y');
                } catch (\Throwable) {
                    $date = null;
                }
            }

            return [
                'id' => (int) $post['id'],
                'title' => $title,
                'summary' => HtmlText::plain($this->rendered($post['excerpt'] ?? null), 180),
                'date' => $date,
                'date_label' => $dateLabel,
                'link' => $this->httpUrl($post['link'] ?? null),
            ];
        }, $posts)));
    }

    /** "10:00 am", "10:00 AM", "10.00", "22:00", "10h00" → minutes after midnight. */
    private static function minutesOfDay(string $text): ?int
    {
        if (! preg_match('/(\d{1,2})\s*[:.h]\s*(\d{2})\s*([ap])?\.?\s*m?\.?/i', $text, $m)) {
            return null;
        }

        $hour = (int) $m[1];
        $minute = (int) $m[2];
        $meridiem = strtolower($m[3] ?? '');

        if ($hour > 23 || $minute > 59) {
            return null;
        }
        if ($meridiem === 'p' && $hour < 12) {
            $hour += 12;
        }
        if ($meridiem === 'a' && $hour === 12) {
            $hour = 0;
        }

        return $hour * 60 + $minute;
    }
}

<?php

namespace Tests\Feature;

use App\Jobs\FetchContributorTablesJob;
use App\Jobs\FetchSpeakersSponsorsSessionsJob;
use App\Jobs\ParseAttendeeRosterJob;
use App\Models\Event;
use App\Models\FetchLog;
use App\Rules\NotPrivateNetworkUrl;
use App\Services\UnexpectedResponseException;
use App\Services\WordCampNormalizer;
use App\Services\WordCampRestClient;
use App\Support\FetchError;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Ingestion that degrades gracefully: one broken list never costs the
 * others, a suspicious empty result never wipes a live schedule, a site that
 * answers with something other than data is reported as such, and odd or
 * hostile values in the payload never reach the page.
 */
class DataResilienceTest extends TestCase
{
    use RefreshDatabase;

    private const SITE = 'https://test.wordcamp.org/2026';

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    private function event(): Event
    {
        return Event::withoutEvents(fn () => Event::create([
            'slug' => 'wc-test',
            'display_name' => 'WordCamp Test 2026',
            'source_site_url' => self::SITE,
            'status' => 'active',
            'is_visible' => true,
        ]));
    }

    private function wpSession(int $id, string $title = 'A talk'): array
    {
        return [
            'id' => $id,
            'title' => ['rendered' => $title],
            'content' => ['rendered' => '<p>About it.</p>'],
            'session_track' => [],
            'meta' => ['_wcpt_session_time' => 1790000000, '_wcpt_session_duration' => 1800, '_wcpt_session_type' => 'session', '_wcpt_speaker_id' => []],
        ];
    }

    /** @param array<string, mixed> $overrides endpoint => response */
    private function fakeSite(array $overrides = []): void
    {
        $ok = fn ($body) => Http::response($body, 200, ['X-WP-TotalPages' => '1']);

        $routes = $overrides + [
            'sessions' => $ok([$this->wpSession(1), $this->wpSession(2)]),
            'speakers' => $ok([['id' => 10, 'title' => ['rendered' => 'Ada'], 'content' => ['rendered' => '']]]),
            'sponsors' => $ok([['id' => 20, 'title' => ['rendered' => 'Acme'], 'content' => ['rendered' => '']]]),
            'organizers' => $ok([]),
            'session_track' => $ok([]),
            'sponsor_level' => $ok([]),
            'session_category' => $ok([]),
        ];

        $fakes = [];
        foreach ($routes as $endpoint => $response) {
            $fakes[self::SITE."/wp-json/wp/v2/{$endpoint}*"] = $response;
        }
        // The site's REST index: its time zone.
        $fakes[self::SITE.'/wp-json/'] = Http::response(['timezone_string' => 'UTC', 'gmt_offset' => 0]);

        Http::fake($fakes);
    }

    private function lastLog(): FetchLog
    {
        return FetchLog::latest('id')->firstOrFail();
    }

    public function test_a_clean_fetch_caches_every_list_and_logs_ok(): void
    {
        $event = $this->event();
        $this->fakeSite();

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        $this->assertCount(2, Cache::get("event:{$event->id}:sessions"));
        $this->assertSame('ok', $this->lastLog()->status);
        $this->assertSame('2 sessions, 1 speakers, 1 sponsors, 0 organizers (sessions: +2 new; speakers: +1 new; sponsors: +1 new)', $this->lastLog()->message);
    }

    public function test_every_request_identifies_itself(): void
    {
        $event = $this->event();
        $this->fakeSite();

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        Http::assertSent(fn ($request) => str_starts_with($request->header('User-Agent')[0] ?? '', 'CampBuddy/'));
    }

    public function test_a_failing_optional_list_keeps_its_last_good_copy_and_the_rest_still_update(): void
    {
        $event = $this->event();
        Cache::put("event:{$event->id}:sponsors", [['id' => 99, 'name' => 'Old sponsor']], 3600);
        $this->fakeSite(['sponsors' => Http::response('Server error', 500)]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        $this->assertCount(2, Cache::get("event:{$event->id}:sessions"), 'sessions still refreshed');
        $this->assertSame('Old sponsor', Cache::get("event:{$event->id}:sponsors")[0]['name'], 'sponsors kept');
        $this->assertSame('partial', $this->lastLog()->status);
        $this->assertStringContainsString('sponsors not updated (the site answered HTTP 500)', $this->lastLog()->message);
    }

    public function test_a_taxonomy_the_site_does_not_use_is_not_reported_as_a_problem(): void
    {
        $event = $this->event();
        $this->fakeSite(['session_category' => Http::response(['code' => 'rest_no_route'], 404)]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        $this->assertSame('ok', $this->lastLog()->status);
    }

    public function test_an_empty_schedule_never_replaces_a_live_one(): void
    {
        $event = $this->event();
        Cache::put("event:{$event->id}:sessions", [['id' => 1, 'title' => 'Keynote']], 3600);
        $this->fakeSite(['sessions' => Http::response([], 200, ['X-WP-TotalPages' => '1'])]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        $this->assertSame('Keynote', Cache::get("event:{$event->id}:sessions")[0]['title']);
        $this->assertSame('partial', $this->lastLog()->status);
        $this->assertStringContainsString('sessions: the site returned none, kept the previous 1', $this->lastLog()->message);
    }

    public function test_an_html_page_instead_of_json_fails_the_run_without_touching_the_cache(): void
    {
        $event = $this->event();
        Cache::put("event:{$event->id}:sessions", [['id' => 1, 'title' => 'Keynote']], 3600);
        $this->fakeSite(['sessions' => Http::response('<html>Maintenance</html>', 200)]);

        try {
            FetchSpeakersSponsorsSessionsJob::dispatchSync($event);
            $this->fail('A non-JSON answer must fail the run (so the queue retries it).');
        } catch (\RuntimeException) {
        }

        $this->assertSame('Keynote', Cache::get("event:{$event->id}:sessions")[0]['title']);
        $this->assertSame('error', $this->lastLog()->status);
        $this->assertStringContainsString('not with a list of items', $this->lastLog()->message);
    }

    public function test_a_temporary_server_error_is_retried_before_it_counts(): void
    {
        $event = $this->event();
        $ok = Http::response([$this->wpSession(1)], 200, ['X-WP-TotalPages' => '1']);
        $this->fakeSite(['sessions' => Http::sequence()->push('busy', 503)->pushResponse($ok)]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        $this->assertCount(1, Cache::get("event:{$event->id}:sessions"));
        $this->assertSame('ok', $this->lastLog()->status);
    }

    public function test_malformed_items_are_skipped_not_fatal(): void
    {
        $event = $this->event();
        $this->fakeSite(['sessions' => Http::response(
            [$this->wpSession(1), ['title' => ['rendered' => 'No id']], 'not-an-object', $this->wpSession(3)],
            200,
            ['X-WP-TotalPages' => '1']
        )]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);

        $this->assertSame([1, 3], array_column(Cache::get("event:{$event->id}:sessions"), 'id'));
    }

    public function test_the_normalizer_turns_odd_and_hostile_values_into_safe_ones(): void
    {
        $normalizer = new WordCampNormalizer(new WordCampRestClient(self::SITE));

        [$session] = $normalizer->normalizeSessions([[
            'id' => 5,
            'title' => ['rendered' => 'Design &amp; Code'],
            'content' => ['rendered' => '<p>Learn <strong>blocks</strong>.</p><script>alert(1)</script>'],
            'session_track' => '7',
            'session_category' => [8, 'x', -1],
            'meta' => ['_wcpt_session_time' => '1790000000', '_wcpt_speaker_id' => '42', '_wcpt_session_slides' => 'javascript:alert(1)'],
        ]], [7 => 'Main Hall'], [8 => 'Beginner friendly']);

        $this->assertSame('Design & Code', $session['title']);
        $this->assertSame('Learn blocks.', $session['description']);
        $this->assertSame([7], $session['track_ids']);
        $this->assertSame(['Main Hall'], $session['track_names']);
        $this->assertSame(['Beginner friendly'], $session['category_names']);
        $this->assertSame([42], $session['speaker_ids']);
        $this->assertNotNull($session['starts_at']);
        $this->assertNull($session['slides_url']);
        $this->assertNull($session['duration_seconds']);

        [$speaker] = $normalizer->normalizeSpeakers([['id' => 1, 'title' => ['rendered' => 'Ada'], 'avatar_urls' => ['96' => 'javascript:alert(1)']]]);
        $this->assertNull($speaker['avatar_url']);

        [$sponsor] = $normalizer->normalizeSponsors([['id' => 1, 'title' => ['rendered' => 'Acme'], 'content' => ['rendered' => '<img src="data:image/svg+xml,<svg onload=alert(1)>">']]], []);
        $this->assertNull($sponsor['logo_url']);
    }

    public function test_a_sponsor_logo_comes_from_the_featured_image_when_the_text_has_none(): void
    {
        $normalizer = new WordCampNormalizer(new WordCampRestClient(self::SITE));
        $media = ['source_url' => 'https://x.wordcamp.org/files/acme.png', 'media_details' => ['sizes' => ['medium_large' => ['source_url' => 'https://x.wordcamp.org/files/acme-768x300.png']]]];

        [$sponsor] = $normalizer->normalizeSponsors([['id' => 1, 'title' => ['rendered' => 'Acme'], 'content' => ['rendered' => ''], '_embedded' => ['wp:featuredmedia' => [$media]]]], []);
        $this->assertSame('https://x.wordcamp.org/files/acme-768x300.png', $sponsor['logo_url']);

        [$sponsor] = $normalizer->normalizeSponsors([['id' => 1, 'title' => ['rendered' => 'Acme'], 'content' => ['rendered' => '<img src="https://x.wordcamp.org/files/in-text.png">'], '_embedded' => ['wp:featuredmedia' => [$media]]]], []);
        $this->assertSame('https://x.wordcamp.org/files/in-text.png', $sponsor['logo_url'], 'an image in the text still comes first');

        [$sponsor] = $normalizer->normalizeSponsors([['id' => 1, 'title' => ['rendered' => 'Acme'], 'content' => ['rendered' => ''], '_embedded' => ['wp:featuredmedia' => [['source_url' => 'javascript:alert(1)']]]]], []);
        $this->assertNull($sponsor['logo_url']);
    }

    public function test_a_long_description_is_trimmed_at_a_word(): void
    {
        $normalizer = new WordCampNormalizer(new WordCampRestClient(self::SITE));
        $long = '<p>'.str_repeat('word ', 300).'</p>';

        [$session] = $normalizer->normalizeSessions([['id' => 1, 'title' => ['rendered' => 'T'], 'content' => ['rendered' => $long]]], []);

        $this->assertLessThanOrEqual(601, mb_strlen($session['description']));
        $this->assertStringEndsWith('word…', $session['description']);
    }

    public function test_private_and_metadata_addresses_are_recognised_for_the_redirect_guard(): void
    {
        foreach (['127.0.0.1', '10.0.0.5', '192.168.1.1', '169.254.169.254', '[::1]', 'localhost'] as $host) {
            $this->assertTrue(NotPrivateNetworkUrl::isPrivateHost($host), $host);
        }

        $this->assertFalse(NotPrivateNetworkUrl::isPrivateHost('8.8.8.8'));
    }

    public function test_the_roster_import_is_a_handful_of_queries_whatever_the_size(): void
    {
        $event = $this->event();
        $items = collect(range(1, 120))->map(fn ($i) => "<li><span class=\"tix-attendee-name\"><span class=\"tix-first\">Person</span> <span class=\"tix-last\">{$i}</span></span></li>")->implode('');
        // Someone listed twice is stored once.
        $items .= '<li><span class="tix-attendee-name"><span class="tix-first">Person</span> <span class="tix-last">1</span></span></li>';
        Http::fake([self::SITE.'/attendees/' => Http::response("<ul class=\"tix-attendee-list\">{$items}</ul>")]);

        $queries = 0;
        DB::listen(function () use (&$queries) {
            $queries++;
        });

        ParseAttendeeRosterJob::dispatchSync($event);

        $this->assertSame(120, $event->attendeeRoster()->count());
        $this->assertLessThan(20, $queries, 'no per-attendee queries');
        $this->assertStringContainsString('120 attendees parsed', FetchLog::where('job_type', 'roster')->latest('id')->value('message'));
    }

    public function test_a_second_roster_run_updates_in_place_and_keeps_suppressions(): void
    {
        $event = $this->event();
        $page = fn (array $names) => '<ul class="tix-attendee-list">'.collect($names)->map(fn ($n) => "<li><span class=\"tix-attendee-name\"><span class=\"tix-first\">{$n}</span></span></li>")->implode('').'</ul>';

        Http::fake([self::SITE.'/attendees/' => Http::sequence()
            ->push($page(['Ada', 'Grace']))
            ->push($page(['Ada', 'Grace', 'Alan']))]);

        ParseAttendeeRosterJob::dispatchSync($event);
        $event->attendeeRoster()->where('name', 'Grace')->update(['is_suppressed' => true]);
        ParseAttendeeRosterJob::dispatchSync($event);

        $this->assertSame(3, $event->attendeeRoster()->count());
        $this->assertTrue($event->attendeeRoster()->where('name', 'Grace')->value('is_suppressed'));
    }

    public function test_hybrid_rest_and_html_pages_merge_sponsors_media_partners_volunteers_and_microsponsors(): void
    {
        $event = $this->event();
        $ok = fn ($body) => Http::response($body, 200, ['X-WP-TotalPages' => '1']);

        $sponsorsHtml = '
            <div class="entry-content">
                <div class="wp-block-group wcdh-sp-tier wcdh-sp-bronze">
                    <p>Bronze Sponsors</p>
                    <div class="wcdh-sp-logos">
                        <a href="'.self::SITE.'/sponsor/acme/"><img src="https://cdn.example.com/acme.png" alt="Acme logo"></a>
                        <figure class="wp-block-image"><img src="https://cdn.example.com/Knit-Pay.webp" alt=""></figure>
                    </div>
                </div>
                <div class="wp-block-group wcdh-sp-tier wcdh-sp-startup">
                    <h2>Startup Sponsors</h2>
                    <figure class="wp-block-image"><img src="https://cdn.example.com/Ranking-Bite.webp" alt="Ranking Bite logo"></figure>
                </div>
            </div>';

        $mediaPartnersHtml = '
            <div class="entry-content">
                <div class="wp-block-column"><h3>WPoetsTV</h3><img src="https://cdn.example.com/WPoets.png" alt="Logo for WPoets"></div>
                <div class="wp-block-column"><img src="https://cdn.example.com/WPFolks.png" alt="WPFolks logo"></div>
            </div>';

        $volunteersHtml = '
            <div class="entry-content">
                <div class="wp-block-group an-org-team__card">
                    <img src="https://cdn.example.com/ashish.jpg" alt="">
                    <h4>Ashish Dwivedi</h4>
                </div>
            </div>';

        Http::fake([
            self::SITE.'/wp-json/' => Http::response(['timezone_string' => 'UTC', 'gmt_offset' => 0]),
            self::SITE.'/wp-json/wp/v2/sessions*' => $ok([$this->wpSession(1)]),
            self::SITE.'/wp-json/wp/v2/speakers*' => $ok([['id' => 10, 'title' => ['rendered' => 'Ada'], 'content' => ['rendered' => '']]]),
            self::SITE.'/wp-json/wp/v2/sponsors*' => $ok([['id' => 20, 'title' => ['rendered' => 'Acme'], 'slug' => 'acme', 'sponsor_level' => [30], 'content' => ['rendered' => '']]]),
            self::SITE.'/wp-json/wp/v2/sponsor_level*' => $ok([['id' => 30, 'name' => 'Bronze']]),
            self::SITE.'/wp-json/wp/v2/organizers*' => $ok([]),
            self::SITE.'/wp-json/wp/v2/wcb_volunteer*' => $ok([]),
            self::SITE.'/wp-json/wp/v2/volunteers*' => $ok([]),
            self::SITE.'/wp-json/wp/v2/session_track*' => $ok([]),
            self::SITE.'/wp-json/wp/v2/session_category*' => $ok([]),
            self::SITE.'/sponsors/' => Http::response($sponsorsHtml),
            self::SITE.'/media-partners/' => Http::response($mediaPartnersHtml),
            self::SITE.'/volunteers/' => Http::response($volunteersHtml),
            self::SITE.'/attendees/' => Http::response('
                <div class="entry-content">
                    <h2>Microsponsors</h2>
                    <ul class="tix-attendee-list"><li><span class="tix-attendee-name"><span class="tix-first">Mina</span> <span class="tix-last">Roy</span></span></li></ul>
                    <h2>Attendees</h2>
                    <ul class="tix-attendee-list"><li><span class="tix-attendee-name"><span class="tix-first">Ashish</span> <span class="tix-last">Dwivedi</span></span></li></ul>
                    <a class="next page-numbers" href="'.self::SITE.'/attendees/page/2/">Next</a>
                </div>
            '),
            self::SITE.'/attendees/page/2/' => Http::response('
                <ul class="tix-attendee-list"><li><span class="tix-attendee-name"><span class="tix-first">Neha</span> <span class="tix-last">Sen</span></span></li></ul>
            '),
        ]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($event);
        ParseAttendeeRosterJob::dispatchSync($event);
        \App\Support\RosterRoles::forget($event);

        $sponsors = collect(Cache::get("event:{$event->id}:sponsors"))->keyBy('name');
        $this->assertCount(3, $sponsors);
        $this->assertSame(['Bronze'], $sponsors['Knit Pay']['tier_names']);
        $this->assertSame(['Startup'], $sponsors['Ranking Bite']['tier_names']);

        $media = collect(Cache::get("event:{$event->id}:media_partners"))->pluck('name')->all();
        $this->assertSame(['WPoetsTV', 'WPFolks'], $media);

        $volunteers = collect(Cache::get("event:{$event->id}:volunteers"))->pluck('name')->all();
        $this->assertSame(['Ashish Dwivedi'], $volunteers);

        $this->assertSame(3, $event->attendeeRoster()->count());

        $roles = \App\Support\RosterRoles::forEvent($event);
        $minaId = $event->attendeeRoster()->where('name', 'Mina Roy')->value('id');
        $ashishId = $event->attendeeRoster()->where('name', 'Ashish Dwivedi')->value('id');
        $this->assertContains('microsponsor', $roles[$minaId]['roles'] ?? []);
        $this->assertContains('volunteer', $roles[$ashishId]['roles'] ?? []);
    }

    public function test_roster_and_table_http_errors_do_not_leak_raw_html_into_fetch_log(): void
    {
        $event = $this->event();
        Http::fake([
            self::SITE.'/attendees/' => Http::response('<!DOCTYPE html><html><body>Not found</body></html>', 404),
            self::SITE.'/wp-json/wp/v2/search*' => Http::response('<html><body>Bad Gateway</body></html>', 502),
        ]);

        try {
            ParseAttendeeRosterJob::dispatchSync($event);
            $this->fail('Expected RequestException on 404');
        } catch (RequestException) {
        }

        (new FetchContributorTablesJob($event))->handle();

        $rosterLog = FetchLog::where('event_id', $event->id)->where('job_type', 'roster')->latest('id')->firstOrFail();
        $this->assertSame('error', $rosterLog->status);
        $this->assertSame('the site answered HTTP 404', $rosterLog->message);

        $tablesLog = FetchLog::where('event_id', $event->id)->where('job_type', 'tables')->latest('id')->firstOrFail();
        $this->assertSame('error', $tablesLog->status);
        $this->assertSame('Could not read the site: the site answered HTTP 502', $tablesLog->message);
    }

    public function test_fetch_error_formats_exceptions_cleanly(): void
    {
        $this->assertSame('the site could not be reached', FetchError::describe(new ConnectionException('cURL error 28')));
        $this->assertSame('another refresh is already running', FetchError::describe(new LockTimeoutException('timeout')));
        $this->assertSame('bad payload', FetchError::describe(new UnexpectedResponseException("bad\n  payload")));
        $this->assertSame('line1 line2', FetchError::describe(new \RuntimeException("line1\n  <b>line2</b>")));
    }
}

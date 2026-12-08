<?php

namespace Tests\Feature;

use App\Services\WordCampDiscoveryScraper;
use App\Support\WordCampRelay;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use LogicException;
use Tests\TestCase;

class WordCampRelayTest extends TestCase
{
    public function test_wordcamp_requests_use_the_configured_authenticated_relay(): void
    {
        $token = str_repeat('r', 48);
        $target = 'https://delhi.wordcamp.org/2026/wp-json/wp/v2/sessions';
        config([
            'services.wordcamp_relay.url' => 'https://wordcamp-relay.campbuddy.club/wordcamp',
            'services.wordcamp_relay.token' => $token,
        ]);
        Http::fake(['*' => Http::response('[]')]);

        WordCampRelay::request($target, 12)
            ->acceptJson()
            ->get(WordCampRelay::url($target), WordCampRelay::query($target, ['page' => 2]));

        Http::assertSent(function (Request $request) use ($target, $token): bool {
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return str_starts_with($request->url(), 'https://wordcamp-relay.campbuddy.club/wordcamp?')
                && ($query['target'] ?? null) === $target
                && ($query['page'] ?? null) === '2'
                && $request->hasHeader('Authorization', 'Bearer '.$token)
                && $request->hasHeader('Accept', 'application/json');
        });
    }

    public function test_direct_wordcamp_requests_are_unchanged_when_relay_is_unconfigured(): void
    {
        $target = 'https://delhi.wordcamp.org/2026/wp-json/';
        config(['services.wordcamp_relay.url' => null, 'services.wordcamp_relay.token' => null]);
        Http::fake(['*' => Http::response([])]);

        WordCampRelay::request($target, 10)->get(WordCampRelay::url($target));

        Http::assertSent(fn (Request $request): bool => $request->url() === $target
            && ! $request->hasHeader('Authorization'));
    }

    public function test_non_wordcamp_hosts_never_use_the_relay(): void
    {
        $target = 'https://example.com/public.json';
        config([
            'services.wordcamp_relay.url' => 'https://wordcamp-relay.campbuddy.club/wordcamp',
            'services.wordcamp_relay.token' => str_repeat('r', 48),
        ]);
        Http::fake(['*' => Http::response([])]);

        WordCampRelay::request($target, 10)->get(WordCampRelay::url($target));

        Http::assertSent(fn (Request $request): bool => $request->url() === $target
            && ! $request->hasHeader('Authorization'));
    }

    /** An empty query array would make Guzzle drop the URL's own query string. */
    public function test_a_direct_request_keeps_the_query_string_in_its_url(): void
    {
        Http::fake(['*' => Http::response('ok')]);
        $targets = [
            // Relay off: a WordCamp page with its own query string.
            [null, 'https://delhi.wordcamp.org/2026/attendees/?page=2'],
            // Relay on: other hosts still go direct (Gravatar without ?s= is 80px).
            ['https://wordcamp-relay.campbuddy.club/wordcamp', 'https://secure.gravatar.com/avatar/abc?s=512&d=404'],
        ];

        foreach ($targets as [$relay, $target]) {
            config([
                'services.wordcamp_relay.url' => $relay,
                'services.wordcamp_relay.token' => $relay === null ? null : str_repeat('r', 48),
            ]);

            WordCampRelay::request($target, 10)->get(WordCampRelay::url($target), WordCampRelay::query($target));
            WordCampRelay::request($target, 10)->head(WordCampRelay::url($target), WordCampRelay::query($target));

            foreach (['GET', 'HEAD'] as $method) {
                Http::assertSent(fn (Request $request): bool => $request->method() === $method && $request->url() === $target);
            }
        }
    }

    public function test_a_relayed_request_carries_the_targets_own_query_string(): void
    {
        $target = 'https://delhi.wordcamp.org/2026/attendees/?page=2';
        config([
            'services.wordcamp_relay.url' => 'https://wordcamp-relay.campbuddy.club/wordcamp',
            'services.wordcamp_relay.token' => str_repeat('r', 48),
        ]);
        Http::fake(['*' => Http::response('ok')]);

        WordCampRelay::request($target, 10)->get(WordCampRelay::url($target), WordCampRelay::query($target));

        Http::assertSent(function (Request $request) use ($target): bool {
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return $query === ['target' => $target];
        });
    }

    public function test_discovery_of_new_wordcamps_uses_the_relay(): void
    {
        config([
            'services.wordcamp_relay.url' => 'https://wordcamp-relay.campbuddy.club/wordcamp',
            'services.wordcamp_relay.token' => str_repeat('r', 48),
        ]);
        Http::fake([
            'wordcamp-relay.campbuddy.club/*' => Http::response('<script>globalEventsPayload["events1"] = {"events":[{"title":"WordCamp Delhi","url":"https://delhi.wordcamp.org/2027/","timestamp":1800000000}]};</script>'),
            '*' => Http::response('', 500),
        ]);

        $found = (new WordCampDiscoveryScraper)->discoverUpcomingWordCamps();

        $this->assertSame(['WordCamp Delhi'], array_column($found ?? [], 'title'));
        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request): bool => str_starts_with((string) $request['target'], 'https://events.wordpress.org/upcoming-events/'));
    }

    public function test_the_rest_of_wordpress_org_never_uses_the_relay(): void
    {
        config([
            'services.wordcamp_relay.url' => 'https://wordcamp-relay.campbuddy.club/wordcamp',
            'services.wordcamp_relay.token' => str_repeat('r', 48),
        ]);

        foreach (['https://wordpress.org/', 'https://profiles.wordpress.org/a/', 'https://x.events.wordpress.org/', 'https://events.wordpress.org.example.com/'] as $target) {
            $this->assertSame($target, WordCampRelay::url($target));
        }
    }

    public function test_invalid_relay_endpoints_are_rejected_before_a_request_is_sent(): void
    {
        $target = 'https://delhi.wordcamp.org/2026/wp-json/';
        config([
            'services.wordcamp_relay.url' => 'https://untrusted.example/relay',
            'services.wordcamp_relay.token' => str_repeat('r', 48),
        ]);

        $this->expectException(LogicException::class);

        WordCampRelay::url($target);
    }
}

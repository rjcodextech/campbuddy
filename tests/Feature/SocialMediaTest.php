<?php

namespace Tests\Feature;

use App\Jobs\FetchSpeakersSponsorsSessionsJob;
use App\Models\AttendeeRoster;
use App\Models\Event;
use App\Models\EventManager;
use App\Models\EventManagerChange;
use App\Models\User;
use App\Services\WordCampNormalizer;
use App\Services\WordCampRestClient;
use App\Support\EventData;
use App\Support\SocialFacts;
use App\Support\SocialKit;
use App\Support\SocialPublisher;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Admin / manager → Social media: captions from the event's facts, brand
 * colours, people for the cards, and Publish through an allowed webhook only.
 */
class SocialMediaTest extends TestCase
{
    use RefreshDatabase;

    private Event $event;

    protected function setUp(): void
    {
        parent::setUp();

        $this->event = Event::create([
            'slug' => 'wordcamp-rajasthan-2026', 'display_name' => 'WordCamp Rajasthan 2026', 'short_name' => '#WCRajasthan',
            'source_site_url' => 'https://rajasthan.wordcamp.org/2026', 'status' => 'active', 'is_visible' => true,
            'timezone' => 'Asia/Kolkata', 'starts_on' => '2026-10-03', 'ends_on' => '2026-10-04',
            'info' => ['venue' => 'Rajasthan International Centre — JLN Marg, Jaipur'],
        ]);
    }

    public function test_captions_say_the_events_facts(): void
    {
        EventData::put($this->event->id, 'sessions', [['id' => 1, 'title' => 'A'], ['id' => 2, 'title' => 'B']]);
        EventData::put($this->event->id, 'speakers', [['id' => 7, 'name' => 'Rahul']]);

        $this->assertSame('3–4 Oct 2026', SocialKit::dates($this->event));
        $this->assertSame('Rajasthan International Centre', SocialKit::venue($this->event));
        $this->assertSame('#WordCamp #WordPress #WCRajasthan #WCRajasthan2026', SocialKit::hashtags($this->event));

        $posts = collect(SocialKit::posts($this->event, CarbonImmutable::parse('2026-09-21 10:00', 'Asia/Kolkata')))->keyBy('key');
        $this->assertSame(['save-the-date', 'venue', 'organizers', 'tickets', 'speakers', 'news', 'sponsors', 'volunteers', 'schedule', 'contributor', 'app', 'thank-you'], $posts->keys()->all());
        $this->assertSame('1 speaker', $posts['schedule']['line']);
        $this->assertTrue($posts->has('tickets'), 'tickets announcement is always present');
        $this->assertSame('Early bird & release', $posts['tickets']['card']);
        $this->assertCount(5, $posts['app']['rows'], 'app lists all CampBuddy USPs');
        foreach ($posts as $key => $post) {
            $this->assertStringContainsString('CampBuddy', $post['caption'], "{$key}: CampBuddy is talking");
            $this->assertStringContainsString(SocialKit::shortLink($this->event, $key), $post['caption'], "{$key}: its own tagged link");
        }
    }

    public function test_every_post_and_person_has_a_caption_for_each_network_inside_its_limits(): void
    {
        // A busy event: a long tagline, 40 speakers with long names and talks, 25 sponsors.
        $this->event->forceFill(['site_theme' => ['colors' => [], 'fonts' => [], 'art' => [], 'tagline' => 'Dil se Dilli, code se community', 'fetched_at' => now()->toIso8601String()]])->save();
        $speakers = collect(range(1, 40))->map(fn ($i) => ['id' => $i, 'name' => "Aachal Pardeshi Venkataraman {$i}"])->all();
        EventData::put($this->event->id, 'speakers', $speakers);
        EventData::put($this->event->id, 'sponsors', collect(range(1, 25))->map(fn ($i) => ['id' => $i, 'name' => "Sponsor Company Private Limited {$i}"])->all());
        EventData::put($this->event->id, 'sessions', collect(range(1, 40))->map(fn ($i) => [
            'id' => $i, 'title' => "Performance budgets with the Interactivity API and block bindings, part {$i} of a long series", 'speaker_ids' => [$i],
            'starts_at' => '2026-10-03T0'.($i % 9).':00:00+00:00',
        ])->all());
        foreach (['Rahul Sharma' => 'speaker', 'Asha Rao' => 'organizer', 'Mia Wong' => 'volunteer'] as $name => $role) {
            AttendeeRoster::create(['event_id' => $this->event->id, 'name' => $name, 'links' => [], 'content_hash' => $name, 'is_suppressed' => false]);
        }
        $event = $this->event->fresh();

        $posts = collect(SocialKit::posts($event, CarbonImmutable::parse('2026-09-21 10:00', 'Asia/Kolkata')))->keyBy('key');
        $people = SocialKit::people($event);
        $all = [...$posts->map(fn ($p) => ['post '.$p['key'], $p])->values()->all(), ...array_map(fn ($p) => ['person '.$p['name'], $p], $people)];
        foreach ($all as [$label, $item]) {
            if (in_array($item['key'] ?? null, ['today', 'spotlight'], true)) {
                continue; // written in the browser (tests/js)
            }
            $this->assertSame(['instagram', 'linkedin', 'x'], array_keys($item['captions']), $label);
            \Tests\Unit\SocialCaptionsTest::assertInLimits($item['captions'], $label);
            $this->assertSame($item['captions']['linkedin'], $item['caption'], "{$label}: the single caption is the LinkedIn one");
            foreach ($item['captions'] as $network => $text) {
                $this->assertStringContainsString('#CampBuddy', $text, "{$label} / {$network}");
                $this->assertStringContainsString('#WPSimplified', $text, "{$label} / {$network}");
                $this->assertStringNotContainsString('…', $text, "{$label} / {$network}: nothing cut");
            }
            $this->assertMatchesRegularExpression('~/q/'.$event->id.'/[a-z0-9-]+|utm_campaign=wordcamp-rajasthan-2026~', $item['captions']['x'], "{$label}: X has the tagged link");
            $this->assertStringContainsString('scan the QR on the card, or open campbuddy.club.', $item['captions']['instagram'], "{$label}: Instagram points to the QR");
        }

        $this->assertStringNotContainsString('With Aachal', $posts['speakers']['captions']['linkedin'], 'over 30 speakers: no list (their cards and reels name them)');
        $this->assertStringContainsString('Thank you, Sponsor Company Private Limited 1, Sponsor Company Private Limited 2,', $posts['sponsors']['captions']['instagram'], 'every sponsor, by its whole name');
        $this->assertStringContainsString(' and Sponsor Company Private Limited 25.', $posts['sponsors']['captions']['linkedin']);
        $this->assertStringStartsWith("Dil se Dilli, code se community.\n\n", $posts['save-the-date']['captions']['instagram']);
    }

    public function test_every_event_gets_its_own_words_and_the_sites_tagline(): void
    {
        $other = Event::create(['slug' => 'wordcamp-pune-2027', 'display_name' => 'WordCamp Pune 2027', 'source_site_url' => 'https://pune.wordcamp.org/2027', 'status' => 'active', 'is_visible' => true, 'starts_on' => '2027-01-10']);
        $words = fn (Event $e) => collect(SocialKit::posts($e))->map(fn ($p) => str_replace([$e->display_name, SocialKit::shortName($e), SocialKit::link($e, $p['key'])], '', $p['headline'].'|'.$p['line'].'|'.$p['kicker']))->implode("\n");
        $this->assertNotSame($words($this->event), $words($other), 'two events, different wording');
        $this->assertSame(SocialKit::posts($this->event), SocialKit::posts($this->event->fresh()), 'the same event, the same words every time');

        $this->event->forceFill(['site_theme' => ['colors' => [], 'fonts' => [], 'art' => [], 'tagline' => 'Padharo mhare des', 'fetched_at' => now()->toIso8601String()]])->save();
        $posts = collect(SocialKit::posts($this->event->fresh()))->keyBy('key');
        // The pill says when and where; the site's tagline is the line under the headline.
        $this->assertSame('3–4 Oct 2026 · '.SocialKit::place($this->event), $posts['save-the-date']['kicker']);
        $this->assertSame('Padharo mhare des', $posts['save-the-date']['line']);
        $this->assertStringStartsWith("Padharo mhare des.\n\n", $posts['save-the-date']['caption']);
        $this->assertStringStartsWith("Padharo mhare des.\n\n", $posts['thank-you']['caption']);
    }

    public function test_posts_say_the_events_own_facts(): void
    {
        // WordCamp Delhi 2026's shape: Contributor Day, then a day of talks in two tracks with a workshop.
        $this->event->forceFill(['info' => [
            'venue' => 'Dr. Ambedkar International Centre (DAIC), 15 Janpath Rd, New Delhi',
            'nearest_transit' => 'Janpath Metro (Violet Line, Exit 2 · 4 min walk) / Patel Chowk Metro (Yellow Line)',
            'registration_info' => 'Regular Tickets (₹ 949.00, 55 left) · Pro Ticket – Microsponsor (₹ 5,999.00, 11 left).',
        ]])->save();
        EventData::put($this->event->id, 'sessions', [
            ['id' => 1, 'title' => 'Registration', 'starts_at' => '2026-10-03T02:30:00+00:00', 'session_type' => 'custom', 'track_names' => ['Contributor Day']],
            ['id' => 2, 'title' => 'Contributor Day starts', 'starts_at' => '2026-10-03T03:30:00+00:00', 'session_type' => 'custom', 'track_names' => ['Contributor Day']],
            ['id' => 3, 'title' => 'Keynote', 'starts_at' => '2026-10-04T03:30:00+00:00', 'session_type' => 'session', 'track_names' => ['Hall A']],
            ['id' => 4, 'title' => 'Block themes, a hands-on workshop', 'starts_at' => '2026-10-04T05:00:00+00:00', 'session_type' => 'session', 'track_names' => ['Hall B']],
            ['id' => 5, 'title' => 'Performance', 'starts_at' => '2026-10-04T06:00:00+00:00', 'session_type' => 'session', 'track_names' => ['Hall A']],
        ]);
        EventData::put($this->event->id, 'speakers', [['id' => 1, 'name' => 'Rahul Sharma'], ['id' => 2, 'name' => 'Asha Rao']]);
        EventData::put($this->event->id, 'organizers', [['id' => 9, 'name' => 'Gautam Garg']]);
        foreach (range(1, 46) as $i) {
            AttendeeRoster::create(['event_id' => $this->event->id, 'name' => "Person {$i}", 'links' => [], 'content_hash' => "p{$i}", 'is_suppressed' => false]);
        }

        $facts = SocialFacts::for($this->event->fresh());
        $this->assertSame(['contributor', 'talks'], array_column($facts['days'], 'kind'), 'day 1 is Contributor Day by its sessions');
        $this->assertSame([3, 1, 2], [$facts['sessions'], $facts['workshops'], $facts['tracks']], 'talks only; one workshop; two tracks');
        $this->assertSame('Janpath Metro (Violet Line, Exit 2 · 4 min walk)', $facts['transit'], 'the first way there');
        $this->assertSame(['price' => '₹949', 'left' => 55], $facts['ticket'], 'the cheapest ticket');

        $posts = collect(SocialKit::posts($this->event->fresh(), CarbonImmutable::parse('2026-09-21 10:00', 'Asia/Kolkata')))->keyBy('key');
        $rows = fn (string $key) => array_map(fn ($r) => $r['title'].($r['meta'] ?? null ? ' — '.$r['meta'] : ''), $posts[$key]['rows']);
        $this->assertSame([
            'Day 1 · Contributor Day — Sat 3 Oct · from 8:00 AM',
            'Day 2 · Talks & workshops — Sun 4 Oct · 3 sessions · from 9:00 AM',
            'Dr. Ambedkar International Centre (DAIC) — Janpath Metro (Violet Line, Exit 2 · 4 min walk)',
        ], $rows('save-the-date'));
        $this->assertContains('Tickets from ₹949 — On the official WordCamp site', $rows('venue'));
        $this->assertSame('15 Janpath Rd, New Delhi', $posts['venue']['line']);
        $this->assertSame('Getting there', $posts['venue']['card']);
        $this->assertSame('2 tracks · 2 speakers · 1 workshop', $posts['schedule']['line']);
        $this->assertStringContainsString('3 sessions and 2 speakers', $posts['schedule']['caption'], 'the caption counts the talks, like the card');
        $this->assertStringContainsString('40+', $posts['app']['line'], '46 people, said as 40+');
        $this->assertStringContainsString('₹949', $posts['tickets']['headline']);
        $this->assertSame('The team making WordCamp Rajasthan happen', $posts['organizers']['line']);
        $this->assertStringContainsString('1 person making it happen', $posts['organizers']['caption']);
        $this->assertSame('Contributor Day · Sat 3 Oct', $posts['contributor']['kicker']);
        // The captions say the facts a line each, under the hook: the days, the venue with its metro, the ticket and its page.
        $this->assertStringContainsString("📅 Sat 3 Oct: Contributor Day · Sun 4 Oct: 3 sessions
📍 Dr. Ambedkar International Centre (DAIC), 15 Janpath Rd, New Delhi · Janpath Metro
🎟️ Tickets from ₹949", $posts['save-the-date']['captions']['linkedin']);
        $this->assertStringContainsString('#ContributorDay', $posts['contributor']['captions']['instagram'], "the post's topic hashtag");
        $this->assertStringContainsString('🛠️ Contributor Day: Sat 3 Oct, from 8:00 AM', $posts['contributor']['captions']['linkedin']);
        // Every post's points are its rows' words, for the designs that show points only.
        foreach ($posts->filter(fn ($p) => isset($p['rows'], $p['points'])) as $key => $post) {
            $this->assertSame(array_column($post['rows'], 'title'), $post['points'], $key);
        }
    }

    public function test_more_posts_get_the_schedule_speakers_sponsors_and_tables(): void
    {
        EventData::put($this->event->id, 'speakers', [['id' => 7, 'name' => 'Rahul', 'avatar_url' => 'https://secure.gravatar.com/avatar/bbb?s=96&d=mm']]);
        EventData::put($this->event->id, 'sponsors', [['id' => 1, 'name' => 'Hosting.com', 'logo_url' => 'https://rajasthan.wordcamp.org/2026/files/logo.png', 'tier_names' => ['Gold']]]);
        EventData::put($this->event->id, 'sessions', [
            ['id' => 1, 'title' => 'Opening', 'starts_at' => '2026-10-03T03:30:00+00:00', 'speaker_ids' => [], 'track_names' => ['Track 1']],
            ['id' => 2, 'title' => 'Blocks', 'starts_at' => '2026-10-03T05:00:00+00:00', 'speaker_ids' => [7], 'track_names' => ['Track 1']],
            ['id' => 3, 'title' => 'Day two', 'starts_at' => '2026-10-04T04:00:00+00:00', 'speaker_ids' => [7], 'track_names' => []],
        ]);
        \App\Models\ContributorTable::create(['event_id' => $this->event->id, 'team' => 'polyglots', 'floor' => '2']);

        $kit = SocialKit::data($this->event);

        // Twelve posts, in the order an event is promoted (SocialPlan).
        $this->assertSame(['save-the-date', 'venue', 'organizers', 'tickets', 'speakers', 'news', 'sponsors', 'volunteers', 'schedule', 'contributor', 'app', 'thank-you'], array_column($kit['posts'], 'key'));
        $this->assertStringContainsString('utm_source=campbuddy&utm_medium=social&utm_campaign=wordcamp-rajasthan-2026', $kit['event']['qr']);
        $this->assertSame(crc32('wordcamp-rajasthan-2026'), $kit['event']['seed']);
        $this->assertSame([['key' => '2026-10-03', 'label' => 'Sat 3 Oct'], ['key' => '2026-10-04', 'label' => 'Sun 4 Oct']], $kit['schedule']['days']);
        $blocks = collect($kit['schedule']['sessions'])->firstWhere('id', 2);
        $this->assertSame('10:30 AM', $blocks['time'], 'the venue time, not the server time');
        $this->assertSame(['Rahul'], $blocks['speakers']);
        $this->assertStringContainsString('s=600', $blocks['photos'][0]);
        $this->assertSame(2, $kit['schedule']['next'], 'the next session with a speaker');
        $this->assertSame('Hosting.com', $kit['sponsors'][0]['name']);
        $this->assertSame('Polyglots', $kit['tables'][0]['name']);
        $this->assertSame('WordCamp Rajasthan', $kit['short']);

        $this->actingAs(User::factory()->create());
        $this->get(route('admin.events.social', $this->event))->assertOk()
            ->assertSee('Story / reel cover · 1080 × 1920', false)->assertSee('X post · 1600 × 900', false)->assertSee('data-social-style="magazine"', false)->assertSee('data-people-design="arch"', false)
            ->assertSee('data-people-design="polaroid"', false)->assertSee('Sat 3 Oct')
            // The schedule post: the whole schedule, one day's talks or one talk.
            ->assertSee('data-pick-mode', false)->assertSee("Today's schedule", false)->assertSee('Spotlight talk')->assertSee('data-pick-day', false)->assertSee('data-pick-session', false);
    }

    public function test_sponsor_logos_come_through_an_allowlisted_proxy(): void
    {
        Storage::fake('local');
        Http::fake([
            'rajasthan.wordcamp.org/*' => Http::response('PNGDATA', 200, ['Content-Type' => 'image/png']),
            'evil.example/*' => Http::response('x', 200, ['Content-Type' => 'image/png']),
        ]);
        $this->actingAs(User::factory()->create());
        $url = fn ($u) => route('admin.events.social.image', $this->event).'?u='.urlencode($u);

        $this->get($url('https://rajasthan.wordcamp.org/2026/files/logo.png'))->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->get($url('https://rajasthan.wordcamp.org/2026/files/logo.png'))->assertOk();
        Http::assertSentCount(1);
        $this->get($url('https://evil.example/a.png'))->assertNotFound();
        $this->get($url('http://127.0.0.1/a.png'))->assertNotFound();
        $this->get($url('file:///etc/passwd'))->assertNotFound();
    }

    public function test_people_cards_list_only_people_with_a_role(): void
    {
        $rahul = AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Rahul', 'links' => [], 'gravatar_url' => 'https://secure.gravatar.com/avatar/bbb222bbb222bbb222bbb222bbb222bb?s=96', 'content_hash' => 'r', 'is_suppressed' => false]);
        AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Plain', 'links' => [], 'content_hash' => 'p', 'is_suppressed' => false]);
        EventData::put($this->event->id, 'speakers', [['id' => 7, 'name' => 'Rahul', 'avatar_url' => 'https://secure.gravatar.com/avatar/bbb222bbb222bbb222bbb222bbb222bb']]);
        EventData::put($this->event->id, 'sessions', [['id' => 1, 'title' => 'Blocks', 'speaker_ids' => [7]]]);

        $people = SocialKit::people($this->event);

        $this->assertCount(1, $people);
        $this->assertSame($rahul->id, $people[0]['id']);
        $this->assertStringContainsString('s=600', $people[0]['photo'], 'a sharper photo for print');
        $this->assertStringContainsString('d=404', $people[0]['photo'], 'no grey silhouette: initials in the brand colours instead');
        $this->assertStringContainsString('Rahul is speaking at WordCamp Rajasthan 2026', $people[0]['caption']);
        $this->assertStringContainsString('utm_content=people-speaker', $people[0]['link']);
    }

    public function test_one_person_one_card_and_no_one_twice_on_the_posts(): void
    {
        $gravatar = 'https://secure.gravatar.com/avatar/bbb222bbb222bbb222bbb222bbb222bb?s=96';
        AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Rahul', 'links' => [], 'gravatar_url' => $gravatar, 'content_hash' => 'r1', 'is_suppressed' => false]);
        AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Rahul', 'links' => [], 'gravatar_url' => $gravatar, 'content_hash' => 'r2', 'is_suppressed' => false]);
        EventData::put($this->event->id, 'speakers', [['id' => 7, 'name' => 'Rahul', 'avatar_url' => 'https://secure.gravatar.com/avatar/bbb222bbb222bbb222bbb222bbb222bb'], ['id' => 8, 'name' => 'rahul ', 'avatar_url' => null]]);
        EventData::put($this->event->id, 'sessions', [['id' => 1, 'title' => 'Blocks', 'speaker_ids' => [7]]]);
        EventData::put($this->event->id, 'sponsors', [['id' => 1, 'name' => 'Acme'], ['id' => 2, 'name' => 'ACME']]);

        $this->assertCount(1, SocialKit::people($this->event), 'two tickets, one card');
        $this->assertCount(1, SocialKit::speakers($this->event));
        $this->assertCount(1, SocialKit::sponsors($this->event));
    }

    public function test_everyone_the_site_lists_gets_a_card_even_when_not_on_the_attendee_list(): void
    {
        $gravatar = fn (string $c) => 'https://secure.gravatar.com/avatar/'.str_repeat($c, 32).'?s=96&d=mm&r=g';
        $asha = AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Asha Rao', 'links' => [], 'gravatar_url' => $gravatar('a'), 'content_hash' => 'a', 'is_suppressed' => false]);
        $wrong = AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Ravi K', 'links' => [], 'gravatar_url' => $gravatar('e'), 'content_hash' => 'e', 'is_suppressed' => false]);
        AttendeeRoster::create(['event_id' => $this->event->id, 'name' => 'Gone Person', 'links' => [], 'gravatar_url' => $gravatar('d'), 'content_hash' => 'd', 'is_suppressed' => true]);
        \App\Models\RosterMark::create(['event_id' => $this->event->id, 'person_key' => 'g:'.str_repeat('e', 32), 'role' => 'organizer', 'action' => 'remove', 'set_by' => 'admin']);

        EventData::put($this->event->id, 'organizers', [
            ['id' => 1, 'name' => 'Asha Rao', 'gravatar_url' => $gravatar('a'), 'avatar_url' => $gravatar('a')],
            ['id' => 2, 'name' => 'Troy Chaplin', 'gravatar_url' => $gravatar('b'), 'avatar_url' => 'https://rajasthan.wordcamp.org/2026/files/troy.jpg'],
            ['id' => 3, 'name' => 'Gone Person', 'gravatar_url' => $gravatar('d')],
            // Matched automatically, then taken off by hand: that list entry isn't them.
            ['id' => 4, 'name' => 'Ravi Kumar', 'gravatar_url' => $gravatar('e')],
        ]);
        EventData::put($this->event->id, 'speakers', [
            ['id' => 7, 'name' => 'Troy Chaplin', 'gravatar_url' => $gravatar('b'), 'avatar_url' => $gravatar('b')],
            ['id' => 8, 'name' => 'Robbie Adair', 'gravatar_url' => $gravatar('c'), 'avatar_url' => $gravatar('c')],
        ]);
        EventData::put($this->event->id, 'sessions', [['id' => 50, 'title' => 'Beyond Launch', 'speaker_ids' => [8]]]);
        EventData::put($this->event->id, 'volunteers', [['id' => 9, 'name' => 'Joel Lobo']]);

        $people = collect(SocialKit::people($this->event))->keyBy('name');

        $this->assertSame(['Asha Rao', 'Joel Lobo', 'Ravi Kumar', 'Robbie Adair', 'Troy Chaplin'], $people->keys()->all(), 'in name order; nobody who left the list');
        $this->assertSame($asha->id, $people['Asha Rao']['id']);
        $this->assertSame(['organizer', 'speaker'], $people['Troy Chaplin']['roles'], 'one person on two of the site lists: one card');
        $this->assertSame(-2, $people['Troy Chaplin']['id'], 'never a list entry id');
        $this->assertSame('https://rajasthan.wordcamp.org/2026/files/troy.jpg', $people['Troy Chaplin']['photo'], "the site's photo of them");
        $this->assertSame('Beyond Launch', $people['Robbie Adair']['talk']);
        $this->assertStringContainsString('s=600', $people['Robbie Adair']['photo']);
        $this->assertStringContainsString('Robbie Adair is speaking at WordCamp Rajasthan 2026', $people['Robbie Adair']['caption']);
        $this->assertStringContainsString('utm_content=people-speaker', $people['Robbie Adair']['link']);
        $this->assertSame(['volunteer'], $people['Joel Lobo']['roles']);
        $this->assertNull($people['Joel Lobo']['photo'], 'no photo: initials');
        $this->assertSame(['organizer'], $people['Ravi Kumar']['roles']);
        $this->assertNotSame($wrong->id, $people['Ravi Kumar']['id'], 'not put back on the entry it was taken off');

        $this->actingAs(User::factory()->create());
        $this->get(route('admin.events.social', $this->event))->assertOk()->assertSee('Organizers (3)')->assertSee('Speakers (2)')->assertSee('Volunteers (1)');
    }

    public function test_the_page_renders_and_colours_are_checked(): void
    {
        $this->actingAs(User::factory()->create());

        $this->get(route('admin.events.social', $this->event))->assertOk()
            ->assertSee('Studio')->assertSee('People cards')->assertSee('Posting plan')->assertSee('Brand colours')->assertSee('One-click Publish')
            ->assertSee('data-qr-kit', false)->assertDontSee('data-action="publish"', false);

        // Reels: the section the browser fills in, and the logos the reels draw.
        $this->get(route('admin.events.social', $this->event))->assertSee('data-social-reels', false)->assertSee('data-reel-list', false)->assertSee('Make all (ZIP)');
        $this->assertFileExists(public_path('media/wpsimplified-logo.png'));
        $this->assertFileExists(public_path('media/logo-wordmark.png'));

        $this->post(route('admin.events.social.colors', $this->event), ['primary' => 'red', 'secondary' => '#000000', 'ink' => '#000000', 'paper' => '#ffffff'])->assertSessionHasErrors('primary');
        $this->post(route('admin.events.social.colors', $this->event), ['primary' => '#C43E1E', 'secondary' => '#0c2343', 'ink' => '#231f20', 'paper' => '#fff8ee'])->assertRedirect();
        $this->assertSame('#c43e1e', SocialKit::colors($this->event->fresh())['primary']);
    }

    public function test_only_automation_service_webhooks_are_accepted_and_kept_secret(): void
    {
        $this->assertTrue(SocialPublisher::allowed('https://hook.eu1.make.com/abc123'));
        $this->assertTrue(SocialPublisher::allowed('https://hooks.zapier.com/hooks/catch/1/abc/'));
        $this->assertFalse(SocialPublisher::allowed('http://hook.eu1.make.com/abc'), 'https only');
        $this->assertFalse(SocialPublisher::allowed('https://evil.example/make.com'));
        $this->assertFalse(SocialPublisher::allowed('https://notmake.com/x'));
        $this->assertFalse(SocialPublisher::allowed('https://169.254.169.254/latest'));

        $this->actingAs(User::factory()->create());
        $this->post(route('admin.events.social.webhook', $this->event), ['webhook' => 'https://example.com/hook'])->assertSessionHasErrors('webhook');
        $this->post(route('admin.events.social.webhook', $this->event), ['webhook' => 'https://hook.eu1.make.com/secret-abcd'])->assertRedirect();

        $event = $this->event->fresh();
        $this->assertSame('https://hook.eu1.make.com/secret-abcd', $event->social_webhook);
        $this->assertArrayNotHasKey('social_webhook', $event->toArray());
        $this->assertStringNotContainsString('secret-abcd', (string) \DB::table('events')->where('id', $event->id)->value('social_webhook'), 'stored encrypted');

        $this->get(route('admin.events.social', $this->event))->assertOk()->assertSee('data-action="publish"', false)->assertDontSee('secret-abcd');
    }

    public function test_publish_saves_the_image_and_posts_to_the_webhook(): void
    {
        Storage::fake('public');
        Http::fake(['hook.eu1.make.com/*' => Http::response(['accepted' => true])]);
        SocialPublisher::setWebhook($this->event, 'https://hook.eu1.make.com/secret-abcd');
        $this->actingAs(User::factory()->create(['name' => 'Asha']));

        $this->post(route('admin.events.social.publish', $this->event), [
            'image' => UploadedFile::fake()->image('post.png', 1080, 1350),
            'title' => 'Save the date', 'caption' => 'See you there', 'kind' => 'save-the-date',
        ], ['Accept' => 'application/json'])->assertOk()->assertJson(['ok' => true]);

        $this->assertCount(1, Storage::disk('public')->files('social/'.$this->event->id));
        Http::assertSent(fn (Request $request) => $request->url() === 'https://hook.eu1.make.com/secret-abcd'
            && $request['caption'] === 'See you there'
            && str_contains($request['image_url'], '/storage/social/')
            && $request['event']['name'] === 'WordCamp Rajasthan 2026'
            && $request['sent_by'] === 'admin: Asha'
            && ! isset($request['captions']), 'no captions sent: none added');

        // The studio sends one caption per network too; only the networks it knows go on.
        $this->post(route('admin.events.social.publish', $this->event), [
            'image' => UploadedFile::fake()->image('post.png', 1080, 1350), 'caption' => 'Long one', 'kind' => 'save-the-date',
            'captions' => ['instagram' => 'For Instagram', 'linkedin' => 'Long one', 'x' => 'Short one', 'tiktok' => 'no'],
        ], ['Accept' => 'application/json'])->assertOk();
        Http::assertSent(fn (Request $request) => ($request['captions'] ?? null) === ['instagram' => 'For Instagram', 'linkedin' => 'Long one', 'x' => 'Short one']);
    }

    public function test_a_manager_uses_it_for_their_own_events_and_it_is_logged(): void
    {
        Storage::fake('public');
        Http::fake(['hooks.zapier.com/*' => Http::response('ok')]);
        $other = Event::create(['slug' => 'wc-other', 'display_name' => 'Other', 'source_site_url' => 'https://o.wordcamp.org/2026', 'status' => 'active', 'is_visible' => true]);
        $manager = EventManager::factory()->create(['is_active' => true]);
        $manager->events()->attach($this->event->id);
        Auth::guard('manager')->setUser($manager);

        $this->get(route('manager.events.social', $this->event->id))->assertOk()->assertSee('Studio')->assertSee('Remind me on my phone when a post is due');
        $this->get(route('manager.events.social', $other->id))->assertNotFound();
        $this->post(route('manager.events.social.webhook', $this->event->id), ['webhook' => 'https://hooks.zapier.com/hooks/catch/1/x/'])->assertRedirect();
        $this->post(route('manager.events.social.publish', $this->event->id), [
            'image' => UploadedFile::fake()->image('post.png'), 'caption' => 'Hi', 'kind' => 'countdown',
        ], ['Accept' => 'application/json'])->assertOk();
        $this->assertStringContainsString('countdown', EventManagerChange::latest('id')->first()->summary);
        $this->post(route('manager.events.social.publish', $other->id), ['caption' => 'x', 'kind' => 'x'])->assertNotFound();
    }

    public function test_blog_posts_are_fetched_normalized_and_exposed_in_social_kit(): void
    {
        Http::fake([
            'rajasthan.wordcamp.org/2026/wp-json/wp/v2/posts*' => Http::response([
                [
                    'id' => 101,
                    'date' => '2026-09-10T09:00:00',
                    'link' => 'https://rajasthan.wordcamp.org/2026/early-bird-tickets/',
                    'title' => ['rendered' => 'Early Bird &amp; Microsponsor Tickets'],
                    'excerpt' => ['rendered' => '<p>Grab your pass before the first batch sells out.</p>'],
                ],
            ], 200),
            'rajasthan.wordcamp.org/2026/wp-json/wp/v2/*' => Http::response([], 200),
        ]);

        $client = new WordCampRestClient('https://rajasthan.wordcamp.org/2026');
        $raw = $client->fetchBlogPosts();
        $normalized = (new WordCampNormalizer($client))->normalizeBlogPosts($raw);
        $this->assertCount(1, $normalized);
        $this->assertSame('Early Bird & Microsponsor Tickets', $normalized[0]['title']);
        $this->assertSame('Grab your pass before the first batch sells out.', $normalized[0]['summary']);
        $this->assertSame('10 Sep 2026', $normalized[0]['date_label']);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($this->event);
        $stored = EventData::get($this->event->id, 'news');
        $this->assertCount(1, $stored);
        $this->assertSame('Early Bird & Microsponsor Tickets', $stored[0]['title']);

        $kit = SocialKit::data($this->event->fresh());
        $this->assertCount(1, $kit['news']);
        $newsPost = collect($kit['posts'])->firstWhere('key', 'news');
        $this->assertSame('Early Bird & Microsponsor Tickets', $newsPost['rows'][0]['title']);
    }

    public function test_missing_blog_posts_endpoint_returns_empty_without_failing(): void
    {
        Http::fake([
            'rajasthan.wordcamp.org/2026/wp-json/wp/v2/posts*' => Http::response(['code' => 'rest_no_route'], 404),
        ]);

        $raw = (new WordCampRestClient('https://rajasthan.wordcamp.org/2026'))->fetchBlogPosts();
        $this->assertSame([], $raw);
    }
}

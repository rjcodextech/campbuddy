<?php

namespace Tests\Feature;

use App\Jobs\FetchSpeakersSponsorsSessionsJob;
use App\Jobs\FillMissingPhotosJob;
use App\Models\AttendeeRoster;
use App\Models\Event;
use App\Models\EventImageOverride;
use App\Models\EventManager;
use App\Models\EventManagerChange;
use App\Models\SponsorLogo;
use App\Models\User;
use App\Support\AppEventApi;
use App\Support\EventData;
use App\Support\RemoteImageFetcher;
use App\Support\SocialImageProxy;
use App\Support\SocialKit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PhotosAndSponsorRepositoryTest extends TestCase
{
    use RefreshDatabase;

    private Event $event;

    private Event $otherEvent;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Http::preventStrayRequests();

        $this->event = Event::withoutEvents(fn () => Event::create([
            'slug' => 'wordcamp-delhi-2026',
            'display_name' => 'WordCamp Delhi 2026',
            'source_site_url' => 'https://delhi.wordcamp.org/2026',
            'status' => 'active',
            'is_visible' => true,
            'timezone' => 'Asia/Kolkata',
            'starts_on' => '2026-12-12',
            'ends_on' => '2026-12-13',
        ]));

        $this->otherEvent = Event::withoutEvents(fn () => Event::create([
            'slug' => 'wordcamp-mumbai-2027',
            'display_name' => 'WordCamp Mumbai 2027',
            'source_site_url' => 'https://mumbai.wordcamp.org/2027',
            'status' => 'active',
            'is_visible' => true,
            'timezone' => 'Asia/Kolkata',
            'starts_on' => '2027-02-20',
            'ends_on' => '2027-02-21',
        ]));
    }

    private function tinyPng(): string
    {
        return base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
    }

    public function test_admin_can_fetch_missing_images_by_url_for_organizer_speaker_volunteer_and_sponsor(): void
    {
        EventData::put($this->event->id, 'organizers', [['id' => 1, 'name' => 'Anup Kumar', 'avatar_url' => null, 'wporg_username' => 'anup']]);
        EventData::put($this->event->id, 'speakers', [['id' => 2, 'name' => 'Kavita Rao', 'avatar_url' => null, 'wporg_username' => 'kavita']]);
        EventData::put($this->event->id, 'volunteers', [['id' => 3, 'name' => 'Sunil Sharma', 'avatar_url' => null, 'wporg_username' => 'sunil']]);
        EventData::put($this->event->id, 'sponsors', [['id' => 4, 'name' => 'Hostinger', 'logo_url' => null, 'website' => 'https://www.hostinger.com', 'tier_names' => ['Gold']]]);

        $rosterEntry = AttendeeRoster::create([
            'event_id' => $this->event->id,
            'name' => 'Kavita Rao',
            'links' => [],
            'content_hash' => 'kavita',
            'is_suppressed' => false,
            'photo_url' => null,
            'photo_source' => 'none',
        ]);

        Http::fake([
            'cdn.example.org/*' => Http::response($this->tinyPng(), 200, ['Content-Type' => 'image/png']),
        ]);

        $admin = User::factory()->create();
        $this->actingAs($admin);

        $this->get(route('admin.events.photos.index', $this->event))
            ->assertOk()
            ->assertSee('Anup Kumar')
            ->assertSee('Kavita Rao')
            ->assertSee('Sunil Sharma')
            ->assertSee('Hostinger');

        foreach ([
            ['organizer', 'Anup Kumar', 'https://cdn.example.org/anup.png'],
            ['speaker', 'Kavita Rao', 'https://cdn.example.org/kavita.png'],
            ['volunteer', 'Sunil Sharma', 'https://cdn.example.org/sunil.png'],
            ['sponsor', 'Hostinger', 'https://cdn.example.org/hostinger.png'],
        ] as [$type, $name, $url]) {
            $this->post(route('admin.events.photos.store', $this->event), [
                'entity_type' => $type,
                'display_name' => $name,
                'image_url' => $url,
                'save_to_repository' => '1',
                'sponsor_website' => $type === 'sponsor' ? 'https://www.hostinger.com' : null,
            ])->assertRedirect()->assertSessionHasNoErrors();
        }

        $this->assertCount(4, EventImageOverride::where('event_id', $this->event->id)->get());

        // Stored local URLs propagated everywhere: EventData, AttendeeRoster, AppEventApi, SocialKit
        $speakers = EventData::get($this->event->id, 'speakers');
        $sponsors = EventData::get($this->event->id, 'sponsors');
        $organizers = EventData::get($this->event->id, 'organizers');
        $volunteers = EventData::get($this->event->id, 'volunteers');

        $this->assertStringContainsString('/storage/event-images/'.$this->event->id.'/', $organizers[0]['avatar_url']);
        $this->assertStringContainsString('/storage/event-images/'.$this->event->id.'/', $speakers[0]['avatar_url']);
        $this->assertStringContainsString('/storage/event-images/'.$this->event->id.'/', $volunteers[0]['avatar_url']);
        $this->assertStringContainsString('/storage/event-images/'.$this->event->id.'/', $sponsors[0]['logo_url']);

        $rosterEntry->refresh();
        $this->assertSame('manual', $rosterEntry->photo_source);
        $this->assertSame($speakers[0]['avatar_url'], $rosterEntry->photo_url);

        $this->assertSame($sponsors[0]['logo_url'], AppEventApi::sponsors($this->event)[0]['logo_url']);
        $this->assertSame($speakers[0]['avatar_url'], SocialKit::speakers($this->event)[0]['photo']);
        $this->assertSame($sponsors[0]['logo_url'], SocialKit::sponsors($this->event)[0]['logo']);

        // Sponsor also saved in global unique SponsorLogo repository
        $repo = SponsorLogo::where('normalized_name', 'hostinger')->first();
        $this->assertNotNull($repo);
        $this->assertTrue($repo->is_manual);
        $this->assertTrue($repo->hasLocalFile());
        Storage::disk('public')->assertExists($repo->path);

        // Public Roster API returns the fetched local photo_url too
        $rosterApi = $this->getJson("/api/v1/events/{$this->event->slug}/roster")->assertOk()->json('data');
        $this->assertSame($speakers[0]['avatar_url'], collect($rosterApi)->firstWhere('name', 'Kavita Rao')['photo_url']);

        // SocialImageProxy allows and serves local /storage/... files directly with CORS header
        $this->assertTrue(SocialImageProxy::allowed($sponsors[0]['logo_url']));
        $proxyResponse = SocialImageProxy::respond($sponsors[0]['logo_url']);
        $this->assertSame(200, $proxyResponse->getStatusCode());
        $this->assertSame('*', $proxyResponse->headers->get('Access-Control-Allow-Origin'));
    }

    public function test_unsafe_svg_or_non_image_url_is_rejected_and_override_can_be_removed(): void
    {
        EventData::put($this->event->id, 'sponsors', [['id' => 9, 'name' => 'BadSvg', 'logo_url' => null]]);
        EventData::put($this->event->id, 'organizers', [['id' => 1, 'name' => 'Anup Kumar', 'avatar_url' => null]]);

        Http::fake([
            'cdn.example.org/evil.svg' => Http::response('<svg><script>alert(1)</script></svg>', 200, ['Content-Type' => 'image/svg+xml']),
            'cdn.example.org/not-image' => Http::response('<html>oops</html>', 200, ['Content-Type' => 'text/html']),
            'cdn.example.org/ok.png' => Http::response($this->tinyPng(), 200, ['Content-Type' => 'image/png']),
        ]);

        $this->actingAs(User::factory()->create());

        $this->post(route('admin.events.photos.store', $this->event), [
            'entity_type' => 'sponsor',
            'display_name' => 'BadSvg',
            'image_url' => 'https://cdn.example.org/evil.svg',
        ])->assertRedirect()->assertSessionHas('error');

        $this->post(route('admin.events.photos.store', $this->event), [
            'entity_type' => 'organizer',
            'display_name' => 'Anup Kumar',
            'image_url' => 'https://cdn.example.org/not-image',
        ])->assertRedirect()->assertSessionHas('error');

        $this->post(route('admin.events.photos.store', $this->event), [
            'entity_type' => 'organizer',
            'display_name' => 'Anup Kumar',
            'image_url' => 'https://cdn.example.org/ok.png',
        ])->assertRedirect()->assertSessionHas('status');

        $override = EventImageOverride::where('event_id', $this->event->id)->firstOrFail();
        $path = $override->path;
        Storage::disk('public')->assertExists($path);

        $this->delete(route('admin.events.photos.destroy', [$this->event, $override]))
            ->assertRedirect()
            ->assertSessionHas('status');

        $this->assertDatabaseMissing('event_image_overrides', ['id' => $override->id]);
        Storage::disk('public')->assertMissing($path);
    }

    public function test_manual_overrides_survive_site_sync_and_fill_missing_photos_job(): void
    {
        EventData::put($this->event->id, 'speakers', [['id' => 2, 'name' => 'Kavita Rao', 'avatar_url' => null]]);
        EventData::put($this->event->id, 'sponsors', [['id' => 4, 'name' => 'Elementor', 'logo_url' => null]]);

        $entry = AttendeeRoster::create([
            'event_id' => $this->event->id,
            'name' => 'Kavita Rao',
            'gravatar_url' => 'https://secure.gravatar.com/avatar/'.str_repeat('a', 32).'?s=96',
            'links' => [],
            'content_hash' => 'kavita-2',
            'is_suppressed' => false,
        ]);

        Http::fake([
            'cdn.example.org/*' => Http::response($this->tinyPng(), 200, ['Content-Type' => 'image/png']),
            'delhi.wordcamp.org/2026/wp-json/wp/v2/sessions*' => Http::response([[
                'id' => 10, 'title' => ['rendered' => 'Keynote'], 'content' => ['rendered' => ''],
                'meta' => ['_wcpt_session_time' => strtotime('2026-12-12T04:00:00Z')],
                'session_track' => [], 'session_category' => [], 'speakers' => [2],
            ]], 200),
            'delhi.wordcamp.org/2026/wp-json/wp/v2/speakers*' => Http::response([[
                'id' => 2, 'title' => ['rendered' => 'Kavita Rao'], 'content' => ['rendered' => ''],
                'avatar_urls' => [], 'featured_media' => 0,
            ]], 200),
            'delhi.wordcamp.org/2026/wp-json/wp/v2/sponsors*' => Http::response([[
                'id' => 4, 'title' => ['rendered' => 'Elementor'], 'content' => ['rendered' => ''],
            ]], 200),
            'delhi.wordcamp.org/2026/wp-json/wp/v2/*' => Http::response([], 200),
            'delhi.wordcamp.org/*' => Http::response('<html></html>', 200),
            'secure.gravatar.com/*' => Http::response('', 404),
        ]);

        $admin = User::factory()->create();
        $this->actingAs($admin);

        $this->post(route('admin.events.photos.store', $this->event), [
            'entity_type' => 'speaker',
            'display_name' => 'Kavita Rao',
            'image_url' => 'https://cdn.example.org/kavita.png',
        ])->assertRedirect();

        $this->post(route('admin.events.photos.store', $this->event), [
            'entity_type' => 'sponsor',
            'display_name' => 'Elementor',
            'image_url' => 'https://cdn.example.org/elementor.png',
        ])->assertRedirect();

        $manualSpeakerUrl = EventData::get($this->event->id, 'speakers')[0]['avatar_url'];
        $manualSponsorUrl = EventData::get($this->event->id, 'sponsors')[0]['logo_url'];

        // Re-run ingestion job where site returns NO avatar and NO sponsor logo
        FetchSpeakersSponsorsSessionsJob::dispatchSync($this->event);

        $this->assertSame($manualSpeakerUrl, EventData::get($this->event->id, 'speakers')[0]['avatar_url']);
        $this->assertSame($manualSponsorUrl, EventData::get($this->event->id, 'sponsors')[0]['logo_url']);

        // Backdate photo_checked_at > 7 days and run FillMissingPhotosJob; manual entry must NOT be overwritten
        $entry->fresh()->forceFill(['photo_checked_at' => now()->subDays(14)])->saveQuietly();
        FillMissingPhotosJob::dispatchSync($this->event);

        $this->assertSame($manualSpeakerUrl, $entry->fresh()->photo_url);
        $this->assertSame('manual', $entry->fresh()->photo_source);
    }

    public function test_unique_sponsor_repository_seeds_and_fills_missing_logos_across_events_and_admin_can_update(): void
    {
        $png = $this->tinyPng();

        // Event 1 ingests Bluehost WITH a logo; Event 2 ingests Bluehost WITHOUT a logo.
        Http::fake([
            'cdn.example.org/*' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'delhi.wordcamp.org/2026/wp-json/wp/v2/sessions*' => Http::response([[
                'id' => 10, 'title' => ['rendered' => 'Keynote'], 'content' => ['rendered' => ''],
                'meta' => ['_wcpt_session_time' => strtotime('2026-12-12T04:00:00Z')],
            ]], 200),
            'delhi.wordcamp.org/2026/wp-json/wp/v2/sponsors*' => Http::response([[
                'id' => 50, 'title' => ['rendered' => 'Bluehost'], 'content' => ['rendered' => '<p><img src="https://cdn.example.org/bluehost-v1.png"></p>'],
            ]], 200),
            'mumbai.wordcamp.org/2027/wp-json/wp/v2/sessions*' => Http::response([[
                'id' => 20, 'title' => ['rendered' => 'Opening'], 'content' => ['rendered' => ''],
                'meta' => ['_wcpt_session_time' => strtotime('2027-02-20T04:00:00Z')],
            ]], 200),
            'mumbai.wordcamp.org/2027/wp-json/wp/v2/sponsors*' => Http::response([[
                'id' => 51, 'title' => ['rendered' => 'Bluehost'], 'content' => ['rendered' => '<p>Silver sponsor</p>'],
            ]], 200),
            'delhi.wordcamp.org/*' => Http::response([], 200),
            'mumbai.wordcamp.org/*' => Http::response([], 200),
        ]);

        FetchSpeakersSponsorsSessionsJob::dispatchSync($this->event);

        $repo = SponsorLogo::where('normalized_name', 'bluehost')->first();
        $this->assertNotNull($repo);
        $this->assertFalse($repo->is_manual);
        $this->assertTrue($repo->hasLocalFile());

        // Event 2 has NO logo on WordCamp site -> auto-filled from unique repository
        FetchSpeakersSponsorsSessionsJob::dispatchSync($this->otherEvent);
        $mumbaiSponsors = EventData::get($this->otherEvent->id, 'sponsors');
        $this->assertSame($repo->url(), $mumbaiSponsors[0]['logo_url']);

        // Admin updates Bluehost logo in Admin -> Sponsor Logos and applies across ALL events
        $admin = User::factory()->create();
        $this->actingAs($admin);

        $newFile = UploadedFile::fake()->image('bluehost-new.png', 200, 80);
        $this->put(route('admin.sponsor-logos.update', $repo), [
            'name' => 'Bluehost',
            'website' => 'https://bluehost.com',
            'image_file' => $newFile,
            'apply_scope' => 'all',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $repo->refresh();
        $this->assertTrue($repo->is_manual);
        $this->assertSame('bluehost.com', $repo->website_host);
        $this->assertSame($repo->url(), EventData::get($this->event->id, 'sponsors')[0]['logo_url']);
        $this->assertSame($repo->url(), EventData::get($this->otherEvent->id, 'sponsors')[0]['logo_url']);
        $this->assertSame(1, SponsorLogo::where('normalized_name', 'bluehost')->count(), 'Repository keeps one unique record');
    }

    public function test_a_repository_logo_is_added_applied_synced_and_removed(): void
    {
        $sponsor = fn (?string $logo) => [['id' => 4, 'name' => 'Hostinger', 'logo_url' => $logo, 'website' => 'https://www.hostinger.com', 'tier_names' => ['Gold']]];
        EventData::put($this->event->id, 'sponsors', $sponsor(null));
        EventData::put($this->otherEvent->id, 'sponsors', $sponsor('https://mumbai.wordcamp.org/2027/files/own.png'));
        $logoOf = fn (Event $event) => EventData::get($event->id, 'sponsors')[0]['logo_url'] ?? null;
        $this->actingAs(User::factory()->create());

        // Without a picture nothing is saved.
        $this->post(route('admin.sponsor-logos.store'), ['name' => 'Hostinger'])->assertSessionHasErrors('image_url');
        $this->assertSame(0, SponsorLogo::where('is_manual', true)->count());

        // Added to the repository only, then applied: the missing logo is filled, the site's own one is kept.
        $file = UploadedFile::fake()->createWithContent('hostinger.png', $this->tinyPng());
        $this->post(route('admin.sponsor-logos.store'), ['name' => 'Hostinger', 'image_file' => $file, 'apply_scope' => 'none'])->assertRedirect(route('admin.sponsor-logos.index'));
        $repo = SponsorLogo::where('normalized_name', 'hostinger')->firstOrFail();
        Storage::disk('public')->assertExists($repo->path);
        $this->assertNull($logoOf($this->event));
        $this->post(route('admin.sponsor-logos.apply', $repo))->assertRedirect()->assertSessionHas('status');
        $this->assertStringContainsString($repo->path, (string) $logoOf($this->event));
        $this->assertSame('https://mumbai.wordcamp.org/2027/files/own.png', $logoOf($this->otherEvent));

        // Sync: a logo known only by its address is kept as a file; one that can't be fetched is left as it was.
        $remote = SponsorLogo::create(['name' => 'Elementor', 'normalized_name' => 'elementor', 'source_url' => 'https://elementor.com/logo.png']);
        $gone = SponsorLogo::create(['name' => 'Gone', 'normalized_name' => 'gone', 'source_url' => 'https://example.com/gone.png']);
        Http::fake(['elementor.com/*' => Http::response($this->tinyPng(), 200, ['Content-Type' => 'image/png']), '*' => Http::response('', 404)]);
        $this->post(route('admin.sponsor-logos.sync-missing'))->assertRedirect()->assertSessionHas('status');
        Storage::disk('public')->assertExists((string) $remote->fresh()->path);
        $this->assertNull($gone->fresh()->path);

        // Removed, and its file with it.
        $this->delete(route('admin.sponsor-logos.destroy', $repo))->assertRedirect();
        $this->assertNull(SponsorLogo::find($repo->id));
        Storage::disk('public')->assertMissing($repo->path);
    }

    public function test_event_manager_can_manage_photos_for_own_event_only_and_private_urls_are_blocked(): void
    {
        EventData::put($this->event->id, 'organizers', [['id' => 1, 'name' => 'Asha Rao', 'avatar_url' => null]]);

        $manager = EventManager::factory()->create(['is_active' => true]);
        $manager->events()->attach($this->event->id);

        Http::fake([
            'cdn.example.org/*' => Http::response($this->tinyPng(), 200, ['Content-Type' => 'image/png']),
        ]);

        $this->actingAs($manager, 'manager');

        // Own event works; other event returns 404
        $this->get(route('manager.events.photos.index', $this->event))->assertOk()->assertSee('Asha Rao');
        $this->get(route('manager.events.photos.index', $this->otherEvent))->assertNotFound();

        // Private / SSRF URLs are rejected
        $this->post(route('manager.events.photos.store', $this->event), [
            'entity_type' => 'organizer',
            'display_name' => 'Asha Rao',
            'image_url' => 'http://127.0.0.1/secret.png',
        ])->assertSessionHasErrors('image_url');

        // Valid remote URL fetches and logs to EventManagerChange
        $this->post(route('manager.events.photos.store', $this->event), [
            'entity_type' => 'organizer',
            'display_name' => 'Asha Rao',
            'image_url' => 'https://cdn.example.org/asha.png',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertStringContainsString('/storage/event-images/'.$this->event->id.'/', EventData::get($this->event->id, 'organizers')[0]['avatar_url']);
        $this->assertDatabaseHas('event_manager_changes', [
            'event_id' => $this->event->id,
            'event_manager_id' => $manager->id,
            'section' => 'photos',
        ]);

        // Cross-event POST also blocked with 404
        $this->post(route('manager.events.photos.store', $this->otherEvent), [
            'entity_type' => 'organizer',
            'display_name' => 'Hacker',
            'image_url' => 'https://cdn.example.org/asha.png',
        ])->assertNotFound();
    }

    public function test_image_fetcher_tries_unsized_url_first_and_falls_back_to_original_url(): void
    {
        Storage::fake('local');
        $fullResPng = $this->tinyPng();
        $thumbPng = $this->tinyPng().'THUMB';

        // 1. WordPress resized URL (-300x120 + ?w=150) + Photon CDN -> full-size succeeds first
        Http::fake([
            'https://delhi.wordcamp.org/2026/files/logo.png' => Http::response($fullResPng, 200, ['Content-Type' => 'image/png']),
            'https://delhi.wordcamp.org/2026/files/only-sized-300x120.png*' => Http::response($thumbPng, 200, ['Content-Type' => 'image/png']),
            'https://delhi.wordcamp.org/2026/files/only-sized.png*' => Http::response('Not found', 404),
            '*' => Http::response('Not found', 404),
        ]);

        $fetchedFull = RemoteImageFetcher::fetchToPublicDisk(
            'https://i0.wp.com/delhi.wordcamp.org/2026/files/logo-300x120.png?w=150&ssl=1',
            'sponsor-logos/test'
        );
        $this->assertSame($fullResPng, Storage::disk('public')->get($fetchedFull['path']));
        Http::assertSent(fn ($r) => $r->url() === 'https://delhi.wordcamp.org/2026/files/logo.png');

        // 2. When unsized URL returns 404 -> cleanly falls back to original sized URL
        $fetchedFallback = RemoteImageFetcher::fetchToPublicDisk(
            'https://delhi.wordcamp.org/2026/files/only-sized-300x120.png?w=150',
            'sponsor-logos/test'
        );
        $this->assertSame($thumbPng, Storage::disk('public')->get($fetchedFallback['path']));

        // 3. Gravatar URLs keep their ?s= parameter intact
        $this->assertSame(
            ['https://secure.gravatar.com/avatar/abc?s=600&d=404'],
            RemoteImageFetcher::candidatesFor('https://secure.gravatar.com/avatar/abc?s=600&d=404')
        );

        // 4. SocialImageProxy also prefers full-size unsized image while caching under original key
        $sizedUrl = 'https://delhi.wordcamp.org/2026/files/logo-300x120.png?fit=300%2C120';
        $proxy = SocialImageProxy::respond($sizedUrl);
        $this->assertSame(200, $proxy->getStatusCode());
        $this->assertSame($fullResPng, $proxy->getContent());
        $this->assertTrue(Storage::disk('local')->exists('social-cache/'.sha1($sizedUrl)));
    }

    public function test_social_kit_and_proxy_stay_in_sync_with_photos_and_logos(): void
    {
        Storage::fake('local');

        // Sponsor whose feed entry has no logo_url yet, while the global repo has its logo.
        // Plus a sponsor whose override/logo sits on an external sponsor CDN, plus an SVG sponsor logo.
        SponsorLogo::create([
            'name' => 'Jetpack',
            'normalized_name' => 'jetpack',
            'website_host' => 'jetpack.com',
            'disk' => 'public',
            'path' => 'sponsor-logos/jetpack.png',
            'mime_type' => 'image/png',
            'is_manual' => true,
        ]);
        Storage::disk('public')->put('sponsor-logos/jetpack.png', $this->tinyPng());

        Storage::disk('public')->put('event-images/override-speaker.png', $this->tinyPng());
        EventImageOverride::create([
            'event_id' => $this->event->id,
            'entity_type' => 'speaker',
            'entity_key' => 'meera nair',
            'display_name' => 'Meera Nair',
            'disk' => 'public',
            'path' => 'event-images/override-speaker.png',
        ]);

        EventData::put($this->event->id, 'sponsors', [
            ['id' => 1, 'name' => 'Jetpack', 'logo_url' => null, 'website' => 'https://jetpack.com', 'tier_names' => ['Gold']],
            ['id' => 2, 'name' => 'Kinsta', 'logo_url' => 'https://cdn.kinsta.example/logo.svg', 'website' => 'https://kinsta.example', 'tier_names' => ['Silver']],
        ]);
        EventData::put($this->event->id, 'speakers', [
            ['id' => 10, 'name' => 'Meera Nair', 'avatar_url' => null, 'gravatar_url' => null],
            ['id' => 11, 'name' => 'Arjun Das', 'avatar_url' => 'https://cdn.speaker.example/arjun.png', 'gravatar_url' => 'https://secure.gravatar.com/avatar/missinghash?s=96&d=mm'],
            ['id' => 12, 'name' => 'Aditya Vikram Singh', 'avatar_url' => 'https://cdn.speaker.example/aditya.webp', 'gravatar_url' => null],
            ['id' => 13, 'name' => 'Pulkit Gupta', 'avatar_url' => 'https://cdn.speaker.example/pulkit.jpg', 'gravatar_url' => 'https://secure.gravatar.com/avatar/?s=96&d=mm&r=g'],
        ]);
        EventData::put($this->event->id, 'sessions', [
            ['id' => 100, 'title' => 'Fast Blocks', 'starts_at' => '2026-12-12T10:00:00+05:30', 'speaker_ids' => [10, 11, 12, 13], 'track_names' => ['Main']],
        ]);

        // Roster speaker Arjun has no cached roster photo_url (missing Gravatar), while his speaker feed has avatar_url.
        AttendeeRoster::create([
            'event_id' => $this->event->id,
            'name' => 'Arjun Das',
            'gravatar_url' => 'https://secure.gravatar.com/avatar/missinghash?s=96&d=mm',
            'links' => [],
            'content_hash' => 'arjun-das',
            'is_suppressed' => false,
            'photo_url' => null,
            'photo_source' => 'none',
        ]);
        AttendeeRoster::create([
            'event_id' => $this->event->id,
            'name' => 'Meera Nair',
            'gravatar_url' => null,
            'links' => [],
            'content_hash' => 'meera-nair',
            'is_suppressed' => false,
            'photo_url' => null,
            'photo_source' => 'none',
        ]);
        // Middle name dropped on attendee roster ("Aditya Singh" -> speaker "Aditya Vikram Singh")
        AttendeeRoster::create([
            'event_id' => $this->event->id,
            'name' => 'Aditya Singh',
            'gravatar_url' => 'https://secure.gravatar.com/avatar/690fbd228b57eb61ab94db796337c75079640d0b88035dbc63484a33a1319a2b?s=96&d=mm&r=g',
            'links' => [],
            'content_hash' => 'aditya-singh',
            'is_suppressed' => false,
            'photo_url' => null,
            'photo_source' => 'none',
        ]);
        // Hashless empty Gravatar placeholder stored in roster photo_url ("avatar/?s=96&d=mm&r=g")
        AttendeeRoster::create([
            'event_id' => $this->event->id,
            'name' => 'Pulkit Gupta',
            'gravatar_url' => 'https://secure.gravatar.com/avatar/d5f508eb226ae8cade7ed9f0f0cda7115f419afe760e0b64af278ed042b47c1f?s=96&d=mm&r=g',
            'links' => [],
            'content_hash' => 'pulkit-gupta',
            'is_suppressed' => false,
            'photo_url' => 'https://secure.gravatar.com/avatar/?s=96&d=mm&r=g',
            'photo_source' => 'site',
        ]);

        $kit = SocialKit::data($this->event->fresh());
        $sponsors = collect($kit['sponsors'])->keyBy('name');
        $speakers = collect($kit['speakers'])->keyBy('name');
        $people = collect($kit['people'])->keyBy('name');

        $this->assertStringContainsString('sponsor-logos/jetpack.png', (string) $sponsors['Jetpack']['logo']);
        $this->assertStringContainsString('event-images/override-speaker.png', (string) $speakers['Meera Nair']['photo']);
        $this->assertStringContainsString('event-images/override-speaker.png', (string) $people['Meera Nair']['photo']);
        $this->assertSame('https://cdn.speaker.example/arjun.png', $people['Arjun Das']['photo']);
        $this->assertSame('https://cdn.speaker.example/aditya.webp', $people['Aditya Singh']['photo']);
        $this->assertSame('https://cdn.speaker.example/pulkit.jpg', $people['Pulkit Gupta']['photo']);
        $this->assertCount(4, $kit['schedule']['sessions'][0]['photos']);

        // Event-scoped SocialImageProxy allows external CDNs already attached to this event (safe SVG + octet-stream sniffed PNG)
        // while still blocking arbitrary external hosts.
        Http::fake([
            'https://cdn.kinsta.example/logo.svg' => Http::response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect width="120" height="40"/></svg>', 200, ['Content-Type' => 'image/svg+xml; charset=utf-8']),
            'https://cdn.speaker.example/arjun.png' => Http::response($this->tinyPng(), 200, ['Content-Type' => 'application/octet-stream']),
        ]);

        $this->actingAs(User::factory()->create());
        $this->get(route('admin.events.social.image', [$this->event, 'u' => 'https://cdn.kinsta.example/logo.svg']))
            ->assertOk()
            ->assertHeader('Content-Type', 'image/svg+xml');
        $this->get(route('admin.events.social.image', [$this->event, 'u' => 'https://cdn.speaker.example/arjun.png']))
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');
        $this->get(route('admin.events.social.image', [$this->event, 'u' => 'https://unrelated-evil.example/a.png']))
            ->assertNotFound();
    }
}

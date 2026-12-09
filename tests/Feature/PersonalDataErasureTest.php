<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Support\PersonalDataErasure;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * DPDPA s.8(7) & 30-day event cleanup: once 30 days have passed after an event ends,
 * the event and all event-specific data are deleted while shared assets stay untouched.
 */
class PersonalDataErasureTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function event(string $slug, string $endsOn): Event
    {
        return Event::withoutEvents(fn () => Event::create([
            'slug' => $slug,
            'display_name' => $slug,
            'source_site_url' => "https://{$slug}.wordcamp.org/2026",
            'status' => 'active',
            'is_visible' => true,
            'starts_on' => $endsOn,
            'ends_on' => $endsOn,
            'timezone' => 'UTC',
        ]));
    }

    private function shareSomething(Event $event, string $tag): void
    {
        DB::table('discovery_profiles')->insert(['discovery_id' => "d-{$tag}", 'owner_token_hash' => str_repeat('a', 64), 'event_id' => $event->id, 'fields' => '{}', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('push_subscriptions')->insert(['event_id' => $event->id, 'device_id' => "dev-{$tag}", 'endpoint' => "https://push.example/{$tag}", 'p256dh_key' => 'k', 'auth_key' => 'a', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('native_push_tokens')->insert(['event_id' => $event->id, 'device_id' => "dev-{$tag}", 'platform' => 'android', 'token' => "tok-{$tag}", 'created_at' => now(), 'updated_at' => now()]);
        DB::table('session_bookmarks')->insert(['event_id' => $event->id, 'device_id' => "dev-{$tag}", 'session_id' => 1, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('event_device_visits')->insert(['event_id' => $event->id, 'device_id' => "dev-{$tag}", 'platform' => 'web', 'first_seen_at' => now(), 'last_seen_at' => now()]);
    }

    public function test_it_erases_events_and_event_data_past_thirty_days_and_preserves_shared_assets(): void
    {
        \Illuminate\Support\Facades\Storage::fake('public');
        Carbon::setTestNow('2026-12-31 12:00:00');
        $old = $this->event('wc-old', '2026-11-25');       // ended 36 days ago: past 30-day retention
        $recent = $this->event('wc-recent', '2026-12-10'); // ended 21 days ago: still in retention
        $this->shareSomething($old, 'old');
        $this->shareSomething($recent, 'recent');

        // Event-specific rows (plus nullOnDelete fetch_log) that must go with $old
        DB::table('attendee_roster')->insert(['event_id' => $old->id, 'name' => 'Old Attendee', 'content_hash' => str_repeat('b', 64), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('event_feeds')->insert(['event_id' => $old->id, 'kind' => 'sessions', 'payload' => '[]', 'fetched_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('event_feedback')->insert(['event_id' => $old->id, 'device_hash' => str_repeat('c', 64), 'rating' => 5, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('fetch_log')->insert(['event_id' => $old->id, 'source' => 'wp', 'job_type' => 'sessions', 'status' => 'ok', 'fetched_at' => now()]);
        DB::table('offers')->insert(['event_id' => $old->id, 'title' => 'Old Event Deal', 'description' => 'Event deal copy', 'url' => 'https://old.example', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('quests')->insert(['event_id' => $old->id, 'title' => 'Old Event Quest', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('consent_logs')->insert(['event_id' => $old->id, 'subject_type' => 'discovery', 'subject_identifier' => 'd-old', 'purpose' => 'Attendee discovery', 'notice_version' => '1.0', 'created_at' => now()]);

        // Event-owned branding & override files (only $old uses these)
        \Illuminate\Support\Facades\Storage::disk('public')->put("branding/{$old->id}/logo.png", 'old-logo');
        \Illuminate\Support\Facades\Storage::disk('public')->put("event-image-overrides/{$old->id}/sp.png", 'old-override');
        DB::table('event_image_overrides')->insert([
            'event_id' => $old->id, 'entity_type' => 'speaker', 'entity_key' => 'sp', 'display_name' => 'Sp',
            'disk' => 'public', 'path' => "event-image-overrides/{$old->id}/sp.png", 'created_at' => now(), 'updated_at' => now(),
        ]);

        // Shared / reusable rows & files that MUST survive
        $mediaId = DB::table('media_assets')->insertGetId(['disk' => 'public', 'path' => 'media/shared-logo.png', 'filename' => 'shared-logo.png', 'mime_type' => 'image/png', 'size' => 6, 'created_at' => now(), 'updated_at' => now()]);
        \Illuminate\Support\Facades\Storage::disk('public')->put('media/shared-logo.png', 'shared');
        DB::table('sponsor_logos')->insert(['name' => 'Woo', 'normalized_name' => 'woo', 'disk' => 'public', 'path' => 'sponsor-logos/woo.png', 'created_at' => now(), 'updated_at' => now()]);
        \Illuminate\Support\Facades\Storage::disk('public')->put('sponsor-logos/woo.png', 'woo');
        // Override on $old pointing to shared sponsor_logos file must NOT delete sponsor-logos/woo.png!
        DB::table('event_image_overrides')->insert([
            'event_id' => $old->id, 'entity_type' => 'sponsor', 'entity_key' => 'woo', 'display_name' => 'Woo',
            'disk' => 'public', 'path' => 'sponsor-logos/woo.png', 'created_at' => now(), 'updated_at' => now(),
        ]);
        $globalOfferId = DB::table('offers')->insertGetId(['event_id' => null, 'title' => 'Global Deal', 'description' => 'Global deal copy', 'url' => 'https://global.example', 'media_asset_id' => $mediaId, 'created_at' => now(), 'updated_at' => now()]);
        $globalQuestId = DB::table('quests')->insertGetId(['event_id' => null, 'title' => 'Global Quest', 'created_at' => now(), 'updated_at' => now()]);
        $stealId = DB::table('free_steals')->insertGetId(['name' => 'WP CLI', 'maker' => 'WP-CLI Team', 'url' => 'https://wp-cli.org', 'description' => 'CLI', 'category' => 'dev', 'media_asset_id' => $mediaId, 'created_at' => now(), 'updated_at' => now()]);
        $managerId = DB::table('event_managers')->insertGetId(['name' => 'Org', 'email' => 'org@example.com', 'phone' => '+919999999999', 'password' => 'hash', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('event_event_manager')->insert(['event_id' => $old->id, 'event_manager_id' => $managerId]);
        $globalConsentId = DB::table('consent_logs')->insertGetId(['event_id' => null, 'subject_type' => 'analytics', 'subject_identifier' => 'web', 'purpose' => 'Website analytics', 'notice_version' => '1.0', 'created_at' => now()]);
        $discoveryLogId = DB::table('fetch_log')->insertGetId(['event_id' => null, 'source' => 'events_wordpress_org', 'job_type' => 'discovery', 'status' => 'ok', 'fetched_at' => now()]);

        $this->assertTrue(PersonalDataErasure::due($old));
        $this->assertFalse(PersonalDataErasure::due($recent));

        $dry = PersonalDataErasure::run(dryRun: true);
        $this->assertSame(1, $dry['discovery_profiles']);
        $this->assertSame(1, $dry['events']);
        $this->assertSame(2, DB::table('discovery_profiles')->count(), 'a dry run removes nothing');
        $this->assertNotNull(Event::find($old->id));

        $this->artisan('campbuddy:erase-expired-data')->assertSuccessful();

        foreach (['discovery_profiles', 'push_subscriptions', 'native_push_tokens', 'session_bookmarks', 'event_device_visits', 'attendee_roster', 'event_feeds', 'event_feedback', 'consent_logs', 'offers', 'quests'] as $table) {
            $this->assertSame(0, DB::table($table)->where('event_id', $old->id)->count(), "{$table} of the old event is gone");
        }
        $this->assertSame(1, DB::table('discovery_profiles')->where('event_id', $recent->id)->count());
        $this->assertNull(Event::find($old->id), 'the old event itself is deleted past 30 days');
        $this->assertNotNull(Event::find($recent->id), 'the recent event within 30 days stays');

        // Zero orphaned fetch_log rows with null event_id created from $old!
        $this->assertSame(1, DB::table('fetch_log')->count(), 'only the discovery fetch_log survives');
        $this->assertSame($discoveryLogId, DB::table('fetch_log')->value('id'));

        // Event branding & non-shared overrides removed; shared storage untouched
        \Illuminate\Support\Facades\Storage::disk('public')->assertMissing("branding/{$old->id}/logo.png");
        \Illuminate\Support\Facades\Storage::disk('public')->assertMissing("event-image-overrides/{$old->id}/sp.png");
        \Illuminate\Support\Facades\Storage::disk('public')->assertExists('media/shared-logo.png');
        \Illuminate\Support\Facades\Storage::disk('public')->assertExists('sponsor-logos/woo.png');

        // All shared / reusable DB records preserved
        $this->assertSame(1, DB::table('media_assets')->where('id', $mediaId)->count());
        $this->assertSame(1, DB::table('sponsor_logos')->where('normalized_name', 'woo')->count());
        $this->assertSame(1, DB::table('offers')->where('id', $globalOfferId)->count());
        $this->assertSame(1, DB::table('quests')->where('id', $globalQuestId)->count());
        $this->assertSame(1, DB::table('free_steals')->where('id', $stealId)->count());
        $this->assertSame(1, DB::table('event_managers')->where('id', $managerId)->count());
        $this->assertSame(1, DB::table('consent_logs')->where('id', $globalConsentId)->count());
    }

    public function test_discover_wordcamps_skips_events_completed_more_than_thirty_days_ago(): void
    {
        Carbon::setTestNow('2026-12-31 12:00:00');
        $scraper = \Mockery::mock(\App\Services\WordCampDiscoveryScraper::class);
        $scraper->shouldReceive('discoverUpcomingWordCamps')->once()->andReturn([
            ['title' => 'Old Camp', 'url' => 'https://old.wordcamp.org/2026/', 'location' => 'Goa', 'starts_on' => '2026-11-01', 'ends_on' => '2026-11-02'],
            ['title' => 'Upcoming Camp', 'url' => 'https://next.wordcamp.org/2027/', 'location' => 'Delhi', 'starts_on' => '2027-02-01', 'ends_on' => '2027-02-02'],
        ]);
        $this->app->instance(\App\Services\WordCampDiscoveryScraper::class, $scraper);

        (new \App\Jobs\DiscoverWordCampsJob)->handle();

        $this->assertNull(Event::where('source_site_url', 'https://old.wordcamp.org/2026')->first(), 'old expired event is never re-created');
        $this->assertNotNull(Event::where('source_site_url', 'https://next.wordcamp.org/2027')->first(), 'upcoming event is added as draft');
    }

    public function test_an_event_without_dates_is_never_erased(): void
    {
        Carbon::setTestNow('2030-01-01');
        $event = Event::withoutEvents(fn () => Event::create(['slug' => 'wc-undated', 'display_name' => 'Undated', 'source_site_url' => 'https://u.wordcamp.org/2026', 'status' => 'active', 'is_visible' => true]));
        $this->shareSomething($event, 'u');

        $this->assertFalse(PersonalDataErasure::due($event));
        PersonalDataErasure::run();
        $this->assertSame(1, DB::table('discovery_profiles')->where('event_id', $event->id)->count());
    }

    public function test_the_job_is_scheduled_nightly(): void
    {
        $this->artisan('schedule:list')->expectsOutputToContain('erase-expired-personal-data')->assertSuccessful();
    }

    public function test_free_steal_suggestions_and_sponsor_deal_forms_are_erased_too(): void
    {
        // The bug this guards: both hold a person's name and email (a sponsor form also a phone and IP
        // address) but were never in the erasure list, so they were kept for ever.
        \Illuminate\Support\Facades\Storage::fake('public');
        Carbon::setTestNow('2026-12-31 12:00:00');
        $old = $this->event('wc-old', '2026-11-25');
        $recent = $this->event('wc-recent', '2026-12-10');

        foreach ([$old, $recent] as $event) {
            DB::table('free_steal_suggestions')->insert(['event_id' => $event->id, 'name' => 'Tool', 'url' => 'https://tool.example', 'email' => 'me@example.com', 'created_at' => now(), 'updated_at' => now()]);
        }
        \Illuminate\Support\Facades\Storage::disk('public')->put('sponsor-deals/logos/kept.png', 'png');
        \Illuminate\Support\Facades\Storage::disk('public')->put('sponsor-deals/logos/gone.png', 'png');
        DB::table('media_assets')->insert(['disk' => 'public', 'path' => 'sponsor-deals/logos/kept.png', 'filename' => 'kept.png', 'mime_type' => 'image/png', 'size' => 3, 'created_at' => now(), 'updated_at' => now()]);
        foreach (['kept.png', 'gone.png'] as $logo) {
            DB::table('sponsor_deal_submissions')->insert(['event_id' => $old->id, 'sponsor_name' => 'S', 'title' => 'T', 'description' => 'D', 'url' => 'https://s.example', 'submitter_name' => 'Asha', 'submitter_email' => 'asha@example.com', 'submitter_phone' => '+91 98765 43210', 'ip_address' => '203.0.113.9', 'logo_path' => "sponsor-deals/logos/{$logo}", 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()]);
        }

        $removed = PersonalDataErasure::run();

        $this->assertSame(1, $removed['free_steal_suggestions']);
        $this->assertSame(2, $removed['sponsor_deal_submissions']);
        $this->assertSame(0, DB::table('free_steal_suggestions')->where('event_id', $old->id)->count());
        $this->assertSame(0, DB::table('free_steal_suggestions')->whereNull('event_id')->count(), 'nullOnDelete never leaves orphan suggestions');
        $this->assertSame(1, DB::table('free_steal_suggestions')->where('event_id', $recent->id)->count(), 'not before its time');
        $this->assertSame(0, DB::table('sponsor_deal_submissions')->count());
        \Illuminate\Support\Facades\Storage::disk('public')->assertMissing('sponsor-deals/logos/gone.png');
        \Illuminate\Support\Facades\Storage::disk('public')->assertExists('sponsor-deals/logos/kept.png'); // an approved deal still shows this logo
    }
}

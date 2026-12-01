<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Support\SocialKit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The short link on the Studio cards' QR codes (ShortLinkController): /q/{event id}/{post or role}
 * goes on to the event with the same utm_ tags the long link carried.
 */
class ShortLinkTest extends TestCase
{
    use RefreshDatabase;

    private function event(): Event
    {
        return Event::create([
            'slug' => 'wordcamp-delhi-2026', 'display_name' => 'WordCamp Delhi 2026', 'source_site_url' => 'https://delhi.wordcamp.org/2026',
            'status' => 'active', 'is_visible' => true, 'starts_on' => '2026-12-12', 'ends_on' => '2026-12-13',
        ]);
    }

    public function test_it_goes_on_to_the_event_with_the_cards_tags(): void
    {
        $event = $this->event();

        $this->get("/q/{$event->id}/save-the-date")->assertRedirect(
            route('event.home', $event).'?utm_source=campbuddy&utm_medium=social&utm_campaign=wordcamp-delhi-2026&utm_content=save-the-date'
        );
        $this->get("/q/{$event->id}/people-speaker")->assertRedirect(
            route('event.home', $event).'?utm_source=campbuddy&utm_medium=social&utm_campaign=wordcamp-delhi-2026&utm_content=people-speaker'
        );
    }

    public function test_only_a_known_event_and_a_plain_tag(): void
    {
        $event = $this->event();

        $this->get('/q/999999/save-the-date')->assertNotFound();
        $this->get("/q/{$event->id}/Save The Date")->assertNotFound();
        $this->get("/q/{$event->id}/".str_repeat('a', 49))->assertNotFound();
        $this->get('/q/abc/save-the-date')->assertNotFound();
    }

    public function test_the_studio_gets_the_short_base_and_keeps_the_long_one_for_the_app(): void
    {
        $event = $this->event();
        $data = SocialKit::data($event);

        $this->assertSame(url("/q/{$event->id}"), $data['event']['qrShort']);
        $this->assertStringContainsString('utm_campaign=wordcamp-delhi-2026', $data['event']['qr'], 'the native app still builds its own links from this');
        // ~29 modules: the short link of a long slug is still under 48 characters on campbuddy.club.
        $this->assertLessThanOrEqual(48, strlen('https://campbuddy.club/q/'.$event->id.'/people-media-partner'));
    }
}

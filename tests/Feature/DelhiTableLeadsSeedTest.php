<?php

namespace Tests\Feature;

use App\Models\AttendeeRoster;
use App\Models\ContributorTable;
use App\Models\Event;
use App\Support\RosterRoles;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The one-time seed of WordCamp Delhi 2026's Contributor Day tables and Table
 * Leads (database/migrations/2026_12_10_000100_seed_wordcamp_delhi_2026_table_leads.php):
 * it adds what is missing and never removes or overwrites what is there.
 */
class DelhiTableLeadsSeedTest extends TestCase
{
    use RefreshDatabase;

    private function runSeed(): void
    {
        (require database_path('migrations/2026_12_10_000100_seed_wordcamp_delhi_2026_table_leads.php'))->up();
    }

    private function delhi(): Event
    {
        return Event::create(['slug' => 'wordcamp-delhi-2026', 'display_name' => 'WordCamp Delhi 2026', 'source_site_url' => 'https://delhi.wordcamp.org/2026', 'status' => 'active', 'is_visible' => true]);
    }

    private function entry(Event $event, string $name): AttendeeRoster
    {
        return AttendeeRoster::create(['event_id' => $event->id, 'name' => $name, 'links' => [], 'content_hash' => hash('sha256', $name.microtime()), 'is_suppressed' => false]);
    }

    public function test_without_the_delhi_event_nothing_happens(): void
    {
        $this->runSeed();

        $this->assertSame(0, ContributorTable::count());
    }

    public function test_it_adds_the_five_tables_with_level_pointers_and_lead_photos(): void
    {
        $event = $this->delhi();
        $ankit = $this->entry($event, 'Ankit K Gupta');
        $this->entry($event, 'Anand Upadhyay');
        $this->entry($event, 'Anand Upadhyay');

        $this->runSeed();

        $tables = ContributorTable::where('event_id', $event->id)->orderBy('sort_order')->get();
        $this->assertSame(['Polyglots', 'Photography', 'Community: Community & Education', 'Themes & Plugins', 'Core: Core & Core AI'], $tables->map->teamName()->all());
        $this->assertSame(['manual'], $tables->pluck('source')->unique()->values()->all());
        $this->assertSame(['beginner', 'beginner', 'medium', 'medium', 'advanced'], $tables->pluck('level')->all());

        $poly = $tables[0];
        $this->assertCount(4, $poly->pointersList());
        $this->assertSame([[
            'name' => 'Ankit K Gupta',
            'roster_id' => $ankit->id,
            'avatar_url' => 'https://delhi.wordcamp.org/2026/files/2026/12/Ankit-Gupta-150x150.jpg',
        ]], $poly->leads);

        // On the list twice: no id is guessed, as when an organizer types the name.
        $this->assertArrayNotHasKey('roster_id', $tables[2]->leads[0]);

        $this->assertSame(['table_lead'], RosterRoles::forEvent($event)[$ankit->id]['roles']);

        $page = $this->get('/event/wordcamp-delhi-2026/contribute')->assertOk();
        $data = json_decode(str($page->getContent())->between('id="contribute-data">', '</script>')->toString(), true);
        $this->assertCount(5, $data['tables']);
        $this->assertSame('Beginner-friendly', $data['tables'][0]['level_label']);
        $this->assertSame(['Gajendra Singh'], $data['tables'][4]['leads']);
    }

    public function test_it_only_fills_in_existing_tables_and_running_twice_changes_nothing_more(): void
    {
        $event = $this->delhi();

        $poly = ContributorTable::create([
            'event_id' => $event->id, 'team' => 'polyglots', 'track' => 'Hall B', 'table_no' => '4', 'note' => 'Our own note',
            'leads' => [['name' => 'Ankit K Gupta'], ['name' => 'Riya Sen']], 'sort_order' => 1, 'source' => 'manual',
        ]);
        $photos = ContributorTable::create([
            'event_id' => $event->id, 'team' => 'photography', 'leads' => [['name' => 'Krishna Sagar']], 'sort_order' => 2, 'source' => 'site',
        ]);
        $design = ContributorTable::create(['event_id' => $event->id, 'team' => 'design', 'sort_order' => 3, 'source' => 'manual']);

        $this->runSeed();
        $this->runSeed();

        $this->assertSame(6, ContributorTable::where('event_id', $event->id)->count());

        $poly->refresh();
        $this->assertSame(['Hall B', '4', 'Our own note', 'beginner'], [$poly->track, $poly->table_no, $poly->note, $poly->level]);
        $this->assertCount(4, $poly->pointersList());
        $this->assertSame(['Ankit K Gupta', 'Riya Sen'], $poly->leadNames());
        $this->assertSame('https://delhi.wordcamp.org/2026/files/2026/12/Ankit-Gupta-150x150.jpg', $poly->leads[0]['avatar_url']);
        $this->assertArrayNotHasKey('avatar_url', $poly->leads[1]);

        // A table read from the site becomes "manual", so the daily read keeps the filled-in details.
        $photos->refresh();
        $this->assertSame(['manual', 'beginner'], [$photos->source, $photos->level]);
        $this->assertSame(['Krishna Sagar'], $photos->leadNames());

        // A team the Delhi page does not list is left as it was.
        $design->refresh();
        $this->assertNull($design->level);
        $this->assertNull($design->leads);

        // New tables go after the ones already there, in the site's order.
        $this->assertSame(['community', 'other', 'core'], ContributorTable::where('event_id', $event->id)->where('sort_order', '>', 3)->orderBy('sort_order')->pluck('team')->all());
    }
}

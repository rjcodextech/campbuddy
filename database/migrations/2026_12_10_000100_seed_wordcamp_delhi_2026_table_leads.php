<?php

use App\Models\AttendeeRoster;
use App\Models\ContributorTable;
use App\Models\Event;
use App\Support\ContributorTables;
use App\Support\RosterRoles;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;

/**
 * One-time data seed: the Contributor Day tables and Table Leads of WordCamp
 * Delhi 2026, as https://delhi.wordcamp.org/2026/table-leads/ listed them on
 * 10 Dec 2026 (5 tables, 1 lead each).
 *
 * It only fills in. It never removes anything:
 * - A team with no table yet gets one.
 * - A team that already has a table (typed in, or read from the site) keeps
 *   its row, place, title and note. An empty level, note or "What you can do"
 *   is filled, a missing lead is added, and a lead already there gets their
 *   photo if they had none.
 * - Every seeded table is saved as "manual", so the daily read of the site
 *   (FetchContributorTablesJob) never replaces it. Organizers edit it in Admin
 *   or Manager like any other table.
 * - A lead whose name is on the attendee list exactly once keeps that entry's
 *   id, so the list marks them Table Lead (the same rule as ContributorTables::fields).
 *
 * If there is no event with this slug, nothing happens. down() does nothing,
 * so organizers' later edits are never undone.
 */
return new class extends Migration
{
    private const EVENT_SLUG = 'wordcamp-delhi-2026';

    private const FILES = 'https://delhi.wordcamp.org/2026/files/2026/';

    /** In the site's order. Photos are the site's own 150 px files, not the i0.wp.com copies. */
    private const TABLES = [
        [
            'team' => 'polyglots',
            'title' => null,
            'level' => 'beginner',
            'note' => 'Brings WordPress, plugins and themes to people in their own language, including Hindi.',
            'pointers' => [
                'Translate strings into your language',
                'Review and approve suggestions',
                'Learn the style guide and glossary',
                'Join a local language team',
            ],
            'leads' => [['name' => 'Ankit K Gupta', 'photo' => '12/Ankit-Gupta-150x150.jpg']],
        ],
        [
            'team' => 'photography',
            'title' => null,
            'level' => 'beginner',
            'note' => 'Grows the free, openly licensed WordPress Photo Directory.',
            'pointers' => [
                'Submit your own photos',
                'Moderate new submissions',
                'Improve tags and alt text',
                'Learn the photo guidelines',
            ],
            'leads' => [['name' => 'Krishna Sagar', 'photo' => '08/Krishna-150x150.webp']],
        ],
        [
            'team' => 'community',
            'title' => 'Community & Education',
            'level' => 'medium',
            'note' => 'Supports the meetups and WordCamps that bring people together.',
            'pointers' => [
                'Learn how meetups and WordCamps run',
                'Review organiser handbook pages',
                'Share ideas for local events',
                'Help new meetup organisers',
            ],
            'leads' => [['name' => 'Anand Upadhyay', 'photo' => '12/Anand-150x150.jpg']],
        ],
        [
            'team' => 'other',
            'title' => 'Themes & Plugins',
            'level' => 'medium',
            'note' => 'Looks after the theme directory and the default Twenty-something themes.',
            'pointers' => [
                'Test themes and report issues',
                'Review theme submissions',
                'Improve theme guidelines',
                'Contribute to default themes',
            ],
            'leads' => [['name' => 'Abhay Kulkarni', 'photo' => '11/Abhay-150x150.webp']],
        ],
        [
            'team' => 'core',
            'title' => 'Core & Core AI',
            'level' => 'advanced',
            'note' => 'Builds and maintains the WordPress software itself.',
            'pointers' => [
                'Reproduce and triage Trac tickets',
                'Write or refresh patches',
                'Review pull requests',
                'Add unit and end-to-end tests',
            ],
            'leads' => [['name' => 'Gajendra Singh', 'photo' => '12/Gajendra-150x150.jpg']],
        ],
    ];

    public function up(): void
    {
        if (! Schema::hasTable('contributor_tables') || ! Schema::hasColumn('contributor_tables', 'source')) {
            return;
        }

        $event = Event::where('slug', self::EVENT_SLUG)->first();
        if (! $event) {
            return;
        }

        $hasLevel = Schema::hasColumn('contributor_tables', 'level');
        $hasPointers = Schema::hasColumn('contributor_tables', 'pointers');

        $onList = AttendeeRoster::where('event_id', $event->id)->where('is_suppressed', false)->get(['id', 'name'])
            ->groupBy(fn ($entry) => RosterRoles::nameKey($entry->name));

        $nextSort = (int) ContributorTable::where('event_id', $event->id)->max('sort_order');

        foreach (self::TABLES as $seed) {
            $key = $this->teamKey($seed['team'], $seed['title']);
            $table = ContributorTable::where('event_id', $event->id)->orderBy('sort_order')->orderBy('id')->get()
                ->first(fn (ContributorTable $row) => $this->teamKey($row->team, $row->title) === $key);

            $values = [
                'title' => $table?->title ?: $seed['title'],
                'note' => $table?->note ?: $seed['note'],
                'leads' => $this->mergeLeads(is_array($table?->leads) ? $table->leads : [], $seed['leads'], $onList),
                'source' => 'manual',
            ];
            if ($hasLevel) {
                $values['level'] = $table?->level ?: $seed['level'];
            }
            if ($hasPointers) {
                $values['pointers'] = $table && $table->pointersList() !== [] ? $table->pointers : $seed['pointers'];
            }

            if ($table) {
                $table->update($values);
            } else {
                ContributorTable::create(['event_id' => $event->id, 'team' => $seed['team'], 'sort_order' => ++$nextSort] + $values);
            }
        }

        // The Contribute tab, the Table Lead badges and the app's data version follow.
        ContributorTables::changed($event);
    }

    public function down(): void
    {
        // One-time seed: nothing to undo. Organizers edit or remove these tables in Admin or Manager.
    }

    /** The same team identity FetchContributorTablesJob uses: the team, and for "other" its title too. */
    private function teamKey(string $team, ?string $title): string
    {
        return $team.'|'.($team === 'other' ? mb_strtolower(trim((string) $title)) : '');
    }

    /**
     * The table's leads with the seeded ones added: a lead already there (same
     * name or attendee-list entry) keeps everything and only gains a missing
     * photo or list id.
     *
     * @param  list<array<string, mixed>>  $current
     * @param  list<array{name: string, photo: string}>  $seeded
     * @return list<array<string, mixed>>
     */
    private function mergeLeads(array $current, array $seeded, Collection $onList): array
    {
        $leads = array_values(array_filter($current, fn ($lead) => is_array($lead) && trim((string) ($lead['name'] ?? '')) !== ''));

        foreach ($seeded as $seed) {
            $nameKey = RosterRoles::nameKey($seed['name']);
            $matches = $onList->get($nameKey);
            $rosterId = $matches && $matches->count() === 1 ? (int) $matches->first()->id : null;
            $avatar = self::FILES.$seed['photo'];

            $at = null;
            foreach ($leads as $i => $lead) {
                if (RosterRoles::nameKey((string) $lead['name']) === $nameKey || ($rosterId && (int) ($lead['roster_id'] ?? 0) === $rosterId)) {
                    $at = $i;
                    break;
                }
            }

            if ($at === null) {
                if (count($leads) < 8) {
                    $leads[] = array_filter(['name' => $seed['name'], 'roster_id' => $rosterId, 'avatar_url' => $avatar]);
                }

                continue;
            }

            if (empty($leads[$at]['avatar_url'])) {
                $leads[$at]['avatar_url'] = $avatar;
            }
            if (empty($leads[$at]['roster_id']) && $rosterId) {
                $leads[$at]['roster_id'] = $rosterId;
            }
        }

        return $leads;
    }
};

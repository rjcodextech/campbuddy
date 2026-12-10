<?php

use App\Models\AttendeeRoster;
use App\Models\ContributorTable;
use App\Models\Event;
use App\Support\ContributorTables;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * One-time seed of Contributor Day tables, pointers, and table leads for
 * WordCamp Delhi 2026 from https://delhi.wordcamp.org/2026/table-leads/.
 */
return new class extends Migration
{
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
            'lead_name' => 'Ankit K Gupta',
            'search' => 'Ankit%Gupta',
            'avatar_url' => 'https://delhi.wordcamp.org/2026/files/2026/12/Ankit-Gupta.jpg',
            'sort_order' => 1,
        ],
        [
            'team' => 'photography',
            'title' => 'Photos',
            'level' => 'beginner',
            'note' => 'Grows the free, openly licensed WordPress Photo Directory.',
            'pointers' => [
                'Submit your own photos',
                'Moderate new submissions',
                'Improve tags and alt text',
                'Learn the photo guidelines',
            ],
            'lead_name' => 'Krishna Sagar',
            'search' => 'Krishna Sagar',
            'avatar_url' => 'https://delhi.wordcamp.org/2026/files/2026/08/Krishna.webp',
            'sort_order' => 2,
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
            'lead_name' => 'Anand Upadhyay',
            'search' => 'Anand Upadhyay',
            'avatar_url' => 'https://delhi.wordcamp.org/2026/files/2026/12/Anand.jpg',
            'sort_order' => 3,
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
            'lead_name' => 'Abhay Kulkarni',
            'search' => 'Abhay Kulkarni',
            'avatar_url' => 'https://delhi.wordcamp.org/2026/files/2026/11/Abhay.webp',
            'designation' => 'AI, Automation & Web Specialist',
            'url' => 'https://delhi.wordcamp.org/2026/speaker/abhay-kulkarni/',
            'sort_order' => 4,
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
            'lead_name' => 'Gajendra Singh',
            'search' => 'Gajendra Singh',
            'avatar_url' => 'https://delhi.wordcamp.org/2026/files/2026/12/Gajendra.jpg',
            'sort_order' => 5,
        ],
    ];

    public function up(): void
    {
        if (! Schema::hasTable('contributor_tables')) {
            return;
        }

        $event = Event::where('slug', 'wordcamp-delhi-2026')->first();
        if (! $event) {
            return;
        }

        $hasLevel = Schema::hasColumn('contributor_tables', 'level');
        $hasPointers = Schema::hasColumn('contributor_tables', 'pointers');
        $hasSource = Schema::hasColumn('contributor_tables', 'source');

        foreach (self::TABLES as $data) {
            $roster = AttendeeRoster::where('event_id', $event->id)
                ->where('is_suppressed', false)
                ->where('name', 'like', '%'.$data['search'].'%')
                ->first();

            $lead = array_filter([
                'name' => $data['lead_name'],
                'roster_id' => $roster?->id,
                'avatar_url' => $data['avatar_url'],
                'designation' => $data['designation'] ?? null,
                'url' => $data['url'] ?? null,
            ], fn ($v) => $v !== null);

            $values = [
                'leads' => [$lead],
                'note' => $data['note'],
                'sort_order' => $data['sort_order'],
                ...($hasLevel ? ['level' => $data['level']] : []),
                ...($hasPointers ? ['pointers' => $data['pointers']] : []),
                ...($hasSource ? ['source' => 'manual'] : []),
            ];

            ContributorTable::updateOrCreate(
                [
                    'event_id' => $event->id,
                    'team' => $data['team'],
                    'title' => $data['title'],
                ],
                $values
            );
        }

        ContributorTables::changed($event);
    }

    public function down(): void
    {
        if (! Schema::hasTable('contributor_tables')) {
            return;
        }

        $event = Event::where('slug', 'wordcamp-delhi-2026')->first();
        if (! $event) {
            return;
        }

        foreach (self::TABLES as $data) {
            ContributorTable::where('event_id', $event->id)
                ->where('team', $data['team'])
                ->where('title', $data['title'])
                ->delete();
        }

        ContributorTables::changed($event);
    }
};

<?php

namespace App\Support;

use App\Http\Controllers\Api\RosterController as RosterApi;
use App\Models\AttendeeRoster;
use App\Models\ContributorTable;
use App\Models\Event;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

/**
 * Adding, changing and removing Contributor Day tables — the same for the
 * admin and an event's managers (Admin\ and Manager\ContributorTableController).
 */
class ContributorTables
{
    /** @return array<string, mixed> */
    public static function rules(): array
    {
        return [
            'team' => ['required', 'string', Rule::in(array_keys(config('contributor_teams')))],
            'title' => ['nullable', 'string', 'max:80', 'required_if:team,other'],
            'track' => ['nullable', 'string', 'max:80'],
            'floor' => ['nullable', 'string', 'max:40'],
            'table_no' => ['nullable', 'string', 'max:20'],
            'leads' => ['nullable', 'string', 'max:500'],
            'has_lead_items' => ['nullable', 'boolean'],
            'lead_items' => ['nullable', 'array', 'max:8'],
            'lead_items.*.name' => ['nullable', 'string', 'max:80'],
            'lead_items.*.avatar_url' => ['nullable', 'url:http,https', 'max:500'],
            'lead_items.*.designation' => ['nullable', 'string', 'max:120'],
            'lead_items.*.bio' => ['nullable', 'string', 'max:400'],
            'lead_items.*.url' => ['nullable', 'url:http,https', 'max:500'],
            'lead_items.*.second_table_id' => ['nullable', 'integer', 'min:1'],
            'note' => ['nullable', 'string', 'max:300'],
            'level' => ['nullable', 'string', Rule::in(array_keys(ContributorTable::LEVELS))],
            'pointers' => ['nullable', 'string', 'max:1500'],
            'pointer_items' => ['nullable', 'array', 'max:12'],
            'pointer_items.*' => ['nullable', 'string', 'max:160'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    /**
     * The form's fields as stored. Leads can be submitted either as structured
     * `lead_items` (name + photo/designation/bio/url) or comma-separated `leads`
     * (the API / native form / simple input). A name on the attendee list once
     * keeps that entry's id, and existing rich lead metadata is preserved when
     * saving via the plain `leads` string.
     *
     * @param  array<string, mixed>  $input  validated
     * @return array<string, mixed>
     */
    public static function fields(Event $event, array $input, ?ContributorTable $existing = null): array
    {
        $onList = AttendeeRoster::where('event_id', $event->id)->where('is_suppressed', false)->get(['id', 'name'])
            ->groupBy(fn ($entry) => RosterRoles::nameKey($entry->name));

        $knownMeta = self::knownLeadMetadata($event, $existing);

        if (! empty($input['has_lead_items'])) {
            $leads = self::buildLeadsFromItems($input['lead_items'] ?? [], $onList, $knownMeta);
        } else {
            $leads = self::buildLeadsFromText((string) ($input['leads'] ?? ''), $onList, $knownMeta);
        }

        $pointers = self::parsePointers($input);

        return [
            'team' => $input['team'],
            'title' => $input['title'] ?? null,
            'track' => $input['track'] ?? null,
            'floor' => $input['floor'] ?? null,
            'table_no' => $input['table_no'] ?? null,
            'leads' => $leads,
            'note' => $input['note'] ?? null,
            ...(self::hasColumn('level') ? ['level' => ($input['level'] ?? '') !== '' ? $input['level'] : null] : []),
            ...(self::hasColumn('pointers') ? ['pointers' => $pointers !== [] ? $pointers : null] : []),
            'sort_order' => (int) ($input['sort_order'] ?? 0),
            // Saved by a person: kept as theirs, never replaced by the daily read of the site (FetchContributorTablesJob).
            ...(self::hasSource() ? ['source' => 'manual'] : []),
        ];
    }

    /**
     * When a lead item picks a second table ("1 person can lead 2 tables"),
     * copy/update that lead onto the chosen second table so organizers don't
     * have to re-type their details twice.
     *
     * @param  array<string, mixed>  $input  validated
     */
    public static function syncSecondTables(Event $event, ContributorTable $primaryTable, array $input): void
    {
        if (empty($input['has_lead_items']) || empty($input['lead_items']) || ! is_array($input['lead_items'])) {
            return;
        }

        $primaryByKey = [];
        foreach ($primaryTable->leads ?? [] as $lead) {
            if (! empty($lead['name'])) {
                $primaryByKey[RosterRoles::nameKey($lead['name'])] = $lead;
            }
        }

        foreach ($input['lead_items'] as $item) {
            if (! is_array($item)) {
                continue;
            }
            $name = self::cleanName((string) ($item['name'] ?? ''));
            $secondId = isset($item['second_table_id']) ? (int) $item['second_table_id'] : 0;
            if ($name === '' || $secondId <= 0 || $secondId === $primaryTable->id) {
                continue;
            }

            $key = RosterRoles::nameKey($name);
            $leadEntry = $primaryByKey[$key] ?? null;
            if (! $leadEntry) {
                continue;
            }

            $secondTable = ContributorTable::where('event_id', $event->id)->find($secondId);
            if (! $secondTable) {
                continue;
            }

            $existingLeads = is_array($secondTable->leads) ? $secondTable->leads : [];
            $replaced = false;
            foreach ($existingLeads as $idx => $existingLead) {
                $existingKey = RosterRoles::nameKey((string) ($existingLead['name'] ?? ''));
                $sameRoster = ! empty($leadEntry['roster_id']) && ! empty($existingLead['roster_id']) && (int) $leadEntry['roster_id'] === (int) $existingLead['roster_id'];
                if ($sameRoster || ($existingKey !== '' && $existingKey === $key)) {
                    $existingLeads[$idx] = array_merge($existingLead, $leadEntry);
                    $replaced = true;
                    break;
                }
            }

            if (! $replaced && count($existingLeads) < 8) {
                $existingLeads[] = $leadEntry;
            }

            $update = ['leads' => array_values($existingLeads)];
            if (self::hasSource()) {
                $update['source'] = 'manual';
            }
            $secondTable->update($update);
        }
    }

    /**
     * Deduplicated leads across all tables of an event, with the tables each
     * person leads — powers the "Copy existing lead" and "1 person leads 2 tables"
     * UI in Admin/Manager.
     *
     * @return list<array<string, mixed>>
     */
    public static function eventLeads(Event $event): array
    {
        $byKey = [];
        foreach (ContributorTable::forEvent($event) as $table) {
            foreach ($table->leads ?? [] as $lead) {
                $name = self::cleanName((string) ($lead['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $key = ContributorTable::leadIdentityKey(isset($lead['roster_id']) ? (int) $lead['roster_id'] : null, $name);
                if (! isset($byKey[$key])) {
                    $byKey[$key] = [
                        'name' => $name,
                        'roster_id' => $lead['roster_id'] ?? null,
                        'avatar_url' => $lead['avatar_url'] ?? null,
                        'designation' => $lead['designation'] ?? null,
                        'bio' => $lead['bio'] ?? null,
                        'url' => $lead['url'] ?? null,
                        'table_ids' => [],
                        'table_names' => [],
                    ];
                } else {
                    foreach (['avatar_url', 'designation', 'bio', 'url'] as $field) {
                        if (empty($byKey[$key][$field]) && ! empty($lead[$field])) {
                            $byKey[$key][$field] = $lead[$field];
                        }
                    }
                }
                if (! in_array($table->id, $byKey[$key]['table_ids'], true)) {
                    $byKey[$key]['table_ids'][] = $table->id;
                    $byKey[$key]['table_names'][] = $table->teamName();
                }
            }
        }

        return array_values($byKey);
    }

    /** @return list<array<string, mixed>> */
    private static function buildLeadsFromText(string $raw, $onList, array $knownMeta): array
    {
        $names = array_values(array_unique(array_filter(array_map(
            fn ($name) => self::cleanName($name),
            explode(',', $raw)
        ))));

        $leads = [];
        foreach (array_slice($names, 0, 8) as $name) {
            $leads[] = self::assembleLead($name, [], $onList, $knownMeta, preserveEmpty: false);
        }

        return $leads;
    }

    /** @return list<array<string, mixed>> */
    private static function buildLeadsFromItems(array $items, $onList, array $knownMeta): array
    {
        $leads = [];
        $seen = [];
        foreach ($items as $item) {
            if (! is_array($item)) {
                continue;
            }
            $name = self::cleanName((string) ($item['name'] ?? ''));
            if ($name === '') {
                continue;
            }
            $key = RosterRoles::nameKey($name);
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $leads[] = self::assembleLead($name, $item, $onList, $knownMeta, preserveEmpty: true);
            if (count($leads) >= 8) {
                break;
            }
        }

        return $leads;
    }

    /** @return array<string, mixed> */
    private static function assembleLead(string $name, array $overrides, $onList, array $knownMeta, bool $preserveEmpty): array
    {
        $key = RosterRoles::nameKey($name);
        $matches = $onList->get($key);

        $lead = $matches && $matches->count() === 1
            ? ['name' => $matches->first()->name, 'roster_id' => $matches->first()->id]
            : ['name' => mb_substr($name, 0, 80)];

        $existing = $knownMeta[$key] ?? [];
        foreach (['avatar_url', 'designation', 'bio', 'url'] as $field) {
            if ($preserveEmpty) {
                $val = trim((string) ($overrides[$field] ?? ''));
            } else {
                $val = trim((string) ($existing[$field] ?? ''));
            }
            if ($val !== '') {
                $lead[$field] = $val;
            }
        }

        if (! empty($existing['links']) && is_array($existing['links'])) {
            $lead['links'] = $existing['links'];
        }

        return $lead;
    }

    /** @return array<string, array<string, mixed>> */
    private static function knownLeadMetadata(Event $event, ?ContributorTable $existing): array
    {
        $meta = [];
        $collect = function (?ContributorTable $table) use (&$meta): void {
            if (! $table) {
                return;
            }
            foreach ($table->leads ?? [] as $lead) {
                $name = self::cleanName((string) ($lead['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $key = RosterRoles::nameKey($name);
                foreach (['avatar_url', 'designation', 'bio', 'url', 'links'] as $field) {
                    if (! empty($lead[$field]) && empty($meta[$key][$field])) {
                        $meta[$key][$field] = $lead[$field];
                    }
                }
            }
        };

        // Current table's own leads take priority over other tables' copies.
        $collect($existing);
        foreach (ContributorTable::forEvent($event) as $table) {
            if (! $existing || $table->id !== $existing->id) {
                $collect($table);
            }
        }

        return $meta;
    }

    /** @return list<string> */
    private static function parsePointers(array $input): array
    {
        if (isset($input['pointer_items']) && is_array($input['pointer_items'])) {
            $raw = $input['pointer_items'];
        } else {
            $raw = preg_split('/\r\n|\r|\n/', (string) ($input['pointers'] ?? '')) ?: [];
        }

        $clean = [];
        foreach ($raw as $line) {
            $text = trim((string) $line);
            $text = preg_replace('/^[\-\*•]+\s+/u', '', $text) ?? $text;
            $text = trim((string) preg_replace('/\s+/u', ' ', $text));
            if ($text !== '') {
                $clean[] = mb_substr($text, 0, 160);
            }
        }

        return array_slice(array_values(array_unique($clean)), 0, 12);
    }

    private static function cleanName(string $name): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', $name));
    }

    private static ?bool $hasSource = null;

    /** @var array<string, bool> */
    private static array $columns = [];

    private static function hasSource(): bool
    {
        return self::$hasSource ??= self::hasColumn('source');
    }

    private static function hasColumn(string $column): bool
    {
        return self::$columns[$column] ??= Schema::hasColumn('contributor_tables', $column);
    }

    /** After any change: the Contribute tab and the Table Lead badges follow. */
    public static function changed(Event $event): void
    {
        DataVersion::forget($event->id);
        RosterRoles::forget($event);
        RosterApi::forget($event);
    }

    /** "Polyglots (Floor 2 · Table 5)" — for the activity log. */
    public static function describe(ContributorTable $table): string
    {
        return $table->teamName().($table->place() !== '' ? ' ('.$table->place().')' : '');
    }
}

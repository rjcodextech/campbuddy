<?php

namespace App\Models;

use App\Support\RosterRoles;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Throwable;

/**
 * One Contributor Day table: its team (config/contributor_teams.php), where
 * it is, and who leads it. `leads` is a list of {name, roster_id?} — a lead
 * picked from the attendee list keeps that entry's id, so the list can show
 * them as a Table Lead.
 */
class ContributorTable extends Model
{
    public const LEVELS = [
        'beginner' => 'Beginner-friendly',
        'medium' => 'Some know-how',
        'advanced' => 'Advanced',
    ];

    protected $fillable = ['event_id', 'team', 'title', 'track', 'floor', 'table_no', 'leads', 'note', 'level', 'pointers', 'sort_order', 'source'];

    protected $casts = [
        'leads' => 'array',
        'pointers' => 'array',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** "Polyglots", or the table's own title for "Other". */
    public function teamName(): string
    {
        $name = config('contributor_teams')[$this->team] ?? $this->team;

        return $this->team === 'other' && $this->title ? $this->title : ($this->title ? "{$name}: {$this->title}" : $name);
    }

    /** "Floor 2 · Hall B · Table 5" — whatever is filled in. */
    public function place(): string
    {
        $floor = $this->floor ? (stripos($this->floor, 'floor') !== false ? $this->floor : 'Floor '.$this->floor) : null;

        return implode(' · ', array_filter([
            $floor,
            $this->track,
            $this->table_no ? 'Table '.$this->table_no : null,
        ]));
    }

    /** "Beginner-friendly", "Some know-how", or "Advanced", if set. */
    public function levelLabel(): ?string
    {
        return self::LEVELS[$this->level ?? ''] ?? null;
    }

    /** @return list<string> */
    public function pointersList(): array
    {
        return array_values(array_filter(array_map(
            fn ($item) => trim((string) $item),
            is_array($this->pointers) ? $this->pointers : []
        ), fn ($item) => $item !== ''));
    }

    /** @return list<string> */
    public function leadNames(): array
    {
        return array_values(array_filter(array_map(fn ($lead) => $lead['name'] ?? null, $this->leads ?? [])));
    }

    /** @return list<array<string, mixed>> */
    public function leadDetails(): array
    {
        $rosterIds = array_values(array_filter(array_map(fn ($lead) => $lead['roster_id'] ?? null, $this->leads ?? [])));
        $rosterEntries = $rosterIds !== []
            ? AttendeeRoster::where('event_id', $this->event_id)->whereIn('id', $rosterIds)->get()->keyBy('id')
            : collect();

        $details = [];
        foreach ($this->leads ?? [] as $lead) {
            $name = $lead['name'] ?? null;
            if (! $name) {
                continue;
            }
            $roster = isset($lead['roster_id']) ? $rosterEntries->get($lead['roster_id']) : null;
            if (! $roster) {
                $roster = AttendeeRoster::where('event_id', $this->event_id)->where('name', $name)->first();
            }

            $details[] = [
                'name' => $name,
                'avatar' => $lead['avatar_url'] ?? $roster?->photo() ?? null,
                'designation' => $lead['designation'] ?? null,
                'bio' => $lead['bio'] ?? null,
                'url' => $lead['url'] ?? null,
                'links' => $lead['links'] ?? $roster?->links ?? [],
                'roster_id' => $lead['roster_id'] ?? $roster?->id,
            ];
        }

        return $details;
    }

    /**
     * What the attendee app's Contribute tab shows.
     *
     * @return array<string, mixed>
     */
    public function publicData(): array
    {
        return [
            'team' => $this->team,
            'name' => $this->teamName(),
            'place' => $this->place(),
            'level' => $this->level,
            'level_label' => $this->levelLabel(),
            'leads' => $this->leadNames(),
            'lead_details' => $this->leadDetails(),
            'pointers' => $this->pointersList(),
            'note' => $this->note,
        ];
    }

    /**
     * All tables for an event, annotating each lead with any other tables they
     * also lead (when 1 person leads 2+ tables).
     *
     * @return list<array<string, mixed>>
     */
    public static function publicList(Event $event): array
    {
        $items = collect(self::forEvent($event))->map(fn (self $table) => [
            'id' => $table->id,
            'data' => $table->publicData(),
        ])->values()->all();

        $tablesByLead = [];
        foreach ($items as $item) {
            $tableName = $item['data']['name'];
            foreach ($item['data']['lead_details'] as $lead) {
                $key = self::leadIdentityKey($lead['roster_id'] ?? null, $lead['name']);
                $tablesByLead[$key][$item['id']] = $tableName;
            }
        }

        return array_map(function (array $item) use ($tablesByLead) {
            $data = $item['data'];
            $tableId = $item['id'];
            $data['lead_details'] = array_map(function (array $lead) use ($tablesByLead, $tableId) {
                $key = self::leadIdentityKey($lead['roster_id'] ?? null, $lead['name']);
                $others = [];
                foreach ($tablesByLead[$key] ?? [] as $otherId => $otherName) {
                    if ($otherId !== $tableId && $otherName !== '') {
                        $others[] = $otherName;
                    }
                }
                if ($others !== []) {
                    $lead['also_leads'] = array_values(array_unique($others));
                }

                return $lead;
            }, $data['lead_details']);

            return $data;
        }, $items);
    }

    public static function leadIdentityKey(?int $rosterId, string $name): string
    {
        return $rosterId ? 'id:'.$rosterId : 'name:'.RosterRoles::nameKey($name);
    }

    /** @return iterable<int, self> this event's tables, in order — none before the migration has run */
    public static function forEvent(Event $event): iterable
    {
        try {
            return self::where('event_id', $event->id)->orderBy('sort_order')->orderBy('id')->get();
        } catch (Throwable) {
            return collect();
        }
    }

    /**
     * Leads of this event's tables as RosterRoles needs them: attendee-list
     * ids of leads picked from the list, and names of leads typed in.
     *
     * @return array{ids: list<int>, names: list<string>}
     */
    public static function leadsOf(Event $event): array
    {
        $ids = [];
        $names = [];
        foreach (self::forEvent($event) as $table) {
            foreach ($table->leads ?? [] as $lead) {
                if (! empty($lead['roster_id'])) {
                    $ids[] = (int) $lead['roster_id'];
                } elseif (! empty($lead['name'])) {
                    $names[] = $lead['name'];
                }
            }
        }

        return ['ids' => array_values(array_unique($ids)), 'names' => array_values(array_unique($names))];
    }
}

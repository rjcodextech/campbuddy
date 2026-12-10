{{--
    Contributor Day tables (App\Support\ContributorTables) — the same page for
    the admin and an event's managers; only the routes differ.

      @include('partials.contributor-tables', ['event' => $event, 'tables' => $tables, 'names' => $names,
          'eventLeads' => $eventLeads, 'storeUrl' => …, 'updateUrl' => fn ($table) => …, 'destroyUrl' => fn ($table) => …])
--}}
@php
    $teams = config('contributor_teams');
    $eventLeads = $eventLeads ?? [];
    $allTableOptions = collect($tables)->map(fn ($t) => [
        'id' => $t->id,
        'label' => $t->teamName().($t->place() !== '' ? ' · '.$t->place() : ''),
    ])->values()->all();
@endphp

<div class="max-w-5xl space-y-6">
    <x-alert type="info">
        Tell attendees where each Contributor Day table is, what people can do there, and who leads it. It shows on the
        <strong>Contribute</strong> tab of the app, next to that team. One person can lead up to 2 tables (pick their
        second table on any lead card, or copy an existing lead's details in one click), and names on the attendee list
        get the <strong>Table Lead</strong> badge.
    </x-alert>

    <datalist id="roster-names">
        @foreach ($names as $name)
            <option value="{{ $name }}"></option>
        @endforeach
    </datalist>

    @if (count($eventLeads))
        <x-card title="Table leads at this event" description="Who is leading which table. One person can lead 2 tables — they share the same profile details across both.">
            <div class="flex flex-wrap gap-2">
                @foreach ($eventLeads as $leadSummary)
                    <div class="inline-flex items-center gap-2 rounded-lg border border-line bg-paper/60 px-3 py-1.5 text-xs">
                        @if (! empty($leadSummary['avatar_url']))
                            <img src="{{ $leadSummary['avatar_url'] }}" alt="" class="h-5 w-5 rounded-full object-cover">
                        @endif
                        <span class="font-semibold text-ink">{{ $leadSummary['name'] }}</span>
                        <span class="text-muted">{{ implode(' & ', $leadSummary['table_names']) }}</span>
                        @if (count($leadSummary['table_names']) >= 2)
                            <span class="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">{{ count($leadSummary['table_names']) }} tables</span>
                        @endif
                    </div>
                @endforeach
            </div>
        </x-card>
    @endif

    @forelse ($tables as $table)
        <form method="POST" action="{{ $updateUrl($table) }}">
            @csrf
            @method('PUT')
            <x-card :title="$table->teamName()" :description="($table->place() !== '' ? $table->place() : 'Place not set yet').($table->levelLabel() ? ' · '.$table->levelLabel() : '').(($table->source ?? 'manual') === 'site' ? ' · From the WordCamp site (saving it here keeps your version)' : '')">
                @include('partials.contributor-table-fields', [
                    'table' => $table,
                    'teams' => $teams,
                    'prefix' => 'table-'.$table->id,
                    'allTableOptions' => $allTableOptions,
                    'eventLeads' => $eventLeads,
                ])

                <x-slot:footer>
                    <x-button variant="secondary" size="sm">Save</x-button>
                </x-slot:footer>
            </x-card>
        </form>
        <div class="-mt-4 flex justify-end">
            <x-action-form :action="$destroyUrl($table)" method="DELETE" variant="danger-outline" size="sm" icon="trash"
                           :confirm="'Remove the '.$table->teamName().' table?'">Remove table</x-action-form>
        </div>
    @empty
        <x-card>
            <div class="py-6 text-center">
                <x-icon name="inbox" class="mx-auto h-8 w-8 text-muted/50" />
                <p class="mt-2 text-sm font-medium">No tables yet</p>
                <p class="mx-auto mt-1 max-w-sm text-sm text-muted">Until you add one, the Contribute tab shows the teams without places or leads.</p>
            </div>
        </x-card>
    @endforelse

    <form method="POST" action="{{ $storeUrl }}">
        @csrf
        <x-card title="Add a table" description="One per team table. Everything except the team is optional.">
            @include('partials.contributor-table-fields', [
                'table' => null,
                'teams' => $teams,
                'prefix' => 'new-table',
                'allTableOptions' => $allTableOptions,
                'eventLeads' => $eventLeads,
            ])

            <x-slot:footer>
                <x-button icon="plus">Add table</x-button>
            </x-slot:footer>
        </x-card>
    </form>
</div>

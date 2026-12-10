{{-- The fields of one Contributor Day table (partials/contributor-tables.blade.php). --}}
@php
    $levels = \App\Models\ContributorTable::LEVELS;
    $allTableOptions = $allTableOptions ?? [];
    $eventLeads = $eventLeads ?? [];
    $otherTables = array_values(array_filter($allTableOptions, fn ($opt) => ! $table || $opt['id'] !== $table->id));
    $initialLeads = collect($table?->leads ?? [])->map(function ($lead) use ($table, $eventLeads) {
        $name = (string) ($lead['name'] ?? '');
        $nameKey = \App\Support\RosterRoles::nameKey($name);
        $otherTableNames = [];
        $secondTableId = '';
        foreach ($eventLeads as $el) {
            if (\App\Support\RosterRoles::nameKey((string) $el['name']) === $nameKey) {
                foreach ($el['table_ids'] as $idx => $tid) {
                    if (! $table || $tid !== $table->id) {
                        $otherTableNames[] = $el['table_names'][$idx] ?? '';
                        if ($secondTableId === '') {
                            $secondTableId = (string) $tid;
                        }
                    }
                }
            }
        }
        $hasExtra = filled($lead['avatar_url'] ?? null) || filled($lead['designation'] ?? null) || filled($lead['bio'] ?? null) || filled($lead['url'] ?? null);

        return [
            'name' => $name,
            'designation' => (string) ($lead['designation'] ?? ''),
            'avatar_url' => (string) ($lead['avatar_url'] ?? ''),
            'url' => (string) ($lead['url'] ?? ''),
            'bio' => (string) ($lead['bio'] ?? ''),
            'second_table_id' => $secondTableId,
            'other_tables' => array_values(array_filter($otherTableNames)),
            'show_more' => $hasExtra,
        ];
    })->values()->all();
    if (! $table && $initialLeads === []) {
        $initialLeads = [['name' => '', 'designation' => '', 'avatar_url' => '', 'url' => '', 'bio' => '', 'second_table_id' => '', 'other_tables' => [], 'show_more' => false]];
    }
    $pointersText = $table ? implode("\n", $table->pointersList()) : '';
@endphp

<div class="space-y-4">
    <div class="grid gap-4 md:grid-cols-3">
        <div>
            <label for="{{ $prefix }}-team" class="cb-label">Team</label>
            <select id="{{ $prefix }}-team" name="team" class="cb-input" required>
                @foreach ($teams as $key => $label)
                    <option value="{{ $key }}" @selected(($table?->team ?? 'core') === $key)>{{ $label }}</option>
                @endforeach
            </select>
        </div>
        <div>
            <label for="{{ $prefix }}-title" class="cb-label">Title <span class="font-normal text-muted">(needed for "Other")</span></label>
            <input id="{{ $prefix }}-title" name="title" type="text" maxlength="80" value="{{ $table?->title }}" placeholder="e.g. Hindi translations" class="cb-input">
        </div>
        <div>
            <label for="{{ $prefix }}-level" class="cb-label">Level</label>
            <select id="{{ $prefix }}-level" name="level" class="cb-input">
                <option value="">Not specified</option>
                @foreach ($levels as $key => $label)
                    <option value="{{ $key }}" @selected($table?->level === $key)>{{ $label }}</option>
                @endforeach
            </select>
        </div>
        <div>
            <label for="{{ $prefix }}-track" class="cb-label">Track / room</label>
            <input id="{{ $prefix }}-track" name="track" type="text" maxlength="80" value="{{ $table?->track }}" placeholder="e.g. Hall B" class="cb-input">
        </div>
        <div>
            <label for="{{ $prefix }}-floor" class="cb-label">Floor</label>
            <input id="{{ $prefix }}-floor" name="floor" type="text" maxlength="40" value="{{ $table?->floor }}" placeholder="e.g. 2" class="cb-input">
        </div>
        <div class="grid grid-cols-2 gap-3">
            <div>
                <label for="{{ $prefix }}-table-no" class="cb-label">Table no.</label>
                <input id="{{ $prefix }}-table-no" name="table_no" type="text" maxlength="20" value="{{ $table?->table_no }}" placeholder="e.g. 5" class="cb-input">
            </div>
            <div>
                <label for="{{ $prefix }}-order" class="cb-label">Order</label>
                <input id="{{ $prefix }}-order" name="sort_order" type="number" min="0" max="9999" value="{{ $table?->sort_order ?? 0 }}" class="cb-input">
            </div>
        </div>
        <div class="md:col-span-3">
            <label for="{{ $prefix }}-note" class="cb-label">Short description / note</label>
            <input id="{{ $prefix }}-note" name="note" type="text" maxlength="300" value="{{ $table?->note }}" placeholder="e.g. Brings WordPress, plugins and themes to people in their own language" class="cb-input">
        </div>
        <div class="md:col-span-3">
            <label for="{{ $prefix }}-pointers" class="cb-label">What you can do (pointers)</label>
            <textarea id="{{ $prefix }}-pointers" name="pointers" rows="3" maxlength="1500"
                      placeholder="One bullet per line, e.g.&#10;Translate strings into your language&#10;Review and approve suggestions&#10;Learn the style guide and glossary"
                      class="cb-input">{{ $pointersText }}</textarea>
            <p class="mt-1 text-xs text-muted">One pointer per line (up to 12). Shown as bullet points on Contribute.</p>
        </div>
    </div>

    <div class="rounded-lg border border-line bg-paper/50 p-4"
         x-data="{
            items: @js($initialLeads),
            known: @js($eventLeads),
            add() {
                if (this.items.length < 8) {
                    this.items.push({ name: '', designation: '', avatar_url: '', url: '', bio: '', second_table_id: '', other_tables: [], show_more: false });
                }
            },
            remove(i) {
                this.items.splice(i, 1);
            },
            pickExisting(i, idx) {
                if (idx === '') return;
                const src = this.known[Number(idx)];
                if (!src) return;
                this.items[i].name = src.name || '';
                this.items[i].designation = src.designation || '';
                this.items[i].avatar_url = src.avatar_url || '';
                this.items[i].url = src.url || '';
                this.items[i].bio = src.bio || '';
                if (src.avatar_url || src.designation || src.url || src.bio) {
                    this.items[i].show_more = true;
                }
            }
         }">
        <input type="hidden" name="has_lead_items" value="1">

        <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
                <p class="text-sm font-semibold text-ink">Table leads</p>
                <p class="text-xs text-muted">Pick from the attendee list or copy an existing lead. A person can lead up to 2 tables.</p>
            </div>
            <button type="button" x-on:click="add()" x-show="items.length < 8"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-paper">
                <x-icon name="plus" class="h-3.5 w-3.5" />
                Add lead
            </button>
        </div>

        <template x-if="items.length === 0">
            <p class="mt-3 text-xs text-muted">No leads added yet for this table. Click <strong>Add lead</strong> to assign one.</p>
        </template>

        <div class="mt-3 space-y-3" x-show="items.length > 0">
            <template x-for="(lead, idx) in items" :key="idx">
                <div class="rounded-lg border border-line bg-white p-3 space-y-3">
                    <div class="grid gap-3 md:grid-cols-12 items-end">
                        <div class="md:col-span-4">
                            <label class="cb-label">Lead name</label>
                            <input type="text" maxlength="80" list="roster-names"
                                   :name="'lead_items[' + idx + '][name]'" x-model="lead.name"
                                   placeholder="Type or pick attendee name" class="cb-input">
                        </div>
                        <div class="md:col-span-4">
                            <label class="cb-label">Role / designation</label>
                            <input type="text" maxlength="120"
                                   :name="'lead_items[' + idx + '][designation]'" x-model="lead.designation"
                                   placeholder="e.g. Polyglots Contributor" class="cb-input">
                        </div>
                        <div class="md:col-span-4">
                            <label class="cb-label">Also leads (2nd table)</label>
                            @if (count($otherTables))
                                <select :name="'lead_items[' + idx + '][second_table_id]'" x-model="lead.second_table_id" class="cb-input">
                                    <option value="">Only this table</option>
                                    @foreach ($otherTables as $opt)
                                        <option value="{{ $opt['id'] }}">{{ $opt['label'] }}</option>
                                    @endforeach
                                </select>
                            @else
                                <input type="text" disabled value="Add another table first" class="cb-input opacity-60">
                            @endif
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="flex flex-wrap items-center gap-3">
                            <button type="button" x-on:click="lead.show_more = !lead.show_more"
                                    class="font-medium text-maroon hover:underline"
                                    x-text="lead.show_more ? 'Hide photo, link & bio' : 'Add photo, link & bio'"></button>

                            <template x-if="known.length > 0">
                                <select x-on:change="pickExisting(idx, $event.target.value); $event.target.value = ''"
                                        class="rounded border border-line bg-paper/60 px-2 py-1 text-xs text-ink">
                                    <option value="">Copy from existing lead…</option>
                                    <template x-for="(k, kIdx) in known" :key="kIdx">
                                        <option :value="kIdx" x-text="k.name + (k.table_names.length ? ' (' + k.table_names.join(', ') + ')' : '')"></option>
                                    </template>
                                </select>
                            </template>

                            <template x-if="lead.other_tables && lead.other_tables.length > 0">
                                <span class="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800"
                                      x-text="'Also leads: ' + lead.other_tables.join(', ')"></span>
                            </template>
                        </div>

                        <button type="button" x-on:click="remove(idx)" class="text-danger hover:underline font-medium">Remove</button>
                    </div>

                    <div class="grid gap-3 md:grid-cols-2 border-t border-line/60 pt-3" x-show="lead.show_more">
                        <div>
                            <label class="cb-label">Photo URL</label>
                            <input type="url" maxlength="500"
                                   :name="'lead_items[' + idx + '][avatar_url]'" x-model="lead.avatar_url"
                                   placeholder="https://..." class="cb-input">
                        </div>
                        <div>
                            <label class="cb-label">Profile URL</label>
                            <input type="url" maxlength="500"
                                   :name="'lead_items[' + idx + '][url]'" x-model="lead.url"
                                   placeholder="https://profiles.wordpress.org/..." class="cb-input">
                        </div>
                        <div class="md:col-span-2">
                            <label class="cb-label">Short bio</label>
                            <input type="text" maxlength="400"
                                   :name="'lead_items[' + idx + '][bio]'" x-model="lead.bio"
                                   placeholder="1-2 lines about this table lead" class="cb-input">
                        </div>
                    </div>
                </div>
            </template>
        </div>
    </div>
</div>

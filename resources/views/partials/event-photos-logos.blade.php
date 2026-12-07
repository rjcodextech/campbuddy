<div class="max-w-5xl space-y-6">
    <x-alert type="info">
        Paste any public image URL (or upload a file) for an organizer, speaker, volunteer, or sponsor whose photo is
        missing or shows a blank silhouette. CampBuddy fetches and saves a local copy so it works everywhere — web
        schedule &amp; speakers pages, Roster, People cards, Social Studio Reels, and the mobile app — even after future
        WordCamp refreshes.
        @if ($sponsorRepoUrl)
            Shared sponsor logos also sync with the
            <a href="{{ $sponsorRepoUrl }}" class="font-semibold underline hover:text-maroon-text">Sponsor Logo Repository</a>.
        @endif
    </x-alert>

    @php
        $totalCount = array_sum(array_column($counts, 'total'));
        $sectionMeta = [
            'organizer' => ['title' => 'Organizers', 'plural' => 'organizers', 'hint' => 'Team behind the event'],
            'speaker' => ['title' => 'Speakers', 'plural' => 'speakers', 'hint' => 'Shown on Talks, People cards & Speaker lineup reel'],
            'volunteer' => ['title' => 'Volunteers', 'plural' => 'volunteers', 'hint' => 'Shown on Roster, People cards & Volunteers reel'],
            'sponsor' => ['title' => 'Sponsors', 'plural' => 'sponsors', 'hint' => 'Missing logos check the Sponsor Logo Repository first; saving here can update the repository too'],
        ];
    @endphp

    <div class="flex flex-wrap items-center justify-between gap-3">
        <nav class="flex flex-wrap gap-2" aria-label="Show">
            <a href="{{ $filterBaseUrl }}"
               @if ($show === 'missing') aria-current="page" @endif
               @class([
                   'inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium ring-1',
                   'bg-maroon-text text-white ring-maroon' => $show === 'missing',
                   'bg-white text-muted ring-line hover:text-ink' => $show !== 'missing',
               ])>Missing ({{ $missingTotal }})</a>
            <a href="{{ $filterBaseUrl.'?show=all' }}"
               @if ($show === 'all') aria-current="page" @endif
               @class([
                   'inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium ring-1',
                   'bg-maroon-text text-white ring-maroon' => $show === 'all',
                   'bg-white text-muted ring-line hover:text-ink' => $show !== 'all',
               ])>All ({{ $totalCount }})</a>
        </nav>

        <div class="flex flex-wrap gap-2 text-xs">
            @foreach ($sectionMeta as $type => $meta)
                <a href="#photos-{{ $type }}"
                   class="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 font-medium text-ink hover:border-maroon/40 hover:text-maroon-text">
                    <span>{{ $meta['title'] }}</span>
                    @if (($counts[$type]['missing'] ?? 0) > 0)
                        <span class="rounded-full bg-maroon/10 px-1.5 py-0.5 text-[11px] font-semibold text-maroon-text">{{ $counts[$type]['missing'] }} missing</span>
                    @else
                        <span class="text-muted">{{ $counts[$type]['total'] ?? 0 }}</span>
                    @endif
                </a>
            @endforeach
        </div>
    </div>

    @foreach ($sectionMeta as $type => $meta)
        @php
            $allRows = $sections[$type] ?? [];
            $rows = $show === 'missing' ? array_values(array_filter($allRows, fn ($r) => $r['is_missing'])) : $allRows;
            $typeOverrides = $overrides->get($type) ?? collect();
            $isSponsor = $type === 'sponsor';
        @endphp

        <section id="photos-{{ $type }}">
            <x-card :title="$meta['title'].' ('.($counts[$type]['missing'] ?? 0).' missing of '.($counts[$type]['total'] ?? 0).')'" :description="$meta['hint']" flush>
                @if ($allRows === [])
                    <p class="px-5 py-6 text-sm text-muted sm:px-6">No {{ $meta['plural'] }} synced for this event yet.</p>
                @elseif ($rows === [])
                    <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-6 text-sm sm:px-6">
                        <span class="text-muted">All {{ $counts[$type]['total'] }} {{ $meta['plural'] }} already have images.</span>
                        <a href="{{ $filterBaseUrl.'?show=all' }}#photos-{{ $type }}" class="font-medium text-maroon-text hover:underline">Show all {{ $meta['plural'] }} →</a>
                    </div>
                @else
                    <ul class="divide-y divide-line">
                        @foreach ($rows as $row)
                            @php
                                $override = $typeOverrides->get($row['key']);
                                $rowId = $type.'-'.substr(md5($row['key']), 0, 8);
                            @endphp
                            <li class="px-5 py-4 sm:px-6">
                                <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                    <div class="flex min-w-0 items-center gap-3.5">
                                        @if ($row['current_url'])
                                            <img src="{{ $row['current_url'] }}"
                                                 alt="{{ $row['name'] }}"
                                                 loading="lazy"
                                                 @class([
                                                     'h-12 w-12 shrink-0 border border-line bg-paper-soft',
                                                     'rounded-lg object-contain p-1' => $isSponsor,
                                                     'rounded-full object-cover' => ! $isSponsor,
                                                 ])>
                                        @else
                                            <span @class([
                                                'flex h-12 w-12 shrink-0 items-center justify-center border border-dashed border-maroon/40 bg-paper-soft text-sm font-semibold text-muted',
                                                'rounded-lg' => $isSponsor,
                                                'rounded-full' => ! $isSponsor,
                                            ]) aria-hidden="true">{{ \Illuminate\Support\Str::upper(\Illuminate\Support\Str::substr($row['name'], 0, 1)) }}</span>
                                        @endif

                                        <div class="min-w-0">
                                            <div class="flex flex-wrap items-center gap-2">
                                                <p class="truncate text-sm font-semibold text-ink">{{ $row['name'] }}</p>
                                                @if ($row['source'] === 'missing')
                                                    <x-badge variant="danger">Missing image</x-badge>
                                                @elseif ($row['source'] === 'manual')
                                                    <x-badge variant="success">Custom local</x-badge>
                                                @elseif ($row['source'] === 'repository')
                                                    <x-badge variant="info">Sponsor repository</x-badge>
                                                @else
                                                    <x-badge>From site</x-badge>
                                                @endif
                                            </div>
                                            @if ($row['meta'] || $row['website'])
                                                <p class="mt-0.5 truncate text-xs text-muted">
                                                    {{ $row['meta'] }}
                                                    @if ($row['meta'] && $row['website']) · @endif
                                                    @if ($row['website'])
                                                        <a href="{{ $row['website'] }}" target="_blank" rel="noopener noreferrer" class="hover:underline">{{ preg_replace('~^https?://~', '', rtrim($row['website'], '/')) }}</a>
                                                    @endif
                                                </p>
                                            @endif
                                        </div>
                                    </div>

                                    <div class="flex flex-col gap-2 lg:w-[32rem] lg:shrink-0">
                                        <form method="POST" action="{{ $storeRoute }}" enctype="multipart/form-data" class="flex flex-wrap items-center gap-2">
                                            @csrf
                                            <input type="hidden" name="entity_type" value="{{ $type }}">
                                            <input type="hidden" name="display_name" value="{{ $row['name'] }}">
                                            @if ($isSponsor && $row['website'])
                                                <input type="hidden" name="sponsor_website" value="{{ $row['website'] }}">
                                            @endif

                                            <label for="url-{{ $rowId }}" class="sr-only">Image URL for {{ $row['name'] }}</label>
                                            <input id="url-{{ $rowId }}"
                                                   type="url"
                                                   name="image_url"
                                                   value="{{ $override?->source_url ?? '' }}"
                                                   placeholder="https://… (paste image link)"
                                                   class="cb-input min-w-0 flex-1 py-1.5 text-xs sm:text-sm">

                                            <label class="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-paper-soft px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-white">
                                                <x-icon name="upload" class="h-3.5 w-3.5 text-muted" />
                                                <span>File</span>
                                                <input type="file" name="image_file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif{{ $isSponsor ? ',image/svg+xml' : '' }}" class="sr-only">
                                            </label>

                                            <x-button type="submit" size="sm">Fetch &amp; save</x-button>

                                            @if ($isSponsor)
                                                <label class="flex w-full items-center gap-1.5 text-xs text-muted">
                                                    <input type="checkbox" name="save_to_repository" value="1" checked class="rounded border-line text-maroon-text focus:ring-maroon/40">
                                                    <span>Also save to global Sponsor Logo Repository</span>
                                                </label>
                                            @endif
                                        </form>

                                        @if ($override)
                                            <div class="flex justify-end">
                                                <x-action-form :action="route($destroyRouteName, [$event, $override->id])"
                                                               method="DELETE"
                                                               variant="link"
                                                               size="sm"
                                                               class="px-1 text-xs text-muted hover:text-maroon-text"
                                                               :confirm="'Remove custom image override for “'.$row['name'].'”?'">Remove custom override</x-action-form>
                                            </div>
                                        @endif
                                    </div>
                                </div>
                            </li>
                        @endforeach
                    </ul>
                @endif
            </x-card>
        </section>
    @endforeach
</div>

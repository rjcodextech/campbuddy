@php
    $info = $event->info ?? [];

    // Where a field's value came from: still what the last fetch wrote → auto;
    // anything else that's filled in → typed by an admin, and kept on refresh.
    $provenance = function (string $field, ?string $extra = null) use ($info, $event) {
        $value = $info[$field] ?? null;
        $fetched = ($event->info_fetched ?? [])[$field] ?? null;

        $note = match (true) {
            blank($value) => $event->info_fetched_at ? 'Not found on the WordCamp site.' : null,
            $value === $fetched => 'From the WordCamp site.',
            // Say what the site says now, so an edit that has gone stale
            // (the site was corrected since) is easy to spot.
            filled($fetched) => 'Your edit — kept on refresh. The WordCamp site now says: “'.\Illuminate\Support\Str::limit($fetched, 120).'” Clear the field and the next fetch puts it back.',
            default => 'Your edit — kept on refresh.',
        };

        return trim(($extra ? $extra.' ' : '').($note ?? ''));
    };
@endphp

<x-app-layout :title="$event->display_name"
              :breadcrumbs="[['Events', route('admin.events.index')], [$event->display_name]]">
    {{-- Who the event is, where it stands, and the tabs to its other pages. --}}
    <x-admin.event-nav :event="$event" current="details" />

    {{-- What the event holds at a glance (each tile opens its page or tab), and the day's quick actions. --}}
    @php($infoFilled = collect(['venue', 'wifi', 'contributor_day_location', 'code_of_conduct_url', 'registration_info', 'emergency_contact', 'social_event_info', 'nearby_venue_info', 'important_links'])->filter(fn ($field) => filled($info[$field] ?? null))->count())
    @php($shown = fn ($n) => $n === null ? '—' : number_format($n))
    <x-event-overview class="mb-6" :link="url('/event/'.$event->slug)" :tiles="[
        ['Schedule', $shown($dataCounts['Sessions'] ?? null), $shown($dataCounts['Speakers'] ?? null).' speakers', 'calendar', '#data'],
        ['Attendees', $shown($dataCounts['Attendees'] ?? null), 'Roster, badges & roles', 'users', route('admin.events.roster.index', $event)],
        ['Organizers & Sponsors', $shown($dataCounts['Organizers'] ?? null).' / '.$shown($dataCounts['Sponsors'] ?? null), 'Open the social media studio', 'megaphone', route('admin.events.social', $event)],
        ['Event info', $infoFilled.' / 9', 'Venue, Wi-Fi, tickets & contacts', 'information-circle', '#info'],
    ]">
        <x-button :href="route('admin.events.delay', $event)" variant="secondary" size="sm" icon="clock">Running late</x-button>
        <x-button :href="route('admin.events.notifications', $event)" variant="secondary" size="sm" icon="bell">Notifications</x-button>
    </x-event-overview>

    {{-- The page in four tabs, one at a time, so nothing needs a long scroll: Basics (the core form and
         delete), Event info, Data & refresh, Branding. The open tab is kept for this event (also across a
         save, which reloads the page) and #basics / #info / #data / #branding open one directly. A form
         that comes back with errors opens its own tab. --}}
    @php($errorTab = $errors->hasAny(['venue', 'wifi', 'contributor_day_location', 'code_of_conduct_url', 'registration_info', 'emergency_contact', 'social_event_info', 'nearby_venue_info', 'important_links']) ? 'info' : ($errors->hasAny(['logo', 'favicon']) ? 'branding' : ($errors->any() ? 'basics' : null)))
    <div x-data="{
            tabs: ['basics', 'info', 'data', 'branding'],
            tab: 'basics',
            key: 'event-tab-{{ $event->id }}',
            init() {
                const hash = location.hash.slice(1);
                let saved = null;
                try { saved = sessionStorage.getItem(this.key); } catch (e) {}
                this.tab = @js($errorTab) || (this.tabs.includes(hash) ? hash : null) || (this.tabs.includes(saved) ? saved : 'basics');
                this.$watch('tab', (t) => { try { sessionStorage.setItem(this.key, t); history.replaceState(null, '', '#' + t); } catch (e) {} });
            },
        }" x-on:hashchange.window="const h = location.hash.slice(1); if (tabs.includes(h)) { tab = h; $el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }" class="scroll-mt-6 space-y-6">
        <nav class="flex gap-1 overflow-x-auto rounded-full border border-line bg-white p-1 shadow-xs" role="tablist" aria-label="Event details">
            @foreach (['basics' => 'Basics', 'info' => 'Event info', 'data' => 'Data & refresh', 'branding' => 'Branding'] as $key => $label)
                <button type="button" role="tab" @click="tab = '{{ $key }}'" :aria-selected="(tab === '{{ $key }}').toString()"
                        class="shrink-0 rounded-full px-4 py-2 text-sm font-semibold text-muted transition hover:text-ink aria-selected:bg-maroon/10 aria-selected:text-maroon-text focus:outline-hidden focus-visible:ring-2 focus-visible:ring-maroon/40">{{ $label }}</button>
            @endforeach
        </nav>

        <div class="min-w-0 space-y-6" x-show="tab === 'basics'" role="tabpanel">
            {{-- Core details --}}
            <form method="POST" action="{{ route('admin.events.update', $event) }}">
                @csrf
                @method('PUT')

                <x-card title="Event details">
                    @include('admin.events._form')

                    <x-slot:footer>
                        <x-button>Save changes</x-button>
                    </x-slot:footer>
                </x-card>
            </form>

            @if ($event->status === 'draft')
                <x-card title="Delete event" danger
                        description="Only possible while the event is still a draft. Once it's approved, active or archived, archive it instead.">
                    <x-action-form :action="route('admin.events.destroy', $event)" method="DELETE" variant="danger" icon="trash"
                                   :confirm="'Delete “'.$event->display_name.'”? This cannot be undone.'">
                        Delete draft event
                    </x-action-form>
                </x-card>
            @endif
        </div>

        <div class="min-w-0 space-y-6" x-show="tab === 'info'" x-cloak role="tabpanel">
            {{-- What attendees see on Explore → Event Info. The fetch button posts to this
                 separate form (via its form="" attribute) because a form can't nest inside another. --}}
            <form id="fetch-info-form" method="POST" action="{{ route('admin.events.fetch-info', $event) }}" class="hidden">
                @csrf
            </form>

            <form method="POST" action="{{ route('admin.events.update-info', $event) }}">
                @csrf
                @method('PUT')

                <x-card title="Event information" description="Shown on Explore → Event Info. Filled in from the WordCamp site; anything you type is kept. Blank fields are hidden.">
                    <x-slot:actions>
                        <x-button type="submit" form="fetch-info-form" variant="secondary" size="sm" icon="refresh">Fetch latest</x-button>
                    </x-slot:actions>

                    <p class="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                        @if ($lastInfoFetch)
                            <x-fetch-status :status="$lastInfoFetch->status" />
                            Last fetched {{ $lastInfoFetch->fetched_at->diffForHumans() }} — {{ $lastInfoFetch->message }}
                        @else
                            Not fetched yet — use “Fetch latest” to read it from the WordCamp site.
                        @endif
                    </p>

                    <div class="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                        <x-form.input name="venue" label="Venue" :value="$info['venue'] ?? ''" :hint="$provenance('venue')" class="sm:col-span-2" />
                        <x-form.input name="wifi" label="Wifi details" :value="$info['wifi'] ?? ''" :hint="$provenance('wifi')" />
                        <x-form.input name="contributor_day_location" label="Contributor Day location" :value="$info['contributor_day_location'] ?? ''" :hint="$provenance('contributor_day_location')" />
                        <x-form.input name="code_of_conduct_url" type="url" label="Code of conduct URL" :value="$info['code_of_conduct_url'] ?? ''" :hint="$provenance('code_of_conduct_url')" class="sm:col-span-2" placeholder="https://" />
                        <x-form.textarea name="registration_info" label="Registration info" rows="2" :value="$info['registration_info'] ?? ''" :hint="$provenance('registration_info')" />
                        <x-form.textarea name="emergency_contact" label="Emergency / contact info" rows="2" :value="$info['emergency_contact'] ?? ''"
                                         :hint="$provenance('emergency_contact', 'A phone number or email here becomes tappable.')" />
                        <x-form.textarea name="social_event_info" label="Social event info" rows="2" :value="$info['social_event_info'] ?? ''" :hint="$provenance('social_event_info')" />
                        <x-form.textarea name="nearby_venue_info" label="Nearby venues" rows="2" :value="$info['nearby_venue_info'] ?? ''" :hint="$provenance('nearby_venue_info')" />
                        <x-form.textarea name="important_links" label="Important links" rows="4" :value="$info['important_links'] ?? ''"
                                         :hint="$provenance('important_links', 'One link per line.')" class="sm:col-span-2" />
                    </div>

                    <x-slot:footer>
                        <x-button>Save event information</x-button>
                    </x-slot:footer>
                </x-card>
            </form>
        </div>

        <div class="min-w-0 space-y-6" x-show="tab === 'data'" x-cloak role="tabpanel">
            {{-- Sessions / speakers / sponsors ingestion --}}
            <x-card title="Event data" description="What attendees see right now. Updates by itself every 15 minutes (the attendee list daily) — new items added, changes updated, removed ones dropped; never cleared first.">
                <x-slot:actions>
                    <x-action-form :action="route('admin.events.refresh', $event)" icon="refresh" size="sm">Refresh now</x-action-form>
                </x-slot:actions>

                <dl class="grid grid-cols-3 gap-2">
                    @foreach ($dataCounts as $label => $count)
                        <div class="rounded-lg border border-line bg-paper-soft px-3 py-2">
                            <dt class="text-xs text-muted">{{ $label }}</dt>
                            <dd class="text-lg font-semibold tabular-nums {{ $count === null ? 'text-muted' : '' }}">{{ $count ?? '—' }}</dd>
                        </div>
                    @endforeach
                </dl>
                @if (in_array(null, $dataCounts, true))
                    <p class="mt-2 text-xs text-muted">"—" means nothing has been fetched yet.</p>
                @endif

                <div class="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    @if ($lastFetch)
                        <span class="font-medium">Last fetch:</span>
                        <x-fetch-status :status="$lastFetch->status" />
                        <span class="text-muted">{{ $lastFetch->fetched_at->diffForHumans() }}</span>
                        @if ($lastFetch->message)
                            <span class="basis-full text-muted">{{ $lastFetch->message }}</span>
                        @endif
                    @else
                        <span class="text-muted">No schedule fetch has run yet for this event.</span>
                    @endif
                </div>

                @if ($recentFetches->isNotEmpty())
                    <details class="mt-5 rounded-lg border border-line">
                        <summary class="cursor-pointer px-4 py-2.5 text-sm font-medium">Recent fetch history ({{ $recentFetches->count() }})</summary>
                        <ul class="divide-y divide-line border-t border-line text-sm">
                            @foreach ($recentFetches as $log)
                                <li class="px-4 py-2.5">
                                    <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                        <span class="font-medium">{{ $jobLabels[$log->job_type] ?? $log->job_type }}</span>
                                        <span class="flex items-center gap-2">
                                            <x-fetch-status :status="$log->status" />
                                            <span class="text-xs text-muted" title="{{ $log->fetched_at }}">{{ $log->fetched_at->diffForHumans() }}</span>
                                        </span>
                                    </div>
                                    @if ($log->message)
                                        <p class="mt-0.5 wrap-break-word text-xs text-muted">{{ $log->message }}</p>
                                    @endif
                                </li>
                            @endforeach
                        </ul>
                    </details>
                @endif
            </x-card>
        </div>

        <div class="min-w-0 space-y-6" x-show="tab === 'branding'" x-cloak role="tabpanel">
            {{-- Logo + favicon --}}
            <x-card title="Branding" description="The event's logo and favicon, shown in the attendee app.">
                <div class="flex flex-wrap items-center gap-5">
                    <figure class="text-center">
                        <div class="flex h-20 w-20 items-center justify-center rounded-lg border border-line bg-paper-soft">
                            @if ($event->logoUrl())
                                <img src="{{ $event->logoUrl() }}" alt="Current logo" class="max-h-16 max-w-16 object-contain" loading="eager" fetchpriority="high" decoding="async" data-fallback="/media/logo-wordmark-sm.png" onerror="this.onerror=null; this.src='/media/logo-wordmark-sm.png';">
                            @else
                                <span class="text-xs text-muted">No logo</span>
                            @endif
                        </div>
                        <figcaption class="mt-1 text-xs text-muted">Logo</figcaption>
                    </figure>

                    <figure class="text-center">
                        <div class="flex h-20 w-20 items-center justify-center rounded-lg border border-line bg-paper-soft">
                            @if ($event->faviconUrl())
                                <img src="{{ $event->faviconUrl() }}" alt="Current favicon" class="max-h-10 max-w-10 object-contain" loading="eager" decoding="async" data-fallback="/media/icons/icon-192.png" onerror="this.onerror=null; this.src='/media/icons/icon-192.png';">
                            @else
                                <span class="text-xs text-muted">None</span>
                            @endif
                        </div>
                        <figcaption class="mt-1 text-xs text-muted">Favicon</figcaption>
                    </figure>
                </div>

                <div class="mt-4">
                    @if ($lastBrandingFetch)
                        <p class="text-sm text-muted">
                            Last auto-fetch:
                            <x-fetch-status :status="$lastBrandingFetch->status" />
                            {{ $lastBrandingFetch->fetched_at->diffForHumans() }}
                        </p>
                        @if ($lastBrandingFetch->message)
                            <p class="mt-1 text-xs text-muted">{{ $lastBrandingFetch->message }}</p>
                        @endif
                    @else
                        <p class="text-sm text-muted">Branding hasn't been auto-fetched yet.</p>
                    @endif

                    <x-action-form :action="route('admin.events.refresh-branding', $event)" icon="refresh" size="sm" class="mt-3">
                        Re-fetch branding
                    </x-action-form>
                </div>

                <form method="POST" action="{{ route('admin.events.upload-branding', $event) }}" enctype="multipart/form-data"
                      class="mt-6 border-t border-line pt-5">
                    @csrf

                    <p class="mb-4 text-sm font-medium">Upload your own <span class="font-normal text-muted">(overrides the auto-fetched files)</span></p>

                    <div class="grid grid-cols-1 gap-5">
                        <x-form.file name="logo" label="Logo" accept="image/png,image/jpeg,image/svg+xml,image/webp"
                                     hint="PNG, JPG, SVG or WebP." />
                        <x-form.file name="favicon" label="Favicon" accept="image/png,image/jpeg,image/x-icon,image/svg+xml"
                                     hint="PNG, JPG, ICO or SVG." />
                    </div>

                    <div class="mt-5">
                        <x-button variant="secondary" icon="upload">Upload</x-button>
                    </div>
                </form>
            </x-card>
        </div>
    </div>
</x-app-layout>

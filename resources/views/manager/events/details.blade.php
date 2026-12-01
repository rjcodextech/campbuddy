<x-manager-layout :title="$event->display_name" :subtitle="'/event/'.$event->slug"
                  :breadcrumbs="[['My events', route('manager.dashboard')], [$event->display_name]]">
    <x-manager.event-nav :event="$event" current="details" />

    <div class="w-full space-y-6">
        {{-- What the event holds at a glance (each tile opens its page), and the day's quick actions. --}}
        <x-event-overview :link="url('/event/'.$event->slug)" :tiles="[
            ['Schedule', number_format($stats['sessions']), number_format($stats['speakers']).' '.\Illuminate\Support\Str::plural('speaker', $stats['speakers']), 'calendar', null],
            ['Attendees', number_format($stats['roster']), 'Manage badges & roles', 'users', route('manager.events.attendees', $event)],
            ['Organizers & Sponsors', number_format($stats['organizers']).' / '.number_format($stats['sponsors']), 'Open social media studio', 'megaphone', route('manager.events.social', $event)],
            ['Event Info', $stats['info_filled'].' / '.$stats['info_total'], 'Venue, tickets & contacts', 'information-circle', route('manager.events.information', $event)],
        ]">
            <x-button :href="route('manager.events.delay', $event)" variant="secondary" size="sm" icon="clock">Running late</x-button>
            <x-button :href="route('manager.events.notifications', $event)" variant="secondary" size="sm" icon="bell">Broadcast</x-button>
        </x-event-overview>

        <form method="POST" action="{{ route('manager.events.details.update', $event) }}">
            @csrf
            @method('PUT')

            <x-card title="Event details" description="Identity, source WordCamp website, dates, and public visibility.">
                {{-- Everything except the lifecycle status, which only an admin changes. --}}
                <div class="space-y-6">
                    <div>
                        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Identity &amp; source site</h3>
                        <div class="grid grid-cols-1 items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                            <x-form.input name="display_name" label="Display name" required
                                          :value="$event->display_name" placeholder="WordCamp Rajasthan 2026"
                                          hint="Shown to attendees as the event's title." />

                            <x-form.input name="slug" label="URL slug" required
                                          :value="$event->slug" placeholder="wordcamp-rajasthan-2026"
                                          hint="Used in /event/your-slug. Keep stable so QR codes and shared links don't break." />

                            <x-form.input name="short_name" label="Short name / hashtag"
                                          :value="$event->short_name" placeholder="#WCRajasthan" />

                            <x-form.input name="source_site_url" type="url" label="Source site URL" required
                                          :value="$event->source_site_url" placeholder="https://rajasthan.wordcamp.org/2026"
                                          hint="Official WordCamp.org URL used for schedule, people, and sponsor ingestion." />
                        </div>
                    </div>

                    <div class="border-t border-line pt-6">
                        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Dates, time zone &amp; app listing</h3>
                        <div class="grid grid-cols-1 items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                            <x-form.input name="starts_on" type="date" label="Starts on"
                                          :value="optional($event->starts_on)->toDateString()"
                                          :hint="$event->dates_locked ? 'Manually set — clear both dates to resume syncing central.wordcamp.org.' : 'Synced from central.wordcamp.org. Edit to override manually.'" />

                            <x-form.input name="ends_on" type="date" label="Ends on"
                                          :value="optional($event->ends_on)->toDateString()"
                                          hint="Determines when attendee-discovery profiles automatically expire." />

                            {{-- Blank = read from the WordCamp site on every fetch; typed = kept. --}}
                            <x-form.input name="timezone" label="Time zone" list="timezone-list"
                                          :value="$event->timezone_locked ? $event->timezone : ''"
                                          :placeholder="$event->timezone ? $event->timezone.' (from the WordCamp site)' : 'Read from the WordCamp site'"
                                          hint="Drives session times, event days, and discovery chat opening." />
                            <datalist id="timezone-list">
                                @foreach (\DateTimeZone::listIdentifiers() as $zoneName)
                                    <option value="{{ $zoneName }}"></option>
                                @endforeach
                            </datalist>

                            <div class="rounded-lg border border-line bg-paper/60 px-4 py-3 sm:mt-6">
                                <x-form.checkbox name="is_visible" label="Visible in the public app"
                                                 hint="Untick to temporarily hide an active event from attendees."
                                                 :checked="$event->is_visible" unchecked="0" />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mt-6 flex items-start gap-3 rounded-lg border border-line bg-paper-soft px-4 py-3 text-sm">
                    <x-icon name="lock" class="mt-0.5 h-5 w-5 shrink-0 text-muted" />
                    <p>
                        <span class="font-medium">Status: {{ ucfirst($event->status) }}.</span>
                        <span class="text-muted">Only an admin can change an event's lifecycle status (draft, approved, active, archived).</span>
                    </p>
                </div>

                <x-slot:footer>
                    <x-button>Save changes</x-button>
                </x-slot:footer>
            </x-card>
        </form>
    </div>
</x-manager-layout>

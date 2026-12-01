{{--
    Explore → Info: the event's practical details (styles: components/_sponsor.scss, .info-*).

      Ticket       — the WordCamp at a glance as a departure ticket: a date stub, logo, name,
                     dates and venue, and the two things people do most here: Open in Maps,
                     Copy Wi-Fi
      At the venue — venue, wifi, Contributor Day, social event, nearby
      Help         — emergency contact (called out), registration (+ Get tickets), Code of Conduct
      Links        — important links, a bare address named by its last part, each with an icon
                     for what it opens ($linkIcon)

    Each group opens with a platform-sign section head. Every row keeps the .useful-link markup
    (EventInfoPanelTest, EventManagerSecurityTest), and only real web addresses and real phone
    numbers / emails become links ($webUrl, $contactHref from explore.blade.php): Event Info can
    be auto-filled from a third-party site, so a `javascript:` value must never reach an href.
--}}
@php
    $dates = null;
    if ($event->starts_on) {
        $end = $event->ends_on && ! $event->ends_on->isSameDay($event->starts_on) ? $event->ends_on : null;
        $dates = $end
            ? $event->starts_on->format($event->starts_on->isSameMonth($end) ? 'D j' : 'D j M').' – '.$end->format('D j M Y')
            : $event->starts_on->format('D j M Y');
    }
    $start = $event->starts_on;
    $last = $event->ends_on ?? $start;

    $venueRows = array_filter([
        'venue' => $info['venue'] ?? null,
        'wifi' => $info['wifi'] ?? null,
        'contributor_day_location' => $info['contributor_day_location'] ?? null,
        'social_event_info' => $info['social_event_info'] ?? null,
        'nearby_venue_info' => $info['nearby_venue_info'] ?? null,
    ], 'filled');
    $cocUrl = $webUrl($info['code_of_conduct_url'] ?? null);
    $links = collect(preg_split('/\r?\n/', trim((string) ($info['important_links'] ?? ''))))->filter(fn ($l) => filled($l))->values();
    $ticketsUrl = $links
        ->map(fn ($line) => preg_match('#https?://\S+#i', (string) $line, $m) ? $webUrl($m[0]) : null)
        ->first(fn (?string $u) => $u !== null && preg_match('#/(tickets?|registration|register|bilet|billets|entradas)/?$#i', (string) parse_url($u, PHP_URL_PATH)));
    $hasHelp = filled($info['emergency_contact'] ?? null) || filled($info['registration_info'] ?? null) || $cocUrl;
    $venueName = \App\Support\SocialKit::venue($event) ?: null;

    // "https://x.wordcamp.org/2026/tickets/" → "Tickets"; the event's own home → "Event website".
    $linkName = function (string $href): string {
        $parts = array_values(array_filter(explode('/', (string) parse_url($href, PHP_URL_PATH)), 'strlen'));
        $last = end($parts);
        if ($last === false || preg_match('/^\d{4}$/', $last)) {
            return 'Event website';
        }

        return \Illuminate\Support\Str::ucfirst(str_replace(['-', '_'], ' ', urldecode($last)));
    };

    // Each link row's icon says what it opens, read from its label and address
    // ("Tickets" → ticket, ".../venue-and-location/" → map pin); anything else is a link.
    $linkIcon = function (string $label, ?string $href): string {
        $text = strtolower($label.' '.($href ? (string) parse_url($href, PHP_URL_PATH) : ''));
        foreach ([
            'ticket' => ['ticket', 'registration', 'register'],
            'calendar' => ['schedule', 'agenda', 'programme', 'program'],
            'map-pin' => ['venue', 'location', 'travel', 'direction', 'accommodation', 'hotel', 'getting-here'],
            'mic' => ['speaker', 'call-for-speakers'],
            'heart' => ['sponsor'],
            'users' => ['volunteer', 'organi', 'team'],
            'wrench' => ['contributor'],
            'shield-check' => ['code-of-conduct', 'code of conduct', 'safety'],
            'help-circle' => ['faq', 'question'],
            'mail' => ['contact'],
            'megaphone' => ['news', 'blog', 'announcement'],
        ] as $icon => $words) {
            foreach ($words as $word) {
                if (str_contains($text, $word)) {
                    return $icon;
                }
            }
        }

        return $label === 'Event website' ? 'globe' : 'link';
    };
@endphp

{{-- The WordCamp at a glance --}}
<section class="info-ticket" aria-labelledby="info-ticket-name">
    <div class="info-ticket__stub">
        @if ($start)
            <time class="info-ticket__when" datetime="{{ $start->toDateString() }}">
                <span class="info-ticket__month">{{ $start->isSameMonth($last) ? $start->format('M') : $start->format('M').'–'.$last->format('M') }}</span>
                <span class="info-ticket__days">{{ $start->isSameDay($last) ? $start->format('j') : $start->format('j').'–'.$last->format('j') }}</span>
                <span class="info-ticket__year">{{ $start->format('Y') }}</span>
            </time>
        @else
            <x-attendee.line-icon name="calendar" class="info-ticket__stub-icon" />
        @endif
    </div>

    <div class="info-ticket__main">
        <div class="info-ticket__head">
            @if ($event->logoUrl())
                <span class="info-ticket__logo"><img src="{{ $event->logoUrl() }}" alt="" width="36" height="36" data-fallback="/media/icons/icon-192.png" onerror="this.onerror=null; this.src='/media/icons/icon-192.png';"></span>
            @endif
            <h2 class="info-ticket__name" id="info-ticket-name">{{ $event->display_name }}</h2>
        </div>
        @if ($dates)
            <p class="info-ticket__dates"><x-attendee.line-icon name="calendar" /> {{ $dates }}</p>
        @endif
        @if ($venueName)
            <p class="info-ticket__venue"><x-attendee.line-icon name="map-pin" /> {{ $venueName }}</p>
        @endif
    </div>

    {{-- Under the details on a phone; on desktops the ticket's third part, torn off on the right. --}}
    @if (filled($info['venue'] ?? null) || filled($info['wifi'] ?? null))
        <div class="info-ticket__actions">
            @if (filled($info['venue'] ?? null))
                <a class="btn btn--primary btn--compact" href="https://www.google.com/maps/search/?api=1&amp;query={{ rawurlencode($info['venue']) }}"
                   target="_blank" rel="noopener" data-track="useful_link_click" data-track-link-type="maps"><x-attendee.line-icon name="map" /> Open in Maps</a>
            @endif
            @if (filled($info['wifi'] ?? null))
                <button type="button" class="btn btn--outline btn--compact" data-copy-code="{{ $info['wifi'] }}" aria-label="Copy the wifi details"><x-attendee.line-icon name="wifi" /> Copy Wi-Fi</button>
            @endif
        </div>
    @endif
</section>

@if (empty($info))
    <p class="info-empty">Event information hasn't been added yet.</p>
@else
    <div class="info-board">
        @if ($venueRows !== [])
            <section class="info-group" aria-labelledby="info-venue-title">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="map-pin" /></span>
                    <h2 class="section-head__title" id="info-venue-title">At the venue</h2>
                </div>
                <div class="info-group__body">
                    @if (filled($info['venue'] ?? null))
                        <div class="useful-link">
                            <span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon name="map-pin" /></span>
                            <span class="info-row__main"><span class="useful-link__title">Venue</span><span class="useful-link__desc">{{ $info['venue'] }}</span></span>
                        </div>
                    @endif
                    @if (filled($info['wifi'] ?? null))
                        <div class="useful-link">
                            <span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon name="wifi" /></span>
                            <span class="info-row__main"><span class="useful-link__title">Wifi</span><span class="useful-link__desc info-row__mono">{{ $info['wifi'] }}</span></span>
                        </div>
                    @endif
                    @foreach ([['contributor_day_location', 'wrench', 'Contributor Day'], ['social_event_info', 'party', 'Social event'], ['nearby_venue_info', 'map', 'Nearby']] as [$key, $icon, $title])
                        @if (filled($info[$key] ?? null))
                            <div class="useful-link">
                                <span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon :name="$icon" /></span>
                                <span class="info-row__main"><span class="useful-link__title">{{ $title }}</span><span class="useful-link__desc">{{ $info[$key] }}</span></span>
                            </div>
                        @endif
                    @endforeach
                </div>
            </section>
        @endif

        @if ($hasHelp)
            <section class="info-group" aria-labelledby="info-help-title">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="life-buoy" /></span>
                    <h2 class="section-head__title" id="info-help-title">Help</h2>
                </div>
                <div class="info-group__body">
                    @if (filled($info['emergency_contact'] ?? null))
                        @php($href = $contactHref($info['emergency_contact']))
                        @if ($href)
                            <a class="useful-link info-row--alert" href="{{ $href }}" data-track="useful_link_click" data-track-link-type="emergency"><span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon name="siren" /></span><span class="info-row__main"><span class="useful-link__title">Emergency contact</span><span class="useful-link__desc">{{ $info['emergency_contact'] }}</span></span><span class="info-row__chevron" aria-hidden="true"><x-attendee.line-icon name="chevron-right" /></span></a>
                        @else
                            <div class="useful-link info-row--alert"><span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon name="siren" /></span><span class="info-row__main"><span class="useful-link__title">Emergency contact</span><span class="useful-link__desc">{{ $info['emergency_contact'] }}</span></span></div>
                        @endif
                    @endif
                    @if (filled($info['registration_info'] ?? null))
                        <div class="useful-link">
                            <span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon name="ticket" /></span>
                            <span class="info-row__main">
                                <span class="useful-link__title">Registration</span>
                                <span class="useful-link__desc">{{ $info['registration_info'] }}</span>
                                @if ($ticketsUrl)
                                    <a class="btn btn--outline btn--compact info-row__button" href="{{ $ticketsUrl }}"
                                       target="_blank" rel="noopener" data-track="useful_link_click" data-track-link-type="tickets">Get tickets <x-attendee.line-icon name="external" /></a>
                                @endif
                            </span>
                        </div>
                    @endif
                    @if ($cocUrl)
                        <a class="useful-link" href="{{ $cocUrl }}" target="_blank" rel="noopener" data-track="useful_link_click" data-track-link-type="code_of_conduct"><span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon name="clipboard" /></span><span class="info-row__main"><span class="useful-link__title">Code of Conduct</span></span><span class="info-row__chevron" aria-hidden="true"><x-attendee.line-icon name="external" /></span></a>
                    @endif
                </div>
            </section>
        @endif

        @if ($links->isNotEmpty())
            <section class="info-group info-group--links" aria-labelledby="info-links-title">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="link" /></span>
                    <h2 class="section-head__title" id="info-links-title">Links</h2>
                </div>
                <div class="info-group__body">
                    @foreach ($links as $link)
                        {{-- A line may be "Label: https://…" — link the address, show the label. A line with no address is plain text. --}}
                        @php($linkHref = preg_match('#https?://\S+#i', $link, $urlMatch) ? $urlMatch[0] : null)
                        @if ($linkHref)
                            @php($bare = trim($link) === $linkHref)
                            @php($label = $bare ? $linkName($linkHref) : (trim(preg_replace('#\s*:?\s*https?://\S+#i', '', $link)) ?: $linkName($linkHref)))
                            <a class="useful-link" href="{{ $linkHref }}" target="_blank" rel="noopener" data-track="useful_link_click" data-track-link-type="important"><span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon :name="$linkIcon($label, $linkHref)" /></span><span class="info-row__main"><span class="useful-link__title">{{ $label }}</span><span class="useful-link__desc">{{ preg_replace('#^https?://(www\.)?#i', '', rtrim($linkHref, '/')) }}</span></span><span class="info-row__chevron" aria-hidden="true"><x-attendee.line-icon name="external" /></span></a>
                        @else
                            <div class="useful-link"><span class="useful-link__icon" aria-hidden="true"><x-attendee.line-icon :name="$linkIcon(trim($link), null)" /></span><span class="info-row__main"><span class="useful-link__title">{{ trim($link) }}</span></span></div>
                        @endif
                    @endforeach
                </div>
            </section>
        @endif
    </div>
@endif

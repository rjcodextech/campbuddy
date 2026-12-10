<x-attendee-layout :event="$event" title="Home">
    @include('attendee.partials.topbar')

    <main id="main-content" class="tactile-home-main" tabindex="-1">
        @include('attendee.partials.announcement-banner')
        @include('attendee.partials.delay-banner')

        {{-- The stage: page head + status board in one padded panel (layout/_surfaces.scss). --}}
        <div class="page-stage">
            {{-- The page standard, as on / : page head, then the status board (layout/_page.scss). --}}
            <x-attendee.page-head hub title-id="event-masthead-title"
                :trail="[['label' => 'All WordCamps', 'url' => route('home')], ['label' => $event->short_name ?: $event->display_name]]"
                :logo="$event->logoUrl() ?? $event->faviconUrl() ?? '/media/icons/icon-192.png'"
                :logo-on-dark="\App\Support\LogoTone::heroIsLight($event)">
                <x-slot:status>
                    {{-- home.js: the countdown / "Live now" text, and --offline when cached --}}
                    <span class="tactile-hero__status-pill" id="tactile-hero-status-pill">
                        <span class="tactile-hero__status-dot" aria-hidden="true"></span>
                        <span id="tactile-hero-status-text">
                            @if ($event->starts_on)
                                {{ \App\Support\SocialKit::dates($event) }}
                            @else
                                Active Event
                            @endif
                        </span>
                    </span>
                    <span class="u-visually-hidden" id="event-status" aria-hidden="true"></span>
                </x-slot:status>

                {{ $event->display_name }}

                <x-slot:lead>
                    {{ $event->info['venue'] ?? 'Your pocket guide to talks, people to meet, sponsor deals, and QR Camp Cards — offline-ready.' }}
                </x-slot:lead>

                <x-slot:actions>
                    <a class="btn btn--primary" href="{{ route('event.my-day', $event) }}" data-track="home_link_click" data-track-target="masthead_schedule">
                        <span>Full schedule</span>
                        <span aria-hidden="true">&rarr;</span>
                    </a>
                    <a class="btn btn--outline" href="{{ route('event.camp-card', $event) }}" data-track="home_link_click" data-track-target="masthead_camp_card">
                        <span>Camp Card QR</span>
                    </a>
                    <a class="btn btn--outline" href="{{ route('event.guide', $event) }}" data-track="guide_open" data-track-surface="event_masthead">
                        <span>Guide</span>
                    </a>
                </x-slot:actions>

                <x-slot:meta>
                    <li class="page-head__chip"><x-attendee.line-icon name="calendar" /> {{ count($sessions ?? []) }} talks &amp; tracks</li>
                    <li class="page-head__chip"><x-attendee.line-icon name="users" /> Meet attendees</li>
                    <li class="page-head__chip"><x-attendee.line-icon name="tag" /> Deals &amp; perks</li>
                    <li class="page-head__chip"><x-attendee.line-icon name="zap" /> Works offline</li>
                </x-slot:meta>
            </x-attendee.page-head>

            {{-- Midnight Hall status board: venue clock, next session, saved count (home.js) --}}
            @php($heroArt = \App\Support\SiteTheme::hero($event))
            <section @class(['tactile-hero', 'tactile-hero--broadsheet', 'status-board', 'home-hero', 'home-hero--art' => $heroArt, 'home-hero--'.($heroArt['kind'] ?? '') => $heroArt, 'home-hero--mask' => ! empty($heroArt['alpha'])])
                     @if ($heroArt) style="--hero-art: url('{{ $heroArt['url'] }}')" @endif aria-label="Live Event Dashboard">
                <div class="tactile-hero__top">
                    <div class="tactile-hero__clock-group">
                        <span class="tactile-hero__eyebrow">LIVE VENUE CLOCK</span>
                        <span class="tactile-hero__time" id="tactile-hero-time">{{ now()->format('H:i') }}</span>
                        @if ($event->starts_on)
                            <span class="tactile-hero__dates" id="tactile-hero-dates">{{ \App\Support\SocialKit::dates($event) }}</span>
                        @endif
                    </div>
                </div>

                {{-- Column 2: Next session / Active talk countdown dispatch ticket --}}
                <div class="tactile-hero__next" id="tactile-hero-next">
                    <div class="tactile-hero__next-info">
                        <span class="tactile-hero__next-meta" id="tactile-next-meta">SCHEDULE OVERVIEW</span>
                        <p class="tactile-hero__next-title" id="tactile-next-title">{{ count($sessions ?? []) }} sessions scheduled across all tracks</p>
                        <span class="tactile-hero__next-track" id="tactile-next-track">Main Stage &amp; Track Rooms</span>
                    </div>

                    <a href="{{ route('event.my-day', $event) }}" class="tactile-hero__view-btn" id="tactile-hero-view-btn" data-track="home_link_click" data-track-target="hero_view">
                        VIEW
                    </a>
                </div>

                {{-- Column 3: Offline Pass & Quick Hub Stub --}}
                <div class="tactile-hero__stub">
                    <div class="tactile-hero__stub-row">
                        <strong><span id="hub-saved-count">0</span> saved sessions</strong>
                        <span>{{ count($sessions ?? []) }} total talks &middot; Offline Cached</span>
                    </div>
                    <div class="tactile-hero__stub-links">
                        <a href="{{ route('event.my-day', $event) }}#mine" class="tactile-hero__stub-link" data-track="home_link_click" data-track-target="stub_my_day">My schedule &rarr;</a>
                        <a href="{{ route('event.explore', $event) }}#people" class="tactile-hero__stub-link" data-track="home_link_click" data-track-target="stub_people">People &rarr;</a>
                    </div>
                </div>
            </section>
        </div>

        {{-- Starting soon banner --}}
        <div id="starting-soon-banner" hidden></div>

        {{-- "Bring it from your last WordCamp" (bring-data.js) --}}
        <div id="bring-data" class="home-section" hidden></div>

        {{-- Section 1: People & Matches Horizontal Strip --}}
        <section class="people-strip event-section" aria-labelledby="people-strip-heading" data-seo-section="people-matches">
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="users" /></span>
                <h2 id="people-strip-heading" class="section-head__title">People to meet</h2>
                <a href="{{ route('event.explore', $event) }}#people" class="section-head__link" data-track="home_link_click" data-track-target="all_peers">All peers &rarr;</a>
            </div>

            <div class="people-strip__box">
                <div class="people-strip__row" id="people-strip-row">
                    <a href="{{ route('event.explore', $event) }}#people" class="people-strip__item" data-track="home_link_click" data-track-target="wave_explore">
                        <div class="people-strip__wave-btn" aria-label="Wave / Find Matches">
                            <x-attendee.line-icon name="plus" />
                        </div>
                        <span class="people-strip__name">Wave</span>
                    </a>

                    {{-- Dynamic peer avatars loaded by home.js --}}
                    <div id="people-strip-dynamic" style="display:contents"></div>
                </div>
            </div>
        </section>

        {{-- Section 2: Quick Actions Grid --}}
        <section class="action-grid event-section" aria-labelledby="action-grid-heading" data-seo-section="quick-actions">
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="zap" /></span>
                <h2 id="action-grid-heading" class="section-head__title">WordCamp toolkit</h2>
                <span class="section-head__desc">Everything to help you make the most of {{ $event->short_name ?: $event->display_name }}.</span>
            </div>

            <div class="action-grid__cells">
                <a href="{{ route('event.my-day', $event) }}" class="action-tile" data-track="home_link_click" data-track-target="hub_schedule">
                    <div class="action-tile__icon-box">
                        <x-attendee.line-icon name="calendar" />
                    </div>
                    <div class="action-tile__body">
                        <span class="action-tile__title">Schedule</span>
                        <span class="action-tile__subtitle">{{ count($sessions ?? []) }} talks &amp; tracks</span>
                    </div>
                </a>

                <a href="{{ route('event.my-day', $event) }}#mine" class="action-tile" data-track="home_link_click" data-track-target="hub_my_day">
                    <div class="action-tile__icon-box action-tile__icon-box--gold">
                        <x-attendee.line-icon name="clock" />
                    </div>
                    <div class="action-tile__body">
                        <span class="action-tile__title">My Day</span>
                        <span class="action-tile__subtitle">Your saved talks &amp; alerts</span>
                    </div>
                </a>

                <a href="{{ route('event.explore', $event) }}#sponsors" class="action-tile" data-track="home_link_click" data-track-target="hub_sponsors">
                    <div class="action-tile__icon-box">
                        <x-attendee.line-icon name="gift" />
                    </div>
                    <div class="action-tile__body">
                        <span class="action-tile__title">Deals &amp; Sponsors</span>
                        <span class="action-tile__subtitle">Attendee deals &amp; free steals</span>
                    </div>
                </a>

                <a href="{{ route('event.contribute', $event) }}" class="action-tile" data-track="home_link_click" data-track-target="hub_contribute">
                    <div class="action-tile__icon-box action-tile__icon-box--gold">
                        <x-attendee.line-icon name="award" />
                    </div>
                    <div class="action-tile__body">
                        <span class="action-tile__title">Contributor Day</span>
                        <span class="action-tile__subtitle">Find your table &amp; badges</span>
                    </div>
                </a>

                <a href="{{ route('event.explore', $event) }}#info" class="action-tile" data-track="home_link_click" data-track-target="hub_info">
                    <div class="action-tile__icon-box">
                        <x-attendee.line-icon name="map-pin" />
                    </div>
                    <div class="action-tile__body">
                        <span class="action-tile__title">Venue &amp; Info</span>
                        <span class="action-tile__subtitle">{{ $event->short_name ?: 'Wi-Fi, venue & maps' }}</span>
                    </div>
                </a>

                <a href="{{ route('event.camp-card', $event) }}" class="action-tile" data-track="home_link_click" data-track-target="hub_camp_card">
                    <div class="action-tile__icon-box action-tile__icon-box--gold">
                        <x-attendee.line-icon name="qr-code" />
                    </div>
                    <div class="action-tile__body">
                        <span class="action-tile__title">CampCard QR</span>
                        <span class="action-tile__subtitle">Swap contacts in one scan</span>
                    </div>
                </a>
            </div>
        </section>

        {{-- Legacy home-section hooks kept in canonical order for offline/home JS hydration without visual clutter --}}
        <div class="u-visually-hidden" aria-hidden="true" hidden>
            <section aria-labelledby="happening-now-heading" class="home-section">
                <h2 id="happening-now-heading">Happening now</h2>
                <div id="happening-now"></div>
            </section>

            <section aria-labelledby="up-next-heading" class="home-section">
                <h2 id="up-next-heading">Up next</h2>
                <div id="up-next"></div>
            </section>
        </div>

        {{-- First-timers guide card (shown smoothly inside tactile home) --}}
        <div class="start-here" id="start-here">
            <span class="start-here__art" aria-hidden="true"><img src="/media/icons/icon-192.png" alt="" width="64" height="64"></span>
            <div>
                <a class="start-here__link" href="{{ route('event.guide', $event) }}" data-track="guide_open" data-track-surface="home_start_here">
                    <span class="start-here__title">New to WordCamp? Start here</span>
                </a>
                <span class="start-here__desc">How the day flows, WordCamp lingo, and easy ways to meet people in a 5-minute read.</span>
                <span class="start-here__cta" aria-hidden="true">Read the guide &rarr;</span>
            </div>
            <button type="button" class="start-here__dismiss" id="start-here-dismiss" aria-label="Hide this guide card" data-track="start_here_dismiss"><x-attendee.line-icon name="x" /></button>
        </div>

        {{-- Hidden structured hydration targets kept in canonical DOM order for onboarding/home JS tests --}}
        <div class="u-visually-hidden" aria-hidden="true">
            <p id="suggested-action-title"></p>
            <p id="suggested-action-desc"></p>
            <div id="suggested-action"></div>
            <div id="people-discovery-home" data-explore-url="{{ route('event.explore', $event) }}"></div>
        </div>

        {{-- Quest & Plan Progress Card --}}
        <section aria-labelledby="progress-heading" class="home-section home-progress-card" data-seo-section="progress">
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="target" /></span>
                <h2 id="progress-heading" class="section-head__title">Day progress</h2>
                <span class="section-head__desc" id="progress-summary"></span>
            </div>
            <div class="progress" role="progressbar" aria-labelledby="progress-heading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="progress-track">
                <span class="progress__bar" id="progress-bar" style="width:0%"></span>
            </div>
        </section>

        {{-- Post-event photo album and recordings --}}
        @include('attendee.partials.memories-card', ['event' => $event])
    </main>

    @include('attendee.templates.home')
    @include('attendee.templates.discovery')

    <script type="application/json" id="home-data">{!! json_encode([
        'sessions' => $sessions,
        'quests' => $quests->map(fn ($q) => ['id' => $q->id, 'title' => $q->title, 'description' => $q->description]),
        'moments' => \App\Support\FirstTimerGuide::moments(),
        'sessionNow' => \App\Support\FirstTimerGuide::sessionNow(),
        'startsOn' => \App\Support\EventTime::firstDay($event),
        'endsOn' => ($event->ends_on ?? $event->starts_on)?->toDateString(),
        'pastEvents' => \App\Support\PastEvents::forHome($event),
        'timezone' => $event->timezone,
        'urls' => [
            'myDay' => route('event.my-day', $event),
            'guide' => route('event.guide', $event),
            'quest' => route('event.quest', $event),
            'contribute' => route('event.contribute', $event),
            'explore' => route('event.explore', $event),
            'campCard' => route('event.camp-card', $event),
        ],
    ], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) !!}</script>
</x-attendee-layout>

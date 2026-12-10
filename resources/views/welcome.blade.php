<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="campbuddy-events-version" content="{{ \App\Support\CatalogVersion::current() }}">
    <title>{{ config('campbuddy.name') }} | {{ config('campbuddy.tagline') }}</title>
    @include('attendee.partials.seo', [
        'seoTitle' => config('campbuddy.name').' | '.config('campbuddy.tagline'),
        'seoDescription' => 'Make the most out of your WordCamp with CampBuddy: meet people who share your interests, claim sponsor deals and free WordPress tools, plan the talks you want, and swap QR Camp Cards. Free, offline-ready, no sign-up.',
        'seoSchema' => [
            ...\App\Support\Seo::site(),
            \App\Support\Seo::faq(array_map(fn ($e) => [$e['q'], $e['a']], \App\Support\FirstTimerGuide::quickQuestions())),
            ($events ?? collect())->isNotEmpty() ? [
                '@type' => 'ItemList',
                'name' => 'Upcoming WordCamps',
                'itemListElement' => $events->values()->map(fn ($e, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'item' => \App\Support\Seo::event($e)])->all(),
            ] : null,
        ],
    ])

    @include('attendee.partials.head-meta', ['manifestUrl' => route('manifest', absolute: false)])

    @include('attendee.partials.analytics')

    @vite(['resources/css/fonts.css', 'resources/scss/main.scss', 'resources/js/attendee/app.js'])
</head>
<body class="app-shell" data-page-type="picker" data-seo-index="index" data-canonical-path="/">
    <div class="app-frame">
        @include('attendee.partials.desktop-notice')

        @include('attendee.partials.public-header')

        <main id="main-content" class="landing-main" tabindex="-1">
            @include('attendee.partials.announcement-banner')

            @php
                $featuredEvent = $featuredEvent ?? ($events ?? collect())->first();
                $featuredMeta = $featuredMeta ?? null;
                $spotlightsCollection = collect($heroSpotlights ?? []);
                $firstSpotlight = ($featuredEvent
                    ? $spotlightsCollection->firstWhere('event_id', $featuredEvent->id)
                    : null)
                    ?? $spotlightsCollection->first()
                    ?? [
                        'event_name' => $featuredEvent?->display_name ?? 'WordCamp Delhi 2026',
                        'event_logo' => $featuredEvent?->markUrl() ?? '/media/icons/icon-192.png',
                        'eyebrow' => 'Featured WordCamp',
                        'badge' => 'Featured Session',
                        'title' => 'Explore talks, speakers & rooms',
                        'meta' => 'Offline-ready multi-track schedule & Digital Camp Card',
                        'url' => $featuredEvent ? route('event.home', $featuredEvent) : '#find-your-camp',
                    ];
            @endphp

            {{-- The stage: page head + status board in one padded panel (layout/_surfaces.scss). --}}
            <div class="page-stage">
                {{-- The page standard: page head, then the status board (layout/_page.scss). --}}
                <x-attendee.page-head hub class="landing-hero" title-id="landing-hero-title">
                    @if ($featuredMeta && (($featuredMeta['avatars'] ?? []) !== [] || ($featuredMeta['roster'] ?? 0) > 0))
                        <x-slot:status>
                            <div class="hero-peer-proof">
                                @if (($featuredMeta['avatars'] ?? []) !== [])
                                    <div class="hero-avatar-stack" aria-hidden="true">
                                        @foreach ($featuredMeta['avatars'] as $av)
                                            <img src="{{ $av['photo'] }}" alt="" width="30" height="30" loading="eager" data-fallback="/media/icons/icon-192.png" onerror="this.onerror=null; this.src='/media/icons/icon-192.png';">
                                        @endforeach
                                    </div>
                                @endif
                                <p class="hero-peer-proof__text">
                                    @if (($featuredMeta['roster'] ?? 0) > 0 && ($featuredMeta['speakers'] ?? 0) > 0)
                                        <strong>{{ $featuredMeta['roster'] }} attendees &amp; {{ $featuredMeta['speakers'] }} speakers</strong> live in {{ $featuredEvent?->display_name }}
                                    @else
                                        <strong>{{ ($events ?? collect())->count() }} WordCamps</strong> synced offline
                                    @endif
                                </p>
                            </div>
                        </x-slot:status>
                    @endif

                    Make the <span class="page-head__highlight">most</span> out of <span class="page-head__mark page-head__mark--creative">this WordCamp</span>.

                    <x-slot:lead>
                        Meet new people who share your interests, claim sponsor deals and free tools, plan your talks, and swap QR Camp Cards &mdash; free, offline-ready, no sign-up.
                    </x-slot:lead>

                    {{-- landing-hero__actions: landing-bar.js tucks the bottom bar while these are on screen. --}}
                    <x-slot:actions class="landing-hero__actions">
                        @if ($featuredEvent)
                            <a class="btn btn--primary" href="{{ route('event.home', $featuredEvent) }}" data-track="picker_cta" data-track-target="featured_event">
                                <span>Open {{ $featuredEvent->display_name }}</span>
                                <span aria-hidden="true">&rarr;</span>
                            </a>
                        @endif
                        <a class="btn btn--outline" href="#find-your-camp" data-track="picker_cta" data-track-target="choose">
                            <span>Choose your WordCamp &darr;</span>
                        </a>
                        <a class="btn btn--outline" href="{{ route('guide') }}" data-track="guide_open" data-track-surface="picker">
                            <span>First-Timer Guide</span>
                        </a>
                    </x-slot:actions>

                    <x-slot:meta>
                        <li class="page-head__chip"><x-attendee.line-icon name="users" /> Meet new people</li>
                        <li class="page-head__chip"><x-attendee.line-icon name="tag" /> Deals &amp; free tools</li>
                        <li class="page-head__chip"><x-attendee.line-icon name="calendar" /> Plan your talks</li>
                        <li class="page-head__chip"><x-attendee.line-icon name="qr-code" /> 1-scan contact swap</li>
                    </x-slot:meta>
                </x-attendee.page-head>

                <section class="status-board" aria-label="Featured WordCamp">
                    {{-- Midnight Hall board: the featured WordCamp's spotlight (hero-spotlight.js) --}}
                    <div class="landing-hero__visual dispatch-board">
                        <script type="application/json" id="hero-spotlights-data">@json($heroSpotlights ?? [])</script>

                        <div class="hero-companion-stage hero-stage hero-stage--featured" id="hero-companion-stage">
                            <div class="hero-stage__header">
                                <div class="hero-stage__brand" id="hero-stage-event-brand">
                                    <img src="{{ $firstSpotlight['event_logo'] ?? '/media/icons/icon-192.png' }}" id="hero-stage-event-logo" alt="" width="36" height="36" class="hero-stage__event-logo" data-fallback="/media/icons/icon-192.png" onerror="this.onerror=null; this.src='/media/icons/icon-192.png';">
                                    <div class="hero-stage__brand-text">
                                        <div class="hero-stage__brand-eyebrow">
                                            <span class="live-dot live-dot--green live-dot--pulse" id="hero-stage-live-dot" aria-hidden="true" @if($firstSpotlight['is_over'] ?? false) style="display:none" @endif></span>
                                            <span id="hero-stage-event-eyebrow">{{ $firstSpotlight['eyebrow'] ?? 'Featured WordCamp' }}</span>
                                        </div>
                                        <span id="hero-stage-event-name" class="hero-stage__event-name" title="{{ $firstSpotlight['event_name'] ?? 'WordCamp Delhi 2026' }}">{{ $firstSpotlight['event_name'] ?? 'WordCamp Delhi 2026' }}</span>
                                    </div>
                                </div>

                                <div class="hero-stage__actions">
                                    <button type="button" class="hero-stage__shuffle-btn" id="hero-shuffle-btn" title="Shuffle community spotlight" aria-label="Shuffle community spotlight">
                                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
                                        </svg>
                                        <span>Cycle</span>
                                    </button>
                                </div>
                            </div>

                            {{-- Live Highlight Ticket --}}
                            <div class="hero-stage__card hero-stage__card--spotlight" id="hero-spotlight-card">
                                <div class="hero-stage__card-header">
                                    <span class="track-pill" id="hero-spotlight-badge">{{ $firstSpotlight['badge'] ?? 'Speaker Spotlight' }}</span>
                                    <span class="hero-stage__card-tag">Works offline</span>
                                </div>

                                <div class="hero-stage__talk-title" id="hero-spotlight-title">{{ $firstSpotlight['title'] ?? 'WordCamp Delhi 2026' }}</div>

                                <div class="hero-stage__speaker">
                                    <span class="speaker-avatar" id="hero-spotlight-avatar">
                                        @if (!empty($firstSpotlight['icon']))
                                            <x-attendee.line-icon :name="$firstSpotlight['icon']" />
                                        @else
                                            {{ !empty($firstSpotlight['title']) ? strtoupper(substr(trim($firstSpotlight['title']), 0, 2)) : '★' }}
                                        @endif
                                    </span>
                                    <span class="star-badge" id="hero-spotlight-meta">{{ $firstSpotlight['meta'] ?? 'Talks, deals, people & QR Camp Card' }}</span>
                                </div>

                                <div class="hero-stage__card-footer">
                                    <a href="{{ $firstSpotlight['url'] ?? '#find-your-camp' }}" class="hero-stage__view-btn" id="hero-spotlight-link">
                                        <span id="hero-spotlight-action">{{ ($firstSpotlight['type'] ?? '') === 'album' ? 'See the photo album' : 'Explore this WordCamp' }}</span>
                                        <span class="hero-stage__arrow" aria-hidden="true">&rarr;</span>
                                    </a>
                                </div>
                            </div>

                            {{-- Digital Camp Card Stub & Capabilities Rail --}}
                            <div class="dispatch-board__stub">
                                <div class="hero-stage__card hero-stage__card--card-swap">
                                    <div class="swap-row">
                                        <div class="qr-mini">
                                            <x-attendee.line-icon name="qr-code" />
                                        </div>
                                        <div class="swap-info">
                                            <strong>Digital Camp Card (QR)</strong>
                                            <span>
                                                @if ($featuredMeta && (($featuredMeta['sessions'] ?? 0) > 0 || ($featuredMeta['sponsors'] ?? 0) > 0))
                                                    {{ $featuredMeta['sessions'] }} Talks &middot; {{ $featuredMeta['sponsors'] }} Sponsors &middot; Instant QR Swap
                                                @else
                                                    Meet &amp; swap LinkedIn, site &amp; contacts in one scan
                                                @endif
                                            </span>
                                        </div>
                                        <span class="offline-tag">100% Free</span>
                                    </div>
                                </div>

                                <div class="hero-stage__chips" aria-label="Core Capabilities">
                                    <span class="stage-chip"><x-attendee.line-icon name="users" /> Meet People</span>
                                    <span class="stage-chip"><x-attendee.line-icon name="tag" /> Deals &amp; Steals</span>
                                    <span class="stage-chip"><x-attendee.line-icon name="calendar" /> My Schedule</span>
                                    <span class="stage-chip"><x-attendee.line-icon name="qr-code" /> Camp Card</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            {{-- Directory Section --}}
            <section id="find-your-camp" aria-labelledby="find-your-camp-heading" data-seo-section="events-directory">
                <div class="directory-bar">
                    <div class="section-head">
                        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="map" /></span>
                        <h2 id="find-your-camp-heading" class="section-head__title">Pick your WordCamp</h2>
                        <span class="section-head__desc">Pick your event to see talks, people to meet, and attendee deals &mdash; filtered to your region.</span>
                    </div>

                    <div class="directory-bar__tools">
                        @if (($events ?? collect())->isNotEmpty())
                            <div class="picker-filter" data-picker-filter hidden>
                                <div class="picker-filter__row">
                                    <label class="u-visually-hidden" for="picker-country">Country</label>
                                    <span class="picker-filter__select">
                                        <x-attendee.line-icon name="map-pin" class="picker-filter__icon" />
                                        <select id="picker-country" data-picker-country></select>
                                    </span>
                                    <button type="button" class="picker-filter__toggle" data-picker-toggle hidden></button>
                                </div>
                                <p class="picker-filter__status" data-picker-status aria-live="polite"></p>
                            </div>
                        @endif

                        {{-- Moving from a laptop or another phone happens inside a WordCamp (Explore → People,
                             device-transfer.js); this says how, in a native popover (no script). --}}
                        <button type="button" class="move-chip" popovertarget="move-device">
                            <x-attendee.line-icon name="refresh" /> Move from another device
                        </button>
                    </div>
                </div>

                <div id="move-device" class="move-sheet" popover role="dialog" aria-labelledby="move-device-title">
                    <div class="move-sheet__head">
                        <span class="move-sheet__marker" aria-hidden="true"><x-attendee.line-icon name="refresh" /></span>
                        <h3 id="move-device-title" class="move-sheet__title">Move CampBuddy from another device</h3>
                        <button type="button" class="move-sheet__close" popovertarget="move-device" popovertargetaction="hide" aria-label="Close"><x-attendee.line-icon name="x" /></button>
                    </div>
                    <p class="move-sheet__lead">Your Camp Card, discovery profile, saved sessions, quests and people to meet can move to this device.</p>
                    <ol class="move-sheet__steps">
                        <li><strong>Open your WordCamp here</strong> and go to Explore → People.</li>
                        <li><strong>Join attendee discovery and pick your name.</strong> It needs to be the name you linked on your other device.</li>
                        <li><strong>Tap “Bring it here”.</strong> CampBuddy shows a 6-digit code.</li>
                        <li><strong>Type the code on your other device.</strong> With CampBuddy open there, the request shows up within half a minute.</li>
                    </ol>
                    <p class="move-sheet__note">Everything moves here and is cleared from the other device.</p>
                </div>

                @if (($events ?? collect())->isEmpty())
                    <div class="card" style="text-align:center">
                        <p class="footer-note">No WordCamp is open yet. Events show up here a few weeks before they start. Until then, the <a href="{{ route('guide') }}" data-track="guide_open" data-track-surface="picker_intro">first-timer guide</a> is a good place to start.</p>
                    </div>
                @else
                    <div class="card-grid" data-picker-list>
                        @foreach ($events as $index => $event)
                            @php($isCompleted = isset($completed[$event->id]))
                            <x-attendee.event-card
                                :event="$event"
                                :is-completed="$isCompleted"
                                :country="$eventCountries[$event->id] ?? ''"
                                :country-name="$eventStats[$event->id]['country_name'] ?? ''"
                                :sessions-count="$eventStats[$event->id]['sessions'] ?? 0"
                                :date="$event->starts_on ? \App\Support\SocialKit::dates($event) : null"
                                :memory-links="$isCompleted ? \App\Support\EventMemories::links($event) : []"
                                :priority="$index < 4"
                            />
                        @endforeach
                    </div>

                    <button type="button" class="btn btn--outline picker-more" data-picker-more hidden></button>

                    @foreach ($events as $event)
                        @if (isset($completed[$event->id]))
                            @include('attendee.partials.thank-you', ['event' => $event])
                        @endif
                    @endforeach

                    <script type="application/json" id="picker-countries">{!! json_encode(['names' => (object) ($countryNames ?? []), 'zones' => (object) ($countryZones ?? [])], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
                @endif
            </section>

            {{-- Optional Quick Onboarding --}}
            <section id="onboarding-welcome" class="ob" aria-labelledby="onboarding-welcome-heading" data-seo-section="onboarding" hidden>
                <div class="onboarding-card">
                    {{-- A boarding pass (Platform Signs): the stub says what it costs, the body what you get. --}}
                    <div class="ob__intro" data-ob-intro>
                        <div class="ob__stub" aria-hidden="true">
                            <span class="ob__stub-label">Optional</span>
                            <span class="ob__stub-big">5</span>
                            <span class="ob__stub-unit">quick taps</span>
                            <span class="ob__stub-pips"><i></i><i></i><i></i><i></i><i></i></span>
                            <span class="ob__stub-label">~30 sec</span>
                        </div>
                        <div class="ob__intro-body">
                            <h2 class="form-group__title" id="onboarding-welcome-heading">Make CampBuddy yours</h2>
                            <p class="form-group__desc"><span class="u-visually-hidden">Optional, about 30 seconds. </span>Five quick taps so you walk in knowing which talks to catch, who to meet, and where to contribute. Everything stays on this phone.</p>
                            <ul class="ob__perks" role="list">
                                <li><x-attendee.line-icon name="calendar" /> Talks picked for you</li>
                                <li><x-attendee.line-icon name="users" /> People worth meeting</li>
                                <li><x-attendee.line-icon name="wrench" /> Your Contributor table</li>
                                <li><x-attendee.line-icon name="id-card" /> Camp Card ready to scan</li>
                            </ul>
                            <div class="onboarding-card__actions">
                                <button type="button" class="btn btn--outline" data-action="skip-all">Not now</button>
                                <button type="button" class="btn btn--primary" data-action="start">Let's go <x-attendee.line-icon name="arrow-right" /></button>
                            </div>
                        </div>
                    </div>

                    <div class="ob__flow" data-ob-flow hidden>
                        <div class="ob__top">
                            <ol class="ob__dots" aria-hidden="true" data-ob-dots>
                                @foreach (range(1, 5) as $n)
                                    <li class="ob__dot"></li>
                                @endforeach
                            </ol>
                            <p class="ob__count" data-ob-count role="status" aria-live="polite">Step 1 of 5</p>
                        </div>

                        <div class="ob__steps">
                            <div class="ob__step" data-step hidden>
                                <span class="ob__icon" aria-hidden="true"><x-attendee.line-icon name="sprout" /></span>
                                <h3 class="ob__q" tabindex="-1">Is this your first WordCamp?</h3>
                                <p class="ob__why">First-timers get beginner-friendly talks flagged and a short start-here guide.</p>
                                <input type="hidden" data-field="firstWordCamp" value="">
                                <div class="ob__choices" role="group" aria-label="Is this your first WordCamp?">
                                    <button type="button" class="ob__choice" data-choice="yes" aria-pressed="false"><x-attendee.line-icon name="sprout" /><span>Yes, first one!</span></button>
                                    <button type="button" class="ob__choice" data-choice="no" aria-pressed="false"><x-attendee.line-icon name="compass" /><span>No, I've been before</span></button>
                                </div>
                            </div>

                            <div class="ob__step" data-step hidden>
                                <span class="ob__icon" aria-hidden="true"><x-attendee.line-icon name="sparkles" /></span>
                                <h3 class="ob__q" id="ob-interests-label" tabindex="-1">What describes you?</h3>
                                <p class="ob__why">We use this to suggest talks, Contributor Day teams and people to meet.</p>
                                <div class="chip-group" role="group" aria-labelledby="ob-interests-label">
                                    @foreach (['developer', 'designer', 'content creator', 'site builder', 'community organizer', 'marketer', 'business owner', 'blogger', 'translator', 'speaker', 'student', 'mentor'] as $tag)
                                        <button type="button" class="chip" aria-pressed="false" data-tag="{{ $tag }}">{{ ucfirst($tag) }}</button>
                                    @endforeach
                                </div>
                                <p class="ob__hint"><span data-ob-picked>0</span> of 5 picked</p>
                            </div>

                            <div class="ob__step" data-step hidden>
                                <span class="ob__icon" aria-hidden="true"><x-attendee.line-icon name="wrench" /></span>
                                <h3 class="ob__q" tabindex="-1">Joining Contributor Day?</h3>
                                <p class="ob__why">A hands-on day improving WordPress. Beginners welcome. We will set up the Contribute page for you.</p>
                                <input type="hidden" data-field="attendingContributorDay" value="">
                                <div class="ob__choices" role="group" aria-label="Joining Contributor Day?">
                                    <button type="button" class="ob__choice" data-choice="yes" aria-pressed="false"><x-attendee.line-icon name="wrench" /><span>Yes</span></button>
                                    <button type="button" class="ob__choice" data-choice="no" aria-pressed="false"><x-attendee.line-icon name="coffee" /><span>Not this time</span></button>
                                </div>
                            </div>

                            <div class="ob__step" data-step hidden>
                                <span class="ob__icon" aria-hidden="true"><x-attendee.line-icon name="users" /></span>
                                <h3 class="ob__q" tabindex="-1">Who would you like to meet?</h3>
                                <p class="ob__why">It pre-fills your attendee profile and Camp Card. Nothing is shared unless you join discovery.</p>
                                <div class="form-field who-tags-field">
                                    <label class="form-field__label" for="ob-who-text">Looking to meet</label>
                                    <input type="hidden" id="ob-who" data-field="whoToMeet" value="">
                                    <div class="who-tags">
                                        <div class="who-tags__items"></div>
                                        <div class="who-tags__input-row">
                                            <input type="text" id="ob-who-text" class="who-tags__input" list="ob-who-datalist" placeholder="e.g. Plugin Developers, Agency Owners…" autocomplete="off">
                                            <button type="button" class="btn btn--compact btn--outline who-tags__add-btn" aria-label="Add entry">Add</button>
                                        </div>
                                    </div>
                                    <datalist id="ob-who-datalist">
                                        @foreach (['Plugin Developers', 'Agency Owners', 'Core Contributors', 'Freelancers', 'Designers & UI/UX', 'Theme Developers', 'Content Creators & Bloggers', 'Marketers & SEO Experts', 'WooCommerce Builders', 'Beginners & First-Timers', 'Students & Learners', 'Community Organizers', 'Educators & Trainers', 'Potential Clients & Partners', 'Hiring Managers', 'Job Seekers', 'QA & Testers', 'Accessibility Advocates', 'Hosting Providers', 'WordPress Enthusiasts'] as $suggestion)
                                            <option value="{{ $suggestion }}"></option>
                                        @endforeach
                                    </datalist>
                                    <div class="who-suggestions">
                                        <span class="who-suggestions__label">Quick suggestions:</span>
                                        <div class="who-suggestions__list">
                                            @foreach (['Plugin Developers', 'Agency Owners', 'Core Contributors', 'Designers & UI/UX', 'Freelancers', 'WooCommerce Builders', 'Job Seekers'] as $pill)
                                                <button type="button" class="who-suggestion-pill" data-suggest="{{ $pill }}">+ {{ $pill }}</button>
                                            @endforeach
                                        </div>
                                    </div>
                                    <p class="form-field__hint">Pick suggestions or type your own. Press Enter, comma or Add to add multiple.</p>
                                </div>
                                @include('attendee.partials.form-field', ['id' => 'ob-profession', 'label' => 'Your profession', 'placeholder' => 'e.g. WordPress Engineer', 'dataField' => 'profession', 'maxlength' => 100, 'errorLine' => false])
                            </div>

                            <div class="ob__step" data-step hidden>
                                <span class="ob__icon" aria-hidden="true"><x-attendee.line-icon name="link" /></span>
                                <h3 class="ob__q" tabindex="-1">Your WordPress.org name</h3>
                                <p class="ob__why">So people can find your profile from your Camp Card. Pasting the profile link works too.</p>
                                @include('attendee.partials.form-field', ['id' => 'ob-wporg', 'label' => 'WordPress.org username', 'placeholder' => 'e.g. yourname', 'dataField' => 'wporg', 'maxlength' => 120, 'errorLine' => false])
                            </div>
                        </div>

                        <div class="ob__nav">
                            <button type="button" class="btn btn--outline ob__back" data-action="back" hidden><x-attendee.line-icon name="chevron-left" /> Back</button>
                            <button type="button" class="ob__skip" data-action="skip">Skip</button>
                            <button type="button" class="btn btn--primary ob__next" data-action="next">Next <x-attendee.line-icon name="chevron-right" /></button>
                        </div>
                        <button type="button" class="ob__quit" data-action="skip-all">Skip all questions</button>
                    </div>

                    <div class="ob__done" data-ob-done hidden>
                        <span class="ob__icon ob__icon--done" aria-hidden="true"><x-attendee.line-icon name="party" /></span>
                        <h3 class="ob__q" tabindex="-1">You are set</h3>
                        <ul class="ob__summary" data-ob-summary></ul>
                        <button type="button" class="btn btn--primary btn--full" data-action="done">Choose my WordCamp <x-attendee.line-icon name="arrow-right" /></button>
                    </div>
                </div>
            </section>

            @include('attendee.partials.about-campbuddy', ['part' => 'steps'])

            @include('attendee.partials.about-campbuddy', ['part' => 'more'])
        </main>

        @include('attendee.partials.footer')

        <p class="footer-note landing-footer" data-app-only hidden>Event staff: <a href="{{ route('manager.login') }}">Event manager sign in</a> &middot; <a href="{{ route('login') }}">Admin sign in</a></p>

        @if (($events ?? collect())->isNotEmpty())
            <noscript><style>.landing-bottom-bar.is-tucked { transform: none; visibility: visible; }</style></noscript>
            <nav class="landing-bottom-bar is-tucked" aria-label="Continue">
                @if ($events->count() === 1)
                    <a href="{{ route('event.home', $events->first()) }}" class="btn btn--primary btn--full landing-bottom-bar__btn" data-track="select_event" data-track-event-slug="{{ $events->first()->slug }}"><span class="landing-bottom-bar__label">Open {{ $events->first()->display_name }}</span> <span aria-hidden="true">→</span></a>
                @else
                    <a href="#find-your-camp" class="btn btn--primary btn--full" data-track="home_link_click" data-track-target="find_your_camp">Choose your WordCamp ↓</a>
                @endif
            </nav>
        @endif
    </div>

    @include('attendee.templates.shared')
</body>
</html>

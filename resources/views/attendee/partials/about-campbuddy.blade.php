{{--
    "What is CampBuddy?" for the WordCamp picker ("/")
      $part = 'steps'  — 9 Superpowers CSS Slider (1 item per slide)
      $part = 'more'   — WPS Banner, FAQ
--}}
@if ($part === 'steps')
    {{-- The CampBuddy Line: nine tools as stations on one route (Platform Signs). The station strip is the
         slider's index (usp-slider.js: .usp-slider__dot[data-index], .usp-slide); each slide shows today's
         app on a phone (public/media/usps/v2, captured from the live UI). --}}
    @php
        $tools = [
        ['station' => 'Guide', 'icon' => 'book-open', 'title' => 'First-Timer Guide', 'hook' => 'First WordCamp? You’re in good hands.', 'desc' => 'Quick event overview, community glossary, and simple icebreakers so day one feels easy.', 'img' => '/media/usps/v2/guide.webp', 'alt' => 'The First-Timer Guide for WordCamp Delhi 2026 in CampBuddy', 'chips' => [['help-circle', 'Jargon Dictionary'], ['graduation-cap', 'College Fresher Tips'], ['coffee', 'Hallway Icebreakers']]],
        ['station' => 'Schedule', 'icon' => 'calendar', 'title' => 'Schedule & My Day', 'hook' => 'Never miss your favorite session.', 'desc' => 'Star talks across parallel rooms, see what is live now, and get 10-minute alerts.', 'img' => '/media/usps/v2/myday.webp', 'alt' => 'My Day: saved talks, alerts and the multi-track schedule', 'chips' => [['star', '1-Tap Star Bookmarks'], ['clock', '10-Min Hall Reminders'], ['calendar', 'Calendar Sync']]],
        ['station' => 'People', 'icon' => 'users', 'title' => 'Attendee Discovery', 'hook' => 'Find your tribe in the crowd.', 'desc' => 'Filter peers by shared interests and send mutual private waves with zero spam.', 'img' => '/media/usps/v2/people-discovery.webp', 'alt' => 'Explore: find people who match your interests', 'chips' => [['sparkles', 'Mutual Private Wave'], ['users', 'Interest Matching'], ['lock', 'Privacy-First']]],
        ['station' => 'Camp Card', 'icon' => 'camera', 'title' => 'Digital Camp Card', 'hook' => 'Ditch paper cards for one instant QR.', 'desc' => 'Share your QR badge from any phone camera with seven custom theme styles.', 'img' => '/media/usps/v2/camp-card.webp', 'alt' => 'A Camp Card in the Ticket style, ready to share by QR', 'chips' => [['camera', 'Native Camera Scan'], ['link', 'Direct Profile Link'], ['sparkles', '7 Card Themes']]],
        ['station' => 'Contribute', 'icon' => 'wrench', 'title' => 'Contributor Day', 'hook' => 'No coding experience? You belong here.', 'desc' => 'Find the right Contributor table in two quick taps — no coding required.', 'img' => '/media/usps/v2/contribute.webp', 'alt' => 'Contribute: find the Contributor Day table that fits you', 'chips' => [['compass', 'Team Matcher'], ['users', 'Table Locations'], ['sprout', 'Beginner Friendly']]],
        ['station' => 'Offline', 'icon' => 'zap', 'title' => '100% Offline & PWA', 'hook' => 'Venue Wi-Fi down? It keeps running.', 'desc' => 'Open once online so your schedule, guide, and Camp Card work without Wi-Fi.', 'img' => '/media/usps/v2/offline-ready.webp', 'alt' => 'The guide listing what works offline', 'chips' => [['lock', 'No Login Needed'], ['zap', 'Works Offline'], ['download', 'Installable PWA']]],
        ['station' => 'Memories', 'icon' => 'download', 'title' => 'Post-Event Memories', 'hook' => 'Event memories in a keepsake PDF.', 'desc' => 'Export attended talks, contacts, and notes as a single keepsake PDF after camp.', 'img' => '/media/usps/v2/thanks.webp', 'alt' => 'The Memories page for WordCamp Delhi 2026', 'chips' => [['download', '1-Click PDF Summary'], ['camera', 'Official Photos'], ['play', 'WordPress.tv Links']]],
        ['station' => 'Organizers', 'icon' => 'heart', 'title' => 'Zero-Setup Event Sync', 'hook' => 'A ready-to-deploy companion for organizers.', 'desc' => 'Automatically syncs schedules, speakers, and branding from WordCamp Central — free forever.', 'img' => '/media/usps/v2/for-organizers.webp', 'alt' => 'An event home, synced from the WordCamp’s own site', 'chips' => [['compass', 'WordCamp Central Sync'], ['clock', 'Auto Updates'], ['sparkles', 'Zero Setup']]],
        ['station' => 'Running late', 'icon' => 'clock', 'title' => 'Running Late Alerts', 'hook' => 'Sessions running 20 minutes late? Update in one tap.', 'desc' => 'Shift session times and send urgent notices to attendees’ phones in one tap.', 'img' => '/media/usps/v2/running-late.webp', 'alt' => 'My Day with a Running late notice', 'chips' => [['clock', '1-Tap Time Shift'], ['zap', 'Live Reminders'], ['sparkles', 'Push Notices']]],
    ];
    @endphp
    <section class="landing-usp hide-in-pwa" aria-labelledby="usp-heading">
        <div class="section-head">
            <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="compass" /></span>
            <h2 id="usp-heading" class="section-head__title">How CampBuddy helps you at WordCamp</h2>
            <span class="section-head__desc">Nine focused tools built for WordCamp day &mdash; free, zero login, offline-ready.</span>
        </div>

        <div class="usp-slider" id="usp-slider-root">
            <div class="usp-slider__controls">
                <button type="button" class="usp-slider__arrow usp-slider__arrow--prev" id="usp-slider-prev" aria-label="Previous tool">
                    <x-attendee.line-icon name="chevron-left" />
                </button>

                <div class="usp-slider__dots usp-line" id="usp-slider-dots" role="tablist" aria-label="CampBuddy tools">
                    @foreach ($tools as $i => $tool)
                        <button type="button" @class(['usp-slider__dot', 'is-active' => $i === 0]) data-index="{{ $i }}" role="tab" aria-selected="{{ $i === 0 ? 'true' : 'false' }}" aria-controls="usp-slide-{{ $i + 1 }}" aria-label="{{ $tool['title'] }}">
                            <span class="usp-line__stop" aria-hidden="true"></span>
                            <span class="usp-line__name">{{ $tool['station'] }}</span>
                        </button>
                    @endforeach
                </div>

                <button type="button" class="usp-slider__arrow usp-slider__arrow--next" id="usp-slider-next" aria-label="Next tool">
                    <x-attendee.line-icon name="chevron-right" />
                </button>
            </div>

            <div class="usp-track" id="usp-slider-track" role="region" aria-label="CampBuddy tools" tabindex="0">
                @foreach ($tools as $i => $tool)
                    <div class="usp-slide" id="usp-slide-{{ $i + 1 }}" data-index="{{ $i }}">
                        <article class="usp-card">
                            <div class="usp-card__media">
                                <div class="usp-card__phone">
                                    <img src="{{ $tool['img'] }}" alt="{{ $tool['alt'] }}" loading="lazy" decoding="async" width="280" height="360">
                                </div>
                            </div>
                            <div class="usp-card__content">
                                <span class="usp-card__icon" aria-hidden="true"><x-attendee.line-icon :name="$tool['icon']" /></span>
                                <h3 class="usp-card__title">{{ $tool['title'] }}</h3>
                                <p class="usp-card__hook">{{ $tool['hook'] }}</p>
                                <p class="usp-card__desc">{{ $tool['desc'] }}</p>
                                <ul class="usp-card__chips" role="list">
                                    @foreach ($tool['chips'] as [$chipIcon, $chipLabel])
                                        <li class="usp-chip"><x-attendee.line-icon :name="$chipIcon" /> {{ $chipLabel }}</li>
                                    @endforeach
                                </ul>
                            </div>
                        </article>
                    </div>
                @endforeach
            </div>
        </div>
    </section>
@else
    {{-- Section: Asymmetrical CampBuddy x WPSimplified Broadsheet Colophon --}}
    <section class="about-wps-banner" aria-labelledby="wps-partnership-title">
        <div class="about-wps-banner__inner">
            <div class="about-wps-banner__lead">
                <div class="about-wps-banner__badge">
                    <span class="live-dot live-dot--green"></span>
                    <span>Open Source Community Initiative</span>
                </div>
                <h3 id="wps-partnership-title" class="about-wps-banner__title">
                    CampBuddy &times; <a href="https://wpsimplified.in" target="_blank" rel="noopener">WPSimplified</a>
                </h3>
                <p class="about-wps-banner__desc">
                    Built for WordPress communities across India and beyond &mdash; free forever, zero login wall, and tuned for crowded conference halls.
                </p>
            </div>

            <div class="about-wps-banner__spec">
                <dl class="about-wps-banner__dl">
                    <dt>Cost</dt><dd>100% Free Forever</dd>
                    <dt>Account</dt><dd>None &mdash; stays on your phone</dd>
                    <dt>Offline</dt><dd>Full schedule &amp; QR badge cached</dd>
                </dl>
                <div class="about-wps-banner__actions">
                    <a href="{{ route('about') }}" class="btn btn--primary">
                        <span>How CampBuddy works</span>
                        <span aria-hidden="true">&rarr;</span>
                    </a>
                </div>
            </div>
        </div>
    </section>

    {{-- Section: Quick Questions FAQ --}}
    <section class="about-faq" aria-labelledby="about-faq-heading">
        <div class="section-head">
            <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="help-circle" /></span>
            <h2 id="about-faq-heading" class="section-head__title">Quick questions</h2>
            <span class="section-head__desc">Privacy, offline mode, and schedule syncing basics.</span>
        </div>
        <div class="guide-accordion">
            @foreach (\App\Support\FirstTimerGuide::quickQuestions() as ['q' => $q, 'a' => $a])
                <details class="guide-accordion__item" data-track-open="faq_open" data-track-question="{{ $q }}">
                    <summary>{{ $q }}</summary>
                    <p>{{ $a }}</p>
                </details>
            @endforeach
        </div>
    </section>
@endif

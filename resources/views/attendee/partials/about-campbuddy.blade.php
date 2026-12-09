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
        ['station' => 'Guide', 'icon' => 'book-open', 'title' => 'First-Timer Guide', 'hook' => 'First WordCamp? Walk in feeling like a regular.', 'desc' => 'Pick up WordCamp lingo, easy hallway icebreakers, and student tips in a 5-minute read.', 'img' => '/media/usps/v2/guide.webp', 'alt' => 'The First-Timer Guide for WordCamp Delhi 2026 in CampBuddy', 'chips' => [['help-circle', 'WordCamp Lingo'], ['graduation-cap', 'College Fresher Tips'], ['coffee', 'Hallway Icebreakers']]],
        ['station' => 'Schedule', 'icon' => 'calendar', 'title' => 'Personal Day Plan', 'hook' => 'Catch every talk you care about without clock-watching.', 'desc' => 'Star sessions across parallel rooms, see what is live right now, and get a 10-minute alert before yours starts.', 'img' => '/media/usps/v2/myday.webp', 'alt' => 'My Day: saved talks, alerts and the multi-track schedule', 'chips' => [['star', '1-Tap Bookmarks'], ['clock', '10-Min Reminders'], ['calendar', 'Add to Calendar']]],
        ['station' => 'People', 'icon' => 'users', 'title' => 'Meet New People', 'hook' => 'Meet people you actually want to talk to.', 'desc' => 'Find attendees who share your goals or skills and send a private wave — you only connect when both say yes.', 'img' => '/media/usps/v2/people-discovery.webp', 'alt' => 'Explore: find people who match your interests', 'chips' => [['sparkles', 'Mutual Private Wave'], ['users', 'Shared Interests'], ['lock', 'Zero Spam']] ],
        ['station' => 'Camp Card', 'icon' => 'camera', 'title' => 'Digital Camp Card', 'hook' => 'Swap contacts in one scan — never run out of cards.', 'desc' => 'Share your LinkedIn, WordPress.org profile, and website straight from your screen with seven card styles.', 'img' => '/media/usps/v2/camp-card.webp', 'alt' => 'A Camp Card in the Ticket style, ready to share by QR', 'chips' => [['camera', 'Works With Any Camera'], ['link', 'Social & Site Links'], ['sparkles', '7 Card Styles']]],
        ['station' => 'Contribute', 'icon' => 'wrench', 'title' => 'Contributor Day', 'hook' => 'Make your first WordPress contribution — no coding needed.', 'desc' => 'Answer two quick prompts to find the right table for your skills, from design and docs to testing and community.', 'img' => '/media/usps/v2/contribute.webp', 'alt' => 'Contribute: find the Contributor Day table that fits you', 'chips' => [['compass', 'Table Matcher'], ['users', 'Beginner Friendly'], ['sprout', 'Zero Code Needed']]],
        ['station' => 'Offline', 'icon' => 'zap', 'title' => 'Works Without Wi-Fi', 'hook' => 'Crowded hall Wi-Fi drops? Your day keeps moving.', 'desc' => 'Open your event once and keep your schedule, guide, and Camp Card ready in your pocket with zero login.', 'img' => '/media/usps/v2/offline-ready.webp', 'alt' => 'The guide listing what works offline', 'chips' => [['lock', 'No Sign-Up Needed'], ['zap', 'Works Offline'], ['download', 'Save to Home Screen']]],
        ['station' => 'Memories', 'icon' => 'download', 'title' => 'Post-Event Keepsake', 'hook' => 'Keep the talks, people, and photos long after camp ends.', 'desc' => 'Save your attended sessions, swapped contacts, and notes as a single PDF alongside official photos and talk videos.', 'img' => '/media/usps/v2/thanks.webp', 'alt' => 'The Memories page for WordCamp Delhi 2026', 'chips' => [['download', '1-Click PDF Summary'], ['camera', 'Official Photos'], ['play', 'Talk Recordings']]],
        ['station' => 'Deals & Info', 'icon' => 'heart', 'title' => 'Official Talks, Deals & Perks', 'hook' => 'Everything you need — straight from the official WordCamp.', 'desc' => 'Grab attendee-only sponsor deals, curated free WordPress tools, and fresh speaker and room info in one place.', 'img' => '/media/usps/v2/for-organizers.webp', 'alt' => 'An event home, synced from the WordCamp’s own site', 'chips' => [['tag', 'Sponsor Deals'], ['sparkles', 'Free Steals'], ['compass', 'Official Event Data']]],
        ['station' => 'Live Alerts', 'icon' => 'clock', 'title' => 'Live Schedule Updates', 'hook' => 'Hall running 20 minutes behind? Know before you walk over.', 'desc' => 'When organizers shift a session time or post an urgent notice, your day plan updates right on your phone.', 'img' => '/media/usps/v2/running-late.webp', 'alt' => 'My Day with a Running late notice', 'chips' => [['clock', 'Instant Time Shifts'], ['zap', 'Live Hall Status'], ['sparkles', 'Important Notices']]],
    ];
    @endphp
    <section class="landing-usp hide-in-pwa" aria-labelledby="usp-heading" data-seo-section="usp-tools">
        <div class="section-head">
            <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="compass" /></span>
            <h2 id="usp-heading" class="section-head__title">How CampBuddy helps you at WordCamp</h2>
            <span class="section-head__desc">Everything to help you meet people, catch the right talks, grab deals, and enjoy WordCamp &mdash; free, offline-ready, no sign-up.</span>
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
                    <div class="usp-slide" id="usp-slide-{{ $i + 1 }}" data-index="{{ $i }}" data-usp-key="{{ \Illuminate\Support\Str::slug($tool['station']) }}">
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
    <section class="about-wps-banner" aria-labelledby="wps-partnership-title" data-seo-section="wps-partnership">
        <div class="about-wps-banner__inner">
            <div class="about-wps-banner__lead">
                <div class="about-wps-banner__badge">
                    <span class="live-dot live-dot--green"></span>
                    <span>Free Community Project</span>
                </div>
                <h3 id="wps-partnership-title" class="about-wps-banner__title">
                    CampBuddy &times; <a href="https://wpsimplified.in" target="_blank" rel="noopener noreferrer">WPSimplified</a>
                </h3>
                <p class="about-wps-banner__desc">
                    Built so every WordCamp attendee &mdash; first-timer or regular &mdash; gets more out of the day without sign-ups, ads, or shaky hall Wi-Fi.
                </p>
            </div>

            <div class="about-wps-banner__spec">
                <dl class="about-wps-banner__dl">
                    <dt>Cost</dt><dd>100% Free, No Ads</dd>
                    <dt>Sign-up</dt><dd>None &mdash; stays on your phone</dd>
                    <dt>Works</dt><dd>Offline schedule, deals &amp; QR card</dd>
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
    <section class="about-faq" aria-labelledby="about-faq-heading" data-seo-section="faq">
        <div class="section-head">
            <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="help-circle" /></span>
            <h2 id="about-faq-heading" class="section-head__title">Quick questions</h2>
            <span class="section-head__desc">Everything you might want to know before opening your WordCamp.</span>
        </div>
        <div class="guide-accordion">
            @foreach (\App\Support\FirstTimerGuide::quickQuestions() as ['q' => $q, 'a' => $a])
                <details class="guide-accordion__item" data-seo-faq="item" data-track-open="faq_open" data-track-question="{{ $q }}">
                    <summary>{{ $q }}</summary>
                    <p>{{ $a }}</p>
                </details>
            @endforeach
        </div>
    </section>
@endif

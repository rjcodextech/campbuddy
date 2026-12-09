<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    @php
        $aboutTitle = 'About CampBuddy | Zero-Signup WordCamp Companion & Media Platform';
        $aboutDescription = 'CampBuddy is the free, offline-ready companion app and event media engine for WordCamps worldwide, proudly built by WPSimplified. Explore features for attendees, organizers, and media partnerships.';
    @endphp
    <title>{{ $aboutTitle }}</title>
    @include('attendee.partials.seo', [
        'seoTitle' => $aboutTitle,
        'seoDescription' => $aboutDescription,
        'seoOgType' => 'article',
        'seoSchema' => [
            \App\Support\Seo::guideArticle('About CampBuddy: The WordCamp Companion by WPSimplified', $aboutDescription),
            \App\Support\Seo::faq([
                ['What is CampBuddy?', 'CampBuddy is a free, zero-signup, offline-ready mobile companion designed specifically for WordCamp attendees, organizers, and media partners. Built by WPSimplified, it helps attendees navigate multi-track schedules, exchange digital contact cards via QR codes, find Contributor Day tables, and complete conference quests.'],
                ['Is CampBuddy free for attendees and organizers?', 'Yes, CampBuddy is 100% free and open to the WordPress community. There are no paid tiers, no ads, and no hidden subscriptions.'],
                ['Does CampBuddy require creating an account or downloading an app from the App Store?', 'No. CampBuddy requires zero account creation, zero email registration, and no password. It opens directly in any mobile web browser and can be installed to your home screen as a Progressive Web App (PWA). All personal data stays securely on your phone in IndexedDB.'],
                ['How does CampBuddy work offline on crowded venue Wi-Fi?', 'CampBuddy leverages Service Workers and client-side browser caching (IndexedDB). Once loaded, your schedule, starred sessions, guide, and digital Camp Card work without an internet connection. What needs a connection: attendee discovery, live announcements, sharing and forms (the full list is in the guide: campbuddy.club/guide#offline). Per-device rate limits ensure 1,000+ attendees sharing a single venue Wi-Fi NAT IP never face rate limit errors.'],
                ['How can WordCamp organizers list their event or partner as a media partner?', 'Organizers can connect their official WordCamp website schedule, enable real-time schedule delay broadcasts, send push announcements, and partner with WPSimplified for automated 1080x1920 social reels, video coverage, and social marketing kits.'],
            ]),
            \App\Support\Seo::breadcrumbs([['CampBuddy', route('home')], ['About CampBuddy', route('about')]]),
        ],
    ])

    @include('attendee.partials.head-meta', ['manifestUrl' => route('manifest', absolute: false)])
    @include('attendee.partials.analytics')
    @vite(['resources/css/fonts.css', 'resources/scss/main.scss', 'resources/js/attendee/app.js'])
</head>
<body class="app-shell" data-page-type="about" data-seo-index="index" data-canonical-path="{{ request()->getPathInfo() }}">
    <div class="app-frame">
        @include('attendee.partials.desktop-notice')

        @include('attendee.partials.public-header')

        <main id="main-content" class="landing-main site-main about-page" tabindex="-1">
            <div class="guide-doc-layout">
                {{-- Left Side: Sticky Navigation Menu --}}
                <aside class="guide-doc-sidebar" aria-label="Page Navigation">
                    <div class="guide-doc-sidebar__card">
                        <div class="guide-doc-sidebar__head">
                            <span class="guide-doc-sidebar__title">
                                <x-attendee.line-icon name="compass" />
                                <span>On This Page</span>
                            </span>
                        </div>
                        <nav class="guide-jump guide-jump--sidebar" aria-label="Page sections">
                            <a class="chip" href="#attendee-features"><x-attendee.line-icon name="sparkles" /> <span>Attendee Features</span></a>
                            <a class="chip" href="#organizer-features"><x-attendee.line-icon name="megaphone" /> <span>For Organizers</span></a>
                            <a class="chip" href="#core-promises"><x-attendee.line-icon name="heart" /> <span>Core Promises</span></a>
                            <a class="chip" href="#faq"><x-attendee.line-icon name="help-circle" /> <span>FAQ</span></a>
                        </nav>
                    </div>
                </aside>

                {{-- Right Side: Complete Page Content --}}
                <div class="guide-doc-content">
                    <x-attendee.page-head title-id="about-hero-title"
                        :trail="[['label' => 'Home', 'url' => route('home')], ['label' => 'About CampBuddy']]">
                        Make the most out of <span class="page-head__mark">every WordCamp</span>.

                        <x-slot:lead>
                            Meet people who share your interests, claim sponsor deals and free tools, plan your talks, and leave with real connections &mdash; all from your phone.
                        </x-slot:lead>

                        <x-slot:actions>
                            <a href="{{ route('home') }}#find-your-camp" class="btn btn--primary">
                                <span>Explore WordCamps</span>
                                <span aria-hidden="true">&rarr;</span>
                            </a>
                            <a href="#attendee-features" class="btn btn--outline">
                                <span>Core Features</span>
                                <span aria-hidden="true">&darr;</span>
                            </a>
                        </x-slot:actions>

                        <x-slot:meta>
                            <li class="page-head__chip"><x-attendee.line-icon name="users" /> Meet new people</li>
                            <li class="page-head__chip"><x-attendee.line-icon name="tag" /> Deals &amp; free tools</li>
                            <li class="page-head__chip"><x-attendee.line-icon name="calendar" /> Personal day plan</li>
                            <li class="page-head__chip"><x-attendee.line-icon name="qr-code" /> 1-scan contact swap</li>
                        </x-slot:meta>
                    </x-attendee.page-head>

            {{-- Section 1: Attendee Superpowers (Bento Grid) --}}
            <section id="attendee-features" class="guide-section" aria-labelledby="features-heading" data-seo-section="attendee-features">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="sparkles" /></span>
                    <h2 id="features-heading" class="section-head__title">Everything you need to enjoy WordCamp day</h2>
                    <span class="section-head__desc">Meet people, pick the best talks, claim attendee perks, and find your Contributor Day table.</span>
                </div>

                <div class="about-bento">
                    {{-- Bento Card 1: Multi-Track Schedule & My Day --}}
                    <div class="about-bento-card">
                        <span class="about-bento-card__badge">
                            <x-attendee.line-icon name="calendar" />
                            <span>Timetable Intelligence</span>
                        </span>
                        <h3 class="about-bento-card__title">Smart Schedule &amp; "My Day"</h3>
                        <p class="about-bento-card__text">
                            Star talks across parallel halls, see what is live now, and get 10-minute alerts.
                        </p>
                        <div class="about-bento-card__chips">
                            <span class="about-chip"><x-attendee.line-icon name="clock" /> Live Now Ribbon</span>
                            <span class="about-chip"><x-attendee.line-icon name="star" /> 1-Tap My Day</span>
                            <span class="about-chip"><x-attendee.line-icon name="siren" /> 10-Min Alert</span>
                        </div>
                    </div>

                    {{-- Bento Card 2: Digital Camp Card --}}
                    <div class="about-bento-card">
                        <span class="about-bento-card__badge">
                            <x-attendee.line-icon name="camera" />
                            <span>Paperless Networking</span>
                        </span>
                        <h3 class="about-bento-card__title">Digital Camp Card &amp; QR Swap</h3>
                        <p class="about-bento-card__text">
                            Share your QR badge from any phone camera &mdash; no paper cards or accounts needed.
                        </p>
                        <div class="about-bento-card__chips">
                            <span class="about-chip"><x-attendee.line-icon name="camera" /> Phone Camera Scan</span>
                            <span class="about-chip"><x-attendee.line-icon name="link" /> Direct LinkedIn</span>
                            <span class="about-chip"><x-attendee.line-icon name="sparkles" /> 7 Theme Styles</span>
                        </div>
                    </div>

                    {{-- Bento Card 3: Discovery & Hallway Quests --}}
                    <div class="about-bento-card">
                        <span class="about-bento-card__badge">
                            <x-attendee.line-icon name="users" />
                            <span>Community &amp; Icebreakers</span>
                        </span>
                        <h3 class="about-bento-card__title">Discovery &amp; Hallway Quests</h3>
                        <p class="about-bento-card__text">
                            Match by shared WordPress interests, send mutual waves, and check off camp quests.
                        </p>
                        <div class="about-bento-card__chips">
                            <span class="about-chip"><x-attendee.line-icon name="lock" /> Spam-Free</span>
                            <span class="about-chip"><x-attendee.line-icon name="users" /> Mutual Waves</span>
                            <span class="about-chip"><x-attendee.line-icon name="ticket" /> Quests</span>
                        </div>
                    </div>

                    {{-- Bento Card 4: Contributor Day Matchmaker --}}
                    <div class="about-bento-card">
                        <span class="about-bento-card__badge">
                            <x-attendee.line-icon name="wrench" />
                            <span>Open Source Contribution</span>
                        </span>
                        <h3 class="about-bento-card__title">Contributor Day in 3 Taps</h3>
                        <p class="about-bento-card__text">
                            Answer three quick prompts to find your matching Contributor table and table leads.
                        </p>
                        <div class="about-bento-card__chips">
                            <span class="about-chip"><x-attendee.line-icon name="wrench" /> Quick Matcher</span>
                            <span class="about-chip"><x-attendee.line-icon name="graduation-cap" /> Fresher Tips</span>
                            <span class="about-chip"><x-attendee.line-icon name="coffee" /> Table Intro</span>
                        </div>
                    </div>
                </div>
            </section>

            {{-- Section 2: For Organizers & Media --}}
            <section id="organizer-features" class="guide-section" aria-labelledby="organizer-heading" data-seo-section="organizer-features">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="megaphone" /></span>
                    <h2 id="organizer-heading" class="section-head__title">Operational calm for volunteer teams</h2>
                    <span class="section-head__desc">Real-time delay tools, push alerts, and automated social graphics.</span>
                </div>

                <div class="about-grid-3">
                    <div class="about-card">
                        <div class="about-card__icon about-card__icon--gold">
                            <x-attendee.line-icon name="clock" />
                        </div>
                        <h3 class="about-card__title">Live Delay Broadcaster</h3>
                        <p class="about-card__text">
                            Shift hall schedules in one tap when keynotes run long so every attendee stays synced.
                        </p>
                        <span class="about-card__stat">
                            <x-attendee.line-icon name="zap" /> Instant Timetable Shift
                        </span>
                    </div>

                    <div class="about-card">
                        <div class="about-card__icon about-card__icon--primary">
                            <x-attendee.line-icon name="megaphone" />
                        </div>
                        <h3 class="about-card__title">Lockscreen Web Push</h3>
                        <p class="about-card__text">
                            Send room changes, lunch calls, or urgent updates directly to attendee devices.
                        </p>
                        <span class="about-card__stat">
                            <x-attendee.line-icon name="siren" /> Instant Alerts
                        </span>
                    </div>

                    <div class="about-card">
                        <div class="about-card__icon about-card__icon--teal">
                            <x-attendee.line-icon name="camera" />
                        </div>
                        <h3 class="about-card__title">Automated Social Reels</h3>
                        <p class="about-card__text">
                            Export 1080&times;1920 speaker spotlights and schedule cards automatically.
                        </p>
                        <span class="about-card__stat">
                            <x-attendee.line-icon name="sparkles" /> Event Media Kit
                        </span>
                    </div>
                </div>
            </section>

            {{-- Section 3: The 3 Core Promises --}}
            <section id="core-promises" class="guide-section" aria-labelledby="promises-heading" data-seo-section="core-promises">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="shield-check" /></span>
                    <h2 id="promises-heading" class="section-head__title">Built around your WordCamp day</h2>
                    <span class="section-head__desc">Your data stays on your phone, there are zero ads, and everything keeps working even if venue Wi-Fi drops.</span>
                </div>

                <div class="about-grid-3">
                    <div class="about-card">
                        <div class="about-card__icon about-card__icon--teal">
                            <x-attendee.line-icon name="lock" />
                        </div>
                        <h3 class="about-card__title">Zero Sign-Up &amp; DPDPA 2023</h3>
                        <p class="about-card__text">
                            No passwords or email collection. Bookmarks, Camp Card, and notes stay locally on your phone.
                        </p>
                        <span class="about-card__stat">
                            <x-attendee.line-icon name="lock" /> On-Device Storage
                        </span>
                    </div>

                    <div class="about-card">
                        <div class="about-card__icon about-card__icon--primary">
                            <x-attendee.line-icon name="wifi" />
                        </div>
                        <h3 class="about-card__title">Works 100% Offline</h3>
                        <p class="about-card__text">
                            Cached as a PWA after one load so venue Wi-Fi drops never block your day.
                            <a href="{{ route('guide') }}#offline">Offline details</a>
                        </p>
                        <span class="about-card__stat">
                            <x-attendee.line-icon name="wifi" /> Service Worker Cached
                        </span>
                    </div>

                    <div class="about-card">
                        <div class="about-card__icon about-card__icon--gold">
                            <x-attendee.line-icon name="heart" />
                        </div>
                        <h3 class="about-card__title">Free Community Gift</h3>
                        <p class="about-card__text">
                            Built by WPSimplified as an open-source contribution &mdash; free forever for every WordCamp.
                        </p>
                        <span class="about-card__stat">
                            <x-attendee.line-icon name="heart" /> Zero Ads &middot; Free
                        </span>
                    </div>
                </div>
            </section>

            {{-- Section 4: Clear Answers FAQ --}}
            <section id="faq" class="guide-section" aria-labelledby="about-faq-heading" data-seo-section="faq">
                <div class="section-head">
                    <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="help-circle" /></span>
                    <h2 id="about-faq-heading" class="section-head__title">Frequently asked questions</h2>
                    <span class="section-head__desc">Quick answers on privacy, offline reliability, and listings.</span>
                </div>

                <div class="guide-accordion">
                    <details class="guide-accordion__item" data-track-open="faq_open" data-track-question="app_store">
                        <summary>Do attendees need to download an app from the App Store or Google Play?</summary>
                        <p>
                            No. CampBuddy is a Progressive Web App (PWA) that runs instantly in mobile Safari, Chrome, Firefox, or Samsung Internet. Attendees simply visit the website or scan an on-venue QR code. You can optionally tap "Add to Home Screen" to install it as an app without visiting an app store.
                        </p>
                    </details>

                    <details class="guide-accordion__item" data-track-open="faq_open" data-track-question="free_cost">
                        <summary>Is CampBuddy really 100% free?</summary>
                        <p>
                            Yes. CampBuddy is entirely free for both attendees and event organizers. There are no premium features, no subscriptions, and no paid unlockables. It is developed and sponsored by WPSimplified as a community gift.
                        </p>
                    </details>

                    <details class="guide-accordion__item" data-track-open="faq_open" data-track-question="add_event">
                        <summary>How can our WordCamp get listed on CampBuddy?</summary>
                        <p>
                            Any official WordCamp can be listed. Our platform automatically ingests the public schedule, speaker details, and sponsor lists directly from wordcamp.org. Organizers can reach out to <code>hello@wpsimplified.in</code> to verify and activate custom features like Live Delays and push alerts.
                        </p>
                    </details>

                    <details class="guide-accordion__item" data-track-open="faq_open" data-track-question="data_privacy">
                        <summary>What happens to my personal data after the event ends?</summary>
                        <p>
                            Your starred talks, Camp Card, and notes remain stored locally in your phone's browser cache. You can view your event memories at any time, export them to a PDF keepsake, or wipe all data immediately with the "Wipe Local Data" button in settings.
                        </p>
                    </details>
                </div>
            </section>

            {{-- Data Request & Grievance Complaint --}}
            @include('attendee.partials.data-request-section')

            {{-- Asymmetrical CampBuddy x WPSimplified Broadsheet Colophon --}}
            <section class="about-wps-banner" aria-labelledby="wps-partnership-title" data-seo-section="wps-partnership">
                <div class="about-wps-banner__inner">
                    <div class="about-wps-banner__lead">
                        <div class="about-wps-banner__badge">
                            <span class="live-dot live-dot--green"></span>
                            <span>Open Source Community Initiative</span>
                        </div>
                        <h3 id="wps-partnership-title" class="about-wps-banner__title">
                            CampBuddy &times; <a href="https://wpsimplified.in" target="_blank" rel="noopener noreferrer">WPSimplified</a>
                        </h3>
                        <p class="about-wps-banner__desc">
                            Simplifying WordPress for everyone. Built and maintained by WPSimplified as a free, open-source gift for the global WordPress community. Zero sign-up, zero ads, and 100% offline-ready for every WordCamp worldwide.
                        </p>
                    </div>

                    <div class="about-wps-banner__spec">
                        <dl class="about-wps-banner__dl">
                            <dt>Cost</dt><dd>100% Free Forever</dd>
                            <dt>Account</dt><dd>None &mdash; stays on your phone</dd>
                            <dt>Offline</dt><dd>Full schedule &amp; QR badge cached</dd>
                        </dl>
                        <div class="about-wps-banner__actions">
                            <a href="{{ route('home') }}#find-your-camp" class="btn btn--primary">
                                <span>Select Your WordCamp</span>
                                <span aria-hidden="true">&rarr;</span>
                            </a>
                            <a href="{{ route('guide') }}" class="btn btn--outline">
                                <span>First-Timer Guide</span>
                            </a>
                            <a href="https://wpsimplified.in" target="_blank" rel="noopener noreferrer" class="btn btn--outline">
                                <span>Visit WPSimplified</span>
                                <span aria-hidden="true">&rarr;</span>
                            </a>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </div>
</main>

        @include('attendee.partials.footer')
    </div>

    @include('attendee.templates.shared')
</body>
</html>

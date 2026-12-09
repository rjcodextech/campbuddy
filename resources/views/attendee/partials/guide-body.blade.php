{{--
    WordCamp 101 — the body of both Guide pages: the general one (/guide,
    $event null) and each event's own (/event/{slug}/guide), which also gets
    that event's practical details and live times (guide.js). Glossary and
    FAQ are native <details>, so they work offline and without JavaScript.
--}}
@php
    use App\Support\FirstTimerGuide;

    $event ??= null;
    $info = $event?->info ?? [];
    $webUrl = function (?string $v): ?string {
        $v = trim((string) $v);
        return preg_match('#^https?://\S+$#i', $v) === 1 ? $v : null;
    };
    $contactHref = function (?string $v): ?string {
        if (blank($v)) return null;
        if (filter_var($v, FILTER_VALIDATE_EMAIL)) return "mailto:{$v}";
        $digits = preg_replace('/[^\d+]/', '', $v);
        return strlen(preg_replace('/\D/', '', $digits)) >= 7 ? "tel:{$digits}" : null;
    };
    $practical = array_filter([
        ['map-pin', 'Venue', $info['venue'] ?? null, null],
        ['ticket', 'Registration', $info['registration_info'] ?? null, null],
        ['wifi', 'Wifi', $info['wifi'] ?? null, null],
        ['wrench', 'Contributor Day', $info['contributor_day_location'] ?? null, null],
        ['party', 'Social event', $info['social_event_info'] ?? null, null],
        ['siren', 'Need help?', $info['emergency_contact'] ?? null, $contactHref($info['emergency_contact'] ?? null)],
    ], fn ($row) => filled($row[2]));
    $cocUrl = $webUrl($info['code_of_conduct_url'] ?? null);
@endphp

<div class="guide-doc-layout{{ $event ? ' guide-doc-layout--event' : '' }}">
    {{-- Left Side: Sticky Navigation Menu --}}
    <aside class="guide-doc-sidebar" aria-label="Guide Navigation">
        <div class="guide-doc-sidebar__card">
            <div class="guide-doc-sidebar__head">
                <span class="guide-doc-sidebar__title">
                    <x-attendee.line-icon name="book-open" />
                    <span>Guide Sections</span>
                </span>
            </div>
            <nav class="guide-jump guide-jump--sidebar" aria-label="Guide sections">
                @if ($event && ($practical || $cocUrl))
                    <a class="chip" href="#guide-here" data-track="guide_section_jump" data-track-section="here">
                        <x-attendee.line-icon name="map-pin" />
                        <span>At this event</span>
                    </a>
                @endif
                <a class="chip" href="#guide-why" data-track="guide_section_jump" data-track-section="why">
                    <x-attendee.line-icon name="sparkles" />
                    <span>Superpowers</span>
                </a>
                <a class="chip" href="#guide-what" data-track="guide_section_jump" data-track-section="what">
                    <x-attendee.line-icon name="help-circle" />
                    <span>What is it?</span>
                </a>
                <a class="chip" href="#guide-day" data-track="guide_section_jump" data-track-section="day">
                    <x-attendee.line-icon name="calendar" />
                    <span>Your day</span>
                </a>
                <a class="chip" href="#guide-words" data-track="guide_section_jump" data-track-section="words">
                    <x-attendee.line-icon name="message-circle" />
                    <span>Words you'll hear</span>
                </a>
                <a class="chip" href="#guide-tips" data-track="guide_section_jump" data-track-section="tips">
                    <x-attendee.line-icon name="lightbulb" />
                    <span>Tips</span>
                </a>
                <a class="chip" href="#guide-students" data-track="guide_section_jump" data-track-section="students">
                    <x-attendee.line-icon name="graduation-cap" />
                    <span>Students</span>
                </a>
                <a class="chip" href="#guide-bring" data-track="guide_section_jump" data-track-section="bring">
                    <x-attendee.line-icon name="briefcase" />
                    <span>What to bring</span>
                </a>
                <a class="chip" href="#offline" data-track="guide_section_jump" data-track-section="offline">
                    <x-attendee.line-icon name="wifi" />
                    <span>Offline</span>
                </a>
                <a class="chip" href="#guide-faq" data-track="guide_section_jump" data-track-section="faq">
                    <x-attendee.line-icon name="help-circle" />
                    <span>FAQ</span>
                </a>
            </nav>
        </div>
    </aside>

    {{-- Right Side: Complete Page Content --}}
    <div class="guide-doc-content">
        <x-attendee.page-head title-id="guide-title"
            :trail="$event
                ? [['label' => $event->short_name ?: $event->display_name, 'url' => route('event.home', $event)], ['label' => 'WordCamp Guide']]
                : [['label' => 'Home', 'url' => route('home')], ['label' => 'WordCamp Guide']]">
            @if ($event)
                New to {{ $event->short_name ?: 'WordCamp' }}? <span class="page-head__mark">Start here.</span>
            @else
                Your first WordCamp? <span class="page-head__mark">Start here.</span>
            @endif

            <x-slot:lead>
                Walk in confident: how the day flows, easy ways to meet people, what to bring, and key WordCamp terms.
            </x-slot:lead>

            <x-slot:actions>
                <a href="#guide-what" class="btn btn--primary">
                    <span>Read WordCamp 101</span>
                    <span aria-hidden="true">&darr;</span>
                </a>
                <a href="{{ route('home') }}#find-your-camp" class="btn btn--outline">
                    <span>Select WordCamp</span>
                    <span aria-hidden="true">&rarr;</span>
                </a>
            </x-slot:actions>

            {{-- guide-hero__meta: LineIconsTest checks these chips carry line icons, not emoji. --}}
            <x-slot:meta class="guide-hero__meta">
                <li class="page-head__chip"><x-attendee.line-icon name="clock" /> 5-minute read</li>
                @if ($event && filled($event->venue))
                    <li class="page-head__chip"><x-attendee.line-icon name="map-pin" /> {{ $event->venue }}</li>
                @else
                    <li class="page-head__chip"><x-attendee.line-icon name="users" /> Meet people easily</li>
                @endif
                <li class="page-head__chip"><x-attendee.line-icon name="graduation-cap" /> Student &amp; fresher tips</li>
                <li class="page-head__chip"><x-attendee.line-icon name="coffee" /> Hallway icebreakers</li>
            </x-slot:meta>
        </x-attendee.page-head>

        {{-- The guide as a game (guide-play.js): a stamp per chapter, a level, the words quiz and the
             packing list. Hidden until the script runs; everything stays on this device. --}}
        @php
            $guideChapters = [
                ['what', 'guide-what', 'compass', 'What is it?'],
                ['day', 'guide-day', 'calendar', 'Your day'],
                ['words', 'guide-words', 'message-circle', 'Words'],
                ['tips', 'guide-tips', 'lightbulb', 'Tips'],
                ['students', 'guide-students', 'graduation-cap', 'Students'],
                ['bring', 'guide-bring', 'briefcase', 'What to bring'],
                ['offline', 'offline', 'wifi', 'Offline'],
                ['faq', 'guide-faq', 'help-circle', 'FAQ'],
            ];
        @endphp
        <section class="guide-passport" data-guide-passport hidden aria-labelledby="guide-passport-title">
            <div class="guide-passport__head">
                <div class="guide-passport__titles">
                    <span class="guide-passport__level" data-guide-level>Newcomer</span>
                    <h2 id="guide-passport-title" class="guide-passport__title">Your WordCamp passport</h2>
                    <p class="guide-passport__hint">Read a chapter to stamp it. Stamp all {{ count($guideChapters) }} and you're WordCamp-ready.</p>
                </div>
                <ul class="guide-passport__meters" role="list">
                    <li><strong data-guide-count="stamps">0</strong><span>/{{ count($guideChapters) }} stamps</span></li>
                    <li><strong data-guide-count="words">0</strong><span>/{{ count(FirstTimerGuide::glossary()) }} words</span></li>
                    <li><strong data-guide-count="bag">0</strong><span>/{{ count(FirstTimerGuide::bring()) }} packed</span></li>
                </ul>
            </div>

            <ol class="guide-passport__stamps" role="list">
                @foreach ($guideChapters as [$key, $anchor, $icon, $label])
                    <li>
                        <a class="guide-stamp" href="#{{ $anchor }}" data-guide-stamp="{{ $key }}">
                            <span class="guide-stamp__seal" aria-hidden="true"><x-attendee.line-icon :name="$icon" /></span>
                            <span class="guide-stamp__label">{{ $label }}</span>
                        </a>
                    </li>
                @endforeach
            </ol>

            <div class="guide-passport__done" data-guide-done hidden>
                <span class="guide-passport__badge" aria-hidden="true"><x-attendee.line-icon name="award" /></span>
                <p class="guide-passport__done-text"><strong>You're WordCamp-ready.</strong> Every chapter is stamped.</p>
                @if ($event)
                    <a class="btn btn--primary btn--compact" href="{{ route('event.my-day', $event) }}">Open My Day <span aria-hidden="true">&rarr;</span></a>
                @else
                    <a class="btn btn--primary btn--compact" href="{{ route('home') }}#find-your-camp">Find your WordCamp <span aria-hidden="true">&rarr;</span></a>
                @endif
            </div>

            <p class="guide-passport__foot">
                Saved on this device only.
                <button type="button" class="link-button" data-guide-reset>Start over</button>
            </p>
            <p class="u-visually-hidden" aria-live="polite" data-guide-live></p>
        </section>


@if ($event && ($practical || $cocUrl))
    <section id="guide-here" class="guide-section" data-track-section-view="here" aria-labelledby="guide-here-heading">
        <div class="section-head">
            <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="map-pin" /></span>
            <h2 id="guide-here-heading" class="guide-section__title">At {{ $event->display_name }}</h2>
            <span class="section-head__desc">Essential venue address, help desk, Wi-Fi, and safety details for this WordCamp</span>
        </div>
        <div class="guide-practical__grid">
            @foreach ($practical as [$icon, $label, $value, $href])
                @if ($href)
                    <a class="practical-card practical-card--link" href="{{ $href }}" data-track="useful_link_click" data-track-link-type="emergency">
                        <span class="practical-card__icon" aria-hidden="true"><x-attendee.line-icon :name="$icon" /></span>
                        <span class="practical-card__body">
                            <span class="practical-card__label">{{ $label }}</span>
                            <span class="practical-card__value">{{ $value }}</span>
                        </span>
                    </a>
                @else
                    <div class="practical-card">
                        <span class="practical-card__icon" aria-hidden="true"><x-attendee.line-icon :name="$icon" /></span>
                        <span class="practical-card__body">
                            <span class="practical-card__label">{{ $label }}</span>
                            <span class="practical-card__value">{{ $value }}</span>
                        </span>
                    </div>
                @endif
            @endforeach
            @if ($cocUrl)
                <a class="practical-card practical-card--link" href="{{ $cocUrl }}" target="_blank" rel="noopener" data-track="useful_link_click" data-track-link-type="code_of_conduct">
                    <span class="practical-card__icon" aria-hidden="true"><x-attendee.line-icon name="clipboard" /></span>
                    <span class="practical-card__body">
                        <span class="practical-card__label">Code of Conduct</span>
                        <span class="practical-card__value">The community standards that keep this WordCamp welcoming for everyone.</span>
                    </span>
                </a>
            @endif
        </div>
    </section>
@endif

<section id="guide-why" class="guide-section" aria-labelledby="guide-why-heading">
    <div class="card guide-why-card">
        <div class="section-head" style="margin-bottom:16px">
            <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="sparkles" /></span>
            <span class="u-eyebrow"><x-attendee.line-icon name="sparkles" /> Why Use CampBuddy?</span>
            <h2 id="guide-why-heading" class="guide-section__title" style="margin:4px 0 6px">Your 4 WordCamp Superpowers</h2>
            <p class="guide-section__desc" style="margin:0">Open CampBuddy on your phone once, and everything stays ready &mdash; even without internet.</p>
        </div>
        <div class="guide-superpowers-grid">
            <div class="superpower-col">
                <div class="superpower-icon"><x-attendee.line-icon name="calendar" /></div>
                <strong>1. Never Miss a Talk</strong>
                <span>Track halls live and star talks into My Day.</span>
            </div>
            <div class="superpower-col">
                <div class="superpower-icon"><x-attendee.line-icon name="qr-code" /></div>
                <strong>2. Swap Camp Cards in 2s</strong>
                <span>Share LinkedIn and links via QR &mdash; no paper cards.</span>
            </div>
            <div class="superpower-col">
                <div class="superpower-icon"><x-attendee.line-icon name="wrench" /></div>
                <strong>3. Find Contributor Tables</strong>
                <span>Quick skill quiz matches you to the right Contributor table.</span>
            </div>
            <div class="superpower-col">
                <div class="superpower-icon"><x-attendee.line-icon name="lock" /></div>
                <strong>4. 100% Offline &amp; Private</strong>
                <span>Zero login; data stays on-device (DPDP Act 2023). <a href="#offline">Offline info</a></span>
            </div>
        </div>
    </div>
</section>

<section id="guide-what" class="guide-section" data-guide-chapter="what" data-guide-chapter-label="What is it?" data-track-section-view="what" aria-labelledby="guide-what-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="compass" /></span>
        <span class="u-eyebrow"><x-attendee.line-icon name="compass" /> Overview</span>
        <h2 id="guide-what-heading" class="guide-section__title">What is a WordCamp?</h2>
        <span class="section-head__desc">A local, volunteer-run conference for everyone using WordPress.</span>
    </div>
    <div class="card guide-prose guide-what-card">
        <div class="guide-what-body">
            <p>A <strong>WordCamp</strong> is an affordable local conference around WordPress, organized entirely by <strong>community volunteers</strong> &mdash; no experience level required.</p>
            <p><strong>Sponsors</strong> subsidize tickets so students, writers, designers, developers, and business owners can all learn and connect in the hallway track.</p>
        </div>
        <div class="guide-what-highlights">
            <div class="highlight-chip"><x-attendee.line-icon name="heart" /> Volunteer-Organized</div>
            <div class="highlight-chip"><x-attendee.line-icon name="ticket" /> Subsidized Tickets</div>
            <div class="highlight-chip"><x-attendee.line-icon name="users" /> All Skill Levels</div>
        </div>
    </div>
</section>

<section id="guide-day" class="guide-section" data-guide-chapter="day" data-guide-chapter-label="Your day" data-track-section-view="day" aria-labelledby="guide-day-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="calendar" /></span>
        <span class="u-eyebrow"><x-attendee.line-icon name="clock" /> Conference Timeline</span>
        <h2 id="guide-day-heading" class="guide-section__title">How the day usually goes</h2>
        <span class="section-head__desc">
            Every WordCamp is a little different, but most follow this shape.
            @if ($event)
                Where we could find it in this event's schedule, you'll see the real time.
            @endif
        </span>
    </div>
    <ol class="guide-timeline">
        @foreach (FirstTimerGuide::day() as $step)
            <li class="guide-step" data-guide-match="{{ implode('|', $step['match']) }}" data-guide-talk="{{ ($step['talk'] ?? false) ? '1' : '0' }}">
                <span class="guide-step__icon" aria-hidden="true"><x-attendee.line-icon :name="$step['icon']" /></span>
                <div class="guide-step__body">
                    <h3 class="guide-step__title">{{ $step['title'] }}</h3>
                    <p class="guide-step__when" data-guide-when hidden></p>
                    <p class="guide-step__what">{{ $step['what'] }}</p>
                    <p class="guide-step__tip"><strong>Tip:</strong> {{ $step['tip'] }}</p>
                </div>
            </li>
        @endforeach
    </ol>
</section>

<section id="guide-words" class="guide-section" data-guide-chapter="words" data-guide-chapter-label="Words" data-track-section-view="words" aria-labelledby="guide-words-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="message-circle" /></span>
        <span class="u-eyebrow"><x-attendee.line-icon name="book-open" /> Community Glossary</span>
        <h2 id="guide-words-heading" class="guide-section__title">Words you'll hear</h2>
        <span class="section-head__desc">Tap any word to see what it means in plain English</span>
    </div>
    <div class="guide-accordion guide-accordion--terms" data-guide-words>
        @foreach (FirstTimerGuide::glossary() as $entry)
            <details class="guide-accordion__item" data-track-open="glossary_open" data-track-term="{{ $entry['term'] }}">
                <summary>{{ $entry['term'] }}</summary>
                <p>{{ $entry['meaning'] }}</p>
            </details>
        @endforeach
    </div>
</section>

<section id="guide-tips" class="guide-section" data-guide-chapter="tips" data-guide-chapter-label="Tips" data-track-section-view="tips" aria-labelledby="guide-tips-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="lightbulb" /></span>
        <span class="u-eyebrow"><x-attendee.line-icon name="sparkles" /> Hallway Wisdom</span>
        <h2 id="guide-tips-heading" class="guide-section__title">Tips from WordCamp regulars</h2>
        <span class="section-head__desc">Small habits that make the day twice as fun and relaxing</span>
    </div>
    <div class="guide-tips">
        @foreach (FirstTimerGuide::tips() as $tip)
            <div class="guide-tip">
                <span class="guide-tip__icon" aria-hidden="true"><x-attendee.line-icon :name="$tip['icon']" /></span>
                <div>
                    <h3 class="guide-tip__title">{{ $tip['title'] }}</h3>
                    <p class="guide-tip__text">{{ $tip['text'] }}</p>
                </div>
            </div>
        @endforeach
    </div>
</section>

<section id="guide-students" class="guide-section" data-guide-chapter="students" data-guide-chapter-label="Students" data-track-section-view="students" aria-labelledby="guide-students-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="graduation-cap" /></span>
        <h2 id="guide-students-heading" class="guide-section__title">For college students</h2>
    </div>
    <p class="guide-section__desc">For the price of a ticket you get a day of practical talks, a chance to work on real open-source code, and a room full of people who hire.</p>
    <div class="guide-tips">
        @foreach (FirstTimerGuide::students() as $tip)
            <div class="guide-tip">
                <span class="guide-tip__icon" aria-hidden="true"><x-attendee.line-icon :name="$tip['icon']" /></span>
                <div>
                    <h3 class="guide-tip__title">{{ $tip['title'] }}</h3>
                    <p class="guide-tip__text">{{ $tip['text'] }}</p>
                </div>
            </div>
        @endforeach
    </div>
    <div class="card guide-student-intro">
        <p class="u-eyebrow">Your 15-second intro</p>
        <p class="guide-student-intro__line">{{ FirstTimerGuide::studentIntro() }}</p>
        <p class="footer-note" style="text-align:left;margin:0">End with a question. Then it's their turn to talk, and the conversation keeps going.</p>
    </div>
</section>

<section id="guide-bring" class="guide-section" data-guide-chapter="bring" data-guide-chapter-label="What to bring" data-track-section-view="bring" aria-labelledby="guide-bring-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="briefcase" /></span>
        <span class="u-eyebrow"><x-attendee.line-icon name="check-square" /> Packing Checklist</span>
        <h2 id="guide-bring-heading" class="guide-section__title">What to bring</h2>
        <span class="section-head__desc">Essentials to keep in your conference day bag</span>
    </div>
    <ul class="card guide-bring" data-guide-bag>
        @foreach (FirstTimerGuide::bring() as $item)
            <li><label class="guide-bag__item"><input type="checkbox" data-guide-bag-item="{{ $item }}"> <span>{{ $item }}</span></label></li>
        @endforeach
    </ul>
</section>

@include('attendee.partials.offline-explainer')

<section id="guide-faq" class="guide-section" data-seo-section="guide-faq" data-guide-chapter="faq" data-guide-chapter-label="FAQ" data-track-section-view="faq" aria-labelledby="guide-faq-heading">
    <div class="section-head">
        <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="help-circle" /></span>
        <span class="u-eyebrow"><x-attendee.line-icon name="help-circle" /> Common Concerns</span>
        <h2 id="guide-faq-heading" class="guide-section__title">Questions newcomers ask</h2>
        <span class="section-head__desc">Real answers to what first-timers worry about</span>
    </div>
    <div class="guide-accordion">
        @foreach (FirstTimerGuide::faq() as $entry)
            <details class="guide-accordion__item" data-seo-faq="item" data-track-open="faq_open" data-track-question="{{ $entry['q'] }}">
                <summary>{{ $entry['q'] }}</summary>
                <p>{{ $entry['a'] }}</p>
            </details>
        @endforeach
    </div>
</section>

<section class="guide-section guide-next" data-seo-section="guide-next" aria-labelledby="guide-next-heading">
    <h2 id="guide-next-heading" class="guide-section__title">Ready? Three small steps</h2>
    @if ($event)
        <div class="guide-next__list">
            <a class="action-card action-card--wide" href="{{ route('event.my-day', $event) }}" data-track="guide_next_click" data-track-target="my_day">
                <span class="action-card__icon" aria-hidden="true"><x-attendee.line-icon name="star" /></span>
                <span><span class="action-card__title">Save 3 sessions you'd enjoy</span><span class="action-card__desc">Tap the star on a session in My Day. Look for "Beginner friendly".</span></span>
            </a>
            <a class="action-card action-card--wide" href="{{ route('event.quest', $event) }}" data-track="guide_next_click" data-track-target="quest">
                <span class="action-card__icon" aria-hidden="true"><x-attendee.line-icon name="compass" /></span>
                <span><span class="action-card__title">Start your Quest</span><span class="action-card__desc">Small, friendly challenges that make meeting people easy.</span></span>
            </a>
            <a class="action-card action-card--wide" href="{{ route('event.camp-card', $event) }}" data-track="guide_next_click" data-track-target="camp_card">
                <span class="action-card__icon" aria-hidden="true"><x-attendee.line-icon name="id-card" /></span>
                <span><span class="action-card__title">Make your Camp Card</span><span class="action-card__desc">A digital badge people can scan to stay in touch.</span></span>
            </a>
        </div>
    @else
        <a class="btn btn--primary btn--full" href="{{ route('home') }}#find-your-camp" data-track="home_link_click" data-track-target="find_your_camp">Choose your WordCamp →</a>
    @endif
</section>
    </div>
</div>

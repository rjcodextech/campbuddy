<x-attendee-layout :event="$event" title="My Day">
    @include('attendee.partials.topbar')

    <main id="main-content" class="event-inner-main" tabindex="-1">
        <div class="section-head section-head--page">
            <span class="section-head__context">{{ $event->short_name ?: $event->display_name }} &middot; Schedule</span>
            <h1 class="section-head__title">My Day</h1>
            <span class="section-head__desc">Browse all tracks, star your talks, and switch to My schedule on camp day.</span>
        </div>

        @include('attendee.partials.delay-banner')

        {{-- Schedule Health Banner --}}
        <div class="schedule-health" id="schedule-health-banner">
            <div class="schedule-health__row">
                <div class="schedule-health__metrics">
                    <span class="schedule-health__metric-item">
                        <x-attendee.line-icon name="calendar" />
                        <span id="sh-saved-count">0 saved</span>
                    </span>
                    <span>&middot;</span>
                    <span class="schedule-health__metric-item">
                        <x-attendee.line-icon name="clock" />
                        <span id="sh-hours">0m planned</span>
                    </span>
                    <span>&middot;</span>
                    <span class="schedule-health__metric-item" id="sh-conflict-metric">
                        <span id="sh-conflicts" style="color:var(--brand-text, #c22d13)">0 conflicts</span>
                    </span>
                </div>

                <button type="button" class="schedule-health__toggle" id="sh-alerts-toggle" data-track="schedule_alerts_toggle">
                    <x-attendee.line-icon name="bell" />
                    <span id="sh-alerts-text">10m Prior Alerts</span>
                </button>
            </div>
        </div>

        {{-- Conflict Warning Card --}}
        <div class="conflict-card" id="schedule-conflict-card" hidden>
            <x-attendee.line-icon name="alert-triangle" />
            <div class="conflict-card__body">
                <h3 class="conflict-card__title">Overlapping Bookmarked Sessions</h3>
                <p class="conflict-card__desc" id="sh-conflict-desc">
                    You have saved sessions running at the same time. Switch to "My schedule" to compare tracks or resolve overlaps.
                </p>
            </div>
        </div>

        {{-- MD1: two distinct views, not a blended filtered list. --}}
        <div role="tablist" aria-label="Schedule view" class="tab-strip">
            <button type="button" class="btn btn--compact" data-view-tab="full" role="tab" aria-selected="true">Full schedule</button>
            <button type="button" class="btn btn--compact btn--outline" data-view-tab="mine" role="tab" aria-selected="false">My schedule</button>
        </div>

        <div data-view-panel="full">
            <label class="u-visually-hidden" for="session-search">Search sessions or speakers</label>
            <input type="search" id="session-search" class="search-input" placeholder="Search sessions or speakers…">

            <div class="my-day-controls">
                <div id="day-filters" class="my-day-filter-row" data-label="Day" role="group" aria-label="Filter by day" hidden></div>
                {{-- Track / Type / Topic stay folded away until wanted — on a phone
                four rows of chips pushed the schedule itself off the first screen. --}}
                <details class="filters-panel" id="more-filters" data-track-open="schedule_filters_open">
                    <summary class="filters-panel__toggle">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
                        More filters
                        <span class="filters-panel__count" id="more-filters-count" hidden></span>
                    </summary>
                    <div id="track-filters" class="my-day-filter-row" data-label="Track" role="group" aria-label="Filter by track"></div>
                    <div id="type-filters" class="my-day-filter-row" data-label="Type" role="group" aria-label="Filter by type"></div>
                    <div id="topic-filters" class="my-day-filter-row" data-label="Topic" role="group" aria-label="Filter by topic" hidden></div>
                </details>
            </div>

            <div id="full-schedule-list"></div>
        </div>

        {{-- My schedule is the attendee's plan: saved talks plus people to meet,
        each ticked off as the day goes (my-day.js, plan.js). --}}
        <div data-view-panel="mine" hidden>
            <div id="plan-summary"></div>
            <section id="plan-people" aria-labelledby="plan-people-heading"></section>
            <h2 class="plan-section-title" id="plan-sessions-heading">Talks &amp; sessions</h2>
            <div id="my-schedule-list"></div>
        </div>
    </main>

    @include('attendee.templates.my-day')

    <script type="application/json" id="my-day-data">{!! json_encode([
        'sessions' => $sessions,
        'speakers' => $speakers,
    ], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) !!}</script>
</x-attendee-layout>

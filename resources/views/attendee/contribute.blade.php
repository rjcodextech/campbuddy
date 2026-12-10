<x-attendee-layout :event="$event" title="Contribute">
    @include('attendee.partials.topbar')

    <main id="main-content" class="event-inner-main" tabindex="-1">
        <x-attendee.page-head :trail="[['label' => $event->short_name ?: $event->display_name, 'url' => route('event.home', $event)], ['label' => 'Contributor Day']]">
            Find Your Contributor Table
            <x-slot:lead>
                No coding needed &mdash; writers, designers, organizers, and students all make a real impact.
                <strong>Students:</strong> contributions show on your WordPress.org profile for your CV.
            </x-slot:lead>
        </x-attendee.page-head>

        {{-- The picker's "Interested in Contributor Day?" answer, shown and changeable
        here (contribute.js; saved back to the onboarding answers on this device). --}}
        <div id="contrib-day" class="card contrib-block">
            <p class="form-group__title" id="contrib-day-label">Going to Contributor Day?</p>
            <p class="form-group__desc" aria-live="polite" data-contrib-day-note>Every Contributor Day table welcomes beginners.</p>
            <div class="chip-group" role="group" aria-labelledby="contrib-day-label" style="margin-bottom:0">
                <button type="button" class="chip" aria-pressed="false" data-contrib-day="yes">Yes</button>
                <button type="button" class="chip" aria-pressed="false" data-contrib-day="">Not sure yet</button>
                <button type="button" class="chip" aria-pressed="false" data-contrib-day="no">Not this time</button>
            </div>
        </div>

        <div id="contrib-questions" class="card contrib-block">
            <p class="form-group__title" id="contrib-tags-label">What kind of work do you enjoy?</p>
            <p class="form-group__desc">Pick your interests or skip straight to matching tables.</p>
            <div class="chip-group" id="contrib-tags" role="group" aria-labelledby="contrib-tags-label"></div>
            <button type="button" class="btn btn--primary btn--full" id="contrib-see-teams">See my matches</button>
        </div>

        <div id="contrib-results" class="event-section" hidden>
            <div class="contributor-result">
                <p class="footer-note" style="text-align:left;margin:0 0 8px">Your opening line. Really, this is enough:</p>
                <p class="mission-big u-text-lg" style="margin:0">"Hi, this is my first Contributor Day. Can you help me get started?"</p>
            </div>
            <div id="contrib-team-list" class="contrib-team-list"></div>
            <button type="button" class="btn btn--outline btn--full contrib-retry-btn" id="contrib-retry">Answer again</button>
        </div>

        {{-- Filled by contribute.js when the organizers entered tables; hidden otherwise. --}}
        <section id="contrib-tables" class="card contrib-tables event-section" data-seo-section="contributor-tables" aria-labelledby="contrib-tables-title" hidden>
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="wrench" /></span>
                <h2 class="section-head__title" id="contrib-tables-title">Tables at this WordCamp</h2>
                <span class="section-head__desc">Where each team sits on Contributor Day, and who to say hi to.</span>
            </div>
            <ul class="contrib-tables__list" id="contrib-tables-list"></ul>
        </section>

        <section id="contrib-all-teams" class="event-section" data-seo-section="contributor-teams" aria-labelledby="contrib-all-heading">
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="columns" /></span>
                <h2 id="contrib-all-heading" class="section-head__title contrib-all-title">All contributor teams</h2>
            </div>
            <div id="contrib-all-list"></div>
        </section>
    </main>

    {{-- Filled in (slots only) each time a team is opened — contribute.js --}}
    <dialog id="contrib-team-detail">
        <div class="dialog-card">
            <p class="badge">
                <span data-slot="badge-technical">Technical background helps</span>
                <span data-slot="badge-plain">No technical background needed</span>
            </p>
            <h2 style="margin:10px 0 4px"><span data-slot="emoji"></span> <span data-slot="name"></span></h2>
            <p data-slot="description"></p>

            <p style="font-weight:700;margin-top:14px">Who it suits</p>
            <p class="footer-note" style="text-align:left" data-slot="who-it-suits"></p>

            <p style="font-weight:700;margin-top:14px">A beginner-friendly task</p>
            <p class="footer-note" style="text-align:left" data-slot="beginner-task"></p>

            <p style="font-weight:700;margin-top:14px">At their table</p>
            <p class="footer-note" style="text-align:left" data-slot="at-the-table"></p>

            <div data-slot="where">
                <p style="font-weight:700;margin-top:14px">Find the table</p>
                <p class="footer-note" style="text-align:left" data-slot="where-text"></p>
            </div>

            <div data-slot="team-pointers" hidden style="margin-top:14px">
                <p style="font-weight:700;margin-bottom:6px">What you can do</p>
                <ul class="contrib-table__pointers" data-slot="team-pointers-list"></ul>
            </div>

            <div data-slot="team-leads" hidden style="margin-top:14px">
                <p style="font-weight:700;margin-bottom:8px">Table Leads</p>
                <div data-slot="team-leads-list"></div>
            </div>

            <div style="margin-top:18px;display:flex;justify-content:flex-end">
                <button type="button" class="btn btn--primary" data-action="close">Got it</button>
            </div>
        </div>
    </dialog>

    @include('attendee.templates.contribute')

    <script type="application/json" id="contribute-data">{!! json_encode([
        'contributorDayQuestId' => $contributorDayQuestId,
        'tables' => $tables ?? [],
    ], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) !!}</script>
</x-attendee-layout>

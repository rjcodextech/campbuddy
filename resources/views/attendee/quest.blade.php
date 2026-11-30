<x-attendee-layout :event="$event" title="Quest">
    @include('attendee.partials.topbar')

    <main id="main-content" class="event-inner-main" tabindex="-1">
        <x-attendee.page-head :trail="[['label' => $event->short_name ?: $event->display_name, 'url' => route('event.home', $event)], ['label' => 'Hallway Quests']]">
            Quest
            <x-slot:lead id="quest-progress-summary"></x-slot:lead>
        </x-attendee.page-head>
        <div class="progress quest-progress-bar">
            <span class="progress__bar" id="quest-progress-bar" style="width:0%"></span>
        </div>

        <div id="quest-empty" class="card" hidden style="text-align:center">
            <p class="mission-big">Your WordCamp adventure starts here</p>
            <p class="footer-note">Pick your first Quest.</p>
        </div>

        <section id="things-to-do-section" class="event-section" aria-labelledby="things-to-do-heading" hidden>
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="check-square" /></span>
                <h2 id="things-to-do-heading" class="section-head__title">Things to do</h2>
            </div>
            <div id="things-to-do-list"></div>
        </section>

        <section id="checklist-section" class="event-section" aria-labelledby="checklist-heading" hidden>
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="clipboard" /></span>
                <h2 id="checklist-heading" class="section-head__title">Checklist</h2>
            </div>
            <div id="quest-list" class="checklist"></div>
        </section>
    </main>

    @include('attendee.templates.quest')

    <script type="application/json" id="quest-data">{!! json_encode(
        $quests->map(fn ($q) => ['id' => $q->id, 'title' => $q->title, 'description' => $q->description, 'source' => $q->source]),
        JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP
    ) !!}</script>
</x-attendee-layout>

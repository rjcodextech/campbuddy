<x-attendee-layout :event="$event" title="Quest">
    @include('attendee.partials.topbar')

    {{--
        Quest (styles: components/_quest-card.scss, components/_checklist.scss; quest.js fills it):
          meter        how many are done, and a bar (quest.js writes #quest-progress-summary and
                       #quest-progress-bar's width)
          Things to do the curated quests as ticket cards
          Checklist    the event's own list, one card of rows
    --}}
    <main id="main-content" class="event-inner-main" tabindex="-1">
        <x-attendee.page-head :trail="[['label' => $event->short_name ?: $event->display_name, 'url' => route('event.home', $event)], ['label' => 'Hallway Quests']]">
            Hallway Quests
            <x-slot:lead>Easy, friendly prompts to help you break the ice, meet new people, and get more out of this WordCamp.</x-slot:lead>
        </x-attendee.page-head>

        @if ($quests->isNotEmpty())
            <div class="quest-meter">
                <p class="quest-meter__count" id="quest-progress-summary" aria-live="polite"></p>
                <div class="quest-meter__track" aria-hidden="true">
                    <span class="quest-meter__fill" id="quest-progress-bar" style="width:0%"></span>
                </div>
            </div>
        @endif

        <div id="quest-empty" class="quest-empty" hidden>
            <span class="quest-empty__icon" aria-hidden="true"><x-attendee.line-icon name="target" /></span>
            <p class="quest-empty__title">Your WordCamp adventure starts here</p>
            <p class="quest-empty__text">Pick your first Quest.</p>
        </div>

        <section id="things-to-do-section" class="event-section" data-seo-section="quests-featured" aria-labelledby="things-to-do-heading" hidden>
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="check-square" /></span>
                <h2 id="things-to-do-heading" class="section-head__title">Hallway icebreakers</h2>
            </div>
            <div id="things-to-do-list"></div>
        </section>

        <section id="checklist-section" class="event-section" data-seo-section="quests-checklist" aria-labelledby="checklist-heading" hidden>
            <div class="section-head">
                <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="clipboard" /></span>
                <h2 id="checklist-heading" class="section-head__title">Day checklist</h2>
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

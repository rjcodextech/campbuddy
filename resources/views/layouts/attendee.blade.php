@php
    // "Explore | WordCamp Rajasthan 2026 | CampBuddy" — the tab you're on
    // first (that's the part a narrow browser tab still shows), then the
    // event, then the product. explore.js / my-day.js refine it further when
    // an in-page section is switched.
    $documentTitle = collect([$title, $event->display_name, config('campbuddy.name')])->filter()->implode(' | ');
    // An event's front page leads with the event and says what's on it — the
    // words people actually search for.
    if (request()->routeIs('event.home')) {
        $documentTitle = "{$event->display_name} — Schedule, People & First-Timer Guide | ".config('campbuddy.name');
    }

    // Search, social and answer-engine metadata (App\Support\Seo).
    $routeName = request()->route()?->getName();
    $seo = \App\Support\Seo::eventPage($event, $routeName);

    // For analytics (page_context): which screen, and where the event is in
    // time — so reports can split "used during the event" from "before it".
    $pageType = str_replace(['event.', '-', '.show'], ['', '_', ''], (string) request()->route()?->getName()) ?: 'event_page';
    // Today at the venue, not on the server's clock.
    $today = \App\Support\EventTime::today($event);
    // The event's real last day (end date, start date or last session day).
    $eventLastDay = \App\Support\EventTime::lastDay($event);
    // …and its real first day (start date, or an earlier Contributor Day on the schedule).
    $eventFirstDay = \App\Support\EventTime::firstDay($event);
    $eventPhase = match (true) {
        $eventFirstDay === null => 'unknown',
        $today < $eventFirstDay => 'before',
        $today > $eventLastDay => 'after',
        default => 'during',
    };
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="vapid-public-key" content="{{ config('services.vapid.public_key') }}">
    {{-- What this page's data looked like when it was built — data-freshness.js
    compares it with the server's and refreshes the app when it changes. --}}
    <meta name="campbuddy-data-version" content="{{ \App\Support\DataVersion::for($event) }}">

    <title>{{ $documentTitle }}</title>
    @include('attendee.partials.seo', [
        'seoTitle' => $documentTitle,
        'seoDescription' => $seo['description'],
        'seoRobots' => $seo['robots'],
        'seoSchema' => \App\Support\Seo::eventSchema($event, $routeName, $title ?? $event->display_name),
    ])

    @include('attendee.partials.head-meta', ['manifestUrl' => route('event.manifest', $event, absolute: false), 'tabIcon' => $event->faviconUrl()])

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    {{-- Poppins + Baloo 2 (the brand fonts) are self-hosted in resources/css/fonts.css.
    Playfair Display + JetBrains Mono are used nowhere except Camp Card's badge design
    (components/_camp-card.scss, the guideline's §4 exception) — loaded here in the shared
    attendee layout since Camp Card is reachable from every screen via the bottom nav. --}}
    {{-- Render-blocking only on the Camp Card page (its badge measures text in these fonts);
    everywhere else it loads without holding up the first paint. --}}
    @if (request()->routeIs('event.camp-card'))
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
    @else
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
        <noscript><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"></noscript>
    @endif

    @include('attendee.partials.analytics', ['eventSlug' => $event->slug])

    @vite(['resources/css/fonts.css', 'resources/scss/main.scss', 'resources/js/attendee/app.js'])
</head>
<body class="app-shell" data-page-type="{{ $pageType }}" data-event-phase="{{ $eventPhase }}" data-event-slug="{{ $event->slug }}" data-seo-index="{{ str_contains($seo['robots'], 'noindex') ? 'noindex' : 'index' }}" data-canonical-path="{{ request()->getPathInfo() }}">
    {{-- --with-nav reserves room under the page for the fixed tab bar. --}}
    <div class="app-frame app-frame--with-nav">
        @include('attendee.partials.desktop-notice')

        {{-- Once it's over: the thank-you card (rating, PDF, next WordCamp). thank-you.js decides when it opens. --}}
        @if ($eventPhase === 'after')
            @include('attendee.partials.thank-you', ['event' => $event])
            {{-- "Take it with you": next WordCamp, PDF (move-data.js; the day-15 push opens it). --}}
            @include('attendee.partials.move-data', ['event' => $event])
        @endif

        {{-- Event facts the planner and calendar exports need (plan.js, calendar.js). --}}
        <div id="app" data-event-slug="{{ $event->slug }}" data-event-id="{{ $event->id }}"
             data-event-name="{{ $event->display_name }}"
             data-event-start="{{ $eventFirstDay }}"
             data-event-end="{{ $eventLastDay }}"
             data-event-venue="{{ $event->info['venue'] ?? '' }}"
             data-event-timezone="{{ \App\Support\EventTime::known($event) ? \App\Support\EventTime::normalize($event->timezone) : '' }}"
             data-my-day-url="{{ route('event.my-day', $event) }}">
            {{ $slot }}
            @include('attendee.partials.footer', ['staff' => true])
        </div>

        @include('attendee.partials.help-desk')
        @include('attendee.partials.nav')
    </div>

    @include('attendee.templates.shared')
    @include('attendee.templates.device-transfer')
</body>
</html>

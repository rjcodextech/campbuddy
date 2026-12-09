{{--
    A WordCamp in the picker's grid, as a departure ticket (Platform Signs; components/_event-card.scss):

        stub   the dates, big enough to scan the grid by ("Dec · 12–13 · 2026"), and the country,
               torn from the ticket along a dashed perforation
        body   the WordCamp's logo and name, its venue (two lines at most), then sessions + the way in

    A finished WordCamp is the same ticket in a quieter stub, with its photos, talks and "Save your
    WordCamp Data" in one row under it. Hooks kept for scripts and tests: data-picker-card /
    data-country (picker-filter.js), data-offline-badge, data-export-event, data-track, and the
    exact <h3 class="event-card__title"> (HomePickerTest).
--}}
@props([
    'event' => null,
    'href' => null,
    'title' => null,
    'subtitle' => null,
    'mediaUrl' => null,
    'mediaFallback' => '/media/icons/icon-192.png',
    'mediaShape' => 'avatar',
    'date' => null,
    'location' => null,
    'locationLayout' => 'row',
    'tags' => [],
    'isCompleted' => false,
    'country' => null,
    'countryName' => null,
    'sessionsCount' => 0,
    'memoryLinks' => [],
    'priority' => false,
])

@php
    if ($event) {
        $href ??= route('event.home', $event);
        $title ??= $event->display_name;
        $mediaUrl ??= $event->markUrl() ?? '/media/icons/icon-192.png';
        // The venue's name; its street address is on the WordCamp's own pages.
        $location ??= (\App\Support\SocialKit::venue($event) ?: ($event->info['venue'] ?? null)) ?: null;
    }

    $start = $event?->starts_on;
    $end = $event?->ends_on ?? $start;
    if ($start) {
        $stubMonth = $start->isSameMonth($end) ? $start->format('M') : $start->format('M').'–'.$end->format('M');
        $stubDays = $start->isSameDay($end) ? $start->format('j') : $start->format('j').'–'.$end->format('j');
        $stubYear = $start->format('Y') === $end->format('Y') ? $start->format('Y') : $start->format('Y').'–'.$end->format('y');
    }
    $place = $countryName ?: $country;
@endphp

@if ($isCompleted)
    <div class="event-card-wrap event-card-wrap--completed" data-picker-card data-country="{{ $country ?? '' }}">
@endif

<a href="{{ $href }}" @unless ($isCompleted) data-picker-card data-country="{{ $country ?? '' }}" @endunless data-track="select_event" @if ($event) data-track-event-slug="{{ $event->slug }}" @endif
   data-event-name="{{ $title }}" data-event-status="{{ $isCompleted ? 'completed' : 'upcoming' }}"
   @if ($location) data-event-venue="{{ $location }}" @endif
   @if ($sessionsCount > 0) data-sessions-count="{{ $sessionsCount }}" @endif
   {{ $attributes->class(['event-card', 'event-card--completed' => $isCompleted, 'event-card--upcoming' => ! $isCompleted]) }}>
    <div class="event-card__stub">
        @if ($start)
            <time class="event-card__when" datetime="{{ $start->toDateString() }}">
                <span class="event-card__month">{{ $stubMonth }}</span>
                <span class="event-card__days">{{ $stubDays }}</span>
                <span class="event-card__year">{{ $stubYear }}</span>
            </time>
        @elseif ($date)
            <span class="event-card__year">{{ $date }}</span>
        @else
            <x-attendee.line-icon name="calendar" class="event-card__stub-icon" />
        @endif

        @if ($place)
            <span class="event-card__country">{{ $place }}</span>
        @endif
    </div>

    <div class="event-card__main">
        <div class="event-card__head">
            @if ($mediaUrl)
                <span class="event-card__media event-card__media--{{ $mediaShape }}">
                    <img src="{{ $mediaUrl }}" alt="" width="32" height="32" @if ($priority) loading="eager" fetchpriority="high" @else loading="lazy" @endif decoding="async"@if ($mediaFallback) data-fallback="{{ $mediaFallback }}" onerror="this.onerror=null; this.src='{{ $mediaFallback }}';"@endif>
                </span>
            @endif
            <h3 class="event-card__title">{{ $title }}</h3>
        </div>

        <span class="event-card__offline-pill" data-offline-badge hidden>Offline Ready</span>

        @if ($subtitle)
            <p class="event-card__subtitle">{{ $subtitle }}</p>
        @endif

        @if (count($tags))
            <div class="event-card__tags">
                @foreach ($tags as $tag)
                    <span class="event-card__tag">{{ $tag }}</span>
                @endforeach
            </div>
        @endif

        @if ($location)
            <p class="event-card__location"><x-attendee.line-icon name="map-pin" class="event-card__location-icon" /> <span>{{ $location }}</span></p>
        @endif

        <div class="event-card__footer">
            @if (isset($footer))
                <div class="event-card__footer-content">{{ $footer }}</div>
            @elseif ($isCompleted)
                <span class="event-card__status"><x-attendee.line-icon name="party" /> Completed</span>
                <span class="event-card__cta">Open archive <span aria-hidden="true">&rarr;</span></span>
            @else
                <span class="event-card__sessions-count">
                    @if ($sessionsCount > 0)
                        {{ $sessionsCount }} Sessions
                    @else
                        Schedule syncing
                    @endif
                </span>
                <span class="event-card__cta">Explore Event <span aria-hidden="true">&rarr;</span></span>
            @endif
        </div>
    </div>
</a>

@if ($isCompleted)
        <div class="event-card__extras">
            @if ($memoryLinks !== [])
                <div class="event-card__memories">
                    @isset($memoryLinks['photos'])
                        <a href="{{ $memoryLinks['photos'] }}" target="_blank" rel="noopener" data-track="memories_open" data-track-target="photos"><x-attendee.line-icon name="camera" /> Photos</a>
                    @endisset
                    @isset($memoryLinks['videos'])
                        <a href="{{ $memoryLinks['videos'] }}" target="_blank" rel="noopener" data-track="memories_open" data-track-target="videos"><x-attendee.line-icon name="play" /> Talks on WordPress.tv</a>
                    @endisset
                </div>
            @endif

            <button type="button" class="event-card__export" data-export-event="{{ $event?->id }}">
                <x-attendee.line-icon name="download" /> Save your WordCamp Data
            </button>
        </div>
    </div>
@endif

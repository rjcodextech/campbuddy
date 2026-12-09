{{--
    /event/{slug}/memories (EventMemoriesPageController): the photo album and
    the WordPress.tv talks, where the Memories pushes land. A page of its own,
    not the attendee layout: it stays open after the event is archived, when
    the app's other pages (and its tab bar) are gone.
--}}
@php($documentTitle = 'Memories | '.$event->display_name.' | '.config('campbuddy.name'))
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>{{ $documentTitle }}</title>
    @php($memoriesDescription = \App\Support\Seo::eventPage($event, 'event.memories')['description'])
    @include('attendee.partials.seo', [
        'seoTitle' => $documentTitle,
        'seoDescription' => $memoriesDescription,
        'seoRobots' => 'noindex, follow',
        'seoSchema' => [
            \App\Support\Seo::event($event),
            \App\Support\Seo::webPage('CollectionPage', 'Memories — '.$event->display_name, $memoriesDescription, $event->updated_at?->toAtomString()),
            \App\Support\Seo::breadcrumbs($live
                ? [['CampBuddy', route('home')], [$event->display_name, route('event.home', $event)], ['Memories', url()->current()]]
                : [['CampBuddy', route('home')], ['Memories — '.$event->display_name, url()->current()]]),
        ],
    ])
    @include('attendee.partials.head-meta', ['manifestUrl' => route('manifest', absolute: false), 'tabIcon' => $event->faviconUrl()])


    @include('attendee.partials.analytics', ['eventSlug' => $event->slug])

    @vite(['resources/css/fonts.css', 'resources/scss/main.scss'])
</head>
<body class="app-shell" data-page-type="memories" data-seo-index="noindex" data-event-slug="{{ $event->slug }}" data-canonical-path="{{ request()->getPathInfo() }}">
    @include('attendee.partials.line-icons')

    <div class="app-frame">
        @include('attendee.partials.public-header')

        <main id="main-content" class="memories-main" tabindex="-1">
            {{-- The WordCamp site's own artwork, faint behind the name (SiteTheme::hero, components/_hero.scss). --}}
            <x-attendee.page-head :art="\App\Support\SiteTheme::hero($event)"
                :trail="$live
                    ? [['label' => $event->short_name ?: $event->display_name, 'url' => route('event.home', $event)], ['label' => 'Memories']]
                    : [['label' => 'All WordCamps', 'url' => route('home')], ['label' => 'Memories']]"
                :logo="$event->logoUrl() ?? $event->faviconUrl() ?? '/media/icons/icon-192.png'"
                :logo-on-dark="\App\Support\LogoTone::heroIsLight($event)">
                {{ $event->display_name }}

                <x-slot:lead>Photos and recorded talks from {{ $event->display_name }}.</x-slot:lead>

                @if ($event->starts_on)
                    <x-slot:meta>
                        <li class="page-head__chip"><x-attendee.line-icon name="calendar" /> {{ \App\Support\SocialKit::dates($event) }}</li>
                    </x-slot:meta>
                @endif
            </x-attendee.page-head>

            @if ($links === [])
                <div class="card memories__empty">
                    <p class="action-card__title">Nothing here yet</p>
                    <p class="action-card__desc">The photo album and the recorded talks show up here once the organizers share them. Talks usually reach WordPress.tv a few weeks after the event.</p>
                </div>
            @else
                @include('attendee.partials.memories-card', ['event' => $event])
            @endif

            <p class="memories__back">
                @if ($live)
                    <a class="btn btn--outline btn--full" href="{{ route('event.home', $event) }}" data-track="home_link_click" data-track-target="memories_back">Back to {{ $event->display_name }}</a>
                @else
                    <a class="btn btn--outline btn--full" href="{{ route('home') }}#find-your-camp" data-track="home_link_click" data-track-target="find_your_camp">Find your next WordCamp</a>
                @endif
            </p>
        </main>

        @include('attendee.partials.footer')
    </div>

    {{-- Its links' clicks for GA (the page loads no app script): memories_open and home_link_click, with their target. --}}
    <script>
        document.addEventListener('click', function (e) {
            var el = e.target.closest && e.target.closest('[data-track]');
            if (!el || typeof window.gtag !== 'function') return;
            var name = el.dataset.track;
            if (name !== 'memories_open' && name !== 'home_link_click') return;
            try { window.gtag('event', name, { target: el.dataset.trackTarget || '' }); } catch (err) {}
        });
    </script>
</body>
</html>

{{--
    The one page header every attendee-facing page opens with (layout/_page.scss):

        bar     — breadcrumb trail ("parent / this page") and an optional status on the right
        body    — the h1 (optionally with the event logo), then the lead and the action buttons
        meta    — optional facts as small chips ("5-minute read", "Updated …")

    `hub` is for the two home pages (/ and an event's home): a bigger title and, on
    desktops, the lead and buttons beside it. Every other page stacks.

    It keeps the class `section-head`: My Day's script places its event-time note
    after the first `#main-content .section-head`, which is this header.

    Slots: default (the title, may hold a <span class="page-head__mark">), lead, actions
    (attributes pass through, e.g. the picker's `landing-hero__actions` hook), meta
    (<li> items), status.
--}}
@props([
    'trail' => [],
    'titleId' => null,
    'hub' => false,
    'logo' => null,
    'logoOnDark' => false,
    'art' => null, // App\Support\SiteTheme::hero(): the WordCamp site's own artwork, faint behind the title (Memories)
])
<header {{ $attributes->class([
    'page-head', 'page-head--hub' => $hub, 'section-head',
    'home-hero' => $art, 'home-hero--art' => $art, 'home-hero--'.($art['kind'] ?? '') => $art, 'home-hero--mask' => ! empty($art['alpha']),
]) }} data-seo-hero @if ($art) style="--hero-art: url('{{ $art['url'] }}')" @endif>
    @if ($trail !== [] || isset($status))
        <div class="page-head__bar">
            @if ($trail !== [])
                <nav class="page-head__trail" aria-label="Breadcrumb" data-seo-breadcrumbs>
                    <ol>
                        @foreach ($trail as $crumb)
                            <li>
                                @if (! empty($crumb['url']) && ! $loop->last)
                                    <a href="{{ $crumb['url'] }}" data-breadcrumb-level="{{ $loop->iteration }}" @if ($loop->first && $crumb['url'] === route('home')) rel="home" @endif>{{ $crumb['label'] }}</a>
                                @else
                                    <span aria-current="page" data-breadcrumb-level="{{ $loop->iteration }}">{{ $crumb['label'] }}</span>
                                @endif
                            </li>
                        @endforeach
                    </ol>
                </nav>
            @endif

            @isset($status)
                <div {{ $status->attributes->class(['page-head__status']) }}>{{ $status }}</div>
            @endisset
        </div>
    @endif

    <div class="page-head__body">
        <div class="page-head__main">
            @if ($logo)
                {{-- home-hero__logo: EventBrandingTest checks the logo and its fallback by this class. --}}
                <span @class(['page-head__logo', 'page-head__logo--on-dark' => $logoOnDark])>
                    <img class="home-hero__logo" src="{{ $logo }}" alt="" width="40" height="40" loading="eager" decoding="async"
                         data-fallback="/media/icons/icon-192.png"
                         onerror="this.onerror=null; this.src='/media/icons/icon-192.png';">
                </span>
            @endif
            <h1 @if ($titleId) id="{{ $titleId }}" @endif class="page-head__title" data-seo-heading="primary">{{ $slot }}</h1>
        </div>

        @if (isset($lead) || isset($actions))
            <div class="page-head__aside">
                @isset($lead)
                    <p {{ $lead->attributes->class(['page-head__lead']) }} data-seo-lead>{{ $lead }}</p>
                @endisset

                @isset($actions)
                    <div {{ $actions->attributes->class(['page-head__actions']) }}>{{ $actions }}</div>
                @endisset
            </div>
        @endif
    </div>

    @isset($meta)
        <ul {{ $meta->attributes->class(['page-head__meta']) }} role="list">{{ $meta }}</ul>
    @endisset
</header>

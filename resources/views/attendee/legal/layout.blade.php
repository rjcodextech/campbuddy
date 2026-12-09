{{-- Unified Layout for Privacy Notice & Terms of Use: matches /guide and /about design system. --}}
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>{{ $pageTitle }} | {{ config('campbuddy.name') }}</title>
    @include('attendee.partials.seo', [
        'seoTitle' => $pageTitle.' | '.config('campbuddy.name'),
        'seoDescription' => $pageDescription,
        'seoOgType' => 'article',
        'seoSchema' => [
            \App\Support\Seo::webPage('WebPage', $pageTitle, $pageDescription),
            \App\Support\Seo::breadcrumbs([['CampBuddy', route('home')], [$pageTitle, url()->current()]]),
        ],
    ])

    @include('attendee.partials.head-meta', ['manifestUrl' => route('manifest', absolute: false)])

    @include('attendee.partials.analytics')

    @vite(['resources/css/fonts.css', 'resources/scss/main.scss', 'resources/js/attendee/app.js'])
</head>
<body class="app-shell" data-page-type="legal" data-seo-index="index" data-canonical-path="{{ request()->getPathInfo() }}">
    @include('attendee.partials.line-icons')
    <div class="app-frame">
        @include('attendee.partials.desktop-notice')

        @include('attendee.partials.public-header')

        <main id="main-content" class="landing-main site-main legal-main" tabindex="-1">
            <div class="guide-doc-layout">
                @hasSection('toc')
                    <aside class="guide-doc-sidebar" aria-label="Document Navigation">
                        <div class="guide-doc-sidebar__card">
                            <div class="guide-doc-sidebar__head">
                                <span class="guide-doc-sidebar__title">
                                    <x-attendee.line-icon name="book-open" />
                                    <span>On This Page</span>
                                </span>
                            </div>
                            <nav class="guide-jump guide-jump--sidebar" aria-label="Legal sections">
                                @yield('toc')
                            </nav>
                        </div>
                    </aside>
                @endif

                <div class="guide-doc-content">
                    @yield('content')

                    @include('attendee.partials.data-request-section')
                </div>
            </div>
        </main>

        @include('attendee.partials.footer')
    </div>
</body>
</html>

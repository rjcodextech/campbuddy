{{--
    The one menu every page of an event shares, in the admin panel and the
    event manager panel alike: who the event is (logo, name, status, dates,
    how far off it is, its address in the app) and its pages in groups, each
    with an icon and, for a list, its count.

      <x-event-rail :event="$event" current="social" :home="route(…)" :groups="[
          'Setup' => ['details' => ['Details', route(…), null, 'pencil'], …],
          …
      ]">
          (optional: more buttons beside "View in app")
      </x-event-rail>

    From lg up the panel's main column turns into two (resources/css/app.css,
    .cb-event-shell): this card becomes a sticky menu on the left and the
    page's own content sits on the right. Below lg it is a header card with
    the pages as one scrolling strip, the open one scrolled into view.
--}}
@props(['event', 'current', 'groups', 'home'])

@php
    $timing = \App\Support\EventListing::timing($event);
    $live = $event->status === 'active' && $event->is_visible;
    $lastGroup = array_key_last($groups);
@endphp

<div {{ $attributes->class('cb-event-shell mb-6 overflow-hidden rounded-xl border border-line bg-white shadow-xs') }}>
    <div class="flex flex-wrap items-start gap-x-3.5 gap-y-3 px-4 py-4 lg:flex-col lg:px-4 lg:pb-4 lg:pt-5">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-paper-soft text-base font-semibold text-maroon-text lg:h-14 lg:w-14" aria-hidden="true">
            @if ($event->markUrl())
                <img src="{{ $event->markUrl() }}" alt="" class="max-h-10 max-w-10 object-contain lg:max-h-11 lg:max-w-11" data-fallback="/media/icons/icon-192.png" onerror="this.onerror=null; this.src='/media/icons/icon-192.png';">
            @else
                {{ \Illuminate\Support\Str::upper(\Illuminate\Support\Str::substr($event->display_name, 0, 1)) }}
            @endif
        </span>

        <div class="min-w-0 flex-1 basis-52 lg:basis-auto lg:self-stretch">
            <a href="{{ $home }}" class="relative block text-base font-semibold leading-snug text-ink after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] hover:text-maroon-text hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-maroon/40">{{ $event->display_name }}</a>

            <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <x-event-status :status="$event->status" />
                @unless ($event->is_visible)
                    <x-badge>Hidden</x-badge>
                @endunless
                @if ($timing)
                    <span @class([
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        'bg-maroon/10 text-maroon-text' => $timing['state'] !== 'past',
                        'bg-paper-soft text-muted' => $timing['state'] === 'past',
                    ])>{{ $timing['label'] }}</span>
                @endif
            </div>

            <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                @if ($event->starts_on)
                    <span class="inline-flex items-center gap-1.5">
                        <x-icon name="calendar" class="h-4 w-4 shrink-0" />
                        {{ $event->starts_on->format('j M Y') }}@if ($event->ends_on && ! $event->ends_on->isSameDay($event->starts_on)) – {{ $event->ends_on->format('j M Y') }}@endif
                    </span>
                @else
                    <span>Date not set yet</span>
                @endif
                <span class="inline-flex min-w-0 items-center gap-1.5 text-xs">
                    <x-icon name="link" class="h-3.5 w-3.5 shrink-0" />
                    <span class="truncate">/event/{{ $event->slug }}</span>
                </span>
            </p>
        </div>

        @if ($live || ! $slot->isEmpty())
            <div class="flex flex-wrap items-center gap-2 lg:w-full">
                @if ($live)
                    <x-button :href="route('event.home', $event)" target="_blank" rel="noopener" variant="secondary" size="sm" icon="external">View in app</x-button>
                @endif
                {{ $slot }}
            </div>
        @endif
    </div>

    {{-- One list for every width: a scrolling strip below lg (the open page scrolled into view), the groups with their names from lg up. --}}
    <nav aria-label="Event sections" x-data x-init="$nextTick(() => { const tab = $el.querySelector('[aria-current=page]'); if (tab && $el.scrollWidth > $el.clientWidth) $el.scrollLeft += tab.getBoundingClientRect().left - $el.getBoundingClientRect().left - ($el.clientWidth - tab.offsetWidth) / 2 })"
         class="scrollbar-none overflow-x-auto border-t border-line bg-paper/60 px-2 py-2 lg:overflow-visible lg:bg-white lg:px-2 lg:pb-3 lg:pt-3">
        <div class="flex min-w-max items-center gap-1 lg:min-w-0 lg:flex-col lg:items-stretch lg:gap-3">
            @foreach ($groups as $heading => $items)
                <div class="flex items-center gap-1 lg:block">
                    <p class="hidden px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted lg:block">{{ $heading }}</p>
                    <ul class="flex items-center gap-1 lg:block lg:space-y-0.5">
                        @foreach ($items as $key => [$label, $url, $count, $icon])
                            <li>
                                <a href="{{ $url }}"
                                   @if ($current === $key) aria-current="page" @endif
                                   @class([
                                       'group inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-maroon/40 lg:flex lg:w-full',
                                       'bg-maroon/10 font-semibold text-maroon-text' => $current === $key,
                                       'text-muted hover:bg-paper-soft hover:text-ink' => $current !== $key,
                                   ])><x-icon :name="$icon" @class(['h-4 w-4 shrink-0', 'text-maroon-text' => $current === $key, 'text-subtle group-hover:text-ink' => $current !== $key]) />{{ $label }}@if ($count !== null)<span @class([
                                           'ml-auto rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums leading-none',
                                           'bg-maroon/15 text-maroon-text-dark' => $current === $key,
                                           'bg-paper-soft text-[#574f4b]' => $current !== $key,
                                       ])>{{ number_format($count) }}</span>@endif</a>
                            </li>
                        @endforeach
                    </ul>
                    @unless ($heading === $lastGroup)
                        <span class="mx-1 h-5 w-px shrink-0 bg-line lg:hidden" aria-hidden="true"></span>
                    @endunless
                </div>
            @endforeach
        </div>
    </nav>
</div>

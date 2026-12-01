{{--
    The top of an event's details page (admin and event manager): what the
    event holds at a glance, each tile a way into its page, and the few things
    done most often on the day.

      <x-event-overview :tiles="[['Schedule', '22', '11 speakers', 'calendar', $url], …]" :link="url('/event/…')">
          <x-button …>Running late</x-button>
      </x-event-overview>

    tiles: [label, value, line under it, icon, href|null]
--}}
@props(['tiles', 'link'])

<section {{ $attributes->class('rounded-xl border border-line bg-white p-4 shadow-xs sm:p-5') }} aria-label="At a glance">
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        @foreach ($tiles as [$label, $value, $sub, $icon, $href])
            @php($tag = $href ? 'a' : 'div')
            <{{ $tag }} @if ($href) href="{{ $href }}" @endif @class([
                'group flex flex-col rounded-lg border border-line bg-paper/60 p-3.5',
                'transition-colors hover:border-maroon/40 hover:bg-paper-soft/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-maroon/40' => $href,
            ])>
                <span class="flex items-center justify-between gap-2 text-xs font-medium text-muted">
                    <span>{{ $label }}</span>
                    <x-icon :name="$icon" class="h-4 w-4 text-maroon-text" />
                </span>
                <span @class(['mt-1.5 text-lg font-bold tabular-nums text-ink', 'group-hover:text-maroon-text' => $href])>{{ $value }}</span>
                <span class="mt-0.5 text-xs text-muted">{{ $sub }}</span>
            </{{ $tag }}>
        @endforeach
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4" x-data="{ copied: false }">
        <button type="button" class="cb-btn cb-btn-secondary cb-btn-sm"
                @click="navigator.clipboard?.writeText(@js($link)); copied = true; setTimeout(() => copied = false, 2000)">
            <x-icon name="link" class="h-4 w-4" />
            <span x-text="copied ? 'Copied' : 'Copy attendee link'">Copy attendee link</span>
        </button>
        {{ $slot }}
    </div>
</section>

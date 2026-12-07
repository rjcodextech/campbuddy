<x-app-layout title="Sponsor Logo Repository" subtitle="Unique shared repository for recurring WordCamp sponsors across all events."
              :breadcrumbs="[['Events', route('admin.events.index')], ['Sponsor logos']]">
    <div class="max-w-6xl space-y-6">
        <form method="POST" action="{{ route('admin.sponsor-logos.store') }}" enctype="multipart/form-data">
            @csrf
            <x-card title="Add or update a sponsor logo" description="Once stored here, any event that lists the same sponsor with a missing logo gets it automatically.">
                <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label for="sponsor-name" class="cb-label">Sponsor name <span class="text-maroon-text">*</span></label>
                        <input id="sponsor-name" type="text" name="name" value="{{ old('name') }}" required placeholder="e.g. Hostinger, Elementor, Bluehost" class="cb-input">
                    </div>
                    <div>
                        <label for="sponsor-website" class="cb-label">Website (optional, helps match variations)</label>
                        <input id="sponsor-website" type="url" name="website" value="{{ old('website') }}" placeholder="https://example.com" class="cb-input">
                    </div>
                    <div>
                        <label for="sponsor-image-url" class="cb-label">Logo image URL (fetch &amp; save locally)</label>
                        <input id="sponsor-image-url" type="url" name="image_url" value="{{ old('image_url') }}" placeholder="https://…/logo.png" class="cb-input">
                    </div>
                    <div>
                        <label for="sponsor-image-file" class="cb-label">Or upload logo file (PNG, JPG, WebP, SVG — max 4 MB)</label>
                        <input id="sponsor-image-file" type="file" name="image_file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml" class="cb-input py-1.5 text-xs">
                    </div>
                </div>

                <div class="mt-4">
                    <label for="sponsor-apply-scope" class="cb-label">Apply to existing events</label>
                    <select id="sponsor-apply-scope" name="apply_scope" class="cb-input max-w-md">
                        <option value="missing" selected>Fill events where this sponsor's logo is missing</option>
                        <option value="all">Overwrite across all matching events</option>
                        <option value="none">Save in repository only (apply on next sync)</option>
                    </select>
                </div>

                <x-slot:footer>
                    <x-button icon="upload">Fetch &amp; save sponsor logo</x-button>
                </x-slot:footer>
            </x-card>
        </form>

        <x-card title="Repository ({{ $counts['all'] }})" description="Auto-seeded whenever a live event scrapes a sponsor logo, and editable anytime." flush>
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <form method="GET" action="{{ route('admin.sponsor-logos.index') }}" role="search" class="flex flex-wrap items-center gap-2">
                    <label for="repo-search" class="sr-only">Search sponsors</label>
                    <input id="repo-search" type="search" name="q" value="{{ $q }}" placeholder="Search sponsor name or domain…" class="cb-input w-64">
                    @if ($show !== 'all')
                        <input type="hidden" name="show" value="{{ $show }}">
                    @endif
                    <x-button variant="secondary">Search</x-button>
                    @if ($q !== '')
                        <x-button :href="route('admin.sponsor-logos.index', $show === 'all' ? [] : ['show' => $show])" variant="link" class="px-2">Clear</x-button>
                    @endif
                </form>

                <div class="flex flex-wrap items-center gap-2">
                    @foreach (\App\Http\Controllers\Admin\SponsorLogoController::FILTERS as $key => $label)
                        <a href="{{ route('admin.sponsor-logos.index', array_filter(['show' => $key === 'all' ? null : $key, 'q' => $q ?: null])) }}"
                           @if ($show === $key) aria-current="page" @endif
                           @class([
                               'inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium ring-1',
                               'bg-maroon-text text-white ring-maroon' => $show === $key,
                               'bg-white text-muted ring-line hover:text-ink' => $show !== $key,
                           ])>{{ $label }} ({{ $counts[$key] }})</a>
                    @endforeach

                    <x-action-form :action="route('admin.sponsor-logos.sync-missing')" method="POST" variant="secondary" size="sm">
                        Sync &amp; fill missing ({{ $missingAcrossEvents }})
                    </x-action-form>
                </div>
            </div>

            @if ($logos->isEmpty())
                <div class="px-5 py-10 text-center text-sm text-muted sm:px-6">
                    No sponsor logos match this view yet. Add one above or refresh an active event to seed logos automatically.
                </div>
            @else
                <ul class="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 sm:p-6">
                    @foreach ($logos as $logo)
                        <li class="flex flex-col justify-between rounded-xl border border-line bg-white p-4">
                            <div>
                                <div class="flex items-start gap-3">
                                    <div class="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg border border-line bg-paper-soft p-2">
                                        @if ($logo->url())
                                            <img src="{{ $logo->url() }}" alt="{{ $logo->name }}" loading="lazy" class="max-h-full max-w-full object-contain">
                                        @else
                                            <span class="text-xs font-semibold text-muted">No image</span>
                                        @endif
                                    </div>
                                    <div class="min-w-0 flex-1">
                                        <p class="truncate text-sm font-semibold text-ink">{{ $logo->name }}</p>
                                        @if ($logo->website_host)
                                            <p class="truncate text-xs text-muted">{{ $logo->website_host }}</p>
                                        @endif
                                        <div class="mt-1.5 flex flex-wrap gap-1.5">
                                            @if ($logo->is_manual)
                                                <x-badge variant="success">Admin updated</x-badge>
                                            @else
                                                <x-badge>Auto-seeded</x-badge>
                                            @endif
                                            @if ($logo->hasLocalFile())
                                                <x-badge variant="info">Local copy</x-badge>
                                            @else
                                                <x-badge variant="warning">Remote URL</x-badge>
                                            @endif
                                        </div>
                                    </div>
                                </div>

                                <details class="mt-3 rounded-lg border border-line bg-paper-soft/60 p-2.5">
                                    <summary class="cursor-pointer text-xs font-semibold text-ink hover:text-maroon-text">Update logo / change link</summary>
                                    <form method="POST" action="{{ route('admin.sponsor-logos.update', $logo) }}" enctype="multipart/form-data" class="mt-2.5 space-y-2">
                                        @csrf
                                        @method('PUT')
                                        <input type="hidden" name="name" value="{{ $logo->name }}">
                                        <input type="url" name="website" value="{{ $logo->website_host ? 'https://'.$logo->website_host : '' }}" placeholder="https://sponsor-site.com" class="cb-input py-1 text-xs">
                                        <input type="url" name="image_url" value="{{ $logo->source_url }}" placeholder="https://…/new-logo.png" class="cb-input py-1 text-xs">
                                        <input type="file" name="image_file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml" class="cb-input py-1 text-xs">
                                        <select name="apply_scope" class="cb-input py-1 text-xs">
                                            <option value="missing">Apply to events missing a logo</option>
                                            <option value="all">Overwrite across all matching events</option>
                                            <option value="none">Update repository only</option>
                                        </select>
                                        <x-button type="submit" size="sm" class="w-full justify-center">Update &amp; apply</x-button>
                                    </form>
                                </details>
                            </div>

                            <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                                <div class="flex flex-wrap gap-1.5">
                                    <x-action-form :action="route('admin.sponsor-logos.apply', $logo)" method="POST" variant="secondary" size="sm">
                                        Fill missing
                                    </x-action-form>
                                    <x-action-form :action="route('admin.sponsor-logos.apply', [$logo, 'overwrite' => 1])" method="POST" variant="secondary" size="sm"
                                                   :confirm="'Replace existing “'.$logo->name.'” logos across ALL matching events?'">Overwrite all</x-action-form>
                                </div>
                                <x-action-form :action="route('admin.sponsor-logos.destroy', $logo)" method="DELETE" variant="danger-outline" size="sm" icon="trash"
                                               :confirm="'Remove “'.$logo->name.'” from the Sponsor Logo Repository?'">Delete</x-action-form>
                            </div>
                        </li>
                    @endforeach
                </ul>

                @if ($logos->hasPages())
                    <div class="border-t border-line px-5 py-4 sm:px-6">{{ $logos->links() }}</div>
                @endif
            @endif
        </x-card>
    </div>
</x-app-layout>

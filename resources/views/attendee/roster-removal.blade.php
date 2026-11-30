<x-attendee-layout :event="$event" title="Remove me from the attendee list">
    @include('attendee.partials.topbar')

    <main id="main-content" class="event-inner-main" tabindex="-1">
        <div class="section-head section-head--page">
            <span class="section-head__context">{{ $event->short_name ?: $event->display_name }} &middot; Privacy Controls</span>
            <h1 class="section-head__title">Remove me from the attendee list</h1>
            <span class="section-head__desc">
                You're on {{ $event->display_name }}'s public Attendees page because you chose to be listed when you
                got your ticket. Find your name below to remove your listing without logging in.
            </span>
        </div>

        @if (session('status'))
            <div class="notice" style="margin-top:14px">{{ session('status') }}</div>
        @endif

        {{-- Reported without the name typed here — the roster is other people's data (§8.4). --}}
        <form method="GET" action="{{ route('event.roster-removal.search', $event) }}" class="card" style="margin-top:16px"
              data-track="roster_removal_search" data-track-on="submit">
            @include('attendee.partials.form-field', ['id' => 'removal-name', 'name' => 'name', 'label' => 'Your name', 'required' => true, 'value' => $searchedName ?? '', 'autocomplete' => 'name', 'maxlength' => 191, 'errorLine' => false, 'hint' => 'Exactly as it appears on the Attendees page.'])
            <button type="submit" class="btn btn--primary btn--full">Find my listing</button>
        </form>

        @isset($matches)
            <div style="margin-top:16px">
                @if ($matches->isEmpty())
                    <p class="footer-note" style="text-align:left">
                        No public listing found for "{{ $searchedName }}" . It may already be removed, or the name
                        may not match exactly.
                    </p>
                @else
                    @foreach ($matches as $entry)
                        <div class="card" style="display:flex;align-items:center;gap:12px;justify-content:space-between">
                            <div style="display:flex;align-items:center;gap:10px">
                                @if ($entry->photo())
                                    <img src="{{ $entry->photo() }}" alt="" style="width:40px;height:40px;border-radius:50%" data-fallback="/media/illustrations/avatar.svg" onerror="this.onerror=null; this.src='/media/illustrations/avatar.svg';">
                                @endif
                                <span style="font-weight:700">{{ $entry->name }}</span>
                            </div>
                            <form method="POST" action="{{ route('event.roster-removal.remove', [$event, $entry]) }}"
                                  data-track="roster_removal_confirm" data-track-on="submit"
                                  onsubmit="return confirm('Remove this listing? You can\'t undo this yourself. Contact the organizers if you change your mind.');">
                                @csrf
                                <input type="hidden" name="removal_token" value="{{ \App\Http\Controllers\RosterRemovalController::removalToken($entry) }}">
                                <button type="submit" class="btn btn--outline btn--danger btn--compact">This is me, remove it</button>
                            </form>
                        </div>
                    @endforeach
                @endif
            </div>
        @endisset
    </main>
</x-attendee-layout>

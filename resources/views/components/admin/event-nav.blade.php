{{--
    The menu every page of one event shares in the admin panel (<x-event-rail>):
    who the event is, then its pages in groups, with a count on each page that
    holds a list.

      <x-admin.event-nav :event="$event" current="quests" />

    current: details | quests | offers | roster | leads | tables | delay | social | memories | notifications | reports
--}}
@props(['event', 'current'])

@php
    // The three lists an event owns in one query, only if not already loaded.
    $countsToLoad = [];
    if (! isset($event->quests_count)) $countsToLoad[] = 'quests';
    if (! isset($event->offers_count)) $countsToLoad[] = 'offers';
    if (! isset($event->attendee_roster_count)) $countsToLoad[] = 'attendeeRoster';
    if (! empty($countsToLoad)) {
        $event->loadCount($countsToLoad);
    }
    $reportCount = \App\Models\DiscoveryReport::where('event_id', $event->id)->where('status', 'open')->distinct('discovery_id')->count('discovery_id');
    $leadCount = \App\Models\OfferLead::where('event_id', $event->id)->count();

    // The same groups, in the same order, as the event manager's menu (components/manager/event-nav).
    $groups = [
        'Setup' => [
            'details' => ['Details', route('admin.events.edit', $event), null, 'pencil'],
            'quests' => ['Quests & checklist', route('admin.events.quests.index', $event), $event->quests_count, 'check-circle'],
            'offers' => ['Deals', route('admin.events.offers.index', $event), $event->offers_count, 'tag'],
        ],
        'People' => [
            'roster' => ['Roster', route('admin.events.roster.index', $event), $event->attendee_roster_count, 'users'],
            'photos' => ['Photos & Logos', route('admin.events.photos.index', $event), null, 'photo'],
            'leads' => ['Deal leads', route('admin.events.deal-leads.index', $event), $leadCount, 'inbox'],
            'tables' => ['Contributor Day', route('admin.events.tables.index', $event), null, 'code'],
        ],
        'On the day' => [
            'delay' => ['Running late', route('admin.events.delay', $event), null, 'clock'],
            'notifications' => ['Notifications', route('admin.events.notifications', $event), null, 'bell'],
        ],
        'Promote' => [
            'social' => ['Social media', route('admin.events.social', $event), null, 'megaphone'],
            'memories' => ['Memories', route('admin.events.memories', $event), null, 'heart'],
        ],
        'Insights' => [
            'reports' => ['Reports', route('admin.events.reports', $event), $reportCount ?: null, 'flag'],
        ],
    ];
@endphp

<x-event-rail :event="$event" :current="$current" :groups="$groups" :home="route('admin.events.edit', $event)" {{ $attributes }} />

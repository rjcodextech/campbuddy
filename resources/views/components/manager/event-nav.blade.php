{{--
    The menu every page of an event manager's event shares (<x-event-rail>):
    who the event is, then its pages in the same groups and order as the
    admin panel's, without the admin-only pages (deals, deal leads).

      <x-manager.event-nav :event="$event" current="details" />
--}}
@props(['event', 'current'])

@php
    $groups = [
        'Setup' => [
            'details' => ['Event details', route('manager.events.details', $event), null, 'pencil'],
            'information' => ['Event information', route('manager.events.information', $event), null, 'information-circle'],
            'quests' => ['Quests & checklist', route('manager.events.quests', $event), null, 'check-circle'],
        ],
        'People' => [
            'attendees' => ['Attendees', route('manager.events.attendees', $event), null, 'users'],
            'photos' => ['Photos & Logos', route('manager.events.photos.index', $event), null, 'photo'],
            'tables' => ['Contributor Day', route('manager.events.tables', $event), null, 'code'],
        ],
        'On the day' => [
            'delay' => ['Running late', route('manager.events.delay', $event), null, 'clock'],
            'notifications' => ['Notifications', route('manager.events.notifications', $event), null, 'bell'],
        ],
        'Promote' => [
            'social' => ['Social media', route('manager.events.social', $event), null, 'megaphone'],
            'memories' => ['Memories', route('manager.events.memories', $event), null, 'heart'],
        ],
        'Insights' => [
            'reports' => ['Reports', route('manager.events.reports', $event), null, 'flag'],
        ],
    ];
@endphp

<x-event-rail :event="$event" :current="$current" :groups="$groups" :home="route('manager.events.details', $event)" {{ $attributes }}>
    <x-button :href="route('manager.events.qr', $event)" variant="secondary" size="sm" icon="qr-code">QR code</x-button>
</x-event-rail>

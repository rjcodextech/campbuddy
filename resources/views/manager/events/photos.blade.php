<x-manager-layout title="Photos & Logos" :subtitle="$event->display_name"
                  :breadcrumbs="[['My events', route('manager.dashboard')], [$event->display_name, route('manager.events.details', $event)], ['Photos & Logos']]">
    <x-manager.event-nav :event="$event" current="photos" />

    @include('partials.event-photos-logos')
</x-manager-layout>

<x-app-layout title="Photos & Logos" :subtitle="$event->display_name"
              :breadcrumbs="[['Events', route('admin.events.index')], [$event->display_name, route('admin.events.edit', $event)], ['Photos & Logos']]">
    <x-admin.event-nav :event="$event" current="photos" />

    @include('partials.event-photos-logos')
</x-app-layout>

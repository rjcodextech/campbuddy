<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveEventImageRequest;
use App\Models\Event;
use App\Models\EventImageOverride;
use App\Support\PhotoLogoSyncService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use RuntimeException;

/**
 * Admin → Events → Photos & Logos.
 * Lets admins paste an image link (or upload a file) for any missing/wrong
 * organizer, speaker, volunteer, or sponsor image, fetch it into local storage,
 * and sync it across the entire event + Sponsor Logo Repository.
 */
class EventPhotosController extends Controller
{
    public function index(Event $event, Request $request): View
    {
        Gate::authorize('viewAny', Event::class);

        $data = PhotoLogoSyncService::eventPhotosPageData($event, (string) $request->query('show', 'missing'));

        return view('admin.events.photos', $data + [
            'event' => $event,
            'storeRoute' => route('admin.events.photos.store', $event),
            'destroyRouteName' => 'admin.events.photos.destroy',
            'filterBaseUrl' => route('admin.events.photos.index', $event),
            'sponsorRepoUrl' => route('admin.sponsor-logos.index'),
        ]);
    }

    public function store(SaveEventImageRequest $request, Event $event): RedirectResponse
    {
        Gate::authorize('update', $event);

        $type = $request->string('entity_type')->toString();
        $name = $request->string('display_name')->toString();

        try {
            PhotoLogoSyncService::saveEventImage(
                event: $event,
                entityType: $type,
                displayName: $name,
                imageUrl: $request->input('image_url'),
                uploadedFile: $request->file('image_file'),
                actorType: 'admin',
                actorId: (int) $request->user()->id,
                saveToSponsorRepo: $request->boolean('save_to_repository', true),
                sponsorWebsite: $request->input('sponsor_website'),
            );
        } catch (RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $label = EventImageOverride::LABELS[$type] ?? ucfirst($type);

        return back()->with('status', "{$label} image for “{$name}” fetched & applied everywhere for this event.");
    }

    public function destroy(Event $event, EventImageOverride $override): RedirectResponse
    {
        Gate::authorize('update', $event);
        abort_unless($override->event_id === $event->id, 404);

        $name = $override->display_name;
        if ($override->path) {
            Storage::disk($override->disk ?: 'public')->delete($override->path);
        }
        $override->delete();
        PhotoLogoSyncService::syncStoredEventFeeds($event);

        return back()->with('status', "Removed custom image override for “{$name}”. Re-run Event refresh if needed to restore site photo.");
    }
}

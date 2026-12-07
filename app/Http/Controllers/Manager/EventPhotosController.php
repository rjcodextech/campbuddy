<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureEventManager;
use App\Http\Requests\SaveEventImageRequest;
use App\Models\EventImageOverride;
use App\Support\ManagerActivity;
use App\Support\PhotoLogoSyncService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use RuntimeException;

/**
 * Manager → Events → Photos & Logos.
 * Same capabilities as the admin's Photos & Logos page for the manager's own events.
 */
class EventPhotosController extends Controller
{
    use ResolvesManagedEvent;

    public function index(Request $request, string $eventId): View
    {
        $event = $this->managedEvent($request, $eventId);

        $data = PhotoLogoSyncService::eventPhotosPageData($event, (string) $request->query('show', 'missing'));

        return view('manager.events.photos', $data + [
            'event' => $event,
            'storeRoute' => route('manager.events.photos.store', $event),
            'destroyRouteName' => 'manager.events.photos.destroy',
            'filterBaseUrl' => route('manager.events.photos.index', $event),
            'sponsorRepoUrl' => null,
        ]);
    }

    public function store(SaveEventImageRequest $request, string $eventId): RedirectResponse
    {
        $event = $this->managedEvent($request, $eventId);
        $manager = $request->user(EnsureEventManager::GUARD);

        $type = $request->string('entity_type')->toString();
        $name = $request->string('display_name')->toString();

        try {
            PhotoLogoSyncService::saveEventImage(
                event: $event,
                entityType: $type,
                displayName: $name,
                imageUrl: $request->input('image_url'),
                uploadedFile: $request->file('image_file'),
                actorType: 'manager',
                actorId: (int) $manager->id,
                saveToSponsorRepo: $request->boolean('save_to_repository', true),
                sponsorWebsite: $request->input('sponsor_website'),
            );
        } catch (RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $label = EventImageOverride::LABELS[$type] ?? ucfirst($type);
        ManagerActivity::record($manager, $event, 'photos', 'updated', "Fetched {$label} image for {$name}");

        return back()->with('status', "{$label} image for “{$name}” fetched & applied everywhere for this event.");
    }

    public function destroy(Request $request, string $eventId, int $overrideId): RedirectResponse
    {
        $event = $this->managedEvent($request, $eventId);
        $manager = $request->user(EnsureEventManager::GUARD);

        $override = EventImageOverride::where('event_id', $event->id)->findOrFail($overrideId);
        $name = $override->display_name;

        if ($override->path) {
            Storage::disk($override->disk ?: 'public')->delete($override->path);
        }
        $override->delete();
        PhotoLogoSyncService::syncStoredEventFeeds($event);
        ManagerActivity::record($manager, $event, 'photos', 'removed', "Removed custom image override for {$name}");

        return back()->with('status', "Removed custom image override for “{$name}”.");
    }
}

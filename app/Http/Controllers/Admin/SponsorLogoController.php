<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveSponsorLogoRequest;
use App\Models\Event;
use App\Models\SponsorLogo;
use App\Support\EventData;
use App\Support\PhotoLogoSyncService;
use App\Support\RemoteImageFetcher;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use RuntimeException;
use Throwable;

/**
 * Unique Sponsor Logo Repository (Admin-only).
 *
 * WordCamps share many recurring sponsors (Hostinger, Bluehost, Elementor,
 * Automattic, etc.). Keeping one canonical record per normalized sponsor name
 * fills missing logos across events automatically and lets admins update a
 * sponsor's logo in one place.
 */
class SponsorLogoController extends Controller
{
    public const FILTERS = [
        'all' => 'All',
        'manual' => 'Admin updated',
        'remote' => 'Remote URL only',
    ];

    public function index(Request $request): View
    {
        $q = trim((string) $request->query('q', ''));
        $show = array_key_exists($request->query('show'), self::FILTERS) ? (string) $request->query('show') : 'all';

        $logos = SponsorLogo::query()
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub->where('name', 'like', "%{$q}%")->orWhere('website_host', 'like', "%{$q}%")))
            ->when($show === 'manual', fn ($query) => $query->where('is_manual', true))
            ->when($show === 'remote', fn ($query) => $query->whereNull('path')->whereNotNull('source_url'))
            ->orderByDesc('is_manual')
            ->orderBy('name')
            ->paginate(24)
            ->withQueryString();

        $missingAcrossEvents = $this->countMissingSponsorLogosAcrossEvents();

        return view('admin.sponsor-logos.index', [
            'logos' => $logos,
            'q' => $q,
            'show' => $show,
            'counts' => [
                'all' => SponsorLogo::count(),
                'manual' => SponsorLogo::where('is_manual', true)->count(),
                'remote' => SponsorLogo::whereNull('path')->whereNotNull('source_url')->count(),
            ],
            'missingAcrossEvents' => $missingAcrossEvents,
        ]);
    }

    public function store(SaveSponsorLogoRequest $request): RedirectResponse
    {
        try {
            $logo = PhotoLogoSyncService::saveSponsorRepositoryLogo(
                name: $request->string('name')->toString(),
                imageUrl: $request->input('image_url'),
                uploadedFile: $request->file('image_file'),
                adminId: $request->user()->id,
                website: $request->input('website'),
            );
        } catch (RuntimeException $e) {
            return back()->withInput()->with('error', $e->getMessage());
        }

        $scope = (string) $request->input('apply_scope', 'missing');
        $applied = $scope === 'none'
            ? 0
            : PhotoLogoSyncService::applySponsorLogoToEvents($logo, $scope === 'all');

        $suffix = $applied > 0 ? " Applied to {$applied} ".($applied === 1 ? 'event.' : 'events.') : '';

        return redirect()->route('admin.sponsor-logos.index')
            ->with('status', "Sponsor logo for “{$logo->name}” saved to the repository.{$suffix}");
    }

    public function update(SaveSponsorLogoRequest $request, SponsorLogo $sponsorLogo): RedirectResponse
    {
        try {
            $logo = PhotoLogoSyncService::saveSponsorRepositoryLogo(
                name: $request->string('name')->toString(),
                imageUrl: $request->input('image_url'),
                uploadedFile: $request->file('image_file'),
                adminId: $request->user()->id,
                website: $request->input('website'),
                existing: $sponsorLogo,
            );
        } catch (RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $scope = (string) $request->input('apply_scope', 'missing');
        $applied = $scope === 'none'
            ? 0
            : PhotoLogoSyncService::applySponsorLogoToEvents($logo, $scope === 'all');

        $suffix = $applied > 0 ? " Updated across {$applied} ".($applied === 1 ? 'event.' : 'events.') : '';

        return back()->with('status', "Updated “{$logo->name}” logo in the repository.{$suffix}");
    }

    public function apply(Request $request, SponsorLogo $sponsorLogo): RedirectResponse
    {
        $overwrite = $request->boolean('overwrite', false);
        $updated = PhotoLogoSyncService::applySponsorLogoToEvents($sponsorLogo, $overwrite);

        return back()->with(
            'status',
            $updated > 0
                ? "Applied “{$sponsorLogo->name}” logo to {$updated} ".($updated === 1 ? 'event.' : 'events.')
                : "All matching events already have a logo for “{$sponsorLogo->name}”."
        );
    }

    public function syncMissing(): RedirectResponse
    {
        $downloaded = 0;
        SponsorLogo::whereNull('path')->whereNotNull('source_url')->chunkById(50, function ($batch) use (&$downloaded) {
            foreach ($batch as $logo) {
                try {
                    $fetched = RemoteImageFetcher::fetchToPublicDisk((string) $logo->source_url, 'sponsor-logos/'.now()->format('Y/m'), true);
                    $logo->forceFill([
                        'disk' => $fetched['disk'],
                        'path' => $fetched['path'],
                        'mime_type' => $fetched['mime_type'],
                    ])->save();
                    $downloaded++;
                } catch (Throwable) {
                    // Skip broken remote URL; admin can replace manually
                }
            }
        });

        $eventsUpdated = 0;
        Event::query()->get()->each(function (Event $event) use (&$eventsUpdated) {
            $before = EventData::get($event->id, 'sponsors');
            PhotoLogoSyncService::syncStoredEventFeeds($event);
            $after = EventData::get($event->id, 'sponsors');
            if ($before !== $after) {
                $eventsUpdated++;
            }
        });

        return back()->with(
            'status',
            "Repository sync complete: {$downloaded} remote ".($downloaded === 1 ? 'logo' : 'logos')." cached locally, {$eventsUpdated} ".($eventsUpdated === 1 ? 'event' : 'events').' filled with missing sponsor logos.'
        );
    }

    public function destroy(SponsorLogo $sponsorLogo): RedirectResponse
    {
        $name = $sponsorLogo->name;
        if ($sponsorLogo->path) {
            Storage::disk($sponsorLogo->disk ?: 'public')->delete($sponsorLogo->path);
        }
        $sponsorLogo->delete();

        return back()->with('status', "Removed “{$name}” from the sponsor logo repository.");
    }

    private function countMissingSponsorLogosAcrossEvents(): int
    {
        $missing = 0;
        $eventIds = Event::whereIn('status', ['approved', 'active'])->pluck('id')->all();
        foreach (EventData::getMany($eventIds, 'sponsors') as $list) {
            foreach ($list ?? [] as $sponsor) {
                if (is_array($sponsor) && empty($sponsor['logo_url'])) {
                    $missing++;
                }
            }
        }

        return $missing;
    }
}

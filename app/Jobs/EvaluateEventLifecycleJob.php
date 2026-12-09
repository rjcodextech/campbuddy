<?php

namespace App\Jobs;

use App\Models\Event;
use App\Models\FetchLog;
use App\Support\EventTime;
use App\Support\WordCampRelay;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

/**
 * Daily lifecycle sweep, independent of the discovery cadence:
 *
 * 1. Archive: an active/approved event whose last day is over is done, so it
 *    moves to archived automatically — but only LISTED_DAYS (30 days)
 *    after that day (EventTime::listingEnd), so it stays on the picker as
 *    "Completed" until then. Once those 30 days pass, the scheduled cleanup
 *    (`campbuddy:erase-expired-data`) removes the event and its event-specific data.
 *    Its last day is its end date, start date or last scheduled session day,
 *    whichever is latest (see EventTime::lastDay: DiscoverWordCampsJob can't always
 *    supply an end date). A draft event that's already past and never got promoted
 *    stays un-archived as a draft until the 30-day cleanup deletes it.
 * 2. Auto-publish: a still-upcoming draft is trusted enough to go live
 *    without manual admin approval once its own website is reachable
 *    AND it already has at least one public attendee — reuses
 *    ParseAttendeeRosterJob so the roster is actually ingested, not
 *    just probed, and skips the roster fetch entirely for a site
 *    whose Attendees page isn't reachable (missing, private, site down).
 *
 * Neither rule ever touches an event outside these exact conditions —
 * this never demotes something an admin already approved/archived, and
 * never re-evaluates an event this job already promoted or archived.
 */
class EvaluateEventLifecycleJob implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        $this->archiveCompletedEvents();
        $this->autoPublishReadyDrafts();
    }

    private function archiveCompletedEvents(): void
    {
        Event::whereIn('status', ['active', 'approved'])
            ->get()
            ->each(function (Event $event) {
                // Archived (its pages stop being public) only once its last day
                // has ended at the venue *and* the listing days after it have
                // passed (EventTime::listingEnd): a scraped event may have no
                // end date, or a wrong one, and attendees must never lose the
                // app — or their plans — while it might still be on.
                if (EventTime::listed($event)) {
                    return;
                }

                $event->update(['status' => 'archived']);

                FetchLog::create([
                    'event_id' => $event->id,
                    'source' => 'lifecycle',
                    'job_type' => 'lifecycle',
                    'status' => 'ok',
                    'message' => 'Archived automatically — event dates have passed.',
                    'fetched_at' => now(),
                ]);
            });
    }

    private function autoPublishReadyDrafts(): void
    {
        Event::where('status', 'draft')
            ->get()
            ->each(function (Event $event) {
                // Its Attendees page, not just the site: many WordCamps have
                // none (or not yet), and a 404 there is "not ready", not a
                // failure to log every night (8 Oct 2026).
                if (! $this->isReachable(rtrim($event->source_site_url, '/').'/attendees/')) {
                    return;
                }

                try {
                    ParseAttendeeRosterJob::dispatchSync($event);
                } catch (Throwable) {
                    // Already logged by the roster job itself — treated
                    // as "not ready yet" here, not a reason to stop the
                    // sweep for the rest of the drafts.
                }

                $hasAttendee = $event->attendeeRoster()->where('is_suppressed', false)->exists();

                if (! $hasAttendee) {
                    return;
                }

                $event->update(['status' => 'active']);

                FetchLog::create([
                    'event_id' => $event->id,
                    'source' => 'lifecycle',
                    'job_type' => 'lifecycle',
                    'status' => 'ok',
                    'message' => 'Auto-published — public website reachable and at least one attendee found.',
                    'fetched_at' => now(),
                ]);
            });
    }

    private function isReachable(string $url): bool
    {
        try {
            return WordCampRelay::request($url, 10)
                ->get(WordCampRelay::url($url), WordCampRelay::query($url))
                ->successful();
        } catch (Throwable) {
            return false;
        }
    }
}

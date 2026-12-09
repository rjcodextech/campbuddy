<?php

use App\Jobs\DiscoverWordCampsJob;
use App\Jobs\EvaluateEventLifecycleJob;
use App\Jobs\FetchBrandingAssetsJob;
use App\Jobs\FetchEventInfoJob;
use App\Jobs\FetchSpeakersSponsorsSessionsJob;
use App\Jobs\FetchContributorTablesJob;
use App\Jobs\FillMissingPhotosJob;
use App\Jobs\ParseAttendeeRosterJob;
use App\Jobs\SendSessionRemindersJob;
use App\Jobs\SendAfterEventPushesJob;
use App\Jobs\SendThankYouPushJob;
use App\Models\DeviceTransfer;
use App\Models\Event;
use App\Support\EventTime;
use App\Support\FetchLogRetention;
use App\Support\SystemHealth;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
|--------------------------------------------------------------------------
| Scheduled ingestion
|--------------------------------------------------------------------------
| One cPanel cron entry (`schedule:run` every minute) dispatches
| each job on its own cadence from here — and, last of all, works the queue
| off (see "Queue worker" at the bottom), so no separate worker process is
| needed on shared hosting. FetchSpeakersSponsorsSessionsJob
| runs every 15 minutes per active event, matching V1's old refresh
| cadence; ParseAttendeeRosterJob runs once daily at midnight since
| it's a scrape of someone else's site, not an API with a rate limit.
| FetchBrandingAssetsJob runs when an event goes live (EventObserver) and,
| as a safety net, a daily backfill for live events still missing a logo or
| favicon.
|
| Jobs run sequentially with a small stagger, never concurrently against
| multiple upstream WordCamp sites at once. A finished event stops being
| fetched FETCH_DAYS after its last day (EventTime::refreshing), stays
| listed as "Completed" for RETENTION_DAYS (30 days), and is then archived
| and cleaned along with its event-specific data.
*/
Schedule::call(function () {
    Event::whereIn('status', ['approved', 'active'])->get()->filter(fn (Event $event) => EventTime::refreshing($event))->values()->each(function (Event $event) {
        FetchSpeakersSponsorsSessionsJob::dispatch($event);
    });
})->twiceDaily(5, 17)->name('ingest-sessions-speakers-sponsors')->withoutOverlapping(30);

// On event day(s), runs on the same 12-hour cadence (5:00 AM & 5:00 PM) as all other scheduled jobs.
Schedule::call(function () {
    Event::where('status', 'active')
        ->get()
        ->filter(fn (Event $event) => EventTime::isEventDay($event))
        ->values()
        ->each(function (Event $event) {
            FetchSpeakersSponsorsSessionsJob::dispatch($event);
            FetchEventInfoJob::dispatch($event);
            if ($event->attendeeRoster()->exists()) {
                ParseAttendeeRosterJob::dispatch($event);
            }
        });
})->twiceDaily(5, 17)->name('event-day-hourly-refresh')->withoutOverlapping(30);

// Event Information (venue, links, contact…) runs twice daily at 5:00 AM and 5:00 PM. Admin-typed values are never touched.
Schedule::call(function () {
    Event::whereIn('status', ['approved', 'active'])->get()->filter(fn (Event $event) => EventTime::refreshing($event))->values()->each(function (Event $event) {
        FetchEventInfoJob::dispatch($event);
    });
})->twiceDaily(5, 17)->name('ingest-event-info')->withoutOverlapping(30);

// Twice daily at 5:00 AM and 5:00 PM; upserts new attendees and keeps suppressed entries suppressed.
Schedule::call(function () {
    Event::where('status', 'active')->get()->filter(fn (Event $event) => EventTime::refreshing($event))->values()->each(function (Event $event) {
        ParseAttendeeRosterJob::dispatch($event);
    });
})->twiceDaily(5, 17)->name('ingest-attendee-roster')->withoutOverlapping(30);

// A real photo for everyone on the attendee list (FillMissingPhotosJob), on the 12-hour schedule (5:00 AM & 5:00 PM).
Schedule::call(function () {
    Event::where('status', 'active')->get()->filter(fn (Event $event) => EventTime::refreshing($event))->values()->each(function (Event $event) {
        FillMissingPhotosJob::dispatch($event, retryMissing: true);
    });
})->twiceDaily(5, 17)->name('fill-missing-photos')->withoutOverlapping(30);

// Contributor Day teams and table leads from the site's own pages (FetchContributorTablesJob), twice daily at 5:00 AM and 5:00 PM.
Schedule::call(function () {
    Event::whereIn('status', ['approved', 'active'])->get()->filter(fn (Event $event) => EventTime::refreshing($event))->values()->each(function (Event $event) {
        FetchContributorTablesJob::dispatch($event);
    });
})->twiceDaily(5, 17)->name('fetch-contributor-tables')->withoutOverlapping(30);

Schedule::call(function () {
    Event::whereIn('status', ['approved', 'active'])
        ->where(fn ($q) => $q->whereNull('logo_path')->orWhereNull('favicon_path'))
        ->get()->filter(fn (Event $event) => EventTime::refreshing($event))->values()
        ->each(function (Event $event) {
            FetchBrandingAssetsJob::dispatch($event, onlyMissing: true);
        });
})->twiceDaily(5, 17)->name('backfill-event-branding')->withoutOverlapping(30);

// Proof of life for the admin dashboard: records each 12-hour scheduler run (5:00 AM & 5:00 PM).
Schedule::call(fn () => Cache::forever(SystemHealth::HEARTBEAT_KEY, now()->toIso8601String()))
    ->twiceDaily(5, 17)
    ->name('heartbeat');

// Scheduled session reminder sweep on the 12-hour cadence (5:00 AM & 5:00 PM).
Schedule::job(new SendSessionRemindersJob)->twiceDaily(5, 17)->name('send-session-reminders')->withoutOverlapping(30);

// Day 3 after a WordCamp: one thank-you push per event (rating + PDF export), twice daily at 5:00 AM & 5:00 PM.
Schedule::job(new SendThankYouPushJob)->twiceDaily(5, 17)->name('send-thank-you-push')->withoutOverlapping(30);

// Day 7 ("save your data") and day 15 ("take it with you") after a WordCamp: twice daily at 5:00 AM & 5:00 PM.
Schedule::job(new SendAfterEventPushesJob)->twiceDaily(5, 17)->name('send-after-event-pushes')->withoutOverlapping(30);

// Central discovery, twice daily at 5:00 AM & 5:00 PM.
Schedule::job(new DiscoverWordCampsJob)->twiceDaily(5, 17)->name('discover-wordcamps')->withoutOverlapping(30);

// Auto-publish a draft once its site is up and it has a real attendee,
// and archive whatever's 30-day listing window has passed — twice daily at 5:00 AM & 5:00 PM.
Schedule::job(new EvaluateEventLifecycleJob)->twiceDaily(5, 17)->name('evaluate-event-lifecycle')->withoutOverlapping(30);

// Keeps 7 days plus the newest row of each (event, kind of fetch); runs twice daily at 5:00 AM & 5:00 PM.
Schedule::call(fn () => FetchLogRetention::prune())
    ->twiceDaily(5, 17)
    ->name('prune-fetch-log')
    ->withoutOverlapping(30);
// Automatically cleans unused social media artwork caches and old expired event caches twice daily at 5:00 AM & 5:00 PM.
Schedule::call(fn () => Artisan::call('campbuddy:clear-social-cache'))
    ->twiceDaily(5, 17)
    ->name('clear-social-cache')
    ->withoutOverlapping(30);
// The posts due today (SocialPlan), pushed to organizers twice daily at 5:00 AM & 5:00 PM.
Schedule::call(fn () => Artisan::call('campbuddy:post-reminders'))
    ->twiceDaily(5, 17)
    ->name('post-reminders')
    ->withoutOverlapping(30);
// Notify search engines (IndexNow) twice daily in production at 5:00 AM & 5:00 PM.
Schedule::call(fn () => Artisan::call('campbuddy:indexnow'))
    ->twiceDaily(5, 17)
    ->name('indexnow')
    ->withoutOverlapping(30);

// DPDPA compliance & 30-day lifecycle cleanup: delete events completed > 30 days ago
// and all event-specific data (preserving shared assets) twice daily at 5:00 AM & 5:00 PM.
Schedule::call(fn () => Artisan::call('campbuddy:erase-expired-data'))
    ->twiceDaily(5, 17)
    ->name('erase-expired-personal-data')
    ->withoutOverlapping(30);

// "Move my CampBuddy to this device" expired request cleanup at 5:00 AM & 5:00 PM.
Schedule::call(fn () => DeviceTransfer::prune())
    ->twiceDaily(5, 17)
    ->name('prune-device-transfers')
    ->withoutOverlapping(30);

/*
|--------------------------------------------------------------------------
| Queue worker
|--------------------------------------------------------------------------
| Everything above only *dispatches* onto the queue (QUEUE_CONNECTION=
| database). Shared/cPanel hosting has no long-running worker, so without
| this nothing would ever run: no event branding, no schedule refreshes, no
| reminders. Once a minute, after the dispatchers above have queued their
| work, drain the queue and stop. It runs in this same process (Artisan::call,
| not a spawned command — hosts often disable proc_open) and is registered
| last so it sees everything queued this minute. If a real worker (Supervisor
| etc.) is already running, this is harmless — jobs are reserved, never run
| twice — and it can be dropped.
*/
Schedule::call(function () {
    Artisan::call('queue:work', [
        '--stop-when-empty' => true,
        '--max-time' => 300,
        '--tries' => 3,
    ]);
})->twiceDaily(5, 17)
    ->name('work-queue')
    ->withoutOverlapping(30)
    ->when(fn () => config('queue.default') !== 'sync');

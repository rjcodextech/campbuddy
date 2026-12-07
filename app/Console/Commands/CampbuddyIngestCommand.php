<?php

namespace App\Console\Commands;

use App\Jobs\FetchBrandingAssetsJob;
use App\Jobs\FetchContributorTablesJob;
use App\Jobs\FetchEventInfoJob;
use App\Jobs\FetchSpeakersSponsorsSessionsJob;
use App\Jobs\FillMissingPhotosJob;
use App\Jobs\ParseAttendeeRosterJob;
use App\Models\Event;
use App\Support\FetchError;
use Illuminate\Console\Command;
use Throwable;

/**
 * Bootstraps one event's data: runs each job synchronously
 * so the very first `campbuddy:ingest` gives immediate feedback instead
 * of silently queuing.
 */
class CampbuddyIngestCommand extends Command
{
    protected $signature = 'campbuddy:ingest {slug : The event slug to bootstrap}';

    protected $description = "Bootstrap one event's data: branding, event information, sessions/speakers/sponsors, and the attendee roster";

    public function handle(): int
    {
        $event = Event::where('slug', $this->argument('slug'))->first();

        if (! $event) {
            $this->error("No event found with slug \"{$this->argument('slug')}\". Create it first via /admin/events.");

            return self::FAILURE;
        }

        $ok = true;

        $this->info('Fetching branding assets...');
        $ok = $this->runStep($event, 'branding', fn () => FetchBrandingAssetsJob::dispatchSync($event)) && $ok;

        $this->info('Fetching event information (venue, links, contact)...');
        $ok = $this->runStep($event, 'event_info', fn () => FetchEventInfoJob::dispatchSync($event)) && $ok;

        $this->info("Fetching sessions, speakers, and sponsors for \"{$event->display_name}\"...");
        $ok = $this->runStep($event, 'sessions_speakers_sponsors', fn () => FetchSpeakersSponsorsSessionsJob::dispatchSync($event)) && $ok;

        $this->info('Fetching the attendee roster...');
        $ok = $this->runStep($event, 'roster', fn () => ParseAttendeeRosterJob::dispatchSync($event)) && $ok;

        $this->info('Finding photos for the attendee list...');
        $this->runStep($event, 'photos', fn () => FillMissingPhotosJob::dispatchSync($event), required: false);

        $this->info('Reading Contributor Day tables from the site...');
        $this->runStep($event, 'tables', fn () => FetchContributorTablesJob::dispatchSync($event), required: false);

        return $ok ? self::SUCCESS : self::FAILURE;
    }

    private function runStep(Event $event, string $jobType, callable $run, bool $required = true): bool
    {
        $startedAt = now()->subSecond();
        $error = null;

        try {
            $run();
        } catch (Throwable $e) {
            $error = $e;
        }

        $log = $event->fetchLogs()
            ->where('job_type', $jobType)
            ->where('fetched_at', '>=', $startedAt)
            ->latest('id')
            ->first();

        if ($log === null && $error !== null) {
            $this->error('  Failed: '.FetchError::describe($error));

            return false;
        }

        if ($log === null) {
            $this->line('  Nothing to update.');

            return ! $required;
        }

        if ($log->status === 'ok') {
            $this->info("  Done: {$log->message}");

            return true;
        }

        if ($log->status === 'partial') {
            $this->warn("  Partly done: {$log->message}");

            return true;
        }

        $this->error('  Failed: '.($log->message ?: 'unknown error — check the logs.'));

        return false;
    }
}

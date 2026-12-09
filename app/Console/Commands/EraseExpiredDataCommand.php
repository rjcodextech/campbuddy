<?php

namespace App\Console\Commands;

use App\Support\PersonalDataErasure;
use Illuminate\Console\Command;

/**
 * Deletes events completed more than 30 days ago along with their event-specific
 * data while keeping shared assets intact (DPDPA s.8(7)). The scheduler runs it twice daily:
 *
 *   php artisan campbuddy:erase-expired-data            # do it
 *   php artisan campbuddy:erase-expired-data --dry-run  # only count
 */
class EraseExpiredDataCommand extends Command
{
    protected $signature = 'campbuddy:erase-expired-data {--dry-run : Only count what would be removed}';

    protected $description = 'Delete events finished more than 30 days ago and all event-specific data while preserving shared assets';

    public function handle(): int
    {
        $dry = (bool) $this->option('dry-run');
        $removed = PersonalDataErasure::run($dry);

        foreach ($removed as $table => $count) {
            $this->line(str_pad($table, 22).$count);
        }
        $this->info($dry ? 'Dry run — nothing removed.' : 'Done: '.array_sum($removed).' row(s) erased.');

        return self::SUCCESS;
    }
}

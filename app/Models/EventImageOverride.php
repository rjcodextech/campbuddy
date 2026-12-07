<?php

namespace App\Models;

use App\Support\PersonName;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Per-event fetched local image override for an organizer, speaker, volunteer, or sponsor.
 *
 * Applied automatically after every feed sync so manual fixes survive the 15-minute
 * WordCamp refresh and work reliably across web, PWA, Social Studio, and mobile apps.
 */
class EventImageOverride extends Model
{
    public const TYPES = ['organizer', 'speaker', 'volunteer', 'sponsor'];

    public const LABELS = [
        'organizer' => 'Organizer',
        'speaker' => 'Speaker',
        'volunteer' => 'Volunteer',
        'sponsor' => 'Sponsor',
    ];

    protected $fillable = [
        'event_id',
        'entity_type',
        'entity_key',
        'display_name',
        'source_url',
        'disk',
        'path',
        'updated_by_type',
        'updated_by_id',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public static function keyFor(string $type, string $name): string
    {
        if ($type === 'sponsor') {
            return SponsorLogo::normalizeKey($name);
        }

        $loose = PersonName::loose($name);
        $base = $loose !== '' ? $loose : mb_strtolower(trim($name));

        return Str::limit($base, 185, '');
    }

    public function url(): string
    {
        return Storage::disk($this->disk ?: 'public')->url($this->path);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Shared unique repository of WordCamp sponsor logos.
 *
 * The same sponsors (Hostinger, Bluehost, Elementor, Automattic, etc.) support
 * many WordCamps. Storing one canonical record per normalized sponsor name
 * ensures missing logos on any event are automatically filled from the
 * repository and can be updated cleanly in one place by an admin.
 */
class SponsorLogo extends Model
{
    use HasFactory;

    private const GENERIC_HOSTS = [
        'wordcamp.org',
        'wordpress.org',
        'wordpress.com',
        'wp.com',
        'gravatar.com',
        'twitter.com',
        'x.com',
        'facebook.com',
        'instagram.com',
        'linkedin.com',
        'youtube.com',
        'github.com',
    ];

    protected $fillable = [
        'name',
        'normalized_name',
        'website_host',
        'source_url',
        'disk',
        'path',
        'mime_type',
        'is_manual',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_manual' => 'boolean',
        ];
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function normalizeKey(string $name): string
    {
        $trimmed = trim($name);
        if ($trimmed === '') {
            return '';
        }

        $ascii = Str::lower(Str::ascii($trimmed));
        $compact = preg_replace('/[^a-z0-9]+/', '', $ascii) ?? '';

        return $compact !== '' ? Str::limit($compact, 180, '') : 'u:'.md5(mb_strtolower($trimmed));
    }

    public static function extractHost(?string $url): ?string
    {
        if (! is_string($url) || trim($url) === '') {
            return null;
        }

        $host = strtolower((string) parse_url(trim($url), PHP_URL_HOST));
        $host = preg_replace('/^www\./', '', $host) ?: '';
        if ($host === '') {
            return null;
        }

        foreach (self::GENERIC_HOSTS as $blocked) {
            if ($host === $blocked || str_ends_with($host, '.'.$blocked)) {
                return null;
            }
        }

        return $host;
    }

    public function url(): ?string
    {
        if ($this->path) {
            return Storage::disk($this->disk ?: 'public')->url($this->path);
        }

        return $this->source_url ?: null;
    }

    public function hasLocalFile(): bool
    {
        return is_string($this->path) && $this->path !== '';
    }

    /**
     * @param  Collection<string, self>  $byNormalized
     * @param  Collection<string, self>  $byHost
     */
    public static function findMatch(string $name, ?string $website, Collection $byNormalized, Collection $byHost): ?self
    {
        $key = self::normalizeKey($name);
        if ($key !== '' && $byNormalized->has($key)) {
            return $byNormalized->get($key);
        }

        $host = self::extractHost($website);
        if ($host !== null && $byHost->has($host)) {
            return $byHost->get($host);
        }

        return null;
    }
}

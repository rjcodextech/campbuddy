<?php

namespace App\Support;

/**
 * CampBuddy's brand tokens as data, for the Brand guidelines page
 * (/brand-guidelines, resources/views/brand/guidelines.blade.php). The source
 * of truth stays resources/scss/abstracts/_variables.scss
 * (CAMPBUDDY-BRAND-GUIDELINES.md §0); `npm run brand` fails when a hex here
 * drifts from it, so the page always shows the colours the app really uses.
 */
class BrandTokens
{
    /** Approximate share of a screen (§3). */
    public const SHARE = [
        ['Stone Paper', 56, '#F6F5F0', '#111827'],
        ['Carbon Ink', 20, '#111827', '#FFFFFF'],
        ['Signal Vermilion', 12, '#E13B1E', '#FFFFFF'],
        ['Burnt Ember', 5, '#D94E1F', '#FFFFFF'],
        ['Signal Ochre', 4, '#D97706', '#111827'],
        ['Transit Cobalt', 3, '#1D4ED8', '#FFFFFF'],
    ];

    /** group => [token, hex, use] */
    public const COLOURS = [
        'Grounds and text' => [
            ['--paper', '#F6F5F0', 'Uncoated warm stone page ground'],
            ['--paper-soft', '#EDEAE0', 'Stone wash bands, recessed wells, selected rows'],
            ['--line', '#DDD8CA', 'Warm hairline borders and dividers'],
            ['--ink', '#111827', 'Carbon ink text'],
            ['--muted', '#444A54', 'Graphite secondary copy'],
            ['--subtle', '#5C6370', 'Slate meta and timestamps'],
        ],
        'Brand' => [
            ['--brand-primary', '#E13B1E', 'Signal Vermilion — primary fills, icons, live beacon'],
            ['--brand-accent', '#C22D13', 'Pressed vermilion and WCAG AA small brand text'],
            ['--wine', '#D94E1F', 'Burnt Ember — gradient partner'],
            ['--gold', '#D97706', 'Signal Ochre — selected chips (ink on gold), highlights on dark stage'],
            ['--peach', '#FDE8DF', 'Vermilion tint — secondary buttons, active nav pills'],
        ],
        'Roles and status' => [
            ['--teal', '#1D4ED8', 'Transit Cobalt — sessions, tracks, "now"'],
            ['--navy', '#182235', 'Midnight Hall — live departure-board stage'],
            ['--success', '#059669', 'Emerald — offline ready, saved, checked in'],
            ['--danger', '#DC2626', 'Crimson — errors, deletes, urgent alerts'],
        ],
    ];

    /** [label, foreground, background] pairs every screen relies on (§3). */
    public const CONTRAST = [
        ['Carbon Ink on Warm Stone', '#111827', '#F6F5F0'],
        ['Vermilion Text on Warm Stone', '#C22D13', '#F6F5F0'],
        ['White on Deep Ember', '#FFFFFF', '#B42810'],
        ['Graphite on Warm Stone', '#444A54', '#F6F5F0'],
        ['Signal Ochre on Midnight Hall', '#D97706', '#182235'],
        ['Transit Cobalt on Warm Stone', '#1D4ED8', '#F6F5F0'],
    ];

    /** [role, family, weight, size px, sample] (§4). */
    public const TYPE_SCALE = [
        ['Display', 'display', 800, 56, '12–13 Dec'],
        ['H1', 'display', 800, 32, 'Your WordCamp companion'],
        ['H2', 'display', 800, 24, 'Happening now'],
        ['H3', 'display', 700, 20, 'Registration + Breakfast'],
        ['H4', 'display', 700, 18, 'Find your people'],
        ['Lead', 'sans', 400, 18, 'Plan your day, meet people who share your interests.'],
        ['Body', 'sans', 400, 16, 'Every text colour reaches 4.5:1 on paper and on cards.'],
        ['Small', 'sans', 400, 14, 'Next on the schedule, starts Sat 8:00 AM.'],
        ['Kicker', 'sans', 700, 12, 'NEW UPDATE'],
        ['Badge', 'sans', 700, 12, 'SPEAKER'],
    ];

    /** [name, px] (§5). */
    public const SPACE = [['1', 4], ['2', 8], ['3', 12], ['4', 16], ['6', 24], ['8', 32], ['10', 40], ['12', 48], ['16', 64], ['20', 80], ['24', 96]];

    /** [surface, px] (§5). */
    public const RADII = [['Chip', 4], ['Input', 8], ['Row', 12], ['Card', 16], ['Sheet', 24], ['Stage', 28], ['Pill', 999]];

    /** [name, CSS box-shadow] (§5). */
    public const SHADOWS = [
        ['sm', '0 1px 2px rgba(17, 24, 39, 0.05), 0 1px 3px rgba(17, 24, 39, 0.04)'],
        ['md', '0 2px 4px -1px rgba(17, 24, 39, 0.05), 0 8px 20px -6px rgba(17, 24, 39, 0.10)'],
        ['lg', '0 4px 10px -2px rgba(17, 24, 39, 0.06), 0 16px 32px -12px rgba(17, 24, 39, 0.16)'],
        ['xl', '0 8px 16px -4px rgba(17, 24, 39, 0.08), 0 24px 48px -16px rgba(17, 24, 39, 0.22)'],
        ['glow-lift', '0 6px 18px -4px rgba(225, 59, 30, 0.28)'],
    ];

    /** [say, avoid] (§6). */
    public const VOICE = [
        ['Plain', 'Tap a session to add it to My Day.', 'Leverage our scheduling capabilities.'],
        ['Friendly — one person, “you”', 'Your first WordCamp? Start here.', 'Users can access onboarding.'],
        ['Calm', 'A free app for WordCamp attendees.', 'A revolutionary, game-changing experience!!!'],
        ['Correct', 'WordPress · WordCamp · CampBuddy', 'Wordpress · Wordcamp · Campbuddy'],
    ];

    public const BANNED = ['revolutionary', 'game-changer', 'seamless', 'unlock', 'elevate', 'supercharge'];

    // Social posts and reels (§8–§9): the studio's own numbers (resources/js/studio/), held equal by tests/js/studio.test.mjs.

    /** [size, use] */
    public const SOCIAL_SIZES = [
        ['1080 × 1350', 'Instagram portrait (default)'],
        ['1080 × 1080', 'Square, Instagram and LinkedIn'],
        ['1080 × 1920', 'Story and reel cover'],
        ['1600 × 900', 'X'],
        ['1200 × 627', 'LinkedIn and blog link'],
    ];

    /** [name, times the size, DPI] */
    public const SOCIAL_QUALITY = [['HD', 2, 300], ['Print', 6, 600]];

    public const POST_TEMPLATES = ['Blueprint', 'Daylight', 'Classic', 'Poster', 'Frame', 'Ticket', 'Magazine', 'Split', 'Minimal'];

    public const PEOPLE_TEMPLATES = ['Blueprint', 'Daylight', 'Classic', 'Polaroid', 'Badge', 'Split', 'Minimal', 'Spotlight', 'Arch'];

    public const REEL_TEMPLATES = ['Blueprint', 'Pulse', 'Daylight', 'Stage', 'Poster', 'Photo', 'Minimal'];

    /** Where a reel's words and logos may stand, in px of 1080 × 1920 (below y 1000 words end at `rail`). */
    public const REEL_SAFE = ['top' => 250, 'bottom' => 1606, 'left' => 84, 'right' => 996, 'rail' => 900];

    /** [part, beats at least, what, colour] */
    public const REEL_BEATS = [
        ['Hook', 4, 'Complete on the first frame, three seconds at most.', '#E13B1E'],
        ['The topic', 4, 'One idea or person a cut, as long as it takes to read.', '#1D4ED8'],
        ['When and where', 5, 'One slide with the dates and the venue.', '#D97706'],
        ['End card', 8, 'One call, the QR and campbuddy.club.', '#059669'],
    ];

    /** WCAG contrast ratio of two #RRGGBB colours. */
    public static function contrast(string $a, string $b): float
    {
        return MobileAppConfig::contrast($a, $b);
    }
}

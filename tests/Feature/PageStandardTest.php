<?php

namespace Tests\Feature;

use App\Models\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

/**
 * Guardrail for the page standard (DESIGN.md → Layout → Page anatomy, owner-approved 30 Nov 2026):
 * every attendee page opens with the one page head, the two home pages put it on a stage, every
 * section head is a platform sign, and every page ends with the one footer. If one of these fails,
 * the page was built by hand instead of with <x-attendee.page-head> / partials/footer — fix the page,
 * don't loosen the test.
 */
class PageStandardTest extends TestCase
{
    use RefreshDatabase;

    /** Markup the standard retired. None of it may come back. */
    private const RETIRED = [
        'broadsheet-masthead', 'hero-creative', 'hero-breadcrumb', 'class="legal-footer"',
        'section-head--page', 'section-head__context', 'event-footer', 'landing-hero__title',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Queue::fake();
    }

    private function event(): Event
    {
        return Event::create([
            'slug' => 'wc-standard',
            'display_name' => 'WordCamp Standard 2026',
            'short_name' => '#wcstandard',
            'source_site_url' => 'https://standard.wordcamp.org/2026',
            'starts_on' => now()->addDays(5)->toDateString(),
            'ends_on' => now()->addDays(6)->toDateString(),
            'status' => 'active',
            'is_visible' => true,
            'info' => ['venue' => 'Town Hall, Jaipur'],
        ]);
    }

    /** @return array<string, array{html: string, shell: string, hub: bool}> */
    private function pages(): array
    {
        $event = $this->event();
        $get = fn (string $url) => $this->get($url)->assertOk()->getContent();

        return [
            'picker' => ['html' => $get('/'), 'shell' => 'site', 'hub' => true],
            'about' => ['html' => $get(route('about')), 'shell' => 'site', 'hub' => false],
            'guide' => ['html' => $get(route('guide')), 'shell' => 'site', 'hub' => false],
            'privacy' => ['html' => $get(route('privacy')), 'shell' => 'site', 'hub' => false],
            'terms' => ['html' => $get(route('terms')), 'shell' => 'site', 'hub' => false],
            'brand' => ['html' => $get(route('brand-guidelines')), 'shell' => 'site', 'hub' => false],
            'memories' => ['html' => $get(route('event.memories', $event)), 'shell' => 'site', 'hub' => false],
            'event home' => ['html' => $get(route('event.home', $event)), 'shell' => 'event', 'hub' => true],
            'my day' => ['html' => $get(route('event.my-day', $event)), 'shell' => 'event', 'hub' => false],
            'explore' => ['html' => $get(route('event.explore', $event)), 'shell' => 'event', 'hub' => false],
            'quest' => ['html' => $get(route('event.quest', $event)), 'shell' => 'event', 'hub' => false],
            'contribute' => ['html' => $get(route('event.contribute', $event)), 'shell' => 'event', 'hub' => false],
            'camp card' => ['html' => $get(route('event.camp-card', $event)), 'shell' => 'event', 'hub' => false],
            'event guide' => ['html' => $get(route('event.guide', $event)), 'shell' => 'event', 'hub' => false],
            'roster removal' => ['html' => $get(route('event.roster-removal.show', $event)), 'shell' => 'event', 'hub' => false],
        ];
    }

    public function test_every_page_opens_with_the_one_page_head_and_its_only_h1(): void
    {
        foreach ($this->pages() as $page => ['html' => $html, 'hub' => $hub]) {
            $this->assertSame(1, preg_match_all('/<header class="page-head\b/', $html), "{$page}: exactly one page head");
            $this->assertSame(1, preg_match_all('/<h1\b/', $html), "{$page}: exactly one h1");
            $this->assertMatchesRegularExpression('/<h1\b[^>]*class="page-head__title"/', $html, "{$page}: the h1 is the page head's title");
            $this->assertSame($hub, str_contains($html, 'page-head--hub'), "{$page}: ".($hub ? 'a home page has the hub page head' : 'only the two home pages use the hub page head'));

            if ($page !== 'picker') {
                $this->assertStringContainsString('class="page-head__trail" aria-label="Breadcrumb"', $html, "{$page}: the page head starts with its breadcrumb trail");
            }
        }
    }

    public function test_the_two_home_pages_put_the_page_head_and_board_on_one_stage(): void
    {
        foreach ($this->pages() as $page => ['html' => $html, 'hub' => $hub]) {
            $this->assertSame($hub ? 1 : 0, substr_count($html, 'class="page-stage"'), "{$page}: the stage belongs to the two home pages only");

            if ($hub) {
                $this->assertMatchesRegularExpression('/class="page-stage">.*?<header class="page-head\b.*?status-board/s', $html, "{$page}: page head, then the status board, inside the stage");
            }
        }
    }

    public function test_every_section_head_is_a_platform_sign(): void
    {
        foreach ($this->pages() as $page => ['html' => $html]) {
            $main = preg_replace('/<template\b.*?<\/template>/s', '', $html);
            preg_match_all('/<div class="section-head(?:\s[^"]*)?"[^>]*>(.*?)<\/div>/s', $main, $heads);

            foreach ($heads[1] as $i => $inside) {
                $this->assertStringContainsString('section-head__marker', $inside, "{$page}: section head #".($i + 1).' has its station marker (icon tile)');
            }
        }
    }

    public function test_every_page_ends_with_the_one_footer(): void
    {
        foreach ($this->pages() as $page => ['html' => $html, 'shell' => $shell]) {
            $this->assertSame(1, substr_count($html, '<footer class="site-footer"'), "{$page}: exactly one footer, the shared one");
            $this->assertStringContainsString('data-analytics-choice', $html, "{$page}: the footer keeps the DPDP Analytics choice button");
            $this->assertStringContainsString('href="'.route('privacy').'"', $html, "{$page}: the footer links Privacy");
            $this->assertSame($shell === 'event', str_contains($html, 'class="site-footer__staff"'), "{$page}: the staff sign-in line is on a WordCamp's pages only");
        }
    }

    public function test_retired_page_markup_does_not_come_back(): void
    {
        foreach ($this->pages() as $page => ['html' => $html]) {
            foreach (self::RETIRED as $old) {
                $this->assertStringNotContainsString($old, $html, "{$page}: retired markup '{$old}' is back — use the page standard");
            }
        }
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Event;
use Illuminate\Http\RedirectResponse;

/**
 * The short link on every Studio card's QR (1 Dec 2026): /q/{event id}/{post or role}.
 * A QR of the full event address with its four utm_ tags needs ~45 modules and could
 * not be scanned off a phone screen; this one needs ~29. It sends the visitor on to
 * the event in CampBuddy with the same tags the long link carried, so Analytics
 * sees the same campaign and content. The event page itself decides whether the
 * event can be shown (a draft or hidden event 404s there).
 */
class ShortLinkController extends Controller
{
    public function __invoke(string $eventId, string $content): RedirectResponse
    {
        $event = Event::query()->find((int) $eventId);
        abort_if($event === null, 404);

        return redirect()->to(route('event.home', $event).'?'.http_build_query([
            'utm_source' => 'campbuddy',
            'utm_medium' => 'social',
            'utm_campaign' => $event->slug,
            'utm_content' => $content,
        ]), 302);
    }
}

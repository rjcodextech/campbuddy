{{--
    One deal on Explore → Deals, drawn as a ticket (styles: components/_sponsor.scss,
    .deal-card): who it's from (logo, name, website) with the highlight as a
    stamp, and the offer; a perforated line with a "Details" tab (phones: the
    description and small print open under it; wider screens show them); then
    the stub, with a coupon code and its Copy button, and one button that opens it:
      - with a contact form first → deal-leads.js (data-lead-offer-*);
      - inside the app → explore.js / in-app-browser.js (data-inapp-*);
      - in a new tab → a plain link, so a referral or affiliate link keeps
        its credit (a framed site loses its cookies).
--}}
@php
    $name = $offer->displayName();
    $cta = $offer->cta_label ?: 'Get the deal';
    // Web addresses only, whatever was saved: a javascript: link here would run in the app.
    $dealUrl = \App\Support\SafeUrl::web($offer->url) ?? '#';
@endphp

{{-- data-promo-*: what explore.js reports as a GA4 promotion (view / select), with its place in the list. --}}
<article class="deal-card" aria-label="{{ $name }}"
         data-seo-entity="deal" data-promo-id="{{ $offer->id }}" data-promo-name="{{ $offer->title }}" data-promo-creative="{{ $name }}" data-position="{{ $position ?? 0 }}">
    <div class="deal-card__head">
        <span class="deal-card__logo" aria-hidden="true">
            @if ($offer->mediaAsset)
                <img src="{{ $offer->mediaAsset->url() }}" alt="" loading="lazy" data-fallback="/media/icons/icon-192.png" onerror="this.onerror=null; this.src='/media/icons/icon-192.png';">
            @elseif ($offer->icon)
                <span class="deal-card__emoji">{{ $offer->icon }}</span>
            @else
                <x-attendee.line-icon name="tag" />
            @endif
        </span>

        <div class="deal-card__who">
            <span class="deal-card__name">{{ $name }}</span>
            @if ($offer->displayWebsite())
                <span class="deal-card__site">{{ $offer->displayWebsite() }}</span>
            @endif
        </div>

        @if ($offer->highlight)
            <span class="deal-card__tag">{{ $offer->highlight }}</span>
        @endif
    </div>

    @if ($offer->brand)
        <p class="deal-card__title">{{ $offer->title }}</p>
    @endif

    {{-- The perforation. Phones: the description (and small print) start closed under its "Details" tab (explore.js adds .is-collapsible; wider screens and no-JS show all). --}}
    <div class="deal-card__perf">
        <button type="button" class="deal-card__toggle" aria-expanded="false" aria-controls="deal-more-{{ $offer->id }}" data-card-details data-target="details_toggle">
            <span class="deal-card__toggle-open">Details</span><span class="deal-card__toggle-close">Hide details</span>
            <x-attendee.line-icon name="chevron-down" />
        </button>
    </div>
    <div class="deal-card__more" id="deal-more-{{ $offer->id }}">
        <div class="deal-card__more-in">
            <p class="deal-card__desc">{{ $offer->description }}</p>

            @if ($offer->terms)
                <p class="deal-card__terms">{{ $offer->terms }}</p>
            @endif
        </div>
    </div>

    <div class="deal-card__stub">
    @if ($offer->coupon_code)
        <div class="deal-card__code">
            <span class="deal-card__code-label">Code</span>
            <code class="deal-card__code-value">{{ $offer->coupon_code }}</code>
            <button type="button" class="btn btn--outline btn--compact" data-copy-code="{{ $offer->coupon_code }}" data-target="copy_code">Copy</button>
        </div>
    @endif

    <div class="deal-card__foot">
        @if ($offer->capture_leads)
            <button type="button" class="btn btn--primary btn--full deal-card__cta"
                    data-lead-offer-id="{{ $offer->id }}"
                    data-lead-offer-url="{{ $dealUrl }}"
                    data-lead-offer-title="{{ $name }}"
                    data-lead-new-tab="{{ $offer->opens_in_app ? '0' : '1' }}"
                    data-lead-form="{{ json_encode($offer->leadForm()) }}"
                    data-target="lead_form_cta">{{ $cta }} →</button>
            <span class="deal-card__note"><x-attendee.line-icon name="clipboard" /> Short form first</span>
        @elseif ($offer->opens_in_app)
            <button type="button" class="btn btn--primary btn--full deal-card__cta"
                    data-inapp-url="{{ $dealUrl }}"
                    data-inapp-title="{{ $name }}"
                    data-target="in_app_cta">{{ $cta }} →</button>
        @else
            <a href="{{ $dealUrl }}" target="_blank" rel="noopener sponsored" class="btn btn--primary btn--full deal-card__cta"
               data-deal-link data-deal-title="{{ $name }}"
               data-target="external_cta">{{ $cta }} <x-attendee.line-icon name="external" /></a>
        @endif
    </div>
    </div>
</article>

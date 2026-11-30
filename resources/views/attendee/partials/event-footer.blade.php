<footer class="legal-footer" aria-label="Legal and Compliance">
    <div class="legal-footer__links">
        <a href="{{ route('privacy') }}" class="legal-footer__link" data-legal="privacy">Privacy Policy</a>
        <span class="legal-footer__sep" aria-hidden="true">&bull;</span>
        <a href="{{ route('terms') }}" class="legal-footer__link" data-legal="terms">Terms of Use</a>
        <span class="legal-footer__sep" aria-hidden="true">&bull;</span>
        <a href="{{ route('privacy') }}#dpdp" class="legal-footer__link" data-legal="privacy">DPDP Act 2023</a>
        <span class="legal-footer__sep" aria-hidden="true">&bull;</span>
        <a href="{{ route('guide') }}" class="legal-footer__link">Guide</a>
    </div>
    <div class="legal-footer__staff">
        <span>Event staff:</span>
        <a href="{{ route('manager.login') }}" class="legal-footer__link">Organizer sign in</a>
        <span class="legal-footer__sep" aria-hidden="true">&bull;</span>
        <a href="{{ route('login') }}" class="legal-footer__link">Admin sign in</a>
    </div>
    <p class="legal-footer__tagline">{{ config('campbuddy.name') }} &middot; Local-first Community Companion</p>
</footer>

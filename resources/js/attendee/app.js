// Attendee app entry point — vanilla JS, no framework. Each page
// is server-rendered; this just wires up the interactive parts:
// whichever screen's own module the page needs.

import { initAnalytics } from './analytics.js';
import { initCacheVersion } from './cache-version.js';
import { installPreloadRecovery } from './preload-recovery.js';
import { initDataFreshness } from './data-freshness.js';
import { initDesktopNotice } from './desktop-notice.js';
import { initImageFallbacks } from './image-fallback.js';
import { initInstallPrompt } from './install.js';
import { isNativeApp } from './platform.js';

// First, so data-track markup and error reporting are live before any
// other module wires itself up.
initAnalytics();

// A page left open across a deploy that asks for a script chunk the new build
// no longer has reloads itself once, instead of the feature just failing.
installPreloadRecovery();

// Registered as early as possible — the browser can fire
// beforeinstallprompt at any point after this listens for it, and
// missing that event means no install button for the rest of the visit.
initInstallPrompt();

// Inside the Android / iOS app only (a separate chunk the website never loads):
// local reminders, share sheet, back button, links that open the app.
if (isNativeApp()) import('./native-bridge.js').then((bridge) => bridge.initNativeBridge()).catch(() => {});

// On every page (event pages and the WordCamp picker alike): points
// laptop/desktop visitors at their phone.
initDesktopNotice();

// Sections below the fold fade up as they scroll in, once the page has laid out.
window.addEventListener('load', () => setTimeout(() => import('./reveal.js').then(({ initReveal }) => initReveal()).catch(() => {}), 0));

// A logo that fails to load falls back to CampBuddy's icon, not a broken image.
initImageFallbacks();

// An admin's "Purge cache" reaches this device: saved page copies are dropped
// and, if the app was left open, it reloads with fresh data.
initCacheVersion();

// New schedule, sponsors or event details reach an open or installed app by
// themselves — no manual refresh needed.
initDataFreshness();

// Quiet upkeep, only in idle moments and never asking the person anything:
//  - the rest of the event's screens are saved for offline use (offline-warmup.js);
//  - reminder requests made offline are sent, and a replaced push subscription
//    is told to the server again (push-sync.js).
const whenIdle = (fn) => ('requestIdleCallback' in window ? window.requestIdleCallback(fn, { timeout: 8000 }) : setTimeout(fn, 4000));
const keepUp = () => {
  import('./offline-warmup.js').then(({ warmOfflineCache }) => warmOfflineCache()).catch(() => {});
  import('./push-sync.js').then(({ runPushSync }) => runPushSync()).catch(() => {});
  import('./data-sweep.js').then(({ runDataSweep }) => runDataSweep()).catch(() => {});
};

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline-first degrades gracefully without it — a failed
      // registration just means no offline caching or push this visit.
    });

    whenIdle(keepUp);
  });

  // Back online after a spell without a connection: catch up.
  window.addEventListener('online', () => whenIdle(keepUp));
}

async function init() {
  // The picker page ("/"): the country filter and "Load more" on the event
  // list. First and not awaited, so nothing below can hold it up.
  if (document.querySelector('[data-picker-list]')) {
    import('./picker-filter.js').then(({ initPickerFilter }) => initPickerFilter()).catch(() => {});
  }

  // Dynamic live WordCamp spotlight stage on the picker page ("/")
  if (document.getElementById('hero-spotlight-card')) {
    import('./hero-spotlight.js').then(({ initHeroSpotlight }) => initHeroSpotlight()).catch(() => {});
  }

  // CSS Slider for Reel USPs on the picker page ("/")
  if (document.getElementById('usp-slider-root')) {
    import('./usp-slider.js').then(({ initUspSlider }) => initUspSlider()).catch(() => {});
  }

  // The picker's bottom bar waits until the hero's own button has scrolled away.
  if (document.querySelector('.landing-bottom-bar')) {
    import('./landing-bar.js')
      .then(({ initLandingBar }) => initLandingBar())
      .catch(() => {
        const bar = document.querySelector('.landing-bottom-bar');
        bar?.classList.remove('is-tucked');
        if (bar) bar.inert = false;
      });
  }

  // Lives on the WordCamp picker page ("/"), which has no #app shell —
  // checked before the early-return below so it still runs there.
  if (document.getElementById('onboarding-welcome')) {
    const { renderOnboardingSection } = await import('./onboarding.js');
    renderOnboardingSection();
  }

  // Also on the picker page: the "See it in action" tour of real screens.
  const tour = document.querySelector('[data-tour]');
  if (tour) {
    const { initTour } = await import('./tour.js');
    initTour(tour);
  }

  // After a WordCamp (event pages, and "Completed" cards on the picker): the thank-you card.
  if (document.querySelector('dialog[data-thank-you]')) {
    import('./thank-you.js')
      .then(({ initThankYou, initCompletedExports }) => {
        initCompletedExports();
        return initThankYou({ surface: document.getElementById('app') ? 'event' : 'home' });
      })
      .catch(() => {});
  }

  // …and "Take it with you" (next WordCamp, PDF) on a finished event's pages.
  if (document.querySelector('dialog[data-move-data]')) {
    import('./move-data.js').then(({ initMoveData }) => initMoveData()).catch(() => {});
  }

  // Guide navigation + scrollspy runs on both /guide (no #app) and /event/{slug}/guide.
  if (document.getElementById('guide-data') || document.querySelector('.guide-jump')) {
    const { renderGuide } = await import('./guide.js');
    renderGuide();
    // The guide as a game: passport stamps, levels, the words quiz, the packing list (guide-play.js).
    import('./guide-play.js').then(({ initGuidePlay }) => initGuidePlay()).catch(() => {});
  }

  const root = document.getElementById('app');
  if (!root) return;

  // Live announcements from the organizers: the banner, "this device has the event open", and the ask to allow notifications (live-updates.js).
  import('./live-updates.js').then(({ initLiveUpdates }) => initLiveUpdates(root)).catch(() => {});

  // Notifications turned down: what that turns off and the way back on; the "Your choices" card (notification-choices.js).
  import('./notification-choices.js').then(({ initNotificationChoices }) => initNotificationChoices(root)).catch(() => {});

  // On the event's days: "N things left in your plan" (plan-reminder.js).
  import('./plan-reminder.js').then(({ initPlanReminder }) => initPlanReminder()).catch(() => {});

  // This device holds the attendee's profile: show it if another device asks to have it moved.
  import('./device-transfer.js').then(({ initDeviceTransferWatch }) => initDeviceTransferWatch(root)).catch(() => {});

  if (document.getElementById('home-data')) {
    const { renderHome } = await import('./home.js');
    renderHome(root);

    // "Bring it from your last WordCamp": only when the phone held one in the last month.
    const slot = document.getElementById('bring-data');
    let pastEvents = [];
    try { pastEvents = JSON.parse(document.getElementById('home-data').textContent).pastEvents ?? []; } catch { /* none */ }
    if (slot && pastEvents.length) {
      import('./bring-data.js')
        .then(({ initBringData }) => initBringData({ slot, eventId: Number(root.dataset.eventId), eventSlug: root.dataset.eventSlug, eventName: root.dataset.eventName, pastEvents }))
        .catch(() => {});
    }
  }

  if (document.getElementById('my-day-data')) {
    const { renderMyDay } = await import('./my-day.js');
    renderMyDay(root);
  }

  if (document.getElementById('quest-data')) {
    const { renderQuest } = await import('./quest.js');
    renderQuest(root);
  }

  if (document.getElementById('camp-card-form')) {
    const { renderCampCard } = await import('./camp-card.js');
    renderCampCard();
  }

  if (document.getElementById('contribute-data')) {
    const { renderContribute } = await import('./contribute.js');
    renderContribute(root);
  }

  if (document.querySelector('[data-explore-tab]')) {
    const { renderExplore } = await import('./explore.js');
    renderExplore();
  }

  if (document.getElementById('people-root')) {
    const { renderPeople } = await import('./people.js');
    renderPeople(root);
  }

  if (document.getElementById('data-controls')) {
    const { mountDataControls } = await import('./data-controls.js');
    mountDataControls(root, 'data-controls');
  }

  if (document.querySelector('[data-lead-offer-id]')) {
    const { initDealLeadCapture } = await import('./deal-leads.js');
    initDealLeadCapture(root.dataset.eventSlug);
  }

  if (document.querySelector('[data-suggest-steal]')) {
    const { initFreeStealSuggest } = await import('./free-steal-suggest.js');
    initFreeStealSuggest(root.dataset.eventSlug);
  }

  initDocSidebarScrollSpy();
  initGlobalHelpModal();
}

function initGlobalHelpModal() {
  const btn = document.getElementById('sticky-help-btn');
  const modal = document.getElementById('help-modal');
  const close = document.getElementById('help-modal-close');
  if (!btn || !modal || btn.dataset.wired) return;
  btn.dataset.wired = '1';

  const open = () => {
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('is-open'));
  };

  const dismiss = () => {
    modal.classList.remove('is-open');
    setTimeout(() => { modal.hidden = true; }, 250);
  };

  btn.addEventListener('click', open);
  close?.addEventListener('click', dismiss);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) dismiss();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) dismiss();
  });
}

function initDocSidebarScrollSpy() {
  const sidebar = document.querySelector('.guide-doc-sidebar');
  if (!sidebar) return;
  const links = Array.from(sidebar.querySelectorAll('.guide-jump a[href^="#"]'));
  if (!links.length) return;

  const targets = links
    .map((l) => document.querySelector(l.getAttribute('href')))
    .filter(Boolean);
  if (!targets.length) return;

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const scrollY = window.scrollY || window.pageYOffset;
      let currentId = targets[0]?.id || '';
      for (const target of targets) {
        const top = target.getBoundingClientRect().top + scrollY - 140;
        if (scrollY >= top) {
          currentId = target.id;
        }
      }
      links.forEach((l) => {
        const active = l.getAttribute('href') === `#${currentId}`;
        l.classList.toggle('is-active', active);
      });
      ticking = false;
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

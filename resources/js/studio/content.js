// What the studio says: a post's words and body from the event's data
// (App\Support\SocialKit::data()), its captions, and a person's lines. No drawing.

import { asCaptions, makeCaptions, names } from '../social-captions.js';
import { mix } from './color.js';
import { cardQr } from './shapes.js';

/** That day's talks (or all its sessions if there are few talks). */
export function sessionsOfDay(sessions, day) {
  const ofDay = (sessions ?? []).filter((s) => s.day === day);
  const talks = ofDay.filter((s) => s.speakers?.length);
  return talks.length >= 3 ? talks : ofDay;
}

/** A day's captions (social-captions.js): its talks one per line, as many as each network has room for. */
export function todayCaptions(kit, day, list, media = 'card') {
  const label = kit.schedule.days.find((d) => d.key === day)?.label ?? '';
  return makeCaptions({
    hook: `${label} at ${kit.event.name}:`,
    lines: list.map((s) => `${s.time}  ${s.title}${s.speakers?.length ? ` (${names(s.speakers)})` : ''}`),
    // The venue and the ticket under the day's talks (SocialKit::captionFacts), when the event has them.
    facts: [kit.captionFacts?.where, kit.captionFacts?.tickets].filter(Boolean),
    topics: ['#WordPressCommunity'],
    body: 'Save your picks and get a reminder before each talk, even offline.',
    cta: 'Plan your day in CampBuddy',
    link: cardQr(kit, 'today'),
    media,
  }, kit.event.hashtags);
}

/** The LinkedIn one: what takes a single caption. */
export const todayCaption = (kit, day, list) => todayCaptions(kit, day, list).linkedin;

/** A session's captions; on X the fullest first line that fits (with its speakers, time and track, or less). */
export function spotlightCaptions(kit, s, media = 'card') {
  if (!s) return asCaptions('');
  const who = s.speakers?.length ? ` with ${names(s.speakers)}` : '';
  const where = s.track ? ` in ${s.track}` : '';
  const hook = `Up next at ${kit.event.name}: "${s.title}"${who}, ${s.time}${where}.`;
  return makeCaptions({
    hook,
    xhook: [hook, `"${s.title}"${who}, ${s.time}.`, `Up next: "${s.title}"`],
    facts: [kit.captionFacts?.where, kit.captionFacts?.tickets].filter(Boolean),
    topics: ['#WordPressCommunity'],
    cta: 'Save it in CampBuddy and get a reminder before it starts',
    link: cardQr(kit, 'spotlight'),
    media,
  }, kit.event.hashtags);
}

export const spotlightCaption = (kit, s) => (s ? spotlightCaptions(kit, s).linkedin : '');

/** A blog post's captions, when it isn't the newest one (SocialKit writes that one's). */
export function newsCaptions(kit, item, media = 'card') {
  return makeCaptions({
    hook: `From the ${kit.event.name} blog: "${item.title}".`,
    body: item.summary || 'Read it on the WordCamp site and keep every event detail handy in CampBuddy.',
    facts: [kit.captionFacts?.where, kit.captionFacts?.tickets].filter(Boolean),
    topics: ['#WordPressCommunity'],
    cta: `Follow ${kit.short ?? kit.event.name} updates in CampBuddy`,
    link: cardQr(kit, 'news'),
    media,
  }, kit.event.hashtags);
}

/**
 * A post as picked in the studio: its own words and captions, or — the schedule post — one day's talks
 * (`mode` today, `pick` the day) or one talk (`mode` spotlight, `pick` the session), or — the news — another
 * blog post (`pick` its id). Returns { post, pick, fields, captions }.
 */
export function pickedPost(post, kit, { mode = '', pick = null } = {}) {
  const own = { post, pick, fields: { kicker: post.kicker ?? '', headline: post.headline ?? '', line: post.line ?? '' }, captions: asCaptions(post.captions ?? post.caption) };
  const { sessions = [], days = [] } = kit.schedule ?? {};
  if (post.key === 'schedule' && mode === 'today') {
    const list = sessionsOfDay(sessions, pick);
    if (!list.length) return own;
    const talks = list.every((s) => s.speakers?.length);
    return {
      post: { ...post, key: 'today', body: null }, pick,
      fields: { kicker: days.find((d) => d.key === pick)?.label ?? own.fields.kicker, headline: "Today's *schedule*", line: `${list.length} ${talks ? 'talk' : 'session'}${list.length === 1 ? '' : 's'}${list[0].time ? ` from ${list[0].time}` : ''}` },
      captions: todayCaptions(kit, pick, list),
    };
  }
  if (post.key === 'schedule' && mode === 'spotlight') {
    const s = sessions.find((x) => String(x.id) === String(pick));
    if (!s) return own;
    return {
      post: { ...post, key: 'spotlight', body: null }, pick,
      fields: { kicker: 'Spotlight talk', headline: s.title, line: [days.find((d) => d.key === s.day)?.label, s.time, s.track].filter(Boolean).join(' · ') },
      captions: spotlightCaptions(kit, s),
    };
  }
  if (post.key === 'news' && (kit.news ?? []).length) {
    const item = kit.news.find((n) => String(n.id) === String(pick)) ?? kit.news[0];
    return {
      post, pick: item.id,
      fields: { kicker: item.date_label ? `Blog · ${item.date_label}` : 'Event news', headline: item.title ?? '', line: item.summary || own.fields.line },
      captions: item === kit.news[0] ? own.captions : newsCaptions(kit, item),
    };
  }
  return own;
}

export const FEATURES = ['The full schedule, with reminders', 'People who share your interests', 'Your Contributor Day team', 'Deals and free tools for you'];

/**
 * Days until the event's first day, counted now at the venue (so a card
 * drawn or downloaded tomorrow says one day less); null once it has started.
 */
export function daysToGo(kit, now = new Date()) {
  const start = kit?.event?.starts;
  if (!start) return null;
  let today;
  try {
    today = new Intl.DateTimeFormat('en-CA', { timeZone: kit.event.timezone || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    today = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  }
  const days = Math.round((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  return days > 0 ? days : null;
}

/** The drawable content of a post: kicker, headline, line, and a body. */
export function postContent(post, fields, kit, pick) {
  const base = { key: post.key, kicker: fields.kicker ?? post.kicker ?? '', headline: fields.headline, line: fields.line, card: post.card ?? null, body: { type: 'none' } };
  // Posts that list their own points, drawn like the app's features; `rows` (icon, words, a line under them) for Blueprint.
  if (post.key !== 'news' && post.body === 'points') return { ...base, body: post.points?.length ? { type: 'features', items: post.points, ...(post.rows?.length ? { rows: post.rows } : {}) } : { type: 'none' } };

  switch (post.key) {
    case 'countdown': {
      const days = daysToGo(kit) ?? post.days;
      return { ...base, body: days ? { type: 'countdown', days } : { type: 'none' } };
    }
    case 'app':
      return { ...base, body: { type: 'features', items: (post.rows ?? []).map((r) => r.title).length ? post.rows.map((r) => r.title) : FEATURES, ...(post.rows?.length ? { rows: post.rows } : {}) } };
    case 'organizers': {
      const people = (kit.people ?? []).filter((p) => (p.roles ?? []).includes('organizer'));
      return { ...base, body: { type: 'photos', people } };
    }
    case 'volunteers': {
      const people = (kit.people ?? []).filter((p) => (p.roles ?? []).includes('volunteer'));
      return { ...base, body: { type: 'photos', people } };
    }
    case 'speakers': {
      const fromPeople = (kit.people ?? []).filter((p) => (p.roles ?? []).includes('speaker'));
      const people = fromPeople.length ? fromPeople : (kit.speakers ?? []).filter((p) => p.photo);
      return { ...base, body: { type: 'photos', people } };
    }
    case 'news': {
      const items = kit.news ?? [];
      const chosen = items.find((n) => String(n.id) === String(pick)) ?? items[0];
      const rows = items.length
        ? items.slice(0, 4).map((n) => ({ icon: 'book', title: n.title, meta: n.date_label || n.summary || null }))
        : (post.rows ?? []);
      return {
        ...base,
        kicker: fields.kicker || (chosen?.date_label ? `Blog · ${chosen.date_label}` : base.kicker),
        headline: fields.headline || chosen?.title || '',
        line: fields.line || chosen?.summary || '',
        body: rows.length ? { type: 'features', items: rows.map((r) => r.title), rows } : { type: 'none' },
      };
    }
    case 'sponsors':
      return { ...base, body: { type: 'logos', logos: kit.sponsors } };
    case 'today': {
      const list = sessionsOfDay(kit.schedule.sessions, pick);
      const label = kit.schedule.days.find((d) => d.key === pick)?.label;
      return { ...base, kicker: base.kicker || label, body: { type: 'list', items: list.map((s) => ({ time: s.time, title: s.title, meta: [s.speakers?.join(', '), s.track].filter(Boolean).join(' · ') })) } };
    }
    case 'spotlight': {
      const s = kit.schedule.sessions.find((x) => String(x.id) === String(pick));
      return {
        ...base,
        headline: fields.headline || s?.title || '',
        line: fields.line || [s?.time, s?.track].filter(Boolean).join(' · '),
        body: s?.speakers?.length ? { type: 'session', photos: s.photos ?? [], speakers: s.speakers } : { type: 'none' },
      };
    }
    case 'contributor':
      // No tables yet: what people do on Contributor Day, so the card is never empty.
      return { ...base, body: kit.tables.length ? { type: 'tables', tables: kit.tables } : { type: 'features', items: ['Translate WordPress into your language', 'Test, find and report bugs', 'Write docs and tutorials', 'Help people in the forums'] } };
    default:
      return base;
  }
}

/** The footer line of a people card: why the reader would look for this person, by role. */
export function personCta(person, kit) {
  // Always the whole name (owner, 24 Oct 2026): never only the first name.
  const name = String(person.name ?? '').trim().replace(/\s+/g, ' ') || 'them';
  const event = kit?.short ?? kit?.event?.name ?? 'WordCamp';
  switch (person.roles?.[0]) {
    case 'organizer': return `Say hi to ${name}, one of the people making ${event} happen`;
    case 'speaker': return person.talk ? `Save ${name}'s talk and get a reminder` : `Catch ${name} on stage at ${event}`;
    case 'volunteer': return `Thank ${name}, a volunteer at ${event}`;
    case 'sponsor': return `Visit ${name} at the sponsor booth`;
    case 'media_partner': return `Follow ${name}'s coverage of ${event}`;
    case 'microsponsor': return `Thank ${name} for backing ${event}`;
    case 'table_lead': return `Join ${name}'s table on Contributor Day`;
    default: return `Meet ${name} at ${event}`;
  }
}

export function personHeadline(person, kit) {
  const event = kit?.short ?? 'WordCamp';
  if (person.roles?.length) return `${person.role_labels[0]} at ${event}`;
  return `See you at ${event}`;
}

/** A tone of the brand for someone's first role (organizer: main, speaker: accent…). */
export function roleColor(person, colors) {
  const { primary, secondary, ink } = colors;
  const extras = colors.extras ?? [];
  // With the site's own colours, each role takes one of them.
  const fromSite = { volunteer: extras[0], sponsor: extras[1], media_partner: extras[2], microsponsor: extras[3], table_lead: extras[0] }[person.roles?.[0]];
  if (fromSite) return fromSite;
  switch (person.roles?.[0]) {
    case 'speaker': return secondary;
    case 'volunteer': return mix(primary, ink, 0.45);
    case 'sponsor': return mix(secondary, ink, 0.5);
    case 'media_partner': return mix(primary, secondary, 0.5);
    case 'microsponsor': return mix(secondary, primary, 0.3);
    case 'table_lead': return mix(primary, ink, 0.25);
    default: return primary;
  }
}

/** A people card's lines: their talk (and when it is), their table, what to ask them, then the event's dates and ticket. */
export function personRows(person, kit) {
  const rows = [];
  const talk = String(person.talk ?? '').trim();
  if (talk) {
    const s = (kit.schedule?.sessions ?? []).find((x) => String(x.title).trim().toLowerCase() === talk.toLowerCase());
    const day = s ? kit.schedule.days?.find((d) => d.key === s.day)?.label : null;
    rows.push({ icon: 'mic', title: `“${talk}”`, meta: s ? [day, s.time, s.track].filter(Boolean).join(' · ') : null, talk: true });
  }
  const me = String(person.name ?? '').trim().toLowerCase();
  const table = (kit.tables ?? []).find((tb) => (tb.leads ?? []).some((l) => String(l).trim().toLowerCase() === me));
  if (table) rows.push({ icon: 'laptop', title: `${table.name} table`, meta: 'Contributor Day' });
  if (person.card?.askMeAbout) rows.push({ icon: 'chat', title: `Ask me about ${person.card.askMeAbout}` });
  const { event } = kit;
  const when = event.dates ? { icon: 'calendar', title: event.dates, meta: kit.promo?.venue || event.place || null } : (event.place ? { icon: 'map-pin', title: event.place } : null);
  const ticket = kit.promo?.ticket ? { icon: 'ticket', title: `Tickets from ${kit.promo.ticket}`, meta: kit.promo.tickets || null } : null;
  // A speaker's talk already says its day, so their ticket comes first; for anyone else, the dates.
  rows.push(...(talk ? [ticket, when] : [when, ticket]).filter(Boolean));
  return rows;
}

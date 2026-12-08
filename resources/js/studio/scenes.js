// What each reel tells, as plain data: its hook, its own topic, one slide with
// the dates and the venue, and the CampBuddy end card (owner, 24 Oct 2026: a
// reel shows only its own topic). Lists go one point per cut, people one by one
// (volunteers three at a time, sponsors two), and every name is whole.

import { daysToGo } from './content.js';
import { rowsOf, sharedPlace } from './blocks.js';
import { plain } from './text.js';

/** Beats a scene lasts when its words need no more. */
export const BEATS = { hook: 4, fact: 5, point: 4, end: 8 };
export const SHARE = 'Send this to your WordCamp buddy';
// With more speakers than this their talks are left out: Instagram takes a reel of three minutes at most.
export const TALKS_UP_TO = 20;

const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

/** How many words a scene shows (stars and empty parts aside): its reading time follows from it. */
export function wordCount(...parts) {
  return parts.flat(3).filter(Boolean).map((t) => String(t).replace(/\*/g, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length).reduce((a, b) => a + b, 0);
}

/** One scene. `tone` picks the template's ground; `words` is what it says, names whole (the tests read it). */
function scene(o) {
  const people = o.person ? [o.person] : o.people ?? [];
  const names = [...people.map((p) => p.name), ...(o.logos ?? []).map((l) => l.name)].filter(Boolean);
  const shown = [o.kicker, o.headline, o.line, o.number, o.share, people.map((p) => [p.name, p.meta]), (o.logos ?? []).map((l) => l.name), (o.rows ?? []).map((r) => [r.time, r.title, r.meta]), o.extra];
  return {
    kind: 'words', tone: 0, beats: BEATS.fact, prop: null,
    ...o,
    pictures: [...people.map((p) => p.photo), ...(o.logos ?? []).map((l) => l.logo)].filter(Boolean),
    words: { kicker: o.kicker ?? null, headline: o.headline ?? null, line: o.line ?? null, names },
    count: wordCount(...shown),
  };
}

/** The one date-and-venue slide: a boarding pass to the event on every other reel, and the nudge to send the reel on. */
function whenScene(kit, variant, key) {
  const { event, promo } = kit;
  if (!event.dates && !event.place) return [];
  const pass = key === 'save-the-date' || variant % 2 === 0;
  return [scene({
    kind: 'when', step: 'When & where', tone: 1,
    kicker: daysToGo(kit) !== null ? 'Save the date' : 'When & where',
    headline: event.dates ? `*${event.dates}*` : `*${event.name}*`,
    // The map carries the venue's name.
    line: pass ? null : [promo?.venue ? promo.city : event.place, promo?.ticket ? `Tickets from ${promo.ticket}` : event.name].filter(Boolean).join(' · '),
    share: SHARE, prop: pass ? 'pass' : 'map',
    extra: promo?.venue || (pass ? event.place : null),
  })];
}

const bigNumber = (step, n, headline, line = null, extra = {}) => scene({ kind: 'number', step, tone: 2, kicker: step, number: String(n), headline, line, ...extra });

const PROPS = { tickets: 'ticket', venue: 'map', app: 'phone', news: 'bubbles' };

/** A post's points, one per cut, each under its number; the first (every one of the news) with the topic's own picture. */
function pointScenes(base, content, kit) {
  const rows = rowsOf(content, kit);
  return rows.map((r, i) => scene({
    ...base, kind: 'point', tone: i % 2, beats: BEATS.point,
    kicker: rows.length > 1 ? `${base.step} · ${i + 1} of ${rows.length}` : base.step,
    headline: r.title.replace(/^Day \d+ · /, ''), line: r.meta ?? null,
    number: r.title.match(/^Day (\d+) · /)?.[0].replace(' · ', '') ?? String(i + 1).padStart(2, '0'),
    icon: r.icon, date: r.date ?? null,
    prop: content.key === 'news' || i === 0 ? PROPS[content.key] ?? null : null,
    extra: content.key === 'tickets' && i === 0 ? ['admit one', kit.promo?.ticket, kit.promo?.city] : null,
  }));
}

/** Two talks from the schedule, one per cut; each reel its own two. */
function talkScenes(kit, step, variant) {
  const sessions = kit.schedule?.sessions ?? [];
  const pool = sessions.filter((s) => s.speakers?.length);
  const from = pool.length ? pool : sessions;
  if (!from.length) return [];
  const at = (variant * 2) % from.length;
  return [...from.slice(at), ...from.slice(0, at)].slice(0, 2).map((s, i) => scene({ kind: 'rows', step, tone: i % 2, kicker: 'Worth a seat', headline: 'Talks worth *saving*', rows: [{ time: s.time || null, title: s.title, meta: (s.speakers ?? []).join(', ') || null, talk: true }] }));
}

const oneByOne = (pool, step, role, meta) => pool.map((p, i) => scene({
  kind: 'person_b', step, tone: i % 2, index: i,
  beats: pool.length > 15 ? BEATS.point : BEATS.fact,
  kicker: pool.length > 1 ? `${role} · ${i + 1} of ${pool.length}` : role,
  person: { name: p.name, photo: p.photo ?? null, meta: meta(p) },
}));

/** A post's own scenes, and where its date slide goes: 'first' (the date is the news), 'last', or null. */
function topicScenes(kit, content, label, variant, numberHook) {
  const body = content.body ?? { type: 'none' };
  const base = { step: label, kicker: content.kicker || label, headline: content.headline || label, line: content.line || null };
  const days = daysToGo(kit);
  const toGo = (n) => bigNumber('Countdown', n, n === 1 ? '*day* to go' : '*days* to go', null, { prop: 'radar' });

  if (body.type === 'countdown') {
    const rows = [
      { title: 'Save the talks you want', meta: 'A reminder before each one' },
      { title: 'Find people to meet', meta: 'Who shares your interests' },
      kit.tables?.length ? { title: 'Pick a Contributor Day table', meta: 'Three quick questions' } : { title: 'Pack the right things', meta: 'The packing list' },
    ];
    return { when: 'last', scenes: [toGo(body.days), scene({ kind: 'rows', step: label, tone: 1, kicker: 'Get ready', headline: 'Before the *big day*', rows, prop: 'clipboard' })] };
  }
  if (body.type === 'features') {
    // The venue's points are its place and dates; after the event a date slide says nothing new.
    return { when: ['venue', 'thank-you'].includes(content.key) ? null : 'last', scenes: [...pointScenes(base, content, kit), ...(content.key === 'schedule' ? talkScenes(kit, label, variant) : [])] };
  }
  if (body.type === 'photos') {
    const role = { organizers: 'organizer', volunteers: 'volunteer' }[content.key] ?? 'speaker';
    const listed = (kit.people ?? []).filter((p) => (p.roles ?? []).includes(role));
    const pool = listed.length ? listed : (body.people?.length ? body.people : (role === 'speaker' ? kit.speakers ?? [] : []));
    if (!pool.length) return { when: 'last', scenes: [scene({ ...base, headline: { organizer: 'Meet the *organizers*', volunteer: 'Our *volunteers*', speaker: 'Meet the *speakers*' }[role] })] };
    if (role !== 'volunteer') return { when: 'last', scenes: oneByOne(pool, label, role === 'organizer' ? 'Organizer' : 'Speaker', (p) => (role === 'speaker' && p.talk && pool.length <= TALKS_UP_TO ? `“${p.talk}”` : null)) };
    const groups = chunk(pool, 3);
    return {
      when: 'last',
      scenes: groups.map((group, i) => scene({
        kind: 'volunteers_3', step: label, tone: i % 2, kicker: base.kicker,
        headline: groups.length > 1 ? `*${i * 3 + 1}${group.length > 1 ? `–${i * 3 + group.length}` : ''}* of ${pool.length}` : 'Our *volunteers*',
        people: group.map((p) => ({ name: p.name, photo: p.photo ?? null })),
      })),
    };
  }
  if (body.type === 'logos') {
    const all = body.logos ?? [];
    if (!all.length) return { when: 'last', scenes: [scene({ ...base, headline: 'Our *sponsors*' })] };
    const pairs = chunk(all, 2);
    return {
      when: 'last',
      scenes: [
        ...(all.length > 2 && !numberHook ? [bigNumber(label, all.length, '*sponsors* make it happen', base.line)] : []),
        ...pairs.map((pair, i) => scene({ kind: 'logos', step: label, tone: i % 2, kicker: pairs.length > 1 ? `${label} · ${i * 2 + 1}${pair.length > 1 ? `–${i * 2 + 2}` : ''} of ${all.length}` : label, logos: pair.map((s) => ({ name: s.name, logo: s.logo, tier: s.tier ?? null })) })),
      ],
    };
  }
  // A day's talks, one per cut, the first four.
  if (body.type === 'list') return { when: 'last', scenes: body.items.slice(0, 4).map((r, i) => scene({ ...base, kind: 'rows', tone: i % 2, line: null, rows: [{ time: r.time || null, title: r.title, meta: r.meta || null, talk: true }] })) };
  if (body.type === 'session') return { when: 'last', scenes: oneByOne((body.speakers ?? []).map((name, i) => ({ name, photo: body.photos?.[i] ?? null })), label, 'Speaker', () => `“${plain(base.headline)}”`) };
  if (body.type === 'tables') {
    const { tables } = body;
    const first = tables.slice(0, 4);
    const shared = sharedPlace(first);
    return {
      when: 'last',
      scenes: [
        ...(tables.length > 3 && !numberHook ? [bigNumber(label, tables.length, '*tables* to give back', base.line)] : []),
        ...(tables.length > 1 ? [scene({ kind: 'rows', step: label, tone: 1, kicker: 'Contributor Day', headline: 'Pick your *table*', line: shared.replace(/ · $/, '') || null, rows: first.map((tb) => ({ title: tb.name, meta: String(tb.place ?? '').replace(shared, '') || null })), prop: 'clipboard' })] : []),
        ...first.filter((tb) => tb.note || tb.leads?.length || tables.length === 1).map((tb, i) => scene({ kind: 'rows', step: label, tone: i % 2, kicker: 'Contributor Day', headline: `The *${tb.name}* table`, line: tb.place || null, rows: [{ icon: 'users', title: tb.note || 'Every table welcomes first-timers', meta: tb.leads?.length ? `Led by ${tb.leads.join(', ')}` : null }] })),
      ],
    };
  }
  // Words only. The announcement: the date is the news, then how far off it is.
  if (content.key !== 'save-the-date') return { when: 'last', scenes: [] };
  return { when: 'first', scenes: days ? [toGo(days)] : [] };
}

const TALKS = ['Save their talks in *CampBuddy*', 'Get a reminder before each one starts.'];
const DAY = ['Plan your day in *CampBuddy*', 'Save talks and get a reminder before each one.'];
const TEAM = ['Meet the team in *CampBuddy*', 'The schedule, people and event info, all in one place.'];
const EVERYONE = ['Find everyone in *CampBuddy*', 'See who shares your interests, and say hi.'];

/** The end card's call by topic; any other reel: "Plan {event} in CampBuddy". */
const CALLS = {
  speakers: TALKS, organizers: TEAM, volunteers: EVERYONE, schedule: DAY, today: DAY, countdown: DAY,
  news: ['Follow every update in *CampBuddy*', 'Announcements, schedule changes and venue details, also offline.'],
  spotlight: ['Save this talk in *CampBuddy*', 'Get a reminder before it starts.'],
  sponsors: ['See their deals in *CampBuddy*', 'Offers for attendees, all in one place.'],
  contributor: ['Find your table in *CampBuddy*', 'Three questions, one Contributor Day team for you.'],
  tickets: ['Get your ticket, then plan in *CampBuddy*', 'The schedule, the venue and the people, for the whole event.'],
  app: ['Open *CampBuddy* before the day', 'Schedule, offline mode, Camp Cards, tables and sponsor deals.'],
  'thank-you': ['Your day is saved in *CampBuddy*', 'Your talks, notes and the people you met.'],
};

/** Hooks that lead with a real number from the event's data: six words at most. */
const HOOKS = {
  'save-the-date': (p) => (p.days > 1 && p.sessions && p.city ? `*${p.days} days*. *${p.sessions} sessions*. ${p.city}.` : null),
  organizers: (p) => (p.organizers > 1 ? `Meet the *${p.organizers} organizers*` : null),
  volunteers: (p) => (p.volunteers > 1 ? `Meet our *${p.volunteers} volunteers*` : null),
  schedule: (p) => (p.sessions > 1 ? `*${p.sessions} sessions* to pick from` : null),
  speakers: (p) => (p.speakers > 1 ? `*${p.speakers} speakers* on stage` : null),
  sponsors: (p) => (p.sponsors > 1 ? `*${p.sponsors} sponsors* make it happen` : null),
  contributor: (p) => (p.tables > 1 ? `*${p.tables} tables* to give back` : null),
  tickets: (p) => (p.ticket ? `What *${p.ticket}* gets you` : null),
};

/** Every scene of a post's reel. `hook`: the studio's own opening words. */
export function reelScenes(kit, { content = {}, label, utm }, { hook = '', variant = 0 } = {}) {
  const own = hook.trim();
  const promo = own ? null : HOOKS[content.key]?.(kit.promo ?? {});
  const topic = topicScenes(kit, content, label, variant, Boolean(promo));
  const when = topic.when ? whenScene(kit, variant, content.key) : [];
  const [call, line] = CALLS[content.key] ?? [`Plan ${kit.short ?? kit.event.name} in *CampBuddy*`, 'The schedule, people and event info, all in one place.'];
  return [
    scene({
      kind: 'hook', tone: 2, beats: BEATS.hook, hook: true, kicker: label,
      headline: own || promo || String(content.headline || label || kit.event.name).trim(),
      // When the date is the news, the hook keeps it back for the next cut.
      line: topic.when === 'first' ? kit.event.name : (content.line || [kit.event.name, kit.event.dates].filter(Boolean).join(' · ')),
    }),
    ...(topic.when === 'first' ? when : []),
    ...topic.scenes,
    ...(topic.when === 'last' ? when : []),
    scene({ kind: 'end', end: true, tone: 1, beats: BEATS.end, headline: call, line, utm, extra: 'scan or open campbuddy.club' }),
  ];
}

// Line icons for the canvas designs (posts, people cards, reels): Lucide's 24 × 24
// outlines (ISC), drawn with Path2D in one stroke weight — the same family as
// App\Support\LineIcons on the website. Circles are written as two arcs so
// every icon is plain path data.

const C = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ICONS = {
  calendar: ['M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
  clock: [C(12, 12, 10), 'M12 6v6l4 2'],
  'map-pin': ['M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z', C(12, 10, 2.5)],
  mic: ['M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0V5z', 'M19 10v1a7 7 0 0 1-14 0v-1', 'M12 18v4', 'M8 22h8'],
  users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', C(9, 7, 4), 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  user: [C(12, 8, 4), 'M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1'],
  handshake: ['m11 17 2 2a1 1 0 0 0 1.4 0l4.6-4.6a2 2 0 0 0 0-2.8l-3.2-3.2a2 2 0 0 0-2.8 0L11 11', 'm18 11 3-3a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L12 8', 'm3 11 3-3a2 2 0 0 1 2.8 0l1.4 1.4a2 2 0 0 1 0 2.8L8 14', 'm7 17-2 2a1 1 0 0 1-1.4 0l-1.6-1.6a2 2 0 0 1 0-2.8l3.2-3.2a2 2 0 0 1 2.8 0L11 14'],
  laptop: ['M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16'],
  code: ['m16 18 6-6-6-6', 'm8 6-6 6 6 6'],
  heart: ['M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z'],
  ticket: ['M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z', 'M13 5v2', 'M13 17v2', 'M13 11v2'],
  star: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'],
  coffee: ['M17 8h1a4 4 0 1 1 0 8h-1', 'M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z', 'M6 2v2', 'M10 2v2', 'M14 2v2'],
  wifi: ['M12 20h.01', 'M2 8.82a15 15 0 0 1 20 0', 'M5 12.86a10 10 0 0 1 14 0', 'M8.5 16.43a5 5 0 0 1 7 0'],
  book: ['M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z', 'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z'],
  sparkles: ['M9.94 14.06 8 20l-1.94-5.94L0 12l6.06-1.94L8 4l1.94 6.06L16 12z', 'M20 3v4', 'M22 5h-4'],
  check: ['M20 6 9 17l-5-5'],
  megaphone: ['m3 11 18-5v12L3 14v-3z', 'M11.6 16.8a3 3 0 1 1-5.8-1.6'],
  camera: ['M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z', C(12, 13, 3)],
  gift: ['M20 12v10H4V12', 'M2 7h20v5H2z', 'M12 22V7', 'M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z', 'M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z'],
  globe: [C(12, 12, 10), 'M2 12h20', 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'],
  chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  food: ['M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2', 'M7 2v20', 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7'],
  route: ['M3 11l19-9-9 19-2-8-8-2z'],
  stage: ['M2 3h20', 'M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3', 'm7 21 5-5 5 5'],
  award: [C(12, 8, 6), 'M15.48 12.89 17 22l-5-3-5 3 1.52-9.11'],
  flag: ['M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z', 'M4 22v-7'],
  smile: [C(12, 12, 10), 'M8 14s1.5 2 4 2 4-2 4-2', 'M9 9h.01', 'M15 9h.01'],
  qr: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M3 14h7v7H3z', 'M14 14h3v3h-3z', 'M20 20h1v1h-1z', 'M20 14v1', 'M14 20h1'],
  bed: ['M2 4v16', 'M2 8h18a2 2 0 0 1 2 2v10', 'M2 17h20', 'M6 8v9'],
  bulb: ['M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5', 'M9 18h6', 'M10 22h4'],
  translate: ['m5 8 6 6', 'm4 14 6-6 2-3', 'M2 5h12', 'M7 2h1', 'm22 22-5-10-5 10', 'M14 18h6'],
  pen: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
  video: ['m22 8-6 4 6 4V8z', 'M2 6h14v12H2z'],
  phone: ['M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M12 18h.01'],
  bag: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
  send: ['M22 2 11 13', 'M22 2l-7 20-4-9-9-4z'],
  hash: ['M4 9h16', 'M4 15h16', 'M10 3 8 21', 'M16 3l-2 18'],
};

// The icon a row's words call for, by the first keyword they hold; else `fallback`.
const KEYWORDS = [
  [/contributor|contribute|give back|table|team|patch|core|polyglot|translat/i, 'laptop'],
  [/workshop|hands-on|learn|tutorial|guide|5-minute|lesson/i, 'book'],
  [/talk|session|speaker|stage|keynote|panel|track/i, 'mic'],
  [/\bday \d|\bdays?\b|\bdate|\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)\b|calendar|schedule/i, 'calendar'],
  [/\b\d{1,2}(:\d{2})?\s?(am|pm)\b|doors|opens|starts|time|minute|reminder/i, 'clock'],
  [/venue|centre|center|hall|hotel|campus|road|street|marg|nagar|metro|direction|getting there|map/i, 'map-pin'],
  [/wi-?fi|internet|offline/i, 'wifi'],
  [/food|lunch|breakfast|chai|tea|coffee|snack|dinner/i, 'coffee'],
  [/sponsor|booth|deal|offer|swag/i, 'gift'],
  [/people|attendee|\bmeet|hello|\bhi\b|friend|network|hallway|community/i, 'users'],
  [/card|qr|scan/i, 'qr'],
  [/photo|selfie|moment|memories/i, 'camera'],
  [/#\w|hashtag|tag\b|post/i, 'hash'],
  [/ticket|register|registration|seat|price|₹|\$|€/i, 'ticket'],
  [/bring|pack|laptop|charger|bag/i, 'bag'],
  [/video|youtube|shorts|podcast/i, 'video'],
  [/hindi|english|language/i, 'translate'],
  [/first|new|beginner|pehla/i, 'sparkles'],
  [/thank|love|wrap/i, 'heart'],
  [/app|phone|campbuddy/i, 'phone'],
];

export function iconFor(text, fallback = 'check') {
  const words = String(text ?? '');
  return KEYWORDS.find(([re]) => re.test(words))?.[1] ?? fallback;
}

/** Strokes icon `name` in a `size` px square centred on (cx, cy). */
export function strokeIcon(ctx, name, cx, cy, size, color, weight = 2) {
  const paths = ICONS[name] ?? ICONS.check;
  if (typeof Path2D === 'undefined') return;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.lineWidth = weight;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  for (const d of paths) {
    try { ctx.stroke(new Path2D(d)); } catch { /* a path the browser can't read: left out */ }
  }
  ctx.restore();
}

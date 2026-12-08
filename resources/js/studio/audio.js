// The reels' sound. CampBuddy's music is made here (pad, bass, a plucked arpeggio
// and drums: no copyright claims), its beats on the cuts; or the admin's own
// track, or one from the WPSimplified Studio library. No two reels of an event
// sound alike: each takes its own key, tempo, chords, arpeggio, lead and groove
// from its place in the list. Whatever plays is brought to the loudness the
// networks play at (LOUD), so no reel is quieter than its neighbours in a feed.

import { seeded } from './color.js';

export const RATE = 48000;

export const MOODS = {
  bright: { bpm: 112, chords: [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], kick: 'half', snare: true, hats: 8 },
  drive: { bpm: 120, chords: [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']], kick: 'four', snare: true, hats: 8 },
  warm: { bpm: 98, chords: [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']], kick: 'half', snare: true, hats: 4 },
  soft: { bpm: 84, chords: [[0, 'maj'], [4, 'min'], [5, 'maj'], [7, 'maj']], kick: 'one', snare: false, hats: 0 },
};

// Chord progressions a reel can be built on (steps from the key, chord kind).
export const PROGRESSIONS = [
  [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']],
  [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']],
  [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']],
  [[0, 'maj'], [4, 'min'], [5, 'maj'], [7, 'maj']],
  [[0, 'maj'], [5, 'maj'], [9, 'min'], [7, 'maj']],
  [[9, 'min'], [7, 'maj'], [5, 'maj'], [7, 'maj']],
  [[0, 'maj'], [2, 'min'], [5, 'maj'], [7, 'maj']],
  [[5, 'maj'], [7, 'maj'], [4, 'min'], [9, 'min']],
];

/** The reel's tempo: its mood's, nudged by its own sound, kept within 80–130. */
export function reelBpm(mood, sound) {
  return Math.min(130, Math.max(80, mood.bpm + (sound?.tempo ?? 0)));
}

/** A reel's own sound, from its place in the list and the event's seed (so two events differ too). */
export function soundOf(variant, seed = 0) {
  const v = variant + ((Number(seed) >>> 0) % 60);
  return {
    key: 50 + ((v * 5) % 12),
    tempo: [0, 6, -6, 10, -4, 3][v % 6],
    progression: v % PROGRESSIONS.length,
    arp: ['up', 'down', 'updown', 'skip'][v % 4],
    lead: ['triangle', 'square', 'sine', 'saw'][(v + 2) % 4],
    groove: ['straight', 'offbeat', 'shuffle', 'break'][(v + 1) % 4],
    pad: v % 3 === 2 ? 'soft' : 'saw',
  };
}

function hz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function chordNotes(root, kind) {
  return [root, root + (kind === 'min' ? 3 : 4), root + 7];
}

// The music repeats after its four chords, so they are played once and looped: a long reel costs no more than a short one.
const LOOP = 16;

/** The players of one context: `tone` a note, `hit` a burst of noise, `kick` a drum. */
function band(ctx, dest, seed) {
  const rnd = seeded(seed);
  const noise = ctx.createBuffer(1, RATE * 2, RATE);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  return {
    noise,
    tone(type, freq, at, dur, level, { attack = 0.01, cutoff = 0, detune = 0 } = {}) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      let node = o;
      if (cutoff) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cutoff;
        o.connect(f);
        node = f;
      }
      node.connect(g).connect(dest);
      o.start(at);
      o.stop(at + dur + 0.05);
    },
    hit(at, dur, level, type, freq, q = 1) {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(level, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      s.connect(f).connect(g).connect(dest);
      s.start(at, rnd());
      s.stop(at + dur + 0.05);
    },
    kick(at, level) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(150, at);
      o.frequency.exponentialRampToValueAtTime(45, at + 0.13);
      g.gain.setValueAtTime(level, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      o.connect(g).connect(dest);
      o.start(at);
      o.stop(at + 0.35);
    },
  };
}

/** LOOP beats played by `play(band, beat, at)`, what rings past the end laid over the start, so it loops without a seam. */
async function looped(beat, seed, play) {
  const length = Math.round(LOOP * beat * RATE);
  const ctx = new OfflineAudioContext(1, length + RATE, RATE);
  const players = band(ctx, ctx.destination, seed);
  for (let b = 0; b < LOOP; b++) play(players, b, b * beat);
  const x = (await ctx.startRendering()).getChannelData(0);
  for (let i = 0; i < RATE; i++) x[i] += x[length + i];
  return x.subarray(0, length);
}

/**
 * The reel's own music: pad, bass, a plucked arpeggio and drums in the reel's
 * mood, in a key picked from the event, with a whoosh into the template's own
 * cuts (the hard ones fall on the beat) and a soft hit on the end card. Drums
 * and bass come in after the hook and drop for the end card; it fades out on
 * the last beat.
 */
export async function makeMusic(reel) {
  const mood = MOODS[reel.mood] ?? MOODS.bright;
  const sound = reel.sound ?? soundOf(0, reel.kit.event.seed);
  const chords = PROGRESSIONS[sound.progression] ?? mood.chords;
  const beat = 60 / (reel.bpm ?? reelBpm(mood, sound));
  const seed = (reel.kit.event.seed >>> 0) + (reel.item?.variant ?? 0) * 7919;
  const key = sound.key - 12;
  const intro = reel.scenes[0].dur;
  const end = reel.scenes.at(-1).start;
  // A shuffle plays the second eighth late.
  const half = sound.groove === 'shuffle' ? beat * 0.62 : beat / 2;
  const chordAt = (b) => chords[Math.floor(b / 4) % chords.length];

  const melody = looped(beat, seed, ({ tone }, b, at) => {
    const inBar = b % 4;
    const [step, kind] = chordAt(b);
    const notes = chordNotes(key + 12 + step, kind);
    // Pad: the chord, held for the bar (a buzzy pair of saws, or a soft sine pad).
    if (inBar === 0) {
      notes.forEach((n) => {
        if (sound.pad === 'soft') {
          tone('sine', hz(n), at, beat * 4.2, 0.068, { attack: 0.6 });
          tone('triangle', hz(n + 12), at, beat * 4.2, 0.02, { attack: 0.8, cutoff: 2000 });
        } else {
          tone('sawtooth', hz(n), at, beat * 4.2, 0.031, { attack: 0.35, cutoff: 1300, detune: -7 });
          tone('sawtooth', hz(n), at, beat * 4.2, 0.031, { attack: 0.35, cutoff: 1300, detune: 7 });
        }
      });
    }
    // The arpeggio in eighths, in the reel's own pattern and sound.
    for (let e = 0; e < 2; e++) {
      const i = inBar * 2 + e;
      const order = { up: i % 3, down: 2 - (i % 3), updown: [0, 1, 2, 1][i % 4], skip: [0, 2, 1, 2][i % 4] }[sound.arp] ?? i % 3;
      const n = notes[order] + 12 + (e && inBar === 3 ? 12 : 0);
      const buzzy = sound.lead === 'square' || sound.lead === 'saw';
      const level = 0.085 * (buzzy ? 0.45 : sound.lead === 'sine' ? 1.3 : 1);
      tone(sound.lead === 'saw' ? 'sawtooth' : sound.lead, hz(n), at + e * half, 0.28, level, buzzy ? { cutoff: 2400 } : {});
    }
  });
  const rhythm = looped(beat, seed + 1, ({ tone, hit, kick }, b, at) => {
    const inBar = b % 4;
    // Bass on the beat (on every beat when it drives).
    if (mood.kick === 'four' || inBar % 2 === 0) tone('triangle', hz(key + chordAt(b)[0]), at, beat * 0.9, 0.23, { cutoff: 500 });
    if (mood.kick === 'four' || (mood.kick === 'half' && inBar % 2 === 0) || (mood.kick === 'one' && inBar === 0)) kick(at, mood.kick === 'one' ? 0.22 : 0.38);
    // A broken beat adds a kick on the "and" of two.
    if (sound.groove === 'break' && inBar === 1 && mood.kick !== 'one') kick(at + half, 0.28);
    if (mood.snare && inBar % 2 === 1) hit(at, 0.18, 0.2, 'bandpass', sound.groove === 'offbeat' ? 1400 : 1800, 0.8);
    if (sound.groove === 'offbeat') {
      // Open hats on the off-beats instead of the even run.
      if (mood.hats) hit(at + half, 0.12, 0.08, 'highpass', 6000);
    } else {
      for (let h = 0; h < mood.hats / 4; h++) hit(at + (mood.hats === 8 && h % 2 ? half : (h * beat * 4) / mood.hats), 0.05, 0.07, 'highpass', 7000);
    }
  });

  const ctx = new OfflineAudioContext(2, Math.ceil(reel.duration * RATE), RATE);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, 0);
  master.gain.linearRampToValueAtTime(0.9, 0.3);
  master.gain.setValueAtTime(0.9, Math.max(0.3, reel.duration - 1.2));
  master.gain.linearRampToValueAtTime(0, reel.duration);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  const { noise, tone, hit, kick } = band(ctx, master, seed + 2);

  const run = (x) => {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, x.length, RATE);
    src.buffer.copyToChannel(x, 0);
    src.loop = true;
    const g = ctx.createGain();
    src.connect(g).connect(master);
    src.start(0);
    return g.gain;
  };
  const [tune, drums] = await Promise.all([melody, rhythm]);
  const lead = run(tune);
  lead.setValueAtTime(1.5, 0);
  lead.setValueAtTime(1.9, intro);
  const low = run(drums);
  low.setValueAtTime(0, 0);
  low.setValueAtTime(1, Math.max(0, intro - 0.002));
  low.setValueAtTime(1, end - 0.03);
  low.linearRampToValueAtTime(0, end);

  // A whoosh into the template's own cuts, a hit on the end card, and the last chord ringing out.
  reel.scenes.filter((s) => s.cut).forEach((s) => {
    const at = Math.max(0, s.start - 0.45);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(400, at);
    f.frequency.exponentialRampToValueAtTime(4500, at + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.14, at + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    src.connect(f).connect(g).connect(master);
    src.start(at);
    src.stop(at + 0.6);
  });
  kick(end, 0.22);
  hit(end, 1.4, 0.1, 'highpass', 3000);
  chordNotes(key + 12 + chords[0][0], chords[0][1]).forEach((n) => tone('sine', hz(n + 12), end, Math.max(1, reel.duration - end), 0.06, { attack: 0.05 }));

  return ctx.startRendering();
}

/** The admin's own track, looped when short, faded in and out. */
async function ownTrack(file, duration) {
  const data = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * RATE), RATE);
  const buffer = await ctx.decodeAudioData(data);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = buffer.duration < duration;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, 0);
  g.gain.linearRampToValueAtTime(1, 0.4);
  g.gain.setValueAtTime(1, Math.max(0.4, duration - 1.5));
  g.gain.linearRampToValueAtTime(0, duration);
  src.connect(g).connect(ctx.destination);
  src.start(0);
  return ctx.startRendering();
}

/** A track from the Studio music library CampBuddy shares with WPSimplified: fetched once a visit, so "Make all" doesn't fetch it per reel. */
const libraryTracks = new Map();
function libraryTrack(url) {
  if (!libraryTracks.has(url)) {
    const got = fetch(url, { credentials: 'same-origin' }).then((r) => {
      if (!r.ok) throw new Error(`the Studio track isn't there (${r.status})`);
      return r.blob();
    });
    got.catch(() => libraryTracks.delete(url));
    libraryTracks.set(url, got);
  }
  return libraryTracks.get(url);
}

// ---- Loudness --------------------------------------------------------------------------

/** What Instagram, YouTube and TikTok play at: −14 LUFS, peaks under −2 dBTP (kept a little lower here, for AAC). `boost`: a faint recording isn't raised by more. */
export const LOUD = { lufs: -14, peak: -2.6, boost: 24 };


const times = (v) => 10 ** (v / 20);

/** Integrated loudness in LUFS (ITU-R BS.1770: K-weighted, gated), for channels at 48 kHz. */
export function loudness(channels, rate = RATE) {
  const hop = Math.round(rate / 10);
  const blocks = Math.floor(channels[0].length / hop) - 3;
  if (blocks < 1) return -Infinity;
  const power = new Float64Array(blocks + 3);
  for (const x of channels) {
    let [a1, a2, b1, b2, c1, c2] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < power.length * hop; i++) {
      // A shelf for the head, then a high-pass.
      const s = x[i] + 1.69065929318241 * a1 - 0.73248077421585 * a2;
      const y = 1.53512485958697 * s - 2.69169618940638 * a1 + 1.19839281085285 * a2;
      a2 = a1; a1 = s;
      const z = y + 1.99004745483398 * b1 - 0.99007225036621 * b2;
      const v = z - 2 * b1 + b2;
      b2 = b1; b1 = z;
      power[Math.floor(i / hop)] += v * v;
    }
  }
  const block = Array.from({ length: blocks }, (_, i) => (power[i] + power[i + 1] + power[i + 2] + power[i + 3]) / (4 * hop));
  const lufs = (p) => -0.691 + 10 * Math.log10(p);
  const mean = (list) => list.reduce((sum, p) => sum + p, 0) / list.length;
  const heard = block.filter((p) => p > 0 && lufs(p) > -70);
  if (!heard.length) return -Infinity;
  const gate = lufs(mean(heard)) - 10;
  return lufs(mean(heard.filter((p) => lufs(p) > gate)));
}

/** Both channels under `ceiling` together: the gain goes down 5 ms ahead of a peak and comes back over 150 ms. */
export function limit(channels, ceiling, rate = RATE) {
  const n = channels[0].length;
  const gain = new Float32Array(n);
  const [ahead, back] = [1 / (0.005 * rate), 1 / (0.15 * rate)];
  for (let i = n - 1, g = 1; i >= 0; i--) {
    let peak = 0;
    for (const x of channels) peak = Math.max(peak, Math.abs(x[i]));
    g = Math.min(1, g + ahead, peak > ceiling ? ceiling / peak : 1);
    gain[i] = g;
  }
  for (let i = 0, g = 1; i < n; i++) {
    g = Math.min(gain[i], g + back);
    for (const x of channels) x[i] *= g;
  }
}

/** Brings a soundtrack to LOUD, in place. */
export function level(channels, rate = RATE) {
  // A limiter takes a little loudness away, so it goes round again for the rest.
  for (let round = 0; round < 4; round++) {
    const short = LOUD.lufs - loudness(channels, rate);
    if (!Number.isFinite(short) || Math.abs(short) < 0.3) return;
    const g = times(Math.min(LOUD.boost, short));
    for (const x of channels) for (let i = 0; i < x.length; i++) x[i] *= g;
    limit(channels, times(LOUD.peak), rate);
  }
}

/** The reel's sound as one buffer (null = no music), at the volume asked for: 100 is the networks' own loudness. */
export async function soundtrack(reel, music) {
  let buffer = null;
  if (music.mode === 'auto') buffer = await makeMusic(reel);
  else if (music.mode === 'file' && music.file) buffer = await ownTrack(music.file, reel.duration);
  else if (music.mode === 'library' && music.url) buffer = await ownTrack(await libraryTrack(music.url), reel.duration);
  if (buffer) level(Array.from({ length: buffer.numberOfChannels }, (_, ch) => buffer.getChannelData(ch)));
  if (buffer && music.volume !== 1) {
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const d = buffer.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] *= music.volume;
    }
  }
  return buffer;
}

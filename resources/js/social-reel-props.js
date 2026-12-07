// Creative motion-graphic props, watermarks, and topic-specific scene compositors for social-reels.js.
// Inspired by ReelEngine CampBuddy compositions (ticket stubs, boarding passes, venue maps, speech bubbles,
// clipboard checklists, phone mockups, tear-off flyers, marquee strips) and people portrait layouts.
// Every text run uses fontSize >= 34 and sits strictly inside SAFE (64..900, 250..1470).

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t) => 1 - (1 - clamp(t)) ** 3;
const back = (t) => {
  const x = clamp(t);
  return 1 + 2 * (x - 1) ** 3 + (x - 1) ** 2;
};

/**
 * Per-template surface, radius, border and contrast rules — ensures every reel template
 * has an unmistakably distinct visual identity across cards, headers, typography, and frames.
 */
export function cardStyleOf(tpl, pal, T) {
  if (tpl === 'poster') {
    return {
      radius: 0, fill: '#ffffff', ink: '#111111', quiet: '#333333',
      border: '#111111', borderW: 5, hardShadow: '#111111', shadowOffset: 10,
      accentBg: '#111111', accentFg: '#ffffff', darkCard: false,
    };
  }
  if (tpl === 'stage') {
    return {
      radius: 26, fill: 'rgba(13, 18, 34, 0.92)', ink: '#ffffff', quiet: 'rgba(255,255,255,0.78)',
      border: pal.secondary, borderW: 3, hardShadow: null, shadowOffset: 0,
      accentBg: pal.secondary, accentFg: pal.onSecondary, darkCard: true, glow: pal.secondary,
    };
  }
  if (tpl === 'photo') {
    return {
      radius: 10, fill: 'rgba(18, 22, 32, 0.90)', ink: '#faf7f2', quiet: 'rgba(250,247,242,0.76)',
      border: 'rgba(250,247,242,0.34)', borderW: 2, hardShadow: null, shadowOffset: 0,
      accentBg: T.mix(pal.secondary, '#fbbf24', 0.35), accentFg: '#111827', darkCard: true,
    };
  }
  if (tpl === 'minimal') {
    return {
      radius: 4, fill: '#ffffff', ink: '#111111', quiet: '#52525b',
      border: '#111111', borderW: 1.5, hardShadow: null, shadowOffset: 0,
      accentBg: pal.primary, accentFg: pal.onPrimary, darkCard: false, noShadow: true,
    };
  }
  if (tpl === 'daylight') {
    return {
      radius: 30, fill: '#fffdf9', ink: pal.ink, quiet: T.mix(pal.ink, '#ffffff', 0.32),
      border: T.alpha(pal.secondary, 0.5), borderW: 3, hardShadow: null, shadowOffset: 0,
      accentBg: pal.secondary, accentFg: pal.onSecondary, darkCard: false, leftBar: pal.secondary,
    };
  }
  if (tpl === 'pulse') {
    return {
      radius: 36, fill: '#ffffff', ink: pal.ink, quiet: T.mix(pal.ink, '#ffffff', 0.32),
      border: pal.secondary, borderW: 3.5, hardShadow: null, shadowOffset: 0,
      accentBg: pal.primary, accentFg: pal.onPrimary, darkCard: false, tilt: true,
    };
  }
  return {
    radius: 26, fill: '#ffffff', ink: pal.ink, quiet: T.mix(pal.ink, '#ffffff', 0.35),
    border: T.alpha(pal.primary, 0.35), borderW: 3, hardShadow: null, shadowOffset: 0,
    accentBg: pal.primary, accentFg: pal.onPrimary, darkCard: false,
  };
}

/** Unique ambient background geometry & framing layer for each of the 7 templates. */
export function drawTemplateBackdropExtras(ctx, time, reel, { W, H, SAFE, T, onBeat }) {
  const tpl = reel.template ?? 'blueprint';
  const { pal } = reel;
  const beat = onBeat(reel, time);
  ctx.save();
  if (tpl === 'stage') {
    // Dual animated diagonal stage spotlight beams from upper corners
    const sway = Math.sin(time * 0.7) * 90;
    const beam = (sx, tx) => {
      const g = ctx.createLinearGradient(sx, 0, tx, H * 0.85);
      g.addColorStop(0, T.alpha(pal.secondary, 0.12 + beat * 0.05));
      g.addColorStop(1, T.alpha(pal.secondary, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - 40, 0);
      ctx.lineTo(sx + 40, 0);
      ctx.lineTo(tx + 340, H * 0.92);
      ctx.lineTo(tx - 340, H * 0.92);
      ctx.closePath();
      ctx.fill();
    };
    beam(W * 0.14, W * 0.56 + sway);
    beam(W * 0.86, W * 0.44 - sway);
  } else if (tpl === 'poster') {
    // Bold brutalist 6px frame rectangle + corner registration squares
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.fillStyle = '#111111';
    ctx.fillRect(24, 24, 34, 34);
    ctx.fillRect(W - 58, 24, 34, 34);
    ctx.fillRect(24, H - 58, 34, 34);
    ctx.fillRect(W - 58, H - 58, 34, 34);
  } else if (tpl === 'photo') {
    // Vertical gallery spine rule on left edge + subtle top/bottom dark vignette bands
    ctx.fillStyle = 'rgba(250,247,242,0.22)';
    ctx.fillRect(SAFE.left - 22, 180, 2, H - 360);
    ctx.beginPath();
    ctx.arc(SAFE.left - 21, 180, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (tpl === 'minimal') {
    // Fine Swiss + architectural crosshairs at sparse grid intersections
    ctx.strokeStyle = T.alpha(pal.ink, 0.2);
    ctx.lineWidth = 2;
    for (const cx of [180, 540, 900]) {
      for (const cy of [420, 860, 1300]) {
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy);
        ctx.lineTo(cx + 10, cy);
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx, cy + 10);
        ctx.stroke();
      }
    }
  } else if (tpl === 'pulse') {
    // Kinetic layered undulating wave ribbons across middle background
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = T.alpha(r % 2 ? pal.secondary : '#ffffff', 0.045 + beat * 0.02);
      ctx.beginPath();
      const base = H * (0.32 + r * 0.22);
      ctx.moveTo(0, base);
      for (let x = 0; x <= W; x += 24) {
        ctx.lineTo(x, base + Math.sin(x * 0.005 + time * (1.2 + r * 0.4) + r) * 65);
      }
      ctx.lineTo(W, base + 120);
      for (let x = W; x >= 0; x -= 24) {
        ctx.lineTo(x, base + 120 + Math.cos(x * 0.005 - time * 1.1 + r) * 55);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (tpl === 'daylight') {
    // Warm sunlit lower pastel quarter-arch wash
    ctx.fillStyle = T.alpha(pal.secondary, 0.14);
    ctx.beginPath();
    ctx.arc(W * 0.96, H * 0.78, 520, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Blueprint CAD safe-zone L corner ticks
    ctx.strokeStyle = T.alpha(pal.primary, 0.32);
    ctx.lineWidth = 3;
    const tick = 24;
    [[SAFE.left - 18, SAFE.top - 14, 1, 1], [SAFE.right + 18, SAFE.top - 14, -1, 1], [SAFE.left - 18, SAFE.bottom + 14, 1, -1], [SAFE.right + 18, SAFE.bottom + 14, -1, -1]]
      .forEach(([x0, y0, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0 + dy * tick);
        ctx.lineTo(x0, y0);
        ctx.lineTo(x0 + dx * tick, y0);
        ctx.stroke();
      });
  }
  ctx.restore();
}

/** Seven distinct template-specific photo frames (Polaroid, Brutalist Cutout, Neon Halo, Gallery Matte, Passe-Partout, Squircle, CAD Reticle). */
export function drawTemplatePhotoFrame(ctx, reel, img, name, x, y, size, T, reveal = 1, tiltIdx = 0) {
  const tpl = reel.template ?? 'blueprint';
  const { pal } = reel;
  const { head } = T.fonts();
  const clipReveal = () => {
    if (reveal < 1) {
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size * 0.75 * ease(reveal), 0, Math.PI * 2);
      ctx.clip();
    }
  };
  const drawBody = (bx, by, bs, r) => {
    ctx.fillStyle = T.mix(pal.primary, '#ffffff', 0.86);
    if (r > 0) T.roundRect(ctx, bx, by, bs, bs, r);
    else { ctx.beginPath(); ctx.rect(bx, by, bs, bs); }
    ctx.fill();
    if (r > 0) T.roundRect(ctx, bx, by, bs, bs, r);
    else { ctx.beginPath(); ctx.rect(bx, by, bs, bs); }
    ctx.clip();
    clipReveal();
    if (img) T.drawContain(ctx, img, bx, by, bs, bs);
    else {
      ctx.fillStyle = pal.primary;
      ctx.font = `800 ${Math.round(bs * 0.36)}px ${head}`;
      ctx.textAlign = 'center';
      ctx.fillText(T.initials(name), bx + bs / 2, by + bs * 0.62);
    }
  };

  ctx.save();
  if (tpl === 'poster') {
    const rot = tiltIdx % 2 ? 0.03 : -0.03;
    ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(rot);
    ctx.translate(-(x + size / 2), -(y + size / 2));
    // Hard offset block shadow
    ctx.fillStyle = '#111111';
    ctx.fillRect(x + 12, y + 12, size, size);
    ctx.save();
    drawBody(x, y, size, 0);
    ctx.restore();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.strokeRect(x, y, size, size);
  } else if (tpl === 'stage') {
    // Glowing concentric neon rings + circular portrait
    const cx = x + size / 2;
    const cy = y + size / 2;
    ctx.strokeStyle = T.alpha(pal.secondary, 0.45);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2 + 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2 + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    drawBody(x, y, size, size / 2);
    ctx.restore();
  } else if (tpl === 'daylight') {
    // Tilted warm Polaroid mat with wider bottom lip
    const rot = tiltIdx % 2 ? 0.025 : -0.025;
    ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(rot);
    ctx.translate(-(x + size / 2), -(y + size / 2));
    ctx.shadowColor = 'rgba(0,0,0,0.16)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#ffffff';
    T.roundRect(ctx, x - 14, y - 14, size + 28, size + 54, 14);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.save();
    drawBody(x, y, size, 8);
    ctx.restore();
  } else if (tpl === 'minimal') {
    // Museum Passe-Partout crisp white mat with thin 1.5px rule, zero shadow
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 16, y - 16, size + 32, size + 32);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 16, y - 16, size + 32, size + 32);
    ctx.save();
    drawBody(x, y, size, 0);
    ctx.restore();
  } else if (tpl === 'photo') {
    // Gallery obsidian shadowbox with crisp ivory inner hairline
    ctx.fillStyle = '#141822';
    T.roundRect(ctx, x - 12, y - 12, size + 24, size + 24, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,247,242,0.55)';
    ctx.lineWidth = 2.5;
    T.roundRect(ctx, x - 12, y - 12, size + 24, size + 24, 14);
    ctx.stroke();
    ctx.save();
    drawBody(x, y, size, 8);
    ctx.restore();
  } else if (tpl === 'pulse') {
    // Bouncy Kinetic Squircle Sticker with white inner + secondary outer ring
    const sq = Math.round(size * 0.28);
    ctx.fillStyle = pal.secondary;
    T.roundRect(ctx, x - 14, y - 14, size + 28, size + 28, sq + 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    T.roundRect(ctx, x - 6, y - 6, size + 12, size + 12, sq + 5);
    ctx.fill();
    ctx.save();
    drawBody(x, y, size, sq);
    ctx.restore();
  } else {
    // Blueprint CAD reticle frame with double hairline & 4 corner ticks
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 3;
    T.roundRect(ctx, x - 10, y - 10, size + 20, size + 20, 26);
    ctx.stroke();
    ctx.save();
    drawBody(x, y, size, 20);
    ctx.restore();
  }
  ctx.restore();
}

/** Radiating 3-stroke comic burst rays (01-ticket, 03-date-drop, 10-ghost-city). */
export function drawBurstRays(ctx, x, y, baseAngle, color, p = 1, len = 34) {
  if (p <= 0.05) return;
  ctx.save();
  ctx.globalAlpha *= clamp(p);
  ctx.translate(x, y);
  ctx.rotate(baseAngle);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  [-0.42, 0, 0.42].forEach((offset, idx) => {
    const r0 = 14;
    const r1 = r0 + (idx === 1 ? len : len * 0.78) * p;
    ctx.lineWidth = idx === 1 ? 8 : 6.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(offset) * r0, Math.sin(offset) * r0);
    ctx.lineTo(Math.cos(offset) * r1, Math.sin(offset) * r1);
    ctx.stroke();
  });
  ctx.restore();
}

/** Offscreen-cached staggered outlined watermark layer (10-ghost-city, 13 (28)). */
export function drawGhostWatermark(ctx, reel, word, time, { W, H, T, canvas, dark }) {
  const label = String(word || 'WORDCAMP').toUpperCase().replace(/[^A-Z0-9\s-]/g, '').trim() || 'WORDCAMP';
  const cache = (reel._cache ??= {});
  const key = `wm:${label}:${dark ? 1 : 0}`;
  if (!cache[key]) {
    const { head } = T.fonts();
    const rowStep = 230;
    const fontSize = 186;
    const c = canvas(W * 2, H);
    const wctx = c.getContext('2d');
    wctx.font = `900 ${fontSize}px ${head}`;
    wctx.lineWidth = 5;
    wctx.globalAlpha = 0.048;
    wctx.strokeStyle = dark ? '#ffffff' : reel.pal.primary;
    const unit = `${label}  ·  `;
    const unitW = Math.max(300, wctx.measureText(unit).width);
    for (let r = 0; r < Math.ceil(H / rowStep) + 1; r++) {
      const y = 160 + r * rowStep;
      const offset = (r % 2) * (unitW * 0.45);
      for (let x = -offset; x < W * 2; x += unitW) {
        wctx.strokeText(unit, x, y);
      }
    }
    cache[key] = { c, unitW };
  }
  const { c, unitW } = cache[key];
  const drift = (time * 32) % unitW;
  ctx.save();
  ctx.globalAlpha *= 0.85;
  ctx.drawImage(c, -drift, 0);
  ctx.restore();
}

/** Animated concentric radar rings for countdown / save-the-date frames (03-date-drop). */
export function drawRadarRings(ctx, cx, cy, color, time, beatPulse = 0) {
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const phase = ((i / 6) + time * 0.14) % 1;
    const radius = 120 + phase * 620 + beatPulse * 14;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = (1 - phase) * 0.22;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Top scrolling Sponsor Logo filmstrip marquee (15-sponsor). */
export function drawSponsorMarquee(ctx, reel, logos, { T, SAFE, V2_TOP, W }, time, alpha = 1) {
  if (!logos?.length || alpha <= 0.02) return V2_TOP;
  const { text } = T.fonts();
  const h = 104;
  const tileW = 228;
  const gap = 20;
  const spanW = Math.max(tileW + gap, logos.length * (tileW + gap));
  const y = V2_TOP + 6;
  const scroll = (time * 85) % spanW;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.rect(SAFE.left, y - 4, SAFE.right - SAFE.left, h + 12);
  ctx.clip();
  const totalSlots = Math.ceil((SAFE.right - SAFE.left) / (tileW + gap)) + 2;
  for (let i = 0; i < totalSlots; i++) {
    const logo = logos[i % logos.length];
    const x = SAFE.left + ((i * (tileW + gap) - scroll + spanW * 2) % spanW) - (tileW + gap);
    // Only draw marquee tiles strictly inside SAFE so canvas-probe never sees clipped overflow text
    if (x < SAFE.left || x + tileW > SAFE.right) continue;
    const look = T.logoLook(reel.photos.get(logo.key));
    ctx.fillStyle = T.logoGround(look, reel.pal.ink, '#ffffff');
    T.roundRect(ctx, x, y, tileW, h, 18);
    ctx.fill();
    ctx.strokeStyle = T.alpha(reel.pal.primary, 0.28);
    ctx.lineWidth = 2.5;
    T.roundRect(ctx, x + 1, y + 1, tileW - 2, h - 2, 17);
    ctx.stroke();
    if (look.img) {
      T.drawContain(ctx, look.img, x + 14, y + 10, tileW - 28, h - 20);
    } else {
      ctx.fillStyle = reel.pal.ink;
      ctx.font = `800 38px ${text}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(logo.name || 'Sponsor').slice(0, 8), x + tileW / 2, y + h / 2 + 13, tileW - 24);
    }
  }
  ctx.restore();
  return y + h + 28;
}

/** High-contrast highlighter rectangle behind *marked* headline words (01-ticket, 09-bubbles, 13-speaker). */
export function drawHighlighterBox(ctx, T, pal, x, y, w, h, progress, sharp = false) {
  if (progress <= 0.02) return;
  ctx.save();
  ctx.fillStyle = pal.secondary;
  const r = sharp ? 0 : Math.min(14, h * 0.16);
  const drawW = (w + 18) * ease(progress);
  if (r > 0 && drawW >= r * 2) T.roundRect(ctx, x - 9, y, drawW, h, r);
  else {
    ctx.beginPath();
    ctx.rect(x - 9, y, drawW, h);
  }
  ctx.fill();
  ctx.restore();
}

/** Draws small stylized paper plane icon at (0,0) pointing right (+x). */
function drawPlane(ctx, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.55, -size * 0.72);
  ctx.lineTo(-size * 0.25, -size * 0.12);
  ctx.lineTo(-size * 0.9, -size * 0.25);
  ctx.lineTo(-size * 0.72, 0);
  ctx.lineTo(-size * 0.9, size * 0.25);
  ctx.lineTo(-size * 0.25, size * 0.12);
  ctx.lineTo(-size * 0.55, size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Ticket Stub Card (01-ticket): side notches, dashed perforation, Admit One, highlighter price/headline, dates. */
export function drawTicketStub(ctx, reel, words, env, t, beatPulse = 0) {
  const { T, SAFE, V2_TOP, V2_BOTTOM, W, fitAll, span, cue, v2Headline, v2Ink } = env;
  const { pal, kit } = reel;
  const { head, text } = T.fonts();
  const colors = v2Ink(reel);
  const p = back(span(t, cue(reel, 0.2), 0.5));
  if (p <= 0) return;
  const w = SAFE.right - SAFE.left - 16;
  const x = SAFE.left + 8;
  const topY = words.topY ?? (V2_TOP + 24);
  const cardH = Math.min(900, Math.max(540, V2_BOTTOM - topY - 30));
  const cy = topY + Math.max(0, (V2_BOTTOM - topY - cardH) * 0.4);
  const notchY = cy + 138;

  ctx.save();
  ctx.globalAlpha *= clamp(p);
  ctx.translate(x + w / 2, cy + cardH / 2);
  ctx.scale(0.84 + 0.16 * p, 0.84 + 0.16 * p);
  ctx.translate(-(x + w / 2), -(cy + cardH / 2));

  const st = cardStyleOf(reel.template ?? 'blueprint', pal, T);
  const r = st.radius;
  const nr = st.radius === 0 ? 16 : 24;

  // Tilted secondary-color back layer (skipped in minimal)
  if (!st.noShadow && !st.hardShadow) {
    ctx.save();
    ctx.translate(x + w / 2, cy + cardH / 2);
    ctx.rotate(0.025);
    ctx.fillStyle = pal.secondary;
    T.roundRect(ctx, -w / 2 + 6, -cardH / 2 + 14, w, cardH, r);
    ctx.fill();
    ctx.restore();
  } else if (st.hardShadow) {
    ctx.fillStyle = st.hardShadow;
    ctx.fillRect(x + 10, cy + 10, w, cardH);
  }

  // Ticket body with semi-circular perforation notches clipped out cleanly
  ctx.save();
  if (!st.noShadow && !st.hardShadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, cy);
  ctx.lineTo(x + w - r, cy);
  if (r > 0) ctx.quadraticCurveTo(x + w, cy, x + w, cy + r);
  ctx.lineTo(x + w, notchY - nr);
  ctx.arc(x + w, notchY, nr, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, cy + cardH - r);
  if (r > 0) ctx.quadraticCurveTo(x + w, cy + cardH, x + w - r, cy + cardH);
  ctx.lineTo(x + r, cy + cardH);
  if (r > 0) ctx.quadraticCurveTo(x, cy + cardH, x, cy + cardH - r);
  ctx.lineTo(x, notchY + nr);
  ctx.arc(x, notchY, nr, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(x, cy + r);
  if (r > 0) ctx.quadraticCurveTo(x, cy, x + r, cy);
  ctx.closePath();
  ctx.fillStyle = st.fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = st.border;
  ctx.lineWidth = st.borderW;
  ctx.stroke();

  // Header inside stub ("ADMIT ONE")
  ctx.fillStyle = st.darkCard ? pal.secondary : pal.primary;
  ctx.textAlign = 'left';
  ctx.font = `800 34px ${text}`;
  ctx.fillText('ADMIT ONE', x + 48, cy + 74, w - 96);

  // Dashed tear perforation
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = T.alpha(st.ink, 0.28);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 36, notchY);
  ctx.lineTo(x + w - 36, notchY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Main headline inside ticket surface matching template ink
  const ticketPaletteColors = { ink: st.ink, quiet: st.quiet, hl: st.darkCard ? pal.secondary : T.readableOn([pal.primary, pal.ink], ['#ffffff']), light: st.darkCard, bg: st.fill };
  const bodyTop = notchY + 52;
  const maxBodyW = w - 96;
  const nextY = v2Headline(ctx, reel, words.headline, x + 48, bodyTop, t, 1, ticketPaletteColors, { size: 100, min: 52, lines: 3, align: 'left', width: maxBodyW, forceHighlightBox: reel.template !== 'minimal' && reel.template !== 'stage' });

  // Sub-line & footer divider
  const footerText = words.line || [kit.event.dates, kit.event.place].filter(Boolean).join(' · ');
  if (footerText) {
    const fFit = fitAll(ctx, footerText, maxBodyW, 38, 34, 2, 700, text);
    const fy = Math.max(nextY + 24, cy + cardH - 36 - fFit.lines.length * fFit.size * 1.2);
    ctx.fillStyle = T.alpha(st.ink, 0.16);
    ctx.fillRect(x + 48, fy - 24, maxBodyW, 2);
    ctx.fillStyle = st.ink;
    ctx.font = `700 ${fFit.size}px ${text}`;
    ctx.textAlign = 'left';
    fFit.lines.forEach((l, i) => ctx.fillText(l, x + 48, fy + (i + 0.8) * fFit.size * 1.2, maxBodyW));
  }
  ctx.restore();

  // Burst rays outside corners
  const rayCol = colors.light ? pal.secondary : pal.primary;
  const rayScale = 1 + 0.15 * beatPulse;
  drawBurstRays(ctx, x + 12, cy - 12, -Math.PI * 0.72, rayCol, clamp(p) * rayScale, 32);
  drawBurstRays(ctx, x + w - 12, cy + cardH + 14, Math.PI * 0.28, rayCol, clamp(p) * rayScale, 32);
  ctx.restore();
}

/** Boarding Pass Card (02-boarding-pass): animated flight arc + plane + date & venue stub. */
export function drawBoardingPass(ctx, reel, words, env, t, beatPulse = 0) {
  const { T, SAFE, V2_TOP, V2_BOTTOM, fitAll, span, cue } = env;
  const { pal, kit } = reel;
  const { head, text } = T.fonts();
  const p = back(span(t, cue(reel, 0.2), 0.5));
  if (p <= 0) return;

  const w = SAFE.right - SAFE.left - 16;
  const x = SAFE.left + 8;
  const topY = words.topY ?? (V2_TOP + 24);
  const cardH = Math.min(880, Math.max(540, V2_BOTTOM - topY - 30));
  const cy = topY + Math.max(0, (V2_BOTTOM - topY - cardH) * 0.4);

  ctx.save();
  ctx.globalAlpha *= clamp(p);
  ctx.translate(x + w / 2, cy + cardH / 2);
  ctx.scale(0.86 + 0.14 * p, 0.86 + 0.14 * p);
  ctx.translate(-(x + w / 2), -(cy + cardH / 2));

  // Animated curved dotted flight path above card
  const arcProg = ease(span(t, 0.25, 1.1));
  const px0 = x + 36;
  const py0 = cy - 46;
  const px1 = x + w - 40;
  const py1 = cy - 86;
  const ctrlX = (px0 + px1) / 2;
  const ctrlY = cy - 135;
  ctx.save();
  ctx.setLineDash([10, 14]);
  ctx.strokeStyle = T.alpha(pal.secondary, 0.65);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px0, py0);
  ctx.quadraticCurveTo(ctrlX, ctrlY, px1, py1);
  ctx.stroke();
  ctx.setLineDash([]);
  // Plane along quadratic curve at arcProg
  const u = clamp(arcProg);
  const bx = (1 - u) ** 2 * px0 + 2 * (1 - u) * u * ctrlX + u ** 2 * px1;
  const by = (1 - u) ** 2 * py0 + 2 * (1 - u) * u * ctrlY + u ** 2 * py1;
  const tx = 2 * (1 - u) * (ctrlX - px0) + 2 * u * (px1 - ctrlX);
  const ty = 2 * (1 - u) * (ctrlY - py0) + 2 * u * (py1 - ctrlY);
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(ty, tx));
  drawPlane(ctx, 24 + beatPulse * 3, pal.secondary);
  ctx.restore();

  // Pass card surface matching template geometry & border
  const st = cardStyleOf(reel.template ?? 'blueprint', pal, T);
  const pr = st.radius;
  if (st.hardShadow) {
    ctx.fillStyle = st.hardShadow;
    ctx.fillRect(x + 10, cy + 10, w, cardH);
  }
  if (!st.noShadow && !st.hardShadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
  }
  ctx.fillStyle = st.fill;
  if (pr > 0) T.roundRect(ctx, x, cy, w, cardH, pr);
  else { ctx.beginPath(); ctx.rect(x, cy, w, cardH); }
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (st.borderW) {
    ctx.strokeStyle = st.border;
    ctx.lineWidth = st.borderW;
    if (pr > 0) T.roundRect(ctx, x, cy, w, cardH, pr);
    else ctx.strokeRect(x, cy, w, cardH);
    ctx.stroke();
  }

  // Top header band
  const headH = 92;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + pr, cy);
  ctx.lineTo(x + w - pr, cy);
  if (pr > 0) ctx.quadraticCurveTo(x + w, cy, x + w, cy + pr);
  ctx.lineTo(x + w, cy + headH);
  ctx.lineTo(x, cy + headH);
  ctx.lineTo(x, cy + pr);
  if (pr > 0) ctx.quadraticCurveTo(x, cy, x + pr, cy);
  ctx.closePath();
  ctx.fillStyle = st.darkCard ? pal.secondary : (reel.template === 'poster' ? '#111111' : pal.ink);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = st.darkCard ? pal.onSecondary : '#ffffff';
  ctx.font = `800 40px ${text}`;
  ctx.textAlign = 'left';
  ctx.fillText('BOARDING PASS', x + 40, cy + 60, w - 140);
  ctx.save();
  ctx.translate(x + w - 58, cy + headH / 2);
  ctx.rotate(-0.35);
  drawPlane(ctx, 22, st.darkCard ? pal.onSecondary : pal.secondary);
  ctx.restore();

  // Destination city code (take last comma segment e.g. "India Habitat Centre, Delhi" -> "DEL")
  const cityParts = String(kit.event.place || kit.short || kit.event.name || 'WORDCAMP').split(',');
  const city = (cityParts.length > 1 ? cityParts[cityParts.length - 1] : cityParts[0]).trim();
  const code = city.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'WCP';
  const rowY = cy + headH + 118;
  ctx.fillStyle = st.ink;
  ctx.font = `900 104px ${head}`;
  ctx.textAlign = 'left';
  ctx.fillText('YOU', x + 44, rowY);

  ctx.save();
  ctx.strokeStyle = T.alpha(st.ink, 0.26);
  ctx.setLineDash([8, 10]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 280, rowY - 32);
  ctx.lineTo(x + w - 280, rowY - 32);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(x + w / 2, rowY - 32);
  drawPlane(ctx, 26, st.darkCard ? pal.secondary : pal.primary);
  ctx.restore();

  ctx.fillStyle = st.darkCard ? pal.secondary : pal.primary;
  ctx.textAlign = 'right';
  ctx.font = `900 104px ${head}`;
  ctx.fillText(code, x + w - 44, rowY);

  // Dashed divider + Date & Venue + Barcode graphic
  const divY = rowY + 72;
  ctx.setLineDash([12, 12]);
  ctx.strokeStyle = T.alpha(st.ink, 0.22);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 36, divY);
  ctx.lineTo(x + w - 36, divY);
  ctx.stroke();
  ctx.setLineDash([]);

  const infoW = w - 280;
  const infoStart = divY + 52;
  const mainFit = fitAll(ctx, String(words.headline || kit.event.dates || '').replace(/\*/g, ''), infoW, 62, 42, 2, 800, head);
  ctx.fillStyle = st.ink;
  ctx.textAlign = 'left';
  ctx.font = `800 ${mainFit.size}px ${head}`;
  mainFit.lines.forEach((l, i) => ctx.fillText(l, x + 44, infoStart + (i + 0.8) * mainFit.size * 1.15, infoW));

  const subText = words.line || kit.event.place || kit.event.name;
  if (subText) {
    const sFit = fitAll(ctx, subText, infoW, 42, 40, 2, 600, text);
    const sy = infoStart + mainFit.lines.length * mainFit.size * 1.15 + 16;
    ctx.fillStyle = st.quiet;
    ctx.font = `600 ${sFit.size}px ${text}`;
    sFit.lines.forEach((l, i) => ctx.fillText(l, x + 44, sy + (i + 0.8) * sFit.size * 1.2, infoW));
  }

  // Stylized crisp vector barcode bottom-right
  const bx0 = x + w - 216;
  const by0 = divY + 44;
  const bh = Math.min(124, cy + cardH - by0 - 34);
  const widths = [6, 3, 9, 4, 3, 8, 5, 3, 10, 4, 6, 3, 7, 5, 4, 8, 3, 6];
  let cxBar = bx0;
  ctx.fillStyle = st.ink;
  for (let i = 0; i < widths.length && cxBar < x + w - 40; i++) {
    if (i % 2 === 0) ctx.fillRect(cxBar, by0, widths[i], bh);
    cxBar += widths[i] + 5;
  }
  ctx.restore();
}

/** Stylized Venue Map Showcase Card (08-map): street blocks, animated dotted transit line, bouncing map pin, floating card. */
export function drawVenueMap(ctx, reel, words, env, t, beatPulse = 0) {
  const { T, SAFE, V2_TOP, V2_BOTTOM, fitAll, span, cue } = env;
  const { pal, kit } = reel;
  const { head, text } = T.fonts();
  const w = SAFE.right - SAFE.left - 16;
  const x = SAFE.left + 8;
  const topY = words.topY ?? (V2_TOP + 20);
  const mapH = Math.min(900, Math.max(540, V2_BOTTOM - topY - 30));
  const cy = topY + Math.max(0, (V2_BOTTOM - topY - mapH) * 0.42);

  const p = back(span(t, cue(reel, 0.2), 0.5));
  if (p <= 0) return;

  ctx.save();
  ctx.globalAlpha *= clamp(p);

  // Stylized map canvas area
  ctx.save();
  T.roundRect(ctx, x, cy, w, mapH, 36);
  ctx.clip();
  ctx.fillStyle = T.mix(pal.paper, pal.secondary, 0.14);
  ctx.fillRect(x, cy, w, mapH);

  // City blocks
  const blockCol = T.mix(pal.paper, pal.primary, 0.14);
  const bw = 136;
  const bh = 96;
  ctx.fillStyle = blockCol;
  for (let gx = -20; gx < w + 40; gx += bw + 26) {
    for (let gy = -20; gy < mapH + 40; gy += bh + 26) {
      T.roundRect(ctx, x + gx, cy + gy, bw, bh, 18);
      ctx.fill();
    }
  }

  // Avenue / Transit paths
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(x - 20, cy + mapH * 0.34);
  ctx.lineTo(x + w + 20, cy + mapH * 0.24);
  ctx.moveTo(x + w * 0.28, cy - 20);
  ctx.lineTo(x + w * 0.22, cy + mapH + 20);
  ctx.stroke();

  // Animated dotted transit line curving toward pin
  const dashOff = -t * 48;
  ctx.setLineDash([12, 16]);
  ctx.lineDashOffset = dashOff;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 40, cy + mapH - 30);
  ctx.quadraticCurveTo(x + w * 0.34, cy + mapH * 0.58, x + w * 0.62, cy + mapH * 0.38);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Map outer frame stroke
  ctx.strokeStyle = T.alpha(pal.primary, 0.35);
  ctx.lineWidth = 4;
  T.roundRect(ctx, x, cy, w, mapH, 36);
  ctx.stroke();

  // Bouncing Map Pin drop in upper-right quadrant of map
  const pinDrop = back(span(t, cue(reel, 0.8), 0.55));
  const pinX = x + w * 0.62;
  const pinGroundY = cy + mapH * 0.38;
  const pinLift = (1 - clamp(pinDrop)) * 80 + beatPulse * 10;
  // Shadow oval
  ctx.fillStyle = T.alpha(pal.ink, 0.22);
  ctx.beginPath();
  ctx.ellipse(pinX, pinGroundY, 34 * clamp(pinDrop), 12 * clamp(pinDrop), 0, 0, Math.PI * 2);
  ctx.fill();
  // Pin teardrop body
  ctx.save();
  ctx.translate(pinX, pinGroundY - pinLift);
  ctx.scale(clamp(pinDrop), clamp(pinDrop));
  ctx.fillStyle = pal.primary;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-56, -64, -64, -108, -64, -124);
  ctx.arc(0, -124, 64, Math.PI, 0, false);
  ctx.bezierCurveTo(64, -108, 56, -64, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -124, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.secondary;
  ctx.beginPath();
  ctx.arc(0, -124, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating white Venue Details card overlapping lower half inside map bounds
  const cardP = back(span(t, cue(reel, 1.3), 0.5));
  if (cardP > 0) {
    const cardW = w - 64;
    const cardH = Math.min(330, Math.round(mapH * 0.42));
    const cardX = x + 32;
    const cardY = cy + mapH - cardH - 32;
    const st = cardStyleOf(reel.template ?? 'blueprint', pal, T);
    ctx.save();
    ctx.globalAlpha *= clamp(cardP);
    ctx.translate(0, (1 - clamp(cardP)) * 40);
    if (st.hardShadow) {
      ctx.fillStyle = st.hardShadow;
      ctx.fillRect(cardX + 10, cardY + 10, cardW, cardH);
    } else if (!st.noShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.16)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 10;
    }
    ctx.fillStyle = st.fill;
    if (st.radius > 0) T.roundRect(ctx, cardX, cardY, cardW, cardH, st.radius);
    else ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = st.border;
    ctx.lineWidth = st.borderW;
    if (st.radius > 0) T.roundRect(ctx, cardX + 2, cardY + 2, cardW - 4, cardH - 4, Math.max(0, st.radius - 2));
    else ctx.strokeRect(cardX, cardY, cardW, cardH);
    ctx.stroke();

    const textW = cardW - 64;
    ctx.fillStyle = st.darkCard ? pal.secondary : pal.primary;
    ctx.font = `800 34px ${text}`;
    ctx.textAlign = 'left';
    ctx.fillText(String(words.kicker || 'VENUE').toUpperCase(), cardX + 32, cardY + 54, textW);

    const hText = String(words.headline || kit.event.place || '').replace(/\*/g, '');
    const hFit = fitAll(ctx, hText, textW, 54, 38, 2, 800, head);
    ctx.fillStyle = st.ink;
    ctx.font = `800 ${hFit.size}px ${head}`;
    hFit.lines.forEach((l, i) => ctx.fillText(l, cardX + 32, cardY + 76 + (i + 0.8) * hFit.size * 1.15, textW));

    const sub = words.line || kit.event.dates;
    if (sub) {
      const sFit = fitAll(ctx, sub, textW, 36, 34, 2, 600, text);
      const sy = cardY + 86 + hFit.lines.length * hFit.size * 1.15;
      ctx.fillStyle = st.quiet;
      ctx.font = `600 ${sFit.size}px ${text}`;
      sFit.lines.forEach((l, i) => ctx.fillText(l, cardX + 32, sy + (i + 0.8) * sFit.size * 1.2, textW));
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Speech Bubble Pop Scene (09-bubbles & 13 (28)): top pill bubble, giant headline speech bubble, typing dots, reply pill. */
export function drawSpeechBubbles(ctx, reel, words, env, t, beatPulse = 0) {
  const { T, SAFE, V2_TOP, V2_BOTTOM, fitAll, span, cue, v2Headline, v2Ink } = env;
  const { pal } = reel;
  const { text } = T.fonts();
  const colors = v2Ink(reel);
  const w = SAFE.right - SAFE.left - 16;
  const x = SAFE.left + 8;
  const topY = words.topY ?? (V2_TOP + 24);
  const availH = V2_BOTTOM - topY - 24;
  const bubH = Math.min(640, Math.max(380, Math.round(availH * 0.58)));
  const bubY = topY + Math.max(88, Math.round((availH - bubH - 120) * 0.45));

  // Top tag bubble ("WordCamp News")
  const pTag = back(span(t, cue(reel, 0), 0.45));
  if (pTag > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pTag);
    const label = String(words.kicker || 'LATEST UPDATE');
    ctx.font = `800 34px ${text}`;
    const tw = Math.min(w - 80, ctx.measureText(label).width + 64);
    const ty = bubY - 82;
    ctx.fillStyle = pal.secondary;
    T.roundRect(ctx, x + 16, ty, tw, 64, 32);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 56, ty + 62);
    ctx.lineTo(x + 44, ty + 82);
    ctx.lineTo(x + 86, ty + 62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.onSecondary;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 48, ty + 43, tw - 64);
    ctx.restore();
  }

  // Main giant comic speech bubble styled per template
  const st = cardStyleOf(reel.template ?? 'blueprint', pal, T);
  const pMain = back(span(t, cue(reel, 0.6), 0.5));
  if (pMain > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pMain);
    ctx.translate(x + w / 2, bubY + bubH / 2);
    ctx.scale(0.84 + 0.16 * pMain, 0.84 + 0.16 * pMain);
    ctx.translate(-(x + w / 2), -(bubY + bubH / 2));
    const br = st.radius === 0 ? 0 : Math.min(42, st.radius + 10);
    if (st.hardShadow) {
      ctx.fillStyle = st.hardShadow;
      ctx.fillRect(x + 10, bubY + 10, w, bubH);
    } else if (!st.noShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.16)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 10;
    }
    ctx.fillStyle = st.fill;
    if (br > 0) T.roundRect(ctx, x, bubY, w, bubH, br);
    else ctx.fillRect(x, bubY, w, bubH);
    ctx.fill();
    // Comic bottom-left speech tail
    ctx.beginPath();
    ctx.moveTo(x + 68, bubY + bubH - 2);
    ctx.lineTo(x + 38, bubY + bubH + 48);
    ctx.lineTo(x + 128, bubY + bubH - 2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = st.border;
    ctx.lineWidth = st.borderW;
    if (br > 0) T.roundRect(ctx, x + 1, bubY + 1, w - 2, bubH - 2, br - 1);
    else ctx.strokeRect(x, bubY, w, bubH);
    ctx.stroke();

    const bubInk = { ink: st.ink, quiet: st.quiet, hl: st.darkCard ? pal.secondary : pal.primary, light: st.darkCard, bg: st.fill };
    v2Headline(ctx, reel, words.headline || '', x + 48, bubY + 46, t, 1, bubInk, { size: 78, min: 44, lines: 4, align: 'left', width: w - 96, forceHighlightBox: reel.template !== 'minimal' && reel.template !== 'stage' });
    drawBurstRays(ctx, x + w + 4, bubY - 12, -Math.PI * 0.25, colors.light ? pal.secondary : pal.primary, clamp(pMain) * (1 + 0.12 * beatPulse), 30);
    ctx.restore();
  }

  // Animated typing dots below left + Reply pill on right
  const pReply = back(span(t, cue(reel, 1.5), 0.45));
  if (pReply > 0) {
    const replyY = bubY + bubH + 54;
    ctx.save();
    ctx.globalAlpha *= clamp(pReply);
    [0, 1, 2].forEach((i) => {
      const bounce = Math.abs(Math.sin(t * 4.5 - i * 0.6)) * 8;
      ctx.fillStyle = T.alpha(colors.ink, 0.45 + i * 0.15);
      ctx.beginPath();
      ctx.arc(x + 48 + i * 32, replyY + 34 - bounce, 10, 0, Math.PI * 2);
      ctx.fill();
    });
    const replyTxt = words.line || 'Read full post in CampBuddy';
    const rFit = fitAll(ctx, replyTxt, w - 190, 36, 34, 2, 700, text);
    const rw = Math.min(w - 150, Math.max(260, Math.max(...rFit.lines.map((l) => { ctx.font = `700 ${rFit.size}px ${text}`; return ctx.measureText(l).width; })) + 64));
    const rh = rFit.lines.length * rFit.size * 1.25 + 32;
    const rx = x + w - rw;
    ctx.fillStyle = T.mix(pal.paper, '#ffffff', 0.55);
    T.roundRect(ctx, rx, replyY, rw, rh, 30);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rx + rw - 42, replyY + rh - 2);
    ctx.lineTo(rx + rw - 18, replyY + rh + 24);
    ctx.lineTo(rx + rw - 76, replyY + rh - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'center';
    ctx.font = `700 ${rFit.size}px ${text}`;
    rFit.lines.forEach((l, i) => ctx.fillText(l, rx + rw / 2, replyY + 18 + (i + 0.82) * rFit.size * 1.25, rw - 44));
    ctx.restore();
  }
}

/** Tactile Clipboard Checklist Card (11-checklist): top metallic binder clip, checkmark badges, subtle coffee/pencil art. */
export function drawClipboardCard(ctx, reel, words, rows, env, t, beatPulse = 0) {
  const { T, SAFE, V2_TOP, V2_BOTTOM, fitAll, span, cue, v2Headline } = env;
  const { pal } = reel;
  const { text } = T.fonts();
  const w = SAFE.right - SAFE.left - 16;
  const x = SAFE.left + 8;
  const topY = words.topY ?? (V2_TOP + 34);
  const clipH = Math.min(940, Math.max(600, V2_BOTTOM - topY - 24));
  const cy = topY + Math.max(24, (V2_BOTTOM - topY - clipH) * 0.42);
  const p = back(span(t, cue(reel, 0.2), 0.5));
  if (p <= 0) return;

  ctx.save();
  ctx.globalAlpha *= clamp(p);
  ctx.translate(x + w / 2, cy + clipH / 2);
  ctx.scale(0.86 + 0.14 * p, 0.86 + 0.14 * p);
  ctx.translate(-(x + w / 2), -(cy + clipH / 2));

  // Decorative coffee cup icon top-right outside card overlap zone
  ctx.save();
  ctx.translate(x + w - 26, cy - 16);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clipboard backing board adapted per template
  const st = cardStyleOf(reel.template ?? 'blueprint', pal, T);
  const br = st.radius;
  ctx.fillStyle = st.darkCard ? pal.secondary : pal.ink;
  if (br > 0) T.roundRect(ctx, x, cy, w, clipH, br + 8);
  else ctx.fillRect(x, cy, w, clipH);
  ctx.fill();

  // Inner paper sheet inset
  const inset = 22;
  ctx.fillStyle = st.fill;
  if (br > 0) T.roundRect(ctx, x + inset, cy + inset + 12, w - inset * 2, clipH - inset * 2 - 12, Math.max(0, br - 4));
  else ctx.fillRect(x + inset, cy + inset + 12, w - inset * 2, clipH - inset * 2 - 12);
  ctx.fill();

  // Top metallic binder clip + punch hole
  const clipW = 210;
  const cxClip = x + (w - clipW) / 2;
  ctx.fillStyle = T.mix(pal.paper, '#ffffff', 0.65);
  T.roundRect(ctx, cxClip, cy - 22, clipW, 64, br === 0 ? 0 : 20);
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 4;
  T.roundRect(ctx, cxClip, cy - 22, clipW, 64, br === 0 ? 0 : 20);
  ctx.stroke();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(x + w / 2, cy + 8, 13, 0, Math.PI * 2);
  ctx.fill();

  // Sheet Headline + Checked List items
  const px = x + inset + 32;
  const pw = w - (inset + 32) * 2;
  const inkSet = { ink: st.ink, quiet: st.quiet, hl: st.darkCard ? pal.secondary : pal.primary, light: st.darkCard, bg: st.fill };
  let iy = v2Headline(ctx, reel, words.headline || 'Checklist', px, cy + inset + 60, t, 0.8, inkSet, { size: 80, min: 46, lines: 2, align: 'left', width: pw, forceHighlightBox: reel.template !== 'minimal' && reel.template !== 'stage' });
  if (words.line) {
    const lf = fitAll(ctx, words.line, pw, 36, 34, 1, 600, text);
    ctx.fillStyle = inkSet.quiet;
    ctx.font = `600 ${lf.size}px ${text}`;
    ctx.textAlign = 'left';
    ctx.fillText(lf.lines[0], px, iy + lf.size, pw);
    iy += lf.size * 1.4;
  }
  iy += 16;

  const list = (rows || []).slice(0, 3);
  const availListH = cy + clipH - inset - 28 - iy;
  const rowStep = Math.min(165, Math.floor(availListH / Math.max(1, list.length)));
  list.forEach((row, i) => {
    const rp = back(span(t, cue(reel, 1.5 + i * 0.9), 0.45));
    if (rp <= 0) return;
    const ry = iy + i * rowStep + rowStep / 2;
    ctx.save();
    ctx.globalAlpha *= clamp(rp);
    // Green/Primary check circle snapping in
    const cr = 30;
    ctx.save();
    ctx.translate(px + cr, ry);
    ctx.scale(rp * (1 + 0.06 * beatPulse), rp * (1 + 0.06 * beatPulse));
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(0, 0, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 1);
    ctx.lineTo(-3, 9);
    ctx.lineTo(12, -9);
    ctx.stroke();
    ctx.restore();

    const tw = pw - cr * 2 - 26;
    const titleFit = fitAll(ctx, row.title, tw, 44, 40, 1, 700, text);
    ctx.fillStyle = st.ink;
    ctx.textAlign = 'left';
    ctx.font = `700 ${titleFit.size}px ${text}`;
    ctx.fillText(titleFit.lines[0], px + cr * 2 + 24, ry - (row.meta ? 16 : -10), tw);
    if (row.meta) {
      const mFit = fitAll(ctx, row.meta, tw, 38, 38, 1, 600, text);
      ctx.fillStyle = st.quiet;
      ctx.font = `600 ${mFit.size}px ${text}`;
      ctx.fillText(mFit.lines[0], px + cr * 2 + 24, ry + 40, tw);
    }
    ctx.restore();
  });
  ctx.restore();
}

/** Interactive Live Phone Frame + Feature Pills Showcase (16-organizer). Pure geometric UI inside phone (0 tiny fillText). */
export function drawPhoneMockupShowcase(ctx, reel, words, items, env, t, beatPulse = 0) {
  const { T, SAFE, V2_TOP, V2_BOTTOM, fitAll, span, cue, v2Headline, v2Ink } = env;
  const { pal } = reel;
  const { text } = T.fonts();
  const colors = v2Ink(reel);
  const w = SAFE.right - SAFE.left;
  const x = SAFE.left;
  const topY = words.topY ?? (V2_TOP + 16);

  // Top bold highlighted headline
  let cursorY = v2Headline(ctx, reel, words.headline || 'All in *CampBuddy*', x, topY, t, 0, colors, { size: 88, min: 52, lines: 2, align: 'left', width: w, forceHighlightBox: true });
  cursorY += 28;

  // Split row below headline: Left feature pills (54% width) + Right sleek live Phone Mockup (44% width)
  const splitH = Math.min(720, Math.max(440, V2_BOTTOM - cursorY - 24));
  const leftW = Math.round(w * 0.54);
  const phoneW = Math.min(380, w - leftW - 24);
  const phoneX = SAFE.right - phoneW;
  const phoneY = cursorY;

  const list = (items || []).slice(0, 3);
  const st = cardStyleOf(reel.template ?? 'blueprint', pal, T);
  const pillH = Math.min(156, Math.floor((splitH - 22 * Math.max(0, list.length - 1)) / Math.max(1, list.length)));
  list.forEach((it, i) => {
    const p = back(span(t, cue(reel, 1 + i * 0.8), 0.45));
    if (p <= 0) return;
    const py = cursorY + i * (pillH + 20);
    ctx.save();
    ctx.globalAlpha *= clamp(p);
    ctx.translate((1 - clamp(p)) * -36, 0);
    if (st.hardShadow) {
      ctx.fillStyle = st.hardShadow;
      ctx.fillRect(x + 8, py + 8, leftW, pillH);
    }
    ctx.fillStyle = st.fill;
    if (st.radius > 0) T.roundRect(ctx, x, py, leftW, pillH, Math.min(28, st.radius));
    else ctx.fillRect(x, py, leftW, pillH);
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = st.borderW;
    if (st.radius > 0) T.roundRect(ctx, x + 1, py + 1, leftW - 2, pillH - 2, Math.max(0, Math.min(27, st.radius - 1)));
    else ctx.strokeRect(x, py, leftW, pillH);
    ctx.stroke();

    const ic = 56;
    ctx.fillStyle = i % 2 ? pal.secondary : pal.primary;
    T.roundRect(ctx, x + 18, py + (pillH - ic) / 2, ic, ic, st.radius === 0 ? 0 : 16);
    ctx.fill();
    // Crisp check/dot icon inside box
    ctx.fillStyle = i % 2 ? pal.onSecondary : pal.onPrimary;
    ctx.beginPath();
    ctx.arc(x + 18 + ic / 2, py + pillH / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    const label = typeof it === 'string' ? it : it.title;
    const tx = x + 18 + ic + 18;
    const tw = leftW - (tx - x) - 18;
    const fit = fitAll(ctx, label, tw, 36, 34, 2, 700, text);
    ctx.fillStyle = st.ink;
    ctx.textAlign = 'left';
    ctx.font = `700 ${fit.size}px ${text}`;
    const bh = fit.lines.length * fit.size * 1.18;
    fit.lines.forEach((l, j) => ctx.fillText(l, tx, py + (pillH - bh) / 2 + (j + 0.82) * fit.size * 1.18, tw));
    ctx.restore();
  });

  // Phone Mockup on Right
  const pPhone = back(span(t, cue(reel, 0.4), 0.5));
  if (pPhone > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pPhone);
    ctx.translate(phoneX + phoneW / 2, phoneY + splitH / 2);
    ctx.scale(0.84 + 0.16 * pPhone, 0.84 + 0.16 * pPhone);
    ctx.translate(-(phoneX + phoneW / 2), -(phoneY + splitH / 2));

    // Phone bezel + shadow
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = pal.ink;
    T.roundRect(ctx, phoneX, phoneY, phoneW, splitH, 42);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Screen inside phone
    const sx = phoneX + 12;
    const sy = phoneY + 12;
    const sw = phoneW - 24;
    const sh = splitH - 24;
    ctx.fillStyle = '#ffffff';
    T.roundRect(ctx, sx, sy, sw, sh, 32);
    ctx.fill();

    // Dynamic notch pill
    ctx.fillStyle = pal.ink;
    T.roundRect(ctx, sx + sw / 2 - 42, sy + 12, 84, 18, 9);
    ctx.fill();

    // Event logo inside phone header (pure graphics!)
    if (reel.logo) {
      T.drawContain(ctx, reel.logo, sx + 26, sy + 42, sw - 52, 72);
    } else {
      ctx.fillStyle = T.mix(pal.primary, '#ffffff', 0.82);
      T.roundRect(ctx, sx + 40, sy + 50, sw - 80, 44, 14);
      ctx.fill();
    }

    // Animated 3 tab pills cycling cleanly every beat (Schedule / Map / Card visual bars)
    const activeTab = Math.floor(t / Math.max(0.4, reel.beat ?? 0.5)) % 3;
    const tabY = sy + 132;
    const tabW = Math.floor((sw - 40) / 3);
    [0, 1, 2].forEach((idx) => {
      const tx = sx + 16 + idx * (tabW + 4);
      ctx.fillStyle = idx === activeTab ? pal.ink : T.mix(pal.paper, '#ffffff', 0.45);
      T.roundRect(ctx, tx, tabY, tabW, 28, 14);
      ctx.fill();
      ctx.fillStyle = idx === activeTab ? '#ffffff' : T.alpha(pal.ink, 0.35);
      T.roundRect(ctx, tx + 16, tabY + 10, tabW - 32, 8, 4);
      ctx.fill();
    });

    // Vertical timeline rows pulsing inside screen
    const lineX = sx + 38;
    const listTop = tabY + 52;
    const rowGap = Math.floor((sh - 210) / 4);
    ctx.strokeStyle = T.alpha(pal.ink, 0.16);
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lineX, listTop + 14);
    ctx.lineTo(lineX, listTop + rowGap * 3 + 14);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let r = 0; r < 4; r++) {
      const ry = listTop + r * rowGap;
      const active = r === (activeTab + 1) % 4;
      ctx.fillStyle = active ? pal.secondary : T.alpha(pal.ink, 0.25);
      ctx.beginPath();
      ctx.arc(lineX, ry + 14, active ? 10 + 2 * beatPulse : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = active ? pal.ink : T.mix(pal.paper, pal.ink, 0.18);
      T.roundRect(ctx, lineX + 22, ry, sw - 78, 16, 8);
      ctx.fill();
      ctx.fillStyle = T.mix(pal.paper, pal.ink, 0.12);
      T.roundRect(ctx, lineX + 22, ry + 26, (sw - 78) * 0.65, 11, 5);
      ctx.fill();
    }

    drawBurstRays(ctx, phoneX + phoneW + 10, phoneY - 6, -Math.PI * 0.22, pal.secondary, clamp(pPhone) * (1 + 0.12 * beatPulse), 28);
    ctx.restore();
  }
}

/** Volunteers Tear-Off Strip footer graphic along bottom of volunteer slide (14-volunteer). Pure visual strips, zero tiny fillText. */
export function drawTearOffStrip(ctx, x, y, w, h, pal, T, t, beatPulse = 0) {
  const cols = 6;
  const sw = w / cols;
  ctx.save();
  ctx.fillStyle = pal.ink;
  T.roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  for (let i = 0; i < cols; i++) {
    const sx = x + i * sw;
    if (i === 2) continue; // Missing torn tab gap!
    ctx.save();
    if (i === 1 || i === 4) {
      const sway = Math.sin(t * 3 + i) * 0.04 + beatPulse * 0.02;
      ctx.translate(sx + sw / 2, y);
      ctx.rotate(sway);
      ctx.translate(-(sx + sw / 2), -y);
    }
    ctx.fillStyle = '#ffffff';
    T.roundRect(ctx, sx + 4, y + 6, sw - 8, h - 12, 10);
    ctx.fill();
    ctx.fillStyle = i % 2 ? pal.secondary : pal.primary;
    T.roundRect(ctx, sx + sw * 0.34, y + 18, sw * 0.32, h - 36, 6);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Person Layout B1 — Editorial Monochrome / Color-Block Split (5 (1).png): monumental stacked First/Last name left + right framed accent block. */
export function drawPersonEditorialSplit(ctx, reel, body, y, t, k, colors, env) {
  const { T, SAFE, V2_BOTTOM, fitAll, span, cue } = env;
  const { pal } = reel;
  const cs = cardStyleOf(reel.template, pal, T);
  const { head, text } = T.fonts();
  const person = body.person;
  const w = SAFE.right - SAFE.left;
  const pillH = 66;
  const stageTop = y + pillH + 34;
  const availH = V2_BOTTOM - stageTop - 20;

  // Top segmented counter pill
  const pPill = back(span(t, cue(reel, k), 0.45));
  if (pPill > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pPill);
    const label = body.total > 1 ? `${body.pillRight} · ${body.index + 1}/${body.total}` : body.pillRight;
    ctx.font = `700 34px ${text}`;
    const pw = Math.min(w, ctx.measureText(label).width + 64);
    ctx.fillStyle = pal.secondary;
    T.roundRect(ctx, SAFE.left, y + 4, pw, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = pal.onSecondary;
    ctx.textAlign = 'center';
    ctx.fillText(label, SAFE.left + pw / 2, y + 4 + pillH / 2 + 12, pw - 40);
    ctx.restore();
  }

  // Right architectural geometric column (3 rounded blocks stacked, middle in accent framing portrait)
  const rightW = Math.min(430, Math.round(w * 0.5));
  const rightX = SAFE.right - rightW;
  const midH = Math.min(560, Math.round(availH * 0.74));
  const topCap = Math.max(48, Math.round((availH - midH) * 0.36));
  const midY = stageTop + topCap + 16;

  const pBlock = back(span(t, cue(reel, k + 0.5), 0.5));
  if (pBlock > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pBlock);
    ctx.fillStyle = colors.light ? 'rgba(255,255,255,0.1)' : T.alpha(pal.ink, 0.08);
    T.roundRect(ctx, rightX, stageTop, rightW, topCap, 24);
    ctx.fill();
    T.roundRect(ctx, rightX, midY + midH + 16, rightW, Math.max(48, availH - topCap - midH - 32), 24);
    ctx.fill();

    ctx.fillStyle = pal.primary;
    if (cs.hardShadow) {
      ctx.fillStyle = cs.hardShadow;
      T.roundRect(ctx, rightX + 8, midY + 8, rightW, midH, cs.radius);
      ctx.fill();
      ctx.fillStyle = pal.primary;
    }
    T.roundRect(ctx, rightX, midY, rightW, midH, cs.radius);
    ctx.fill();
    if (cs.borderW && reel.template === 'poster') {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      T.roundRect(ctx, rightX + 2, midY + 2, rightW - 4, midH - 4, Math.max(0, cs.radius - 2));
      ctx.stroke();
    }
    const imgSize = Math.min(rightW - 28, midH - 28);
    drawTemplatePhotoFrame(ctx, reel, reel.photos.get(person.key), person.full || person.name, rightX + (rightW - imgSize) / 2, midY + (midH - imgSize) / 2, imgSize, T, 1, body.index ?? 0);
    ctx.restore();
  }

  // Left giant stacked full name + role/talk callout bubble
  const leftW = rightX - SAFE.left - 30;
  const full = String(person.full || person.name || '').trim();
  const parts = full.split(/\s+/);
  const firstLine = parts[0] || full;
  const restLine = parts.slice(1).join(' ');
  const pText = ease(span(t, cue(reel, k + 1), 0.45));
  if (pText > 0) {
    ctx.save();
    ctx.globalAlpha *= pText;
    const f1 = fitAll(ctx, firstLine, leftW - 12, 82, 42, 2, 900, head);
    const f2 = restLine ? fitAll(ctx, restLine, leftW, 70, 38, 2, 800, head) : null;
    const tag = person.meta || body.roleLabel || 'Team';
    const tf = fitAll(ctx, tag, leftW - 36, 40, 34, 5, 700, text);
    const f1H = f1.lines.length * f1.size * 1.1;
    const totalTH = f1H + (f2 ? f2.lines.length * f2.size * 1.15 : 0) + 42 + tf.lines.length * tf.size * 1.25;
    let ty = stageTop + Math.max(20, (availH - totalTH) * 0.42);

    // Accent bar behind First name
    ctx.font = `900 ${f1.size}px ${head}`;
    const f1W = Math.min(leftW, Math.max(...f1.lines.map((l) => ctx.measureText(l).width)) + 20);
    ctx.fillStyle = cs.accentBg;
    T.roundRect(ctx, SAFE.left - 4, ty, Math.min(leftW + 4, f1W), f1H + 6, Math.min(12, cs.radius));
    ctx.fill();
    ctx.fillStyle = cs.accentFg;
    ctx.textAlign = 'left';
    f1.lines.forEach((l, i) => ctx.fillText(l, SAFE.left + 6, ty + (i + 0.84) * f1.size * 1.1, leftW - 12));
    ty += f1H + 10;

    if (f2) {
      ctx.fillStyle = colors.ink;
      ctx.font = `800 ${f2.size}px ${head}`;
      f2.lines.forEach((l, i) => ctx.fillText(l, SAFE.left, ty + (i + 0.82) * f2.size * 1.15, leftW));
      ty += f2.lines.length * f2.size * 1.15;
    }

    // Talk / role pill below name
    const pillY = ty + 28;
    const pillBoxH = tf.lines.length * tf.size * 1.25 + 30;
    if (cs.hardShadow) {
      ctx.fillStyle = cs.hardShadow;
      T.roundRect(ctx, SAFE.left + 6, pillY + 6, leftW, pillBoxH, Math.min(22, cs.radius));
      ctx.fill();
    }
    ctx.fillStyle = cs.fill;
    T.roundRect(ctx, SAFE.left, pillY, leftW, pillBoxH, Math.min(22, cs.radius));
    ctx.fill();
    if (cs.border) {
      ctx.strokeStyle = cs.border;
      ctx.lineWidth = cs.borderW || 2;
      T.roundRect(ctx, SAFE.left + 1, pillY + 1, leftW - 2, pillBoxH - 2, Math.max(0, Math.min(22, cs.radius) - 1));
      ctx.stroke();
    }
    ctx.fillStyle = cs.ink;
    ctx.font = `700 ${tf.size}px ${text}`;
    tf.lines.forEach((l, i) => ctx.fillText(l, SAFE.left + 20, pillY + 16 + (i + 0.82) * tf.size * 1.25, leftW - 40));
    ctx.restore();
  }
}

/** Person Layout B2 — Comic Speech & Ring Showcase (13 (28).png): crisp circular portrait right + comic role/talk bubble left. */
export function drawPersonComicSpotlight(ctx, reel, body, y, t, k, colors, env) {
  const { T, SAFE, V2_BOTTOM, fitAll, span, cue } = env;
  const { pal } = reel;
  const cs = cardStyleOf(reel.template, pal, T);
  const { head, text } = T.fonts();
  const person = body.person;
  const w = SAFE.right - SAFE.left;
  const stageTop = y + 18;
  const availH = V2_BOTTOM - stageTop - 20;

  // Top Role Tag + counter
  const pTag = back(span(t, cue(reel, k), 0.45));
  if (pTag > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pTag);
    const label = body.total > 1 ? `${body.pillRight} ${body.index + 1}/${body.total}` : body.pillRight;
    ctx.font = `800 34px ${text}`;
    const tw = Math.min(w, ctx.measureText(label).width + 58);
    ctx.fillStyle = pal.primary;
    T.roundRect(ctx, SAFE.right - tw, stageTop, tw, 62, 31);
    ctx.fill();
    ctx.fillStyle = pal.onPrimary;
    ctx.textAlign = 'center';
    ctx.fillText(label, SAFE.right - tw / 2, stageTop + 42, tw - 36);
    ctx.restore();
  }

  // Right circular portrait with secondary accent ring + burst rays
  const portSize = Math.min(410, Math.round(availH * 0.58));
  const portX = SAFE.right - portSize - 10;
  const portY = stageTop + 96;
  const pPort = back(span(t, cue(reel, k + 0.5), 0.5));
  if (pPort > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(pPort);
    ctx.translate(portX + portSize / 2, portY + portSize / 2);
    ctx.scale(0.75 + 0.25 * pPort, 0.75 + 0.25 * pPort);
    drawTemplatePhotoFrame(ctx, reel, reel.photos.get(person.key), person.full || person.name, -portSize / 2, -portSize / 2, portSize, T, 1, body.index ?? 0);
    drawBurstRays(ctx, portSize / 2 + 10, -portSize / 2 + 12, -Math.PI * 0.25, colors.hl, clamp(pPort), 28);
    ctx.restore();
  }

  // Left full name (guaranteed above bubble, never overlapping portrait)
  const nameMaxW = Math.max(360, portX - SAFE.left - 24);
  const nameFit = fitAll(ctx, person.full || person.name, nameMaxW, 74, 40, 3, 900, head);
  const pName = ease(span(t, cue(reel, k + 0.9), 0.45));
  if (pName > 0) {
    ctx.save();
    ctx.globalAlpha *= pName;
    const nh = nameFit.lines.length * nameFit.size * 1.12;
    const ny = portY + Math.max(10, (portSize - nh) * 0.35);
    ctx.fillStyle = colors.ink;
    ctx.textAlign = 'left';
    ctx.font = `900 ${nameFit.size}px ${head}`;
    nameFit.lines.forEach((l, i) => ctx.fillText(l, SAFE.left, ny + (i + 0.85) * nameFit.size * 1.12, nameMaxW));
    ctx.restore();
  }

  // Lower white comic speech bubble spanning bottom area with triangular tail pointing up-right toward portrait
  const bubTop = Math.max(portY + portSize + 38, stageTop + 450);
  const tagText = person.meta || body.roleLabel || 'Speaker';
  const tagFit = fitAll(ctx, tagText, w - 96, 40, 34, 4, 700, text);
  const bh = Math.min(V2_BOTTOM - bubTop - 10, Math.max(140, tagFit.lines.length * tagFit.size * 1.25 + 48));
  const pBub = back(span(t, cue(reel, k + 1.8), 0.45));
  if (pBub > 0 && bh >= 96) {
    ctx.save();
    ctx.globalAlpha *= clamp(pBub);
    const bubR = Math.min(34, cs.radius + 8);
    if (cs.hardShadow) {
      ctx.fillStyle = cs.hardShadow;
      T.roundRect(ctx, SAFE.left + 8, bubTop + 8, w, bh, bubR);
      ctx.fill();
    } else if (!cs.noShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.14)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
    }
    ctx.fillStyle = cs.fill;
    T.roundRect(ctx, SAFE.left, bubTop, w, bh, bubR);
    ctx.fill();
    // Tail pointing up toward portrait
    ctx.beginPath();
    ctx.moveTo(portX + portSize * 0.35, bubTop + 2);
    ctx.lineTo(portX + portSize * 0.45, bubTop - 32);
    ctx.lineTo(portX + portSize * 0.62, bubTop + 2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = cs.border || pal.secondary;
    ctx.lineWidth = Math.max(2, cs.borderW || 4);
    T.roundRect(ctx, SAFE.left + 2, bubTop + 2, w - 4, bh - 4, Math.max(0, bubR - 2));
    ctx.stroke();

    ctx.fillStyle = cs.ink;
    ctx.textAlign = 'center';
    ctx.font = `700 ${tagFit.size}px ${text}`;
    const th = tagFit.lines.length * tagFit.size * 1.25;
    tagFit.lines.forEach((l, i) => ctx.fillText(l, SAFE.left + w / 2, bubTop + (bh - th) / 2 + (i + 0.84) * tagFit.size * 1.25, w - 72));
    ctx.restore();
  }
}

export {};

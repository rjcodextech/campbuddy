# 25 — Social design: posts, people cards and reels

[← Back to index](../SKILL.md) · Brand rules: [CAMPBUDDY-BRAND-GUIDELINES.md](../brand/CAMPBUDDY-BRAND-GUIDELINES.md) §8–§10 · Wiring: [26](26-brand-guideline.md) · The page: [9](09-admin-panel.md)

Rewritten 8 Dec 2026 with the Studio's rebuild (`resources/js/studio/`). Every number here is a constant in
the code; the file is named beside it. `tests/js/studio.test.mjs` holds the ones that must not drift.
The native app's own Studio keeps its older drawing.

## 1. Canvas and grid

| Size | Use | Side margin | Words start / end | Headline from | Event logo |
| --- | --- | --- | --- | --- | --- |
| 1080 × 1350 | Instagram portrait (default) | 72 | 64 px from each edge | 112 px | 104 px |
| 1080 × 1080 | Square, Instagram and LinkedIn | 60 | 50 | 88 | 84 |
| 1080 × 1920 | Story, reel cover | 76 | 250 at the top, 270 at the foot | 124 | 122 |
| 1600 × 900 | X | 72 | 64 | 92 | 96 |
| 1200 × 627 | LinkedIn and blog link | 46 | 38 | 62 | 62 |

Source: `SIZES`, `FORMATS` in `layout.js`. Files are PNG: **HD** = 2× at 300 DPI, **Print** = 6× at 600 DPI
(`QUALITY`, `page.js`). Logos, icons, QR codes and type are drawn at that scale, never enlarged.

## 2. Type and text

- **Fonts:** the headline in the event site's own heading font when CampBuddy has it, else Baloo 2; everything else
  in the site's text font, else Poppins (`fonts.js`). Nothing is drawn before the fonts are there.
- **Smallest text:** 24 px on posts and people cards (`MIN_TEXT`). In reels 40 px for anything to be read
  (`REEL_MIN`) and 32 px for labels (`LABEL_MIN`). The app on the drawn phone is a picture, not text.
- **Names are always whole.** A long name takes another line or a smaller size. No ellipsis, no initials for a surname.
- **Highlight:** `*stars*` round a word. One phrase a headline. Without stars the strongest word is picked.
- **Breaking lines** (`setText`, `text.js`): lines of a headline are balanced, no single short word is left alone,
  "WordCamp Delhi", "12 Dec" and "₹949" stay together, Devanagari is never letter-spaced.
- **What gives way, in order:** with people, logos or a list under it, the headline (down to half its size), then the post
  takes another card. Words on their own give up size, then the line, then the topic line.
  All cards of one post share one headline size (`headMost`), all names on a card share one size.

## 3. Colour and contrast

- The four colours are the event's: Main, Accent, Text, Light (`SocialKit::colors`), or *Own colours* for one item.
- `surface(pal, ground)` (`color.js`) works out every colour used on a ground: text at least 5:1 (7:1 on the Light
  colour), accent 5.4:1, muted 6:1, labels on a fill 4.5:1. Solid grounds are deepened to 6.5:1 with their text. Stage and Photo take accents to 8.5:1, because
  beams and photos lie behind the words.
- **Measured, not assumed:** 4.5:1 for text, 3:1 for text of 60 px and up, over what is really behind it.
- Dots, waves and glows grow weaker under words. A highlight box stays clear of the neighbouring words.

## 4. Layout and pictures

- **Every card, top to bottom:** event logo → topic line → headline → line → body → foot (what scanning gets you, QR,
  CampBuddy × WPSimplified). On the wide sizes the words stand left and the body right.
- **Smallest face** 168 / 150 / 190 / 150 / 100 px, **smallest logo** 94 / 86 / 104 / 88 / 70 px (portrait, square, story,
  wide, link; `LEAST`). Below that the post gets another card; people are spread evenly, never 8 and 1.
- A spotlight talk wants a face 1.8× that for one speaker, 1.4× for two, 1.1× for more.
- **Faces:** crops favour the upper middle of a photo (`faceFocus`). Without a photo: initials on a brand colour. Two people never get the same face.
- **Photo boxes stay near square** (Dec 2026): nearly every photo the WordCamp sites give is square, and a tall box cut off a face that sits off centre. Every people card keeps at least 70% of a square photo's width and height (`studio-images.test.mjs`): Split's photo is at most 1.2× as tall as wide (1.4× on a story), Arch's doorway at most 1.25× and stands on its plaque or foot. A full-length photo still shows a small face; that is the photo, not the crop.
- **Artwork:** up to five pieces of the event's site, as photo, illustration or pattern (`SiteTheme::SLOTS`). Brand kit
  sets which part of each stays in view. Posts take them in turn.
- **Effects:** Glow, Dots, Waves, each on or off per item.

## 5. Reels and video

1080 × 1920, 30 fps, H.264 High at 10 Mbps, AAC 192 kbps 48 kHz stereo (`VIDEO`, `video.js`).

**Safe zone** (`SAFE`, `reels.js`): y 250 to 1606, x 84 to 996; from y 1000 down words end at x 900, left of Instagram's
buttons. The event's logo is at y 250, the brands' lockup ends at y 1600, the words live between y 400 and 1444.
The profile grid shows the middle 3:4 (y 240–1680), so a cover loses nothing.

**Frame 0 is the cover:** the hook's words, faces or picture and all logos are complete on it.

**The story:** hook → the reel's own topic → one date-and-venue slide → QR end card. A reel never shows another
reel's topic (owner, 24 Oct). Speakers and organizers come one by one, volunteers three at a time with their names
large beside their faces, sponsors two at a time.

**Pacing** (`PACE`, `BEATS`): every scene lasts whole beats of the music.

| Scene | At least | Longer when |
| --- | --- | --- |
| Hook | 4 beats | never past 3 s |
| A point, a person in a long list | 4 beats | 0.3 s a word + 0.72 s |
| Any other scene | 5 beats | the same |
| End card | 8 beats | the same |

Reels run 25 to 115 s. With more than 20 speakers (`TALKS_UP_TO`) their talk titles are left out, which keeps the
longest under Instagram's three minutes.

**Motion** (`MOTION`), after the WPSimplified reel guideline:

- Words come in within 0.4 s and then hold still. Only pictures, props and grounds keep moving.
- Pictures move slowly closer (2–3 %). **Something new happens at least every 3 s** (`eventsOf`): a cut, a word, a tick, a pin,
  or a step closer where a scene would stand still.
- A count runs up in 0.6 s and ends on the exact number.
- **Cuts:** hard, on the beat. The template's own cut (sweep, wave, iris, curtain, wipe, fade, slide) opens the topic and the
  date slide only. No white flash, no shake, no glitch.
- Pop goes 0.8 → 1.05 → 1 (`spring`).
- The last 0.2 s dissolve into the first frame, so the loop has no jump.
- The progress border runs round the frame, clockwise from the top left.

**End card:** CampBuddy at the top, one call for the topic, the QR (260–440 px), `campbuddy.club`, WPSimplified at the foot;
no event logo. The code holds still from its first second; a frame draws itself round it later.

**Templates:** Blueprint, Pulse, Daylight, Stage, Poster, Photo, Minimal. *Its own* takes them in turn down the list.

**Sound** (`audio.js`): everything is brought to **−14 LUFS with peaks under −2 dBTP** (`LOUD`), CampBuddy's music, an own track
and the Studio library alike; the volume slider goes down from there. CampBuddy's music has its own key, tempo, chords,
lead and groove per reel. It is played once as a 16-beat loop, so a long reel takes no longer. Drums come in after the
hook and drop for the end card.

**Where the WPSimplified reel guideline is not followed** (the owner's brief for this Studio says otherwise):
it wants no QR on the end card, an end card of 1.5–2.5 s, reels of 15–40 s, CampBuddy's own colours, and no
letter-by-letter typing. Here the QR end card, everyone in their own scene, the event's colours and *Type on* stay.

## 6. Data, QR, logos and captions

- **Every fact is the event's own** (`SocialKit::data`, `SocialFacts`): dates, venue, ticket price, counts. A post without
  enough data says less; it never invents.
- **QR:** `cardQr()` → `/q/{event}/{post}`, which redirects to the event with its UTM tags. 190 px or more on a 1080 canvas,
  dark on white, with its quiet zone.
- **Logos:** each goes on the ground it wants (`logoLook`, `logoGround`: white artwork on ink, dark or coloured on white). The
  brands' lockup gets a white plate when its ground is dark or stands out more than 1.5:1 from white.
- **WordPress and WordCamp are trademarks.** Never word or draw a card so that CampBuddy looks official.
- **Captions** (`social-captions.js`, `App\Support\SocialCaptions`; both share one test fixture):

| Network | Limit | Hashtags | Link |
| --- | --- | --- | --- |
| Instagram | 2,200 | 5 | points to the QR, links don't open |
| LinkedIn | 3,000, the hook in the first 140 | 5 | yes |
| X | 280, counted X's way | 3 | yes |

The hook comes first, then the event's facts a line each, the call, the tags. #hashtags, no @handles.

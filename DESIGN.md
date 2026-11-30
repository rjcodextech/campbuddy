---
name: "CampBuddy — Transit & Field Guide"
description: "Architectural daylight wayfinding design system for CampBuddy's WordCamp companion web app, PWA, and synchronized cross-platform token spine."
colors:
  signal-vermilion: "#e13b1e"
  vermilion-text: "#c22d13"
  vermilion-text-dark: "#99210c"
  burnt-ember: "#d94e1f"
  deep-ember: "#b42810"
  vermilion-tint: "#fde8df"
  transit-cobalt: "#1d4ed8"
  signal-ochre: "#d97706"
  midnight-hall: "#182235"
  stone-paper: "#f6f5f0"
  stone-wash: "#edeae0"
  surface-chalk: "#ffffff"
  warm-hairline: "#ddd8ca"
  carbon-ink: "#111827"
  graphite-muted: "#444a54"
  slate-meta: "#5c6370"
  emerald-ready: "#059669"
  emerald-text: "#047857"
  crimson-alert: "#dc2626"
  crimson-text: "#b91c1c"
typography:
  display:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "3.4rem"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  page-title:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  title:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Poppins', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "'Poppins', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.06em"
  mono:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  chip: "4px"
  input: "8px"
  row: "12px"
  card: "16px"
  sheet: "24px"
  stage: "28px"
  pill: "999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "20px"
  6: "24px"
  8: "32px"
  10: "40px"
  12: "48px"
  16: "64px"
components:
  button-primary:
    backgroundColor: "{colors.vermilion-text}"
    textColor: "{colors.surface-chalk}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  button-primary-hover:
    backgroundColor: "{colors.vermilion-text-dark}"
    textColor: "{colors.surface-chalk}"
  button-secondary:
    backgroundColor: "{colors.vermilion-tint}"
    textColor: "{colors.vermilion-text-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  button-outline:
    backgroundColor: "{colors.surface-chalk}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  card-surface:
    backgroundColor: "{colors.surface-chalk}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.card}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.surface-chalk}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.input}"
    padding: "10px 12px"
  chip-selected:
    backgroundColor: "{colors.signal-ochre}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  departure-stage:
    backgroundColor: "{colors.midnight-hall}"
    textColor: "{colors.surface-chalk}"
    rounded: "{rounded.card}"
    padding: "18px"
  page-head:
    textColor: "{colors.carbon-ink}"
    typography: "{typography.page-title}"
    padding: "12px 0 24px"
---

# Design System: CampBuddy — Transit & Field Guide

<!-- impeccable:design-map -->
Name: CampBuddy — Transit & Field Guide
Colors: primary: signal-vermilion #e13b1e; secondary: transit-cobalt #1d4ed8; tertiary: midnight-hall #182235; neutral: stone-paper #f6f5f0; primary: vermilion-text #c22d13 (+5 more in the sidecar)
Fonts: Baloo 2 (display, page-title, headline, title); Poppins (body, label); JetBrains Mono (mono)
Spacing: 1 4px, 2 8px, 3 12px, 4 16px, 5 20px, 6 24px, 8 32px, 10 40px, 12 48px, 16 64px
Radius: chip 4px, input 8px, row 12px, card 16px, sheet 24px, stage 28px, pill 999px
North Star: "The Transit & Field Guide"
Rules:
- The One-Signal Rule. Signal Vermilion (`#e13b1e` / `#c22d13`) marks primary actions and live alerts only; destructive actions always use Crimson (`#dc2626` / `#b91c1c`) so "Delete" never reads like "Save".
- The Event-Agnostic Chrome Rule. Individual WordCamp colors live only inside event logos and social exports, never in CampBuddy's navigation, buttons, or card surfaces.
- (+5 more)
Elevation:
- sm: 0 1px 2px rgba(17, 24, 39, 0.05), 0 1px 3px rgba(17, 24, 39, 0.04)
- md: 0 2px 4px -1px rgba(17, 24, 39, 0.05), 0 8px 20px -6px rgba(17, 24, 39, 0.10)
- lg: 0 4px 10px -2px rgba(17, 24, 39, 0.06), 0 16px 32px -12px rgba(17, 24, 39, 0.16)
- xl: 0 8px 16px -4px rgba(17, 24, 39, 0.08), 0 24px 48px -16px rgba(17, 24, 39, 0.22)
Don't:
- Don't add `backdrop-filter: blur(...)` glassmorphism or zero-offset colored neon halos to cards, headers, or nav bars.
- Don't place thick `border-left` accent bars on rounded containers—use full borders, semantic tints, and leading icons instead.
- Don't place decorative `.hero-kicker` or `.u-eyebrow` pills above headings, or use gradient text (`background-clip: text`).
- Don't use Signal Vermilion (`#e13b1e`) for destructive Delete buttons—always use Crimson (`#dc2626` / `#b91c1c`).
- Don't add Google Fonts links for self-hosted brand fonts (`Poppins`, `Baloo 2`, `JetBrains Mono`) or reintroduce V1 retired hex literals.
Map: resources/scss/layout/_page.scss
Map: resources/views/attendee/partials/footer.blade.php
Map: resources/views/components/attendee/page-head.blade.php
Map: resources/scss/abstracts/_variables.scss
Full: .impeccable/design-full.md (read a section when you need its detail)

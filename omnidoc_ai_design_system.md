---
name: "OmniDoc AI"
description: "An editorial light-mode glassmorphic design system for AI document comprehension and format conversion."
---

## Overview

OmniDoc AI pairs calm, editorial typography with tactile frosted-glass surfaces on a luminous off-white canvas. Designed for knowledge workers, analysts, and operations teams who process mixed PDF and Office documents daily, the system balances expressive italic serif accents with crisp geometric sans-serif controls and monospace metadata.

- **Style:** Editorial Glassmorphism — translucent white cards (`backdrop-blur`), thin indigo hairline borders, and soft drifting lavender and ice-blue ambient mesh gradients.
- **Polarity:** Light-first, high-key clarity.

## Colors

The palette anchors on an off-white canvas (`#F8F9FC`) illuminated by soft drifting lavender (`#E9D5FF`) and ice-blue (`#E0F2FE`) mesh gradients. Deep indigo (`#3525CD` / `#4F46E5`) drives primary actions and thin glass borders, while violet (`#712AE2`) and deep cerulean (`#004C76`) distinguish AI-native and conversion tools.

- **Canvas & Mesh:** Off-white `#F8F9FC` ground with `#E9D5FF` lavender and `#E0F2FE` ice-blue ambient gradients.
- **Primary & Borders:** Indigo `#3525CD` for high-contrast actions and `#C7D2FE` / `#C7C4D8` for crisp 1px glass borders.
- **Semantic & Format Accents:** Distinct accessible tones for PDF, DOCX, XLSX, and PPTX format pills and status indicators.

```yaml
colors:
  off-white: "#F8F9FC"
  soft-lavender: "#E9D5FF"
  ice-blue: "#E0F2FE"
  indigo-border: "#C7D2FE"
  indigo-accent: "#4F46E5"
  light:
    primary: "#3525CD"
    on-primary: "#FFFFFF"
    primary-container: "#4F46E5"
    on-primary-container: "#DAD7FF"
    secondary: "#712AE2"
    on-secondary: "#FFFFFF"
    secondary-container: "#8A4CFC"
    on-secondary-container: "#FFFBFF"
    tertiary: "#004C76"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#00659A"
    on-tertiary-container: "#BEDFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8F9FC"
    on-background: "#1B1B24"
    surface: "#F8F9FC"
    surface-dim: "#DCD8E5"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F5F2FF"
    surface-container: "#F0ECF9"
    surface-container-high: "#EAE6F4"
    surface-container-highest: "#E4E1EE"
    on-surface: "#1B1B24"
    surface-variant: "#E3E0F4"
    on-surface-variant: "#464555"
    outline: "#777587"
    outline-variant: "#C7C4D8"
    inverse-surface: "#302F39"
    inverse-on-surface: "#F3EFFC"
    inverse-primary: "#C3C0FF"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

Editorial contrast pairing: **Faustina** (Scotch serif, with italic weight for expressive editorial accents in the hero and section callouts) for display and headlines, **Alata** (geometric sans-serif) for UI controls, card copy, and navigation, and **Spline Sans Mono** for `⌘K` shortcuts, format tags (`PDF`, `DOCX`, `XLSX`, `PPTX`), and file metrics.

```yaml
typography:
  display-lg:
    fontFamily: "Faustina"
    fontSize: 56px
    fontWeight: 500
    lineHeight: 62px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Faustina"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Faustina"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Alata"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Alata"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Alata"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Alata"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Alata"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
```

## Layout & Spacing

A **Fixed-Max-Width Grid** (`1280px` max container) with a 12-column asymmetric Bento Grid on desktop that collapses gracefully to 2 columns on tablet and 1 column on mobile. A strict 4px/8px spacing scale governs internal card padding (`24px` for large cards, `20px` for medium, `16px` for compact) and grid gutters (`20px`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 20px
  gutter-xl: 24px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Depth is achieved through **Frosted Glassmorphism** and **Thin Indigo Borders** rather than heavy drop shadows. Floating navigation and Bento cards use translucent white surfaces (`bg-white/75` with `backdrop-blur-md`), `1px` borders in `indigo-border` (`#C7D2FE`), and whisper-soft ambient indigo-tinted shadows.

## Shapes

Generous, approachable curvature across glass cards (`20px`–`24px`), nested preview panels (`12px`), and pill-shaped floating format badges and `⌘K` search inputs (`9999px`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp and weightless. Glass cards lift subtly on hover (`translateY(-2px)`) with border tint intensification over `150ms`, while ambient mesh gradients drift imperceptibly. Respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, precise, editorial, and capable. Avoid hype or exclamation marks.
- **Capitalisation:** Title Case for tool names (`AI Summarizer`, `Watermark Remover`), sentence case for descriptions and status messages.
- **Action labels:** Verb-first outcomes (`Summarize PDF`, `Remove Watermark`, `Convert File`, `Translate Now`).
- **Numbers & units:** `tabular-nums` for page counts, compression ratios, and file sizes (`14.2 MB → 2.1 MB`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

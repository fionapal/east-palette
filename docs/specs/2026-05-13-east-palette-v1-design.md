---
type: draft
status: review
domain: engineering
created: 2026-05-13
updated: 2026-05-13
---

# East Palette V1 — Design Spec

## 1. Overview

### Purpose

A personal tool that generates harmonious color palettes from a curated library of East Asian traditional colors. The user selects any color — via photo matching or browsing — and the app applies color theory rules to produce 12 palette variations organized by size (2-color, 3-color, 4-color, 5+ color). Each palette receives an emotion tag.

East Palette shares its core photo/color-matching engine with Wada Wear but operates on a different dataset and generates combinations algorithmically rather than from a pre-curated book.

### User

Fiona. Single user. Personal use. No accounts, no sharing.

### Constraints

- iPhone Safari PWA, added to Home Screen
- Zero server, zero build tools, zero external API dependencies at runtime
- Pure HTML + CSS + JavaScript
- Offline via Service Worker
- Shares `color-engine.js` with Wada Wear (photo extraction, Delta-E matching)
- New files: `harmony-engine.js` (palette generation + emotion labeling), `data.js` (East Asian colors), frontend

---

## 2. Data Model

### 2.1 Primary Dataset

Two sources merged into one East Asian color library:

**Nippon Colors** (lcat/nippon-colors, 250 colors):
```json
{ "id": "176", "name": "MIZU", "cname": "水", "color": "81C7D4" }
```
- Romanized Japanese name (used as English display name), kanji name (shared with Chinese characters), hex (no `#` prefix)

**Chinese Traditional Colors** (zerosoul/chinese-colors, 384 colors):
```json
{ "name": "苍色", "pinyin": "cāng sè", "hex": "#6a8275" }
```
- Chinese name, pinyin, hex

**Merging:** concatenate both arrays. Deduplicate by normalized hex. Estimated total: ~600 unique colors.

**Enrichment:** color-names (meodai/color-names) used as supplementary — for any merged color, if a match exists in color-names, adopt its `luminance` value and English name. Otherwise compute luminance from hex via chroma.js.

### 2.2 Harmonized Data Structure

All colors normalized to a uniform schema before embedding:

```json
{
  "nameEn": "Mizu",
  "nameZh": "水",
  "hex": "#81c7d4",
  "family": "Blue",
  "luminance": 175.2,
  "source": "nippon"
}
```

English is the primary display name. Chinese provides cultural context. Romanization is available for search but not displayed in the UI.

Families: Red, Orange, Yellow, Green, Blue, Purple, Neutral (7 families, classified by hue + saturation threshold, same algorithm as Wada Wear's data.js).

### 2.3 localStorage Schema

Key: `east_palette_colors`

```json
[
  { "datasetName": "水", "hex": "#81c7d4", "addedAt": "2026-05-13" }
]
```

Identical structure to Wada Wear. No image data, no custom colors.

---

## 3. Architecture

### 3.1 File Structure

```
east-palette/
  index.html              Entry point. PWA-able.
  app.css                 All styles. Impeccable-compliant. Mobile-first.
  app.js                  UI flow controller. DOM, events, localStorage.
  harmony-engine.js       Palette generation rules + emotion labeling.
  color-engine.js         Shared core. Photo extraction, Delta-E matching.
                          (Identical to Wada Wear's version.)
  data.js                 Embedded East Asian color dataset + indices.
  sw.js                   Service Worker. Cache-first.
  manifest.json           PWA config.
  icons/                  PWA icons (192px, 512px).
```

### 3.2 Module Boundaries

| Module | Responsibility | Depends On | Exposes |
|--------|---------------|------------|---------|
| `data.js` | Static dataset, family index, color lookup | Nothing | `COLORS`, `getColorsByFamily(f)`, `getColorByName(n)`, `getColorByHex(h)` |
| `color-engine.js` | Photo extraction, Delta-E matching | chroma.js, `data.js` | `extractDominantColor()`, `extractColorAtPoint()`, `findClosestColors()` |
| `harmony-engine.js` | Palette generation (12 methods), emotion tagging | `data.js`, chroma.js | `generatePalettes(colorObj)`, `tagEmotion(palette)` |
| `app.js` | UI flow, event binding, localStorage | All engine modules | None (entry point) |
| `app.css` | Visual presentation | Nothing | None |
| `sw.js` | Offline caching | Nothing | None |

### 3.3 Relationship to Wada Wear

East Palette copies `color-engine.js` from Wada Wear's codebase. The file is identical — same functions, same API surface. This is intentional: if the engine improves, both apps benefit. No shared runtime dependency; each app bundles its own copy.

All other files are East Palette-specific. Different data, different UI, different harmony logic.

---

## 4. Interaction Flow

### 4.1 Entry Points

```
Home Screen
  ├── [Photo Match] → Section 4.2
  ├── [Browse Colors] → Section 4.3
  └── [My Colors] → Section 4.4
```

### 4.2 Photo Match Flow

Same core loop as Wada Wear, different endpoint:

```
1. User taps "Photo Match"
2. Select photo from camera roll
3. Auto-detect dominant color → swatch displayed
4. Drag pin to manually select a different point
5. 2–3 closest East Asian colors shown as candidates
   → Each: swatch + English name + Chinese name + hex + ΔE distance
6. User taps to confirm
7. Confirmed color saved to localStorage
8. Harmony palette view loads (Section 4.5)
```

### 4.3 Browse Colors Flow

```
1. User taps "Browse Colors"
2. Color family tabs: Red | Orange | Yellow | Green | Blue | Purple | Neutral
3. Default: Red selected
4. Grid of color swatches: swatch + primary name
5. User taps a swatch → harmony palette view (Section 4.5)
```

### 4.4 My Colors Flow

```
1. User taps "My Colors"
2. Grid of saved colors: swatch + name + date
3. Empty state: "No colors saved yet."
4. Tap a swatch → harmony palette view (Section 4.5)
5. Long-press or × button to remove
```

### 4.5 Harmony Palette View

This is where East Palette differs fundamentally from Wada Wear.

```
Header: selected color name (multi-lingual) + large swatch + hex

Section: Emotion tags
  → If the user selects an emotion, filter palettes to only those matching.
  → Default: Show All.

Sections: 4 groups, each labeled with color count:
  ┌─ 2-Color Palettes (3) ─┐
  │ Complementary           │
  │ Analogous Pair          │
  │ Temperature Match       │
  └─────────────────────────┘

  ┌─ 3-Color Palettes (3) ─┐
  │ Split-Complementary     │
  │ Triadic                 │
  │ Main + 2 Variations     │
  └─────────────────────────┘

  ┌─ 4-Color Palettes (3) ─┐
  │ Tetradic                │
  │ Square                  │
  │ Main + 3 Supporting     │
  └─────────────────────────┘

  ┌─ 5+ Color Palettes (3) ─┐
  │ Analogous Range          │
  │ Starmer 8-Color Formula  │
  │ Cross-Temperature Blend  │
  └──────────────────────────┘

Each palette card:
  → Row of color swatches with names
  → Method label (e.g., "Complementary")
  → Emotion tag badge (e.g., "calm")
  → Colors owned by user are visually marked
  → Tapping a swatch navigates to THAT color's harmony view

Navigation: back button returns to previous view
```

---

## 5. Harmony Engine (harmony-engine.js)

### 5.1 Core Principle

All generated colors are pulled from the East Asian dataset, not calculated mathematically. The harmony rule determines the **target hue direction**; the engine finds the **closest matching curated color** in the dataset.

Given a source color with HUE = H:
- "Complementary" → target H+180°, find nearest dataset color
- "Analogous" → target H±30°, find nearest dataset colors
- etc.

This preserves cultural curation: the color you get is always a real East Asian traditional color, not a mathematically interpolated hex value.

### 5.2 The 12 Methods

#### 2-Color (3 methods)

| Method | Rule | Algorithm |
|--------|------|-----------|
| Complementary | Color wheel opposite | Target: H+180°. Find nearest dataset color. |
| Analogous Pair | Adjacent on wheel | Target: H+30°. Find nearest dataset color. |
| Temperature Match | Same warmth zone | Compute warm/cool via Ou-Woodcock-Wright. Search same-temperature colors. Return best contrast match within zone. |

#### 3-Color (3 methods)

| Method | Rule | Algorithm |
|--------|------|-----------|
| Split-Complementary | Base + two flanking complement | Target: H+150°, H+210°. Find 2 nearest dataset colors. |
| Triadic | 120° even spacing | Target: H+120°, H+240°. Find 2 nearest dataset colors. |
| Main + 2 Variations | Tint/shade/tone of base | Given hex, generate tint (+30L) and shade (-30L). Find nearest dataset colors. |

#### 4-Color (3 methods)

| Method | Rule | Algorithm |
|--------|------|-----------|
| Tetradic | Two complementary pairs (rectangle) | Targets: H+60°, H+180°, H+240°. Find 3 nearest dataset colors. 60°–120°–60°–120° spacing. |
| Square | Four evenly spaced at 90° | Targets: H+90°, H+180°, H+270°. Find 3 nearest dataset colors. |
| Main + 3 Supporting | Starmer-inspired | 1 tint + 1 shade + 1 low-saturation analogous. Find 3 nearest dataset colors. |

#### 5+ Color (3 methods)

| Method | Rule | Algorithm |
|--------|------|-----------|
| Analogous Range | Sequential hues | H−60°, H−30°, H, H+30°, H+60°. Find nearest dataset colors (min 5). Deduplicate. |
| Starmer 8-Color | 1 main + 4 variants + 3 supporting | Main + tint + shade + 2 saturation variants + 3 cross-family supporting. Total 8. Find nearest dataset colors. |
| Cross-Temperature Blend | Warm/cool fusion | Base warm zone: 3 analogous warm colors. Base cool zone: 2 cool analogs. Merge. Label: "warm-cool blend". |

### 5.3 Emotion Tagging

Three dimensions computed per palette:

```
temp = mean(Ou-Woodcock-Wright(hex)) across all colors
contrast = max(luminance) / min(luminance) across all colors
sat = mean(chroma(hex).get('hsl.s')) across all colors
```

Mapping:

| Tag | Temperature | Contrast | Saturation |
|-----|-------------|----------|------------|
| calm | temp ≤ 0 | contrast < 2.0 | sat < 0.3 |
| fresh | temp ≤ 0 | 2.0 ≤ contrast < 4.0 | 0.3 ≤ sat < 0.6 |
| elegant | |temp| < 0.3 | contrast < 2.5 | sat < 0.4 |
| bold | temp > 0 | contrast ≥ 3.0 | sat ≥ 0.5 |
| intimate | temp > 0 | contrast < 3.0 | 0.2 ≤ sat < 0.6 |
| dramatic | any | contrast ≥ 5.0 | any |

Rules evaluated in order. First match wins. If no match: default to "elegant."

### 5.4 Ou-Woodcock-Wright Temperature Formula

Copied from Google Material Color Utilities (Apache 2.0):

```javascript
function colorTemperature(hex) {
  var c = chroma(hex);
  var h = c.get('lch.h');  // hue in degrees (0–360)
  var chromaVal = c.get('lch.c');
  // Ou, Woodcock & Wright (2015), Chapter 19, Handbook of Color Psychology
  return -0.5 + 0.02 * Math.pow(chromaVal, 1.07) *
         Math.cos((h - 50) * Math.PI / 180);
}
// Returns: negative = cool, positive = warm
```

---

## 6. PWA Configuration

### 6.1 manifest.json

```json
{
  "name": "East Palette",
  "short_name": "East Palette",
  "description": "East Asian traditional color harmony",
  "start_url": "./",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#faf7f2",
  "theme_color": "#faf7f2",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

### 6.2 Service Worker

Cache-first. Pre-caches: HTML, CSS, JS, data, icons, chroma.js CDN. Identical strategy to Wada Wear sw.js.

### 6.3 No Authentication

No PIN, no login, no gate. Open and use immediately. East Palette is a reference tool, not a private wardrobe — color browsing should be frictionless.

---

## 7. Design System (Impeccable — Advanced)

### 7.1 Register

**Product.** Tool-first, but this is a cultural artifact as much as a utility. The UI must feel like a well-designed museum catalog — quiet, confident, letting the colors speak. Nothing shouts. Nothing trends.

### 7.2 Scene

"A woman in morning light, standing at her closet, phone in hand. She's not choosing paint — she's choosing what to wear. The colors on screen must feel like silk, mineral pigment, rice paper. Not digital. Not Western. East Asian material culture translated into pixels with restraint."

Forces: light mode only. Warm paper-like background. No clinical white. Reference: washi paper, Chinese scroll margins, museum exhibition design.

### 7.3 Color Strategy

**Restrained.** The UI is a gallery wall. The East Asian colors are the artwork. The strategy is *absence* — remove everything that competes with the swatches.

- Background: `oklch(0.97 0.005 85)` — warm paper, not white
- Surface: `oklch(0.94 0.004 85)` — subtle elevation, barely perceptible
- Text primary: `oklch(0.20 0.004 85)` — near-black, warm-tinted
- Text secondary: `oklch(0.48 0.003 85)` — recedes appropriately
- Text tertiary: `oklch(0.60 0.003 85)` — for Chinese sub-names, metadata
- Divider: `oklch(0.88 0.004 85)` — faint, 1px, used sparingly
- **No accent color.** The dataset colors ARE the accent. Every UI element is a neutral supporting actor.

### 7.4 Typography

English primary, Chinese secondary. No Japanese. Latin readability first; Chinese gracefully supported as cultural context.

**Hierarchy rules:**
- **Color names (English)** — serif, 16–20px, 400 weight. The star of every swatch. Never truncated. Never muted.
- **Color names (Chinese)** — sans-serif, 12–13px, 300 weight, tertiary color. Smaller, lighter, subordinate. Provides cultural context without competing.
- **Method labels** ("Complementary", "Analogous Range") — sans-serif, 11px, 500 weight, uppercase, 0.06em letter-spacing. Functional signage.
- **Emotion tags** — sans-serif, 11px, 400 weight, pill-shaped badge with 1px border. Scannable keywords.
- **Body / UI text** — SF Pro Text via -apple-system. The most readable sans on iOS. No custom body fonts.
- **App title / section headings** — serif, 400 weight. Editorial, not decorative.

```css
/* Headings — refined Latin serif, Chinese fallback */
h1, h2, h3 {
  font-family: "Iowan Old Style", "Georgia", "Times New Roman",
               "PingFang SC", "Noto Serif CJK SC", serif;
  font-weight: 400;
}

/* Body / UI — native iOS sans */
body, button, input, select, label, .ui-text {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text",
               "Helvetica Neue", "PingFang SC", sans-serif;
}

/* English color name — the star */
.color-name-en {
  font-family: "Iowan Old Style", "Georgia", "Times New Roman", serif;
  font-size: 16px;
  font-weight: 400;
  color: oklch(0.20 0.004 85);
  line-height: 1.3;
}

/* Chinese color name — supporting, subordinate */
.color-name-zh {
  font-family: "PingFang SC", "Noto Sans CJK SC", -apple-system, sans-serif;
  font-size: 12px;
  font-weight: 300;
  color: oklch(0.60 0.003 85);
  line-height: 1.3;
}
```

Scale: 11/12/13/16/20/28/40. Ratio ≥ 1.23 between steps. No size used only once — every size appears in at least two elements.

### 7.5 Layout Principles

**Swatch-first.** Color blocks are the largest visual elements on any screen. Text wraps around them, never the reverse. The eye lands on color first, reads second.

**Generous negative space.** Palettes are separated by 24–32px breathing room. Within a palette, swatches sit at 8–12px apart. The rhythm is: tight within a group, loose between groups.

**No cards.** Swatches are direct children of the view, not wrapped in card containers. The only "card-like" element is the palette group header — a thin rule line + label, nothing more.

**One column.** Palette swatches scroll vertically in a single column on mobile. No grids of palettes. Each combination gets full-width attention.

**Family tabs scroll horizontally.** Color family pills in a single scrollable row, no wrapping. iOS native scroll physics.

### 7.6 Motion

- Swatch tap: `transform: scale(0.96)` over 120ms, ease-out-quart
- View transitions: `opacity` crossfade, 180ms
- Family tab indicator: `transform: translateX()` on the active pill, 200ms ease-out
- Emotion tag filter: instant switch (no animation — it's a toggle, not a transition)
- Pin drag on photo: 1:1 tracking, no animation, no lag

No bounce. No spring. No elastic. No staggered reveals. Motion is functional punctuation, not entertainment.

### 7.7 Embellishment (One Deliberate Touch)

The harmony view header features the selected color as a **full-bleed wash** spanning the top 40% of the screen. The color name is reversed out in white/light text if the color is dark, or in near-black if light. Below the wash, palettes begin. This is the only dramatic visual gesture in the app — a single, confident statement per color.

### 7.8 Absolute Bans

All standard Impeccable bans apply. Additionally:
- No chinoiserie motifs, no "Asian" clip art, no decorative kanji
- No red-and-gold color scheme for the UI itself
- No faux-brushstroke textures or "rice paper" CSS backgrounds — the paper feel comes from color temperature, not texture simulation
- No `<hr>` elements thicker than 1px

### 7.9 AI Slop Test

First-order: "East Asian colors" → "red and gold, chinoiserie clip art"? No. Reference: museum catalog, editorial design, washi paper.

Second-order: "Color tool not dark-mode" → "rainbow playful, Duolingo-bright"? No. Restrained, academic, reference-book dignity.

Third-order (cultural): "East Asian" → "Orientalist pastiche"? No. The colors are the culture. The UI is a silent gallery attendant in a grey suit.

---

## 8. V1 Scope

### Included

- Photo import + auto dominant color + manual pin
- Top-3 closest East Asian dataset color matching with ΔE display
- Browse all ~600 colors by 7 families
- 12 harmony generation methods across 4 size groups
- 6 emotion tags with filtering
- Save confirmed colors to "My Colors"
- Mark owned colors within palette view
- Recursive palette navigation (tap any swatch → its harmonies)
- English primary + Chinese secondary color name display
- No PIN — open and use immediately

### Explicitly Excluded (V2+)

- Live camera preview
- Cross-referencing palettes with owned wardrobe colors
- Custom harmony rule editor
- Export/share palettes
- Dark mode
- Multi-language UI (names are multilingual; UI is English)

---

## 9. Future Iteration

- V2: Live camera, wardrobe cross-matching, user-defined harmony rules
- V3: Korean traditional colors (Obangsaek + extended), Southeast Asian color traditions
- V4: AI-suggested palettes based on mood/goal prompts

---

## Related

- [Wada Wear spec](../color-wardrobe/docs/specs/2026-05-13-color-wardrobe-v1-design.md)
- [Nippon Colors dataset](https://github.com/lcat/nippon-colors)
- [Chinese Traditional Colors](https://github.com/zerosoul/chinese-colors)
- [color-names](https://github.com/meodai/color-names)
- [Google Material Color Utilities](https://github.com/material-foundation/material-color-utilities)
- Starmer, *The Color Scheme Bible* (2005)
- Adams, *The Designer's Dictionary of Color* (2017)

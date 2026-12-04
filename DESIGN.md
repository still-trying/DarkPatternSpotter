# DESIGN: DarkPatternSpotter

> **How to use this file:** This locks in the visual identity so every screen and overlay looks like it belongs to one product. Use the tokens below. Do not invent colours, sizes or fonts.

---

## 1. Design idea

**"Marker on a margin note."** The product *annotates* a page the way a careful reader would: a clear highlighter-style mark, a small flag, and a short plain-language note. It should feel **calm, precise and on the user's side**. It is not alarmist, not a security-scanner red-alert, and not decorative.

Principles:
1. **One memorable thing:** the in-page mark (dashed outline + shaped badge). Everything else stays quiet.
2. **Never rely on colour alone:** severity is encoded by colour **and** badge shape **and** text.
3. **Respect the host page:** the overlay never shifts layout and never restyles page elements.
4. **Plain words:** sentence case, active voice, no jargon, no drama.
5. **Readable by default:** a typeface designed for legibility; generous size and spacing.

## 2. Colour tokens

Named after what they do. Contrast must stay at WCAG AA (≥ 4.5:1 for body text, ≥ 3:1 for large text and UI outlines). Verify new combinations with a contrast checker before use.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ink` | `#10273F` | `#E6EDF5` | Primary text, header |
| `--paper` | `#FBFCFE` | `#0F1B2A` | Popup background |
| `--mist` | `#EDF1F6` | `#172638` | Secondary surfaces, hover rows |
| `--rule` | `#D3DBE6` | `#2B3D52` | Hairline dividers, borders |
| `--lens` | `#0A6C8C` | `#4FB3D1` | Primary actions, links, focus ring |
| `--flag` | `#C8102E` | `#FF6B7A` | **High** severity |
| `--amber` | `#B45309` | `#F2A900` | **Medium** severity |
| `--plum` | `#7A3E9D` | `#C79BE0` | **Low** severity |
| `--clear` | `#1B7F5C` | `#4CC59A` | "Nothing spotted" state |
| `--tint-alpha` | `1A` (10%) | `26` (15%) | Hex alpha suffix for highlight fills (e.g. `#C8102E1A`) |

Rules: no gradients; no drop-shadow stacks; text is always `--ink` on `--paper`/`--mist`. Severity colours are used for the mark, badge and the left edge of a finding row. Do not use them for body text on large areas.

## 3. Typography

- **Popup:** **Atkinson Hyperlegible** (Regular 400, Bold 700, plus Italic). It was designed by the Braille Institute for low-vision readers, which fits a tool meant to help real people. It is licensed under the SIL Open Font License; download it from its official source and keep its licence text in `public/fonts/`.
- **Fallback stack:** `"Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- **In-page tooltips (overlay):** `system-ui, sans-serif` only, so we never load extra fonts into someone else's page.
- One family, two weights. No monospace, no all-caps labels, no letter-spacing tricks.

| Role | Size / line-height | Weight |
|---|---|---|
| Verdict line (popup headline) | 20 / 26 px | 700 |
| Finding title | 15 / 20 px | 700 |
| Body, explanation | 14 / 20 px | 400 |
| Evidence quote | 13 / 18 px | 400 italic |
| Meta text | 12 / 16 px | 400 |

Keep line length under ~60 characters; the popup width handles this.

## 4. Spacing, shape, motion

- **Spacing scale (px):** 4, 8, 12, 16, 24, 32. Popup outer padding 16.
- **Radius by role:** overlay boxes 4; finding rows 6 (hover state only); popup buttons 8; score pill 999. Radii differ by role, not one value everywhere.
- **Borders:** 1 px `--rule` hairlines separate finding rows. Do not wrap rows in boxed cards.
- **Focus ring:** 2 px solid `--lens`, 2 px offset, always visible on keyboard focus.
- **Motion:** only in response to the user's action:
  - Tooltip fade-in: 120 ms.
  - "Pulse" of a finding's outline after the user clicks it in the popup: one 700 ms pulse, once.
  - No entrance animations, no hover transitions on rows, no looping animation.
  - Under `prefers-reduced-motion: reduce`: disable both (show instantly; replace the pulse with a solid 2 s outline).

## 5. Popup layout (360 px wide, height fits content, max 560 px, scrolls inside the list)

```
┌──────────────────────────────────────────┐
│ [logo] DarkPatternSpotter        [ ⏻ on ]│   header: ink text, rule below
├──────────────────────────────────────────┤
│ 3 possible tricks on this page           │   verdict line (20/26, bold)
│ (Medium risk)   example.test/checkout    │   risk pill + origin (12 px meta)
├──────────────────────────────────────────┤
│ ▲ │ Possible false urgency               │   finding row: 3 px left edge in
│   │ "Only 2 left in stock"               │   severity colour + shape glyph
│   │ Claims very limited stock. …         │   explanation (14 px)
│   │ Resembles: False urgency             │   category (12 px meta)
├──────────────────────────────────────────┤
│ ◆ │ Possible pre-ticked add-on …         │
├──────────────────────────────────────────┤
│ [Show highlights ✓]  [Pause on this site]│   toggles (footer)
│ [Copy report]                    Settings│
│ Everything runs on your device.          │   privacy line (12 px meta)
└──────────────────────────────────────────┘
```

Alignment: everything left-aligned; the risk pill and buttons align to the left edge of their group; no centred body text except the empty state.

## 6. Severity encoding (all three channels, always)

| Severity | Colour token | Badge shape | Glyph | Text label |
|---|---|---|---|---|
| High | `--flag` | triangle | ▲ | "High" |
| Medium | `--amber` | diamond | ◆ | "Medium" |
| Low | `--plum` | circle | ● | "Low" |

## 7. In-page overlay spec (the signature element)

- Host: `#dps-overlay-host`, `position: fixed; inset: 0; z-index: 2147483647; pointer-events: none`, closed Shadow DOM.
- **Mark:** 2 px **dashed** outline in the severity colour, 4 px radius, drawn 3 px outside the element, with a 10% tint fill (`color + 1A`).
- **Badge:** 22 px, top-left corner of the mark, offset (-12, -12) px, shape and glyph per §6, white glyph on the severity colour. This is the only interactive part (`pointer-events: auto`); it is a `<button>` with an `aria-label` containing title and explanation.
- **Tooltip:** appears on badge hover and focus; 260 px max width; background `#10273F`, text `#FFFFFF`, 8×10 px padding, 6 px radius; title in bold, explanation below; closes on blur/mouse-out and on `Esc`.
- The overlay must never intercept clicks on the page outside the badge.

## 8. Components (build in `src/popup/components/`)

| Component | Notes |
|---|---|
| `Header` | Logo, name, master on/off switch |
| `Verdict` | Headline sentence, risk pill, origin text |
| `RiskPill` | Text + colour: none = `--clear`, low = `--plum`, medium = `--amber`, high = `--flag`. Always include the word |
| `FindingRow` | Left edge (3 px, severity colour) + shape glyph, title, evidence quote, explanation, category. Whole row is a button that sends `FOCUS_FINDING` |
| `Toggle` | Native `<input type="checkbox" role="switch">` with a visible label |
| `Button` | Two variants only: primary (`--lens` fill, `--paper` text) and quiet (text + 1 px `--rule` border) |
| `EmptyState` | Left-aligned message (see §9); no illustration needed |

## 9. Copy deck

Voice: plain, calm, specific. Sentence case. Active voice. No exclamation marks.

| Place | Text |
|---|---|
| Verdict (0 findings) | "No tricks spotted on this page" |
| Verdict (1 finding) | "1 possible trick on this page" |
| Verdict (n findings) | "{n} possible tricks on this page" |
| Empty-state detail | "That doesn't prove the page is clean. Some tricks are only visible across several pages." |
| Paused | "Paused on this site. Turn it back on any time." |
| Resume button | "Resume on this site" |
| Pause button | "Pause on this site" |
| Copy report | "Copy report" → after click: "Report copied" |
| Privacy line | "Everything runs on your device. Nothing is sent anywhere." |
| Restricted page | "Chrome doesn't allow extensions to run on this page." |
| Not scanned yet | "Scanning this page. Reload it if nothing appears." |
| False urgency title | "Possible false urgency" |
| Pre-ticked title | "Possible pre-ticked add-on" |
| Confirmshaming title | "Possible guilt-tripping wording" |
| Asymmetry title | "Possible lopsided choice" |
| Timer title | "Possible resetting timer" |

Never use: "illegal", "scam", "violation", "warning!", "danger".

## 10. Guideline category labels (shown as "Resembles: …")

Take the wording from the official guideline text (Annexure 1). Short labels: **False urgency**, **Basket sneaking**, **Confirm shaming**, **Interface interference**, **Trick question**. Mapping: pre-ticked add-ons → Basket sneaking; lopsided buttons → Interface interference; resetting timers → False urgency.

## 11. Tokens as CSS (`src/popup/tokens.css`)

```css
:root {
  --ink: #10273f;  --paper: #fbfcfe;  --mist: #edf1f6;  --rule: #d3dbe6;
  --lens: #0a6c8c; --flag: #c8102e;   --amber: #b45309; --plum: #7a3e9d; --clear: #1b7f5c;
  --font: "Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px;
}
@media (prefers-color-scheme: dark) {
  :root {
    --ink: #e6edf5;  --paper: #0f1b2a;  --mist: #172638;  --rule: #2b3d52;
    --lens: #4fb3d1; --flag: #ff6b7a;   --amber: #f2a900; --plum: #c79be0; --clear: #4cc59a;
  }
}
@font-face {
  font-family: "Atkinson Hyperlegible";
  src: url("fonts/AtkinsonHyperlegible-Regular.woff2") format("woff2");
  font-weight: 400; font-style: normal; font-display: swap;
}
@font-face {
  font-family: "Atkinson Hyperlegible";
  src: url("fonts/AtkinsonHyperlegible-Bold.woff2") format("woff2");
  font-weight: 700; font-style: normal; font-display: swap;
}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
```

If you cannot get the `.woff2` files, the fallback stack keeps the popup fully usable. Note: `url("fonts/…")` resolves relative to the built CSS in `dist/`, so keep the font files in `public/fonts/`.

## 12. Accessibility checklist

- [ ] Everything reachable and operable by keyboard (Tab order follows reading order)
- [ ] Visible focus ring on all controls
- [ ] Severity not conveyed by colour alone (shape, glyph and text)
- [ ] Contrast meets AA in light and dark themes (verify with a checker)
- [ ] Badge `aria-label` reads the full finding; tooltip has `role="tooltip"`
- [ ] Touch/click targets at least 24×24 px (badge is 22 px visible with a 2 px transparent hit padding)
- [ ] `prefers-reduced-motion` respected

## 13. Logo and icon

Concept: a **lens** (circle) with a small **flag** notch, in `--ink` and `--lens`. Keep it simple enough to read at 16 px.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="DarkPatternSpotter">
  <circle cx="54" cy="54" r="34" fill="none" stroke="#10273F" stroke-width="12"/>
  <path d="M84 84 L116 116" stroke="#10273F" stroke-width="14" stroke-linecap="round"/>
  <path d="M44 38 V72" stroke="#0A6C8C" stroke-width="8" stroke-linecap="round"/>
  <path d="M44 38 H70 L62 48 L70 58 H44 Z" fill="#0A6C8C"/>
</svg>
```

Export PNGs at 16, 48 and 128 px (Inkscape, Figma, or any SVG-to-PNG tool) into `public/icons/` as `icon16.png`, `icon48.png`, `icon128.png`.

## 14. Do and don't

| Do | Don't |
|---|---|
| Use dashed outlines + shaped badges for marks | Use red for everything |
| Write "Possible …" | Declare a site guilty |
| Keep rows as hairline-divided list items | Wrap every finding in a rounded, shadowed card |
| Keep motion tied to a click | Add entrance animations or looping effects |
| Use the bundled font in the popup | Load fonts from the network |

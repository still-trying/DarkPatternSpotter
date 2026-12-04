# ARCHITECTURE: DarkPatternSpotter

> **How to use this file:** This explains *how* the system is built: stack, folders, data flow, storage, and message contracts. When code and this file disagree, fix whichever is wrong and note it in `MEMORY.md`.

---

## 1. Architecture at a glance

DarkPatternSpotter is a **client-only Manifest V3 Chrome extension**. There is no server, no database, no user accounts and no API. That is a deliberate privacy decision (see §12).

```
 ┌──────────────────────────── Web page (any http/https tab) ─────────────────────────────┐
 │                                                                                        │
 │   content script (src/content)                                                         │
 │   ┌──────────────┐   ┌──────────────────────┐   ┌───────────────────────────┐          │
 │   │ observer.ts  │──▶│ detectors/*  (pure)  │──▶│ highlighter.ts            │          │
 │   │ (debounced   │   │  falseUrgency        │   │ Shadow DOM overlay,       │          │
 │   │  rescans)    │   │  preChecked          │   │ outlines + badges + tips  │          │
 │   └──────────────┘   │  confirmshaming ◀─── ml/classifier.ts + model.json    │          │
 │                      │  buttonAsymmetry     │                                          │
 │                      │  timerReset ◀─── timerStore (chrome.storage.local)              │
 │                      └──────────┬───────────┘                                          │
 └─────────────────────────────────┼──────────────────────────────────────────────────────┘
                                   │ chrome.runtime.sendMessage  SCAN_RESULT
                                   ▼
        background service worker (src/background)  ── writes ──▶ chrome.storage.session  tab:<id>
        sets toolbar badge, clears state on navigation/close               ▲
                                                                           │ reads + onChanged
                                                popup (React, src/popup) ──┘
                                                   │  chrome.tabs.sendMessage
                                                   └──▶ content script: RESCAN / FOCUS_FINDING / SET_HIGHLIGHTS
```

Offline (developer-only) tooling:

```
ml/train.py  ──▶ src/ml/model.json + tests/fixtures/parity_cases.json
eval/run_eval.py ── Playwright (headless Chromium) loads saved pages + dist-eval/eval-bundle.js ──▶ precision/recall table
```

## 2. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript 5 (strict) | Safety in DOM-heavy code; reviewers expect it |
| Extension platform | Chrome Manifest V3 | Current standard; forbids remote code (supports our privacy story) |
| Bundler | **esbuild** via a small `build.mjs` | Fast, no plugin churn; produces the IIFE bundles content scripts need |
| Popup UI | React 18 | Small stateful UI; familiar |
| Styling | Plain CSS with CSS variables (design tokens) | Zero build deps; works in Shadow DOM |
| Highlight overlay | Shadow DOM (closed) + fixed-position layer | Isolates our CSS from the page; never alters page layout |
| ML training | Python 3.10+, pandas, scikit-learn | Familiar tooling for TF-IDF + logistic regression |
| ML inference | Plain TypeScript reading `model.json` | No runtime dependency; fully on-device |
| Unit tests | Vitest + jsdom | Fast; DOM available |
| Browser-level eval | Playwright (Python) + headless Chromium | Real layout and computed styles are needed for visual detectors |
| Lint/format | ESLint (typescript-eslint) + Prettier | Standard |
| CI (optional) | GitHub Actions: typecheck, lint, test | Credibility signal |

**Runtime dependencies:** `react`, `react-dom` only. Everything else is a dev dependency.

## 3. Folder structure

```
darkpatternspotter/
├─ AGENTS.md  PRD.md  ARCHITECTURE.md  DESIGN.md  PHASES.md  MEMORY.md  README.md  LICENSE
├─ package.json  tsconfig.json  build.mjs  eslint.config.js  .prettierrc  vitest.config.ts  .gitignore
├─ public/                       # copied verbatim into dist/
│  ├─ manifest.json
│  ├─ popup.html
│  ├─ fonts/                     # bundled font files (+ licence text)
│  └─ icons/                     # icon16/48/128.png (added in Phase 10)
├─ src/
│  ├─ background/service-worker.ts
│  ├─ content/
│  │  ├─ index.ts                # orchestrates scan → highlight → report
│  │  ├─ scanner.ts              # DOM helpers: isVisible, textBlocks, cssPath, labelTextFor …
│  │  ├─ observer.ts             # MutationObserver + debounce
│  │  ├─ highlighter.ts          # overlay rendering, focus/pulse
│  │  └─ timerStore.ts           # chrome.storage.local adapter for timerReset
│  ├─ detectors/
│  │  ├─ types.ts                # Detector, DetectorHit, ScanContext
│  │  ├─ index.ts                # registry, runDetectors, toFinding, dedupe
│  │  ├─ falseUrgency.ts
│  │  ├─ preChecked.ts
│  │  ├─ confirmshaming.ts
│  │  ├─ buttonAsymmetry.ts
│  │  └─ timerReset.ts
│  ├─ ml/
│  │  ├─ classifier.ts           # TF-IDF + logistic regression inference
│  │  └─ model.json              # GENERATED by ml/train.py. Never edit by hand
│  ├─ popup/
│  │  ├─ main.tsx  App.tsx  components/  tokens.css  styles.css
│  ├─ shared/
│  │  ├─ types.ts                # Finding, TabState, Settings, ids, categories
│  │  ├─ messages.ts             # message type definitions + guards
│  │  ├─ guidelines.ts           # category → official name + plain explanation
│  │  ├─ scoring.ts              # score + risk label + buildTabState
│  │  └─ settings.ts             # defaults + load/save
│  └─ eval/entry.ts              # exposes window.__DPS_scan for Playwright
├─ tests/
│  ├─ helpers.ts  *.test.ts
│  └─ fixtures/                  # synthetic HTML + parity_cases.json (generated)
├─ ml/
│  ├─ requirements.txt  train.py
│  └─ data/labeled/buttons.csv   # hand-labelled; data/raw/ is git-ignored
├─ eval/
│  ├─ run_eval.py  labels.json
│  ├─ snapshots/                 # git-ignored saved pages
│  └─ results/                   # generated tables
├─ dist/                         # GENERATED extension build (load this in Chrome)
└─ dist-eval/                    # GENERATED eval bundle (never shipped)
```

## 4. Component responsibilities

| Component | Responsibility | Must not |
|---|---|---|
| `content/index.ts` | Load settings, build `ScanContext`, run detectors, call highlighter, send results | Contain detection logic |
| `detectors/*` | Take a `ScanContext`, return `DetectorHit[]` | Use `chrome.*`, mutate the page, or perform I/O (timer detector uses an injected store) |
| `ml/classifier.ts` | Turn text into a probability | Fetch anything; hold page data |
| `highlighter.ts` | Render overlay boxes, badges, tooltips; scroll/pulse a finding | Change page elements or styles |
| `background/service-worker.ts` | Store per-tab state, set badge, clean up | Keep in-memory state (workers are ephemeral) |
| `popup/*` | Show state, send control messages | Run detectors |

## 5. Core types (summary)

```ts
type DetectorId = 'falseUrgency' | 'preChecked' | 'confirmshaming' | 'buttonAsymmetry' | 'timerReset';
type GuidelineCategory = 'false_urgency' | 'basket_sneaking' | 'confirm_shaming'
                       | 'interface_interference' | 'trick_question';
type Severity = 'low' | 'medium' | 'high';

interface Finding {            // serialisable, safe to send between contexts
  id: string;                  // detector + hash(path + evidence)
  detector: DetectorId;
  category: GuidelineCategory;
  severity: Severity;
  confidence: number;          // 0..1
  title: string;               // "Possible false urgency"
  explanation: string;         // 1–2 plain sentences
  evidence: string;            // ≤120 chars of page text
}
interface DetectorHit extends Finding { element: Element }   // content-script only

interface TabState { origin: string; path: string; scannedAt: number;
                     findings: Finding[]; score: number; riskLabel: 'none'|'low'|'medium'|'high' }
```

## 6. Data flow: one scan

1. Page finishes loading, so the content script starts (`run_at: document_idle`).
2. `loadSettings()` reads `chrome.storage.local`. If disabled or the origin is paused, clear the overlay and stop.
3. `runDetectors(ctx, settings)` runs each enabled detector inside a try/catch. One failing detector never stops the others.
4. Hits are de-duplicated by `id`.
5. `highlighter.render(hits)` draws overlay boxes. Elements stay in the content script, because DOM nodes cannot be sent in messages.
6. Hits are stripped of `element` (`toFinding`), scored, and sent as `SCAN_RESULT`.
7. The service worker saves `tab:<tabId>` in `chrome.storage.session` and updates the badge.
8. The popup reads that key and live-updates through `chrome.storage.onChanged`.
9. `observer.ts` watches for meaningful DOM changes (child list, and attributes `class`, `style`, `hidden`, `checked`). It deliberately ignores text changes so ticking countdowns do not trigger rescans. Rescans are debounced to at most one per 2 s.

## 7. Message contracts

| Message | Direction | Payload | Effect |
|---|---|---|---|
| `SCAN_RESULT` | content → background | `{ state: TabState }` | Save state, set badge |
| `RESCAN` | popup → content | none | Run a scan now |
| `FOCUS_FINDING` | popup → content | `{ id: string }` | Scroll to element and pulse outline once |
| `SET_HIGHLIGHTS` | popup → content | `{ on: boolean }` | Show/hide overlay (also persisted in settings) |

All messages are validated with type guards in `shared/messages.ts`. Unknown messages are ignored.

## 8. Storage schema (no database)

**`chrome.storage.local`** (persistent)

| Key | Shape | Notes |
|---|---|---|
| `settings` | `{ enabled: boolean; highlights: boolean; detectors: Record<DetectorId, boolean>; disabledOrigins: string[] }` | Defaults in `shared/settings.ts` |
| `timers` | `Record<string, { firstSeenAt: number; firstValue: number; lastSeenAt: number; lastValue: number }>` | Key = `hash(origin + path + cssPath)`. Entries expire after 7 days; keep at most 200 (drop oldest). Stores numbers only, never page text |

**`chrome.storage.session`** (in-memory, cleared when the browser closes; not accessible to content scripts by default)

| Key | Shape |
|---|---|
| `tab:<tabId>` | `TabState` |

## 9. API routes and authentication

**Not applicable for v1.** There is no server, so there are no HTTP routes and no authentication flow. The extension requests only the `storage` permission and runs on `http://*/*` and `https://*/*` via content-script match patterns.

*Future stretch (documented, not built):* an optional "report a site" endpoint (FastAPI) accepting only `{ origin, category }` aggregates. It would require updating PRD §8 (privacy) first.

## 10. Manifest essentials

- `manifest_version: 3`, `minimum_chrome_version: "110"`
- `permissions: ["storage"]`; no host permissions; no `tabs`; no `activeTab`
- `content_scripts`: one script (`content.js`), `matches: ["http://*/*", "https://*/*"]`, `run_at: "document_idle"`, top frame only
- `background.service_worker: "background.js"`
- `action.default_popup: "popup.html"`
- Extension pages use Chrome's default CSP: no inline scripts, no remote scripts, no `eval`

## 11. Build pipeline

- `node build.mjs` copies `public/` to `dist/`, then bundles three IIFE entries with esbuild: `content`, `background` and `popup` (popup CSS comes out as `popup.css`).
- If `src/eval/entry.ts` exists, a second bundle goes to `dist-eval/eval-bundle.js`. It is never shipped.
- `--watch` mode rebuilds on change. After a rebuild, click **Reload** on the extension card and refresh the test page.

## 12. Decision log

| # | Decision | Reason | Trade-off |
|---|---|---|---|
| D1 | Client-only, no backend | Privacy promise; ₹0 hosting; fewer things to break | No crowd-sourced data |
| D2 | On-device classifier (TF-IDF + logistic regression exported as JSON) | Private, instant, tiny (<150 KB), explainable | Weaker than large models; English only |
| D3 | esbuild instead of a Vite extension plugin | Fewer moving parts and less version drift | A little manual wiring (`build.mjs`) |
| D4 | Overlay in a closed Shadow DOM instead of styling page elements | No CSS clashes; page layout never shifts | Must reposition on scroll/resize |
| D5 | Detectors are pure functions of `ScanContext` | Testable; the same code runs in jsdom, Playwright and the extension | Timer detector needs an injected store |
| D6 | Findings are "possible" with a confidence score | Honest about false positives | Slightly less dramatic demo |
| D7 | `storage.session` for per-tab results | Service workers are ephemeral; avoids persisting page text | Results vanish when the browser closes (intended) |
| D8 | One bundled font family | Accessibility and a consistent identity; no network fetch | Adds ~100–200 KB of font files |

## 13. Security notes

- Never insert page-derived strings with `innerHTML`. Use `textContent`. (Static template strings are fine.)
- Treat all page content as hostile input. Guard regexes against catastrophic backtracking (keep patterns simple; cap input length at 200 chars).
- No `eval`, no `new Function`, no dynamic script loading.
- Do not expose extension internals to the page (closed Shadow root; no `window` globals in the shipped bundle. The eval bundle is the only exception and is never shipped).

## 14. Testing strategy

| Layer | Tool | What it covers |
|---|---|---|
| Unit | Vitest + jsdom | Detector logic with injected `isVisible`; parsing; scoring; classifier parity with Python |
| Parity | `tests/fixtures/parity_cases.json` | JS probabilities match scikit-learn within 1e-6 |
| Browser eval | Playwright + `eval-bundle.js` on saved pages | Visual detectors (real layout), precision/recall per detector |
| Manual | Load unpacked + synthetic demo page | Highlighter, popup, scroll/pulse, pause-on-site |

## 15. Performance budget

- Text scan capped at 20,000 text nodes; skip hidden subtrees.
- Candidate elements for buttons capped (e.g., 300); labels capped at 200 chars.
- Detectors run sequentially, yielding to the event loop between detectors (`await new Promise(r => setTimeout(r, 0))`) to avoid long tasks.
- Overlay repositioning is throttled with `requestAnimationFrame`.

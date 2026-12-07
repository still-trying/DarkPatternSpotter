# DarkPatternSpotter

**A privacy-first Manifest V3 Chrome extension that detects manipulative UI tricks ("dark patterns") on web pages, highlights them in place without shifting page layout, and explains each finding in plain language.**

Everything runs **100% on-device** — zero network requests, no backend, no analytics, and no persistent storage of page text.

> **Project status (`v0.1.0` prototype):** All core architecture, five detectors, an on-device TF-IDF + logistic-regression classifier, an accessible React popup, and a Playwright evaluation harness are built and verified (`141/141` unit tests passing, `0` clean-page false positives across `9` clean snapshots, `0` network requests). Interactive manual testing in an open Chrome window, a demo screen capture, and a larger real-world labelled dataset (`30–50` pages) remain open in [MEMORY.md](MEMORY.md).

---

## Features

| Detector                | Pattern Spotted                                                          | Closest CCPA 2023 Guideline | How It Works                                                                                   |
| ----------------------- | ------------------------------------------------------------------------ | --------------------------- | ---------------------------------------------------------------------------------------------- |
| **False urgency**       | Low-stock, social-pressure, and time-pressure claims                     | _False urgency_             | Regex rules over visible DOM text blocks (capped at 20 hits)                                   |
| **Pre-checked add-ons** | Default-ticked paid extras, donations, subscriptions, marketing          | _Basket sneaking_           | Inspects `<input type="checkbox">` labels + price/checkout context; ignores user-clicked boxes |
| **Confirmshaming**      | Guilt-tripping decline wording (`"No thanks, I hate saving money"`)      | _Confirm shaming_           | Fallback regexes + on-device TF-IDF logistic regression (`MIN_SCORE = 0.60`)                   |
| **Button asymmetry**    | Oversized, high-contrast accept button paired with a subtle decline link | _Interface interference_    | Computes WCAG luminance contrast, area, fill, and font prominence inside dialogs/banners       |
| **Resetting timers**    | Countdowns that jump back up across visits or restart mid-visit          | _False urgency_             | 1 s monotonic polling (`≥ 3` samples) + numeric-only 7-day history in `chrome.storage.local`   |

Additional capabilities:

- **Zero-shift in-page highlights:** Renders dashed outlines, shaped severity badges (`▲` High, `◆` Medium, `●` Low), and hover/keyboard tooltips inside a **closed Shadow DOM** (`#dps-overlay-host`) with viewport-edge clamping.
- **Accessible popup (`360 px`):** Plain-language verdict, severity pill, category labels, keyboard-focusable finding rows (`FOCUS_FINDING` scrolls and pulses the highlight), per-site pause, per-detector toggles, light/dark themes meeting **WCAG AA**, and bundled **Atkinson Hyperlegible** typography.
- **Markdown report export:** One-click **Copy report** exports a structured summary to the clipboard with an automated disclaimer.

---

## Architecture & Data Flow

DarkPatternSpotter separates untrusted page inspection, ephemeral tab state, and UI rendering across Chrome Manifest V3 boundaries. Every message crossing an extension boundary is validated with runtime type guards in `src/shared/messages.ts`.

```mermaid
flowchart LR
  subgraph Page["Web Page Tab (http / https)"]
    DOM["Rendered Page DOM"]
    OBS["observer.ts (Debounced MutationObserver)"]
    IDX["content/index.ts (Scan Orchestrator)"]
    DET["5 Pure Detectors (Error-Isolated)"]
    ML["ml/classifier.ts + model.json (On-Device)"]
    HL["highlighter.ts (Closed Shadow DOM)"]
    DOM --> OBS
    OBS -->|"Rescan (min 2s gap)"| IDX
    DOM --> DET
    IDX --> DET
    ML --> DET
    DET -->|"DetectorHit[]"| HL
  end

  subgraph Ext["Extension Context"]
    SW["background/service-worker.ts"]
    SESS["chrome.storage.session (tab:tabId)"]
    LOC["chrome.storage.local (settings, timers)"]
    POP["popup/App.tsx (React 18 UI)"]
    SW -->|"Store TabState + Set Badge"| SESS
    SESS -->|"Read + onChanged"| POP
    POP <-->|"Settings & Timer Cleanup"| LOC
    LOC <-->|"Settings & Numeric Timers"| IDX
  end

  IDX -->|"SCAN_RESULT (stripped of DOM nodes)"| SW
  POP -->|"FOCUS_FINDING / RESCAN"| IDX

  subgraph Offline["Offline Dev Tooling (Never Shipped)"]
    TRAIN["ml/train.py (scikit-learn)"] -->|"Generates"| ML
    EVAL["eval/run_eval.py (Playwright)"] -->|"Injects eval-bundle.js"| DOM
  end
```

### Scan & Interaction Lifecycle

```mermaid
sequenceDiagram
  autonumber
  participant P as Web Page DOM
  participant C as Content Script (content/index.ts)
  participant D as Detector Registry (detectors/index.ts)
  participant H as Overlay (highlighter.ts)
  participant B as Service Worker (service-worker.ts)
  participant U as Popup (popup/App.tsx)

  P->>C: Inject at document_idle
  C->>C: Load settings from chrome.storage.local
  alt Enabled and origin not paused
    C->>D: Run enabled detectors sequentially (try/catch + yield)
    D-->>C: DetectorHit[] (deduplicated by id)
  else Disabled or paused
    C-->>C: Empty hits []
  end
  C->>H: Render marks, shaped badges, and tooltips in closed Shadow DOM
  C->>B: Send SCAN_RESULT (TabState without DOM elements)
  B->>B: Save tab:tabId to chrome.storage.session and update toolbar badge
  U->>B: User opens popup -> reads tab:<tabId>
  U->>C: User clicks finding row -> FOCUS_FINDING(id)
  C->>H: Scroll target into view and pulse highlight once
```

---

## Install & Run Locally

### 1. Build the Extension

```powershell
npm install
npm run build
```

This outputs the unpacked extension to `dist/` (and the non-shipped evaluation bundle to `dist-eval/eval-bundle.js`). For development watch mode, run `npm run dev`.

### 2. Load in Chrome (`110+`)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder (containing `manifest.json`).
3. Pin **DarkPatternSpotter** to the Chrome toolbar. After any rebuild, click **Reload** on the extension card and refresh the page.

### 3. Test on Built-In Synthetic Fixtures

Because `public/manifest.json` matches `http://*/*` and `https://*/*` (not `file://`), serve the repo over local HTTP first:

```powershell
python -m http.server 8000
```

Then open:

- `http://localhost:8000/tests/fixtures/demo.html` — exercises **false urgency**, **pre-checked add-ons**, **confirmshaming**, and **button asymmetry** together.
- `http://localhost:8000/tests/fixtures/timer-demo.html` vs. `http://localhost:8000/tests/fixtures/timer-fixed.html` — exercises **resetting timer** vs. **fixed-deadline** behavior.

---

## Evaluation & Accuracy

Measured by `eval/run_eval.py` in headless Chromium across `10` saved pages labelled by hand before running the detectors (`9` clean pages, `1` holdout page with a labelled pattern):

| Category                        | TP  | FP  | FN  | Precision | Recall | Naive Baseline Precision | Naive Baseline Recall |
| ------------------------------- | --- | --- | --- | --------- | ------ | ------------------------ | --------------------- |
| `confirm_shaming` (tuned set)   | 0   | 0   | 0   | 0.00      | 0.00   | 0.00                     | 0.00                  |
| `false_urgency` (tuned set)     | 0   | 0   | 0   | 0.00      | 0.00   | 0.00                     | 0.00                  |
| `confirm_shaming` (holdout set) | 0   | 0   | 0   | 0.00      | 0.00   | —                        | —                     |
| `false_urgency` (holdout set)   | 0   | 0   | 1   | 0.00      | 0.00   | —                        | —                     |

_(Note: `eval/run_eval.py` reports the naive keyword baseline across all `10` scanned pages combined: `0` TP / `0` FP / `0` FN on `confirm_shaming`, and `0` TP / `1` FP / `1` FN on `false_urgency`.)_

**Key measured observations:**

- **Clean pages:** `0` findings across all `9` clean pages (`0.00` false-positive rate, meeting the `≤ 1` finding per clean page target). Raising `confirmshaming` cutoff via `MIN_SCORE = 0.60` eliminated all `9` prior false positives from ordinary navigation/help links.
- **Synthetic Chromium layout check (`B-013`):** Running `dist-eval/eval-bundle.js` in Playwright Chromium on `tests/fixtures/demo.html` flagged all `4` pure detectors (`falseUrgency`, `preChecked`, `confirmshaming`, `buttonAsymmetry`), while a balanced dialog with identical button styling returned `0` findings.
- **Honest gap:** Real-world precision/recall targets (`≥ 0.80` precision, `≥ 0.60` recall) are **not yet proven** because the snapshot set only has `10` pages (`1` labelled positive, which uses `"most booked today"` rather than stock/time keywords, and `0` labelled confirmshaming positives).

Reproduce locally:

```powershell
npm run build
.venv\Scripts\python eval\run_eval.py
```

---

## Privacy Guarantee & Verification

See the full Chrome Web Store [Privacy Policy](PRIVACY.md).

- **Zero network APIs:** No `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, dynamic remote `import()`, or remote fonts/images anywhere in `src/`.
- **Minimal manifest:** Requests only `"storage"` in `public/manifest.json` — no `"tabs"`, no `"activeTab"`, and no `host_permissions`.
- **Ephemeral scan results:** Per-tab `TabState` lives in `chrome.storage.session` and clears when the browser closes. The only durable data is numeric timer records (`timers` in `chrome.storage.local`), keyed by hashed URL + CSS path, pruned after `7` days or `200` entries.

**Verify in Chrome DevTools:** Right-click the extension popup → **Inspect** → **Network** tab → interact with controls and reload pages (`0` network requests).

**Verify automatically:**

```powershell
.venv\Scripts\python eval\check_privacy.py
```

Scans `src/` statically (`0` network API uses) and opens `dist/popup.html` in headless Chromium (`0` HTTP/HTTPS requests).

---

## Tech Stack & Project Structure

- **Extension:** TypeScript 5 (`strict`, no `any`), esbuild (`build.mjs`), React 18 (popup only), Manifest V3 (Chrome `110+`)
- **Testing & Eval:** Vitest + jsdom (`14` test files, `141` tests including `24` Python/JS ML parity checks), Playwright (Chromium)
- **Offline ML:** Python 3.10+, pandas, numpy, scikit-learn (TF-IDF bigrams + logistic regression exported to `src/ml/model.json`)

```text
public/               manifest.json, popup.html, icons/ (logo.svg + 16/48/128 PNG), fonts/ (Atkinson Hyperlegible + OFL.txt)
src/
  background/         service-worker.ts (per-tab session state, toolbar badge, navigation cleanup)
  content/            index.ts (orchestrator), scanner.ts (DOM & textBlocks), observer.ts, highlighter.ts, timerStore.ts
  detectors/          falseUrgency.ts, preChecked.ts, confirmshaming.ts, buttonAsymmetry.ts, timerReset.ts, index.ts
  eval/               entry.ts (window.__DPS_scan -> dist-eval/eval-bundle.js, never shipped)
  ml/                 classifier.ts (on-device inference), model.json (generated by ml/train.py)
  popup/              App.tsx, main.tsx, tokens.css, styles.css, components/ (7 UI components)
  shared/             types.ts, messages.ts (runtime guards), settings.ts, scoring.ts, report.ts, guidelines.ts
tests/                14 Vitest suites + synthetic HTML fixtures + parity_cases.json
ml/                   buttons.csv (1,833 curated + ec-darkpattern rows), requirements.txt, train.py
eval/                 collect.py, run_eval.py, check_privacy.py, labels.json (snapshots/ & results/ git-ignored)
```

---

## Commands

| Task                          | Command                                      |
| ----------------------------- | -------------------------------------------- |
| Install JS deps               | `npm install`                                |
| Build extension + eval bundle | `npm run build`                              |
| Watch mode                    | `npm run dev`                                |
| Type check                    | `npm run typecheck`                          |
| Lint                          | `npm run lint`                               |
| Run unit tests (`141` tests)  | `npm test`                                   |
| Format code                   | `npm run format`                             |
| Retrain ML classifier         | `.venv\Scripts\python ml\train.py`           |
| Run Playwright evaluation     | `.venv\Scripts\python eval\run_eval.py`      |
| Run privacy audit             | `.venv\Scripts\python eval\check_privacy.py` |

---

## Limitations

- **English only:** Heuristic rules and the `buttons.csv` training set only cover English text.
- **Genuine vs. fake scarcity:** Phrasing like `"Only 2 left"` cannot distinguish real inventory from artificial urgency; every finding is phrased as `"Possible …"`.
- **Custom checkboxes & iframes:** `preChecked` targets native `<input type="checkbox">` controls; third-party `<iframe>` contents and closed external shadow roots are out of scope for v1.
- **Quotes/examples on articles:** Documentation or articles quoting dark-pattern phrasing can trigger text heuristics.

---

## Licence & Acknowledgements

- **Licence:** MIT ([LICENSE](LICENSE)).
- **Taxonomy:** Aligned with India's Central Consumer Protection Authority (CCPA) _Guidelines for Prevention and Regulation of Dark Patterns, 2023_.
- **Dataset:** `ml/data/labeled/buttons.csv` (`1,833` rows: `147` positives, `1,686` negatives) combines the curated seed set with brand-filtered real examples from [yamanalab/ec-darkpattern](https://github.com/yamanalab/ec-darkpattern) (Apache License 2.0; raw checkout in git-ignored `ml/data/raw/`), polite-decline hard negatives, and cited examples from [deceptive.design](https://www.deceptive.design/types/confirmshaming).
- **Typography:** [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible) by the Braille Institute (SIL Open Font License, bundled in `public/fonts/OFL.txt`).

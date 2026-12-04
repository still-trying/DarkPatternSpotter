# Session report: DarkPatternSpotter

A summary of the work done across the conversation, written from measured output rather than intent. Numbers below come from the repository on 2026-12-04.

## 1. What was built

A privacy-first Chrome extension (Manifest V3, TypeScript) that detects dark patterns on the page being viewed, marks them in place, and explains them in a popup.

| Measure | Value |
|---|---|
| Source files | 34 (`src/`), 2,037 lines of `.ts`/`.tsx`/`.css` |
| Test files | 14 Vitest files, 137 tests |
| Fixtures | 4 synthetic pages in `tests/fixtures/` |
| Built bundles | `background.js` 1.5 KB, `content.js` 22 KB, `popup.js` 148 KB, `popup.css` 4.4 KB |
| Eval bundle | `dist-eval/eval-bundle.js` 27.6 KB (never shipped) |
| Release artefact | `darkpatternspotter-v0.1.0.zip`, 122 KB, 14 files |
| Recorded decisions | 42 in `MEMORY.md` |
| Recorded bugs | 25 (`B-001` … `B-025`) |
| Git commits | 2 (documentation only); all source is still uncommitted |

Phases 0–10 are all built. The PRD's MVP is **not** met, for reasons in §6.

## 2. The decisions that shaped it

The full list is in `MEMORY.md` (42 rows). These are the ones that mattered:

### Architecture

- **Client only, no backend.** Privacy is the product; a backend would break the zero-request promise and add hosting cost.
- **esbuild with a 60-line `build.mjs`** rather than extension-specific bundlers: fewer moving parts, and it emits `dist/` from `public/` plus three entries.
- **Pure detectors.** A detector is a function of `ScanContext`, never calls `chrome.*`, never changes the page. Failure isolation lives in `runDetectors`, so one throwing detector is logged and skipped (decision #11), and the registry takes an injectable third argument so tests can prove that.
- **Per-tab results in `chrome.storage.session`.** Service workers are ephemeral and page text must never be persisted; results therefore vanish when the browser closes (decision: ARCHITECTURE D7).
- **Validated messages** with runtime guards (`shared/messages.ts`) instead of casting, because every message crosses a trust boundary (decision #10).
- **`resetTimerStateForTests()`** so module-level timer state cannot leak between tests (decision #26).

### Detectors and ML

- **Curated seed dataset, no synthetic variants.** 60 positives and 101 negatives written from the guideline examples; template-generated variants would leak into the "test" split (decision #18, bug B-011 records the honesty cost).
- **Precision-first threshold (0.297)** chosen by the spec's rule, not by hand (decision #19).
- **Button asymmetry split into pure numeric helpers** (`parseColor`, `relativeLuminance`, `contrastRatio`, `prominenceScore`, `asymmetryRatio`) because jsdom has no layout; the visual claim is deferred to Playwright (decisions #21, #22, #23).
- **Timer spec contradiction reconciled:** a restart is a jump **up** beyond `TOLERANCE_SEC` (90 s); a countdown needs ≥3 samples that decrease by ≥2 s in total (decision #24).
- **Timer saves throttled** to one per 5 s per key, flushed on `pagehide` (decision #25).

### UI

- **Design tokens in `src/popup/tokens.css`** plus a CSS ambient declaration, so `main.tsx` can import CSS without `tsc` failing (decision #7).
- **Font bundled with its licence.** Atkinson Hyperlegible latin subsets and `OFL.txt` ship in `public/fonts/`; the binaries were removed while the licence was unavailable and restored only once it arrived (decision #28).
- **Fonts marked `external` in esbuild.** CSS `url()` resolves against the source file, so the build failed with 3 errors until `external: ['fonts/*']` was set (decision #29).
- **Pill text and icon source follow the theme**, not fixed white (decision #30).
- **Screen-reader severity text** in an `.sr-only` span, because the shape glyph is decorative (decision #32).
- **Popup markup tested with `react-dom/server`** from a `.test.ts` file, because `vitest.config.ts` only picks up `*.test.ts` (decision #32).

### Evaluation and release

- **Eval entry reuses `runDetectors`** with a fixed setting object, timer detector off, instead of the spec's manual loop (decision #34).
- **Harness aborts all `http(s)` requests** and loads with `domcontentloaded`; the default `load` timed out on a saved page whose inlined CSS still fetched remote fonts (decision #35).
- **No real brands in the repo.** URLs went through a temporary `.eval-urls.json`, deleted after collecting; snapshots are git-ignored and page names are generic (decision #36).
- **`holdout-*` filename prefix** marks the untouched evaluation set, needing no schema change (decision #37).
- **No threshold was tuned after seeing results**, because AGENTS §5 makes that an approval step (decision #38).
- **Release artefact is v0.1.0, not v1.0.0**, so the version does not overclaim (decision #41).

## 3. The files, and why each exists

### Core pipeline

| File | Why |
|---|---|
| `src/shared/types.ts` | The contracts everything shares: `Finding`, `DetectorId`, `Settings`, `TabState`, `RiskLabel`. |
| `src/shared/messages.ts` | Runtime guards for every message crossing a boundary. |
| `src/shared/settings.ts`, `scoring.ts` | Persistent settings and the 0–10 risk score with its label. |
| `src/content/index.ts` | The orchestrator: scan, highlighter, rescan on DOM or settings change. |
| `src/content/scanner.ts` | Visibility, text normalisation, stable ids, DOM safety helpers. |
| `src/content/observer.ts` | Debounced `MutationObserver`, ignoring our own overlay. |
| `src/content/highlighter.ts` | Closed Shadow DOM overlay: marks, badges, tooltips, `Esc`, pulse, focus. |
| `src/background/service-worker.ts` | Toolbar badge and clearing state on navigation. |

### Detectors (`src/detectors/`)

`falseUrgency.ts` (three rule groups, capped), `preChecked.ts` (labels plus price context, only trusted `change` events), `confirmshaming.ts` (rules plus classifier), `buttonAsymmetry.ts` (contrast, area and fill), `timerReset.ts` (polling, persistence, reset detection), `index.ts` (registry, isolation, dedupe) and `types.ts`.

### ML

`ml/train.py` (TF-IDF + logistic regression, precision-first threshold), `ml/data/labeled/buttons.csv` (161 curated rows), generated `src/ml/model.json` and `tests/fixtures/parity_cases.json` (24 scikit-learn parity cases), `src/ml/classifier.ts` (on-device inference with the same normalisation).

### Popup

`src/popup/App.tsx` (settings, verdict, rows, pause, copy report, clear timers), seven components (`Header`, `Verdict`, `RiskPill`, `FindingRow`, `Toggle`, `Button`, `EmptyState`), `styles.css` and `tokens.css`.

### Shared text and evaluation

`src/shared/report.ts` builds the Markdown report; `src/shared/guidelines.ts` holds the five category labels; `src/eval/entry.ts` exposes `window.__DPS_scan`; `eval/collect.py`, `eval/run_eval.py`, `eval/check_privacy.py`, `eval/labels.json` make the measurements reproducible.

### Tests (14 files)

`scaffold` (manifest guard), `scoring`, `runDetectors` (failure isolation), `highlighter`, `falseUrgency`, `preChecked`, `confirmshaming`, `classifier` (24 parity cases), `buttonAsymmetry`, `timerReset`, `timerStore`, `report`, `tokens` (WCAG AA), `popupMarkup`.

## 4. Security and privacy measures

| Measure | How it is enforced | How it was verified |
|---|---|---|
| Zero network requests | No `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon` or remote import anywhere in `src/` | `eval/check_privacy.py`: 0 network API uses in source; 0 network requests from the built popup (3 local file requests) |
| No remote assets | Fonts bundled locally with their licence; no remote `url()` or `<img src>` | Same static scan, which fails on any remote `url()` or `<img>` |
| Minimal permissions | Manifest declares `"permissions": ["storage"]` only, no host permissions, `minimum_chrome_version` 110 | Manifest guard test (`tests/scaffold.test.ts`) |
| No page text stored | Results in `chrome.storage.session` per tab; only timer numbers are durable, keyed by a hashed URL, numeric-only, 7-day expiry, 200-entry cap | `tests/timerStore.test.ts` (4 tests) and the timer store's prune rules |
| DOM safety | No `innerHTML`/`outerHTML`/`insertAdjacentHTML` with page strings; `textContent` + `createElement`; one overlay host; never mutates page markup | Highlighter tests (structure only) and the AGENTS rules applied throughout |
| Detector isolation | Every detector runs inside `try`/`catch`; failure logs `[DPS] …` and never breaks a scan | `tests/runDetectors.test.ts` injects a throwing detector |
| Message validation | Runtime guards replace casts at every message boundary | `tests/runDetectors.test.ts` and the guards themselves |
| Contrast and accessibility | WCAG AA checked numerically for the token pairs; severity carried by colour **and** shape **and** an `.sr-only` word; `role="switch"`; focus rings; no transitions | `tests/tokens.test.ts` (6 tests), `tests/popupMarkup.test.ts` (6 tests) |
| No third-party data in git | `eval/snapshots/`, `eval/results/`, `dist-eval/` and `*.zip` are ignored; the URL list was deleted after collection | `git check-ignore` on each path |
| No overclaiming | Findings are "Possible …"; report ends with a disclaimer; README states measured 0.00 precision instead of hiding it | Copy deck audit: no "illegal", "scam", "violation" or "warning!" in `src/` |
| No publishing without permission | Nothing committed, tagged, pushed or attached to a release | `git log` still at 2 documentation commits |

Known privacy-adjacent weaknesses: the icon is dark ink on transparency (may be hard to read on a dark toolbar, B-022), and the timer detector's cross-visit path was proven only against a stubbed store (B-014).

## 5. Failures encountered, and what fixed each

| Failure | Cause | Fix |
|---|---|---|
| `tsc` TS2882 on the CSS import in `main.tsx` | TypeScript has no declaration for `*.css` | Added `src/popup/styles.d.ts` inside the existing folder (decision #7) |
| Highlighter test asserted a paragraph was unchanged after the test itself created it | The test mutated the fixture it measured | `makeHit()` reuses the existing paragraph instead of appending one |
| `DetectorHit[] \| Promise<DetectorHit[]>` type errors in tests | `await` missing on a detector call | Awaited at the call site |
| Lint `no-useless-assignment` on a reassigned `let` | Variable initialised then always overwritten | Replaced with a `splitUrl` helper |
| My own test expected `02:00:00` for a 720-second countdown | `formatClock(720)` is `00:12:00`; the code was right, the scenario was wrong | Test corrected to the real behaviour |
| `dropna()` would have silently dropped 101 unlabelled rows | Negative CSV rows were missing their `,0` label | Every row rewritten before training; 161 rows confirmed |
| esbuild failed with 3 errors: could not resolve `fonts/*.woff2` | esbuild resolves CSS `url()` relative to the source file, not the output | `external: ['fonts/*']` in `build.mjs` (decision #29) |
| Dark-mode primary button measures 2.41:1 with white text | DESIGN §8 says white text while §12 demands AA; both cannot hold | Kept §8, recorded B-019 and pinned the measurement in a test — needs your decision |
| White-on-pink pill measured 2.75:1 | Fixed `#fff` text on a light dark-mode accent | Pill text uses `var(--paper)`; the AA test now covers all pairs (decision #30) |
| Playwright `goto` timed out after 30 s on one saved page | Inlined CSS still referenced remote fonts/images, and `wait_until='load'` waited for them | `domcontentloaded` plus aborting every `http(s)` request (decision #35) |
| `raw.githubusercontent.com` did not resolve, twice | Network policy on this machine | Licence fetched via jsDelivr; the font binaries were **deleted** while no licence was available rather than shipping unlicensed files |
| Python could not read `/tmp/atkinson.css` | Windows bash `/tmp` does not map to the same path Python sees | Switched to a project-relative temp file, then removed it |
| Vitest privacy test failed typecheck (3 errors) and lint | It used `node:fs`/`node:path`, and `@types/node` is not an allowed dependency | Deleted the test; the guard moved into `eval/check_privacy.py` (decision #40) |
| `UnicodeEncodeError` while printing a page's evidence | Windows console encoding (cp1252) vs curly characters | Inspection only; the harness itself prints no page text, so results were unaffected |
| 2 collected snapshots were bot-check screens (17 and 261 characters) | Sites blocked headless collection | Dropped from `eval/labels.json`; recorded as B-021 |
| A leftover no-op loop in the harness grouping code | Copy/paste during writing | Removed before the run that produced the final numbers |

Two failures were **product findings, not code bugs**, and are recorded as such:

- **Confirm-shaming precision is 0.00.** The classifier fires on ordinary link text ("Become a host", "See full compatibility"), producing 9 false positives on 9 clean pages. Proposal (B-020): raise the 0.297 threshold or restrict it to buttons — needs approval.
- **One labelled claim was missed** ("Most booked today"), because the rules look for stock and time wording, not "most booked".

## 6. Honest status

Passing: 137/137 tests, typecheck, lint, build, evaluation harness, privacy check.

Not established:

- **PRD targets are not met.** Precision 0.00 and recall 0.00 on 10 labelled pages; the 30–50 page set was never reached (B-021).
- **The popup has never been opened in Chrome.** Light/dark appearance, toggle round-trips, keyboard-only use, the per-site pause, the clipboard write and the content script's rescan after a settings change are all unverified (B-016 to B-018).
- **The asymmetry detector's visual claim** — lopsided flagged, balanced not — is unproven (B-013).
- **The timer detector's cross-visit path** ran only against a stubbed store (B-014).
- **No demo GIF**, no CI workflow, no tag, no GitHub release (B-023 to B-025).
- **Nothing is committed.** All source is untracked; `git log` shows the 2 documentation commits only.
- **B-012 needs a decision:** PRD says MVP = F1–F7 by the end of Phase 6 while PHASES calls Phase 5 "MVP complete"; no MVP tag was created for that reason.

## 7. Reproduce everything

```bash
npm install
npm run typecheck && npm run lint && npm test
npm run build                      # dist/ + dist-eval/eval-bundle.js
python eval/run_eval.py            # eval/results/latest.md
python eval/check_privacy.py       # 0 network APIs, 0 network requests
```

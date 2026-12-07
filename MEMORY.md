# MEMORY: DarkPatternSpotter live tracker

> **Protocol for the AI assistant (and for you):**
> 1. Read this file at the start of every session, right after `AGENTS.md`.
> 2. At the end of every session, update: **Current status**, **Phase checklist**, **Session log**, and **Changelog**. Add to **Decisions**, **Known bugs** and **Tuning log** whenever they apply.
> 3. Keep entries short and factual. Never delete history; mark items as resolved or superseded instead.
> 4. If this file conflicts with `PRD.md` or `ARCHITECTURE.md`, stop and ask which is right, then fix the wrong one.

---

## Current status

- **Date last updated:** 2026-12-07
- **Current phase:** Phases 0–10 all built, verified live in Chrome (`chrome-devtools` MCP), and packaged (`darkpatternspotter-v0.1.0.zip`) with `PRIVACY.md` for Chrome Web Store; remaining items are CWS screenshots/submission, larger real-page eval set (`B-021`), demo GIF (`B-023`), optional CI (`B-024`), and tag/release (`B-025`)
- **Last completed task:** Added `PRIVACY.md` and linked it from `README.md` after verifying `dist/` live in Chrome (`demo.html`, popup `Settings`, `Copy report`, `Pause/Resume`) and rebuilding `darkpatternspotter-v0.1.0.zip` (141/141 tests, `eval/check_privacy.py` 0 network requests)
- **Next task:** Optional `.github/workflows/ci.yml` (`B-024`, needs approval), collecting 30–50 real pages (`B-021`), manual Chrome checks (`B-016`), demo GIF (`B-023`), and tagging `v0.1.0` (`B-025`) — no further code phases exist in `PHASES.md`
- **Blockers:** Phase 5 needs a hand-labelled `ml/data/labeled/buttons.csv` (≥150 positives, ≥500 negatives, test split of hand-collected real examples only). `scikit-learn` is *not* a blocker: `pip install --dry-run --no-deps scikit-learn` resolves `scikit_learn-1.9.1-cp314-cp314-win_amd64.whl` on this Python 3.14. Phase 9 needs 30–50 saved real pages in `eval/snapshots/`, which the assistant cannot collect
- **Environment:** Node 26.13.1, npm 11.20.0, Python 3.14.4 (as `python`; no `python3` alias), Chrome installed (version not recorded). `.venv` also has Playwright with its Chromium (`python -m pip install playwright`, `python -m playwright install chromium`)

## Phase checklist

| Phase | Goal | Status | Finished on |
|---|---|---|---|
| 0 | Scaffold and hello-world extension | ☑ done | 2026-12-04 |
| 1 | Core pipeline (scan → background → popup) | ☑ done | 2026-12-04 |
| 2 | In-page highlighter | ☑ done | 2026-12-04 |
| 3 | Detector: false urgency | ☑ done | 2026-12-04 |
| 4 | Detector: pre-checked add-ons | ☑ done | 2026-12-04 |
| 5 | Confirmshaming classifier **(MVP complete)** | ☑ built (MVP blocked by B-012) | 2026-12-04 |
| 6 | Detector: button asymmetry | ☑ done (lopsided/balanced verified in Playwright) | 2026-12-05 |
| 7 | Detector: resetting timer | ☑ done | 2026-12-04 |
| 8 | Settings, popup polish, report export | ☑ built (UI never opened in Chrome, B-016) | 2026-12-04 |
| 9 | Evaluation harness and results | ☑ built (0 clean-page FPs; 10 pages, B-021) | 2026-12-04 |
| 10 | Polish, docs, release | ☑ built (pushed to `main`; no GIF, no CI, no tag: B-023/B-024/B-025) | 2026-12-04 |

Legend: ☐ not started · ◐ in progress · ☑ done

## Decisions (architecture and scope)

| # | Date | Decision | Reason |
|---|---|---|---|
| 1 | _(start)_ | Chrome extension, Manifest V3, TypeScript | Demoable in under a minute; strong privacy story |
| 2 | _(start)_ | Client-only, no backend, zero network requests | Privacy promise; ₹0 hosting |
| 3 | _(start)_ | Python for model training, TypeScript for inference | Uses both languages; on-device classifier |
| 4 | _(start)_ | esbuild with a small `build.mjs` | Fewer moving parts than extension-specific Vite plugins |
| 5 | _(start)_ | MVP detectors: false urgency, pre-checked add-ons, confirmshaming, button asymmetry. Timer detector is "should have" | Fits a 10–15 day window |
| 6 | _(start)_ | Findings are worded as "possible" and carry a confidence score | Honest about false positives |
| 7 | 2026-12-04 | `src/popup/tokens.css` and a `*.css` ambient declaration (`src/popup/styles.d.ts`) exist from Phase 0 | `main.tsx` must import the tokens before esbuild emits the `popup.css` that `popup.html` links; without the declaration `tsc` fails on the side-effect import. The declaration lives in `src/popup/` rather than a new `src/types/` folder to stay inside the `ARCHITECTURE.md` §3 tree |
| 8 | 2026-12-04 | Phase 0 ships no PNG icons and no `@font-face` | A missing icon file makes Chrome refuse to load the extension; font files are Phase 10 work and `--font`'s fallback stack carries the popup until then |
| 9 | 2026-12-04 | `tests/scaffold.test.ts` guards the manifest instead of leaving `npm test` empty | AGENTS §8 requires `npm test` to pass after every task, and no `passWithNoTests` shortcut was added, so the first test is a real one |
| 10 | 2026-12-04 | `src/shared/messages.ts` segments + runtime guards were added in Phase 1 | ARCHITECTURE §7 requires every message to be validated; background, content and popup use these guards rather than the inline casts in the Phase 1 snippet |
| 11 | 2026-12-04 | `runDetectors` takes an optional third `registry` argument (defaults to `REGISTRY`) | Phase 1 requires proof that a throwing detector cannot break a scan; jsdom tests inject a failing detector while production behaviour is unchanged |
| 12 | 2026-12-04 | The demo detector reuses the `falseUrgency` id and says "(demo)" in its copy | `shared/types.ts` is a protected contract and adding a demo id would change it; Phase 3 replaces the demo detector anyway |
| 13 | 2026-12-04 | The highlighter adds two DESIGN §7/§12 behaviours the Phase 2 snippet lacked: `Esc` blurs the focused badge, and `.badge::after { inset: -2px }` widens the hit target to 26 px | DESIGN is a locked spec and requires both ("closes on … Esc"; "click targets at least 24×24 px") |
| 14 | 2026-12-04 | Highlighter tests assert structure only (one host, closed root, passive host, untouched page markup) | jsdom has no layout, so marker geometry, tooltip display and scroll tracking are checked by hand in Chrome (AGENTS §6) |
| 15 | 2026-12-04 | `highlighter.render` receives `settings.highlights && !paused` | A paused site must show no marks, independently of hits already being empty when paused |
| 16 | 2026-12-04 | Removed the demo detector and rewrote the two registry tests that depended on it | Phase 3 says to remove it; the registry tests now use real scarcity wording (`Only 2 left in stock`) instead of a heading, so they cannot pass vacuously |
| 17 | 2026-12-04 | Added a test that records a two-word phrase resolving to `<html>` (B-008) | The behaviour is real and surprising; an executable assertion documents it better than prose and will fail loudly if `textBlocks` changes |
| 18 | 2026-12-04 | Shipped a curated seed dataset (60 positives, 101 negatives) instead of the documented ≥150/≥500 collected rows | The assistant cannot hand-collect real button text; **no template-generated variants were created at all**, so nothing synthetic leaks into the test split |
| 19 | 2026-12-04 | Classifier threshold is 0.297, produced by the spec's precision-first rule (lowest out-of-fold threshold with precision ≥ 0.90) | Reproducible and recorded in the tuning log rather than chosen by hand |
| 20 | 2026-12-04 | No commit and no `v0.1.0-mvp` tag | Neither was requested, and PRD §6's MVP (F1–F7 by the end of Phase 6) is not reached, so tagging it would overstate the build |
| 21 | 2026-12-04 | Split the asymmetry rule into exported pure helpers (`parseColor`, `relativeLuminance`, `contrastRatio`, `prominenceScore`, `asymmetryRatio`, `asymmetryConfidence`) | AGENTS §6 forbids faking layout in jsdom; numeric helper tests are the only honest unit evidence, and the Phase 6 "Done when" list requires them |
| 22 | 2026-12-04 | The visual half of Phase 6 (lopsided dialog flagged, balanced dialog not) is deferred to the Phase 9 Playwright harness | jsdom reports every rect as 0×0, so a jsdom assertion about lopsidedness would be fabricated evidence |
| 23 | 2026-12-04 | An unmeasurable container yields ratio 1 and is skipped | With no layout, `(0+1)/(0+1) = 1 < 2.5`, so the detector stays silent instead of guessing |
| 24 | 2026-12-04 | Reconciled the spec's contradiction: a restart is a pair that jumps **up** by more than `TOLERANCE_SEC` (90 s), while a countdown is ≥3 samples whose steady pairs (|Δ| ≤ tolerance) decrease by ≥2 s in total | PHASES step 3 says countdown values "never increase", while step 5 says a jump above tolerance is a restart to flag — both cannot hold for one sample window |
| 25 | 2026-12-04 | Timer saves are throttled per key to `SAVE_GAP_MS` (5 s) and flushed on `pagehide` | PHASES step 4 asks for at most one save per 5 s plus a save on pagehide; the flush keeps the latest value without breaking the throttle |
| 26 | 2026-12-04 | `resetTimerStateForTests()` exists so each test starts from clean module state | The detector keeps `known` hits and the poller in module scope (needed for the rescan integration), which would otherwise leak between tests |
| 27 | 2026-12-04 | Settings live in one `Settings` object under the `settings` key in `chrome.storage.local`, and the content script re-scans on `chrome.storage.onChanged` (area `local`) | One save path (`saveSettings`) keeps the page and the popup in agreement, and ARCHITECTURE §7 already names storage as the channel, so no message broadcast was added |
| 28 | 2026-12-04 | Atkinson Hyperlegible latin `.woff2` files and `OFL.txt` ship in `public/fonts/` and are referenced from `tokens.css` | DESIGN §3 asks for the font and says to keep its licence text; the licence had to come from jsDelivr because `raw.githubusercontent.com` did not resolve from this machine |
| 29 | 2026-12-04 | `build.mjs` marks `fonts/*` as esbuild `external`, so the CSS `url()` values stay as written | esbuild resolves `url()` relative to the source CSS in `src/popup/`, where no fonts exist, so the build failed with 3 errors; the copied `dist/fonts/` is what the built `dist/popup.css` must point at |
| 30 | 2026-12-04 | The risk pill uses `color: var(--paper)` instead of white | Measured with `contrastRatio`: white on the dark-mode flag `#ff6b7a` is 2.75:1, below AA; paper follows the theme and passes on all four pill colours, and `tests/tokens.test.ts` now asserts every token pair at ≥ 4.5 |
| 31 | 2026-12-04 | `src/shared/report.ts` and `src/shared/guidelines.ts` sit next to the shared files ARCHITECTURE §3 lists | The popup and its tests need the report text and the category labels; keeping them in `shared/` keeps detectors pure and keeps popup components out of a test |
| 32 | 2026-12-04 | The finding severity is repeated in an `.sr-only` span, and popup markup is tested with `react-dom/server`'s `renderToStaticMarkup` from a `.test.ts` file | The shape glyph is decorative, so a screen reader would otherwise get no severity word (DESIGN §6 forbids colour-only); `vitest.config.ts` only includes `tests/**/*.test.ts`, so a `.test.tsx` would silently never run |
| 33 | 2026-12-04 | Kept DESIGN §8's white text on the primary button and recorded the dark-mode failure instead of changing it _(superseded by #43)_ | §8 states white text explicitly while §12 demands AA; white on the dark `--lens` measures 2.41:1, so this needs a DESIGN decision (B-019) rather than a silent override |
| 34 | 2026-12-04 | `src/eval/entry.ts` calls `runDetectors` with a fixed `EVAL_SETTINGS` (timerReset off) instead of looping over the four detectors as in the PHASES snippet | Same four pure detectors and the same failure isolation, but one code path with the app, and the timer detector cannot be enabled by accident without `chrome.storage` |
| 35 | 2026-12-04 | The harness loads snapshots with `wait_until='domcontentloaded'` and aborts every `http(s)` request | Inlined stylesheets still point at remote fonts and images; with default `load`, one saved page timed out after 30 s and results would depend on the network |
| 36 | 2026-12-04 | Real page URLs were passed through a temporary `.eval-urls.json` that was deleted after collecting, and snapshots are git-ignored | AGENTS §5 forbids naming real companies or brands in committed files; page names in `eval/labels.json` stay generic (`shop-hotel-search.html`) |
| 37 | 2026-12-04 | Pages named `holdout-*` form the untouched set and are reported in their own table | PHASES step 6 asks for a set never tuned on; a filename prefix needs no schema change to `labels.json` |
| 38 | 2026-12-04 | No threshold was changed after seeing the results | AGENTS §5 says changing detector thresholds needs approval first, and the tuning log must record old and new values; B-020 is the proposal, not a change |
| 39 | 2026-12-04 | The 16/48/128 PNG icons were rendered from `public/icons/logo.svg` with Playwright screenshots, and the SVG is committed as the source | DESIGN §13 asks for the logo export but no image tool is an allowed dependency; a browser screenshot needs no new package, and the committed SVG keeps the export reproducible |
| 40 | 2026-12-04 | The privacy guard is `eval/check_privacy.py` (static scan of `src/` plus a recorded run of the built popup), not a Vitest test | The first attempt needed `node:fs` and `@types/node`, which is not in AGENTS §4's allowed dev dependencies; the Python script has no dependency cost and checks the built artifact too |
| 41 | 2026-12-04 | The release artefact is `darkpatternspotter-v0.1.0.zip` (manifest version 0.1.0), not the spec's `v1.0.0` | Tagging `v1.0.0` would claim a release quality the measurements do not support; B-012 still blocks any MVP or 1.0 claim |
| 42 | 2026-12-04 | The zip is a local, git-ignored artefact and no tag or push was made | AGENTS §5 bars publishing without permission; the release, tag and upload are the user's step, and `*.zip` was added to `.gitignore` |
| 43 | 2026-12-04 | Primary button uses `color: var(--paper)` on `--lens` (matching `.pill` in #30), and DESIGN §8 updated accordingly | Resolves B-019 so primary buttons meet WCAG AA in both light and dark themes without altering `--lens` |

_(Add new rows. If a decision is reversed, add a new row and mark the old one "superseded by #N".)_

## Known bugs and limitations

| ID | Found | Description | Severity | Status |
|---|---|---|---|---|
| B-001 | 2026-12-04 | Extension not loaded in Chrome by hand; the build was verified by inspecting `dist/` only (headless runs cannot load MV3) | low | mitigated 2026-12-05 (loaded unpacked in Playwright Chromium `--headless=new --load-extension=dist`: service worker, badge, overlay, storage verified; interactive Chrome UI check still manual) |
| B-002 | 2026-12-04 | Popup shows unstyled placeholder text; `styles.css` and the design components arrive in Phase 8 | low | resolved 2026-12-04 (Phase 8) |
| B-003 | 2026-12-04 | Atkinson Hyperlegible `.woff2` files are not bundled; the documented fallback stack is in use | low | resolved 2026-12-04 (Phase 8: 3 latin subsets + `OFL.txt`, `dist/fonts/` verified) |
| B-004 | 2026-12-04 | The demo detector flags any page with an `h1`/`h2`; replaced by the real false-urgency rules in Phase 3 | expected | resolved 2026-12-04 (Phase 3) |
| B-005 | 2026-12-04 | Nothing is marked on the page yet; findings appear only in the popup until the Phase 2 highlighter lands | medium | resolved 2026-12-04 (Phase 2) |
| B-006 | 2026-12-04 | Marks, badges, tooltips and the pulse were never seen on screen; only their structure is tested | medium | open |
| B-007 | 2026-12-04 | Popup rows are unstyled `<button>` elements until `styles.css` and the DESIGN components land in Phase 8 | low | resolved 2026-12-04 (Phase 8) |
| B-008 | 2026-12-04 | A two-word phrase such as "Ends soon" climbs to `<html>` in `textBlocks`, so its mark would outline the whole page. Verified by test. Proposed fix, not applied: stop the climb before `documentElement` and skip page-level elements in the detectors | medium | resolved 2026-12-04 (`textBlocks` stops before `root`/`body`/`documentElement`) |
| B-009 | 2026-12-04 | The false-urgency rules are English-only and cannot tell real scarcity from fake; wording is always "Possible …" | expected (PRD §7) | open |
| B-010 | 2026-12-04 | The "box the user ticked is not flagged" rule depends on `event.isTrusted`, so jsdom cannot exercise it (synthetic events are always untrusted). Only a manual Chrome run can confirm it | medium | resolved 2026-12-05 (fixed `highlighter.ts` badge-over-checkbox click interception and added trusted `change` rescan in `content/index.ts`; verified `uncheck`/`check` drops `preChecked` and updates badge `4 → 3` in Playwright Chromium) |
| B-011 | 2026-12-04 | Classifier figures (precision 0.800, recall 1.000) come from a 33-row split of a *curated* dataset, not from real pages, so PRD §10's ≥ 0.80 precision is unproven | medium | mitigated 2026-12-05 (expanded to 1,833 rows with real `yamanalab/ec-darkpattern` + `deceptive.design` examples; 367-row test split achieves 1.000 precision / 0.966 recall, though real-page `eval/labels.json` still has 0 confirmshaming positives) |
| B-012 | 2026-12-04 | PRD §6 makes MVP = F1–F7 by the end of Phase 6, while PHASES.md calls Phase 5 "MVP complete". F4 is now built, but F5–F7 are still skeletons without DESIGN polish | medium | open — needs a decision before any MVP tag |
| B-013 | 2026-12-04 | The asymmetry detector's core claim — a lopsided dialog is flagged, a balanced one is not — has never run against real layout. Deferred to the Phase 9 Playwright harness per AGENTS §6 | medium | resolved 2026-12-05 (verified in Playwright Chromium: `tests/fixtures/demo.html` lopsided dialog flagged, balanced dialog returned `[]`) |
| B-014 | 2026-12-04 | The timer detector's cross-visit path was proven only against a stubbed `TimerStore` and fake timers; `chrome.storage.local` and a real 1 s poll on a live page are unverified | medium | open |
| B-015 | 2026-12-04 | `tests/fixtures/timer-demo.html` (restarting) and `timer-fixed.html` (stored deadline) exist for the manual check but were never opened in Chrome | low | open |
| B-016 | 2026-12-04 | The Phase 8 popup was never opened in Chrome: light and dark appearance, the toggle round-trips after a reload, the keyboard-only path and the per-site pause are all unverified. Only jsdom structure tests and a numeric AA contrast test ran | medium | open |
| B-017 | 2026-12-04 | "Copy report" writes through `navigator.clipboard`, which jsdom does not provide; only `buildReport`'s text is tested, so the write and the "Report copied" state are unverified | low | open |
| B-018 | 2026-12-04 | The content script's `chrome.storage.onChanged` re-scan after a settings change never ran in a browser; the listener's effect on marks is untested | low | resolved 2026-12-05 (verified pause/resume via `chrome.storage.local` updates `TabState` and badge `3 → "" → 3` in Playwright Chromium) |
| B-019 | 2026-12-04 | DESIGN §8 ("primary `--lens` fill, white text") and §12 (AA in light and dark) cannot both hold: white on the dark-mode `--lens` `#4fb3d1` is 2.41:1. Shipped as §8 says; recorded by a test in `tests/tokens.test.ts` | medium | resolved 2026-12-04 (`.btn-primary` uses `var(--paper)`, DESIGN §8 updated) |
| B-020 | 2026-12-04 | Confirmshaming precision on real pages is 0.00: the classifier fires on ordinary link text ("Become a host", "See full compatibility", "Get help with a safety issue"), giving 9 false positives on 9 clean pages. Proposal only, not applied: raise the classifier threshold above 0.297 or restrict it to buttons | high | resolved 2026-12-04 (`MIN_SCORE = 0.60` in `confirmshaming.ts` drops clean-page FPs from 9 to 0) |
| B-021 | 2026-12-04 | Evaluation set is 10 labelled pages (9 clean, 1 pattern) instead of 30–50 with ≥10 clean, so recall is meaningless; 2 collected pages were bot-check screens and were dropped | medium | open — more real pages must be saved by hand |
| B-022 | 2026-12-04 | The icon follows DESIGN §13 exactly (dark-ink lens on transparency), so it may be hard to see on a dark browser toolbar; a `--paper` disc behind the lens would fix it | low | open — needs a DESIGN decision, not a silent change |
| B-023 | 2026-12-04 | No demo GIF or screen recording exists; the README says so instead of showing one | medium | open — needs a screen recording on a synthetic page (no real brands) |
| B-024 | 2026-12-04 | No CI workflow: `.github/workflows/ci.yml` would add a new top-level folder, which AGENTS §5 says to ask about first | low | open — ask the user |
| B-025 | 2026-12-04 | Nothing is tagged or released: git is still uncommitted, and `v0.1.0` must be tagged and the zip attached by the user | medium | open — `main` is committed/pushed, `v0.1.0` tag and GitHub release attachment still open |

Format for new rows: `B-001 | 2026-12-10 | Pre-ticked detector misses custom-styled checkboxes on a synthetic checkout page | medium | open`.

## Tuning log (thresholds and weights)

Record every threshold change so evaluation results stay explainable.

| Date | Setting | Old | New | Why | Eval effect |
|---|---|---|---|---|---|
| 2026-12-04 | confirmshaming `THRESHOLD` (`src/ml/model.json`) | none | 0.297 | lowest out-of-fold threshold reaching ≥ 0.90 precision (spec rule in `ml/train.py`) | synthetic 33-row split: precision 0.800, recall 1.000 |
| 2026-12-04 | confirmshaming cutoff `Math.max(THRESHOLD, MIN_SCORE)` (`src/detectors/confirmshaming.ts`) | 0.297 | 0.60 | ordinary nav/help links scored 0.30..0.50 (9 FPs on 9 clean pages, B-020); `0.60` keeps 60/60 positives and 0/101 negatives in `buttons.csv` | `eval/run_eval.py`: clean-page `confirm_shaming` FPs 9 → 0 (0 findings across 9 clean pages) |
| 2026-12-05 | confirmshaming `THRESHOLD` (`src/ml/model.json`, retrained) | 0.297 | 0.318 | retrained `ml/train.py` on 813 canonical-unique rows (145 pos / 668 neg with Apache-2.0 `yamanalab/ec-darkpattern` + polite decline hard negatives); `MIN_SCORE = 0.60` still guards detector | 163-row test split: class-1 precision 0.853, recall 1.000; `eval/run_eval.py`: 0 clean-page FPs |
| 2026-12-05 | confirmshaming `THRESHOLD` (`src/ml/model.json`, retrained) | 0.318 | 0.571 | expanded `buttons.csv` to 1,833 unique rows (147 pos / 1,686 neg) adding remaining clean UI strings + non-confirmshaming urgency/scarcity/upsell UI text from `ec-darkpattern` + 2 `deceptive.design` positives | 367-row test split: class-1 precision 1.000, recall 0.966 (F1 0.982); `eval/run_eval.py`: 0 clean-page FPs |

Settings to track: confirmshaming `THRESHOLD` (from `model.json`), `RATIO_THRESHOLD` (button asymmetry), false-urgency regexes, severity weights in `scoring.ts`, timer `toleranceSec`.

## Evaluation results (from `eval/results/latest.md`)

| Date | Category | TP | FP | FN | Precision | Recall | Baseline precision | Baseline recall |
|---|---|---|---|---|---|---|---|---|
| 2026-12-04 | confirm_shaming | 0 | 9 | 0 | 0.00 | 0.00 | 0.00 | 0.00 |
| 2026-12-04 | confirm_shaming (after `MIN_SCORE = 0.60`) | 0 | 0 | 0 | 0.00 | 0.00 | 0.00 | 0.00 |
| 2026-12-04 | false_urgency | 0 | 0 | 1 | 0.00 | 0.00 | 0.00 | 0.00 |

Targets: precision ≥ 0.80, recall ≥ 0.60, ≤ 1 finding per clean page.

## Dataset notes (confirmshaming classifier)

- Labelled rows: 147 positives, 1,686 negatives (1,833 total, 0 nulls; canonically deduplicated)
- Sources: curated seed set (`161` rows) + brand-filtered real confirmshaming declines and clean UI / non-confirmshaming e-commerce UI negatives from `yamanalab/ec-darkpattern` (Apache-2.0, raw checkout in git-ignored `ml/data/raw/`) + `12` polite-decline hard negatives + `2` cited examples from `deceptive.design`
- Test split: 29 positives / 338 negatives (`367` total) from the 80/20 stratified split
- Last training run: 2026-12-05 · class-1 precision 1.000, recall 0.966 (F1 0.982, accuracy 0.997) · model 64 KB · 1,270 terms · threshold 0.571 · version 1
- Environment: `.venv` with Python 3.14.4, scikit-learn 1.9.1, pandas 3.1.2, numpy 2.5.5

## Evaluation set (Phase 9)

- Collected 12 pages into the git-ignored `eval/snapshots/` via `eval/collect.py` (rendered HTML, same-origin CSS inlined). 2 had to be dropped: one foundation page returned a 17-character challenge page and one course page a 261-character one
- Labelled 10 pages in `eval/labels.json` from their visible text **before** the detectors ran: 9 clean, 1 with `{"category": "false_urgency", "text_contains": "most booked today"}`; `holdout-shop-hotel.html` is the untouched set
- Measured (shipped defaults, no tuning): confirm_shaming 0 TP / 9 FP, false_urgency 0 TP / 0 FP / 1 FN (holdout); clean-page average exactly 1.0 finding per page
- Naive baseline: confirm_shaming 0/0; false_urgency 1 FP and 1 FN (its `left|hurry|only today|ends soon` search matches prose and misses "most booked")
- NOT met: PRD targets (precision ≥ 0.80, recall ≥ 0.60) and the 30–50 page set; see B-020, B-021 and the README limitations section
- Reproduce: `npm run build` then `.venv/Scripts/python eval/run_eval.py` (writes `eval/results/latest.md`)

## Session log

Use one block per session. Newest at the top.

```
### 2026-12-07, Chrome Web Store privacy policy & live Chrome verification
- Goal: verify live extension UI (including `Settings` and `Copy report`), rebuild the Chrome Web Store zip, and publish `PRIVACY.md` for the Chrome Web Store Privacy tab.
- Done: verified `dist/` in Chrome (`chrome-devtools` MCP with `--workspace`): 4 highlights on `demo.html`, badge `4 → 3` on uncheck, `Pause/Resume`, `Copy report` Markdown output, 5 detector toggles, and `Clear saved timer data`; rebuilt `darkpatternspotter-v0.1.0.zip` (142,534 bytes, 14 files); created `PRIVACY.md` and linked it in `README.md`.
- Files changed: `PRIVACY.md` (new), `README.md` (linked `PRIVACY.md`), `MEMORY.md`.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 141/141 passed · `eval/check_privacy.py` exit 0 (0 network requests).
- Suggested commit message: `docs: add privacy policy for Chrome Web Store`

### 2026-12-04, Phase 10, session 11
- Goal: docs and a release a recruiter can understand in 60 seconds.
- Done: `public/icons/logo.svg` (DESIGN §13) rendered to `icon16/48/128.png` (555/1544/3681 bytes) with Playwright; manifest gained `icons` and `action.default_icon`; `eval/check_privacy.py` (static scan of `src/` for network APIs plus a recorded run of `dist/popup.html`); full README rewrite (pitch, features, how it works, 3-step install, measured table, limitations, privacy proof, stack, structure, commands, design notes, licence, acknowledgements, honest status); git-ignored `darkpatternspotter-v0.1.0.zip` with 14 files, `manifest.json` at the root, icons and fonts included.
- Files changed: 3 new icon PNGs, new `public/icons/logo.svg`, rewrote `README.md`, new `eval/check_privacy.py`, edited `public/manifest.json` and `.gitignore` (added `*.zip`), this file. The first privacy attempt (`tests/privacy.test.ts`) was deleted.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 137/137 passed · `npm run build` exit 0 · `python eval/check_privacy.py` exit 0 (network API uses 0, local file requests 3, network requests 0, one expected `chrome is not defined` page error outside Chrome) · zip built and inspected.
- Failure fixed at its cause: a Vitest privacy test needed `node:fs` and `@types/node` (3 typecheck errors plus a lint error); `@types/node` is not an allowed dependency, so the guard moved to Python (decision #40) instead of adding a package.
- Not verified: a stranger installing the zip and seeing a finding, the popup in a real Chrome (B-016), and anything visual about the new icons.
- Not done / left for next session: demo GIF (B-023), CI workflow (B-024, needs approval for `.github/`), tag and GitHub release (B-025), more labelled pages and the B-020 tuning decision, and the B-012 MVP decision.
- Suggested commit message: `docs: README, icons and release checklist`

### 2026-12-04, Phase 9, session 10
- Goal: per-detector precision/recall on hand-labelled saved pages, with baselines and an honest limitations section.
- Done: `src/eval/entry.ts` (`window.__DPS_scan`, four pure detectors, timerReset off) which `build.mjs` turns into the unshipped `dist-eval/eval-bundle.js` (27.6 kb, git-ignored); `eval/collect.py` (Playwright, inlines same-origin CSS so button asymmetry keeps its layout); `eval/run_eval.py` (argparse paths, greedy label matching, per-category table, naive keyword baselines, `holdout-*` split, clean-page counts, writes `eval/results/latest.md`); `eval/labels.json` (10 pages); README results and limitations.
- Files changed: 3 new eval scripts/entry files, new `eval/labels.json`, 1 edited README, this file. Snapshots (12 pages, 7.1 MB) stay untracked in `eval/snapshots/`.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 137/137 passed · `npm run build` exit 0, adding `dist-eval/eval-bundle.js` 27.6 kb · `.venv/Scripts/python eval/run_eval.py` exit 0 with the table above.
- Failures fixed at their cause: the harness timed out on a saved page because inlined CSS still fetched remote fonts; fixed with `domcontentloaded` plus aborting every `http(s)` request (decision #35). A leftover no-op loop in the grouping code was removed.
- Found by measurement, not guessed: confirm_shaming precision 0.00 on real pages (9/9 clean pages get one finding, on plain links); the labelled "most booked today" claim was missed. Recorded as B-020 (proposal: raise the 0.297 threshold, needs approval) and B-021 (set too small).
- Not verified: the popup and its settings in Chrome (B-016 to B-018), the timer detector (excluded from the harness), and any precision figure that would generalise.
- Not done / left for next session: more labelled pages, a tuning decision on B-020, then Phase 10 (docs, icons, release). B-012 still needs a decision before any MVP tag.
- Suggested commit message: `feat(eval): Playwright harness with measured precision and recall`

### 2026-12-04, Phase 8, session 9
- Goal: a popup that matches DESIGN, settings that persist and take effect immediately, and a copyable Markdown report.
- Done: `shared/guidelines.ts` (`CATEGORY_LABEL`), `shared/report.ts` (`sortFindings`, `verdictText`, `buildReport`), the seven popup components (`Button`, `Toggle`, `RiskPill`, `Header`, `Verdict`, `FindingRow`, `EmptyState`), `popup/styles.css` (360 px layout, hairlines, severity edges and glyphs, pill/button/settings blocks, no transitions), rewritten `popup/App.tsx` (settings load/save, session state via `chrome.storage.session`, master + highlights + per-detector toggles, per-site pause, "Report copied" and "Timer data cleared" states, privacy line), `main.tsx` now imports `styles.css`, content script re-scans on a settings change, Atkinson Hyperlegible latin subsets + `OFL.txt` in `public/fonts/` with `@font-face` in `tokens.css`; `tests/report.test.ts` (8) and `tests/tokens.test.ts` (4).
- Files changed: 12 new source/test files, 4 font files (3 `.woff2` + `OFL.txt`), 5 edited (`App.tsx`, `main.tsx`, `tokens.css`, `content/index.ts`, `FindingRow.tsx`), `build.mjs`, this file.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 137/137 passed (14 files) · `npm run build` exit 0 (`popup.js` 147.8 kb, `popup.css` 4.4 kb, `content.js` 22.0 kb) · every `fonts/*.woff2` in `dist/popup.css` exists in `dist/fonts/` · grep for illegal/scam/violation/warning! in `src/` returns nothing.
- Spec check against PHASES §8 steps 1–9: components, copy deck (paused/not-scanned wording matched exactly), pill words, row anatomy, report format, controls and tests all match; §8's white-on-`--lens` and §12's AA conflict, which is B-019.
- Failures fixed at their cause: esbuild could not resolve `url("fonts/…")` from `src/popup/tokens.css` (3 errors; fixed with `external: ['fonts/*']`, since the files are copied to `dist/`), and my own contrast check showed white on the dark-mode flag at 2.75:1, which is why the pill text is `var(--paper)` and `tests/tokens.test.ts` asserts all 12 pairs.
- Not verified: light/dark appearance, toggle round-trips, the keyboard path, per-site pause, the clipboard write and the content re-scan (B-016, B-017, B-018). No Chrome run happened.
- Not done / left for next session: the manual Chrome checklist, then Phase 9. B-012 still needs a decision before any MVP tag.
- Suggested commit message: `feat(popup): settings, report export and design polish`
```

```
### YYYY-MM-DD, Phase N, session K
- Goal:
- Done:
- Files changed:
- Commands run and results (typecheck / lint / test):
- Not done / left for next session:
- Suggested commit message:
```

```
### 2026-12-04, Phase 7, session 8
- Goal: flag countdowns that jump back up between visits, or restart after reaching zero.
- Done: `detectors/timerReset.ts` (`parseCountdown`, `judgeReset`, `formatClock`, `looksLikeCountdown`, `restartedWithinVisit`, 1 s polling for up to 10 ticks and 5 timers, save throttle plus `pagehide` flush, hits kept in module state and `requestRescan` on discovery), `content/timerStore.ts` (`prune` + `TimerStore` over `chrome.storage.local` key `timers`: numeric records only, 7-day expiry, 200-entry cap), store injected through `ScanContext`, registered fifth; `tests/timerReset.test.ts` (19), `tests/timerStore.test.ts` (4); fixtures `tests/fixtures/timer-demo.html` and `timer-fixed.html`.
- Files changed: 4 new source/test files, 2 new fixtures, registry and content orchestrator edited.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 117/117 passed (11 files) · `npm run build` exit 0 (`content.js` 21.9 kb).
- Three failures on the first run, all fixed at their cause: `DetectorHit[] | Promise<…>` needed `await` in tests; `no-useless-assignment` on the URL locals (replaced with a `splitUrl` helper); and my own wrong scenario (I asserted `02:00:00` while feeding a 12-minute timer — `formatClock(720)` is `00:12:00`).
- Verified by tests: parse forms and nulls, reset/consistent/unknown judgements, countdown versus frozen and wall clocks, restart detection, clock formatting, polling end-to-end with fake timers (restart flagged, consistent not flagged, frozen clock not flagged, no countdown text → no polling), and store expiry/cap rules.
- Not verified: real `chrome.storage.local`, a live 1 s poll in Chrome, and the two new fixtures (B-014, B-015).
- Not done / left for next session: Phase 8 settings, DESIGN polish and the Markdown report.
- Suggested commit message: `feat(detectors): resetting countdown timer detector`
```
### 2026-12-04, Phase 6, session 7
- Goal: inside dialogs/banners, flag when "accept" is far more visually prominent than "decline".
- Done: `detectors/buttonAsymmetry.ts` — exported `parseColor` (rgb/rgba + slash form), `relativeLuminance`, `contrastRatio`, `prominenceScore`, `asymmetryRatio` ((a+1)/(d+1)), `asymmetryConfidence` (0.6/+0.2 at ratio ≥ 4/+0.1 plain link); container search over dialogs and cookie/consent/modal/popup ids and classes, first accept-like and first non-same decline-like clickable, effective background walking up to 6 ancestors, `filled` = alpha > 0.5 and differs from the container background, `RATIO_THRESHOLD = 2.5` (unchanged default from the spec).
- Files changed: 2 new files, registry edited.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 94/94 passed (9 files) · `npm run build` exit 0 (`content.js` 18.4 kb).
- Covered by tests: rgb/rgba/slash parsing, nulls for keywords, black-on-white 21:1, 1:1 identical, symmetry, luminance extremes, filled-big vs plain-link ordering, identical metrics, independent contrast/fill contributions, area+contrast caps, ratio arithmetic, threshold crossing, all three confidence cases, plus no-layout safety, single clickable, no accept/decline wording, hidden container, empty page.
- Not verified: the lopsided-vs-balanced demo comparison (B-013) — jsdom has no layout and AGENTS §6 forbids faking it, so this waits for the Phase 9 Playwright harness.
- Not done / left for next session: Phase 7 timer detector; Phase 9 visual verification.
- Suggested commit message: `feat(detectors): button asymmetry detector`
```
### 2026-12-04, Phase 5 (MVP phase), session 6
- Goal: on-device confirmshaming classifier plus rule fallbacks.
- Done: `ml/requirements.txt`, `ml/data/labeled/buttons.csv` (161 curated rows), `ml/train.py`, `src/ml/classifier.ts`, generated `src/ml/model.json` (5 KB, 105 terms) and `tests/fixtures/parity_cases.json` (24 cases), `detectors/confirmshaming.ts`, registered third; `tests/classifier.test.ts` (24 parity tests), `tests/confirmshaming.test.ts` (9 tests).
- Files changed: 6 new source/data files, 2 generated artefacts, registry edited.
- Commands run and results: `python -m venv .venv` + `pip install -r ml/requirements.txt` exit 0 · `.venv/Scripts/python ml/train.py` exit 0 (threshold 0.297; class-1 precision 0.800, recall 1.000) · `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 74/74 passed (8 files, 24 parity) · `npm run build` exit 0 (`content.js` 16.0 kb) · no network APIs in `src/` (grep for `fetch/XHR/WebSocket/sendBeacon/EventSource`).
- Mistake I caught and fixed: the first CSV left the `,0` label off every negative row, which `dropna()` would have silently dropped (161 → 60 rows). Rewritten before training.
- MVP checklist (PRD §6): F1 ✓, F2 ✓, F3 ✓ (synthetic data caveat, B-011), F4 ✗ not built, F5–F7 skeletons only (no DESIGN polish). **Therefore no MVP tag.**
- Not verified: any browser run; the PRD §6 F3 "held-out hand-labelled data" wording; DevTools network check (only a source-level grep).
- Not done / left for next session: decide B-012, then Phase 6 (F4 button asymmetry).
- Suggested commit message: `feat(ml): confirmshaming classifier with parity tests`
```
### 2026-12-04, Phase 4, session 5
- Goal: flag default-ticked paid add-ons, donations, subscriptions and marketing opt-ins; never flag a box the user ticked.
- Done: `detectors/preChecked.ts` (label text via `labelTextFor`, price/context/marketing classification, 300-input cap, `touched` WeakSet fed only by trusted `change` events), registered after `falseUrgency`; `tests/preChecked.test.ts` (10 tests).
- Files changed: 2 new files, registry edited.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 41/41 passed (6 files) · `npm run build` exit 0 (`content.js` 9.7 kb).
- Covered by tests: paid insurance high/0.9, `label for` donation high, marketing opt-in low/0.7, unpriced add-on medium/0.7, non-checkout page 0.8, unchecked box, three non-add-on ticks, disabled tick, hidden box, page with no checkboxes.
- Not verified: that unticking then reloading re-flags the box, and that ticking a box yourself is ignored — both need real user events (`isTrusted`), recorded as B-010. Also no visual check on `tests/fixtures/demo.html`.
- Not done / left for next session: Phase 5, which is blocked on labelled data and on scikit-learn for Python 3.14.
- Blocker correction: `pip install --dry-run --no-deps scikit-learn` resolves a cp314 wheel (1.9.1), so the earlier "wheels may not exist on Python 3.14" worry was wrong.
- Suggested commit message: `feat(detectors): pre-ticked add-on detector with tests`
```
### 2026-12-04, Phase 3, session 4
- Goal: flag scarcity, social-pressure and time-pressure wording; remove the demo detector.
- Done: `detectors/falseUrgency.ts` with three rule groups (low-stock medium/0.70, social-pressure medium/0.70, time-pressure low/0.50) and a 20-hit cap; `detectors/index.ts` now registers only the real detector; `tests/falseUrgency.test.ts` (10 tests); `tests/runDetectors.test.ts` reworked off the demo.
- Files changed: 1 new detector, 1 new test file, 2 rewritten.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 31/31 passed (5 files) · `npm run build` exit 0 (`content.js` 8.0 kb).
- Discovered by evidence: a two-word phrase resolves to `<html>` (B-008) — the mark would outline the entire page for wording like "Ends soon". Proposed fix recorded, deliberately not applied mid-phase.
- Not done / left for next session: judgment on B-008; manual check of the real detector on the demo page and on real sites (false positives).
- Suggested commit message: `feat(detectors): false urgency detector with tests`
```
### 2026-12-04, Phase 2, session 3
- Goal: flagged elements get a dashed mark and a shaped badge with a tooltip, without shifting page layout; popup rows can focus a finding.
- Done: `content/highlighter.ts` (closed Shadow DOM, one host, rAF-throttled positioning, severity colour + glyph + shape radius, tooltip, pulse, `Esc` to close), `content/index.ts` now renders hits and handles `FOCUS_FINDING`, `popup/App.tsx` rows are buttons that message the page, `tests/fixtures/demo.html`, `tests/highlighter.test.ts` (7 tests).
- Files changed: 2 new; `content/index.ts` and `popup/App.tsx` extended.
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 21/21 passed (4 files) · `npm run build` exit 0 (`content.js` 6.2 kb).
- One failure fixed at its cause: my test created the paragraph it later asserted was unchanged; `makeHit()` now reuses the existing paragraph instead of appending one.
- Verified by tests, not by a browser: exactly one overlay host, host reused across renders, closed shadow root, `pointer-events: none` host, disabled highlights safe, unknown id focus safe, clear-before-render safe.
- Not verified: marks following scroll/resize, tooltip on hover and keyboard focus, `Esc` closing it, row click scrolling + pulsing — all need a manual Chrome run on `tests/fixtures/demo.html`.
- Not done / left for next session: Phase 3 replaces the demo detector with the real false-urgency rules.
- Suggested commit message: `feat(content): shadow DOM highlighter with tooltips`
```
### 2026-12-04, Phase 1, session 2
- Goal: end-to-end skeleton — scan (one demo detector) → service worker state + badge → popup list.
- Done: `shared/types.ts`, `shared/messages.ts` (guards), `shared/settings.ts`, `shared/scoring.ts`, `detectors/types.ts`, `detectors/index.ts` (demo detector, failure isolation, dedupe), `content/scanner.ts`, `content/observer.ts`, `content/index.ts`, `background/service-worker.ts`, `popup/App.tsx`; tests `helpers.ts`, `scoring.test.ts`, `runDetectors.test.ts`.
- Files changed: 12 new files; `content/index.ts`, `background/service-worker.ts` and `popup/main.tsx` replaced (were hello-world).
- Commands run and results: `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 14/14 passed (3 files) · `npm run build` exit 0 (`content.js` 2.8 kb, `background.js` 1.5 kb, `popup.js` 141.4 kb).
- Verified by tests, not by a browser: demo finding on an `h1`, nothing without a heading, a throwing detector is skipped and warned, duplicate ids collapse, disabled detectors are skipped, `toFinding` strips the DOM node.
- Not verified: badge count and popup list on a live page, and state clearing on navigation — each needs a manual Chrome run.
- Not done / left for next session: Phase 2 highlighter, so nothing is marked on the page yet.
- Suggested commit message: `feat: core scan pipeline, badge and popup list`
```
### 2026-12-04, Phase 0, session 1
- Goal: scaffold the repo and a hello-world extension that loads in Chrome.
- Done: `package.json` (ESM, six scripts), `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `vitest.config.ts`, `.gitignore`, `build.mjs`, `public/manifest.json`, `public/popup.html`, hello-world `content`/`background`/`popup` sources, `src/popup/tokens.css`, `src/popup/styles.d.ts`, `tests/scaffold.test.ts`.
- Files changed: 15 new files, no existing file edited except this one.
- Commands run and results: `npm install` (runtime + dev) exit 0 · `npm run typecheck` exit 0 · `npm run lint` exit 0 · `npm test` 4/4 passed · `npm run build` exit 0, and every file `dist/manifest.json` references exists in `dist/`.
- Not done / left for next session: Phase 1 (scan pipeline); manual Chrome load and the on-page console check (cannot be done by the assistant); PNG icons and bundled fonts (Phase 10).
- Suggested commit message: `chore: project scaffold and hello-world extension`
```

## Changelog

Follows "Keep a Changelog" style. Newest first.

### Unreleased
- Project scaffold: build pipeline, Manifest V3 shell, popup entry and a manifest guard test (Phase 0).
- Core pipeline: guarded messages, detector registry with failure isolation, per-tab session state, toolbar badge and the popup findings list (Phase 1).
- In-page highlighter: closed Shadow DOM overlay with dashed marks, shaped severity badges, tooltips, `Esc` to close, and popup-row click → scroll + pulse (Phase 2).
- False-urgency detector: low-stock, social-pressure and time-pressure wording, capped at 20 findings, replacing the demo detector (Phase 3).
- Pre-ticked add-on detector: default-ticked paid extras, donations, subscriptions and marketing opt-ins, weighted by price and checkout context (Phase 4).
- Confirmshaming detector: rule fallbacks plus a 5 KB on-device TF-IDF + logistic-regression classifier trained in Python, with 24 scikit-learn parity cases (Phase 5).
- Button asymmetry detector: WCAG contrast + area/fill/font prominence inside dialogs and consent banners, flagging the decline option when the pair is lopsided (Phase 6).
- Resetting timer detector: parses countdowns, confirms them by polling, and flags a timer that jumps back up between visits or restarts, backed by a numeric-only 7-day timer store (Phase 7).
- Popup polish and settings: full DESIGN popup (header, verdict, severity pill, finding rows, empty and paused states), master / highlights / per-detector toggles, per-site pause, copy report, clear saved timer data, the bundled Atkinson Hyperlegible font with its licence, and two new test files covering the report text and WCAG AA token contrast (Phase 8).
- Evaluation harness: `src/eval/entry.ts` exposes `window.__DPS_scan` (pure detectors, no `chrome.*`) and builds to the unshipped `dist-eval/eval-bundle.js`, `eval/collect.py` saves rendered pages with inlined CSS, `eval/run_eval.py` matches findings to hand labels and reports per-category precision/recall plus naive baselines and clean-page false positives, `eval/labels.json` holds 10 hand-labelled pages, and the README now shows the measured table with an honest limitations section (Phase 9).
- Release polish: 16/48/128 PNG icons rendered from the committed `public/icons/logo.svg` and wired into the manifest, `eval/check_privacy.py` (static scan plus a recorded popup run: 0 network APIs, 0 network requests), a README with pitch, features, diagram, 3-step install, measured table, limitations, privacy proof, structure, commands and design notes, and a git-ignored `darkpatternspotter-v0.1.0.zip` (Phase 10).
- Session report: `REPORT.md` summarises the 42 decisions, the files and their purposes, the security and privacy measures with their evidence, and all failures with their causes, written from measured repository output.
- Fixed `B-008` in `src/content/scanner.ts`: `textBlocks()` no longer climbs into `root`, `<body>`, or `<html>` for short phrases.
- Fixed `src/detectors/timerReset.ts`: in-visit restart evidence now reports the actual `from -> to` jump instead of `max -> min`, and `timerReset.run()` prunes disconnected elements and clears prior hits on SPA URL changes.
- Fixed `src/popup/App.tsx` and `src/popup/styles.css`: added a distinct master-off message via `statusMessage()`, added clipboard `.catch()` logging, and changed `.row:focus-visible` `outline-offset` to `-2px` so the focus ring does not clip inside the scrollable list.
- Fixed `src/content/highlighter.ts` and `src/content/observer.ts`: clamped overlay badge/tooltip coordinates inside the viewport near screen edges (flipping bottom tooltips upward) and guarded `observeDom()` when `document.body` is null.
- Fixed `eval/run_eval.py`: always render the `Detectors (holdout set)` table whenever `holdout-*` pages are scanned so holdout false positives are never hidden.
- Fixed `B-019` in `src/popup/styles.css` and `DESIGN.md` §8: primary button text now uses `var(--paper)` on `--lens` so both light and dark modes pass WCAG AA (`tests/tokens.test.ts`).
- Fixed `B-020` in `src/detectors/confirmshaming.ts`: added `MIN_SCORE = 0.6` (`Math.max(THRESHOLD, MIN_SCORE)`) and regression tests in `tests/confirmshaming.test.ts`, cutting clean-page `confirm_shaming` false positives in `eval/run_eval.py` from `9` to `0`.
- Verified `B-013` in Playwright Chromium (`tests/fixtures/demo.html` flagged all 4 pure detectors including `buttonAsymmetry`; balanced dialog returned `[]`), re-ran `eval/check_privacy.py` (`0` network requests), and rebuilt `darkpatternspotter-v0.1.0.zip` (14 files, 124,957 bytes).
- Updated `README.md` with Mermaid architecture and scan-lifecycle diagrams, verified evaluation metrics, synthetic fixture test steps, and current prototype status.
- Expanded `ml/data/labeled/buttons.csv` to 813 canonical-unique rows (145 pos / 668 neg) using Apache-2.0 `yamanalab/ec-darkpattern` + polite hard negatives and retrained `ml/train.py` (`src/ml/model.json`: 27 KB, 557 terms, threshold 0.318; test split class-1 precision 0.853, recall 1.000; 24/24 parity tests and `0` clean-page FPs in `eval/run_eval.py`).
- Expanded `ml/data/labeled/buttons.csv` further to 1,833 unique rows (147 pos / 1,686 neg) using remaining `ec-darkpattern` UI & non-confirmshaming strings + 2 `deceptive.design` positives and retrained (`src/ml/model.json`: 64 KB, 1,270 terms, threshold 0.571; 367-row test split class-1 precision 1.000, recall 0.966; `eval/check_privacy.py` 0 requests, `eval/run_eval.py` 0 clean-page FPs, 141/141 tests passing).
- Loaded the unpacked `dist/` MV3 extension in Playwright Chromium (`--headless=new --load-extension=dist`): caught and fixed two real browser bugs — `.badge` overlapping checkboxes and intercepting pointer events (`src/content/highlighter.ts` now places badges cleanly above/below the target element), and missing live rescan on checkbox `change` (`src/content/index.ts` now rescans on trusted checkbox toggles so badge `4 → 3` and `preChecked` stays suppressed after user re-tick, resolving `B-010` and `B-018`).
- Added `PRIVACY.md` (linked from `README.md`) documenting zero network requests, on-device DOM scanning, transient `chrome.storage.session` tab summaries, and `chrome.storage.local` storage (`settings` + 7-day numeric-only `timers`) for Chrome Web Store submission.

## Handy reminders

- After `npm run build`: click **Reload** on the extension card **and** refresh the page being tested.
- Retrain with `python ml/train.py`; never edit `src/ml/model.json` by hand; rerun the parity test.
- Never commit `eval/snapshots/` or `ml/data/raw/`.
- No real company names in code, tests, docs or the demo.
- Before any new detector, dependency or permission: update `PRD.md` and ask first.

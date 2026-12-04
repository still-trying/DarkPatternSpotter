# DarkPatternSpotter

A Chrome extension that scans the page you're viewing, flags manipulative design tricks (dark patterns), highlights them in place, and explains each one in plain language ("This timer resets when you reload the page"). It also shows a per-page summary, such as "4 possible tricks on this page".

Everything runs on your device. The extension makes **zero network requests**, stores no page text, and keeps only timer numbers (numeric only, 7 days).

> **Status, honestly:** the extension is built and verified by tests, and the evaluation harness runs, but the measured precision is **0.00** on 10 labelled pages (see [How accurate is it](#how-accurate-is-it)). The popup has not been operated by hand in Chrome, no demo GIF is recorded, and CI is not set up. This is a working prototype, not a finished product.

## Features

- **Five detectors**
  - False urgency — low-stock, social-pressure and time-pressure wording.
  - Pre-ticked add-ons — paid extras, donations and marketing opt-ins that are already checked.
  - Confirmshaming — a decline option worded as a guilt trip, from rules plus an on-device classifier.
  - Button asymmetry — the "accept" option is far more prominent than the "decline" option.
  - Resetting timers — a countdown that jumps back up between visits or restarts.
- **In-page highlights** — a dashed mark and a shaped badge (colour, glyph and text, never colour alone) in a closed Shadow DOM, so the page's CSS and layout are untouched.
- **Popup** — a plain-language verdict, findings sorted by severity and confidence, a severity pill, "Resembles: …" for the guideline category, and a keyboard-focusable row per finding.
- **Settings** — master switch, highlights, per-detector toggles, per-site pause, all persisted.
- **Copy report** — a Markdown report on the clipboard.
- **Privacy** — no network APIs anywhere; the only storage is settings, per-tab results and timer numbers.

## How it works

```
page DOM ──▶ content script ──▶ detectors (pure, isolated errors)
                   │                    │
                   │                    ├──▶ chrome.storage.session  tab:<id>  ──▶ popup
                   │                    └──▶ highlighter (closed Shadow DOM overlay)
                   ▼
              MutationObserver ──▶ debounced re-scan
```

- Detectors are pure functions of a `ScanContext`: they never touch `chrome.*`, never change the page and never touch the network. One throwing detector is logged and skipped, so a scan cannot break.
- The content script owns scanning, highlighting and the debounce; the service worker owns the toolbar badge; the popup reads the per-tab result and shows it.
- Per-tab results live in `chrome.storage.session`, so they vanish when the browser closes. Timer state is the only durable data: numeric values, keyed by a hashed URL, pruned after 7 days.

## Install in 3 steps

1. Download `darkpatternspotter-v0.1.0.zip` from the repository releases (or run `npm install && npm run build` and use `dist/`).
2. Unzip it, open `chrome://extensions`, and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder (the one containing `manifest.json`).

Then open any page: findings appear in the popup, and marked elements appear on the page.

## How accurate is it?

Measured by `eval/run_eval.py` in headless Chromium on 10 saved pages, labelled by hand **before** the detectors were run (9 clean, 1 with a concern):

| Category | TP | FP | FN | Precision | Recall | Naive baseline precision | Naive baseline recall |
|---|---|---|---|---|---|---|---|
| confirm_shaming | 0 | 0 | 0 | 0.00 | 0.00 | 0.00 | 0.00 |
| false_urgency | 0 | 0 | 1 | 0.00 | 0.00 | 0.00 | 0.00 |

These numbers are still incomplete, and they are reported as they are:

- With `MIN_SCORE = 0.6` in `src/detectors/confirmshaming.ts`, the classifier produced **0 false positives** across the 9 clean pages (down from 9 at the raw `0.297` threshold), while still passing all synthetic positive tests—however, there are 0 labelled confirmshaming positives in this 10-page set, so real-world confirmshaming recall is still unmeasured.
- The one labelled social-proof claim ("Most booked today") was missed, because the rules look for stock and time wording, not "most booked".
- False urgency produced no false positives on these pages, but with a single label the recall figure means nothing.
- The naive keyword baseline gets 1 FP and 1 FN on false urgency, which says more about the tiny set than about the detectors.

The PRD targets — precision ≥ 0.80 and recall ≥ 0.60 — are **not met** on this tiny set (though clean-page findings are now 0 across 9 pages, meeting the ≤ 1 per clean page target).

Reproduce with `npm run build` then `python eval/run_eval.py`, which writes `eval/results/latest.md`.

## Limitations

- **English only.** The rules are English regexes and the classifier was trained on English button text.
- **Genuine scarcity looks like fake scarcity.** "Only 2 left" is flagged whether or not the stock is real; every finding says "Possible".
- **Custom checkboxes.** Pre-ticked detection understands real `<input type="checkbox">`, not controls drawn with `div`s.
- **A page that quotes a dark pattern is not using one.** The detectors cannot tell a quoted example from a live one.
- **The timer detector is not in the harness.** It needs `chrome.storage` and a live poll, so it is excluded from the numbers above.
- **Tiny evaluation set.** 30–50 pages were planned; 10 were labelled, and only one contains a labelled pattern, so recall is not usable yet.
- **Thresholds need more real-page data.** `MIN_SCORE = 0.6` eliminates the 9 clean-page false positives without retraining `model.json`, but confirmshaming recall on real pages cannot be measured until more real positive examples are collected.

## Privacy

- **No network requests.** The extension calls no network API: no `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`, and it never loads a remote font or image.
- **No page text stored.** Results live in per-tab session storage and disappear when the browser closes. The only durable data is timer numbers, keyed by a hashed URL, pruned after 7 days.
- **No analytics, no error reporting SDK, no accounts.**
- **Verify it yourself:** open the popup, right-click it, choose **Inspect**, open the **Network** tab, and reload the page: no request comes from the extension. The same check is executable:

  ```bash
  python eval/check_privacy.py
  ```

  It scans the extension source for network APIs (0 found) and loads the built popup with every request recorded: 0 network requests, 3 local file requests.

## Tech stack

TypeScript 5 (strict, no `any`), esbuild, React 18 (popup only), Vitest + jsdom, Playwright (evaluation), Python 3 + scikit-learn (offline training only). Manifest V3, Chrome 110+.

## Project structure

```
public/          manifest.json, popup.html, icons/, fonts/ (bundled Atkinson Hyperlegible + OFL)
src/
  background/    service worker: badge and state clearing
  content/       scanner, MutationObserver, highlighter, timer store
  detectors/     false urgency, pre-ticked, confirmshaming, asymmetry, timer
  eval/          eval entry (builds dist-eval/eval-bundle.js, never shipped)
  ml/            generated model.json + on-device classifier
  popup/         React popup, components, tokens and styles
  shared/        types, messages, settings, scoring, report, guidelines
tests/           Vitest tests and synthetic fixtures
ml/              labelled data and the training script
eval/            collector, Playwright harness, labels, snapshots (git-ignored)
```

## Run the checks

| Task | Command |
|---|---|
| Install | `npm install` |
| Build | `npm run build` |
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm test` |
| Train the classifier | `python ml/train.py` |
| Run the evaluation | `python eval/run_eval.py` |
| Check the privacy promise | `python eval/check_privacy.py` |

## Design notes

- **Why on-device?** Privacy is the product. No hosting cost, no page text leaves the browser, and the privacy claim is checkable in DevTools.
- **Why a closed Shadow DOM?** No layout shift and no CSS clashes with the page's own stylesheets.
- **How does the timer detector avoid flagging wall clocks?** It needs a monotonic decrease over at least 3 samples before it treats a value as a countdown.
- **What are the honest false-positive risks?** Genuine scarcity is indistinguishable from fake scarcity, the classifier misfires on ordinary link text (measured above), and a page quoting a pattern looks like a page using one.
- **How was layout-dependent code tested?** A Playwright harness (`eval/run_eval.py`) runs the real detectors in Chromium against saved pages, because jsdom reports every rect as 0×0.

## Licence

MIT. See `LICENSE`.

## Acknowledgements

- The dark-pattern taxonomy follows India's 2023 CCPA guidelines on dark patterns (the five categories map to False urgency, Basket sneaking, Confirm shaming, Interface interference and Trick question).
- The classifier's labelled data was curated by the author from the guideline examples: no public dataset and no template-generated variants were used.
- [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible) by the Braille Institute, under the SIL Open Font License; the licence text ships in `fonts/OFL.txt`.

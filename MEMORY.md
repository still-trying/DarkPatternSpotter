# MEMORY: DarkPatternSpotter live tracker

> **Protocol for the AI assistant (and for you):**
> 1. Read this file at the start of every session, right after `AGENTS.md`.
> 2. At the end of every session, update: **Current status**, **Phase checklist**, **Session log**, and **Changelog**. Add to **Decisions**, **Known bugs** and **Tuning log** whenever they apply.
> 3. Keep entries short and factual. Never delete history; mark items as resolved or superseded instead.
> 4. If this file conflicts with `PRD.md` or `ARCHITECTURE.md`, stop and ask which is right, then fix the wrong one.

---

## Current status

- **Date last updated:** _(fill in)_
- **Current phase:** Phase 0 (not started)
- **Last completed task:** none
- **Next task:** Phase 0, step 1 (create repo and add the spec files)
- **Blockers:** none
- **Environment:** Node _(version)_, Python _(version)_, Chrome _(version)_

## Phase checklist

| Phase | Goal | Status | Finished on |
|---|---|---|---|
| 0 | Scaffold and hello-world extension | ☐ not started | |
| 1 | Core pipeline (scan → background → popup) | ☐ not started | |
| 2 | In-page highlighter | ☐ not started | |
| 3 | Detector: false urgency | ☐ not started | |
| 4 | Detector: pre-checked add-ons | ☐ not started | |
| 5 | Confirmshaming classifier **(MVP complete)** | ☐ not started | |
| 6 | Detector: button asymmetry | ☐ not started | |
| 7 | Detector: resetting timer | ☐ not started | |
| 8 | Settings, popup polish, report export | ☐ not started | |
| 9 | Evaluation harness and results | ☐ not started | |
| 10 | Polish, docs, release | ☐ not started | |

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

_(Add new rows. If a decision is reversed, add a new row and mark the old one "superseded by #N".)_

## Known bugs and limitations

| ID | Found | Description | Severity | Status |
|---|---|---|---|---|
| _(none yet)_ | | | | |

Format for new rows: `B-001 | 2026-12-10 | Pre-ticked detector misses custom-styled checkboxes on a synthetic checkout page | medium | open`.

## Tuning log (thresholds and weights)

Record every threshold change so evaluation results stay explainable.

| Date | Setting | Old | New | Why | Eval effect |
|---|---|---|---|---|---|
| _(none yet)_ | | | | | |

Settings to track: confirmshaming `THRESHOLD` (from `model.json`), `RATIO_THRESHOLD` (button asymmetry), false-urgency regexes, severity weights in `scoring.ts`, timer `toleranceSec`.

## Evaluation results (from `eval/results/latest.md`)

| Date | Category | TP | FP | FN | Precision | Recall | Baseline precision | Baseline recall |
|---|---|---|---|---|---|---|---|---|
| _(not run yet)_ | | | | | | | | |

Targets: precision ≥ 0.80, recall ≥ 0.60, ≤ 1 finding per clean page.

## Dataset notes (confirmshaming classifier)

- Labelled rows: positives _(n)_, negatives _(n)_
- Sources: hand-collected; _(public dataset name, licence, date accessed, if used)_
- Test split: hand-collected real examples only (no synthetic data in the test split)
- Last training run: _(date)_, test precision _(x)_, recall _(x)_, model size _(KB)_

## Session log

Use one block per session. Newest at the top.

```
### YYYY-MM-DD, Phase N, session K
- Goal:
- Done:
- Files changed:
- Commands run and results (typecheck / lint / test):
- Not done / left for next session:
- Suggested commit message:
```

_(No sessions yet.)_

## Changelog

Follows "Keep a Changelog" style. Newest first.

### Unreleased
- _(nothing yet)_

## Handy reminders

- After `npm run build`: click **Reload** on the extension card **and** refresh the page being tested.
- Retrain with `python ml/train.py`; never edit `src/ml/model.json` by hand; rerun the parity test.
- Never commit `eval/snapshots/` or `ml/data/raw/`.
- No real company names in code, tests, docs or the demo.
- Before any new detector, dependency or permission: update `PRD.md` and ask first.

# AGENTS.md: House rules for AI coding assistants

> You are helping build **DarkPatternSpotter**, a privacy-first Chrome extension (Manifest V3, TypeScript) that detects dark patterns on web pages. Read this file fully before every session. Then read `MEMORY.md` (current state), then the task in `PHASES.md`.

## 0. Session protocol (follow in order)

1. Read `AGENTS.md` (this file), `MEMORY.md`, and the **one** phase you are asked to work on in `PHASES.md`. Skim `PRD.md` and `ARCHITECTURE.md` for anything relevant.
2. State a short plan (3–6 bullets) before writing code.
3. Work on **one task at a time**. Do not start the next phase unless asked.
4. After each task run: `npm run typecheck && npm run lint && npm test`. Fix failures before moving on.
5. Update `MEMORY.md` (completed tasks, decisions, bugs, changelog). This is mandatory at the end of every session.
6. Suggest a commit message in Conventional Commits format (e.g., `feat(detectors): add false urgency detector`).

If a request conflicts with `PRD.md` or this file, **stop and ask**. Do not silently work around it.

## 1. Project facts

- **Stack:** TypeScript 5 strict, esbuild (`build.mjs`), React 18 (popup only), Vitest + jsdom, Python 3.10+ (scikit-learn) for training, Playwright (Python) for evaluation.
- **Platform:** Chrome / Chromium, Manifest V3, minimum version 110.
- **Privacy promise:** all analysis is on-device; the extension makes **zero** network requests.
- **Layout:** see `ARCHITECTURE.md` §3 for the folder tree. Put new files where that tree says they belong.

## 2. Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Build extension | `npm run build` (outputs `dist/` and `dist-eval/`) |
| Watch build | `npm run dev` |
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm test` |
| Format | `npm run format` |
| Train classifier | `python ml/train.py` (writes `src/ml/model.json` and `tests/fixtures/parity_cases.json`) |
| Run evaluation | `python eval/run_eval.py` (needs a fresh `npm run build`) |

Python environment: `python -m venv .venv`, activate it, then `pip install -r ml/requirements.txt`.

## 3. Coding conventions

**TypeScript**
- `strict` mode on. **No `any`.** Use `unknown` and narrow it.
- Named exports only (no default exports, except where a tool requires one).
- Prefer `const`; no `var`. Small pure functions; one clear responsibility per file; files under ~300 lines.
- Explicit return types on exported functions.
- Naming: `camelCase` for variables and functions, `PascalCase` for types and components, `SCREAMING_SNAKE_CASE` for constants, `kebab-case` only for non-code filenames. Detector files are `camelCase.ts`.
- Comments explain *why*, not *what*. Every regex gets a one-line comment saying what it targets.
- Errors: never swallow silently. In detectors, catch at the registry level and `console.warn('[DPS] …')`.

**Detectors**
- A detector is a pure function of `ScanContext`. It must **not** call `chrome.*`, touch the network, or modify the page. (The timer detector gets storage through an injected `timerStore`.)
- Use `ctx.isVisible(el)`, never `getComputedStyle` visibility checks inline, so tests can inject visibility.
- Every detector ships with tests: ≥ 3 positive and ≥ 3 negative cases, using synthetic HTML in `tests/`.
- Finding wording: titles start with "Possible …"; explanations are 1–2 plain sentences; never say "illegal", "scam" or "violation".

**DOM safety**
- Never use `innerHTML`, `outerHTML` or `insertAdjacentHTML` with page-derived strings. Use `textContent` and `createElement`. Static template strings (our own CSS/markup) are allowed.
- Never add elements to the page except the single overlay host (`#dps-overlay-host`).

**React (popup only)**
- Function components and hooks. State via `useState`/`useEffect`. No state libraries.

**CSS**
- Use the tokens in `DESIGN.md` / `src/popup/tokens.css`. No hard-coded colours outside the token files and the overlay stylesheet constants.

## 4. Allowed and forbidden dependencies

**Allowed runtime:** `react`, `react-dom`.
**Allowed dev:** `typescript`, `esbuild`, `vitest`, `jsdom`, `eslint`, `@eslint/js`, `typescript-eslint`, `prettier`, `@types/chrome`, `@types/react`, `@types/react-dom`. Python: `pandas`, `numpy`, `scikit-learn`, `playwright`.

**Forbidden (do not add, even "just for a helper"):**
- jQuery, lodash, moment, axios, any UI kit (MUI, Chakra, Shadcn, Bootstrap), Tailwind, CSS-in-JS libraries
- Any analytics, telemetry, error-reporting SDK, or font/CDN script loaded from the network
- Any LLM/API client or network-calling ML library in the extension
- Any package that needs `eval` or remote code
- Adding a dependency of any kind without asking first

## 5. Hard boundaries

**Never:**
- Make a network request (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `<img src>` to remote hosts) from extension code.
- Add manifest permissions or host permissions without updating `PRD.md` §8 and getting approval.
- Store page text persistently (only the timer numbers described in `ARCHITECTURE.md` §8).
- Name real companies or brands in code, tests, comments, docs, or demo data. Use synthetic examples (e.g., `example.test`, "Acme Hotels").
- Commit third-party saved pages (`eval/snapshots/`) or raw datasets (`ml/data/raw/`).
- Weaken, skip or delete a failing test to make the build pass.

**Do not edit by hand (generated or protected):**
- `dist/`, `dist-eval/`
- `src/ml/model.json`, `tests/fixtures/parity_cases.json` (regenerate with `python ml/train.py`)
- `ml/data/raw/`, `eval/snapshots/`, `eval/results/`
- `package-lock.json` (change it only via `npm`)

**Ask first before:**
- Adding a detector, a dependency, a permission, or a new top-level folder
- Changing a type in `shared/types.ts` or a message contract (it affects several files)
- Changing scoring weights or detector thresholds (record the old and new values in `MEMORY.md`)

## 6. Testing rules

- Test files live in `tests/`, named `<unit>.test.ts`.
- jsdom has **no layout**, so `getBoundingClientRect()` returns zeros. In unit tests inject `isVisible: () => true` and test visual logic through pure helpers (e.g., `contrastRatio`, `prominenceScore`) with numeric inputs.
- Visual detectors are validated in the Playwright eval harness (`eval/run_eval.py`).
- Bug fix rule: add a failing test that reproduces the bug first, then fix it.
- The ML parity test must pass after every retrain.

## 7. Performance and safety checklist for every change

- [ ] No synchronous work over ~100 ms (chunk or cap input)
- [ ] Text inputs to regexes are capped (≤ 200 chars); regexes have no nested quantifiers
- [ ] Detector failure cannot break the scan
- [ ] Rescans are debounced; our own overlay changes do not retrigger scans
- [ ] No new `chrome.*` call in detector or classifier files

## 8. Definition of done (per task)

1. Behaviour matches the task's "Done when" list in `PHASES.md`.
2. `npm run typecheck`, `npm run lint` and `npm test` all pass.
3. New logic has tests; no skipped tests.
4. Manually verified in Chrome when the task touches UI (load `dist/` unpacked, reload extension, refresh the page).
5. `MEMORY.md` updated.

## 9. Communication style

- Be concise. Explain *why* for non-obvious decisions.
- If requirements are ambiguous, ask one specific question instead of guessing.
- When you finish, list: files changed, commands run with results, and anything left undone.
- Be honest about uncertainty (e.g., "this heuristic will misfire on custom checkboxes"); do not claim detectors are more accurate than the evaluation shows.

# PHASES: DarkPatternSpotter build plan

> **How to use this file:** Build **one phase at a time**, in order. Each phase has numbered steps, code you can copy, tests, and a "Done when" checklist. Do not start a phase until the previous one is done and committed. Update `MEMORY.md` after every session.

**Timeline (15 days, adjust freely):** Phase 0 (day 1) · Phase 1 (day 2) · Phase 2 (day 3) · Phase 3 (day 4) · Phase 4 (day 5) · Phase 5 (days 6–8, **MVP complete**) · Phase 6 (days 9–10) · Phase 7 (days 11–12) · Phase 8 (day 13) · Phase 9 (day 14) · Phase 10 (day 15).

**Prompt to give your AI assistant at the start of each phase:**

> Read AGENTS.md, then MEMORY.md, then Phase N of PHASES.md. Give me a short plan, then implement only Phase N, one task at a time. Run typecheck, lint and tests after each task. Update MEMORY.md at the end and suggest a commit message.

---

## Phase 0: Project setup and "hello world" extension (day 1)

**Goal:** an empty extension that loads in Chrome and logs a message on any page.

**Prerequisites:** Node.js 20+ (`node -v`), npm, Git, Chrome, Python 3.10+ (needed from Phase 5).

### Steps

1. **Create the repo and add the spec files.**
   ```bash
   mkdir darkpatternspotter && cd darkpatternspotter
   git init
   # copy PRD.md ARCHITECTURE.md AGENTS.md DESIGN.md PHASES.md MEMORY.md into this folder
   npm init -y
   ```

2. **Edit `package.json`:** set `"type": "module"` and replace `scripts`:
   ```json
   {
     "name": "darkpatternspotter",
     "version": "0.1.0",
     "private": true,
     "type": "module",
     "scripts": {
       "build": "node build.mjs",
       "dev": "node build.mjs --watch",
       "typecheck": "tsc --noEmit",
       "lint": "eslint src tests",
       "test": "vitest run",
       "format": "prettier --write ."
     }
   }
   ```

3. **Install dependencies.**
   ```bash
   npm install react react-dom
   npm install -D typescript esbuild vitest jsdom @types/chrome @types/react @types/react-dom eslint @eslint/js typescript-eslint prettier
   ```

4. **Create config files.**

   `tsconfig.json`
   ```json
   {
     "compilerOptions": {
       "target": "ES2022",
       "module": "ESNext",
       "moduleResolution": "Bundler",
       "lib": ["ES2022", "DOM", "DOM.Iterable"],
       "strict": true,
       "noUncheckedIndexedAccess": true,
       "noImplicitOverride": true,
       "jsx": "react-jsx",
       "types": ["chrome"],
       "resolveJsonModule": true,
       "skipLibCheck": true,
       "isolatedModules": true,
       "noEmit": true
     },
     "include": ["src", "tests"]
   }
   ```

   `eslint.config.js`
   ```js
   import js from '@eslint/js';
   import tseslint from 'typescript-eslint';

   export default tseslint.config(
     { ignores: ['dist/**', 'dist-eval/**', 'node_modules/**'] },
     js.configs.recommended,
     ...tseslint.configs.recommended,
   );
   ```

   `.prettierrc`
   ```json
   { "singleQuote": true, "printWidth": 100, "trailingComma": "all" }
   ```

   `vitest.config.ts`
   ```ts
   import { defineConfig } from 'vitest/config';
   export default defineConfig({ test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] } });
   ```

   `.gitignore`
   ```
   node_modules
   dist
   dist-eval
   eval/snapshots
   eval/results
   ml/data/raw
   .venv
   __pycache__
   *.zip
   .DS_Store
   ```

5. **Create `public/manifest.json`.**
   ```json
   {
     "manifest_version": 3,
     "name": "DarkPatternSpotter",
     "version": "0.1.0",
     "description": "Spots manipulative design tricks (dark patterns) on web pages. Everything runs on your device.",
     "minimum_chrome_version": "110",
     "permissions": ["storage"],
     "background": { "service_worker": "background.js" },
     "content_scripts": [
       {
         "matches": ["http://*/*", "https://*/*"],
         "js": ["content.js"],
         "run_at": "document_idle"
       }
     ],
     "action": { "default_popup": "popup.html", "default_title": "DarkPatternSpotter" }
   }
   ```
   (Icons are added in Phase 10; a missing icon file makes Chrome refuse to load the extension, so leave them out for now.)

6. **Create `public/popup.html`.**
   ```html
   <!doctype html>
   <html lang="en">
     <head>
       <meta charset="utf-8" />
       <meta name="viewport" content="width=device-width, initial-scale=1" />
       <title>DarkPatternSpotter</title>
       <link rel="stylesheet" href="popup.css" />
     </head>
     <body>
       <div id="root"></div>
       <script src="popup.js"></script>
     </body>
   </html>
   ```

7. **Create `build.mjs`.**
   ```js
   import { build, context } from 'esbuild';
   import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

   const watch = process.argv.includes('--watch');

   rmSync('dist', { recursive: true, force: true });
   mkdirSync('dist', { recursive: true });
   cpSync('public', 'dist', { recursive: true });

   const options = {
     entryPoints: {
       content: 'src/content/index.ts',
       background: 'src/background/service-worker.ts',
       popup: 'src/popup/main.tsx',
     },
     outdir: 'dist',
     bundle: true,
     format: 'iife',
     target: 'chrome110',
     sourcemap: watch ? 'inline' : false,
     minify: !watch,
     jsx: 'automatic',
     logLevel: 'info',
   };

   if (watch) {
     const ctx = await context(options);
     await ctx.watch();
     console.log('Watching… after each rebuild, click Reload on the extension card and refresh the page.');
   } else {
     await build(options);
     // Eval bundle (never shipped): used by the Playwright harness in Phase 9.
     if (existsSync('src/eval/entry.ts')) {
       await build({
         ...options,
         entryPoints: { 'eval-bundle': 'src/eval/entry.ts' },
         outdir: 'dist-eval',
         minify: false,
       });
     }
   }
   ```
   Note: in watch mode, edits to `public/` are not re-copied; re-run `npm run dev` after changing the manifest.

8. **Create the hello-world sources.**

   `src/content/index.ts`
   ```ts
   console.log('[DPS] content script loaded on', location.origin);
   ```
   `src/background/service-worker.ts`
   ```ts
   console.log('[DPS] service worker started');
   ```
   `src/popup/main.tsx`
   ```tsx
   import { createRoot } from 'react-dom/client';

   const container = document.getElementById('root');
   if (container) createRoot(container).render(<p>DarkPatternSpotter is loaded.</p>);
   ```

9. **Build and load it.**
   ```bash
   npm run build
   ```
   In Chrome: open `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → choose the `dist` folder. Open any website, open DevTools (F12) → Console. You should see `[DPS] content script loaded on …`. Click the extension icon to see the popup text.

10. **Verify tooling and commit.**
    ```bash
    npm run typecheck && npm run lint
    git add -A && git commit -m "chore: project scaffold and hello-world extension"
    ```

### Done when
- [ ] Extension loads without errors on `chrome://extensions`
- [ ] Console log appears on a normal website; popup opens
- [ ] `typecheck` and `lint` pass; first commit made

**Troubleshooting:** after rebuilding, click the reload icon on the extension card **and refresh the web page**. Old content scripts stop working after a reload ("Extension context invalidated"). That is normal.

---

## Phase 1: Core pipeline (day 2)

**Goal:** end-to-end skeleton: content script scans (with one fake detector) → background stores per-tab state and sets the badge → popup lists findings.

### Steps

1. **Shared types: `src/shared/types.ts`.**
   ```ts
   export type DetectorId =
     | 'falseUrgency'
     | 'preChecked'
     | 'confirmshaming'
     | 'buttonAsymmetry'
     | 'timerReset';

   export type GuidelineCategory =
     | 'false_urgency'
     | 'basket_sneaking'
     | 'confirm_shaming'
     | 'interface_interference'
     | 'trick_question';

   export type Severity = 'low' | 'medium' | 'high';
   export type RiskLabel = 'none' | 'low' | 'medium' | 'high';

   export interface Finding {
     id: string;
     detector: DetectorId;
     category: GuidelineCategory;
     severity: Severity;
     confidence: number; // 0..1
     title: string;
     explanation: string;
     evidence: string; // <= 120 chars of page text
   }

   export interface TabState {
     origin: string;
     path: string;
     scannedAt: number;
     findings: Finding[];
     score: number;
     riskLabel: RiskLabel;
   }

   export interface Settings {
     enabled: boolean;
     highlights: boolean;
     detectors: Record<DetectorId, boolean>;
     disabledOrigins: string[];
   }
   ```

2. **Detector types: `src/detectors/types.ts`.**
   ```ts
   import type { DetectorId, Finding } from '../shared/types';

   export interface DetectorHit extends Finding {
     element: Element;
   }

   export interface TimerRecord {
     firstSeenAt: number;
     firstValue: number;
     lastSeenAt: number;
     lastValue: number;
   }

   export interface TimerStore {
     get(key: string): Promise<TimerRecord | undefined>;
     set(key: string, record: TimerRecord): Promise<void>;
   }

   export interface ScanContext {
     doc: Document;
     now: () => number;
     pageUrl: string;
     isVisible: (el: Element) => boolean;
     requestRescan: () => void;
     timerStore?: TimerStore;
   }

   export interface Detector {
     id: DetectorId;
     run(ctx: ScanContext): DetectorHit[] | Promise<DetectorHit[]>;
   }
   ```

3. **DOM helpers: `src/content/scanner.ts`.**
   ```ts
   export const OVERLAY_HOST_ID = 'dps-overlay-host';
   const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'SVG', 'CANVAS', 'IFRAME', 'TEMPLATE']);

   /** Collapse whitespace and normalise curly apostrophes (matches the Python trainer). */
   export function normalizeText(s: string): string {
     return s.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
   }

   export function clip(s: string, max = 120): string {
     return s.length > max ? `${s.slice(0, max - 1)}…` : s;
   }

   /** FNV-1a 32-bit hash -> short base36 string. Used for stable finding ids. */
   export function hashString(s: string): string {
     let h = 0x811c9dc5;
     for (let i = 0; i < s.length; i++) {
       h ^= s.charCodeAt(i);
       h = Math.imul(h, 0x01000193);
     }
     return (h >>> 0).toString(36);
   }

   /** Short CSS-like path to an element, used only to build stable ids. */
   export function cssPath(el: Element, maxDepth = 6): string {
     const parts: string[] = [];
     let cur: Element | null = el;
     while (cur && parts.length < maxDepth) {
       const node: Element = cur;
       const tag = node.tagName.toLowerCase();
       if (node.id) {
         parts.unshift(`${tag}#${node.id}`);
         break;
       }
       const parent: Element | null = node.parentElement;
       if (!parent) {
         parts.unshift(tag);
         break;
       }
       const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
       parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(node) + 1})` : tag);
       cur = parent;
     }
     return parts.join('>');
   }

   /** Real-browser visibility check. Unit tests inject `() => true` instead (jsdom has no layout). */
   export function defaultIsVisible(el: Element): boolean {
     const style = getComputedStyle(el);
     if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
       return false;
     }
     const rect = el.getBoundingClientRect();
     return rect.width > 0 && rect.height > 0;
   }

   /** Text of the <label>, aria-label, or aria-labelledby for an input; falls back to its parent's text. */
   export function labelTextFor(input: HTMLInputElement): string {
     const parts: string[] = [];
     if (input.labels) for (const l of Array.from(input.labels)) parts.push(l.textContent ?? '');
     const aria = input.getAttribute('aria-label');
     if (aria) parts.push(aria);
     const by = input.getAttribute('aria-labelledby');
     if (by) for (const id of by.split(/\s+/)) parts.push(input.ownerDocument.getElementById(id)?.textContent ?? '');
     if (!parts.some((p) => p.trim())) parts.push(input.parentElement?.textContent ?? '');
     return normalizeText(parts.join(' '));
   }

   export interface TextBlock {
     element: Element;
     text: string;
   }

   /**
    * Yields small, visible blocks of text. We start from text nodes, then climb up to 2 parents
    * until the element has >= 3 words, so "Only <b>2</b> left" is seen as one phrase.
    */
   export function* textBlocks(
     root: Element,
     isVisible: (el: Element) => boolean,
     maxNodes = 20000,
   ): Generator<TextBlock> {
     const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
     const seen = new Set<Element>();
     let count = 0;
     for (let n = walker.nextNode(); n && count < maxNodes; n = walker.nextNode(), count++) {
       const raw = n.nodeValue;
       if (!raw || raw.trim().length < 2) continue;
       let el: Element | null = n.parentElement;
       if (!el || SKIP_TAGS.has(el.tagName.toUpperCase()) || el.closest(`#${OVERLAY_HOST_ID}`)) continue;
       let climbs = 0;
       while (el.parentElement && climbs < 2 && normalizeText(el.textContent ?? '').split(' ').length < 3) {
         el = el.parentElement;
         climbs++;
       }
       if (seen.has(el)) continue;
       seen.add(el);
       const text = normalizeText(el.textContent ?? '');
       if (text.length < 4 || text.length > 200) continue;
       if (!isVisible(el)) continue;
       yield { element: el, text };
     }
   }
   ```

4. **Settings and scoring.**

   `src/shared/settings.ts`
   ```ts
   import type { Settings } from './types';

   export const DEFAULT_SETTINGS: Settings = {
     enabled: true,
     highlights: true,
     detectors: {
       falseUrgency: true,
       preChecked: true,
       confirmshaming: true,
       buttonAsymmetry: true,
       timerReset: true,
     },
     disabledOrigins: [],
   };

   export async function loadSettings(): Promise<Settings> {
     const stored = (await chrome.storage.local.get('settings')).settings as Partial<Settings> | undefined;
     return {
       ...DEFAULT_SETTINGS,
       ...(stored ?? {}),
       detectors: { ...DEFAULT_SETTINGS.detectors, ...(stored?.detectors ?? {}) },
     };
   }

   export async function saveSettings(settings: Settings): Promise<void> {
     await chrome.storage.local.set({ settings });
   }
   ```

   `src/shared/scoring.ts`
   ```ts
   import type { Finding, RiskLabel, TabState } from './types';

   const WEIGHT = { low: 1, medium: 2, high: 3 } as const;

   export function scoreFindings(findings: Finding[]): number {
     const raw = findings.reduce((sum, f) => sum + WEIGHT[f.severity] * f.confidence, 0);
     return Math.min(10, Math.round(raw));
   }

   export function riskLabel(score: number): RiskLabel {
     if (score === 0) return 'none';
     if (score <= 3) return 'low';
     if (score <= 6) return 'medium';
     return 'high';
   }

   export function buildTabState(loc: Pick<Location, 'origin' | 'pathname'>, findings: Finding[]): TabState {
     const score = scoreFindings(findings);
     return { origin: loc.origin, path: loc.pathname, scannedAt: Date.now(), findings, score, riskLabel: riskLabel(score) };
   }
   ```

5. **Detector registry: `src/detectors/index.ts`.** Start with a temporary fake detector so you can see the whole pipeline work.
   ```ts
   import type { Settings, Finding } from '../shared/types';
   import type { Detector, DetectorHit, ScanContext } from './types';
   import { hashString, cssPath } from '../content/scanner';

   const demoDetector: Detector = {
     id: 'falseUrgency',
     run(ctx) {
       const h1 = ctx.doc.querySelector('h1, h2');
       if (!h1) return [];
       return [{
         id: `falseUrgency:${hashString(cssPath(h1))}`,
         detector: 'falseUrgency', category: 'false_urgency', severity: 'low', confidence: 0.5,
         title: 'Possible false urgency (demo)', explanation: 'Temporary demo finding. Remove in Phase 3.',
         evidence: (h1.textContent ?? '').trim().slice(0, 120), element: h1,
       }];
     },
   };

   const REGISTRY: Detector[] = [demoDetector];

   export function toFinding(hit: DetectorHit): Finding {
     const { element, ...finding } = hit;
     void element; // DOM nodes cannot be sent in messages
     return finding;
   }

   export async function runDetectors(ctx: ScanContext, settings: Settings): Promise<DetectorHit[]> {
     const all: DetectorHit[] = [];
     for (const detector of REGISTRY) {
       if (!settings.detectors[detector.id]) continue;
       try {
         all.push(...(await detector.run(ctx)));
       } catch (err) {
         console.warn(`[DPS] detector ${detector.id} failed`, err);
       }
       await new Promise((r) => setTimeout(r, 0)); // yield so the page stays responsive
     }
     const byId = new Map<string, DetectorHit>();
     for (const hit of all) if (!byId.has(hit.id)) byId.set(hit.id, hit);
     return [...byId.values()];
   }
   ```

6. **Observer: `src/content/observer.ts`.**
   ```ts
   import { OVERLAY_HOST_ID } from './scanner';

   /** Calls onChange (debounced) when the DOM changes in a way that could affect findings. */
   export function observeDom(onChange: () => void, delayMs = 800, minGapMs = 2000): () => void {
     let timer: ReturnType<typeof setTimeout> | undefined;
     let lastRun = 0;
     const mo = new MutationObserver((records) => {
       if (records.every((r) => (r.target as Element).id === OVERLAY_HOST_ID)) return;
       clearTimeout(timer);
       const wait = Math.max(delayMs, minGapMs - (Date.now() - lastRun));
       timer = setTimeout(() => {
         lastRun = Date.now();
         onChange();
       }, wait);
     });
     // characterData is deliberately NOT observed: ticking countdowns must not cause rescans.
     mo.observe(document.body, {
       childList: true,
       subtree: true,
       attributes: true,
       attributeFilter: ['class', 'style', 'hidden', 'checked'],
     });
     return () => mo.disconnect();
   }
   ```

7. **Background worker: `src/background/service-worker.ts`.** (Workers are ephemeral, so keep no in-memory state.)
   ```ts
   import type { RiskLabel, TabState } from '../shared/types';

   const BADGE_COLOR: Record<RiskLabel, string> = {
     none: '#1B7F5C', low: '#7A3E9D', medium: '#B45309', high: '#C8102E',
   };

   chrome.runtime.onMessage.addListener((msg: unknown, sender) => {
     const m = msg as { type?: string; state?: TabState };
     if (m?.type !== 'SCAN_RESULT' || !m.state || sender.tab?.id === undefined) return;
     const tabId = sender.tab.id;
     void chrome.storage.session.set({ [`tab:${tabId}`]: m.state });
     const count = m.state.findings.length;
     void chrome.action.setBadgeText({ tabId, text: count ? String(count) : '' });
     void chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR[m.state.riskLabel] });
   });

   chrome.tabs.onUpdated.addListener((tabId, info) => {
     if (info.status === 'loading') {
       void chrome.storage.session.remove(`tab:${tabId}`);
       void chrome.action.setBadgeText({ tabId, text: '' });
     }
   });

   chrome.tabs.onRemoved.addListener((tabId) => {
     void chrome.storage.session.remove(`tab:${tabId}`);
   });
   ```

8. **Content orchestrator: `src/content/index.ts`.** (Highlighter comes in Phase 2.)
   ```ts
   import { runDetectors, toFinding } from '../detectors';
   import { buildTabState } from '../shared/scoring';
   import { loadSettings } from '../shared/settings';
   import { defaultIsVisible } from './scanner';
   import { observeDom } from './observer';

   let scanning = false;
   let pending = false;

   async function scan(): Promise<void> {
     if (scanning) { pending = true; return; }
     scanning = true;
     try {
       const settings = await loadSettings();
       const paused = !settings.enabled || settings.disabledOrigins.includes(location.origin);
       const hits = paused
         ? []
         : await runDetectors(
             { doc: document, now: Date.now, pageUrl: location.href, isVisible: defaultIsVisible, requestRescan: () => void scan() },
             settings,
           );
       const state = buildTabState(location, hits.map(toFinding));
       try {
         await chrome.runtime.sendMessage({ type: 'SCAN_RESULT', state });
       } catch {
         /* extension was reloaded; ignore */
       }
     } finally {
       scanning = false;
       if (pending) { pending = false; setTimeout(() => void scan(), 1000); }
     }
   }

   void scan();
   observeDom(() => void scan());
   ```

9. **Popup skeleton: `src/popup/App.tsx` and `main.tsx`.**
   ```tsx
   // src/popup/App.tsx
   import { useEffect, useState } from 'react';
   import type { TabState } from '../shared/types';

   export function App() {
     const [tabId, setTabId] = useState<number | null>(null);
     const [state, setState] = useState<TabState | null>(null);

     useEffect(() => {
       void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => setTabId(tab?.id ?? null));
     }, []);

     useEffect(() => {
       if (tabId === null) return;
       const key = `tab:${tabId}`;
       void chrome.storage.session.get(key).then((r) => setState((r[key] as TabState | undefined) ?? null));
       const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
         if (area === 'session' && changes[key]) setState((changes[key].newValue as TabState | undefined) ?? null);
       };
       chrome.storage.onChanged.addListener(onChange);
       return () => chrome.storage.onChanged.removeListener(onChange);
     }, [tabId]);

     if (!state) return <p>Scanning this page. Reload it if nothing appears.</p>;
     return (
       <div>
         <h1>{state.findings.length} possible tricks on this page</h1>
         <ul>{state.findings.map((f) => <li key={f.id}>{f.title}: {f.evidence}</li>)}</ul>
       </div>
     );
   }
   ```
   ```tsx
   // src/popup/main.tsx
   import { createRoot } from 'react-dom/client';
   import { App } from './App';
   import './tokens.css';

   const container = document.getElementById('root');
   if (container) createRoot(container).render(<App />);
   ```
   Create `src/popup/tokens.css` by copying the token block from `DESIGN.md` §11 (skip `@font-face` for now if you have no font files yet).

10. **Test the pipeline.** `npm run build`, reload the extension, refresh a page that has an `<h1>`. The toolbar icon should show a badge `1`, and the popup should list the demo finding.

11. **Write the first unit tests: `tests/helpers.ts` and `tests/scoring.test.ts`.**
    ```ts
    // tests/helpers.ts
    import type { ScanContext } from '../src/detectors/types';

    export function makeCtx(overrides: Partial<ScanContext> = {}): ScanContext {
      return {
        doc: document,
        now: () => Date.now(),
        pageUrl: 'https://example.test/checkout',
        isVisible: () => true,
        requestRescan: () => {},
        ...overrides,
      };
    }

    export function setBody(html: string): void {
      document.body.innerHTML = html;
    }
    ```
    ```ts
    // tests/scoring.test.ts
    import { describe, expect, it } from 'vitest';
    import { riskLabel, scoreFindings } from '../src/shared/scoring';
    import type { Finding } from '../src/shared/types';

    const f = (severity: Finding['severity'], confidence: number): Finding => ({
      id: 'x', detector: 'falseUrgency', category: 'false_urgency', severity, confidence,
      title: 't', explanation: 'e', evidence: 'v',
    });

    describe('scoring', () => {
      it('is 0 with no findings', () => expect(scoreFindings([])).toBe(0));
      it('weights severity by confidence', () => expect(scoreFindings([f('high', 1)])).toBe(3));
      it('caps at 10', () => expect(scoreFindings(Array.from({ length: 10 }, () => f('high', 1)))).toBe(10));
      it('maps scores to labels', () => {
        expect(riskLabel(0)).toBe('none');
        expect(riskLabel(2)).toBe('low');
        expect(riskLabel(5)).toBe('medium');
        expect(riskLabel(8)).toBe('high');
      });
    });
    ```
    Run `npm test`.

12. **Commit:** `feat: core scan pipeline, badge and popup skeleton`.

### Done when
- [ ] Badge count and popup list update on a real page
- [ ] Navigating to a new page clears the old state
- [ ] A throwing detector does not break the scan (try it: throw inside the demo detector, confirm the page still reports)
- [ ] Tests pass

---

## Phase 2: In-page highlighter (day 3)

**Goal:** flagged elements get a dashed outline and a shaped badge with a tooltip, without shifting page layout. Popup rows can focus a finding.

### Steps

1. **Create `src/content/highlighter.ts`.**
   ```ts
   import type { DetectorHit } from '../detectors/types';
   import type { Severity } from '../shared/types';
   import { OVERLAY_HOST_ID } from './scanner';

   const COLOR: Record<Severity, string> = { high: '#C8102E', medium: '#B45309', low: '#7A3E9D' };
   const SHAPE: Record<Severity, string> = { high: '▲', medium: '◆', low: '●' };
   const BADGE_RADIUS: Record<Severity, string> = { high: '4px', medium: '3px', low: '50%' };

   const CSS = `
     .layer { position: fixed; inset: 0; pointer-events: none; font: 13px/1.4 system-ui, sans-serif; }
     .box { position: absolute; box-sizing: border-box; border: 2px dashed var(--c); border-radius: 4px; background: var(--t); }
     .box.pulse { animation: pulse 700ms ease-out 1; }
     @keyframes pulse { 0% { box-shadow: 0 0 0 0 var(--c); } 100% { box-shadow: 0 0 0 12px transparent; } }
     .badge { position: absolute; top: -12px; left: -12px; width: 22px; height: 22px; padding: 0; border: 0;
              background: var(--c); color: #fff; font-size: 11px; line-height: 22px; text-align: center;
              cursor: pointer; pointer-events: auto; }
     .badge:focus-visible { outline: 2px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 4px var(--c); }
     .tip { display: none; position: absolute; top: 14px; left: 0; width: 260px; padding: 8px 10px;
            background: #10273F; color: #fff; border-radius: 6px; pointer-events: none; }
     .badge:hover + .tip, .badge:focus + .tip { display: block; }
     .tip strong { display: block; margin-bottom: 2px; }
     .tip p { margin: 0; }
     @media (prefers-reduced-motion: reduce) { .box.pulse { animation: none; outline: 3px solid var(--c); } }
   `;

   let root: ShadowRoot | null = null;
   let layer: HTMLDivElement | null = null;
   let items: { hit: DetectorHit; box: HTMLDivElement }[] = [];
   let frame = 0;

   function ensureLayer(): HTMLDivElement {
     if (layer) return layer;
     const host = document.createElement('div');
     host.id = OVERLAY_HOST_ID;
     host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
     root = host.attachShadow({ mode: 'closed' });
     const style = document.createElement('style');
     style.textContent = CSS; // static string only
     layer = document.createElement('div');
     layer.className = 'layer';
     root.append(style, layer);
     document.documentElement.appendChild(host);
     const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(position); };
     window.addEventListener('scroll', schedule, { passive: true, capture: true });
     window.addEventListener('resize', schedule);
     return layer;
   }

   function position(): void {
     for (const { hit, box } of items) {
       const r = hit.element.getBoundingClientRect();
       const hidden = !hit.element.isConnected || r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight;
       box.style.display = hidden ? 'none' : 'block';
       if (hidden) continue;
       box.style.left = `${r.left - 3}px`;
       box.style.top = `${r.top - 3}px`;
       box.style.width = `${r.width + 6}px`;
       box.style.height = `${r.height + 6}px`;
     }
   }

   export function clear(): void {
     layer?.replaceChildren();
     items = [];
   }

   export function render(hits: DetectorHit[], enabled: boolean): void {
     const l = ensureLayer();
     clear();
     if (!enabled) return;
     for (const hit of hits) {
       const box = document.createElement('div');
       box.className = 'box';
       box.style.setProperty('--c', COLOR[hit.severity]);
       box.style.setProperty('--t', `${COLOR[hit.severity]}1A`);
       const badge = document.createElement('button');
       badge.className = 'badge';
       badge.textContent = SHAPE[hit.severity];
       badge.style.borderRadius = BADGE_RADIUS[hit.severity];
       badge.setAttribute('aria-label', `${hit.title}. ${hit.explanation}`);
       const tip = document.createElement('div');
       tip.className = 'tip';
       tip.setAttribute('role', 'tooltip');
       const title = document.createElement('strong');
       title.textContent = hit.title;
       const text = document.createElement('p');
       text.textContent = hit.explanation;
       tip.append(title, text);
       box.append(badge, tip);
       l.append(box);
       items.push({ hit, box });
     }
     position();
   }

   export function focusFinding(id: string): void {
     const item = items.find((i) => i.hit.id === id);
     if (!item) return;
     item.hit.element.scrollIntoView({ block: 'center', behavior: 'smooth' });
     setTimeout(() => {
       position();
       item.box.classList.remove('pulse');
       void item.box.offsetWidth; // restart animation
       item.box.classList.add('pulse');
       setTimeout(() => item.box.classList.remove('pulse'), 2000);
     }, 450);
   }
   ```
   Note: the `triangle / diamond / circle` shapes are carried by the glyphs and slightly different corner radii; if you want true shapes, use `clip-path: polygon(...)` on the badge (optional polish).

2. **Wire it into `src/content/index.ts`.** After `runDetectors`, call `highlighter.render(hits, settings.highlights)` (and `highlighter.clear()` when paused). Add a message listener:
   ```ts
   import * as highlighter from './highlighter';
   // …
   chrome.runtime.onMessage.addListener((msg: unknown) => {
     const m = msg as { type?: string; id?: string };
     if (m?.type === 'RESCAN') void scan();
     if (m?.type === 'FOCUS_FINDING' && m.id) highlighter.focusFinding(m.id);
   });
   ```

3. **Make popup rows clickable.** In `App.tsx`, render each finding as a `<button>` that does:
   ```ts
   if (tabId !== null) void chrome.tabs.sendMessage(tabId, { type: 'FOCUS_FINDING', id: f.id });
   ```

4. **Create a synthetic demo page** `tests/fixtures/demo.html` (you will extend it in each phase). It must contain no real brand names:
   ```html
   <!doctype html><html lang="en"><head><meta charset="utf-8"><title>Acme Stays checkout</title></head>
   <body>
     <h1>Acme Stays</h1>
     <p class="urgent">Only <b>2</b> rooms left! 31 people are viewing this right now.</p>
     <label><input type="checkbox" checked> Add travel insurance (₹499)</label>
     <div role="dialog" aria-modal="true">
       <p>Get 10% off your first booking</p>
       <button style="background:#0a6c8c;color:#fff;padding:14px 32px;font-size:18px;font-weight:700;border:0">Yes, send me deals</button>
       <a href="#" style="font-size:11px;color:#999">No thanks, I don't like saving money</a>
     </div>
   </body></html>
   ```
   Open it from disk. For `file://` pages, go to `chrome://extensions` → the extension's **Details** → turn on **Allow access to file URLs**, and add `"file:///*"` to `matches` only in a temporary local copy of the manifest. Or serve it: `npx serve tests/fixtures` and open `http://localhost:3000/demo.html`.

5. **Manual checks:** scroll and resize (marks should follow); hover and Tab-focus a badge (tooltip shows); the page layout must not move; clicking a popup row scrolls and pulses.

6. **Commit:** `feat(content): shadow DOM highlighter with tooltips`.

### Done when
- [ ] Marks follow elements on scroll and resize; no layout shift
- [ ] Tooltip works by hover and keyboard
- [ ] Popup row click scrolls and pulses the element once
- [ ] The overlay does not block clicks on the page

---

## Phase 3: Detector 1, false urgency (day 4)

**Goal:** flag scarcity, social-pressure and time-pressure wording. Remove the demo detector.

### Steps

1. **Create `src/detectors/falseUrgency.ts`.**
   ```ts
   import type { Detector, DetectorHit } from './types';
   import type { Severity } from '../shared/types';
   import { clip, cssPath, hashString, textBlocks } from '../content/scanner';

   interface Rule { name: string; re: RegExp; severity: Severity; confidence: number; why: string }

   const RULES: Rule[] = [
     {
       name: 'low-stock',
       // "Only 2 left", "only 3 rooms available", "only 5 in stock"
       re: /\bonly\s+(\d{1,3})\s+(?:left|remaining|available|in stock|rooms?|seats?|tickets?|items?|pieces?|units?)\b/i,
       severity: 'medium', confidence: 0.7,
       why: 'This claims very limited stock. It may be true, but some sites show scarcity messages that are not tied to real inventory.',
     },
     {
       name: 'social-pressure',
       // "31 people are viewing this", "12 others have this in their cart"
       re: /\b(\d{1,4})\s+(?:people|others|users|customers|travell?ers|shoppers)\s+(?:are\s+)?(?:currently\s+)?(?:viewing|looking|watching|browsing|have\s+(?:this\s+)?in\s+their\s+(?:cart|basket))/i,
       severity: 'medium', confidence: 0.7,
       why: 'This suggests other people are about to buy, which can rush your decision. Check whether the number is explained anywhere.',
     },
     {
       name: 'time-pressure',
       // "hurry", "limited time", "ends soon/today/tonight", "last chance", "selling fast"
       re: /\b(?:hurry|act (?:now|fast)|limited[- ]time|ends (?:soon|today|tonight)|last chance|selling fast|almost (?:gone|sold out)|don'?t miss out|offer expires)\b/i,
       severity: 'low', confidence: 0.5,
       why: 'This wording pushes you to decide quickly. Look for a real end date before treating it as a deadline.',
     },
   ];

   export const falseUrgency: Detector = {
     id: 'falseUrgency',
     run(ctx) {
       const hits: DetectorHit[] = [];
       const root = ctx.doc.body;
       if (!root) return hits;
       for (const block of textBlocks(root, ctx.isVisible)) {
         const rule = RULES.find((r) => r.re.test(block.text));
         if (!rule) continue;
         hits.push({
           id: `falseUrgency:${hashString(cssPath(block.element) + rule.name)}`,
           detector: 'falseUrgency',
           category: 'false_urgency',
           severity: rule.severity,
           confidence: rule.confidence,
           title: 'Possible false urgency',
           explanation: rule.why,
           evidence: clip(block.text),
           element: block.element,
         });
         if (hits.length >= 20) break; // cap noise on very long pages
       }
       return hits;
     },
   };
   ```

2. **Register it** in `src/detectors/index.ts` (replace the demo detector): `import { falseUrgency } from './falseUrgency'; const REGISTRY = [falseUrgency];`.

3. **Write `tests/falseUrgency.test.ts`.** Include at least these cases:
   - Positive: `<p>Only <b>2</b> left in stock</p>`; `<span>31 people are viewing this right now</span>`; `<p>Hurry, selling fast!</p>`.
   - Negative: `<p>Available in blue only</p>`; `<p>We have been open for 12 years</p>`; `<p>Read about our returns policy</p>`.
   - Hidden: with `isVisible: () => false`, expect 0 hits.
   ```ts
   import { beforeEach, describe, expect, it } from 'vitest';
   import { falseUrgency } from '../src/detectors/falseUrgency';
   import { makeCtx, setBody } from './helpers';

   describe('falseUrgency', () => {
     beforeEach(() => setBody(''));
     it('flags low-stock wording split across elements', async () => {
       setBody('<p>Only <b>2</b> left in stock</p>');
       const hits = await falseUrgency.run(makeCtx());
       expect(hits).toHaveLength(1);
       expect(hits[0]?.severity).toBe('medium');
     });
     it('ignores hidden text', async () => {
       setBody('<p>Only 2 left in stock</p>');
       expect(await falseUrgency.run(makeCtx({ isVisible: () => false }))).toHaveLength(0);
     });
     // add the remaining positive and negative cases from the list above
   });
   ```

4. **Manual check** on `demo.html` and 3 real shopping/booking pages. Note false positives in `MEMORY.md` (Known bugs) and tighten the regexes if needed.

5. **Commit:** `feat(detectors): false urgency detector with tests`.

### Done when
- [ ] ≥ 3 positive and ≥ 3 negative tests pass
- [ ] The demo detector is gone
- [ ] No page freezes on very long pages (cap works)

---

## Phase 4: Detector 2, pre-checked add-ons (day 5)

**Goal:** flag checkboxes that are ticked by default and relate to paid add-ons, donations, subscriptions, or marketing opt-ins. Ignore boxes the user ticked.

### Steps

1. **Create `src/detectors/preChecked.ts`.**
   ```ts
   import type { Detector, DetectorHit } from './types';
   import { clip, cssPath, hashString, labelTextFor, normalizeText } from '../content/scanner';

   // Paid or consent-related add-on words in a checkbox label.
   const ADDON_RE = /\b(insurance|protection(?: plan)?|warranty|donat(?:e|ion)|charity|subscri(?:be|ption)|newsletter|membership|trial|auto[- ]?renew|add[- ]?on|premium|priority|extended|coverage)\b/i;
   // Price signals: currency symbol/amount, or "per month/year".
   const PRICE_RE = /(?:₹|rs\.?|inr|\$|€|£)\s?\d|\bper (?:month|year)\b|\/(?:mo|month|yr|year)\b/i;
   // Checkout-like pages.
   const CONTEXT_RE = /(checkout|cart|basket|payment|booking|order|review|summary|passenger|traveller|billing)/i;
   // Marketing-only wording (lower severity).
   const MARKETING_RE = /\b(newsletter|offers|deals|promotions?|updates)\b/i;

   // Boxes the user has changed themselves are never flagged.
   const touched = new WeakSet<Element>();
   if (typeof document !== 'undefined') {
     document.addEventListener('change', (e) => {
       if (e.isTrusted && e.target instanceof Element) touched.add(e.target);
     }, true);
   }

   export const preChecked: Detector = {
     id: 'preChecked',
     run(ctx) {
       const hits: DetectorHit[] = [];
       const contextual = CONTEXT_RE.test(ctx.pageUrl) || CONTEXT_RE.test(ctx.doc.title);
       const inputs = ctx.doc.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
       for (const input of Array.from(inputs).slice(0, 300)) {
         if (!input.checked || input.disabled || touched.has(input)) continue;
         const label = labelTextFor(input).slice(0, 200);
         if (!label || !ADDON_RE.test(label)) continue;
         const target = input.closest('label') ?? input.parentElement ?? input;
         if (!ctx.isVisible(target) && !ctx.isVisible(input)) continue;

         const priced = PRICE_RE.test(label) || PRICE_RE.test(normalizeText(target.textContent ?? '').slice(0, 200));
         const marketingOnly = MARKETING_RE.test(label) && !priced;
         const severity = priced ? 'high' : marketingOnly ? 'low' : 'medium';
         const confidence = priced && contextual ? 0.9 : priced ? 0.8 : contextual ? 0.7 : 0.5;

         hits.push({
           id: `preChecked:${hashString(cssPath(input) + label)}`,
           detector: 'preChecked',
           category: 'basket_sneaking',
           severity,
           confidence,
           title: 'Possible pre-ticked add-on',
           explanation: priced
             ? 'This extra is already ticked and appears to cost money. You may pay for it unless you untick it.'
             : 'This option is already ticked for you. Check what you are agreeing to before continuing.',
           evidence: clip(label),
           element: target,
         });
       }
       return hits;
     },
   };
   ```
   *Why the `touched` set:* a box the user ticked themselves is their choice, not a default. Only trusted (real user) events count.

2. **Register it** in the detector registry.

3. **Tests (`tests/preChecked.test.ts`).**
   - Positive: `<label><input type="checkbox" checked> Add travel insurance (₹499)</label>` → high; `<input id=a type=checkbox checked><label for=a>Donate ₹10 to charity</label>` → flagged; checked "Subscribe to newsletter" → low.
   - Negative: unchecked insurance box; checked box with label "Remember me"; checked "I agree to the terms" (not an add-on word); disabled checked box.
   Remember: use `isVisible: () => true`.

4. **Extend `demo.html`** and verify visually. Also check a real checkout-like page without paying anything (stop before payment).

5. **Commit:** `feat(detectors): pre-ticked add-on detector with tests`.

### Done when
- [ ] Tests pass (3+ positive, 3+ negative)
- [ ] Unticking then reloading shows the finding again (it is the page's default), but ticking a box yourself does not produce a finding
- [ ] Severity and confidence follow the rules above

---

## Phase 5: Data and ML, confirmshaming detector (days 6–8, MVP complete)

**Goal:** an on-device text classifier (TF-IDF + logistic regression) plus a few regex rules flag guilt-tripping decline buttons.

### Steps

1. **Python setup.**
   ```bash
   python -m venv .venv
   source .venv/bin/activate        # Windows: .venv\Scripts\activate
   ```
   `ml/requirements.txt`
   ```
   pandas
   numpy
   scikit-learn
   ```
   `pip install -r ml/requirements.txt`

2. **Build the labelled dataset `ml/data/labeled/buttons.csv`** with columns `text,label`. `label = 1` for confirmshaming, `0` for normal button/link text.
   - **Collect real examples by hand:** browse sites and note decline-button text. Aim for **≥ 150 positives and ≥ 500 negatives**.
   - Seed examples. Positives (1): "No thanks, I don't like saving money" · "I'll pay full price" · "No, I prefer missing out on deals" · "No thanks, I don't want free shipping" · "Maybe later, I'm happy being unprepared". Negatives (0): "No thanks" · "Not now" · "Skip" · "Cancel" · "Continue" · "Add to cart" · "Close" · "Remind me later" · "Maybe later" · "Learn more" · "Sign in" · "Decline".
   - **Hard negatives matter:** plain polite declines ("No thanks", "Not now", "Maybe later") must be labelled 0. The classifier should only flag *guilt* wording.
   - Optionally check whether a public labelled dark-pattern text dataset (from the 2019 "Dark Patterns at Scale" research) is still available, and use it if its licence allows. Put raw downloads in `ml/data/raw/` (git-ignored) and cite them in the README.
   - **Avoid leakage:** if you generate synthetic variants from templates (e.g., "No thanks, I {hate|don't like} {saving money|great deals}"), keep them only in the **training** split. The **test** split must be hand-collected real examples.

3. **Write `ml/train.py`.** It trains, picks a precision-first threshold using cross-validation on the training data, reports test metrics, and exports the model plus parity cases.
   ```python
   """Train the confirmshaming classifier and export it for in-browser inference.

   Run from the repo root:  python ml/train.py
   Outputs: src/ml/model.json, tests/fixtures/parity_cases.json
   """
   import json
   import re
   from pathlib import Path

   import numpy as np
   import pandas as pd
   from sklearn.feature_extraction.text import TfidfVectorizer
   from sklearn.linear_model import LogisticRegression
   from sklearn.metrics import classification_report, precision_recall_curve
   from sklearn.model_selection import cross_val_predict, train_test_split
   from sklearn.pipeline import make_pipeline

   DATA = Path("ml/data/labeled/buttons.csv")
   MODEL_OUT = Path("src/ml/model.json")
   PARITY_OUT = Path("tests/fixtures/parity_cases.json")
   TOKEN_RE = re.compile(r"[a-z0-9']+")


   def normalize(text: str) -> str:
       # Must match normalizeText/tokenize in src/ml/classifier.ts
       return text.replace("\u2018", "'").replace("\u2019", "'").lower()


   def tokenize(text: str) -> list[str]:
       return TOKEN_RE.findall(normalize(text))


   def main() -> None:
       df = pd.read_csv(DATA).dropna()
       df["text"] = df["text"].astype(str).str.strip()
       df = df.drop_duplicates(subset="text")
       print(df["label"].value_counts())

       X_train, X_test, y_train, y_test = train_test_split(
           df["text"], df["label"], test_size=0.2, stratify=df["label"], random_state=42
       )

       vec = TfidfVectorizer(
           tokenizer=tokenize, token_pattern=None, lowercase=False,
           ngram_range=(1, 2), min_df=2, max_features=3000, norm="l2",
       )
       clf = LogisticRegression(C=4.0, class_weight="balanced", max_iter=1000)
       pipe = make_pipeline(vec, clf)

       # Pick the lowest threshold that gives >= 0.90 precision, using out-of-fold predictions.
       oof = cross_val_predict(pipe, X_train, y_train, cv=5, method="predict_proba")[:, 1]
       prec, _rec, thr = precision_recall_curve(y_train, oof)
       ok = np.where(prec[:-1] >= 0.90)[0]
       threshold = float(thr[ok[0]]) if len(ok) else 0.5
       print(f"chosen threshold: {threshold:.3f}")

       pipe.fit(X_train, y_train)
       proba = pipe.predict_proba(X_test)[:, 1]
       print(classification_report(y_test, (proba >= threshold).astype(int), digits=3))

       terms = [None] * len(vec.vocabulary_)
       for term, idx in vec.vocabulary_.items():
           terms[int(idx)] = term
       model = {
           "version": 1,
           "threshold": threshold,
           "terms": terms,
           "idf": [float(x) for x in vec.idf_],
           "coef": [float(x) for x in clf.coef_[0]],
           "intercept": float(clf.intercept_[0]),
       }
       MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
       MODEL_OUT.write_text(json.dumps(model))

       sample = list(X_test.iloc[:20]) + ["No thanks, I hate saving money", "Continue", "", "???"]
       parity = [{"text": t, "proba": float(pipe.predict_proba([t])[0, 1])} for t in sample]
       PARITY_OUT.parent.mkdir(parents=True, exist_ok=True)
       PARITY_OUT.write_text(json.dumps(parity, indent=2))
       print(f"wrote {MODEL_OUT} ({MODEL_OUT.stat().st_size/1024:.0f} KB) and {PARITY_OUT}")


   if __name__ == "__main__":
       main()
   ```
   Run `python ml/train.py`. Read the report: you want high **precision** on class 1. Improve the *data* (more real examples, more hard negatives) before touching model settings.

4. **Write the in-browser classifier `src/ml/classifier.ts`.**
   ```ts
   import model from './model.json';

   interface Model { threshold: number; terms: string[]; idf: number[]; coef: number[]; intercept: number }
   const m = model as Model;
   const index = new Map<string, number>(m.terms.map((t, i) => [t, i]));

   // Must match ml/train.py (normalize + TOKEN_RE).
   const TOKEN_RE = /[a-z0-9']+/g;

   export function tokenize(text: string): string[] {
     return text.replace(/[\u2018\u2019]/g, "'").toLowerCase().match(TOKEN_RE) ?? [];
   }

   const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

   export function predictProba(text: string): number {
     const tokens = tokenize(text);
     const counts = new Map<number, number>();
     const add = (term: string): void => {
       const i = index.get(term);
       if (i !== undefined) counts.set(i, (counts.get(i) ?? 0) + 1);
     };
     for (let n = 0; n < tokens.length; n++) {
       add(tokens[n] as string);
       if (n + 1 < tokens.length) add(`${tokens[n]} ${tokens[n + 1]}`);
     }
     let norm = 0;
     const weights = new Map<number, number>();
     for (const [i, c] of counts) {
       const w = c * (m.idf[i] as number);
       weights.set(i, w);
       norm += w * w;
     }
     norm = Math.sqrt(norm);
     let z = m.intercept;
     if (norm > 0) for (const [i, w] of weights) z += (w / norm) * (m.coef[i] as number);
     return sigmoid(z);
   }

   export const THRESHOLD = m.threshold;
   ```

5. **Parity test `tests/classifier.test.ts`.** The JS output must match scikit-learn.
   ```ts
   import { describe, expect, it } from 'vitest';
   import { predictProba } from '../src/ml/classifier';
   import cases from './fixtures/parity_cases.json';

   describe('classifier parity with scikit-learn', () => {
     for (const c of cases as { text: string; proba: number }[]) {
       it(`matches for "${c.text}"`, () => {
         expect(Math.abs(predictProba(c.text) - c.proba)).toBeLessThan(1e-6);
       });
     }
   });
   ```

6. **Create `src/detectors/confirmshaming.ts`.**
   ```ts
   import type { Detector, DetectorHit } from './types';
   import { predictProba, THRESHOLD } from '../ml/classifier';
   import { clip, cssPath, hashString, normalizeText } from '../content/scanner';

   // Rule fallbacks for very recognisable guilt phrasing.
   const RULES: RegExp[] = [
     /^no,? thanks?,? i (?:don'?t|do not|prefer|would rather|hate|like|want)\b/i,
     /\bi'?ll (?:pay|stay|miss|go) (?:full price|unprepared|without)\b/i,
     /\bno,? i (?:don'?t|do not) (?:want|like|need) (?:to )?(?:save|savings|discounts?|deals?|free)/i,
   ];

   const CANDIDATES = 'button, a[href], [role="button"], input[type="button"], input[type="submit"]';

   function textOf(el: Element): string {
     const value = el instanceof HTMLInputElement ? el.value : el.textContent ?? '';
     return normalizeText(value);
   }

   export const confirmshaming: Detector = {
     id: 'confirmshaming',
     run(ctx) {
       const hits: DetectorHit[] = [];
       for (const el of Array.from(ctx.doc.querySelectorAll(CANDIDATES)).slice(0, 300)) {
         const text = textOf(el);
         const words = text.split(' ').length;
         if (words < 3 || words > 14 || text.length > 120) continue;
         if (!ctx.isVisible(el)) continue;
         const ruleHit = RULES.some((r) => r.test(text));
         const p = predictProba(text);
         if (!ruleHit && p < THRESHOLD) continue;
         hits.push({
           id: `confirmshaming:${hashString(cssPath(el) + text)}`,
           detector: 'confirmshaming',
           category: 'confirm_shaming',
           severity: 'medium',
           confidence: ruleHit ? 0.9 : Math.min(0.95, Math.max(0.5, p)),
           title: 'Possible guilt-tripping wording',
           explanation: 'This option is worded to make declining feel foolish or shameful. You can decline without agreeing with the wording.',
           evidence: clip(text),
           element: el,
         });
       }
       return hits;
     },
   };
   ```

7. **Register it and add tests** (`tests/confirmshaming.test.ts`): positives (3+): "No thanks, I don't like saving money", "I'll pay full price", "No, I don't want free shipping"; negatives (3+): "No thanks", "Not now", "Continue to payment", "Add to cart now". Inject `isVisible: () => true`.

8. **Manual check:** look at false positives on real pages; record them in `MEMORY.md` and add them as negatives to `buttons.csv`, then retrain.

9. **MVP checkpoint (end of day 8):** run through the PRD §6 "Must have" table. Commit `feat(ml): confirmshaming classifier with parity tests`. Tag `v0.1.0-mvp`.

### Done when
- [ ] `python ml/train.py` runs; test-set precision for class 1 is reported (aim ≥ 0.80)
- [ ] Parity test passes; model file is under ~150 KB
- [ ] Detector tests pass; no network request is made (check DevTools → Network)
- [ ] F1, F2, F3 working end-to-end in the browser

---

## Phase 6: Detector 4, button asymmetry (days 9–10)

**Goal:** inside dialogs and banners, flag when the "accept" option is much more visually prominent than the "decline" option.

### Steps

1. **Pure helpers first (testable without layout): `src/detectors/buttonAsymmetry.ts`.**
   - `parseColor(css: string): { r: number; g: number; b: number; a: number } | null` for `rgb(...)` and `rgba(...)` strings from `getComputedStyle`.
   - `relativeLuminance({r,g,b})` using the WCAG formula: for each channel `c = v/255`, `lin = c <= 0.03928 ? c/12.92 : ((c+0.055)/1.055)^2.4`; `L = 0.2126*R + 0.7152*G + 0.0722*B`.
   - `contrastRatio(a, b) = (max(L)+0.05) / (min(L)+0.05)`.
   - `prominenceScore(m: { area: number; contrast: number; filled: boolean; fontSize: number; fontWeight: number }): number`:
     ```ts
     const areaScore = Math.min(m.area / 10000, 3);          // 100x100 px -> 1
     const contrastScore = Math.min((m.contrast - 1) / 4, 3); // ratio 1 -> 0, 13 -> 3
     const fillScore = m.filled ? 2 : 0;                      // solid background vs link-like
     const fontScore = (m.fontSize / 16) * (m.fontWeight >= 600 ? 1.5 : 1);
     return areaScore + contrastScore + fillScore + fontScore;
     ```
   - Tunable constants at the top of the file: `RATIO_THRESHOLD = 2.5`.
   - **Unit-test these helpers with plain numbers**, no DOM needed (e.g., black on white = 21:1, equal colours = 1:1, `prominenceScore` of a big filled button greater than a small link).

2. **Find decision containers.** Candidates: `[role="dialog"], [aria-modal="true"], dialog[open]`, plus elements matching `[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [class*="modal" i], [class*="popup" i]`. Keep only visible containers with ≥ 2 clickable children (`button, a[href], [role="button"]`).

3. **Classify clickables by text.**
   ```ts
   const ACCEPT_RE = /\b(accept|agree|allow|ok|okay|yes|continue|got it|subscribe|sign up|join|get)\b/i;
   const DECLINE_RE = /\b(reject|decline|deny|refuse|no thanks?|no,? thanks?|not now|skip|maybe later|dismiss|close|cancel|no)\b/i;
   ```
   Within a container, take the first accept-like and the first decline-like element. If either is missing, skip (a "missing decline" finding is a stretch goal).

4. **Measure each element** in the browser: `getBoundingClientRect()` for area; `getComputedStyle` for `backgroundColor`, `color`, `fontSize`, `fontWeight`. For the element's *effective background*, walk up ancestors until a colour with alpha > 0.5 is found (cap at 6 levels; fall back to white). The container's background is the reference for contrast. `filled = element background alpha > 0.5 && differs from the container background`.

5. **Compare.** `ratio = (accept + 1) / (decline + 1)`. If `ratio >= RATIO_THRESHOLD`, emit a hit on the **decline** element:
   - `category: 'interface_interference'`, `severity: 'medium'`
   - `confidence`: 0.6 base, +0.2 if `ratio >= 4`, +0.1 if the decline option is a plain link (`<a>` with no fill)
   - `title: 'Possible lopsided choice'`
   - `explanation: 'The option to agree stands out much more than the option to decline, which can steer you toward agreeing.'`
   - `evidence`: `Agree: "{accept text}" vs decline: "{decline text}"` (clipped)

6. **Test in the browser** with the synthetic `demo.html` dialog (big filled "Yes, send me deals" vs tiny grey link). Then add a *balanced* dialog (two equally styled buttons) and confirm **no** finding.

7. **Tune the threshold** after Phase 9's evaluation; record old and new values in `MEMORY.md`.

8. **Commit:** `feat(detectors): button asymmetry detector`.

### Done when
- [ ] Helper functions have unit tests (colour maths, prominence ordering)
- [ ] Lopsided demo dialog is flagged; balanced dialog is not
- [ ] A container without a recognisable decline option does not crash

---

## Phase 7: Detector 5, resetting countdown timer (days 11–12)

**Goal:** flag countdowns that jump back up after real time has passed, or that restart after hitting zero. This is the most distinctive feature, so build it carefully.

### Steps

1. **Pure functions in `src/detectors/timerReset.ts` (unit-test them first).**
   ```ts
   import type { TimerRecord } from './types';

   /** Seconds remaining from "02:14:09", "14:09", or "2h 14m 09s". Returns null if not a countdown format. */
   export function parseCountdown(text: string): number | null {
     const t = text.trim();
     let m = /(?:^|\s)(\d{1,2}):(\d{2}):(\d{2})(?:\s|$)/.exec(t);
     if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
     m = /(?:^|\s)(\d{1,2}):(\d{2})(?:\s|$)/.exec(t);
     if (m) return Number(m[1]) * 60 + Number(m[2]);
     m = /(\d{1,2})\s*h\w*\s*(\d{1,2})\s*m\w*(?:\s*(\d{1,2})\s*s\w*)?/i.exec(t);
     if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
     return null;
   }

   export type Verdict = 'reset' | 'consistent' | 'unknown';

   /**
    * Compare the value seen now against what a real deadline would show,
    * given the last value we saw on a previous visit.
    */
   export function judgeReset(prev: TimerRecord | undefined, currentSeconds: number, nowMs: number, toleranceSec = 90): Verdict {
     if (!prev) return 'unknown';
     const elapsed = (nowMs - prev.lastSeenAt) / 1000;
     if (elapsed < 30) return 'unknown'; // too soon to judge (e.g. quick reloads)
     const expected = Math.max(prev.lastValue - elapsed, 0);
     return currentSeconds > expected + toleranceSec ? 'reset' : 'consistent';
   }
   ```
   Tests for `parseCountdown`: `"02:14:09"`, `"Ends in 14:09"`, `"2h 14m 09s"`, `"12.5 stars"` (null), `"2024"` (null). Tests for `judgeReset`: first visit → unknown; value lower than before after 10 min → consistent; same starting value after 3 h → reset; under 30 s elapsed → unknown.

2. **Candidate finding.** From `textBlocks(...)` keep blocks ≤ 60 characters where `parseCountdown(text) !== null`. Cap at 5 timers per page.

3. **Confirm it is really a countdown (not a clock).** Poll each candidate once per second for up to ~10 seconds (`setInterval`, 1000 ms; stop if the element disconnects). Record samples `(timeMs, seconds)`. Treat it as a countdown only if there are ≥ 3 samples, values never increase, and the total decrease is ≥ 2 seconds. A wall clock increases and is ignored.

4. **Check against the previous visit (persisted).**
   - Key: `hashString(origin + pathname + cssPath(el))`.
   - On first sample, `prev = await ctx.timerStore?.get(key)`. Once confirmed as a countdown, `verdict = judgeReset(prev, firstValue, ctx.now())`. If `'reset'`, emit a finding.
   - Save progress with `timerStore.set(key, { firstSeenAt, firstValue, lastSeenAt, lastValue })` at most once per 5 s and on `pagehide`.

5. **Check for loops in the same visit.** If a later sample is more than `toleranceSec` above the previous sample, the timer restarted: emit a finding ("restarted after reaching zero").

6. **Finding details.**
   - `category: 'false_urgency'`, `severity: 'high'`, `confidence: 0.75` (lowered because genuine recurring deadlines exist)
   - `title: 'Possible resetting timer'`
   - `explanation: 'A real deadline keeps counting down between visits. This timer started again from a higher value, so the deadline may not be real.'`
   - `evidence: 'Timer showed 00:12:00 earlier, now shows 02:00:00'` (format the numbers with a small helper)

7. **Timer store adapter: `src/content/timerStore.ts`.** Implements `TimerStore` over `chrome.storage.local` key `timers`. On every `set`, delete entries older than 7 days and keep at most 200 (drop the oldest by `lastSeenAt`). Store numbers only. Pass it in `ScanContext.timerStore` from `content/index.ts`.

8. **Rescan integration.** The detector's first `run()` returns whatever is already known and starts the polling; when polling concludes it adds the finding and calls `ctx.requestRescan()` so the next scan includes it (keep the finding in module-level state keyed by id so later scans return it).

9. **Manual test with a synthetic page.** Create `tests/fixtures/timer-demo.html` with a script that counts down from `02:00:00` and **restarts at 02:00:00 on every page load**. Visit it, wait 40 s, leave for 2+ minutes, return: the finding should appear. Then make a second page whose deadline is a fixed timestamp (e.g., computed from a stored absolute time) and confirm it is **not** flagged.

10. **Clear data:** add a "Clear saved timer data" action later in Phase 8 (settings).

11. **Commit:** `feat(detectors): resetting countdown timer detector`.

### Done when
- [ ] `parseCountdown` and `judgeReset` are fully unit-tested
- [ ] Wall clocks and static times such as "12:30" are not flagged
- [ ] The resetting demo is flagged; the fixed-deadline demo is not
- [ ] Only numbers are stored; entries expire after 7 days

---

## Phase 8: Settings, popup polish, scoring, report export (day 13)

**Goal:** a finished popup that follows `DESIGN.md`, with controls and exportable reports.

### Steps

1. **Apply the design.** Download Atkinson Hyperlegible (Regular, Bold, Italic) from its official source into `public/fonts/` with its licence file; finish `src/popup/tokens.css`; add `src/popup/styles.css` and import both in `main.tsx`. Build the components listed in `DESIGN.md` §8 in `src/popup/components/`.

2. **Verdict and risk pill.** Use the copy deck (`DESIGN.md` §9): 0 / 1 / n findings. The pill always shows the word (none / low / medium / high).

3. **Finding rows.** Left 3 px edge in the severity colour, shape glyph, title, evidence in italics, explanation, "Resembles: {category label}". The whole row is a `<button>`. Sort findings by severity then confidence.

4. **Category labels: `src/shared/guidelines.ts`.**
   ```ts
   import type { GuidelineCategory } from './types';

   // Names follow the 13 specified patterns in the CCPA's 2023 guidelines. Verify wording against Annexure 1.
   export const CATEGORY_LABEL: Record<GuidelineCategory, string> = {
     false_urgency: 'False urgency',
     basket_sneaking: 'Basket sneaking',
     confirm_shaming: 'Confirm shaming',
     interface_interference: 'Interface interference',
     trick_question: 'Trick question',
   };
   ```

5. **Controls (footer).**
   - Master switch (updates `settings.enabled`).
   - "Show highlights" toggle (`settings.highlights`); the content script should listen to `chrome.storage.onChanged` and call `highlighter.render`/`clear` accordingly.
   - "Pause on this site" / "Resume on this site" (add/remove the tab's origin in `settings.disabledOrigins`; get the origin from `TabState.origin`).
   - Per-detector toggles in a small "Settings" section (collapsible).
   - "Clear saved timer data" (`chrome.storage.local.remove('timers')`).

6. **Copy report.** Build Markdown and write it with `navigator.clipboard.writeText`:
   ```md
   # DarkPatternSpotter report
   Page: {origin}{path}  |  Scanned: {ISO time}  |  Risk: {label} ({score}/10)

   ## Findings ({n})
   - **{title}** ({severity}, confidence {0.xx}) resembles *{category label}*
     - Evidence: "{evidence}"
     - Why: {explanation}

   _Automated, possible findings only. Not legal advice._
   ```
   The button text changes to "Report copied" for 2 seconds.

7. **Edge states.** Restricted pages (`chrome://`, Web Store): show "Chrome doesn't allow extensions to run on this page." (detect when no state arrives and the tab URL scheme is not http/https; you can read `tab.url` only if you add the `tabs` permission, so instead show the generic "Scanning this page. Reload it if nothing appears." copy). Paused state copy from the deck.

8. **Accessibility pass** using the checklist in `DESIGN.md` §12: keyboard order, focus ring, `role="switch"`, contrast in light and dark mode.

9. **Tests:** unit-test a pure `buildReport(state)` function and the sort function.

10. **Commit:** `feat(popup): settings, polished UI and report export`.

### Done when
- [ ] Popup matches `DESIGN.md` in light and dark mode
- [ ] All toggles persist across reloads and affect the page immediately
- [ ] "Copy report" output is correct and readable
- [ ] Keyboard-only use works end to end

---

## Phase 9: Evaluation (day 14)

**Goal:** measurable precision and recall per detector on labelled pages, so the README can show real numbers.

### Steps

1. **Create the eval entry `src/eval/entry.ts`.** It exposes a scan function for Playwright. It must use only the pure detectors (no `chrome.*`; skip `timerReset`).
   ```ts
   import { falseUrgency } from '../detectors/falseUrgency';
   import { preChecked } from '../detectors/preChecked';
   import { confirmshaming } from '../detectors/confirmshaming';
   import { buttonAsymmetry } from '../detectors/buttonAsymmetry';
   import { toFinding } from '../detectors';
   import { defaultIsVisible } from '../content/scanner';
   import type { Finding } from '../shared/types';

   declare global {
     interface Window { __DPS_scan: () => Promise<Finding[]> }
   }

   window.__DPS_scan = async () => {
     const ctx = { doc: document, now: Date.now, pageUrl: location.href, isVisible: defaultIsVisible, requestRescan: () => {} };
     const out: Finding[] = [];
     for (const d of [falseUrgency, preChecked, confirmshaming, buttonAsymmetry]) {
       out.push(...(await d.run(ctx)).map(toFinding));
     }
     return out;
   };
   ```
   `npm run build` now also writes `dist-eval/eval-bundle.js`.

2. **Collect snapshots.** Save **30–50 pages** as single self-contained HTML files (use a "save page as single file" browser extension) into `eval/snapshots/` (git-ignored). Include a mix: pages with patterns, and **at least 10 "clean" pages** (news articles, documentation, blogs). Also add your synthetic fixtures.

3. **Label them by hand: `eval/labels.json`.**
   ```json
   {
     "hotel-checkout.html": [
       { "category": "false_urgency", "text_contains": "rooms left" },
       { "category": "basket_sneaking", "text_contains": "travel insurance" }
     ],
     "docs-page.html": []
   }
   ```
   A page with no patterns has an empty list. Label *before* looking at the detector output to avoid bias.

4. **Write `eval/run_eval.py`.**
   ```python
   """Run detectors on saved pages in headless Chromium and report precision/recall per category."""
   import json
   from collections import defaultdict
   from pathlib import Path

   from playwright.sync_api import sync_playwright

   SNAP = Path("eval/snapshots")
   LABELS = json.loads(Path("eval/labels.json").read_text())
   BUNDLE = Path("dist-eval/eval-bundle.js")


   def main() -> None:
       tp = defaultdict(int); fp = defaultdict(int); fn = defaultdict(int)
       with sync_playwright() as p:
           browser = p.chromium.launch()
           page = browser.new_page(viewport={"width": 1280, "height": 900})
           for name, labels in LABELS.items():
               page.goto((SNAP / name).resolve().as_uri())
               page.wait_for_timeout(500)
               page.add_script_tag(path=str(BUNDLE))
               findings = page.evaluate("window.__DPS_scan()")
               matched = set()
               for f in findings:
                   hit = next((i for i, l in enumerate(labels)
                               if i not in matched and l["category"] == f["category"]
                               and l["text_contains"].lower() in f["evidence"].lower()), None)
                   if hit is None:
                       fp[f["category"]] += 1
                   else:
                       matched.add(hit); tp[f["category"]] += 1
               for i, l in enumerate(labels):
                   if i not in matched:
                       fn[l["category"]] += 1
           browser.close()

       rows = ["| Category | TP | FP | FN | Precision | Recall |", "|---|---|---|---|---|---|"]
       for cat in sorted(set(tp) | set(fp) | set(fn)):
           prec = tp[cat] / (tp[cat] + fp[cat]) if tp[cat] + fp[cat] else 0.0
           rec = tp[cat] / (tp[cat] + fn[cat]) if tp[cat] + fn[cat] else 0.0
           rows.append(f"| {cat} | {tp[cat]} | {fp[cat]} | {fn[cat]} | {prec:.2f} | {rec:.2f} |")
       out = "\n".join(rows)
       print(out)
       Path("eval/results").mkdir(parents=True, exist_ok=True)
       Path("eval/results/latest.md").write_text(out)


   if __name__ == "__main__":
       main()
   ```
   Setup: `pip install playwright` then `playwright install chromium`. Run: `npm run build && python eval/run_eval.py`.

5. **Baselines.** Compare confirmshaming against a naive keyword list (e.g., contains "no thanks" and "I"), and false urgency against a bare "left|hurry" search. A table that shows your detector next to its naive baseline makes your numbers meaningful.

6. **Tune, then freeze.** Adjust thresholds (`RATIO_THRESHOLD`, classifier threshold, regexes) to improve precision. Record every change in `MEMORY.md`. Keep a small **untouched** set of pages you never tune on, and report numbers from that set too.

7. **Write an honest limitations section** (genuine scarcity looks identical to fake scarcity; English only; custom checkboxes; thresholds tuned on N pages).

8. **Commit:** `feat(eval): Playwright evaluation harness and results`.

### Done when
- [ ] `eval/results/latest.md` exists with per-category numbers
- [ ] Baseline comparison included
- [ ] False-positive review on "clean" pages done (target ≤ 1 finding per page on average)
- [ ] `MEMORY.md` has the results table

---

## Phase 10: Polish, docs and release (day 15)

**Goal:** a repo and demo a recruiter can understand in 60 seconds.

### Steps

1. **Icons.** Export the logo from `DESIGN.md` §13 to `public/icons/icon16.png`, `icon48.png`, `icon128.png`. Add to `manifest.json`:
   ```json
   "icons": { "16": "icons/icon16.png", "48": "icons/icon48.png", "128": "icons/icon128.png" },
   "action": { "default_popup": "popup.html", "default_title": "DarkPatternSpotter",
               "default_icon": { "16": "icons/icon16.png", "48": "icons/icon48.png" } }
   ```

2. **Verify the privacy claim.** Open DevTools → Network on the popup (right-click the popup → Inspect) and on a page with the extension; confirm no requests come from the extension. Document how to check this in the README.

3. **README.md** (this is what recruiters read first). Include: one-sentence pitch; 15-second GIF; features; **how it works** (diagram from `ARCHITECTURE.md`); **install in 3 steps** (download release zip → `chrome://extensions` → Load unpacked); the **evaluation table** with baselines; **limitations**; privacy statement; tech stack; project structure; how to run tests; licence (MIT); acknowledgements (guidelines, datasets, fonts with licences).

4. **Demo.** Record a 60-second screen capture on a *synthetic* demo page (no real brands): show the badge, hover a tooltip, click a popup row, show the report, then show the Network tab empty. Convert to a GIF for the README.

5. **CI (optional but impressive).** `.github/workflows/ci.yml` running `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` on every push.

6. **Release.**
   ```bash
   npm run build
   cd dist && zip -r ../darkpatternspotter-v1.0.0.zip . && cd ..
   git tag v1.0.0 && git push --tags
   ```
   Attach the zip to a GitHub release. The Chrome Web Store is optional (small one-time developer fee and a review).

7. **Resume line (fill in your real numbers).**
   > Built **DarkPatternSpotter**, a privacy-first Chrome extension (TypeScript, Manifest V3) that detects deceptive UI patterns aligned with India's 2023 dark-pattern guidelines. Five detectors (DOM heuristics + an on-device TF-IDF/logistic-regression classifier trained in Python) reach **X% precision / Y% recall** on **N** hand-labelled pages versus **Z%** for keyword baselines. Zero network requests; Vitest + Playwright test suite.

8. **Interview talking points.** Why on-device? (privacy, no hosting cost.) Why Shadow DOM? (no layout shift or CSS clashes.) How does the timer detector avoid flagging wall clocks? (monotonic decrease over ≥ 3 samples.) What are the false-positive risks? (genuine scarcity looks identical.) How did you test layout-dependent code? (Playwright harness.)

9. **Final checklist and commit:** `docs: README, demo and v1.0.0 release`.

### Done when
- [ ] A stranger can install from the release and see a finding in under 60 seconds
- [ ] README has the GIF, the evaluation table, the limitations and the privacy statement
- [ ] CI is green; release is tagged
- [ ] `MEMORY.md` marks all phases complete

---

## Appendix: if you fall behind

Cut in this order (never cut tests or the privacy rules): Phase 7 timer detector → settings beyond on/off and pause → report export → baselines → CI. The MVP (Phases 0–5) alone is already a complete, demonstrable project.

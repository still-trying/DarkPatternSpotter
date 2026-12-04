import type { DetectorHit } from '../detectors/types';
import type { Severity } from '../shared/types';
import { OVERLAY_HOST_ID } from './scanner';

const COLOR: Record<Severity, string> = { high: '#C8102E', medium: '#B45309', low: '#7A3E9D' };
const SHAPE: Record<Severity, string> = { high: '▲', medium: '◆', low: '●' };
const BADGE_RADIUS: Record<Severity, string> = { high: '4px', medium: '3px', low: '50%' };

// DESIGN.md §7 + §12: 22 px badge with a transparent 2 px padding so the hit target is >= 24 px,
// and the tooltip closes on Esc as well as on blur / mouse-out.
const CSS = `
  .layer { position: fixed; inset: 0; pointer-events: none; font: 13px/1.4 system-ui, sans-serif; }
  .box { position: absolute; box-sizing: border-box; border: 2px dashed var(--c); border-radius: 4px; background: var(--t); }
  .box.pulse { animation: pulse 700ms ease-out 1; }
  @keyframes pulse { 0% { box-shadow: 0 0 0 0 var(--c); } 100% { box-shadow: 0 0 0 12px transparent; } }
  .badge { position: absolute; top: -12px; left: -12px; width: 22px; height: 22px; padding: 0; border: 0;
           background: var(--c); color: #fff; font-size: 11px; line-height: 22px; text-align: center;
           cursor: pointer; pointer-events: auto; }
  .badge::after { content: ''; position: absolute; inset: -2px; }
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

/** DESIGN.md §7: Esc closes the tooltip (a closed root still exposes activeElement). */
function onKeyDown(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  const active = root?.activeElement;
  if (active instanceof HTMLElement) active.blur();
}

function ensureLayer(): HTMLDivElement {
  if (layer) return layer;
  const host = document.createElement('div');
  host.id = OVERLAY_HOST_ID;
  host.style.cssText =
    'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
  root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = CSS; // static string only
  layer = document.createElement('div');
  layer.className = 'layer';
  root.append(style, layer);
  document.documentElement.appendChild(host);
  const schedule = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(position);
  };
  window.addEventListener('scroll', schedule, { passive: true, capture: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('keydown', onKeyDown);
  return layer;
}

function position(): void {
  for (const { hit, box } of items) {
    const r = hit.element.getBoundingClientRect();
    const hidden =
      !hit.element.isConnected || r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight;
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

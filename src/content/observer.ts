import { OVERLAY_HOST_ID } from './scanner';

/** Calls onChange (debounced) when the DOM changes in a way that could affect findings. */
export function observeDom(onChange: () => void, delayMs = 800, minGapMs = 2000): () => void {
  if (!document.body) return () => {};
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

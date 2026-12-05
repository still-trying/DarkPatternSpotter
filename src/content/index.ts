import { runDetectors, toFinding } from '../detectors';
import { buildTabState } from '../shared/scoring';
import { loadSettings } from '../shared/settings';
import { isFocusFindingMessage, isRescanMessage } from '../shared/messages';
import { defaultIsVisible } from './scanner';
import { observeDom } from './observer';
import { timerStore } from './timerStore';
import * as highlighter from './highlighter';

let scanning = false;
let pending = false;

async function scan(): Promise<void> {
  if (scanning) {
    pending = true;
    return;
  }
  scanning = true;
  try {
    const settings = await loadSettings();
    const paused = !settings.enabled || settings.disabledOrigins.includes(location.origin);
    const hits = paused
      ? []
      : await runDetectors(
          {
            doc: document,
            now: Date.now,
            pageUrl: location.href,
            isVisible: defaultIsVisible,
            requestRescan: () => void scan(),
            timerStore,
          },
          settings,
        );
    highlighter.render(hits, settings.highlights && !paused);
    const state = buildTabState(location, hits.map(toFinding));
    try {
      await chrome.runtime.sendMessage({ type: 'SCAN_RESULT', state });
    } catch {
      /* extension was reloaded; ignore */
    }
  } finally {
    scanning = false;
    if (pending) {
      pending = false;
      setTimeout(() => void scan(), 1000);
    }
  }
}

void scan();
observeDom(() => void scan());

// Property changes on checkboxes do not mutate the `checked` attribute, so rescan on user toggle
// (bubble phase runs after preChecked's capture listener marks `touched`).
document.addEventListener('change', (e) => {
  if (e.isTrusted && e.target instanceof HTMLInputElement && e.target.type === 'checkbox') {
    void scan();
  }
});

// The popup writes settings; re-scanning applies enabled, pause, highlights and detector toggles.
chrome.storage.onChanged.addListener((changes: Record<string, chrome.storage.StorageChange>, area: string) => {
  if (area === 'local' && changes['settings']) void scan();
});

chrome.runtime.onMessage.addListener((msg: unknown) => {
  if (isRescanMessage(msg)) void scan();
  if (isFocusFindingMessage(msg)) highlighter.focusFinding(msg.id);
});

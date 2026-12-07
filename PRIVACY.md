# Privacy Policy — DarkPatternSpotter

_Effective date: 2026-12-07_

**DarkPatternSpotter** runs **100% on your device**. It makes **zero network requests**, includes no analytics, telemetry, ads, or remote code, and never sends web page content or user data to any external server.

---

## 1. What Data Is Processed (On-Device Only)

- **Rendered page content:** When you visit `http://` or `https://` pages, the content script inspects visible DOM text, checkboxes, dialogs, and countdown timers locally in your browser to highlight possible manipulative UI patterns.
- **No persistent page text:** Web page text is never written to persistent storage. Any matched snippets (capped at 120 characters for the popup summary) stay in transient session memory (`chrome.storage.session`) for the open tab and are automatically cleared when the tab reloads, closes, or the browser closes.

## 2. What Is Stored Locally (`chrome.storage.local`)

Only the following extension state is saved locally in your browser via Chrome's `storage` API:

1. **Extension & detector settings (`settings`):**
   - Master on/off state and highlight toggle (`enabled`, `highlights`)
   - Per-detector toggles (`falseUrgency`, `preChecked`, `confirmshaming`, `buttonAsymmetry`, `timerReset`)
   - Origins you chose to pause (`disabledOrigins`)
2. **Resetting-timer history (`timers`):**
   - Numeric-only timestamps and countdown durations (`firstSeenAt`, `firstValue`, `lastSeenAt`, `lastValue`) keyed by a one-way hash of the page URL and element selector (`p...`).
   - No page text or personal data is stored. Entries automatically expire after **7 days** (and are capped at **200** entries). You can delete all saved timer data at any time via **Settings → Clear saved timer data** in the popup.

## 3. Permissions Justification

- **`storage`:** Used exclusively to store your local preferences (`settings`), transient per-tab popup results (`chrome.storage.session`), and 7-day numeric-only timer records (`timers`).
- **Site access (`http://*/*`, `https://*/*` content script):** Used exclusively on-device to scan rendered pages and draw in-page highlight overlays inside a closed Shadow DOM.

## 4. Data Sharing & Clipboard Export

- **No third-party sharing:** DarkPatternSpotter collects no personal data, browsing history, or telemetry, and transmits nothing off your device.
- **Manual report export:** Clicking **Copy report** in the popup writes a Markdown summary to your local clipboard only when you explicitly trigger it.

## 5. Contact

Questions or issues can be opened in the project repository:
https://github.com/still-trying/DarkPatternSpotter/issues

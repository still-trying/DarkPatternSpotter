import { useCallback, useEffect, useState } from 'react';
import type { DetectorId, Settings, TabState } from '../shared/types';
import { isTabState } from '../shared/messages';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../shared/settings';
import { buildReport, sortFindings } from '../shared/report';
import { Header } from './components/Header';
import { Verdict } from './components/Verdict';
import { FindingRow } from './components/FindingRow';
import { EmptyState } from './components/EmptyState';
import { Button } from './components/Button';
import { Toggle } from './components/Toggle';

const DETECTOR_LABEL: Record<DetectorId, string> = {
  falseUrgency: 'False urgency',
  preChecked: 'Pre-ticked add-ons',
  confirmshaming: 'Guilt-tripping wording',
  buttonAsymmetry: 'Lopsided choices',
  timerReset: 'Resetting timers',
};

const DETECTOR_IDS = Object.keys(DETECTOR_LABEL) as DetectorId[];

export function statusMessage(enabled: boolean, paused: boolean, hasState: boolean): string | null {
  if (!enabled) return 'DarkPatternSpotter is turned off. Turn it back on any time.';
  if (paused) return 'Paused on this site. Turn it back on any time.';
  if (!hasState) return 'Scanning this page. Reload it if nothing appears.';
  return null;
}

export function App(): React.JSX.Element {
  const [tabId, setTabId] = useState<number | null>(null);
  const [state, setState] = useState<TabState | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    void chrome.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => setTabId(tab?.id ?? null));
    void loadSettings().then(setSettings);
  }, []);

  useEffect(() => {
    if (tabId === null) return;
    const key = `tab:${tabId}`;
    void chrome.storage.session.get(key).then((stored: Record<string, unknown>) => {
      const next = stored[key];
      setState(isTabState(next) ? next : null);
    });
    const onChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ): void => {
      if (area === 'session' && changes[key]) {
        const next = changes[key]?.newValue;
        setState(isTabState(next) ? next : null);
      }
      // Another popup or the settings page may have changed the settings.
      if (area === 'local' && changes['settings']) void loadSettings().then(setSettings);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, [tabId]);

  const update = useCallback((next: Settings): void => {
    setSettings(next);
    void saveSettings(next);
  }, []);

  /** Restricted pages have no content script, so a failed send is expected there. */
  const focus = useCallback(
    (id: string): void => {
      if (tabId === null) return;
      void chrome.tabs.sendMessage(tabId, { type: 'FOCUS_FINDING', id }).catch(() => {});
    },
    [tabId],
  );

  const copyReport = useCallback((): void => {
    if (!state) return;
    void navigator.clipboard
      .writeText(buildReport(state))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err: unknown) => {
        console.warn('[DPS] clipboard write failed', err);
      });
  }, [state]);

  const clearTimers = useCallback((): void => {
    void chrome.storage.local.remove('timers').then(() => {
      setCleared(true);
      setTimeout(() => setCleared(false), 2000);
    });
  }, []);

  const origin = state?.origin ?? null;
  const paused = origin !== null && settings.disabledOrigins.includes(origin);
  const findings = state ? sortFindings(state.findings) : [];
  const status = statusMessage(settings.enabled, paused, state !== null);

  const togglePause = (): void => {
    if (origin === null) return;
    const disabledOrigins = paused
      ? settings.disabledOrigins.filter((entry) => entry !== origin)
      : [...settings.disabledOrigins, origin];
    update({ ...settings, disabledOrigins });
  };

  const toggleDetector = (id: DetectorId, on: boolean): void => {
    update({ ...settings, detectors: { ...settings.detectors, [id]: on } });
  };

  return (
    <div className="popup">
      <Header
        enabled={settings.enabled}
        onToggle={() => update({ ...settings, enabled: !settings.enabled })}
      />

      {status ? (
        <p className="paused">{status}</p>
      ) : state && findings.length > 0 ? (
        <>
          <Verdict state={state} count={findings.length} />
          <ul className="rows">
            {findings.map((finding) => (
              <FindingRow
                key={finding.id}
                finding={finding}
                onFocus={() => focus(finding.id)}
              />
            ))}
          </ul>
        </>
      ) : (
        <EmptyState />
      )}

      <footer className="footer">
        <div className="footer-row">
          <Toggle
            label="Show highlights"
            checked={settings.highlights}
            onChange={(on) => update({ ...settings, highlights: on })}
          />
        </div>
        <div className="footer-row">
          <Button variant="quiet" onClick={togglePause} disabled={origin === null}>
            {paused ? 'Resume on this site' : 'Pause on this site'}
          </Button>
          <Button variant="primary" onClick={copyReport} disabled={!state}>
            {copied ? 'Report copied' : 'Copy report'}
          </Button>
          <Button variant="quiet" onClick={() => setShowSettings((open) => !open)}>
            Settings
          </Button>
        </div>
        {showSettings && (
          <div className="settings">
            {DETECTOR_IDS.map((id) => (
              <Toggle
                key={id}
                label={DETECTOR_LABEL[id]}
                checked={settings.detectors[id]}
                onChange={(on) => toggleDetector(id, on)}
              />
            ))}
            <div className="footer-row">
              <Button variant="quiet" onClick={clearTimers}>
                {cleared ? 'Timer data cleared' : 'Clear saved timer data'}
              </Button>
            </div>
          </div>
        )}
        <p className="privacy">Everything runs on your device. Nothing is sent anywhere.</p>
      </footer>
    </div>
  );
}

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
  const stored: Record<string, unknown> = await chrome.storage.local.get('settings');
  const saved = stored['settings'] as Partial<Settings> | undefined;
  return {
    ...DEFAULT_SETTINGS,
    ...(saved ?? {}),
    detectors: { ...DEFAULT_SETTINGS.detectors, ...(saved?.detectors ?? {}) },
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings });
}

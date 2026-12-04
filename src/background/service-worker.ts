import type { RiskLabel } from '../shared/types';
import { isScanResultMessage } from '../shared/messages';

const BADGE_COLOR: Record<RiskLabel, string> = {
  none: '#1B7F5C',
  low: '#7A3E9D',
  medium: '#B45309',
  high: '#C8102E',
};

// Workers are ephemeral, so no in-memory state: everything lives in chrome.storage.
chrome.runtime.onMessage.addListener((msg: unknown, sender) => {
  if (!isScanResultMessage(msg) || sender.tab?.id === undefined) return;
  const tabId = sender.tab.id;
  const state = msg.state;
  void chrome.storage.session.set({ [`tab:${tabId}`]: state });
  const count = state.findings.length;
  void chrome.action.setBadgeText({ tabId, text: count ? String(count) : '' });
  void chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR[state.riskLabel] });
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

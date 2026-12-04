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

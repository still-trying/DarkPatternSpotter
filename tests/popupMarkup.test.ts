import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RiskPill } from '../src/popup/components/RiskPill';
import { FindingRow } from '../src/popup/components/FindingRow';
import { Header } from '../src/popup/components/Header';
import { EmptyState } from '../src/popup/components/EmptyState';
import { statusMessage } from '../src/popup/App';
import type { Finding, RiskLabel } from '../src/shared/types';

const finding: Finding = {
  id: 'confirmshaming:abc',
  detector: 'confirmshaming',
  category: 'confirm_shaming',
  severity: 'medium',
  confidence: 0.82,
  title: 'Possible guilt-tripping wording',
  explanation: 'Declining is written as a refusal rather than a choice.',
  evidence: 'No thanks, I like paying more',
};

describe('RiskPill', () => {
  it('says the risk word instead of relying on colour', () => {
    const labels: RiskLabel[] = ['none', 'low', 'medium', 'high'];
    for (const label of labels) {
      const html = renderToStaticMarkup(createElement(RiskPill, { label }));
      expect(html).toContain(`pill-${label}`);
      expect(html).toContain(`>${label}<`);
    }
  });
});

describe('FindingRow', () => {
  const html = renderToStaticMarkup(createElement(FindingRow, { finding, onFocus: () => {} }));

  it('makes the whole row one button', () => {
    expect(html.startsWith('<li')).toBe(true);
    expect(html).toContain('<button type="button" class="row"');
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it('shows the title, italic evidence, explanation and category label', () => {
    expect(html).toContain('Possible guilt-tripping wording');
    expect(html).toContain('row-evidence');
    expect(html).toContain('No thanks, I like paying more');
    expect(html).toContain('Declining is written as a refusal rather than a choice.');
    expect(html).toContain('Resembles: Confirm shaming');
  });

  it('states the severity in text for screen readers and hides the decorative glyph', () => {
    expect(html).toContain('sr-only');
    expect(html).toContain('medium severity.');
    expect(html).toContain('aria-hidden="true"');
  });
});

describe('Header and EmptyState', () => {
  it('exposes the master switch with role="switch"', () => {
    const html = renderToStaticMarkup(createElement(Header, { enabled: true, onToggle: () => {} }));
    expect(html).toContain('role="switch"');
    expect(html).toContain('DarkPatternSpotter');
    expect(html).toContain('>On<');
  });

  it('keeps the empty state honest about a clean page', () => {
    const html = renderToStaticMarkup(createElement(EmptyState));
    expect(html).toContain('No tricks spotted on this page');
    expect(html).toContain('doesn&#x27;t prove the page is clean');
  });

  it('distinguishes master-off, site-paused, scanning, and active states', () => {
    expect(statusMessage(false, false, true)).toContain('turned off');
    expect(statusMessage(true, true, true)).toContain('Paused on this site');
    expect(statusMessage(true, false, false)).toContain('Scanning this page');
    expect(statusMessage(true, false, true)).toBeNull();
  });
});

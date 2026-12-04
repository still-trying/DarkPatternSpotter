import { describe, expect, it } from 'vitest';
import manifest from '../public/manifest.json';

interface ManifestShape {
  manifest_version: number;
  minimum_chrome_version?: string;
  permissions?: string[];
  host_permissions?: string[];
  background?: { service_worker?: string };
  content_scripts?: { matches: string[]; js: string[]; run_at?: string }[];
  action?: { default_popup?: string };
}

const m = manifest as ManifestShape;

// Guards the promises in PRD §8 and ARCHITECTURE §10 that are easy to break by accident.
describe('manifest', () => {
  it('is a Manifest V3 extension targeting Chrome 110+', () => {
    expect(m.manifest_version).toBe(3);
    expect(m.minimum_chrome_version).toBe('110');
  });

  it('requests storage only and no host permissions', () => {
    expect(m.permissions).toEqual(['storage']);
    expect(m.host_permissions).toBeUndefined();
  });

  it('runs one content script on http and https pages at document_idle', () => {
    expect(m.content_scripts).toHaveLength(1);
    expect(m.content_scripts?.[0]?.matches).toEqual(['http://*/*', 'https://*/*']);
    expect(m.content_scripts?.[0]?.run_at).toBe('document_idle');
  });

  it('declares the service worker and the popup action', () => {
    expect(m.background?.service_worker).toBe('background.js');
    expect(m.action?.default_popup).toBe('popup.html');
  });
});

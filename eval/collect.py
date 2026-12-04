"""Save pages as self-contained HTML files for the evaluation harness.

Snapshots are third-party pages, so they stay in the git-ignored eval/snapshots/.
Layout matters: button asymmetry reads computed colours, so same-origin stylesheets
are inlined before the HTML is written (cross-origin sheets cannot be read).
"""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

READ_STYLES = """
() => {
  const chunks = [];
  for (const sheet of document.styleSheets) {
    let rules = null;
    try {
      rules = sheet.cssRules;
    } catch (e) {
      continue; // cross-origin sheet: not readable from page JS
    }
    if (!rules) continue;
    chunks.push(Array.from(rules).map((r) => r.cssText).join('\\n'));
  }
  return chunks.join('\\n');
}
"""

INLINE_STYLES = """
(css) => {
  for (const link of Array.from(document.querySelectorAll('link[rel="stylesheet"]'))) {
    link.remove();
  }
  const style = document.createElement('style');
  style.setAttribute('data-dps-eval', 'inlined');
  style.textContent = css;
  document.head.appendChild(style);
}
"""


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--urls', default='eval/urls.json', help='JSON list of {name, url}')
    parser.add_argument('--out', default='eval/snapshots', help='snapshot folder (git-ignored)')
    parser.add_argument('--wait-ms', type=int, default=2500, help='settle time after load')
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    entries = json.loads(Path(args.urls).read_text())
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        page.set_default_timeout(30000)
        for entry in entries:
            name, url = entry['name'], entry['url']
            try:
                page.goto(url, wait_until='domcontentloaded')
                page.wait_for_timeout(args.wait_ms)
                css = page.evaluate(READ_STYLES)
                if css:
                    page.evaluate(INLINE_STYLES, css)
                html = page.content()
            except Exception as err:  # noqa: BLE001 - one bad page must not stop the run
                print(f'skip {name}: {err}')
                continue
            (out / f'{name}.html').write_text(html, encoding='utf-8')
            chars = len(page.inner_text('body'))
            print(f'saved {name} ({chars} chars of text)')
        browser.close()


if __name__ == '__main__':
    main()

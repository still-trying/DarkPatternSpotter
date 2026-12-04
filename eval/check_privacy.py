"""Confirm the extension never touches the network (README's DevTools check, made executable).

Two checks:
1. Static: extension source must not use a network API, a remote url() or a remote <img>.
2. Runtime: the built popup is loaded in headless Chromium with every request recorded
   and must make zero http(s) requests. Outside Chrome its chrome.* calls throw, which is
   expected and printed, but is not a request.
"""

import re
from pathlib import Path

from playwright.sync_api import sync_playwright

NETWORK_APIS = [
    ('fetch', re.compile(r'\bfetch\s*\(')),
    ('XMLHttpRequest', re.compile(r'\bXMLHttpRequest\b')),
    ('WebSocket', re.compile(r'\bnew\s+WebSocket\b')),
    ('EventSource', re.compile(r'\bEventSource\b')),
    ('sendBeacon', re.compile(r'\bsendBeacon\b')),
    ('remote import', re.compile(r"""\bimport\s*\(\s*['"]https?:""")),
]
REMOTE_URL = re.compile(r"""url\(\s*['"]?https?://""")
REMOTE_IMG = re.compile(r"""<img[^>]+src=['"]https?://""")


def static_scan() -> list[str]:
    offenders: list[str] = []
    for path in sorted(Path('src').rglob('*')):
        if path.suffix not in {'.ts', '.tsx', '.css', '.html'}:
            continue
        text = path.read_text(encoding='utf-8')
        for name, pattern in NETWORK_APIS:
            if pattern.search(text):
                offenders.append(f'{path}: {name}')
        if REMOTE_URL.search(text):
            offenders.append(f'{path}: remote url()')
        if REMOTE_IMG.search(text):
            offenders.append(f'{path}: remote <img src>')
    return offenders


def main() -> None:
    print('--- static scan of src/ ---')
    offenders = static_scan()
    print(f'network API uses: {len(offenders)}')
    for line in offenders:
        print('  -', line)

    popup = Path('dist/popup.html')
    if not popup.exists():
        raise SystemExit('missing dist/popup.html: run `npm run build` first')
    requests: list[str] = []
    errors: list[str] = []
    print('--- runtime check of the built popup ---')
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.on('request', lambda request: requests.append(request.url))
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(popup.resolve().as_uri(), wait_until='domcontentloaded')
        page.wait_for_timeout(1500)
        browser.close()

    network = [url for url in requests if url.startswith('http')]
    local = [url for url in requests if not url.startswith('http')]
    print(f'local file requests: {len(local)}')
    print(f'network requests: {len(network)}')
    for url in network:
        print('  -', url)
    if errors:
        print(f'page errors (expected outside Chrome): {len(errors)}')
        for message in errors[:3]:
            print('  -', message.splitlines()[0][:120])
    raise SystemExit(1 if offenders or network else 0)


if __name__ == '__main__':
    main()

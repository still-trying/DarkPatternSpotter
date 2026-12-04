"""Run the detectors on saved pages in headless Chromium and report precision/recall.

A finding matches a label when the category is equal and the label's text_contains
appears in the finding's evidence. Pages whose name starts with "holdout-" form the
untouched set: they are reported separately and must never be tuned on.
"""

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

from playwright.sync_api import sync_playwright

# Naive baselines (PHASES step 5), one finding per category per page at most.
NAIVE = {
    'confirm_shaming': re.compile(r'no thanks', re.IGNORECASE),
    'false_urgency': re.compile(r'\b(hurry|left|only today|ends soon)\b', re.IGNORECASE),
}
CATEGORIES = sorted(NAIVE)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--labels', default='eval/labels.json')
    parser.add_argument('--snapshots', default='eval/snapshots')
    parser.add_argument('--out', default='eval/results/latest.md')
    parser.add_argument('--bundle', default='dist-eval/eval-bundle.js')
    return parser.parse_args()


def score(findings: list[dict], labels: list[dict]) -> tuple[dict, dict, dict]:
    """Greedy one-to-one matching: every finding claims at most one unused label."""
    tp, fp, fn = defaultdict(int), defaultdict(int), defaultdict(int)
    matched: set[int] = set()
    for finding in findings:
        evidence = str(finding.get('evidence', '')).lower()
        category = finding.get('category')
        hit = None
        for index, label in enumerate(labels):
            if index in matched or label['category'] != category:
                continue
            if str(label['text_contains']).lower() in evidence:
                hit = index
                break
        if hit is None:
            fp[category] += 1
        else:
            matched.add(hit)
            tp[category] += 1
    for index, label in enumerate(labels):
        if index not in matched:
            fn[label['category']] += 1
    return tp, fp, fn


def rows(tp: dict, fp: dict, fn: dict, title: str) -> list[str]:
    lines = [
        f'### {title}',
        '',
        '| Category | TP | FP | FN | Precision | Recall |',
        '|---|---|---|---|---|---|',
    ]
    for category in CATEGORIES:
        t, f, m = tp.get(category, 0), fp.get(category, 0), fn.get(category, 0)
        precision = t / (t + f) if t + f else 0.0
        recall = t / (t + m) if t + m else 0.0
        lines.append(f'| {category} | {t} | {f} | {m} | {precision:.2f} | {recall:.2f} |')
    return lines


def naive_findings(text: str) -> list[dict]:
    found = []
    for category, pattern in NAIVE.items():
        match = pattern.search(text)
        if match:
            found.append({'category': category, 'evidence': match.group(0), 'title': 'naive'})
    return found


def main() -> None:
    args = parse_args()
    labels_by_page: dict[str, list[dict]] = json.loads(Path(args.labels).read_text())
    snapshots = Path(args.snapshots)
    bundle = Path(args.bundle)
    if not bundle.exists():
        raise SystemExit(f'missing {bundle}: run `npm run build` first')
    if not snapshots.is_dir():
        raise SystemExit(f'missing {snapshots}: run eval/collect.py first')

    tuned = {'tp': defaultdict(int), 'fp': defaultdict(int), 'fn': defaultdict(int)}
    holdout = {'tp': defaultdict(int), 'fp': defaultdict(int), 'fn': defaultdict(int)}
    base = {'tp': defaultdict(int), 'fp': defaultdict(int), 'fn': defaultdict(int)}
    clean_pages, clean_findings, scanned, holdout_scanned = 0, 0, 0, 0
    missing = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        # Saved pages keep some remote references; abort them so results never depend on the network.
        page.route('**/*', lambda route: route.abort() if route.request.url.startswith('http') else route.continue_())
        for name, labels in sorted(labels_by_page.items()):
            path = snapshots / name
            if not path.exists():
                missing.append(name)
                continue
            page.goto(path.resolve().as_uri(), wait_until='domcontentloaded', timeout=15000)
            page.wait_for_timeout(300)
            text = page.inner_text('body')
            page.add_script_tag(path=str(bundle.resolve()))
            findings = page.evaluate('window.__DPS_scan()')
            scanned += 1
            # Pages named holdout-* are never tuned on and are reported separately.
            is_holdout = name.startswith('holdout-')
            if is_holdout:
                holdout_scanned += 1
            target = holdout if is_holdout else tuned
            tp, fp, fn = score(findings, labels)
            for category in CATEGORIES:
                target['tp'][category] += tp.get(category, 0)
                target['fp'][category] += fp.get(category, 0)
                target['fn'][category] += fn.get(category, 0)
            if not labels:
                clean_pages += 1
                clean_findings += len(findings)
            btp, bfp, bfn = score(naive_findings(text), labels)
            for category in CATEGORIES:
                base['tp'][category] += btp.get(category, 0)
                base['fp'][category] += bfp.get(category, 0)
                base['fn'][category] += bfn.get(category, 0)
        browser.close()

    lines = ['# Evaluation results', '']
    lines.append(f'- Pages scanned: {scanned} ({clean_pages} clean)')
    lines.append(f'- Clean pages flagged: {clean_findings} findings across {clean_pages} pages')
    lines += ['', *rows(tuned['tp'], tuned['fp'], tuned['fn'], 'Detectors (tuned set)')]
    lines += ['', *rows(base['tp'], base['fp'], base['fn'], 'Naive keyword baseline')]
    if holdout_scanned > 0:
        lines += ['', *rows(holdout['tp'], holdout['fp'], holdout['fn'], 'Detectors (holdout set)')]
    if missing:
        lines += ['', f'Missing snapshots (not scanned): {", ".join(missing)}']
    report = '\n'.join(lines)
    print(report)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(report + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()

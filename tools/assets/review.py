"""Publish the local side-by-side guide and a self-contained offline copy."""
from base64 import b64encode
from html import unescape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / 'docs'
LINK = re.compile(r'\[([^\]]+)\]\((art-review/[^)]+\.jpg)\)')


def event_captions():
    """Link all the event names and spawn keys to the correct six-row sheet."""
    entries, group = {}, []
    for line in (DOCS / 'ART_EVENTS.md').read_text().splitlines():
        if re.match(r'^\|\d{3}\|', line):
            index, name, key, action, reset = line.strip('|').split('|')
            group.append([index, name, key.strip(chr(96)), action, reset])
        elif line.startswith('![') and group:
            entries[LINK.search(line)[2]] = group
            group = []
    return entries


def collect():
    events = event_captions()
    photos = {}
    rows = []
    original = (DOCS / 'ART_GAPS.html').read_text()
    articles = re.findall(r'<article\b.*?</article>', original, re.S)
    section = ''
    for line in (DOCS / 'ART_PROGRESS.md').read_text().splitlines():
        if line.startswith('## '):
            section = line[3:]
            continue
        if line.startswith('|['):
            number, title, issue, notes = line.strip('|').split('|')
            n = int(number[1:number.index(']')])
            article = articles[n - 1]
            if int(re.search(r'<span>(\d+)</span>', article)[1]) != n:
                raise ValueError('inconsistent issue number ' + number)
            before = []
            for j, tag in enumerate(re.findall(r'<img\b[^>]+>', article)):
                name = f'{n}-{j}'
                photos[name] = re.search(r'\ssrc="(data:image/[^"]+)"', tag)[1]
                before.append([unescape(re.search(r'alt="([^"]*)"', tag)[1]), name])
            if not before:
                raise ValueError('missing historical evidence ' + title)
            key = str(n)
        elif line.startswith('- ') and section == '新增反馈':
            title, notes = line[2:].split('看', 1)[0], line[2:]
            issue, before = '', []
            key = 'extra' + str(len(rows))
        else:
            continue
        after = LINK.findall(notes)
        if not after:
            raise ValueError('missing field evidence ' + title)
        for _, path in after:
            if path not in photos:
                photos[path] = (DOCS / path)
        caption = LINK.sub(lambda m: m[1] if not before else '', notes).strip()
        rows.append(dict(key=key, title=title, section=section, issue=issue, caption=caption,
                         before=before, after=after, events={path: events[path] for _, path in after if path in events}))
    if [int(row['key']) for row in rows if row['before']] != list(range(1, len(articles)+1)):
        raise ValueError('issue index differs from the original atlas')
    return rows, photos


def build():
    rows, photos = collect()
    target = ROOT / 'verification/ART_REVIEW.html'
    target.parent.mkdir(exist_ok=True)
    template = Path(__file__).with_name('review.html').read_text()
    # Separate the JPEGs from the JavaScript source. The portable version may
    # contain hundreds of MB. Parse only the active entry's image URLs in JS.
    before, after = template.split('<!--IMAGES-->')
    for path in (DOCS / 'ART_REVIEW.html', target):
        embedded = path == target
        lookup = {key: ('@' + str(i) if embedded or isinstance(src, str) else key)
                  for i, (key, src) in enumerate(photos.items())}
        payload = json.dumps([rows, lookup], ensure_ascii=False).replace('</', r'<\/')
        with path.open('w', encoding='utf-8') as page:
            page.write(before)
            for key, src in photos.items():
                image_id = lookup[key]
                if not image_id.startswith('@'):
                    continue
                if isinstance(src, Path):
                    src = 'data:image/jpeg;base64,' + b64encode(src.read_bytes()).decode('ascii')
                page.write(f'<script type="application/octet-stream" id="{image_id}">{src}</script>\n')
            page.write(after.replace('/*DATA*/', payload))
        print(path, len(rows), 'entries,', len(photos), 'image references')


if __name__ == '__main__':
    build()

"""Render the Godot menu, badges and map artwork. Layout, controls and all game data stay native."""
import json, re, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parent
dest = source.parents[1] / 'ui/art'
dest.mkdir(exist_ok=True)
svg = json.loads(subprocess.check_output(['node', 'art.cjs'], cwd=source))
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    # Resizing a small viewport between transparent captures can repeat strips
    # of the previous surface. Keep it fixed and crop each SVG to its bounds.
    page = browser.new_page(viewport={'width':1600, 'height':1000}, device_scale_factor=2, offline=True)
    for key, body in svg.items():
        if '--map' in sys.argv and not key.startswith('map_'):
            continue
        if key.startswith(('ic_', 'end_')):
            # ThorVG supports the simple paths used for these badges.
            body = re.sub(r'<defs>.*?</defs>', '', body, flags=re.S)
            body = re.sub(r'(width|height)="(\d+)"', lambda m:f'{m[1]}="{int(m[2])* (3 if key.startswith("ic_") else 2)}"', body, count=2)
            (dest / (key+'.svg')).write_text(body)
            continue
        w, h = map(int, re.search('viewBox="0 0 (\\d+) (\\d+)"', body).groups())
        if w > 1600 or h > 1000:
            raise ValueError(f'{key} exceeds the artwork viewport')
        page.set_content('<style>body{margin:0;overflow:hidden}svg{display:block}</style>'+body,wait_until='load')
        page.evaluate("document.fonts.ready")
        page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))")
        page.screenshot(path=str(dest / (key+'.png')),omit_background=True,
                        clip={'x':0, 'y':0, 'width':w, 'height':h})
    browser.close()

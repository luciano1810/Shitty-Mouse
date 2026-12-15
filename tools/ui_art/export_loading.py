"""Render the boot image and its 2× layers from the same offline SVG."""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parent
art = source.parents[1] / 'ui/art'
art.mkdir(exist_ok=True)
poster = subprocess.check_output(['node', 'art.cjs', '--loading'], cwd=source, encoding='utf-8')
poster = poster.replace('viewBox="0 0 1600 900"', 'viewBox="0 -50 1600 1000"')
style = '<style>body{margin:0;background:#0c2928}#poster{display:block;width:100vw;height:100vh}</style>'

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    size = {'width':1600, 'height':1000}
    def render(scale):
        page = browser.new_page(viewport=size, device_scale_factor=scale, offline=True, reduced_motion='reduce')
        page.set_content(style + '<div id="boot">' + poster + '</div>')
        page.evaluate('document.fonts.ready')
        return page

    first = render(1)
    first.screenshot(path=str(art/'boot_splash.png'))
    first.close()
    p = render(2)
    # The outer 350 units on either side are a solid color drawn by Godot.
    p.add_style_tag(content='#boot .mouse, #boot #ratioText {display:none}')
    p.screenshot(path=str(art/'boot_bay.png'),clip={'x':350,'y':50,'width':900,'height':900})
    # First row is the moving silhouette. Second row holds tabular digits and %.
    p.evaluate("""() => {
        const canvas = document.querySelector('#poster')
        const mouse = canvas.querySelector('.mouse')
        const text = canvas.querySelector('#ratioText')
        mouse.setAttribute('transform','translate(-620 -230)')
        canvas.replaceChildren(mouse)
        canvas.setAttribute('viewBox','0 0 360 232')
        canvas.style.cssText = 'width:360px;height:232px'
        for (const [i,glyph] of Array.from('0123456789%').entries()) {
            const digit = text.cloneNode()
            digit.removeAttribute('id')
            digit.setAttribute('x',20+i*32)
            digit.setAttribute('y',218)
            digit.textContent=glyph
            canvas.append(digit)
        }
        document.body.replaceChildren(canvas)
        document.body.style.background = 'transparent'
    }""")
    p.screenshot(path=str(art/'boot_parts.png'),omit_background=True,
                 clip={'x':0,'y':0,'width':360,'height':232})
    browser.close()

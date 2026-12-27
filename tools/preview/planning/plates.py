"""Render the design plates from the distributable self-contained model."""
from pathlib import Path
from lettering import write_model
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parents[3]
out=root/'docs/planning'
work=root/'output/playwright/planning'
work.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1500,'height':1020})
    page.on('pageerror',lambda m:print(m,flush=True))
    page.on('console',lambda m:print(m.text[:205],flush=True) if m.type=='error' else None)
    page.goto((out/'index.html').as_uri()+'?clean=1')
    page.wait_for_selector('body[data-ready="1"]',timeout=18000)
    write_model(page,out/'gallery.glb')
    def view(name,k=None,w=1500,h=1020,**opt):
        if len(sys.argv)>1 and name not in sys.argv[1:]:return
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate("([k,o])=>{plate(k,o);return new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))}",[k or name,opt])
        page.screenshot(path=work/(name+'.png'),timeout=25000)
        print(name,flush=True)
    view('home',w=1600,h=1200)
    view('map',w=1482,h=1209)
    view('bay','f1',near=True)
    view('night','home',w=1600,h=1200,night=True)
    view('entry',w=1740,h=970)
    view('split',w=1150,h=1530)
    view('garden')
    view('former','map',w=1482,h=1209,old=True)
    for i,key in enumerate(['harbour','bay','rail','district']):
        view('f'+str(i),w=1350,h=1040)
        if key!='bay':view(key,'f'+str(i),near=True)
    browser.close()

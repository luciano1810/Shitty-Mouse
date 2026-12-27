"""Render the design booklet's views using the project's local Chrome workflow."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'docs/hospital'
TMP=ROOT/'output/playwright/hospital'
TMP.mkdir(parents=True,exist_ok=True)

shots={
    'home':('home',1640,1400,{}),
    'night':('home',1560,1340,dict(night=True)),
    'old':('home',1640,1400,dict(old=True)),
    'gate':('gate',1780,934,{}),
    'coast':('sea',1660,1260,{}),
    'site':('site',1640,1340,{}),
    'split':('split',1000,1570,{}),
    'garden':('garden',1480,1120,{}),
    'hall':('lobby',1560,1010,dict(near=True)),
    'ct':('lab',1440,990,dict(near=True)),
    'room':('ward',1440,990,dict(near=True)),
    'bed':('roll',1600,810,{}),
    'chase':('chase',1430,880,dict(time=.19)),
    'city':('city',1680,1100,{}),
    'gallery':('lobby',1320,980,dict(cam=[-13,1.2,-3.4,2.54,.713,20,27])),
    'aerial':('home',1670,1310,dict(cam=[1,13,0,2.19,.751,67,74])),
    'shore':('home',1640,1400,dict(cam=[1,16,-.6,-2.555,.318,62,66])),
    'no-deck':('home',1640,1400,dict(deck=False)),
    'bridge':('day',1650,974,dict(cam=[0,14.4,-.61,3.14159,1.569,30,52])),
    'inside':('garden',1500,960,dict(near=True)),
    'single':('single',1440,990,dict(near=True))
}
for key in ['lobby','clinic','lab','day','lounge','ward','roof']:
    shots[key]=(key,1540,1090,{})

def main(names):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':1420,'height':1000})
        page.on('pageerror',lambda e:print(e,flush=True))
        page.on('console',lambda e:print(e.text[:520],flush=True) if e.type=='error' else None)
        page.goto((OUT/'index.html').as_uri()+'?clean')
        page.wait_for_selector('body[data-ready="1"]',timeout=45000)
        for name in names or shots:
            key,w,h,opts=shots[name]
            page.set_viewport_size({'width':w,'height':h})
            page.evaluate('([k,o])=>plate(k,o)',[key,opts])
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
            page.screenshot(path=TMP/(name+'.png'),timeout=30000)
            print(name,flush=True)
        browser.close()
if __name__=='__main__':
    main(sys.argv[1:])

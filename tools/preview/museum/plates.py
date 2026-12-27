"""Render the project-local WebGL scenes to the museum atlas, without running the game."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
out=root/'docs/museum'
work=root/'output/playwright/museum'
work.mkdir(exist_ok=True,parents=True)
def produce():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':1550,'height':980},device_scale_factor=1)
        page.on('console',lambda e:print(e.type,e.text[:500]) if e.type=='error' else None)
        page.on('pageerror',lambda e:print(e))
        page.goto((out/'index.html').as_uri()+'?clean=1')
        page.wait_for_selector('body[data-ready="1"]',timeout=35000)
        def shot(name,key=None,w=1800,h=1100,**opt):
            if len(sys.argv)>1 and name not in sys.argv[1:]:return
            page.set_viewport_size({'width':w,'height':h})
            page.evaluate('([key,options])=>plate(key,options)',[key or name,opt])
            page.evaluate('() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
            page.screenshot(path=work/(name+'.jpg'),type='jpeg',quality=95,timeout=45000)
            print(name,flush=True)
        shot('home',w=1920,h=1040)
        shot('dinosaur','hall',near=True)
        shot('front')
        shot('night','home',w=1920,h=1040,night=True,pose=[.36,8.47,0,3.374,.097,29.9,57.1])
        shot('aerial','home',pose=[.42,7.76,0,2.585,.308,32.4,59.7])
        shot('sea')
        shot('split',w=1320,h=1440,tags=True)
        shot('site',w=1680,h=1240,tags=True)
        shot('before','home',w=1920,h=1040,old=True)
        shot('oldplan','site',1680,1240,old=True)
        shot('roof')
        for k in ('lobby','hall','lab','garden'):shot(k,w=1860,h=945)
        shot('arrival','lobby',near=True)
        shot('skull','lab',near=True)
        shot('green','garden',near=True)
        shot('after','play',fallen=True)
        browser.close()
if __name__=='__main__':produce()

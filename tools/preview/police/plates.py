"""Render the design views using the same WebGL scene as the offline viewer."""
from pathlib import Path
import sys, base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
out=root/'docs/police'
work=root/'output/playwright/police'
work.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1620,'height':1080})
    page.on('pageerror',lambda e:print('page',e,flush=True))
    page.on('console',lambda e:print(e.text[:900],flush=True) if e.type=='error' else None)
    page.goto((out/'index.html').as_uri()+'?clean=1')
    page.wait_for_selector('body[data-ready="1"]',timeout=40000)
    def render(name,k=None,w=1800,h=1200,**opt):
        if len(sys.argv)>1 and name not in sys.argv[1:]:return
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate('([k, opt])=>window.plate(k,opt)',[k or name,opt])
        data=page.locator('#stage canvas').evaluate("""c=>{
          const b=document.createElement('canvas'),g=b.getContext('2d'),w=b.width=c.width,h=b.height=c.height
          const sky=stage.classList.contains('room')?g.createRadialGradient(.49*w,.4*h,0,.49*w,.4*h,.69*w):g.createLinearGradient(0,0,0,h)
          if(night){sky.addColorStop(0,'#0b1934');sky.addColorStop(.61,'#395576');sky.addColorStop(1,'#16324a')}
          else if(stage.classList.contains('room')){sky.addColorStop(0,'#fffcf1');sky.addColorStop(1,'#e1e6e3')}
          else{sky.addColorStop(0,'#b1d7e3');sky.addColorStop(.61,'#f7edd6');sky.addColorStop(1,'#deeaeb')}
          g.fillStyle=sky;g.fillRect(0,0,w,h);g.drawImage(c,0,0)
          return b.toDataURL('image/png').split(',')[1]
        }""")
        (work/(name+'.png')).write_bytes(base64.b64decode(data))
        print(name,flush=True)
    render('home')
    render('old','home',old=True)
    render('street')
    render('night','home',night=True)
    render('site',w=1880,h=1400)
    render('before','site',w=1880,h=1400,old=True)
    render('coast')
    render('split',w=1280,h=1340)
    for k in ['lobby','case','command','watch']:
        render(k,w=1800,h=1000)
        render(k+'-in',k,w=1620,h=960,near=True)
    render('photo',w=1680,h=945,step=2)
    render('suspect','photo',w=1680,h=945,step=1)
    browser.close()

"""Capture the locally built design study for the print plates."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
out=root/'docs/tvtower'
work=root/'output/playwright/tvtower'
work.mkdir(exist_ok=True,parents=True)
proposal=json.loads((out/'survey.json').read_text())['proposal']
tip=proposal['tip']
tea=proposal['heights'][4]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1200,'height':1700})
    page.on('console',lambda e:print(e.type,e.text[:180]) if e.type=='error' else None)
    page.on('pageerror',lambda e:print('Error',e))
    page.goto((out/'index.html').as_uri()+'?clean=1')
    page.wait_for_selector('body[data-ready="1"]',timeout=45000)
    def view(name,k=None,w=1440,h=1080,**opt):
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate('([key,opt])=>{plate(key,opt)}',[k or name,opt])
        page.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')
        page.screenshot(path=work/(name+'.png'),timeout=20000)
        print(name,flush=True)
    view('home',w=1200,h=1700)
    # Keep the former framing for a same-scale comparison of the two shaft lengths.
    view('baseline','home',1200,1700,pose=[0,106,0,.96,.188,238,85])
    view('night','home',1100,1650,night=True,pose=[0,tip/2-2,0,1.17,.144,tip+22,84])
    view('compare',w=1300,h=1640)
    view('site',w=1540,h=1300)
    view('street',w=1600,h=1100)
    view('plans',w=1920,h=830)
    view('base','street',1600,1280,env=0,pose=[0,6,0,1.12,.69,33,39])
    view('live','studio',1800,1100,near=True)
    view('play',w=1500,h=960)
    view('pirate','play',1500,960,pirate=True,paper=True)
    view('old','home',1100,1600,old=True)
    for k in ['lobby','studio','edit','deck','tea','roof']:view(k,w=1240,h=1100)
    view('crown','mast',1100,1530)
    view('split',w=1020,h=1600)
    view('sky','home',1650,1100,pose=[0,tea,0,.77,.29,29,35],night=True)
    view('inside','tea',1600,990,near=True)
    view('glass','deck',1600,990,near=True)
    browser.close()

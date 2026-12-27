"""Photograph the archived design, without rebuilding it from the playable version."""
import argparse
import json
import subprocess
import re
from playwright.sync_api import sync_playwright
from plates import ROOT, OUT, TMP


def capture(only=None):
    shots = TMP / 'reference'
    shots.mkdir(exist_ok=True)
    keys = ['lobby','clinic','lab','day','lounge','ward','quiet','care','single','roof']
    close = dict(hall=0, er=0, lobby=0, west=0, clinic=1, consult=1, board=1, core=1,
                 flight=1,link=1,ct=2, lab=2, day=3,garden=3,lounge=4,terrace=4,plant=9,room=5, quiet=6, care=7, single=8)
    route = (ROOT/'tools/checks/hospital_checks.js').read_text()
    cameras = dict(re.findall(r"yield\* view\('([a-z]+)',(\[[^;]+?\],\[[^;]+?\],\d+)\)", route))
    original = (OUT/'index.html').read_text()
    hook = 'if(clean)window.plate='
    if hook not in original:
        raise ValueError('archived viewer missing')
    # The camera override lives only in a temporary copy. No new game meshes or textures.
    preview = TMP/'comparison.html'
    preview.write_text(original.replace(hook, 'if(clean)window.useLens=(key,lens)=>{views[key].close=lens};'+hook))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page = browser.new_page(viewport={'width':1600,'height':1000})
        page.goto(preview.as_uri()+'?clean')
        page.wait_for_selector('body[data-ready="1"]',timeout=50000)
        for name,key in [(f'plan-{i+1}',k) for i,k in enumerate(keys)]+[(n,keys[i]) for n,i in close.items()]:
            if only and name not in only:
                continue
            if name in close:
                raw = re.sub(r'(?<![0-9])\.(\d)',r'0.\1',cameras[name])
                eye,look,fov = json.loads('['+raw+']')
                if name=='garden':
                    # Compare with the same eye height above the former 4F deck.
                    key='garden'
                    eye[1]-=4.2
                    look[1]-=4.2
                page.evaluate('([key,lens])=>useLens(key,lens)',[key,eye+look+[fov]])
            opts={'near':name in close}
            if name=='plan-5':
                opts['cam']=[0,18.82,0,2.78,.919,41,54]
            page.evaluate('([key,opts])=>plate(key,opts)',[key,opts])
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
            page.screenshot(path=shots/(name+'.png'))
            print(name,flush=True)
        browser.close()
    preview.unlink()


def publish():
    dest=OUT/'game'
    for source,prefix in [('reference','design-'),('game','')]:
        for path in sorted((TMP/source).glob('*.png')):
            out=dest/(prefix+path.stem+'.jpg')
            subprocess.run(['sips','-s','format','jpeg','-s','formatOptions','94',
                            str(path),'--out',str(out)],check=True,stdout=subprocess.DEVNULL)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        page=browser.new_page(viewport={'width':1440,'height':980})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto((dest/'index.html').as_uri()+'?compare#plan-4')
        page.wait_for_selector('#photos.pair img')
        page.screenshot(path=TMP/'comparison.png')
        counts=page.evaluate('''async()=>{
          let pairs=0;
          for(const [i,[key]] of views.entries()){
            history.replaceState(null,'','#'+key)
            show()
            const images=[...document.querySelectorAll('#photos img')]
            if(images.length===2)pairs++
            if(!images.length || images.at(-1).src.split('/').pop()!==key+'.jpg')throw Error(key)
            await Promise.all(images.map(img=>img.decode()))
          }
          return [views.length,pairs]
        }''')
        browser.close()
        if errors:
            raise RuntimeError(errors)
        print('Gallery:',counts[0],'views,',counts[1],'comparisons')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish',action='store_true',help='Export captured and archived photos to the local gallery')
    parser.add_argument('--reuse',action='store_true',help='Keep the original reference frames from an earlier capture')
    args=parser.parse_args()
    if not args.reuse:
        capture()
    if args.publish:
        publish()

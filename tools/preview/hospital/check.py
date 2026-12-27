"""One focused acceptance pass for the distributed hospital study. No game state is modified."""
import base64
import gzip
import json
import math
from pathlib import Path
import re
import struct

from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader

root=Path(__file__).resolve().parents[3]
out=root/'docs/hospital'
work=root/'output/playwright/hospital'
work.mkdir(exist_ok=True,parents=True)
survey=json.loads((out/'survey.json').read_text())
east,west=survey['plots'][1],survey['plots'][0]
assert (east['name'],east['entrance'],west['name'],west['entrance'])==('中央医院',[727.5,542.5],'规划展览馆',[704.5,542.5])
assert east['w']*east['d']+west['w']*west['d']==survey['proposal']['area']==966
assert west['x']+west['w']+2==east['x']
assert len(survey['care'])==11 and len({b['id'] for b in survey['care']})==11
assert {p['id'] for p in survey['bus']} >= {'P183','P184'}
assert {'hw-east','hw-south','mirror-exit-1','mirror-exit-3','art-port'}<={r['id'] for r in survey['roads']}
assert survey['proposal']['levels']==[.14,5.4,9.6,13.8,18,22,26,30,34,38.2]
raw=(out/'hospital.glb').read_bytes()
html=(out/'index.html').read_text()
assert gzip.decompress(base64.b64decode(re.search(r', file="([a-zA-Z0-9+/=]+)"',html)[1]))==raw
magic,version,size,length=struct.unpack_from('<4sIII',raw)
assert (magic,version,size)==(b'glTF',2,len(raw))
gl=json.loads(raw[20:20+length])
assert gl['buffers'][0]['byteLength']==len(raw)-28-length
def data(i):
    a=gl['accessors'][i]
    b=gl['bufferViews'][a['bufferView']]
    start=28+length+b['byteOffset']
    return memoryview(raw)[start:start+b['byteLength']].cast('I' if a['type']=='SCALAR' else 'f')
x0,z0=survey['origin']
heights=[]
nodes={n['name'] for n in gl['nodes']}
assert set(survey['proposal']['extents'])<=nodes
assert {gl['nodes'][i]['name'] for i in gl['scenes'][0]['nodes']}.isdisjoint({'visitor','nurse','old','parcel'})
for node in gl['nodes']:
    name=node['name']
    for part in gl['meshes'][node['mesh']]['primitives']:
        p=part['attributes']['POSITION']
        a=gl['accessors'][p]
        assert all(math.isfinite(v) for v in data(p))
        assert max(data(part['indices']))<a['count']
        if name not in survey['proposal']['extents']:continue
        xmin,ymin,zmin=a['min'];xmax,ymax,zmax=a['max']
        heights.append(ymax)
        assert ymin>=-.001
        if name.startswith('B'):
            # The garden parapet runs 12 cm farther into each building than the indoor fascia.
            half_span=2.27 if name=='B3' else 2.15
            assert ymin>=4.99 and -5.8<=zmin<=zmax<=-1.95
            assert max(abs(xmin+3),abs(xmax+3))<=half_span+1e-5
        else:
            b=west if 'W' in name else east
            assert b['x']<=xmin+x0<=xmax+x0<=b['x']+b['w'],(name,xmin,xmax)
            assert b['z']<=zmin+z0<=zmax+z0<=b['z']+b['d'],(name,zmin,zmax)
assert abs(max(heights)-survey['proposal']['top'])<1e-4
book=PdfReader(out/'中央医院_原址设计.pdf')
assert len(book.pages)==9
text=''.join(p.extract_text() for p in book.pages)
for s in ['中央医院','规划展览馆','南港大道','38.20','41.53',*[v['name'] for v in survey['care']]]:
    assert s in text,s
print('GLB, 2 plots, bridge clearance, 11 facilities and 9 PDF pages checked.',flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1440,'height':960})
    page.set_default_timeout(18000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
    page.goto((out/'index.html').as_uri())
    page.wait_for_selector('body[data-ready="1"]',timeout=45000)
    def snap(key):page.screenshot(path=work/('review-'+key+'.png'))
    def view(key):
        page.locator('nav [data-key="'+key+'"]').click()
        expect(page.locator('nav .on')).to_have_attribute('data-key',key)
    def tab(name,key):
        page.locator('#tabs').get_by_text(name,exact=True).click()
        expect(page.locator('nav .on')).to_have_attribute('data-key',key)
    snap('desktop')
    page.locator('#before').click()
    expect(page.locator('#title')).to_have_text('原中央医院与展览馆')
    assert page.evaluate('layers.old.visible && !layers.E0.visible')
    page.locator('#before').click()
    page.locator('#night').click()
    assert page.evaluate('night && !layers.old.visible && layers.E0.visible')
    page.locator('#night').click()
    page.locator('#deck').click()
    assert not page.evaluate('layers.deck.visible')
    page.locator('#tag').click()
    expect(page.locator('#pins')).to_be_visible()
    page.mouse.move(436,442);page.mouse.down();page.mouse.move(541,521,steps=5);page.mouse.up()
    assert page.evaluate('Math.abs(yaw - views.home.cam[3])>.2')
    page.locator('#plus').click()
    assert page.evaluate('scale<1')
    page.locator('#reset').click()
    assert page.evaluate('scale===1 && yaw===views.home.cam[3]')
    for key in ('site','gate','sea','garden','split'):
        view(key)
        if key=='site':snap('site')
        if key=='garden':
            page.locator('#near').click()
            assert page.evaluate('cam.isPerspectiveCamera')
    tab('楼层','lobby')
    for i,key in enumerate(('lobby','clinic','lab','day','lounge','ward','quiet','care','single','roof')):
        view(key)
        assert page.evaluate("i=>layers['E'+i].visible && !layers['E'+((i+1)%10)].visible",i)
        if key in ('ward','lab','lobby','single','care','quiet'):
            page.locator('#near').click()
            assert page.evaluate('cam.isPerspectiveCamera')
            page.locator('#near').click()
    tab('奇遇','roll')
    for key in ('roll','chase'):
        view(key)
        if key=='roll':page.keyboard.press('e')
        else:page.locator('#trigger').click()
        expect(page.locator('#trigger')).to_contain_text('再来一次')
        if key=='roll':assert page.evaluate('layers.gurney.position.x < -11.9')
        page.locator('#restart').click()
        assert page.evaluate('!done && !anim && layers.gurney.position.x===0')
    tab('全城','point6')
    expect(page.locator('#map g[role=button]')).to_have_count(11)
    page.locator('#map g[data-index="7"]').click()
    expect(page.locator('#title')).to_have_text('市急救中心')
    page.locator('nav [data-key="point6"]').click()
    expect(page.locator('#title')).to_have_text('中央医院')
    snap('map')
    tab('院区','home')
    page.set_viewport_size({'width':390,'height':844})
    snap('mobile')
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    assert page.evaluate('R.getContext().getError()===0')
    assert not errors,errors
    browser.close()
print('19 offline views, both events, map selection and desktop/mobile controls checked.')

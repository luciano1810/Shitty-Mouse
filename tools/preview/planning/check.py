"""Focused acceptance for the published offline exhibit, geometry, lettering and plates."""
import json
import math
import struct
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader

root=Path(__file__).resolve().parents[3]
folder=root/'docs/planning'
work=root/'output/playwright/planning'
work.mkdir(exist_ok=True,parents=True)
survey=json.loads((folder/'survey.json').read_text())
assert survey['before']['door']==[704.5,542.5] and survey['hall']['door']==[710.5,530.5]
assert survey['before']['id']==survey['hall']['id']=='bld-civic-park-124'
assert survey['station']=={'x':740,'y':506}
assert {b['id'] for b in survey['bus']}=={'P183','P184'}
assert [v['model'] for v in survey['floors']]==['harbour','bay','rail','district']
assert all(set(v['devices'])=={'blocks','project','stamp','print'} for v in survey['floors'])
for b in survey['blocks']+[survey[k] for k in ['shop','hospital','hall','court']]:
    assert b['x']>=714 or b['x']+b['w']<=696 or b['z']>=562 or b['z']+b['d']<=543, b

raw=(folder/'gallery.glb').read_bytes()
magic,version,size,n=struct.unpack_from('<4sIII',raw)
assert magic==b'glTF' and version==2 and size==len(raw)
model=json.loads(raw[20:20+n])
assert len(raw)-n-28==model['buffers'][0]['byteLength']
assert {'skin','roof','floor0','floor1','floor2','floor3'}<={g['name'] for g in model['nodes']}
assert {'规划展览馆',*(f['title'] for f in survey['floors'])}<={i['name'] for i in model['images']}
def data(idx):
    v=model['bufferViews'][idx]
    a=v['byteOffset']+n+28
    assert a%4==0 and a+v['byteLength']<=len(raw)
    return memoryview(raw)[a:a+v['byteLength']]
for i in model['images']:
    assert bytes(data(i['bufferView'])[:8])==b'\x89PNG\r\n\x1a\n'
for g in model['meshes']:
    for prim in g['primitives']:
        a=prim['attributes']
        count=model['accessors'][a['POSITION']]['count']
        for idx in a.values():
            trait=model['accessors'][idx]
            assert trait['count']==count
            assert all(map(math.isfinite,data(trait['bufferView']).cast('f')))
        faces=model['accessors'][prim['indices']]
        assert faces['count']%3==0 and max(data(faces['bufferView']).cast('I'))<count
doc=PdfReader(folder/'gallery.pdf')
assert len(doc.pages)==7
for page,word in zip(doc.pages,['规划展览馆','医院','高架','檐带','层高','四座展台','沙盘']):
    assert word in ''.join(page.extract_text().split()), word

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1440,'height':950})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
    url=(folder/'index.html').as_uri()
    page.goto(url)
    page.wait_for_selector('body[data-ready="1"]')
    def go(k):
        b=page.locator(f'nav button[data-view="{k}"]')
        b.click()
        expect(b).to_have_attribute('aria-pressed','true')
    def capture(k):
        page.evaluate('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
        page.screenshot(path=work/(k+'.png'))
    def change(k):
        page.locator('#'+k).click()
    assert page.locator('nav button').count()==9
    for link in page.locator('footer a').all():
        assert (folder/link.get_attribute('href')).is_file()
    capture('desktop')
    initial=page.evaluate('[az,el]')
    page.mouse.move(830,460)
    page.mouse.down()
    page.mouse.move(973,502,steps=4)
    page.mouse.up()
    assert initial!=page.evaluate('[az,el]')
    change('plus')
    pos=page.evaluate('[az,el,zoom]')
    change('night')
    assert pos==page.evaluate('[az,el,zoom]') and page.evaluate('night')
    change('minus')
    change('reset')
    go('map')
    expect(page.locator('#map')).to_contain_text('医院预留用地')
    capture('site')
    change('before')
    expect(page.locator('#map')).to_contain_text('迁址前')
    change('before')
    for key in ['entry','split','f0','f1','f2','f3','garden','home']:
        go(key)
        if key.startswith('f'):
            change('near')
            assert page.evaluate('closeup')
            change('near')
            assert not page.evaluate('closeup')
    page.set_viewport_size({'width':390,'height':844})
    page.goto(url+'#f1')
    expect(page.locator('#caption')).to_contain_text('沙盘')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    capture('phone')
    change('near')
    go('map')
    page.evaluate('scrollTo(0,0)')
    capture('phone-map')
    assert not errors,errors
    browser.close()
print('Offline gallery verified: both sites, 4 halls, GLB meshes and signs, 7 PDF pages, desktop and mobile views.')

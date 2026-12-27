"""Focused acceptance check for the offline tower, after plates and atlas have been built."""
import json,struct
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from pypdf import PdfReader
root=Path(__file__).resolve().parents[3]
out=root/'docs/tvtower'
work=root/'output/playwright/tvtower'
data=json.loads((out/'survey.json').read_text())
assert data['existing']==data['proposal']['replace']==['bld-downtown-010']
assert data['plot']['door']==[737.5,195.5]
assert {'infill-0633','infill-0692','bld-downtown-016','bld-downtown-025','bld-downtown-046','infill-0216','bld-downtown-037'}<={b['id'] for b in data['buildings']}
assert {'P194','P214'}<={b['id'] for b in data['bus']}
proposal=data['proposal']
deck,tea,roof=proposal['heights'][3:]
assert (deck,tea,roof,proposal['tip'])==(137,141.5,146,199)
raw=(out/'tower.glb').read_bytes()
magic,version,size,n=struct.unpack_from('<4sIII',raw)
assert magic==b'glTF' and version==2 and size==len(raw)
doc=json.loads(raw[20:20+n])
def vectors(a):
    view=doc['bufferViews'][a['bufferView']]
    start=28+n+view['byteOffset']
    return struct.iter_unpack('<fff',raw[start:start+view['byteLength']])

# Adjacent parts of the outer shell must meet in position and tangent at every join.
shell={}
for node in doc['nodes']:
    if node['name'] in ['existing','heights','context','backdrop','site','rail','outline']:continue
    for p in doc['meshes'][node['mesh']]['primitives']:
        a=doc['accessors'][p['attributes']['POSITION']]
        color=doc['materials'][p['material']]['name']
        if node['name']=='shaft':
            assert color=='#d9dedd', 'Unexpected stripe on shaft'
        if node['name']=='mast':
            assert a['min'][1]>=roof+3.25 and all(x*x+z*z<4.36**2 for x,y,z in vectors(a))
        if node['name']=='pod':
            assert a['max'][1]<roof+.1, 'A canopy or posts still cover the terrace'
        if node['name']=='terrace':
            assert all(x*x+z*z<7.8**2 for x,y,z in vectors(a))
        if color=='#d9dedd':
            normals=doc['accessors'][p['attributes']['NORMAL']]
            shell[node['name']]=[(v,t) for v,t in zip(vectors(a),vectors(normals)) if v[1]>15]
        if node['name'] in ('studio','paper','live','pirate','edit','news','lobby'):
            radius=max((x/9.8)**2+(z/10.8)**2 for x,y,z in vectors(a))
            assert radius<1.001,(node['name'],radius)
        assert all(x>=y for x,y in zip(a['min'],[-9.82,-.001,-10.81])),(node['name'],a)
        assert all(x<=y for x,y in zip(a['max'],[9.82,proposal['tip'],10.81])),(node['name'],a)
for lower,upper in [('base','shaft'),('shaft','pod')]:
    seam=max(v[1] for v,t in shell[lower])
    assert seam==min(v[1] for v,t in shell[upper])
    def contour(name):
        return {tuple(round(q,5) for q in (*v,*t)) for v,t in shell[name] if v[1]==seam}
    assert len(contour(lower))>=96 and contour(lower)==contour(upper),(lower,upper)
assert proposal['extent'][1]==proposal['tip'] and deck>data['skyline']['buildings'][0]['top']
book=PdfReader(out/'中央电视塔_原址设计.pdf')
assert len(book.pages)==7 and '中央电视塔' in book.pages[0].extract_text()
text=''.join(page.extract_text() for page in book.pages)
assert all(s in text for s in ('199 m','137.00','141.50','146.00')) and '216 m' not in text
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1440,'height':960})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.goto((out/'index.html').as_uri())
    page.wait_for_selector('body[data-ready="1"]')
    expect(page.locator('#desc')).to_contain_text('199 米')
    page.screenshot(path=work/'interface.png')
    for button in ['before','before','env','env','env','tag','night','night','reset','plus','minus']:
        page.locator('#'+button).click()
    buttons=page.locator('nav button')
    assert buttons.count()==14
    for b in buttons.all():
        b.click()
        expect(b).to_have_attribute('aria-pressed','true')
        if page.locator('#near').is_visible():
            page.locator('#near').click()
            page.locator('#near').click()
    page.locator('[data-key="play"]').click()
    for first in [True,False]:
        if first:
            page.locator('#copy').click()
            expect(page.locator('#status')).to_contain_text('报纸')
        page.locator('#switch').click()
        expect(page.locator('#status')).to_contain_text('28,000')
        page.locator('#again').click()
        expect(page.locator('#status')).to_contain_text('直播中')
    page.set_viewport_size({'width':390,'height':844})
    page.screenshot(path=work/'mobile.png')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    browser.close()
    assert not errors,errors
print('Verified 199 m tower, 137/141.5/146 m floors, smooth shaft and both joins, open terrace, narrow aerial, GLB extents, original lot, seven neighbours, bus stops, 7 PDF pages, 14 views, both hijack paths, mobile width.')

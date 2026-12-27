"""Focused checks on the delivered precinct, without starting or editing a game."""
from pathlib import Path
import json, math, struct
from pypdf import PdfReader
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[3]
out=root/'docs/police'
site=json.loads((out/'survey.json').read_text())
plot=site['plot']
area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(plot,plot[1:]+plot[:1]))/2
assert area==sum(site['siteUses'].values())==1285
assert not site['flags'], site['flags']
assert not site['inventory']['police']
assert {f['id'] for f in site['replace']}=={'infill-0474','infill-0302','infill-0472'}
for b in site['replace']:
    assert b['infill'] and not b['landmark'] and b['kind']=='house'
    assert b['w']*b['d']==site['siteUses'][b['id']]
assert sum(f['w']*f['d'] for f in site['replace'])==716
assert {k for k in site['siteUses'] if k.startswith(('infill-','bld-'))}=={b['id'] for b in site['replace']}
assert all(s['z']>753 for s in site['bus'])
print('Survey:',site['inventory'],'site',area,'m² / three houses, no reserved cells')

# Check the exported positions, not just the footprint at street level.
data=(out/'police.glb').read_bytes()
magic,v,size,n,kind=struct.unpack_from('<5I',data)
assert (magic,v,size,kind)==(0x46546c67,2,len(data),0x4e4f534a)
gl=json.loads(data[20:20+n])
assert struct.unpack_from('<2I',data,20+n)==(len(data)-28-n,0x004e4942)
def values(i):
    a=gl['accessors'][i]
    b=gl['bufferViews'][a['bufferView']]
    start=28+n+b['byteOffset']
    fmt='<I' if a['type']=='SCALAR' else '<3f'
    assert struct.calcsize(fmt)*a['count']==b['byteLength']
    return struct.iter_unpack(fmt,memoryview(data)[start:start+b['byteLength']])

floor_names={f'floor{i}' for i in range(4)}
main=gl['scenes'][gl['scene']]['nodes']
assert {gl['nodes'][i]['name'] for i in main}==floor_names|{'skin0','skin1','skin2','skin3','roof','front','yard'}
high=0
count=0
for i,node in enumerate(gl['nodes']):
    for prim in gl['meshes'][node['mesh']]['primitives']:
        a=prim['attributes']['POSITION']
        normals=prim['attributes']['NORMAL']
        assert gl['accessors'][a]['count']==gl['accessors'][normals]['count']
        assert max(idx for idx, in values(prim['indices']))<gl['accessors'][a]['count']
        assert all(math.isfinite(u+v+w) for u,v,w in values(normals))
        for x,y,z in values(a):
            assert math.isfinite(x+y+z)
            if i not in main:continue
            if node['name']=='yard' and -21.281<=x<=-10.251 and 19<z<23.26 and .062<=y<=.1361:
                count+=1
                continue
            assert -24.001<=x<=25.001 and -12.001<=z<=(19.001 if x<=-8.999 else 14.001 if x<=9.001 else 10.001),(node['name'],x,y,z)
            count+=1
            high=max(high,y)
assert abs(high-site['proposal']['top'])<.001
print('GLB:',count,'proposal vertices within parcel and driveway, highest point',round(high,2),'m')

doc=PdfReader(out/'清岬警察局_海岛设计.pdf')
assert len(doc.pages)==7
for p in doc.pages:
    assert '清岬' in p.extract_text() and p.mediabox.width==1260 and p.mediabox.height==840
print('Atlas: seven pages with embedded text and correct page size')

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1440,'height':940},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto((out/'index.html').as_uri())
    page.wait_for_selector('body[data-ready="1"]')
    items=page.locator('#menu button')
    assert items.count()==10 and page.locator('#file').get_attribute('href').startswith('blob:')
    def click(name):page.locator('#'+name).click()
    def select(k):
        page.locator('[data-key="'+k+'"]').click()
        page.wait_for_selector('[data-key="'+k+'"][aria-pressed="true"]')
    for k in ['home','site','street','coast','split','lobby','case','command','watch','photo']:
        select(k)
        if k in ['home','site','street','coast']:
            click('old')
            assert '三栋' in page.locator('#title').inner_text()
            click('old')
        if k in ['lobby','case','command','watch']:
            click('enter')
            assert '返回楼层' in page.locator('#enter').inner_text()
            click('enter')
    for expected in ['嫌疑鼠','档案更新','已就位']:
        click('snap')
        assert expected in page.locator('#status').inner_text()
    click('snap');click('again')
    assert '已就位' in page.locator('#status').inner_text()
    select('home')
    for name in ['light','env','tag','plus','minus','reset']:click(name)
    assert page.locator('#stage.dark').count()==1 and page.locator('.tag:visible').count()==3
    page.set_viewport_size({'width':390,'height':844})
    select('command')
    click('enter')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    browser.close()
print('Offline viewer: ten views, same-angle changes, four rooms, identity sequence, night and mobile controls')

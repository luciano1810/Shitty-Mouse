"""Focused offline acceptance of the museum proposal, independent of the running game."""
import base64, gzip, json, math, re, struct
from pathlib import Path
from pypdf import PdfReader
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[3]
out=root/'docs/museum'
work=root/'output/playwright/museum'
work.mkdir(exist_ok=True,parents=True)
survey=json.loads((out/'survey.json').read_text())
proposal=survey['proposal']
site=survey['boundary']
area=sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(site,site[1:]+site[:1]))/2
assert area==survey['area']==804
assert proposal['replace']==['bld-civic-park-120','infill-0344','infill-0554']
assert [b['bounds'] for b in survey['plots']]==[[629,568,649,586],[613,568,626,583],[651,568,666,580]]
assert all(b['use']=='shopfront' and not b['landmark'] for b in survey['plots'][1:])
assert len(survey['art'])==4 and survey['entrance']==[638.5,567.5]
assert len(survey['inventory'])==8 and all(b['use']=='museum' for b in survey['inventory'])
assert [b['name'] for b in survey['inventory'] if '博物馆' in b['name']]==['自然博物馆']
assert 'bld-civic-park-121' in {b['id'] for b in survey['context']}
assert proposal['heights']==[.13,4.65,8.9,13.05] and len(proposal['stairs'])==2
assert survey['pedestal'][1]>568 and survey['oldPedestal'][1]<568
assert abs(proposal['void'][0][0]-proposal['void'][-1][0])==18
html=(out/'index.html').read_text()
glb=(out/'museum.glb').read_bytes()
assert gzip.decompress(base64.b64decode(re.search(r'encoded="([A-Za-z0-9+/=]+)"',html).group(1)))==glb
assert all(shop.split(' · ')[0] in html for lot in survey['plots'][1:] for shop in lot['programs'])
magic,version,length,jslen=struct.unpack_from('<4sIII',glb)
assert magic==b'glTF' and version==2 and length==len(glb)
doc=json.loads(glb[20:20+jslen])
assert len(glb)==28+jslen+doc['buffers'][0]['byteLength']
active={doc['nodes'][i]['name'] for i in doc['scenes'][0]['nodes']}
assert {'floor1','floor2','floor3','floor4','skin','roof','skull','whale','forecourt'}<=active
assert not {'outline','existing','context','gallery'}&active
def stream(index):
    a=doc['accessors'][index]
    b=doc['bufferViews'][a['bufferView']]
    start=jslen+28+b['byteOffset']
    return struct.iter_unpack('<fff' if a['type']=='VEC3' else '<I',memoryview(glb)[start:start+b['byteLength']])
def within(x,z):
    if not (-26.001<=x<=27.001 and -7.501<=z<=10.501):return False
    if x< -10.001:return z<=7.501
    if x>10.001:return z<=4.501
    return True
# Check triangles against both re-entrant corners, including edges with endpoints on different wings.
nverts=0
for node in doc['nodes']:
    name=node['name']
    if name in {'existing','site','context','outline'}:continue
    for p in doc['meshes'][node['mesh']]['primitives']:
        pts=list(stream(p['attributes']['POSITION']))
        nverts+=len(pts)
        for x,y,z in pts:
            assert within(x,z) and -.001<=y<=19.113,(name,x,y,z)
        indices=stream(p['indices'])
        for (i,),(j,),(k,) in zip(indices,indices,indices):
            for a,b in ((i,j),(j,k),(k,i)):
                x,_,z=pts[a];u,_,v=pts[b]
                if max(z,v)<=4.501:continue
                for line,limit in ((-10,7.501),(10,4.501)):
                    if (x-line)*(u-line)<0:
                        assert z+(v-z)*(line-x)/(u-x)<=limit,(name,pts[a],pts[b])
print('Site and GLB:',nverts,'vertices within the stepped site, 5 tenants, 4 levels')
pdf=PdfReader(out/'潮湾自然博物馆_街区设计.pdf')
text=[p.extract_text() for p in pdf.pages]
assert len(text)==8 and '潮湾自然博物馆' in text[0]
assert all(b['name'] in text[1] for b in survey['inventory'])
assert '804' in text[2] and '19.11' in text[4] and '24,000' in text[6]
for link in re.findall(r'\]\(([^)]+)\)',(out/'README.md').read_text()):
    assert (out/link.split('#')[0]).is_file(),link
print('Atlas and local links: 8 pages and 8 map entries')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':960},offline=True)
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
    page.goto((out/'index.html').as_uri())
    page.wait_for_selector('body[data-ready="1"]',timeout=45000)
    expect(page.locator('h1')).to_have_text('潮湾自然博物馆')
    page.screenshot(path=work/'desktop.png')
    for id in ['before','before','night','night','env','env','tag','tag','plus','minus','reset']:
        page.locator('#'+id).click()
    buttons=page.locator('#menu button')
    assert buttons.count()==11
    inside=0
    for b in buttons.all():
        b.click()
        expect(b).to_have_attribute('aria-pressed','true')
        if page.locator('#near').is_visible():
            inside+=1
            page.locator('#near').click()
            expect(page.locator('#near')).to_have_attribute('aria-pressed','true')
            page.locator('#near').click()
    assert inside==4
    print('Visited all 11 presets and entered each of the 4 galleries')
    page.locator('[data-key="play"]').click()
    page.keyboard.press('e')
    expect(page.locator('#push')).to_be_disabled()
    expect(page.locator('#status')).to_contain_text('24,000',timeout=20000)
    page.locator('#again').click()
    expect(page.locator('#push')).to_be_enabled()
    page.emulate_media(reduced_motion='reduce')
    page.locator('#push').click()
    expect(page.locator('#status')).to_contain_text('24,000',timeout=10000)
    page.locator('#again').click()
    print('Keyboard, button, animation and reset verified')
    page.set_viewport_size({'width':390,'height':844})
    page.locator('[data-key="home"]').click()
    expect(page.locator('#title')).to_have_text('海边的一扇化石长窗')
    page.evaluate('window.scrollTo(0,0)')
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    page.screenshot(path=work/'phone.png')
    with page.expect_download() as event:page.locator('#file').click()
    assert event.value.path().read_bytes()==glb
    assert not errors,errors
    browser.close()
print('Offline Chrome: 11 presets, 4 interiors, lighting, controls, 2 interaction modes, reset, mobile layout, GLB download')

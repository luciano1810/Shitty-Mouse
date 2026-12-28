from press import *
from functools import lru_cache
# 分区界线沿道路中心对齐，包括旧城西北与三座跨海桥。
strips=read('territories')
def vertices(segments,eps):
 if len(segments)<4:return segments
 (x,y),(u,v)=segments[0],segments[-1];a=u-x;b=v-y;h=hypot(a,b)
 if h<.001:return segments
 dist,i=max((abs(a*(j-y)-b*(i-x))/h,k)for k,(i,j) in enumerate(segments[1:-1],1))
 if dist<eps:return [segments[0],segments[-1]]
 return vertices(segments[:i+1],eps)[:-1]+vertices(segments[i:],eps)
def boundary(idx):
 # Trace left and right cell edges, cancel shared horizontal spans, follow oriented rings.
 rows=defaultdict(list);edges=defaultdict(set)
 for x,z,end,k in strips:
  if idx and idx!=k:continue
  rows[z].append((x,end))
 for z,t in rows.items():
  prev=[]
  for a,b in sorted(t):
   if prev and prev[-1][1]==a:prev[-1]=(prev[-1][0],b)
   else:prev.append((a,b))
  rows[z]=prev
  for a,b in prev:edges[b,z].add((b,z+1));edges[a,z+1].add((a,z))
 for z in range(min(rows),max(rows)+2):
  diff=Counter()
  for a,b in rows.get(z,[]):diff[a]+=1;diff[b]-=1
  for a,b in rows.get(z-1,[]):diff[a]-=1;diff[b]+=1
  state=0;last=0
  for x in sorted(diff):
   if state>0:edges[last,z].add((x,z))
   if state<0:edges[x,z].add((last,z))
   state+=diff[x];last=x
 paths=[]
 while edges:
  a=next(iter(edges));ring=[a]
  while True:
   v=edges[a];a1=v.pop()
   if not v:del edges[a]
   if a1==ring[0]:break
   if len(ring)>1 and ((a1[0]==ring[-2][0]==a[0])or(a1[1]==ring[-2][1]==a[1])):ring.pop()
   ring.append(a1);a=a1
  if len(ring)>3:
   midpt=len(ring)//2;ring=vertices(ring[:midpt+1],.84)[:-1]+vertices(ring[midpt:]+ring[:1],.84)
  paths.append(ring)
 return paths
outlines=[boundary(i) for i in range(16)]
def extent(pts):
 xs=[pt[0] for pt in pts];zs=[pt[1]for pt in pts]
 return min(xs),min(zs),max(xs),max(zs)
def inside(p,b):return b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3]
def hit(a,b):return a[0]<b[2] and a[1]<b[3] and a[2]>b[0] and a[3]>b[1]
def pads(ext,n):return ext[0]-n,ext[1]-n,ext[2]+n,ext[3]+n
def rectpoly(x,z,w,h):return [(x,z),(x+w,z),(x+w,z+h),(x,z+h)]
def disk(x,z,r,q=None):return [(x+r*cos(i*pi/26),z+(q or r)*sin(i*pi/26))for i in range(52)]
def bpoly(b):
 a=b.get('design')
 if b.get('boundary'):return b['boundary']
 if a=='terminal':return [ageo(u,v)for u,v in rectpoly(0,0,68,42)]
 if a=='marina':return C['marina']['outline']
 if a=='stadium':return C['arena']['lower']
 if a=='tvTower':return disk(727,196,9.8,10.8)
 if a=='newBay' and 'bay' in C:return C['bay']
 if b.get('legacy'):return rectpoly(b['x0'],b['z0'],b['x1']-b['x0'],b['z1']-b['z0'])
 return rectpoly(b['x0'],b['y0'],b['w'],b['d'])
# 老城的普通街屋只画街沿和建筑体量，公共商店另行着色。
oldfronts=[dict(legacy=True,x0=b['x0'],x1=b['x1'],z0=b['z0'],z1=b['z1'],
            height=b.get('height',6.4 if b.get('key')=='0,0'else 5.6 if b.get('design')=='mall'else 3.2),
            **({k:b[k]for k in ('production','design')} if b.get('design') in ('mall','supermarket')else {}))
             for b in O['buildings']]
footprints=[(b,bpoly(b))for b in bs+oldfronts]
for b,ps in footprints:b['_bbox']=extent(ps)
for r in D['roads']+D['highways']+rail:
 r['_bbox']=extent(r['pts']);r['_xy']=vertices([p[:2]for p in r['pts']],.15)
for j,f in enumerate(D['fillers']):
 f['_bbox']=(f['x0'],f['y0'],f['x1']+1,f['y1']+1)
seas='#B5D5D3';land='#F2ECDC';allbox=(-129,-80,1910,1002)
def position(k):
 if type(k) in (tuple,list):return k
 if k in hubs:
  m=hubs[k];return m['x'],m['z']
 if k in byname:
  b=byname[k]
  if b.get('design')=='terminal':return ageo(34,21)
  return bw(b)
 if k in ids:return bw(ids[k])
 if k in bkey:return position(bkey[k]['name'])
 raise KeyError(k)
def rings(rings_,xy,fill=None,stroke=None,weight=.8,clip=False):
 c=P.c;q=c.beginPath()
 for ring in rings_:
  if len(ring)<3:continue
  u,v=xy(*ring[0][:2]);q.moveTo(u,H-v)
  for a in ring[1:]:
   u,v=xy(*a[:2]);q.lineTo(u,H-v)
  q.close()
 if fill:c.setFillColor(HexColor(fill))
 if stroke:c.setStrokeColor(HexColor(stroke));c.setLineWidth(weight)
 if not clip:c.drawPath(q,fill=int(bool(fill)),stroke=int(bool(stroke)),fillMode=0)
 else:c.clipPath(q,stroke=0,fillMode=0)
def axis_map(x,y,w,h,bounds,expand=1,dx=0,dy=0):
 a,b,c,d=bounds;r=expand*min(w/(c-a),h/(d-b))
 ox=x+w/2-(a+c)*r/2+dx;oy=y+h/2-(b+d)*r/2+dy
 return (lambda X,Z:(ox+X*r,oy+Z*r)),r,((x-ox)/r,(y-oy)/r,(x+w-ox)/r,(y+h-oy)/r)
def base(x,y,w,h,bounds=allbox,highlight=None,style='region',road=True,track=False,highway=False,buildings=True,legend=False,expand=1,station=True,scale=True,poi=None,shade=False,grid=False):
 dark=style=='dark';mono=style=='mono';gallery=style=='gallery'
 sea=deep if dark else '#CCDFDB' if mono else '#B7D7D6' if not gallery else '#D4E5DD'
 coast='#265661' if dark else '#EEEFE6' if mono else '#EDE7D7'
 bc='#527D80' if dark else '#CED4C9' if mono else '#C6C5B2'
 xy,r,view=axis_map(x,y,w,h,bounds,expand)
 P.clip(x,y,w,h);P.rect(x,y,w,h,sea)
 def path(v,fill=None,edge=None,weight=.4):P.path([xy(*p[:2])for p in v],fill,edge,weight)
 def seg(v,col,lw=.6,dash=None):P.poly([xy(*p[:2])for p in v],col,lw,dash)
 def rw(x0,z0,x1,z1,col):P.rect(*xy(x0,z0),(x1-x0)*r,(z1-z0)*r,col)
 if not mono:
  for sw,perc in [(15,.16),(6,.24)]:
   rings(outlines[0],xy,None,mix(sea,paper,perc if not dark else perc*.24),sw)
 if grid or dark:
  gap=25 if r>2.5 else 50 if r>1 else 100 if r>.4 else 200
  for a in range(math.floor(view[0]/gap)*gap,math.ceil(view[2])+1,gap):seg([(a,view[1]),(a,view[3])],mix(sea,white,.13 if dark else .6),.32)
  for z in range(math.floor(view[1]/gap)*gap,math.ceil(view[3])+1,gap):seg([(view[0],z),(view[2],z)],mix(sea,white,.13 if dark else .6),.32)
 rings(outlines[0],xy,coast, '#709D9B' if not dark else '#41666A',.46)
 if highlight:
  for i in ([highlight] if highlight!='all' else range(1,16)):
   rings(outlines[i],xy,mix(zonecolors[i-1],pearl,.27 if highlight=='all' else .65))
  if highlight=='all':
   for outline in outlines[1:]:rings(outline,xy,None,pearl,.92)
 if (r>.85 or gallery) and not dark:
  for f in D['fillers']:
   if f.get('area',0)<11 or not hit(f['_bbox'],view):continue
   if any(t in f['kind'] for t in ('garden','green','court','tree','park','wood','grove','lawn','tennis','playground','field')):
    rw(*f['_bbox'],'#B8CCAE')
 # Runway and campus facilities are separate from the city parcel register.
 if view[2]>1250 and view[3]>460:
  L=D['site']['runway'];seg([L['a'],L['b']],'#799C99' if dark else '#B0B9B2',L['width']*r)
  seg([L['a'],L['b']],pearl,max(.25,r*.48),[max(.5,6*r),max(.5,5*r)])
  seg(L['parallel'],bc,max(.3,4*r));seg(L['apron'],bc,max(.3,3.5*r))
  for f in D['site']['terminal']['facilities']:path([ageo(u,v)for u,v in rectpoly(f['u']-f['w']/2,f['v']-f['d']/2,f['w'],f['d'])],bc)
 for a,b_ in D['site']['plant']['towers']+D['site']['plant']['domes']:P.dot(*xy(a,b_),r*6.4,bc,coast if dark else pearl,.35)
 for px,pz,_,pw,pd in D['site']['plant']['rooms']:rw(px-pw/2,pz-pd/2,px+pw/2,pz+pd/2,bc)
 rw(-100,577,-64,611,bc);rw(-96,579,-80,593,'#AA967E')
 if road:
  for two in (0,1):
   for d in D['roads']:
    if not hit(pads(d['_bbox'],12),view) or d.get('elevated'):continue
    main=d['class']=='arterial';ww=d['width']*r
    if two==0:
     if r<.53 or mono:continue
     seg(d['_xy'], '#52797B' if dark else '#CED1C1',ww+max(.62,r*1.2))
    else:
     seg(d['_xy'], '#85ABAB' if dark else '#FFFDF7',max(.42,ww))
     if (main or r>3) and not dark and r>.9:seg(d['_xy'], '#C7AB78' if main else '#C7C8BE',max(.35,r*.15),[r*2,r*1.4])
 if buildings:
  for b,ps in footprints:
   if not hit(b['_bbox'],view):continue
   special=b.get('production')=='special' or b.get('id') in (poi or [])
   color=bc
   if highlight=='all':
    color=mix(zonecolor_by_id[b.get('zone') or 'oldtown'],pearl,.064)
   elif highlight:
    color=mix(zonecolors[highlight-1],ink,.15) if ((b.get('zone') or 'oldtown')==dist[highlight-1]['id']) else '#CFD0C5'
   if r>=1.25 and shade:
    path([(u+1.1,v+1.3)for u,v in ps],'#C7CBC0')
   if special and (style=='region' or gallery) and not mono:color=accent
   if b.get('id') in (poi or []):color=accent
   path(ps,color,('#618B85' if dark else '#F7F6EB') if r>1.25 else None,.45)
 if highway:
  for d in D['highways']:
   if hit(pads(d['_bbox'],9),view):
    hh=max(1.25,(d.get('width') or 3)*r*.55)
    seg(d['_xy'],pearl if not dark else deep,hh+1.25)
    seg(d['_xy'],gold if dark else '#C17436' if d.get('kind')=='deck' else '#BE936B',hh)
 if highlight and highlight!='all':
  rings(outlines[highlight],xy,None,mix(zonecolors[highlight-1],ink,.34),1.3)
 if track:
  for l in rail:
   name=l['code']
   if type(track)!=bool and name not in track:continue
   pts=l['_xy'];factor=1.35 if type(track)!=bool else 1
   seg(pts,deep if dark else pearl,(1.6+min(2.5,r))*factor+1.65)
   shade=rc[name] if not dark else mix(rc[name],white,.33)
   seg(pts,shade,(1.6+min(2.5,r))*factor)
  if station:
   for s in D['stops']:
    if type(track)!=bool and not any(cd[a] in track for a in s['lines']):continue
    P.dot(*xy(s['x'],s['z']),4.1 if len(s['lines'])>1 else 2.8,white,ink,1.3)
 P.restore()
 if scale:
  P.north(x+w-21,y+26,pearl if dark else ink)
  pick=min([2,5,10,20,25,50,100,200,250,500],key=lambda a:abs(a*r-w*.14))
  if not dark:P.rect(x+8,y+h-32,pick*r+24,25,pearl);P.rule(x+20,y+h-12,pick*r,str(pick)+' m')
 return xy,r
def pins(xy,coords,x,y,w,h,col=accent,rad=9):
 placed=[]
 for i,(k,label) in enumerate(coords,1):
  a,b=xy(*position(k));X=a;Y=b
  def valid(u,v):return x+rad+5<=u<=x+w-rad-5 and y+rad+5<=v<=y+h-rad-5 and all(hypot(u-l,v-t)>rad*2+4 for l,t in placed)
  if not valid(a,b):
   options=[(a+cos(theta*pi/4)*k,b+sin(theta*pi/4)*k)for k in (24,31,40,51,60)for theta in [1,3,5,7,0,2,4,6]]
   X,Y=next(((u,v)for u,v in options if valid(u,v)),(a,b))
   P.line(a,b,X,Y,ink,.85);P.dot(a,b,1.8,ink)
  if X<x or X>x+w or Y<y or Y>y+h:P.warn('pin out',label,X,Y)
  P.marker(i,X,Y,rad,col);placed.append((X,Y))
def bigmap(x,y,w,h,kind='district'):
 xy,r=base(x,y,w,h,allbox,highlight='all' if kind=='district' else None,style='simple' if kind=='district' else 'mono',track=kind=='rail',highway=kind=='roads',buildings=kind!='roads',grid=True)
 if kind=='district':
  for d in dist:
   a,b=xy(d['labelX'],d['labelY'])
   P.label(d['name'],a,b-16 if d['name']=='白帆北' else b,ink,paper,10.7)
  for l in D['lakes']:
   a,b,c,d=extent(l['points']);x0,y0=xy(mid(a,c),mid(b,d))
   if l['name']=='镜湖':continue
   P.txt(l['name'],x0,y0+3.8,9,ocean,'bold','center')
 if kind=='roads':
  for i,j in enumerate(D['junctions'],1):P.marker(i,*xy(j['x'],j['z']),9,green)
 return xy,r
_nine=read('nine')
def _tower_iso(key,project,scale,top,lit,shadow):
 b=_nine[key];cx,cz=b['x'],b['z']
 def at(x,z,v):return project(cx+x,cz+z,v)
 def rim(loop,z):return [at(x,y,z)for x,y in loop]
 # 各层独立，露台的楼板外缘应伸到室外。
 for j,level in enumerate(b['levels']):
  start=level['bottom'];h=start+level['h']
  for deck in level['decks']:
   P.path(rim(deck,start),top,shadow,.27)
  for loop in level['outlines']:
   q=rim(loop,start);r=rim(loop,h)
   P.path(q,shadow)
   for a in range(len(q)):
    c=(a+1)%len(q)
    if q[a][0]>q[c][0]:
     P.path([q[a],q[c],r[c],r[a]],lit if q[a][1]>q[c][1] else shadow)
   P.path(r,top,shadow,.14)
   if key=='gate'and len(b['levels'])>j+1 and j==22 and sum(z for _,z in loop)>0:
    P.path([at(-5,8,h),at(0,9,h+7),at(5,9,h)],lit)
 h=b['roof'];g=b['top']
 if key=='exchange':
  for d in (7,-7):
   P.path([at(-6,d,h),at(0,d*.72,h+9),at(6,d,h)],top if d<0 else lit)
  P.poly([at(0,0,h),at(0,0,g)],top,max(.88,scale*1.35))
  P.dot(*at(0,0,g),max(.7,scale*1.9),lit)
 elif key in ('dawn','marine','gate','galaxy'):
  end={'gate':(1,-9),'dawn':(6,-8),'marine':(2,-9),'galaxy':(0,-1)}[key]
  for u in (1,-1):
   P.path([at(u*7,6 if key!='gate'else -2,h),at(*end,g),at(u*7,-8,h)],lit if u>0 else shadow,top,.29)

def special_iso(x,y,w,h,spot=None,dark=True,labels=False,only=None):
 # Parallel projection of each registered parcel, heights in metres.
 ox,oz,xx,zz=spot or (-125,-62,1890,979)
 def js(a,b,y=0):return ((a-ox)-.62*(b-oz),.303*(a-ox)+.556*(b-oz)-y*.95)
 tg=[js(a,b) for a,b in rectpoly(ox,oz,xx-ox,zz-oz)];bounds=extent(tg)
 if labels=='cover':bounds=pads(extent([js(u,v) for ring in outlines[0]for u,v in ring]),24)
 xy,r,view=axis_map(x,y,w,h,bounds,expand=.943 if labels=='cover' else 1.01)
 def plan(u,v):return xy(*js(u,v))
 P.clip(*extend(x,y,w,h))
 P.rect(x,y,w,h,deep if dark else '#C3DBD6')
 for step in (380,):
  for i in range(-3800,3900,step):
   P.poly([plan(i,-5000),plan(i,5000)],'#17454B' if dark else '#DAE9E4',.4);P.poly([plan(-5000,i),plan(5000,i)],'#17454B'if dark else '#DAE9E4',.4)
 for j in reversed(range(1,5)):rings(outlines[0],lambda a,b:xy(*js(a,b,-j*5)), '#275B5E' if dark else '#97BBB7', '#376F6C' if dark else '#8FAEA8',.45)
 rings(outlines[0],plan,'#89ADA0' if dark else '#E5DABD','#C5D9C2',.62)
 for a in D['roads']:
  if not a.get('elevated'):P.poly([plan(*pt)for pt in a['_xy']],'#C4D3B8' if dark else pearl,max(.32,a['width']*r*.65))
 for b in D['bridges']:
  q=[plan(*pt) for pt in b['axis']];P.poly(q,'#416C6D',max(2.4,14*r));P.poly(q,'#E8DAB9',max(1.65,10*r))
  for j in [.355,.645]:
   x0,z0=b['axis'][0];x1,z1=b['axis'][1];u,v=x0+j*(x1-x0),z0+j*(z1-z0)
   if b['type']=='stayed':
    P.poly([xy(*js(u,v,2)),xy(*js(u,v,34))],paper,1.65)
    for pct in [-.22,-.14,-.06,.06,.14,.22]:
     P.poly([xy(*js(u,v,30)),xy(*js(u+(x1-x0)*pct,v+(z1-z0)*pct,1))],paper,.41)
  if b['type']=='arch':
   P.poly([xy(*js(x0+(x1-x0)*(.238+.524*i/30),z0+(z1-z0)*(.238+.524*i/30),19.8*sin(i*pi/30)))for i in range(31)],'#E68F61',1.3)
 L=D['site']['runway'];q=[plan(*L[k])for k in ('a','b')];P.poly(q,'#42686A',r*19);P.poly(q,paper,max(.4,r*1.1),[3.5,3])
 for l in rail:
  P.poly([plan(*pt)for pt in l['_xy']],flame if dark else rc[l['code']],max(1.5,2.4*r))
 for b,ps in sorted(footprints,key=lambda it:sum(js(*it[0]['_bbox'][:2])[1:] )):
  if not hit(pads((ox,oz,xx,zz),150),b['_bbox']):continue
  a=b.get('design');height=b.get('height',3.2);tower=a=='tvTower'
  if tower:height=12
  special=a or b.get('landmark') or b.get('name')=='规划展览馆'
  top='#F9E3B8' if dark else paper;lit='#BCD1BC' if dark else '#D3D9C9';shadow='#517E7C' if dark else '#94ABA8'
  if special:top='#FFCB88';lit='#EB7852';shadow='#AA5139'
  if b.get('skyline')in _nine:
   _tower_iso(b['skyline'],lambda u,v,a:xy(*js(u,v,a)),r,top,lit,shadow)
   continue
  def lift(v):
   return [xy(*js(u,z,v))for u,z in ps]
  g=lift(0);d=lift(height)
  if len(ps)==4:
   P.path([g[1],g[2],d[2],d[1]],shadow)
   P.path([g[2],g[3],d[3],d[2]],lit)
   if (height*r>23):
    for t in range(3,int(height),4):
     q=lift(t);P.poly(q[1:4],mix(top,ink,.37),.46)
  else:
   P.path(g,shadow)
   for i in range(len(g)):
    z=(i+1)%len(g)
    if d[i][0]>d[z][0]:P.path([g[i],g[z],d[z],d[i]],lit if d[i][1]>d[z][1] else shadow)
  P.path(d,top,shadow,.22)
  if tower:
   pt=lambda a,t:xy(*js(727+a,196,t))
   P.path([pt(-6,12),pt(6,12),pt(2.4,100),pt(5,136),pt(-5,136),pt(-2.4,100)],paper)
   for t,col in [(137,accent),(142,flame),(146,paper)]:P.ellipse(*pt(0,t),r*10,r*4.5,col)
   P.poly([pt(0,146),pt(0,199)],flame,max(1,r*1.6));P.dot(*pt(0,199),max(1.6,r*1.9),flame)
 P.restore()
 return lambda u,v,a=0:xy(*js(u,v,a))

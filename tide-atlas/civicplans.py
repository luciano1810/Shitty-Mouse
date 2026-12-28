"""滨水公共建筑平面。立面轮廓、天井、连廊与展陈。"""
from folio import *
from specimens import foyer
survey=read('civic')
def slabview(keys,level,marks):
 parts=[F[k][level]for k in keys]
 a,b=zip(*(pt for p in parts for pt in p['contour']))
 terrace=None
 extent_=(min(a),min(b),max(a),max(b))
 if keys==['policeStation'] and level:
  sec=survey['police'];x,z,u,v,r=sec['terrace'];x+=sec['cx'];z+=sec['cz']
  extent_=(x-20.1,z-7.6,x+20.1,z+7.6)
  if level==3:
   terrace=[]
   for j in range(4):
    for i in range(17):
     t=(j+i/16)*math.pi/2
     terrace.append((x+(1 if j in (0,3)else -1)*(u/2-r)+r*cos(t),z+(1 if j<2 else -1)*(v/2-r)+r*sin(t)))
 def draw(x,y,w,h):
  by=16 if terrace or keys==['policeStation'] and level else 27
  xy,r,_=axis_map(x+28,y+by,w-56,h-2*by,extent_)
  P.rect(x,y,w,h,'#E5EEE9')
  P.clip(x,y,w,h)
  if terrace:
   pts=[xy(u,v)for u,v in terrace]
   P.path([(u+3,v+4)for u,v in pts],'#C4D4CC')
   P.path(pts,'#DFCEAD',green,1)
  for p in parts:
   poly=[xy(a,b)for a,b in p['contour']]
   P.path([(a+3,b+4)for a,b in poly],'#C4D4CC')
  for k,p in zip(keys,parts):
   poly=[xy(a,b)for a,b in p['contour']]
   P.path(poly,slab,ink,1.32)
   a,b=(sum(v)/len(v) for v in zip(*poly))
   P.path([(u+.016*(a-u),v+.033*(b-v))for u,v in poly],None,'#83AEAA',.59)
   if k=='museum':
    P.c.saveState();clip=P.c.beginPath();clip.moveTo(poly[0][0],H-poly[0][1])
    for a,b in poly[1:]:clip.lineTo(a,H-b)
    clip.close();P.c.clipPath(clip,stroke=0)
    m=survey[k]
    if level==2:
     ring=[xy(m['cx']+a,m['cz']+b)for a,b in m['voidRing']]
     P.path(ring,'#E2EBE8',wall,.95)
     P.txt('展厅上空',*xy(639.5,574.15),12,muted,'song','center',tracking=1.4)
    if level==3:
     for j,(u,v,a,b)in enumerate(m['islands']):
      pt=xy(m['cx']+u,m['cz']+v)
      P.ellipse(*pt,a*r,b*r,'#E5CA94','#886737',.7)
      P.ellipse(*pt,(a-.29)*r,(b-.29)*r,'#A2BE87',green,.4)
      for t in range(55):
       theta=t*2.399;am=math.sqrt(t/55)
       P.dot(pt[0]+(a-.54)*r*am*cos(theta),pt[1]+(b-.54)*r*am*sin(theta),r*(.188+.033*(t%5)),['#699B70','#C1D693','#82B288','#DAAD67','#458375'][t%5])
      if j!=1:
       for t in range(7):
        P.dot(pt[0]+.39*r*cos(t*2.399),pt[1]+.456*r*sin(t*2.399),.557*r,['#497B60','#367E67','#64915D'][t%3])

   for t in p.get('fittings',[]):
    if t.get('type')=='bed' and (t['w']!=1.098 or t['d']!=2.133):continue
    q=t.get('type','partition'if t['h']>1.9 else 'desk')
    if k=='museum' and level in [0,3] and q=='plinth':continue
    dx=t.get('w',0);dz=t.get('d',0)
    if q in ('core','whale','guard','monitor','support','rope','backdrop') or t.get('low',0)>1.63:continue
    if min(dx,dz)<=.015:continue
    u,v=xy(t['x'],t['z']);theta=t.get('yaw',0)
    if theta:
     P.c.saveState();P.c.translate(u,H-v);P.c.rotate(math.degrees(theta));P.c.translate(-u,-H+v)
    if t.get('round')or q in ['plant','tree','pillar','post','pedestal']:
     P.ellipse(u,v,dx*r/2,dz*r/2,'#98BF88'if q in ('plant','tree')else '#EBCB9C'if q=='table'else '#BA8058' if q in ('seat','chair')else ink,wall,.35)
    elif q in ('plinth','backdrop','cabinet','counter','workstation','rack','planter'):
     fill='#ABCD9A'if q=='planter'else '#D3B380'if q in ['counter','plinth']else '#9AB8B6'
     P.rect(u-r*dx*.5,v-r*dz*.5,r*dx,r*dz,fill,mix(fill,ink,.33),.19)
    else:objectshape(q,u-r*dx*.5,v-r*dz*.5,r*dx,r*dz,.35)
    if theta:P.c.restoreState()
   if k=='museum':
    for i,vt in enumerate(survey['museum']['stairCuts']):
     u,t=xy(639+(11.95 if i else -16.61),575.5-.73);a,b=4.66*r,2.46*r
     P.rect(u,t,a,b,'#4C7F80',wall,.6)
     for j in range(1,13):P.line(u+j*a/13,t,u+j*a/13,t+b,pearl,.66)
     P.line(u,t+b*.5,u+a,t+b*.5,wall,1)
    coremark(*xy(627.66,575.85),2.10*r,2.26*r,True)
    if level==0:foyer(xy,r,m)
    P.c.restoreState();P.path(poly,None,ink,1.14)
   else:
    for q in ['elevator','stairs']:
     t=p[q];u,v=xy(t['x'],t['y'])
     a,b=t['w']*r,t['h']*r
     coremark(u-a/2,v-b/2,a,b,q=='elevator')
   if k=='hospital'and 0<level<=4:
    c=survey['hospital'];span=c['spans'][level-1];br=c['bridge']
    u,v=xy(c['cx']+span['x']-span['width']/2,br['z']-br['half'])
    a,b=span['width']*r,br['half']*2*r
    P.rect(u-1.8,v,a+3.6,b,'#E9E1CA'if level==4 else '#DCF0EC')
    for z in [v,v+b]:P.line(u,z,u+a,z,green,1.2)
  if level==0:
   doors=(survey['museum']['gates']if keys[0]=='museum'else [survey['police']['entry']]if keys[0]=='policeStation'else [survey['hospital'][name]for name in ('main','emergency','outpatient')])
   for gate in doors:
    u,v=xy(gate['cx'],gate['cz']);d=gate['nz'];l=r*gate['half']
    P.line(u-l,v,u+l,v,accent,3.2)
    P.path([(u,v+d*4),(u-5.4,v+d*14),(u+5.4,v+d*14)],accent)
  for j,(_,a,b)in enumerate(marks):P.marker(j+1,*xy(a,b),9.4 if w>680 else 8.46,P.bcol)
  P.restore()
  if by!=16:P.north(x+w-20,y+25);P.rule(x+19,y+h-12,r*4,'4 m')
 return draw
def gallerysheet(k,house,title,level,data,keys,i,pic,head,essay,cap,fh=289):
 def draw():
  mast(title,level,house)
  slabview(keys,i,data)(M,112,CW,fh)
  top=112+fh+34
  for j,item_ in enumerate(data):
   col=2 if len(data)<=6 else 3
   item(j+1,M+(j%col)*((CW-314)/col),top+(j//col)*25,item_[0],(CW-314)/col,n=11.7)
  yy=top+math.ceil(len(data)/col)*25
  P.line(M,yy-6,578,yy-6,line,.6)
  body(essay,M,yy+21,537,612,13.8,22)
  photo(pic,608,top-17,309,590-top)
  caption(cap,608,612,309,10.5)
 add(k,house+' · '+title,draw,2)
def hospitalplan(i,title,txt,pic,cap,marks):
 floorplate('hospital'+str(i+1),'中央医院',title,['一楼   门诊与急诊','二楼   专科门诊','三楼   检验与影像','四楼   治疗与手术','五楼   康复花园'][i],None,pic,cap,txt,marks,vis=slabview(['hospitalWest','hospital'],i,marks),flip=i in (1,3))

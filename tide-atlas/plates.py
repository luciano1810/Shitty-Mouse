from geo import *
from precision import marks,westcover,dt
wall='#2E5357';slab='#FFFEF6';stone='#B4C8C2';earth='#D5B08C';stair='#207771';surface='#E4EDE7';linen='#FCFAEF'
def tile_rows(p):
 for j,row in enumerate(p['grid']):
  i=0
  for ch,run in itertools.groupby(row):
   w=len(list(run))
   if ch!='#':yield i,j,w,1,ch
   i+=w
def objectshape(kind,x,y,w,h,sw=.52):
 a=kind.lower()
 if 'parkingline' in a:
  P.rect(x+1,y+.9,w-2,h-1.8,None,'#BCAD7A',.58);return
 if a in ('elevator','stairs','escalator','upstairs','atticstairs'):return
 if a in ('wall','rail','core','glass','trim','guard','back','screenwall','fence','partition'):
  P.rect(x,y,w,h,wall if a!='glass'else '#7AA6A3');return
 if 'plant' in a or 'tree' in a or 'flower' in a:
  P.dot(x+w/2,y+h/2,min(w,h)*.45,'#8BB193',green,sw);return
 if 'seat' in a or a in ('sofa','loveseat','bench','stool','chair','armchair'):
  P.rect(x+.1,y+.1,w-.2,h-.2,'#AAC7BE',green,sw)
  if min(w,h)>4:P.line(x+.8,y+.2*h,x+w-.8,y+.2*h,green,sw)
  return
 if 'table' in a or 'desk' in a or a in ('counter','island','foodcase','stage','shelf','rack','desks','shoes','wardrobe','bookcase','checkout'):
  P.rect(x,y,w,h,'#DFC395','#9F805D',sw)
  if min(w,h)>7:P.rect(x+w*.12,y+h*.14,w*.76,h*.72,None,'#AA8F6D',sw*.75)
  return
 if 'bed' in a or 'bunk' in a:
  P.rect(x,y,w,h,'#D6BCAD','#8C7569',sw)
  if min(w,h)>4:
   P.rect(x+w*.1,y+h*.12,w*.8,h*.22,pearl);P.line(x+.5,y+h*.43,x+w-.5,y+h*.43,pearl,sw)
  return
 if a=='car':
  P.rect(x,y,w,h,'#738D93',wall,sw);P.rect(x+.15*w,y+.17*h,.7*w,.6*h,'#C0D0CB',wall,sw);return
 if a in ('toilet','tub','shower','basin','sink','washer','fridge','stove','dryer'):
  P.rect(x,y,w,h,'#C3DDDE','#527779',sw)
  if min(w,h)>5:P.ellipse(x+w*.5,y+h*.5,w*.33,h*.34,pearl,sky,sw*.8)
  return
 P.rect(x,y,w,h,stone,'#66827D',sw)
def coremark(x,y,w,h,islift):
 P.rect(x,y,w,h,stair if islift else '#4C7F80',wall,.65)
 if islift:
  P.line(x,y,x+w,y+h,white,.8);P.line(x+w,y,x,y+h,white,.8)
 else:
  for j in range(1,8):P.line(x,y+h*j/8,x+w,y+h*j/8,white,.48)
  P.line(x+w*.5,y,x+w*.5,y+h,wall,1.05)
def showplan(x,y,w,h,p,dims=True,north=True,labels=True,features=None,tint=True,loc=None,over=None):
 n=p['w'];m=p['h'];gx=p['x0'];gy=p['y0'];local=p.get('buildingId')=='sail-airport'
 igrid=p['grid'];openat=lambda u,v:0<=v<m and 0<=u<n and igrid[v][u]!='#'
 window=loc or (0,0,n,m)
 if not loc:
  valid=[(i,j)for j,row in enumerate(igrid)for i,a in enumerate(row) if a!='#']
  if valid:
   u,v,w1,h1=extent(valid);window=(u,v,w1+1,h1+1)
 if features is None:
  features=[(v['label'],v['x']+v['w']/2,v['y']+v['h']/2)for v in p['rooms']if v.get('label')]
 prec=p.get('buildingId')=='xinwancheng'
 if prec:
  wxy,r,xy,window=marks(p,x,y,w,h,dims,loc,features)
 else:
  inset=24 if dims else 12
  P.rect(x,y,w,h,surface)
  xy,r,view=axis_map(x+inset,y+inset,w-2*inset,h-2*inset,window)
  wxy=lambda u,v:xy(u-gx,v-gy)
  P.clip(x,y,w,h)
  # Pale ground denotes shafts, courts or areas beyond the current storey.
  gap=max(1,math.ceil(17/r))
  for i in range(0,n+1,gap):P.line(*xy(i,0),*xy(i,m),'#D6E3DA',.32)
  for j in range(0,m+1,gap):P.line(*xy(0,j),*xy(n,j),'#D6E3DA',.32)
  a0='#F7F1DF'
  colors={'c':'#E7E1CB','r':'#F7EEDF','a':'#F4EFDD','g':'#EBE7D9','X':slab,',':'#F8F1E3','x':slab,'.':slab}
  for i,j,b,d,q in tile_rows(p):P.rect(*xy(i,j),b*r+.16,d*r+.13,colors.get(q,slab))
  if tint:
   for ii,a in enumerate(p['rooms']):
    if a['w']*a['h']>.62*n*m:continue
    col=['#BEDCD2','#EFD6AB','#D5DFD6','#D7E4E6','#EFC8AE'][ii%5]
    X0,Z0,X1,Z1=a['x'],a['y'],a['x']+a['w'],a['y']+a['h']
    for j in range(math.floor(Z0),math.ceil(Z1)):
     for i in range(math.floor(X0),math.ceil(X1)):
      if openat(i,j):P.rect(*xy(max(i,X0),max(j,Z0)),r*(min(i+1,X1)-max(i,X0))+.1,r*(min(j+1,Z1)-max(j,Z0))+.1,col)
  edges=defaultdict(list)
  for j,row in enumerate(igrid):
   for i,ch in enumerate(row):
    if ch=='#':continue
    for a,b,tag,off in [(-1,0,'v',0),(1,0,'v',1),(0,-1,'h',0),(0,1,'h',1)]:
     if not openat(i+a,j+b):edges[(tag,i+off if a else j+off)].append(j if a else i)
  for (tag,a),vals in edges.items():
   for _,v in itertools.groupby(enumerate(vals),key=lambda a:a[1]-a[0]):
    q=[item[1]for item in v];s=q[0];e=q[-1]+1
    P.line(*(xy(a,s)+xy(a,e) if tag=='v'else xy(s,a)+xy(e,a)),wall,min(1.65,max(.78,r*.12)))
  for a in p.get('fittings',[])+p.get('musicFittings',[]):
   if not all(j in a for j in ['x','z','w','d']):continue
   if a.get('low',0)>1.9:continue
   typ=a.get('type','fixture');dx=a['w'];dz=a['d']
   X,Z=wxy(a['x'],a['z'])
   if a.get('round'):P.ellipse(X,Z,r*dx*.5,r*dz*.5,earth,wall,.44)
   else:
    yaw=a.get('yaw',0)
    if yaw:
     P.c.saveState();P.c.translate(X,H-Z);P.c.rotate(math.degrees(yaw));P.c.translate(-X,-H+Z)
    objectshape(typ,X-dx*r/2,Z-dz*r/2,dx*r,dz*r,.37)
    if yaw:P.c.restoreState()
  for a in p.get('objs',[]):
   if not all(j in a for j in ('x','y','w','h'))or a['kind'] in ['stairs','elevator']:continue
   objectshape(a['kind'],*wxy(a['x']+.052,a['y']+.052),r*max(.1,a['w']-.1),r*max(.1,a['h']-.1),.51 if r>8 else .34)
  for a in p.get('shopDevices',[]):P.dot(*xy(a['cx'],a['cy']),max(1.28,r*.29),'#B8774C')
  for a in p.get('musicSeats',[]):
   u,v=wxy(a['x'],a['z']);P.rect(u-r*.218,v-r*.194,r*.436,r*.388,'#216F69',pearl,.27)
 for core in ['elevator','stairs']:
  t=p.get(core)
  if t and 'gx' in t:coremark(*xy(t['gx'],t['gy']),t['w']*r,t['h']*r,core=='elevator')
 if p.get('buildingId')=='infill-0638':westcover(p,xy,r,wxy)
 if over:over(xy,r,wxy)
 used=[]
 if labels:
  for j,(t,u,v)in enumerate(features):
   a,b=xy(u,v)
   if not inside((u,v),window):continue
   rr=8.45 if len(features)<10 else 7.7
   if not prec and not openat(math.floor(u),math.floor(v)):
    near=[(hypot(i+.5-u,k+.5-v),i+.5,k+.5)for k in range(math.floor(v)-12,math.floor(v)+13)for i in range(math.floor(u)-12,math.floor(u)+13) if openat(i,k)]
    if near:_,u,v=min(near);a,b=xy(u,v)
   def ok(i,k):return x+rr+4<i<x+w-rr-4 and y+rr+3<k<y+h-rr-4 and all(hypot(i-nx,k-ny)>2*rr+2 for nx,ny in used)
   if not ok(a,b):
    tries=[(a+q*cos(math.pi*t/6),b+q*sin(math.pi*t/6))for q in (18,25,34,42,55)for t in range(12)]
    aa,bb=next(((i,k)for i,k in tries if ok(i,k)),(a,b));P.line(a,b,aa,bb,ink,.72);P.dot(a,b,1.4,ink);a,b=aa,bb
   P.marker(j+1,a,b,rr);used.append((a,b))
 P.restore()
 if north and not local:P.north(x+w-19,y+24)
 if dims:
  ww=min([1,2,4,5,10,15,20,30],key=lambda a:abs(a*r-w*.14))
  P.rect(x+5,y+h-22,ww*r+24,20,pearl);P.rule(x+17,y+h-7,ww*r,str(ww)+' m')
 return features
def labelgrid(features,x,y,w,h,cols=None):
 if not features:return
 n=len(features);cols=cols or (2 if n<=4 else 3 if n<=12 else 4);rows=math.ceil(n/cols)
 step=min(27,h/rows);width=w/cols
 for i,f in enumerate(features):
  a=x+(i%cols)*width;b=y+i//cols*step
  P.txt(str(i+1).zfill(2),a,b,10.5,accent,'demi')
  P.txt(f[0].replace(' · ','·'),a+22,b,11.4,ink,'sans',w=width-27)

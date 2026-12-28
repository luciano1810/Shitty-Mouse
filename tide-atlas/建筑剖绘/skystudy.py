"""地标图版。本地轴向东、向上、向南。楼层序号按册中一楼起算。"""
from model import *
import sys
scope=sys.argv[1:];final='--print'in scope
nine=json.loads((INTER/'nine.json').read_text())
def view(name,a,eye,ar,ww=2060,**kw):
 if final:
  size=ww
  q=2
 else:
  size=int(max(230,min(1280,682*ar)))
  q=1
 if name.startswith('cut_'):name='open_'+name[4:]
 return plot(name,a,eye,ar,size,q=q,art=final,**kw)
def X(s):return (1,0,0,s)
def Z(s):return (0,0,1,s)
def Y(s):return (0,1,0,s)
def NX(s):return (-1,0,0,-s)
def NZ(s):return (0,0,-1,-s)
def NY(s):return (0,-1,0,-s)
def tag(name,group):return name in scope or group in scope or 'all'in scope
def building(k):
 return custom('sky_'+k)
def floor(k,f):
 return custom('sky_'+k+'_'+str(f))
def y0(k,f):
 return nine[k]['levels'][f-1]['bottom']
def indoor(k,f,high=None):
 a=floor(k,f)
 if high is not None:a=cut(a,Y(high))
 return a
def band(k,first,last,slice=None,room=None,margin=.07):
 low=y0(k,first);high=y0(k,last)+nine[k]['levels'][last-1]['h']
 dry=trim(building(k),NY(low-.33),Y(high-margin))
 dz=9 if k=='civic' else 1.58
 upper=y0(k,last)+dz
 if dz<5:dry=cut(dry,Y(upper))
 if slice:dry=slice(dry)
 results=[dry]
 for f in range(first,last+1):
  interior=indoor(k,f)
  if room:interior=room(interior,f)
  if f==last and dz<5:interior=cut(interior,Y(dz))
  interior=transform(interior,(0,y0(k,f),0))
  results.append(interior)
 return join(*results)
def east(a,h,w):
 return np.array([a,h,w])
# 入口外的街角可见两面，外廊与偏心塔冠保留在全景中。
profiles={
 'exchange':((-1,.24,.534),.566,1190),
 'dawn':((.688,.34,-1),.616,1240),
 'galaxy':((-.62,.37,-1),.653,1340),
 'iron':((.26,.38,-1),.609,1290),
 'civic':((-1,.377,-.626),.687,1370),
 'bay':((.61,.455,-1),.636,1280),
 'gate':((1,.187,-.285),.586,1170),
 'marine':((.61,.458,1),.711,1490),
 'moon':((-.65,.446,-1),.915,1720)
}
order=list(profiles)
for k,(axis,ar,size) in profiles.items():
 name='rise_'+k
 if tag(name,'profiles'):
  view(name,building(k),axis,ar,size,ground=0,margin=.033)
def line():
 allb=[]
 x=0;dist=31.7
 poses={'N':np.pi,'E':-np.pi*.5,'W':np.pi*.5}
 for i,k in enumerate(order):
  x=i*dist
  a=transform(building(k),(x,0,0),theta=poses[nine[k]['dir']])
  allb.append(a)
 view('nine_front',join(*allb),(0,0,1),1.95,3320,margin=.015)
if tag('nine_front','line'):line()
def interior(n):
 k=n.split('_')[1];q=n.split('_')[-1]
 a=building(k)
 if n=='look_exchange_crown':
  view(n,cut(a,NY(116.38)),(.71,.361,1),1.053,1570,margin=.039)
 if n=='cut_exchange':
  # 从楼身进入塔冠。收进前方墙体，露出合规审查、设备与屋顶层。
  b=band(k,37,40,lambda g:notch(g,NX(-1.45),Z(-5.61)),lambda g,f:cut(g,NX(-3.65))if f!=40 else g)
  view(n,b,(-1,.428,.489),1.245,2110,margin=.056)
 if n=='cut_dawn':
  view(n,indoor(k,15,1.45),(.447,.986,-1),1.284,2140,ground=-.51)
 if n=='cut_galaxy':
  full=band(k,16,18,lambda g:notch(g,Z(.9),X(-7.13)),lambda g,f:cut(g,Z(4.65))if f==18 else g)
  view(n,full,(.41,.36,1),1.595,2330,margin=.051)
 if n=='cut_iron':
  full=band(k,8,10,lambda g:notch(g,NX(-2.32),Z(-6.66)),lambda g,f:g)
  view(n,full,(-1,.401,.568),1.57,2250)
 if n=='cut_civic':
  full=band(k,15,19,lambda g:notch(g,Z(5.07),NX(9.65)),lambda g,f:cut(g,Z(5.17)))
  view(n,full,(-.356,.278,1),1.327,2150)
 if n=='cut_bay':
  full=band(k,22,24,lambda g:notch(g,NZ(-4.64),X(-6.39)),lambda g,f:cut(g,NZ(-4.72)))
  view(n,full,(.492,.472,-1),1.577,2350)
 if n=='look_bay_pool':
  h=106.8
  deck=(np.abs(vtx(a)[:,:,1]-h).max(axis=1)<.001)&(a[:,9]==rgb("dcd8c9"))
  vtx(a)[deck,:,1]+=.007
  view(n,cut(a,NY(99.85)),(-.423,1.2,-1),1.43,1670)
 if n=='cut_gate':
  full=band(k,19,20,lambda g:notch(g,X(.45),Z(-7.74)),lambda g,f:cut(g,X(5.05)))
  view(n,full,(1,.492,.146),1.545,2460,margin=.05)
 if n=='cut_marine':
  view(n,indoor(k,2,1.59),(-.376,1.38,1),1.193,2110,ground=-.51)
 if n=='cut_moon':
  b=indoor(k,4,1.43);b[b[:,9]==rgb("529697"),10]=4
  view(n,b,(.439,.876,-1),1.392,2220,ground=-.51)
for n in ['cut_'+k for k in order]+['look_exchange_crown','look_bay_pool']:
 if tag(n,'cuts'):interior(n)

"""Special interior overlay. Metric coordinates from the constructed rooms."""
from geo import *
dt=read('details')
def bayboundary(i):
 if i==0:return rectpoly(594,213,50,25)
 if i==1:return [(594,213),(644,213),(644,232),(626,232),(626,233),(643,233),(643,249),(613,249),(613,233),(621,233),(621,232),(594,232)]
 if i>=5:return C['bayOff'][i-5]
 return C['bay']
def marks(p,x,y,w,h,dims,loc,features):
 i=p['level'];r0=bayboundary(i);a=extent(r0);gx=p['x0'];gz=p['y0']
 if loc:a=(loc[0]+gx,loc[1]+gz,loc[2]+gx,loc[3]+gz)
 sd=25 if dims else 12
 xy,r,view=axis_map(x+sd,y+sd,w-sd*2,h-sd*2,a)
 P.rect(x,y,w,h,'#E5EDE6');P.clip(x,y,w,h)
 for j in range(575,670,5):P.line(*xy(j,188),*xy(j,259),'#D3E2DD',.38)
 for j in range(193,252,5):P.line(*xy(570,j),*xy(670,j),'#D3E2DD',.38)
 q=[xy(*t)for t in r0]
 P.path(q,'#FFFCF2','#244D51',1.4)
 def band(x1,z1,w,d,c,ln=None,lw=.45):P.rect(*xy(x1,z1),w*r,d*r,c,ln,lw)
 def seg(a,b,c=green,wt=.8,dash=None):P.line(*xy(*a),*xy(*b),c,wt,dash)
 def disc(a,b,r0,c,ln=None,lw=.45):P.dot(*xy(a,b),r*r0,c,ln,lw)
 if i==1:
  band(613.08,233.13,29.8,15.78,'#9FAEAE');band(621.47,230.2,4.06,7.8,'#78AC9F')
  for j in range(9):band(622.13,238.23+.69*j,2.74,.34,pearl)
  for side in [-1,1]:
   seg((613,241+side*3),(643,241+side*3),white,.73)
   for ix in range(11):
    if side<0 and ix==4:continue
    X=613+ix*3;seg((X,241+side*3),(X,241+side*8),pearl,.69)
    if ix<10 and not (side<0 and ix==3):band(X+.67,241+side*7-.08,1.65,.16,gold)
  for X in [621.25,625.75]:band(X-.18,233.14,.36,3.32,green)
  P.poly([xy(613,233),xy(621,233),xy(621,232)],ink,1.05)
  P.poly([xy(643,233),xy(626,233),xy(626,232)],ink,1.05)
 if 2<=i<=4:
  for store in C['bayShops'][i-2]:
   tx,tz=store['x'],store['z'];cl='#%06x'%store['style'][2]
   band(tx-4.42,tz-3.4,8.84,6.8,mix(cl,pearl,.84),mix(cl,white,.4),.54)
  cx=dt['tree']['x']
  if i==2:
   disc(cx,221,5.16,'#E7CE9C','#926D43',.8);disc(cx,221,3.1,'#A0BE88',green,.6)
   for qi in range(13):disc(cx+math.cos(qi*.483)*1.92,221+math.sin(qi*.483)*1.92,1.04,'#6D9D73')
   disc(cx,221,1.74,'#397F65')
  else:
   P.ellipse(*xy(cx,221),9.3*r,5.35*r,'#C8DBD6',green,.82)
   P.ellipse(*xy(cx,221),8.87*r,4.9*r,None,pearl,.62)
   disc(cx,221,3.1,'#AAC49A')
  for side in [-1,1]:
   tx=cx+side*12.18
   band(tx-1.25,217,2.5,8,'#568883',green)
   for j in range(20):seg((tx-1.25,217+j*.4),(tx+1.25,217+j*.4),pearl,.37)
   seg((tx,217.18),(tx,224.9),green,.7)
  if i==2:
   for z,sign in [(202.18,1),(239.81,-1)]:
    P.path([xy(cx-1.0,z),xy(cx+1,z),xy(cx,z+sign*1.38)],accent)
 if i==0:
  band(632.95,221.1,3.1,7,'#B97E48',ink,.65)
  for j in range(22):seg((632.95,221.1+j*7/22),(636,221.1+j*7/22),pearl,.51)
  seg((634.5,221.2),(634.5,228.05),ink,.8)
 if i>=5:
  P.poly([xy(597,224.2),xy(642,224.2)],green,1.2)
  if i==6:
   band(617.77,223.99,3.36,.45,'#FCF6D8')
   P.path([xy(618.7,223.87),xy(620.15,223.87),xy(619.45,222.83)],accent)
 for rr in p['rooms']:
  if loc:continue
  tx=rr['x']+gx;tz=rr['y']+gz
  disc(tx+rr['w']/2,tz+rr['h']/2,1.37,'#F7D2A9')
 parked={(a,z):col for a,z,_,col in dt['parked']}
 def fixture(v):
  if v['low']>1.95 or v['high']<.09:return
  tx,tz=v['x'],v['z'];u,d=v['w'],v['d'];th=v['yaw']
  iscar=(tx,tz)in parked
  if i in [2,3,4]and abs(tx-dt['tree']['x'])<14 and 216.9<tz<225.1 and (abs(abs(tx-dt['tree']['x'])-12.18)<1.48 or v['sector']=='parapet'):return
  if v['sector']=='parapet' or min(u,d)<.07 and max(u,d)<.8:return
  if i==2 and hypot(tx-dt['tree']['x'],tz-221)<5.2:return
  if iscar:
   c=parked[(tx,tz)]
   band(tx-u/2,tz-d/2,u,d,c,ink,.54)
   band(tx-u*.406,tz-d*.29,u*.812,d*.566,'#5C7479',ink,.34)
   band(tx-u*.29,tz-d*.17,u*.58,d*.34,mix(c,paper,.29))
   return
  shelf=v['sector']=='fragments,level,x,z';wally=v['high']>1.9 or v['sector']=='x,z,w,yaw'
  cl=('#BD854B' if not i else '#7D9BA7') if shelf else '#386469' if wally else '#98BAB0' if v['high']<.79 else '#D8B486'
  if v['round']:disc(tx,tz,u/2,cl,ink,.27);return
  sn=sin(th);cs=cos(th)
  def at(a,b):return xy(tx+cs*a+sn*b,tz-sn*a+cs*b)
  pts=[at(a,b)for a,b in rectpoly(-u/2,-d/2,u,d)]
  P.path(pts,cl,'#344C50',.29)
  if shelf:
   for j in [-1,0,1]:P.line(*at(j*u/4,-d/2),*at(j*u/4,d/2),paper,.48)
  if u>2 and d>.71 and not shelf:P.line(*at(-u*.44,0),*at(u*.44,0),pearl,.47)
 for v in dt['levels'][i]['parts']:fixture(v)
 if 2<=i<=4:
  for s in p.get('shopDevices',[]):disc(gx+s['cx'],gz+s['cy'],.35,accent,pearl,.53)
 for o in p['objs']:
  if loc:continue
  if o['kind']in ('stairs','elevator'):continue
  band(o['x']+.05,o['y']+.05,o['w']-.1,o['h']-.1,'#ADCCBC'if o['kind']=='chair' else '#E1C591',ink,.41)
 P.path(q,None,ink,1)
 return xy,r,(lambda u,v:xy(u+gx,v+gz)),(a[0]-gx,a[1]-gz,a[2]-gx,a[3]-gz)
def westcover(p,xy,r,wxy):
 i=p['level']
 def seg(a,b,c=green,wt=.8,dash=None):P.line(*wxy(*a),*wxy(*b),c,wt,dash)
 if i<4:
  if i==0:
   P.rect(*wxy(202,82),3*r,2*r,None,'#B2874A',.93)
   seg((202,82),(205,84),'#B2874A',.62,[3,2]);seg((205,82),(202,84),'#B2874A',.62,[3,2])
   seg((203,80),(204,80),gold,3.7);seg((203.5,80.1),(203.5,81.65),accent,1)
   P.path([wxy(203.34,81.33),wxy(203.66,81.33),wxy(203.5,81.69)],accent)
  else:
   P.rect(*wxy(202,82),3*r,2*r,'#BEDAD4',green,.89)
   seg((202,82),(205,84),pearl,.69);seg((205,82),(202,84),pearl,.69)
 if i==3:
  a=dt['west']['greenNorth'];b=dt['west']['greenWest']
  seg((a['x0'],a['z']),(a['x1'],a['z']),rc['G'],2.5);seg((b['x'],b['z0']),(b['x'],b['z1']),rc['G'],2.7)
  P.txt('G02',*wxy(234.48,91.13),10.6,rc['G'],'demi','center')
  for o in p['rec']['waiting']:P.rect(*wxy(o['x']-.4,o['z']-.22),.8*r,.44*r,rc['G'])
 if i==4:
  a=dt['west']['redNorth'];seg((a['x0'],a['z']),(a['x1'],a['z']),rc['R'],2.5)
  P.txt('R02',*wxy(221.5,102.9),10.4,rc['R'],'demi','center')
 if i==5:
  for x,z,s,c in [(223.71,90.86,1.14,'#BB783F')]:
   P.dot(*wxy(x,z),s*r,c,ink,.73)
   for j in range(16):
    az=j*pi/8;seg((x+s*.78*cos(az),z+s*.78*sin(az)),(x+1.05*s*cos(az),z+1.05*s*sin(az)),ink,.96)
   P.dot(*wxy(x,z),.29*s*r,pearl,ink,.49)

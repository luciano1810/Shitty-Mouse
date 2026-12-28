"""老城、中央线海峡段和新湾城地下道路的专图。"""
from folio import *
def viaduct(x,y,w,h):
 line0=rail[0];pts=[p for p in line0['pts'] if 12<=p[0]<=142 and p[3]<238]
 left=x+21;right=x+w-20
 ground=y+h*.591;g=(right-left)/130
 xx=lambda v:left+(v-12)*g
 yy=lambda t:ground-t*g
 P.rect(x,y,w,h,'#DCEAE7');P.clip(x,y,w,h)
 P.rect(x,ground,w,h,'#D9DFCE')
 # Horizontal distances run east from the bend below the blocks.
 for u,v,a in [(17,10,6),(29,6,6.6),(87,6,6),(96,6.6,7.5),(119,15,13),(137,11,10.5)]:
  p=xx(u);q=yy(a);b=v*g
  P.rect(p,q,b,g*a,'#C5D6C9',muted,.62)
  P.line(p-2,q,p+b+2,q,muted,1.35)
  for k in range(int(a/3)):
   for j in range(int(v/3)):
    P.rect(p+3.5+g*3*j,q+g*3*k+2.8,g*1.46,g*1.43,'#8EAFA6')
 for q in [45.8,51,77,80,108,113]:
  p=xx(q)
  P.line(p,ground,p,yy(3),green,.9)
  P.ellipse(p,yy(3),4.3,6.5,'#7AA87D','#507366',.58)
 P.line(x,ground,x+w,ground,ink,1.4)
 data=[(xx(p[0]),yy(p[2]))for p in pts]
 cut=[(a,b)for a,b in data if b>ground]
 P.path([(a,max(ground,b-12))for a,b in cut]+list(reversed(cut)),pearl)
 P.line(cut[0][0],cut[0][1]-12,xx(46),ground,ink,.92)
 for k in (78,92,106,120,134):
  z=min(pts,key=lambda p:abs(p[0]-k))[2]
  P.rect(xx(k)-1.85,yy(z),3.7,g*z,'#527C79')
  P.rect(xx(k)-4,yy(z),8,2.8,ink)
 P.poly(data,deep,4.3);P.poly(data,rc['R'],2.15)
 for v,z in [(39.55,0),(97.3,0)]:
  u=xx(v);P.rect(u-6,ground-2,12,3.4,bronze)
 def tag(t,v,z,gap,shift=0):
  u=xx(v);q=yy(z)
  P.line(u,q,u+shift,q+gap,ink,.69);P.dot(u,q,2.24,green,white,.6)
  P.label(t,u+shift,q+gap,ink,pearl,10.55)
 tag('石梯街',39.55,0,-79,-4)
 tag('列车驶出隧道',48,-4.32,54,12)
 tag('花市巷东口',97.3,0,48)
 tag('往西关站',124,14,-49)
 P.txt('海角站方向',x+16,y+h-22,11,green,'bold')
 P.line(x+w-89,y+h-26,x+w-68,y+h-26,rc['R'],2.45);P.txt('海湾线',x+w-58,y+h-22,11,green,'bold')
 P.restore()
def bluewater(x,y,w,h):
 # North at top. The route follows the centreline, including the turn south of Mirror Lake.
 xy,r=base(x,y,w,h,(539,368,1176,932),style='simple',scale=False,track=False,road=True,buildings=False)
 P.clip(x,y,w,h)
 for line0 in rail:
  code=line0['code']
  if code=='A':continue
  pts=[xy(*q[:2])for q in line0['pts']]
  if code!='B':P.poly(pts,mix(rc[code],paper,.33),1.73)
  else:
   P.poly(pts,pearl,5.3);P.poly(pts,rc[code],3.38)
 for code,dx,dy in [('mirror',-33,-25),('bay',33,-15),('tide',42,0),('cape',43,0)]:
  u,v=xy(*position(code));P.line(u,v,u+dx,v+dy,ink,.61)
  P.dot(u,v,4.6,paper,rc['B'],2.31)
  P.label(hubs[code]['name'],u+dx,v+dy,ink,pearl,10.91)
 for loc,name in [((550,548),'主城'),((583,798),'清岬岛'),((776,425),'镜湖')]:
  P.txt(name,*xy(*loc),11.84 if name!='镜湖' else 9.74,green,'bold','center',tracking=1.25)
 P.txt('海    峡',*xy(798,675),12.55,forest,'display','center',tracking=3)
 P.north(x+w-21,y+26)
 P.rect(x+9,y+h-42,125,32,pearl)
 P.line(x+19,y+h-26,x+42,y+h-26,rc['B'],3.21)
 P.txt('中央线过海段',x+52,y+h-22,11,ink,'bold')
 P.restore()
# 同一地点、同一比例，左为首层步行路线，右为地下通车路线。
square=read('bayplaza')
def plaza_axes(x,y,w,h):
 xy,r,view=axis_map(x+13,y+14,w-26,h-28,(544,138,682,271))
 def callout(t,p,dx,dy):
  a,b=xy(*p)
  P.line(a,b,a+dx,b+dy,ink,.68);P.dot(a,b,1.95,ink,pearl,.7)
  P.label(t,a+dx,b+dy,ink,pearl,10.85)
 return xy,r,view,callout
def plaza_key(x,y,w,h,r):
 P.north(x+w-20,y+26)
 P.rect(x+9,y+h-32,20*r+23,25,pearl)
 P.rule(x+20,y+h-12,20*r,'20 m')
def plaza(x,y,w,h):
 xy,r,view,callout=plaza_axes(x,y,w,h)
 pts=lambda seq:[xy(*q[:2])for q in seq]
 P.clip(x,y,w,h)
 P.rect(x,y,w,h,'#ECEFE5')
 for d in D['roads']:
  if d.get('elevated')or d['name']in ['光华路','金融街'] or not hit(view,d['_bbox']):continue
  P.poly(pts(d['_xy']),pearl,d['width']*r)
 for b,t in footprints:
  if b.get('design')!='newBay' and hit(b['_bbox'],view):P.path(pts(t),'#D2D7CB','#C8CFC5',.52)
 for a,b,u,v in square['portals']:
  P.rect(*xy(a,b),(u-a)*r,(v-b)*r,'#8AADA9',muted,.68)
  P.line(*xy(a if u-a>v-b else mid(a,u),mid(b,v) if u-a>v-b else b),*xy(u if u-a>v-b else mid(a,u),mid(b,v) if u-a>v-b else v),pearl,.62,[2.8,2.8])
 P.path(pts(square['pavingRim']),'#F2DDB9','#AF895C',.69)
 for route in square['walks']:
  P.poly(pts(route),pearl,1.44*r)
 P.path(pts(C['bay']),'#B7D6CE',forest,.89)
 for cx,z,wide,d in square['entrances']:
  P.line(*xy(cx-wide/2,z),*xy(cx+wide/2,z),pearl,2.65)
  P.line(*xy(cx-wide/2+1.7,z),*xy(cx+wide/2-1.7,z),forest,1.42)
  for j in [-1,1]:P.dot(*xy(cx+j*(wide/2-.8),z),1.37*r,forest)
 t=square['tree'];u,v=xy(t['x'],t['z'])
 P.dot(u,v,t['seat']*r,pearl,forest,.56)
 P.dot(u,v,t['soil']*r,'#497D52')
 P.txt('新湾城',u+42,v+4,11.8,ink,'bold','center')
 for j,(u,v,t)in enumerate(square['gardens']['north']):
  P.dot(*xy(u,v),t*r,'#E4BD82',bronze,.62)
  P.dot(*xy(u,v),(t-.44)*r,['#407852','#6D8C46'][j%2],pearl,.52)
 for j,(u,v,L,theta)in enumerate(square['gardens']['beds']):
  a,b=L/2*cos(theta),-L/2*sin(theta)
  P.line(*xy(u-a,v-b),*xy(u+a,v+b),'#B28B4E',r*1.6)
  P.line(*xy(u-a,v-b),*xy(u+a,v+b),'#4A7757',r*1.09)
 # 在东巷口转向街边，不沿树池外侧的横向支路北行。
 walk=square['walks'][3][:0:-1]+square['walks'][14][1:]
 P.poly(pts(walk),pearl,3.7)
 P.poly(pts(walk),accent,1.74,[3.4,2.12])
 P.dot(*xy(*walk[0]),2.38,accent)
 for n,a,b in B['stops']:
  if n=='新湾城东':P.dot(*xy(a,b),3.5,accent,pearl,.85)
 P.restore()
 for a in [('环形树池',(592.2,194.1),-66,-53),('北门',(619.47,203),5,-73),('南门',(619.47,239),22,47),('新湾城东站',(673.975,198),16,-46),('光华路',(607.3,147),-58,0),('金融街',(554,216.5),-27,52)]:
  callout(*a)
 plaza_key(x,y,w,h,r)
def baysub(x,y,w,h):
 P.rect(x,y,w,h,'#E3EDE6')
 xy,r,view,callout=plaza_axes(x,y,w,h)
 P.path([xy(*pt)for pt in C['bay']],None,'#86A9A1',.8,True,[3.2,2.7])
 for a,b,c,d in [(594,213,50,19),(621,232,5,1.09),(613,233,30,16)]:
  P.rect(*xy(a,b),c*r,d*r,'#DAC4A0',bronze,.77)
 for route in square['routes'].values():P.poly([xy(*p[:2])for p in route],ink,6.1*r)
 for code,route in square['routes'].items():
  v=[xy(*p[:2])for p in route]
  carpark=code=='bay-park'
  P.poly(v,bronze if carpark else forest,4.65*r)
  if not carpark:
   P.poly(v[:2],'#7BA4A2',4.65*r);P.poly(v[-2:],'#7BA4A2',4.65*r)
   P.poly(v,pearl,.72,[3,3])
 P.dot(*xy(587,198),4.15,bronze,pearl,1)
 P.label('湾巷书市',*xy(619,222),ink,'#DAC4A0',10.8)
 for a in [('金融街',(628,198),33,-37),('光华路',(587,216),-80,-37),('地下车库',(638,241),79,1),('地下路口',(587,198),-62,-67),('南坡道',(609.3,259),-79,0)]:
  callout(*a)
 plaza_key(x,y,w,h,r)

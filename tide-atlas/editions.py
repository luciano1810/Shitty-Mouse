"""建筑细部与线路纵断面。"""
from folio import *
def clockface(x,y,w,h):
 fg='#F1D196';pine='#0E4943';u=x+w/2;v=y+h/2;r=h/8
 P.rect(x,y,w,h,deep)
 for s in (-1,1):
  for j in range(8):
   z=u+s*(r*3.82+7*j)
   P.line(z,y+13,z,y+h-13,'#2C5855',1.5)
 def polar(i,k):return (u+r*k*sin(i*pi/30),v-r*k*cos(i*pi/30))
 for z,c in [(3.627,'#8A5134'),(3.487,'#C09453'),(3.35,'#A97940')]:
  P.path([polar(3.75+7.5*i,z)for i in range(8)],c,fg,.64)
 for z,c in [(3.18,pine),(3.045,'#C69953'),(2.88,'#FFEAC0')]:P.dot(u,v,z*r,c)
 for i in range(60):
  d=.098 if i%5 else .2295
  P.line(*polar(i,2.56-d),*polar(i,2.56+d),brass if i%5 else pine,r*(.036 if i%5 else .141))
 for i,l,b in [(50+10/12,1.65,.194),(10,2.205,.122)]:
  P.line(*polar(i,-.372),*polar(i,l),ink,r*b)
  a,t=polar(i,l);q=b*r*1.14
  P.path([(a-q,t),(a,t-q),(a+q,t),(a,t+q)],pine)
 P.dot(u,v,r*.223,brass);P.dot(u,v,r*.09,fg)
def roofplan(x,y,w,h):
 P.rect(x,y,w,h,pale)
 cx=x+w/2;cy=y+h*.435;unit=-min(w/62,(h-46)/32)
 def plane(s,u,v):
  t=sin(u*pi/2);q=v*2-1
  half=(14.9 if s<0 else 14.45)*math.sqrt(max(0,1-t**2.75))
  seam=6.42+1.76*q*q+1.07*s*q+.55*sin(pi*q+.35*s)
  a=s*(seam*(1-t)+(25.65 if s<0 else 24.8)*t+1.1*q*t*(1-t**6))
  b=(-.58 if s<0 else .35)+q*half-1.08*t+.86*s*sin(pi*t)
  return a,b
 def flat(a,b):
  z=1.42*math.exp(-1.65*((a/26)**2+(b/15.55)**2))-.46
  return cx+unit*(a*cos(z)-26/15.55*b*sin(z)),cy+unit*(a*15.55/26*sin(z)+b*cos(z))
 def panel(f,a,b,c,d,fill,edge=None,width=.48,n=6):
  p=[(a,b),(c,b),(c,d),(a,d),(a,b)]
  P.path([f(u+(uu-u)*j/n,v+(vv-v)*j/n)for (u,v),(uu,vv) in zip(p,p[1:])for j in range(n)],fill,edge,width)
 def glass(u,v):return flat(*[a*(1-u)+b*u for a,b in zip(plane(-1,0,v),plane(1,0,v))])
 panel(glass,0,0,1,1,'#9ECECD',muted,1,36)
 for i in range(8):
  for j in range(14):
   panel(glass,i/8,j/14,(i+1)/8,(j+1)/14,['#8CBDBD','#ADD4D0','#ABD5D6'][(i+j//4)%3],pearl,.62,3)
 for s in (-1,1):
  guy=lambda u,v:flat(*plane(s,u,v))
  panel(guy,0,0,1,1,'#D2DAD6',soft,.88,60)
  panel(guy,.038,.044,.796,.956,'#68846F',paper,.52,22)
  for i in range(6):
   for j in range(8):
    if 0<i<4 and 2<=j<=5:continue
    a=.04+i*.126;b=.048+j*.113
    panel(guy,a,b,a+.122,b+.109,['#8EAB78','#799368','#AABB80','#9AAE66','#7AA070'][(i*3+j*7+(i^j))%5])
  panel(guy,.536,.05,.574,.948,'#D9CEA6',None,.6,32)
  for i,n in enumerate([5,7,5]):
   for j in range(n):
    a=.136+.127*i;b=.5+.084*(j-n/2)
    panel(guy,a,b,a+.122,b+.08,'#2D5369',pearl,.47,4)
    for u in [.25,.5,.75]:P.line(*guy(a+.122*u,b),*guy(a+.122*u,b+.08),'#7BA2B2',.3)
    for v in [.33,.66]:P.line(*guy(a,b+.08*v),*guy(a+.122,b+.08*v),'#7BA2B2',.28)
 P.path([(x+24,y+34),(x+28,y+17),(x+32,y+34),(x+28,y+31)],ink)
 P.txt('北',x+28,y+49,9.6,ink,'sans','center')
 for j,(lab,c)in enumerate([('玻璃采光顶','#8DC5C8'),('光伏板','#2D5369'),('屋顶绿化','#87A668')]):
  a=x+42+122*j;P.rect(a,y+h-28,16,9,c);P.txt(lab,a+24,y+h-19,11.15,ink)
def arcglass(x,y,w,h):
 P.rect(x,y,w,h,'#E4ECE8')
 cx=x+w*.5;cy=y-116
 def pt(a,r):
  th=(a-49.5)*pi/180
  return cx+sin(th)*r*41,cy+cos(th)*r*41
 def strip(a,b,s,t,c,edge=None,lw=1):
  P.path([pt(a+(b-a)*i/44,r)for r,jj in [(s,range(45)),(t,range(44,-1,-1))]for i in jj],c,edge,lw)
 strip(20,79,4.36,8.7,'#DCD0B3',brass,.9)
 for j in range(5):
  a=27+9*j
  strip(a,a+9,6,8.45,['#599EA4','#77B7B4','#98C6B7','#77B7B4','#599EA4'][j],pearl,1.45)
  for t in [.2,.8]:P.line(*pt(a+9*t,6.12),*pt(a+9*t,8.34),'#BEE0D9',.63)
 for a,b,r in [(27,72,8.48),(27,45,5.98),(54,72,5.98)]:
  P.poly([pt(a+(b-a)*j/42,r)for j in range(43)],ink,2.75)
  P.poly([pt(a+(b-a)*j/42,r)for j in range(43)],gold,1.23)
 for i in range(6):
  for r in [6,8.45]:P.dot(*pt(27+9*i,r),2.22,brass)
 P.txt('观景廊',cx,y+38,12.6,ink,'bold','center',tracking=2)
 P.line(cx,y+53,cx,y+104,bronze,1.6)
 P.path([(cx-4,y+98),(cx+4,y+98),(cx,y+108)],bronze)
 P.txt('2.45 m',cx,y+190,11.8,deep,'demi','center')
 P.txt('东南   ·   朝向海湾',cx,y+h-25,12.2,muted,'sans','center',tracking=1.1)
def dome(x,y,w,h):
 P.rect(x,y,w,h,'#E5EEED')
 u=x+w/2;v=y+h-43;r=11.1
 def pt(a,b):return u+a*r,v-b*r
 P.line(x+24,v,x+w-24,v,soft,.8)
 P.ellipse(u,v,9.2*r,4.25,'#C7D5D1')
 P.rect(*pt(-7.6,12.6),15.2*r,12.6*r,'#E3E5DB',soft,.83)
 for j in range(25):
  a=j/25
  P.rect(*pt(-7.6+15.2*a,12.54),15.2*r/25+.18,12.54*r,mix('#FCFAF1','#A8BABB',a*a))
 for i in range(-3,4):
  b=7.57*sin(i*pi/8)
  P.line(*pt(b,2.15),*pt(b,9.75),'#819A9A',2.54);P.line(*pt(b-.071,2.15),*pt(b-.071,9.75),white,1.1)
 for j in range(125):
  a=pi*j/125;b=pi*(j+1.15)/125
  f=lambda t,d:pt(7.595*cos(t),12.53+d*6.735*sin(t))
  P.path([f(a,0),f(a,1),f(b,1),f(b,0)],mix('#9EB5B8','#FEFEF7',.97-.87*((1+cos(a))/2)**2.7))
 P.poly([pt(7.595*cos(pi*i/80),12.53+6.735*sin(pi*i/80))for i in range(81)],soft,.7)
 for b,t,c in [(.49,.98,muted),(2.1,.21,indigo),(10.7,1.2,'#38678C'),(12.38,.28,'#889FA7'),(19.35,.42,muted)]:
  k=7.7 if b<19 else 1.15
  P.rect(*pt(-k,b+t*.5),2*k*r,t*r,c)
 P.line(*pt(0,19.56),*pt(0,20.46),accent,2)
 P.rect(*pt(-1.93,7.68),3.86*r,1.7*r,indigo)
 P.txt('01',u,v-6.59*r,10.2,pearl,'demi','center')
 for j,(a,b,t)in enumerate([(5.35,17.3,'白色穹顶'),(7.7,10.7,'蓝色环带'),(7.0,4,'筒身竖肋')]):
  s=1 if j!=1 else -1
  aa,bb=pt(a*s,b);P.line(aa,bb,u+s*106,bb,green,.84);P.dot(aa,bb,2.3,green)
  P.txt(t,u+s*113,bb+4,11.4,ink,'sans','left'if s>0 else 'right')
 P.txt('白帆岛东岸    /    一号机组南立面',u,v+26,10.6,soft,'sans','center',tracking=1)

def seats(x,y,w,h):
 P.rect(x,y,w,h,'#F0EADC')
 rows=F['musicHall'][1:3]
 U=31.5;v=y+h-73;xx=x+106
 def local(z,f):return xx+(z-400.86)*U,v-f*U
 def seat(a,b,top=False):
  P.rect(a-2.2,b-13.1,4.4,13.1,ink);P.rect(a-6.8,b-1.75,13.6,1.75,muted)
  P.path([(a+5,b-12),(a+7,b-29),(a+10.1,b-29),(a+9.2,b-12)],'#81342C')
  P.rect(a-8.2,b-15.15,16.6,3.7,'#B24C39')
  P.line(a+1.45,b-13.45,a+1.45,b-19.4,ink,1.25)
  P.line(a-5,b-19.4,a+6,b-19.4,brass,1.8)
 P.txt('三楼包厢',x+18,y+36,11.65,ink,'bold')
 P.txt('二楼池座',x+18,y+162,11.65,ink,'bold')
 base=rows[0]['floorY']
 for j,f in enumerate(rows):
  data=sorted(set((t['z'],t['rise']+f['floorY']-base)for t in f['musicSeats']))
  for k,(z,b)in enumerate(data):
   a,t=local(z,b);d=U*(.58 if j==0 else .36)
   P.rect(a-d,t,2*d+.18,(v+13-t if j==0 else 9),'#CCB08E')
   P.line(a-d,t,a+d,t,'#886348',1.35)
   if j and k%4==0:P.line(a-d,t,a-d,t-34,muted,2.3)
   seat(a,t,j)
   if not j:P.txt('%02d'%(k+1),a,v+32,10.6,soft,'med','center')
   if j and k%4==3:
    a0=local(data[k-3][0],b)[0]-d
    P.line(a0,t-6,a+d,t-6,brass,1.18);P.line(a+d,t,a+d,t-34,muted,2.3)
    P.line(a0,t+9,a+d,t+9,muted,.65)
    P.txt('四席',(a0+a+d)/2,t-43,10.65,bronze,'sans','center')
 P.line(x+27,v-21,x+67,v-21,accent,1.24)
 P.path([(x+18,v-21),(x+28,v-25),(x+28,v-17)],accent)
 P.txt('舞台',x+24,v,11.2,bronze)
 P.txt('池座与一侧包厢的纵剖面',x+w/2,y+h-17,11,muted,'sans','center')
def railprofile(x,y,w,h):
 P.rect(x,y,w,h,'#EAF0EA')
 r=rail[0];pts=r['pts'];last=pts[-1][3];u=x+32;v=y+142
 def xy(s,a):return u+s/last*(w-64),v-3.23*a
 for a in [-10,0,10,20]:
  P.line(*xy(0,a),*xy(last,a),line,.63,[2,3])
 P.rect(u,v,w-64,48,'#E7DDC6')
 for i in (0,2):
  b=D['bridges'][i]
  def near(s):
   a=b['x']+s*b['dx'];z=b['z']+s*b['dz']
   return min(pts,key=lambda t:(t[0]-a)**2+(t[1]-z)**2)[3]
  l,j=sorted(xy(near(a),0)[0]for a in (b['start'],b['end']))
  P.rect(l,v,j-l,48,'#B7D8D7');P.line(l,v,j,v,green,.91)
  P.line((l+j)/2,v+34,(l+j)/2,v+61,green,.65)
  P.txt(b['name'],(l+j)/2,v+78,10.5,green,'sans','center')
 P.txt('主城',x+148,v+30,12,muted,'sans','center',tracking=2)
 P.txt('白帆岛',x+352,v+30,11.3,muted,'sans','center',tracking=1)
 path=[xy(p[3],p[2])for p in pts]
 P.poly(path,pearl,5.45);P.poly(path,rc['R'],2.97)
 for i,t in enumerate(r['stops']):
  a,b=xy(t['s'],t['y']);cy=y+48-(i%2)*16
  P.line(a,cy+8,a,b,muted,.55)
  P.dot(a,b,4.4,white,rc['R'],2.1)
  P.txt(t['code'],a,cy,10.45,ink,'demi','center')
 P.txt('海角站在地下',x+36,y+220,11.4,ink)
def supports(i,b):
 a,z=b['start'],b['end'];L=b['length'];n=math.ceil((z-a)/17)
 t=[[.355,.645],[.238,.762],[]][i]
 q=[(a+(z-a)*j/n)/L for j in range(n+1)]
 return sorted([k for k in q if not t or (not(t[0]<k<t[1]) and min(abs(k-j)*L for j in t)>=6)]+t)
def bridgeplate(i):
 def view(x,y,w,h):
  b=D['bridges'][i];H=b['half']
  P.rect(x,y,w,h,'#E5EFEB');P.clip(x,y,w,h)
  a,b2=(-H-.55,11.43)
  q=[5.28,3.42,7.1][i];offset=[5.3,0,0][i];z0=[157,142,128][i];deepth=[5.18,5.08,6.4][i]
  def pt(s,d,e):return x+275+q*(s+offset)-d*2.58,y+z0-.138*s*q+3.05*d-e*deepth
  def stroke(a,b,c,t):P.line(*pt(*a),*pt(*b),c,t)
  def bar(a,b,c,t):
   stroke(a,b,ink,t+.87);stroke(a,b,c,t)
  def patch(pts,c,co=None,l=.5):P.path([pt(*p)for p in pts],c,co,l)
  ends=[(-45,35),(-67,67),(-31,31)][i];L,R=ends
  for j in range(45):
   xx=x+(83*j+7)%530;v=y+185+(37*j%93)
   P.line(xx,v,xx+10+j%27,v-(10+j%27)*.138,'#B3CFCA',.7)
  gap=(b['end']-b['start'])/math.ceil((b['end']-b['start'])/17)
  staff=[[0],[-.262*b['length'],.262*b['length']],[-gap,0,gap]][i]
  color=[green,accent,indigo][i]
  for s in staff:
   for d in (a,b2):
    k,l=pt(s,d,-11.45);P.ellipse(k,l,13,2.8,'#B0CBC7')
    bar((s,d,-11.45),(s,d,-.7),'#B1BCB5',9 if i<2 else 6.5)
    bar((s,d,-11.1),(s,d,-11.8),muted,13 if i<2 else 10)
   bar((s,a,-5.4),(s,b2,-5.4),muted,4.55)
  def skin(d,f,t,c,e,dep):
   patch([(L,d,e),(R,d,e),(R,f,e),(L,f,e)],c,muted,.55)
   patch([(L,f,e),(R,f,e),(R,f,e-dep),(L,f,e-dep)],t,ink,.44)
   patch([(L,d,e),(L,f,e),(L,f,e-dep),(L,d,e-dep)],t,muted,.5)
  def super(d):
   if i==0:
    k=1 if d<0 else -1
    for side,ex in [(-1,42),(1,29.75)]:
     for j in range(1,10):
      v=14.3+8.5*j/9
      stroke((0,d+k*2.2*(v-11.3)/12,v),(side*ex*j/9,d,-.22),'#698F90',.92)
    bar((0,d,-.3),(0,d,11.3),'#E3E4D6',5.7)
    bar((0,d,11.3),(0,d+2.2*k,23.3),'#F4EFDA',5.7)
   if i==1:
    for j in range(6,84,6):
     s,_,z=rib(j,d);stroke((s,d,z),(s,d,-.42),'#C25E41',1.04)
    curve=[pt(*rib(j,d))for j in range(85)]
    P.poly(curve,'#843D31',5.3);P.poly(curve,'#D65639',4.07)
   if i==2:
    for s in [L,-gap,0,gap]:
     e={L:-gap,-gap:0,0:gap,gap:R}[s]
     for d0 in [s,e]:bar((d0,d,-.92),((s+e)/2,d,-5.38),'#59799D',2.4)
  def rib(j,d):return (.524*b['length']*(j/84-.5),d,-.53+19.8*sin(pi*j/84))
  super(a)
  for j in [-4.65,0]:
   skin(-H,H,'#668383','#97ABAD',j,.76)
   skin(-H+1.22,H-1.22,muted,'#5B7072',j+.07,.16)
   for k in [-1,1]:
    stroke((L,k*(H-1.57),j+.11),(R,k*(H-1.57),j+.11),pearl,1.14)
   for r in range(L,R-2,4):stroke((r,0,j+.12),(r+2,0,j+.12),'#F1D99B',.8)
   stroke((L,H,j+.35),(R,H,j+.35),ink,1.11)
  skin(5.13,10.68,'#71878A','#E0DBCA',1.85,.68)
  for t in [5.84,7.21,8.67,10.04]:stroke((L,t,2.01),(R,t,2.01),deep,1.23)
  skin(b2-.4,b2+.4,ink,'#577D88',-.11,1.15)
  if i==0:
   bar((0,a+2.2,23.3),(0,b2-2.2,23.3),'#E7E0C3',5.65)
   for d in (a+2.2,b2-2.2):P.dot(*pt(0,d,23.92),1.86,accent)
  if i==1:
   for j in range(18,61,6):
    stroke(rib(j,a),rib(j,b2),'#C04D32',2.07)
    stroke(rib(j,a),rib(j+6,b2),'#C04D32',1.21)
  super(b2)
  P.restore()
  P.txt(['斜拉桥塔','双拱与吊杆','连续梁与斜撑'][i],x+18,y+27,14.1,color,'display',tracking=1)
  P.txt(['桥塔高出上层路面约 23 米','主拱跨度约 121 米','相邻桥墩间距约 16 米'][i],x+18,y+47,10.75,muted)
  P.txt('桥身局部',x+w-17,y+h-14,10.1,soft,'sans','right',tracking=1.3)
 return view

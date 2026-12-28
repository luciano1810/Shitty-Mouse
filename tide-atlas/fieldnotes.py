"""镜湖西岸。按实测轮廓制图。"""
from storeys import *
from skyline import series
arena=fb=C['arena']
J=read('jh');roof=read('canopy')
ball='镜湖足球场';concert='城市音乐厅';garage='镜湖足球场停车楼'
def sport(n):return 'sport_jinghu_'+n
def drawnflight(g,xy,col):
 a,b,c,d=g['ends'];P.path([xy(*t)for t in [a,b,c,d]],mix(pearl,col,.32),col,.7)
 def tween(a,b,t):return xy(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
 for i in range(2,g['steps'],2):P.line(*tween(a,d,i/g['steps']),*tween(b,c,i/g['steps']),col,.48)
def leaguepaths(xy,r,wxy):
 for g in arena['gates']:
  col='#'+g['tint'];drawnflight(g,wxy,col)
  pts=[wxy(*a)for a in g['lobby']];P.poly(pts,white,2.9);P.poly(pts,col,1.47)
  P.dot(*pts[-1],2.4,col,white,.6)
 for g in arena['expressFlights']:drawnflight(g,wxy,muted)
 for i,g in enumerate(arena['teamFlights']):
  tc='#'+arena['squads'][i]['shirt']
  drawnflight(g,wxy,tc)
  q=450.5 if i else 438.5;a,b=g['entry'];m=b+(.275 if i else -.275)
  route=[(589.5,442.55),(589.5,440.81),(595.05,440.81),(595.05,q),(594.68,m),(588.5,m),(a,m),(a,b)]
  P.poly([wxy(*t)for t in route],tc,1.5,[2,1.5])
def stands():
  mast('四座看台，十四个座区','四楼   观众席',ball)
  x=M;y=120;w=606;h=452;P.rect(x,y,w,h,deep)
  xy,r,_=axis_map(x,y,w,h,(-33.3,-24.2,33.3,24.2))
  ang=7.1*pi/180
  def local(x,z):return (x-609.5)*cos(ang)-(z-442.5)*sin(ang),(x-609.5)*sin(ang)+(z-442.5)*cos(ang)
  wxy=lambda x,z:xy(*local(x,z))
  P.path([wxy(*pt)for pt in arena['bowl']],'#E1E2D6','#B2C5B3',.94)
  P.path([xy(*pt)for pt in arena['field']],'#42775B','#214933',.9)
  for i in range(12):P.rect(*xy(-22+i*44/12,-12),r*44/12+.08,24*r,('#4A845D','#568D66')[i%2])
  P.rect(*xy(-22,-12),44*r,24*r,None,white,.85);P.line(*xy(0,-12),*xy(0,12),white,1.02)
  P.dot(*xy(0,0),3*r,None,white,.98);P.dot(*xy(0,0),1.3,white)
  for s in [-1,1]:
   P.dot(*xy(16*s,0),1.4,white)
   P.poly([xy((22-6*cos(pi*i/40))*s,(1.52 if i>=0 else -1.52)+6*sin(pi*i/40))for i in range(-20,21)],white,.87)
   P.rect(*xy(22*s-(1.02 if s<0 else 0),-1.53),1.02*r,r*3.06,None,pearl,1.2)
  for g in arena['gates']+arena['teamFlights']:drawnflight(g,wxy,'#657979' if 'tint' not in g else '#'+g['tint'])
  for s in arena['sections']+C['aisles']:
   a,b=s['a'],s['b'];pt=lambda a,t:xy(a[0]+a[2]*t,a[1]+a[3]*t)
   pts=[pt(a,0),pt(b,0),pt(b,1),pt(a,1)]
   if 'id'not in s:
    P.path(pts,'#99A59E',ink,.44)
    for t in s['treads'][1:-1]:P.line(*pt(a,t),*pt(b,t),white,.55)
    continue
   col='#'+s['gate']['tint'];P.path(pts,mix(col,white,.82),col,.67)
   for row in s['chairs']:
    for q in row:P.dot(*xy(q['u'],q['v']),r*.218,col,white,.29)
   sx=1 if s['id'][0] in 'BC' else -1;sy=1 if s['id'][0]in 'CD'else -1
   dx,dz=[(4.46,21.2),(14.96,20.38),(27.16,17.23),(31.13,4.54)][int(s['id'][1])-1];xx,zz=xy(sx*dx,sy*dz)
   P.rect(xx-11,zz-7.25,22,14.5,col);P.txt(s['id'],xx,zz+3.6,10.4,pearl,'demi','center')
  for k,s,col in [(-6.4,'主队','#215C80'),(0,'参观','#9D6B21'),(6.4,'客队','#A34D33')]:
   P.label(s,*xy(-27.5,k),pearl,col,9.25)
  P.txt('西球门',x+4,y+h+24,11.5,soft,'bold')
  P.txt('东球门',x+w-4,y+h+24,11.5,soft,'bold','right')
  P.txt('南看台',x+w/2,y+h+24,11.5,soft,'bold','center')
  P.label('北看台',x+w/2,y+12,pearl,deep,10.6)
  P.txt('44 × 24 m',*xy(0,8.52),12.15,white,'demi','center',tracking=.93)
  P.txt('696',677,179,54.1,ink,'light')
  P.txt('席',779,179,18,green,'display')
  for j,g in enumerate(arena['gates']):
   sec=[s for s in arena['sections']if s['id'].startswith(g['code'])];sy=230+66*j
   n=sum(len(row)for s in sec for row in s['chairs'])
   P.line(676,sy-19,R,sy-19,line,.64)
   P.rect(676,sy-8,6,16,'#'+g['tint']);P.txt(g['name'],691,sy+4,13.96,ink,'bold')
   P.txt(str(n)+' 席',R,sy+4,13.5,green,'bold','right')
   P.txt('    '.join(s['id']+'  '+str(sum(map(len,s['chairs']))) for s in sec),691,sy+28,11.45,muted,'med')
  body('靠中线的是各区的第一组，靠转角的是第三组。东球门后还有两块看台，西球门后则是主队、客队和参观团进场的三扇门。',677,507,239,611,13.14,21.52)
  caption('每个圆点为一个座位。东西两端按球门方向标注，场地长轴略偏向东北。',M,620,590,10.55)
def roofpage():
  mast('东厅上方的天窗','屋顶与雨篷',ball)
  x=M;y=145;w=573;h=437
  P.rect(x,y,w,h,'#D8E7DF')
  xy,r,_=axis_map(x+7,y+9,w-14,h-18,(576,417,663,480))
  def q(p):return xy(*p[:2])
  def pl(pts,fill=None,edge=None,lw=.49):P.path([q(t)for t in pts],fill,edge,lw)
  def line1(pts,c=ink,lw=.7,dash=None):P.poly([q(t)for t in pts],c,lw,dash)
  def blend(p,t):return '#'+''.join('%02x'%round(p[i]*(1-t)+255*t)for i in range(3))
  def loca(u,v):a=roof['angle'];return 609.5+cos(a)*u+sin(a)*v,442.5+cos(a)*v-sin(a)*u
  pl([(a+1.08,b+1.38)for a,b in fb['outline']],'#AABFB5')
  pl(fb['outline'],'#DDD6C0',ink,.93);pl(fb['bowl'],'#4A7972','#D5D6C2')
  pl([loca(*t)for t in fb['field']],'#699764')
  for i in range(12):
   pl([loca(*t)for t in rectpoly(-22+i*44/12,-12,44/12,24)],['#4B825A','#568E62'][i%2])
  pl([loca(*t)for t in rectpoly(-22,-12,44,24)],None,pearl,.94)
  line1([loca(0,-12),loca(0,12)],white,.71)
  P.dot(*xy(609.5,442.5),3*r,None,pearl,.72);P.dot(*xy(609.5,442.5),1.1,pearl)
  for h1 in [-1,1]:
   pl([loca(*t) for t in rectpoly(22*h1-h1*5.9,-7.1,h1*5.9,14.2)],None,pearl,.72)
   pl([loca(*t)for t in rectpoly(22*h1,-1.52,h1*1.13,3.04)],None,pearl,.9)
  for s in fb['sections']:
   for row in s['chairs']:
    for t in row:P.dot(*xy(t['x'],t['z']),r*.187,'#'+s['gate']['tint'])
  trim='#A77840';bg='#2F645F';light='#FEFCEF';glass='#65A7AA'
  for runs,east in [(roof['rim']+roof['rim'][:1],False),(roof['eave'],True)]:
   for ii,(a,b)in enumerate(zip(runs,runs[1:])):
    A=a['rails'];B=b['rails']
    for j in range(len(A)-1):
     opening=(j in [4,5] and 13<=ii<37)if east else j==5
     if east and j in [4,5]and not opening:continue
     c=glass if opening else (['#F7F4E8','#E4E8DF','#F1F0E3','#F5F1E2'][ii%4] if j not in ([1,9]if east else [0]) else '#E2D7B4' if j!=1 else '#BDCEC4')
     pl([A[j],A[j+1],B[j+1],B[j]],c,c,.34)
   for ii,a in enumerate(runs):
    A=a['rails']
    if not ii%2:line1(A,trim if ii%8==0 else '#AFB9AE',.51 if ii%8==0 else .29)
    if east and 13<=ii<37:line1(A[4:7],bg,.34)
  for j in [0,7]:line1([p['rails'][j]for p in roof['rim']]+[roof['rim'][0]['rails'][j]],bg,.88)
  for j in [4,5,6]:line1([p['rails'][j]for p in roof['eave'][13:38]],bg if j==5 else trim,.76)
  line1([p['rails'][-1]for p in roof['eave']],bg,1.04)
  for i in range(0,192,8):P.dot(*q(roof['rim'][i]['inside']),1.69,accent,white,.34)
  for corners in [rectpoly(640,455,18,20)]:P.path([q(t)for t in corners],None,accent,.96,dash=[4,2])
  for t,label,w1 in [((609.5,448.8),'场地开口',41),((648.6,465.9),'下方停车楼',71),((597,471.5),'西南侧看台',60)]:
   P.label(label,*q(t),ink,pearl,10.65)
  o=q((597,470.1));m=q(loca(-10,18.24));P.line(*o,*m,ink,.64);P.dot(*m,2.3,accent)
  b=q((646.97,438.28));a=q((656.64,424.9));P.line(*a,*b,ink,.82);P.dot(*b,2.3,ink);P.label('东厅天窗',*a,ink,pearl,10.7)
  P.north(M+20,176);P.rule(M+24,565,r*10,'10 m')
  caption('红点标出场灯。东南侧虚线以内是停车楼，屋面与球场连成一片。',M,609,574)
  photo(field('stadium'),641,145,276,169)
  caption('从东翼望向草坪，近处是东厅的采光顶。',641,335,276,10.6)
  body('主看台的白色雨篷顺着四个转角连成一圈，球门上方略高。夜场开灯，二十四组场灯沿着内缘照向球场。\n往东，细密的屋面肋条渐渐散开，在停车楼上方围出一道梭形天窗。白天从地铁站上到东厅，头顶有一片自然光。',641,380,276,606,13.56,22.29)
def terracepage():
  mast('西北看台的第六排','四楼   A1 区',ball)
  x=M;y=145;w=558;h=408;cx=122;cy=483;r=94.5
  P.rect(x,y,w,h,'#E4EBE4')
  sec=fb['sections'][0];st=sec['access']
  def xy(a,b):return cx+r*a,cy-r*b
  def lineat(a,b,c=ink,t=.6,dash=None):P.line(*xy(*a),*xy(*b),c,t,dash)
  col='#217EAF'
  for i in range(7):
   label=11.2+i*.37;u=i*.37
   lineat((-.23,u),(4.65,u),'#A3B4AB',.43,[2,2]);P.txt(f'+{label:.2f}',x+13,cy-u*r+4,10.7,muted,'demi')
  P.rect(cx-26,cy,455,8.1,ink)
  y1=184
  for i in range(6):
   m=i*.70;z=(i+1)*.37
   P.rect(*xy(m,z),.702*r,z*r,mix('#589489',white,.51),ink,.64)
   P.rect(*xy(m,z),.70*r,2.0,green)
   v=m+.54*.7
   lineat((v,z+.017),(v,z+.348),ink,4.3);lineat((v-.131,z+.031),(v+.13,z+.031),ink,2.76)
   lineat((v-.061,z+.317),(v+.064,z+.317),ink,3.49);lineat((v,z+.317),(v+.044,z+.402),ink,3.55)
   bits=[(-.236,.393,.015,-.033),(-.195,.441,.009,-.061),(.092,.435,.019,-.055),(.159,.502,.042,-.013),(.193,.738,.039,-.003),(.201,.788,.039,-.005),(.214,.873,.036,-.011)]
   P.path([xy(v+vv,z+zz) for vv,zz,*_ in bits]+[xy(v+vv+dz,z+zz+dy)for vv,zz,dz,dy in bits[::-1]],col,ink,.64)
   P.txt(str(i+1).zfill(2),*xy(m+.35,-.315),11.2,ink,'demi','center')
  for i,q in enumerate(st['treads'][:-1]):
   z1=(i+1)*.185;t=q*st['depth'];end=st['treads'][i+1]*st['depth']
   lineat((t,z1),(end,z1),accent,1.73);lineat((t,z1-.185),(t,z1),accent,1.73)
  for t in [0,4.2]:lineat((t,-.41),(t,-.605),muted)
  lineat((0,-.54),(4.2,-.54),muted)
  P.label('4.20 m',*xy(2.1,-.54),ink,'#E4EBE4',11)
  lineat((3.62,3.22),(4.2,3.22),accent,1)
  for i in (3.62,4.2):lineat((i,3.15),(i,3.29),accent)
  P.txt('0.58 m',*xy(3.91,3.34),11.3,accent,'demi','center')
  P.txt('A1',x+21,y+42,22.2,ink,'demi');P.txt('剖面朝西看',x+63,y+41,12,muted,'bold')
  caption('从球场一侧往上数。红线是相邻的短梯，左侧为各排踏面距地面的高度，单位为米。',M,580,556)
  photo(sport('seating'),631,145,286,173)
  caption('在草坪边仰望看台，楼梯将几组座席分开。',631,339,286,10.55)
  body('想离中线近些，可以选 A1 区。最前面一排只比草坪高三十七厘米，贴着边线就能看到球员起脚。越过前五排，最后一排已高出场地两米多。\n看台的排距是七十厘米。从座位旁的楼梯上行，两级就到下一排。到了第六排，眼前是整个球场，背后便是挑檐。',631,381,286,606,13.7,22.41)

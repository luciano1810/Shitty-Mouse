"""镜湖两岸。换层路线，球场与停车楼的展开剖面，音乐厅南立面及折板。"""
from sections import *
JH=read('jh')
def underground():
 x=642;w=275
 P.rect(x,117,w,263,'#E4EEE9')
 P.rect(x,242,w,138,'#D8E0D4')
 P.line(x,242,x+w,242,muted,.79)
 P.txt('东厅',x+47,145,13.5,green,'bold','center')
 P.txt('音乐厅西门',x+219,198,13.5,bronze,'bold','center')
 for j,(k,col) in enumerate([('stadium',green),('music',bronze)]):
  b=JH['branches'][k];a=x+47+172*j
  ys=[242-f['y']*9.62 for f in b['accessLevels']]
  P.rect(a-10,ys[-1],20,ys[0]-ys[-1],mix(col,paper,.81),col,.86)
  P.line(a,ys[-1],a,ys[0],col,2)
  P.line(a,ys[0],x+w/2,ys[0],col,3.4)
  for i,b0 in enumerate(ys):
   if b['accessLevels'][i]['id']:P.dot(a,b0,5.11,paper,col,1.94)
   else:P.line(a-7,b0,a+7,b0,col,.72)
  P.txt(b['label'],a,ys[-1]-10,11.1,col,'bold','center')
  distance=round(sum(math.dist(a,b)for a,b in zip(b['route'],b['route'][1:])))
  P.txt(f'约 {distance} 米',a+(39 if not j else -38),ys[0]-16,11.36,col,'sans','center')
 P.label('街面',x+133,242,ink,paper,11)
 P.txt('6.4 m',x+69,185,11.51,green,'med')
 P.txt('镜湖站',x+w/2,369,12.59,ink,'bold','center')
 P.dot(x+w/2,ys[0],7.9,rc['B'],paper,.81);P.txt('B',x+w/2,ys[0]+3.53,10,paper,'demi','center')
 caption('两条步道的平面长度，未计上下楼的路程。',x,404,w)
 body('镜湖站在湖的东南角。去足球场的步道沿着南岸走，出口直梯在街面停一次，还能继续升到三楼东厅。\n去音乐厅的步道向北伸展，在西门外回到地面。散场后若打算沿湖散步，可以从面朝湖水的南门出来。',x,445,w,607,13.62,22.4,pad=12)
def van(s,x,v,c):
 s.shape([(x-1.94,v+.24),(x-1.88,v+.81),(x-1.11,v+.99),(x-.67,v+1.52),(x+.78,v+1.49),(x+1.72,v+.89),(x+1.98,v+.69),(x+1.88,v+.23)],c,ink)
 s.shape([(x-.91,v+.98),(x-.55,v+1.38),(x+.69,v+1.38),(x+1.36,v+.98)],navy)
 s.line(x+.2,v+.96,x+.2,v+1.39,c,.85)
 for a in [x-1.19,x+1.22]:
  s.dot(a,v+.318,.32,ink);s.dot(a,v+.318,.145,pearl)
def stadiumcut():
 mast('球场下的街道','东西向展开剖面   东厅折向停车楼','镜湖足球场')
 wash(M,114,CW,345,'#E3EEEB','#F6F4E9')
 x=68;y=389;r=9.62;s=Section(x,y,r)
 s.box(-2.6,-7.25,90.85,7.25,'#DDDCCB')
 s.box(0,-5.93,49.3,6.04,navy)
 s.box(.43,-5.55,48.39,5.39,'#C3D6CA')
 s.box(.49,-5.55,48.4,.15,'#5E9D67')
 s.glazing(.6,-5.35,12.82,5.23,2,'#A7C3C1');s.glazing(34.7,-5.35,14.11,5.23,2,'#ACC5C0')
 for f in [14.51,33.51]:
  s.box(f,-5.42,1.23,2.03,None,bone,.8)
  for i in range(4):s.line(f+.31*i,-5.42,f+.31*i,-3.39,zinc,.5)
 for k in [18.4,24.24,27.83]:
  s.person(k,-5.42,[clay,pine,blueblack][int(k%3)],.86,k>24)
 s.dot(23.47,-5.22,.138,white,ink)
 for i,v in enumerate([.13,3.3,6.4]):
  h=[3.17,3.1,4.8][i]
  s.story(0,v,53 if i<2 else 60,h,'#EDF2E7'if i<2 else '#F6EACC')
  for a in [0,9.65,19.15,39.28,48.72,52.83]:s.box(a,v,.25,h,navy)
  if i==1:
   for t in range(5):
    u=6+t*1.8;s.line(u,v,u+.48,v+1.53,navy,1.13);s.line(u-.36,v+.147,u+1.42,v+.147,green,1.61)
   s.box(20,v,18,.14,green)
  if i==0:
   for t in (2,11.32,20.68,39.64):
    s.box(t,v,5.68,.96,oak);s.box(t,v+.99,5.79,.19,navy);s.box(t,v+2.08,5.68,.61,navy)
  for j,a in enumerate([8.26,17.2,22.5,32.63,37.7,46.2,51.46]):
   if j%3!=i:s.person(a,v,[clay,green,navy][(i+j)%3],.98,j%2)
  s.box(.19,v+h-.24,52.96,.24,ink)
 s.stair(27.61,.13,9.75,6.27,25);s.stair(16.4,6.4,-6.9,4.8,27)
 s.stair(42.7,6.4,6.9,4.8,27)
 # 展开到东厅及停车楼。地面道路、车场和观众环廊分层。
 s.box(53,0,9.2,.16,blueblack);s.box(53.1,0,2.05,.24,zinc);s.box(60.15,0,2.16,.24,zinc)
 van(s,57.38,.21,clay);s.person(54.12,.22,navy)
 s.box(52.86,5.85,12.09,.55,ink)
 s.glazing(58.98,6.4,9.3,7.61,1.5,glass)
 for i in range(3):
  v=i*3.2
  s.story(68.16,v,16.51,3.07,'#C6DACE')
  for a in [68.14,77.23,84.67]:s.box(a,v,.219,3.2,navy)
  s.box(68.15,v-.31,16.76,.31,ink)
  for j in range(2):van(s,71.65+7.13*j,v,[pearl,clay,green][(i+j)%3])
  P.txt('P'+str(i+1),*s.xy(82.8,v+.96),9.47,navy,'demi','center')
 s.box(68.16,9.37,16.6,.23,navy)
 s.box(63.34,-6.97,2.33,13.37,calm,ink)
 for h in [0,6.4]:s.box(63.41,h,2.15,.14,ink)
 s.box(63.48,4.08,2.05,2.32,pine,ink)
 s.line(65.31,-6.74,65.31,4.07,zinc,.67)
 s.box(58.81,5.85,25.92,.55,ink)
 s.box(.13,10.87,60.2,.33,ink)
 s.box(7.77,11.2,44,.132,'#457F4D')
 for a in [7.78,51.78]:
  s.box(a,11.33,.095,2,pearl,navy)
  for j in range(4):
   s.line(a,11.33+j*.54,a+(-1 if a<10 else 1),11.33+j*.54,navy,.4)
 s.box(0,11.2,5.87,4.26,navy)
 for j in range(3):s.box(.44+j*1.75,11.23,1.49,2.31,deep,glass,.4)
 s.box(.22,15.41,5.62,2.01,ink,brass)
 for j in range(6):
  u=54.28+.7*j;t=11.22+.37*j
  s.box(u,11.22,.7,t-11.22+.37,navy);s.box(u,t+.37,.54,.34,green);s.box(u+.41,t+.69,.13,.39,green)
 for a in [0,59.72]:
  s.box(a,11.18,.26,7.14,ink)
  pts=read('canopy')['rim'][144 if a==0 else 48]['rails']
  pp=[(a+(1 if a==0 else -1)*math.dist(p[:2],pts[0][:2]),p[-1])for p in pts]
  s.poly(pp,navy,3.42);s.poly(pp,bone,1.8)
  s.line(a,16.86,*pp[4],ink,1.24)
 s.glazing(68.34,9.66,16.06,4.11,1.36,'#A7C9C5')
 s.shape([(59.75,18.33),(62,17.32),(65,15.77),(68.16,14.29),(84.96,14.29),(84.96,13.69),(68.16,13.69),(65,15.13),(62,16.73),(59.75,17.68)],bone,ink,.89)
 for a in [53.55,57.71,60.31,62.18,66.72]:s.person(a,6.4,green if a<58 else clay,1.01,True)
 s.line(49.77,6.65,75.62,6.65,bronze,1.83)
 s.shape([(49.39,6.65),(50.72,7.12),(50.72,6.18)],bronze)
 s.dim(7.77,51.77,14.56,'比赛场地   44 米',navy)
 for a,h,v,t in [(3.16,16.54,149,'西端记分牌'),(18,11.23,149,'草坪标高  +11.20 m'),(56.47,13.4,149,'东看台'),(64.48,8.04,181,'东厅'),(76.39,6.68,149,'停车楼  P3')]:
  s.tag(a,h,v-s.xy(a,h)[1],t,ink)
 for u,v,t in [(10.2,-3.03,'青训馆'),(56.95,-2.81,'环湖西路'),(64.51,-2.81,'地铁'),(29.31,8.65,'观众环廊   +6.40 m')]:
  if t:P.label(t,*s.xy(u,v),ink,pearl if v>0 or u<15 else '#DDDCCB',10.4)
 for i,(t,essay)in enumerate([('从地下到看台','镜湖站的直梯升到东厅时，离街面已有六米四。车库北门外，开车来的观众也在同一层会合。再登一跑楼梯，脚下就是比赛场地。'),('路从草坪底下穿过','环湖西路从东看台下方穿过。往西，球场底下依次是环廊、体能训练馆和首层服务大厅。最下面的青训馆埋在街面以下，仍能容下两座球门。')]):
  xx=M+i*452;P.txt(t,xx,497,17.46,green,'display');body(essay,xx,528,421,604,13.95,22.63)
 caption('东厅与停车楼沿步行方向展开。剖面在地铁井处截断，图中高度以街面为准。',M,619,CW,10.6)


def fold(m,u,t):
 a=sin(pi*t);edges=[-14.956,-5.31-2.71*t+.51*a,7.43-2.74*t+.36*a,14.956]
 lo=[10.7-.34*t,10.22+.31*cos(2*pi*t),10.52-.08*t][m]
 hi=[10.91+1.38*t,13.07+1.29*t,10.59+.49*t][m]
 return edges[m]+(edges[m+1]-edges[m])*u,lo+(hi-lo)*u**1.72+.87*a*(1-.60*u)-.35*sin(pi*u),(2*t-1)*9.956
def musicfront():
 mast('临湖的三片金色屋顶','南立面与屋顶俯视图','城市音乐厅')
 wash(M,116,560,321,'#E1EDEA','#F5EED9')
 s=Section(323,392,15.47)
 s.glazing(-14.956,0,29.912,3.2,1.25,glass)
 s.box(-15,3.07,30,.19,bone,ink)
 for m,n in enumerate([11,17,12]):
  for i in range(n):
   a,b,_=fold(m,i/n,1);u,v,_=fold(m,(i+1)/n,1)
   t=(a+u)/2;q=6.67 if abs(t)<5.1 else 3.26
   s.shape([(a,3.2),(u,3.2),(u,v),(a,b)],deep if abs(t)<5.1 else [navy,pine,'#356169'][i%3],indigo,.45)
   s.box(t-.059,q,.13,(b+v)/2-.12-q,oak if i%4 else bronze)
   s.box(t+.02,q,.053,(b+v)/2-.12-q,'#F8B954')
  pts=[fold(m,i/52,1)[:2]for i in range(53)]
  s.poly(pts,brass,3.24);s.poly([(a,b+.06)for a,b in pts],gold,1.3)
  xx,yy,_=fold(m,.5,1)
  s.tag(xx,yy,145-s.xy(xx,yy)[1],['西侧低檐','中央高窗','东侧低檐'][m])
 s.box(-4.96,4.62,9.92,1.91,ink,sun,.85)
 P.txt('城 市 音 乐 厅',*s.xy(0,5.22),14.5,bone,'display','center',tracking=1.5)
 s.box(-1,0,2,2.6,pine,navy);s.line(0,.1,0,2.6,bone,.71)
 s.box(-1.77,2.52,3.54,.365,navy);s.box(-1.83,2.83,3.66,.088,sun)
 for a in [-11.75,-7.21,4.82,11.74,12.87]:s.person(a,0,clay if a>8 else ink,1,a>0)
 s.tree(-15.9,0,3.96,3);s.tree(15.82,0,3.75,12)
 s.line(-17.6,0,17.6,0,ink,1.43)
 s.dim(-15,15,-1.56,'南立面   30 米')
 x=626;y=116;w=291;h=321;cx=x+w/2;scale=8.22
 P.rect(x,y,w,h,'#E9EEE4')
 P.txt('榕荫路',cx,y+39,12.2,ink,'bold','center',tracking=1.63)
 P.north(R-23,y+26)
 def q(m,u,t):
  a,b,c=fold(m,u,t);return cx+scale*a,y+144+scale*c,b
 for m,n in enumerate([8,13,10]):
  for i in range(n):
   for j in range(10):
    pts=[q(m,(i+du)/n,(j+dv)/10)for du,dv in [(0,0),(1,0),(1,1),(0,1)]]
    val=(sum(t[2]for t in pts)/4-9.6)/5
    P.path([t[:2]for t in pts],mix('#B55B2E','#F8DC91',val*.9+.04*(i%2)),bone,.39)
  P.poly([q(m,1,t/25)[:2]for t in range(26)],brass,1.35)
  u,v,_=q(m,.5,.5);P.dot(u,v,10.95,ink,pearl,.86);P.txt('0'+str(m+1),u,v+4,11.6,paper,'demi','center')
 P.txt('镜 湖',cx,y+254,12.2,muted,'bold','center',tracking=1.3)
 P.line(x+22,y+270,R-22,y+270,line,.75)
 P.txt('从西到东，三片屋面由两道斜缝分开。',cx,y+297,11.35,muted,'sans','center')
 for j,(t,para)in enumerate([('沿湖看屋顶','从镜湖西岸沿步道往东，先出现的是一面浅色端墙。走过音乐厅西门，三片屋顶才渐次分开，中间一片最高，靠湖的檐角翘到十四米多。'),('四十根铜色竖条','南面三十米长的玻璃墙前，铜色竖条的长短随着檐口起伏。到了正门上方，竖条从更高处起步，为深青色的馆名留出位置。')]):
  xx=M+451*j;P.txt(t,xx,477,17.7,bronze,'display');body(para,xx,512,417,610,14.15,23.4)

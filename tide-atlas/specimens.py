"""海湾大厅与化石展厅。平面、剖面共用展品的截面和吊点，单位为米。"""
from sections import *
# 西至东各截面的纵坐标、半宽、半高、轴心高度。相对楼层的坐标。
WH=[(-6.48,.19,.14,3.48),(-5.7,.32,.224,3.26),(-4.42,.463,.38,3.14),(-2.67,.63,.53,3.04),(-.3,.85,.679,2.992),(1.91,.906,.751,3.032),(3.26,.776,.67,3.05),(4.11,.612,.442,3.09),(4.74,.23,.201,3.15),(4.915,.035,.032,3.18)]
WIRES=(-5.06,.08,3.63)
def smooth(pts,count=8):
 a=[pts[0],*pts,pts[-1]];ls=[]
 for i in range(1,len(a)-2):
  for j in range(count):
   t=j/count
   ls.append(tuple(q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*q-p-3*r+s)))for p,q,r,s in zip(*a[i-1:i+3])))
 return ls+[pts[-1]]
def overhead(xy,r,cx,cz):
 # 从上方俯视，北上东右。鳍、躯干与花池分层，保留纸色描边。
 def loc(x,z):return xy(cx+x,cz+2.18+z)
 def form(l,c,e=None,w=.5):P.path([loc(*p) for p in l],c,e,w)
 def rim(l,c,w):P.poly([loc(*p)for p in l],c,w)
 def strip(k):return [(x,a*k)for x,a,h,b in smooth(WH)]
 dark='#173F4D';blue='#265C70'
 whole=strip(1)+strip(-1)[::-1]
 fins=[]
 for f in [-1,1]:
  fins.append(smooth([(1.66,.62*f),(1,1.64*f),(.24,2.35*f),(.33,2.43*f),(1.72,1.76*f),(2.55,.62*f)],6))
  fins.append(smooth([(-6.47,0),(-6.87,.73*f),(-7.24,1.61*f),(-7.16,1.63*f),(-5.88,.75*f),(-5.78,0)],7))
 for a in fins+[whole]:form(a,pearl,pearl,max(2.85,r*.179))
 for i,a in enumerate(fins):
  form(a,blue if i%2 else '#387988',dark,.56)
  rim(a[:len(a)//2],'#75A8AC',.74)
 form(whole,dark,dark,.75)
 for j in range(25):
  t=j/25
  form(strip(1-t*1.23)+strip(-1+t*.725)[::-1],mix('#1B4F61','#488997',sin(t*pi/2)))
 for f in [-1,1]:
  rim(smooth([(3.24,.758*f),(4.11,.599*f),(4.74,.23*f),(4.914,0)]),dark,.64)
  P.dot(*loc(3.36,.74*f),.07*r,deep,pearl,.37)
 for a in WIRES:P.dot(*loc(a,0),max(.99,r*.065),bone,dark,.49)
def foyer(xy,r,m):
 cx=m['cx'];cz=m['cz']
 def at(x,z):return xy(cx+x,cz+z)
 for a,b,t in [(-5.73,-1.66,'问讯'),(5.41,-1.55,'售票')]:
  u,v=at(a,b);P.ellipse(u,v,2.54*r,.764*r,buff,brass,.69)
  for j in [-1,1]:
   P.rect(u+(1.21*j-.36)*r,v-.066*r,.72*r,.132*r,navy)
   P.rect(u+(1.21*j-.23)*r,v-.156*r,.46*r,.128*r,navy)
  P.txt(t,u,v+3.7,10.9,ink,'bold','center',tracking=.86)
 for a,b in [(-6.71,4.28),(5.36,3.08)]:
  u,v=at(a,b)
  for i,(rx,rz,c)in enumerate([(2.03,1.14,'#E9C998'),(1.8,.92,'#F2DBB5'),(1.48,.624,'#376A56')]):
   P.ellipse(u,v,r*rx,r*rz,c,'#936137'if i==0 else None,.56)
  for j in [-1,0,1]:
   for i in range(8):
    th=i*2.399+j;dx=.526*cos(th);dz=.454*sin(th)
    P.path([at(a+j*.791+q,b+p) for q,p in [(0,0),(dx*.5-dz*.22,dz*.5+dx*.22),(dx,dz),(dx*.5+dz*.22,dz*.5-dx*.22)]],['#759E69','#C8D48D','#96BC77'][i%3])
 overhead(xy,r,cx,cz)


def sidewhale(s):
 # 对照剖面从南侧看，保留背线变坡与腹下的浅色褶。
 for x in WIRES:s.line(x,3.32,x,4.38,ink,.69)
 def row(a):return [(x,y+h*a) for x,w,h,y in smooth(WH)]
 s.shape([(-6.45,3.32),(-7.24,3.75),(-7.16,3.78),(-5.75,3.49),(-5.43,3.29)],navy,ink,.45)
 s.shape(row(1)+row(-1)[::-1],aqua,navy,.55)
 s.shape(row(1)+row(-.22)[::-1],navy)
 s.poly(row(.74),'#4D8993',.59)
 for a in [-.43,-.65,-.87]:
  s.poly([(x,v) for x,v in row(a) if -.5<x<4.3],zinc,.4)
 s.poly([(3.26,2.97),(4.11,3.04),(4.74,3.14),(4.915,3.18)],ink,.65)
 s.dot(3.36,3.16,.078,deep,paper,.42)
 s.shape(smooth([(1.66,2.93),(1,2.54),(.24,2.26),(.33,2.28),(1.72,2.52),(2.55,2.94)]),'#317582')
def bones(s):
 # 白垩纪展品。展台标高 5.16 米。脊柱、长骨与颅骨沿同一轴剖绘制。
 light='#F9E5B9';tone='#BA895C';relief='#E1AC69'; field='#123F46'
 s.box(-8.46,-.51,16.58,.51,navy,ink,.67)
 s.box(-8.21,-.18,16.08,.16,oak)
 for x,y in [(-5.33,2.12),(-1.27,3.24),(2.4,3.55),(4.49,4.88)]:
  s.box(x-.041,0,.082,y,'#92A6A0')
 def joint(a,b,line,c):
  s.line(*a,*b,c,line*s.s)
  for v in [a,b]:s.dot(*v,line*.64,c)
 for i,q in enumerate([.78,-.66]):
  col=tone if not i else light
  pts=[(-1.26,3.36),(-.43+.47*q,2.01),(-1.52+q,1.03),(-1.27+q,.218),(-.81+q,.14)]
  for (a,b,r)in zip(pts,pts[1:],[.29,.187,.168,.112]):joint(a,b,r,col)
  for j in [-1,0,1]:
   m=-.81+q-.085*abs(j)
   s.shape([(m,.19),(m+.31,.018),(m,.05)],col)
 path=smooth([(-7.96,1.92),(-6.57,1.79),(-5.33,2.16),(-3.36,3.18),(-1.36,3.78),(.24,3.87),(1.74,3.94),(2.65,4.09),(3.42,4.82),(4.39,5.16)],12)
 def vert(x):return min(path,key=lambda q:abs(q[0]-x))[1]
 s.poly(path,light,s.s*.12)
 for i in range(56):
  x=-7.95+12.31*i/55;v=vert(x);d=.04+.121*min(1,i/24)
  s.dot(x,v,d,light,tone,.32)
  s.line(x,v,x-.136,v+d*(1.63 if x<-2 or x>2 else 2.85),light,.62*d*s.s)
 for i in range(13):
  x=-1.07+i*.261;y=vert(x);l=1.73-.024*(i-5)**2
  s.poly(smooth([(x,y),(x-.19,y-.4),(x-.10,y-.78*l),(x+.09,y-l)]),light,1.12)
 s.shape([(-2,3.92),(-1.36,3.97),(-.35,3.69),(-.92,3.25),(-1.3,3.15)],relief)
 for a,b in [((2.37,3.36),(1.91,2.66)),((1.91,2.66),(2.64,2.47)),((2.64,2.47),(2.92,2.38))]:joint(a,b,.124,light)
 for e in [-1,1]:s.line(2.89,2.40,3.07,2.28+e*.12,light,1.21)
 s.shape([(4.16,4.89),(4.02,5.27),(4.19,5.66),(4.58,5.8),(4.98,5.72),(5.48,5.45),(6.09,5.32),(6.33,5.16),(6.41,4.85),(6.34,4.71),(5.66,4.68),(4.95,4.81),(4.53,4.65),(4.19,4.71)],light,tone,.63)
 for x,h,a,b in [(4.36,5.34,.163,.25),(4.8,5.34,.17,.21),(5.48,5.14,.32,.16),(6.07,5.1,.1,.075)]:
  P.ellipse(*s.xy(x,h),a*s.s,b*s.s,field)
 s.shape([(4.17,4.72),(4.58,4.67),(4.86,4.51),(5.69,4.22),(6.12,4.23),(6.21,4.14),(5.81,3.99),(5.46,4.01),(4.64,4.26),(4.17,4.49)],light,tone)
 for i in range(13):
  a=4.92+1.4*i/12;b=4.83-.14*i/12
  s.shape([(a-.037,b),(a+.035,b),(a-.026,b-.19-(i%2)*.054)],light)
 for j in range(-4,5):
  x=j*1.76;s.box(x-.022,-.51,.044,.86,buff);s.dot(x,.37,.058,sun)
  if j<4:s.poly(smooth([(x,.35),(x+.88,.11),(x+1.76,.35)]),'#D36A40',.68)
def museumcut():
 mast('从鲸腹到穹顶','东西向剖面   自海侧望向街道','潮湾自然博物馆')
 wash(M,111,CW,371,'#DDEDEB','#FBF6E5')
 x=472;y=450;r=14.76;s=Section(x,y,r)
 # 开口处以蓝黑色底衬托象牙色骨架；3F 在此留空。
 s.box(-28,-.31,57,.31,ink)
 for i,(v,t) in enumerate([(0.13,4.65),(4.65,8.9),(8.9,13.05),(13.05,16.61)]):
  left,right=(-23.24,24.12) if not i else (-24.1,25.01)
  s.glazing(left,v,right-left,t-v,1.6,mix(glass,pearl,[.21,.42,.35,.18][i]),zinc)
  for e in [left,right-.22]:s.box(e,v,.22,t-v,ink)
  for a,b in ([(left,-8.4),(8.4,right)] if i==2 else [(left,right)]):
   s.box(a,v-.28,b-a,.28,ink);s.box(a,v-.015,b-a,.054,sun)
  u,z=s.xy(-25.3,v);P.line(M+11,z,u,z,zinc,.69)
  P.txt(f'{i+1}F',M+11,z-18,12.3,navy,'demi')
  P.txt(fmt(v)+' m',M+11,z-4,10.2,muted,'med')
  for p in [-18.21,-8.22,8.45,18.18]:
   if abs(p)<9 and i in (1,2):continue
   s.box(p-.206,v,.412,t-v-.17,paper,oak,.51)
  if i!=3:
   rise=(t-v)/2
   for k in [-16.61,11.95]:
    s.box(k,v,4.66,t-v,calm)
    s.stair(k+.47,v,3.7,rise,8,.71)
    s.stair(k+4.17,v+rise,-3.7,rise,8,.71)
    s.box(k+4.16,v+rise-.14,.5,.14,ink)
    s.box(k,v-.28,.49,.28,ink)
  s.box(-11.34,v,2.1,t-v-.09,'#E3EAE0',zinc)
  s.box(-11.2,v,1.81,2.42,'#A2BDB8',navy)
  s.box(-10.35,v,.074,2.4,navy)
  for f in [-1,1]:
   u=f*20.08
   if i not in [0,3]:
    s.box(u-1.24,v,2.48,.74,oak,navy)
    s.box(u-1.24,v+.74,2.48,1.18,aqua,navy)
    for n in range(3):s.dot(u+.57*(n-1),v+.96,.204,brass)
   elif not i:
    s.box(u-1.48,v,2.96,2.76,bone,oak)
    s.box(u-1.52,v+2.38,3.04,.48,pine if f<0 else bronze)
    s.box(u-1.48,v,2.96,.9,oak)
   else:s.table(u-.65,v)
   s.person(f*17.48,v,[bronze,navy,green,navy][i],.96,f==-1)
 s.box(-8.4,4.65,16.8,8.09,'#15424B',ink)
 for j in range(60):
  a=-7+j*.2;s.line(a,4.95,a,11.67,'#245159',.55)
 s.box(-8.4,12.64,16.8,.126,sun)
 s.rail(-10.98,8.9,2.53,.96,.6,brass);s.rail(8.4,8.9,3.23,.96,.6,brass)
 s.person(9.64,8.9,bronze,.98,True,False)
 s.person(-8.89,8.9,navy,.93,False,False)
 bones(Section(*s.xy(0,5.16),r))
 sidewhale(s)
 for a,v in [(-5.73,.13),(5.41,.13)]:
  s.box(a-2.45,v,4.9,.92,oak,ink)
  s.box(a-2.54,v+.92,5.08,.134,bone,ink)
  for j in range(-6,7):s.box(a+j*.335,v,.071,.91,buff)
  for j in [-1,1]:s.box(a+j*1.21-.36,v+1.3,.72,.45,ink)
 for a,f,c in [(-1.96,.96,clay),(-.82,.72,green),(2.48,1.004,navy),(7.04,.93,bronze)]:s.person(a,.13,c,f,a>0)
 for j,(u,_,a,_)in enumerate(read('civic')['museum']['islands']):
  s.box(u-a,13.05,a*2,.52,oak,navy)
  for i in range(14):
   t=u+(i/14-.45)*a*1.75;s.dot(t,13.69+.137*cos(i*4),.296,mix(green,'#CABF5F',(i%7)/7))
  if j!=1:s.tree(u,13.5,2.61,99+j)
 s.person(-2.49,13.05,green);s.person(8.71,13.05,clay)
 for a,b in [(-24.13,-10.84),(6.24,25.02)]:
  s.box(a,16.36,b-a,.31,ink)
  s.box(a,16.67,b-a,.095,oak)
  for j in range(15):s.dot(a+.53+(b-a-1.06)*j/14,16.81,.17+.071*cos(j),green)
 def rib(j):
  def pt(t):
   a=2*pi*(j/50+.093*t);u=8.54*cos(a);v=4.56*sin(a)
   return ((-2.3+u*cos(.08)-v*sin(.08))*(1-t)+(-3.65+1.91*cos(j*2*pi/50))*t,16.61+2.39*sin(t*pi*.5))
  return [pt(k/20) for k in range(21)]
 s.shape(rib(25)+rib(0)[::-1],aqua)
 for j in range(50):s.poly(rib(j),mix(zinc,pearl,.58) if j>=25 else navy,1 if j%5==0 else .49)
 s.box(-5.56,18.91,3.82,.2,brass,ink)
 for u,v,nm in [(-19.49,15.21,'观海茶室'),(-13.97,11.57,'西楼梯'),(-3.65,19.03,'偏心天窗'),(5.34,15.48,'海岸温室'),(20.34,15.17,'种子库')]:
  s.tag(u,v,140-s.xy(u,v)[1],nm,ink)
 s.tag(.08,2.54,56,'海湾大厅',navy)
 s.tag(8.93,5.28,97,'白垩纪展厅',navy)
 P.txt('西',M+13,471,10.7,navy,'bold');P.txt('东',R-15,471,10.7,navy,'bold','right')
 for i,(t,txt)in enumerate([('两层楼高的展柜','二楼的长台托着恐龙骨架，三楼的楼板在它身旁让开。从南侧回廊看，头骨近在眼前。展厅的天花板上，就是四楼温室的花池。'),('一上一下的两道弧线','入口大厅里，尾鳍向上扬起，鲸腹低垂，离地约两米。天窗顶端的椭圆环略偏西。若从屋顶垂下一根细线，它会落在鲸背靠近尾鳍的地方。')]):
  xx=M+i*450;P.txt(t,xx,516,17.7,green,'display');body(txt,xx,546,422,614,13.65,22.55)

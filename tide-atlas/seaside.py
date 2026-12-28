"""潮声号船侧与横剖面，南港二期和白帆岛北端的岸线。"""
from sections import *
def catamaran():
 mast('两道船身，一片甲板','登船一侧的船影与客舱横剖面','潮声号')
 wash(M,114,CW,286)
 s=Section(480,330,29.25);d=read('sea')['vessel']
 hull='#F8F5DF';turq='#219B92';teal='#126469'
 P.rect(M,s.y,CW,68,'#C7DEDE')
 for a,b,c in [(-1.22,-.11,'#AA4E3D'),(-.11,.225,navy),(.225,.31,turq),(.31,.628,teal),(.628,.76,ink),(.76,.865,hull)]:
  q=lambda r:13.15*(1+min(0,r)*.065)
  s.shape([(-q(a),a),(q(a),a),(q(b),b),(-q(b),b)],c)
 s.box(-12.28,.5,24.56,.365,hull,navy)
 s.box(-12.28,.84,24.56,.105,oak)
 s.box(-11.58,.94,3.9,2.66,hull,navy)
 s.box(-11.59,1.13,3.91,.33,teal)
 s.shape([(-11.71,2.04),(-11.45,3.19),(-7.72,3.19),(-7.72,2.04)],navy,ink)
 for x in [-10.47,-9.46,-8.52]:s.box(x,2.074,.075,1.12,bone)
 s.box(-11.94,3.26,4.57,.293,teal,ink)
 s.box(-11.98,3.54,4.61,.174,bone,ink)
 s.line(-9.62,3.74,-9.62,6.09,navy,2.16)
 s.line(-9.62,6.09,-9.94,6.39,navy,1.2)
 s.box(-10.29,5.34,1.35,.113,navy)
 s.box(-10.01,5.5,.78,.118,hull,navy)
 s.dot(-9.94,6.4,.089,clay)
 s.box(-9.89,3.76,.86,.47,teal,ink);s.box(-9.86,4.24,1,.245,ink)
 for l,b in d['salons']:
  s.box(l,.94,b-l,2.76,hull,navy)
  s.box(l,1.03,b-l,.16,teal)
  s.box(l,1.652,b-l,.079,oak)
  s.glazing(l,1.78,b-l,1.397,(b-l)/math.ceil((b-l)/1.27),'#60979E')
  s.box(l,3.174,b-l,.522,teal)
 for a,b in [(-12.12,-1.34),(1.34,12.12)]:
  s.rail(a,.94,b-a,1.07,1.22,navy)
  s.line(a,2.01,b,2.01,oak,1.42)
  s.line(a,1.51,b,1.51,zinc,.62)
 for x in [-11.2,-8.6,-5.47,-2.47,2.47,5.47,8.6,11.2]:
  s.line(x,.766,x,1.34,navy,.72)
  s.box(x-.15,.165,.3,.62,blueblack)
  s.box(x-.154,.45,.308,.083,zinc)
 for x in (-1.3,1.3):s.box(x-.056,.94,.112,2.56,pine);s.box(x-.096,1.286,.192,.168,sun)
 s.box(-7.79,3.47,15.62,.45,teal,ink)
 s.box(-7.79,3.9,15.62,.058,gold)
 P.txt('潮 声 号    ·    TIDE LINE',480,s.xy(0,3.677)[1]+3.65,10.46,pearl,'bold','center')
 for bank in d['benches']:
  if bank['level']!=1 or bank['v']<0:continue
  for j in range(bank['n']):
   u=bank['u']+(j-1.5)*.828
   s.box(u-.32,4.04,.64,.71,oak,navy)
   s.box(u-.285,4.58,.57,.104,buff)
 for u in [-5.016,-1.854]:s.box(u-.041,3.9,.082,2.5,navy)
 for j in range(11):
  x=-5.62+.396*j
  s.box(x,6.103,.402,.32,turq if j%2==0 else pearl,zinc,.34)
  s.box(x,6.39,.402,.09,pine if j%2==0 else bone)
 s.box(-7.494,4.12,1.233,.73,hull,navy)
 for x in [-7.252,-6.467]:s.box(x,4.12,.097,.73,clay)
 s.person(.74,3.9,clay,.95);s.person(1.69,3.9,pine,.986,True)
 s.rail(-7.69,3.89,15.38,1.07,1.24,zinc);s.line(-7.69,4.96,7.69,4.96,oak,1.45)
 s.person(8.67,.94,navy,.96,True)
 for x in [-4.328,4.328]:
  s.dot(x,4.481,.39,flame,ink,.55);s.dot(x,4.481,.265,bone,oak)
  for j in range(4):
   a=j*pi/2+pi/4
   s.line(x+.274*cos(a),4.481+.274*sin(a),x+.384*cos(a),4.481+.384*sin(a),pearl,2.12)
 s.line(-14.94,0,14.94,0,navy,.72,[4,2])
 s.dim(-13.15,13.15,-1.779,'船长  26.3 米',ink,11.71)
 for u in (-13.15,13.15):s.line(u,.104,u,-1.96,muted,.62)
 s.tag(0,3.89,-77,'登船口上方的船名',ink,56)
 s.tag(4.328,4.48,-72,'观景甲板',pine,55)
 s.tag(10.5,2,-80,'后甲板',navy)
 s=Section(188,553,27.2)
 P.rect(53,553,270,49,'#CEE4E4')
 for sign in [-1,1]:
  x=sign*2.69
  s.shape([(x-1.015,.788),(x+1.015,.788),(x+.94,-.11),(x+.51,-1.22),(x-.51,-1.22),(x-.94,-.11)],navy,ink)
  s.shape([(x-.926,-.11),(x+.926,-.11),(x+.51,-1.22),(x-.51,-1.22)],clay)
  s.box(x-1.02,.297,2.04,.32,green)
 s.box(-3.39,.482,6.78,.39,bone,navy);s.box(-3.58,.842,7.16,.11,oak)
 s.glazing(-1.92,.94,3.84,2.76,1.29)
 for sign in (-1,1):
  s.box(.989*sign,.94,.109,2.59,bone,navy);s.line(sign*1.01,3.34,sign*1.92,3.34,navy,.77)
 for j in (-1,1):s.box(3.49*j,.951,.066,1.07,navy);s.box(3.39*j,3.88,.066,1.07,navy)
 s.box(-3.42,3.63,6.84,.26,teal)
 s.line(-4.96,0,4.96,0,navy,.62)
 P.txt('客舱横剖面',188,620,10.85,muted,'sans','center')
 for j,(t,st)in enumerate([('从栈桥上看','驾驶室在左，条纹篷在前客舱上方。两排长窗在船身中部断开，正好给跳板留出位置。水面上，深绿色的舷带几乎从头连到尾。'),('并排的双船体','木甲板横跨两道相距五米多的船体。下层舱里有十八个座位，上层另有十二席。靠近后舱的另一侧，有一道斜坡通往观景甲板。')]):
  x=360+j*289;P.txt(t,x,451,17.4,ink,'display')
  body(st,x,489,266,608,13.75,22.94)


def cranes():
 mast('沿着吊臂看南港','南港二期    临海的塔吊与楼板')
 wash(M,115,537,494)
 s=Section(217,563,14.43)
 s.line(-12,0,25.08,0,blueblack,1.1)
 # 五层结构作同尺度参照。楼梯和砌体留待下一页。
 for x in [5.3,10.37,15.49,20.57]:
  s.box(x-.22,0,.44,16,bluegray,muted,.61)
 for i in range(5):
  y=(i+1)*3.2
  s.box(4.92,y-.2,16,.2,'#81A6A1',navy)
  for j in (5.52,10.36,15.2,20.34):
   s.line(j,y-3.2,j,y-.2,zinc,.59)
  if i>1:
   for x in range(6,20,2):
    s.line(x,y-2.94,x+2,y-.28,'#6D9991',.77)
    s.line(x+2,y-2.94,x,y-.28,'#6D9991',.77)
 for a in (-.755,.755):
  s.box(a-.068,.576,.136,23.05,sun,brass,.65)
  s.box(a-.211,.586,.422,.156,ink)
 for j in range(70):s.box(-.286,1.146+j*.312,.571,.046,zinc)
 for a in (-.272,.272):s.box(a-.02,1.02,.044,22.55,zinc)
 for j in range(14):
  h=.72+j*1.63;a=.746 if j%2 else -.746
  s.box(-.8,h-.044,1.6,.089,brass)
  s.line(a,h,-a,h+1.62,brass,1.51)
  if j%4==2:s.box(-.941,h,1.88,.113,navy)
 s.box(-1.5,0,3,.6,bluegray,navy)
 s.box(-1.376,23.32,2.752,.513,navy)
 s.box(-7.66,23.802,9.98,.38,sun,brass)
 s.box(-4.32,24.15,2.18,1.22,zinc,navy)
 for j in range(5):s.box(-5.85-j*.433,23.27,.4,1.74,'#D7C8AD',navy)
 s.glazing(.28,24.05,1.86,1.78,.93,'#488190',navy)
 s.box(.14,25.78,2.16,.23,sun,brass)
 for x in (-1.52,1.13):s.line(x,23.94,0,28.55,brass,2.54)
 for x in [-6.76,9.52,18.238]:s.line(0,28.48,x,24.31,navy,.9)
 for z in [24.06,25.2]:s.box(.63,z,20.737,.152,sun,brass,.5)
 for j in range(16):
  a=.63+j*1.294;b=a+1.294
  s.poly([(a,24.12),((a+b)/2,25.26),(b,24.12)],brass,1.06)
 s.box(13.26,23.79,1.33,.32,navy)
 for x in [13.64,14.12]:s.line(x,23.79,x,19.67,ink,.58)
 s.box(13.56,19.44,.625,.45,brass,ink);s.poly([(13.87,19.44),(13.87,18.81),(14.12,18.74),(14.21,18.95)],ink,1.16)
 s.person(7,16,oak);s.person(16.54,16,green,1.02,True)
 s.tag(-6.6,24.85,-54,'五块配重',pine)
 s.tag(13.84,24,-68,'变幅小车',pine)
 s.tag(0,28.47,-23,'塔帽',ink)
 s.tag(21.16,25.26,-41,'起重臂',ink)
 s.dim(4.92,20.92,-1.47,'临海一面  16 米',navy,11.4)
 P.txt('塔身与楼板同一比例',M+18,588,10.65,muted)
 P.txt('从港口辨认吊臂',612,149,18.1,ink,'display')
 body('远处看去，塔吊像一个偏心的十字。长臂由十六个三角格接成，格子下面悬着小车。短臂的末端垂着五块浅灰色配重，挨着一排，像书架上的书。',612,187,304,314,13.77,23.42)
 P.line(612,331,R,331,line,.7)
 P.txt('比楼顶高出多少',612,372,18.1,ink,'display')
 body('从地面到塔帽顶端约二十八米半。旁边的楼房盖了五层，屋面离地十六米，差不多和塔身第十节齐平。\n把视线移到玻璃驾驶室下方，可以看出塔身有一段深色的圆环。再往下，黄色斜杆在狭长的两根立柱间左右交替，一直接到混凝土底座。',612,411,304,605,13.7,23.3)
def shells():
 mast('白帆北的海上路标','冷却塔与圆顶    同比例立面','白帆核电站')
 wash(M,115,CW,353,'#DFEBEC','#FAF3DE')
 s=Section(264,438,7.07)
 s.line(-31,0,92,0,navy,1.18)
 sectors=[(2.9,11.8),(5.1,11.05),(10,9.35),(16,7.93),(21,7.17),(26,6.75),(31,6.64),(34,6.74),(36,6.97),(37,7.09),(39,7.39),(40,7.57),(41,7.78)]
 s.box(-12.25,0,24.5,.81,zinc,navy)
 s.box(-10.63,.81,21.26,2.42,navy)
 for i in range(19):
  a=i*pi/18
  for k in (-1,1):s.line(12*cos(a),.64,11.57*cos(a+k*pi/36),3.47,bone,1.28)
 for j,((h,r),(dh,dr))in enumerate(zip(sectors,sectors[1:]),1):
  for n in range(68):
   p=n/68;q=(n+1.08)/68
   c=mix(clay,'#933B31',p**1.5) if j in (9,11) else mix('#FAF9EB','#A4B8BC',p*p)
   s.shape([(r*(2*p-1),h),(r*(2*q-1),h),(dr*(2*q-1),dh),(dr*(2*p-1),dh)],c,c,.42)
  for u in (-1,1):s.line(u*r,h,u*dr,dh,soft,.65)
  if j<9:
   for n in range(1,12):s.line(cos(n*pi/12)*r,h,cos(n*pi/12)*dr,dh,'#9FB2B1',.41)
 s.box(-11.93,2.824,23.86,.65,zinc,muted)
 s.box(-7.86,40.93,15.72,.27,bone,navy)
 s.box(-2,6.37,4,1.69,indigo)
 P.txt('C 01',*s.xy(0,6.8),7.3,pearl,'demi','center')
 # 圆顶落在十二米半的筒身上，和后页细节图使用同一条檐线。
 cx=53
 for j in range(100):
  a=pi*j/100;b=pi*(j+1.06)/100
  c=mix('#F7F5E9','#ABBFC0',((1+cos(a))*.5)**1.76)
  s.shape([(cx+7.6*cos(a),0),(cx+7.6*cos(a),12.53+6.735*sin(a)),(cx+7.6*cos(b),12.53+6.735*sin(b)),(cx+7.6*cos(b),0)],c,c,.45)
 for j in range(1,8):
  u=cx+7.5*cos(j*pi/8);s.line(u,2.23,u,9.75,zinc,1.26)
 for y,d,c in [(.49,.98,muted),(2.1,.21,indigo),(10.7,1.2,'#38678C'),(12.38,.28,'#889FA7')]:s.box(cx-7.63,y-d/2,15.26,d,c)
 s.box(cx-1.13,19.15,2.26,.42,zinc)
 s.line(cx,19.53,cx,20.44,clay,1.8)
 for u in (-23,76):s.person(u,0,navy)
 def lineat(u,h,dx,t,c):
  x,y=s.xy(u,h);P.dot(x,y,2.1,c);P.line(x,y,x+dx,y,c,.63);P.txt(t,x+dx+7,y+3.7,11.8,c,'bold')
 lineat(7.75,41,32,'塔口高约 41 米',ink)
 lineat(6.64,31,40,'腰部直径 13.3 米',ink)
 lineat(11.82,3.08,34,'三角斜撑',ink)
 lineat(cx+6.1,10.7,33,'蓝色檐带',ink)
 s.tag(cx,19.32,-56,'穹顶高约 19.3 米',ink)
 for i,(hd,st) in enumerate([('先看见红环','船从北岸驶过，两道红环标出塔口。塔身最细的地方在离地约三十一米处，直径只有基座的一半多。再往上十米，塔口又向外张开。'),('再看见蓝带','白色穹顶只有冷却塔一半高。筒身从地面一直竖到蓝带上方，这才向圆心收拢。两种曲线隔着厂房并列，远在海上也能分辨。')]):
  x=M+451*i;P.txt(hd,x,505,17.42,ink,'display')
  body(st,x,540,414,612,13.69,22.47)

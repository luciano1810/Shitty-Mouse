"""白帆岛 T1。两道相互垂直的剖面，分别穿过车站与廊桥。"""
from sections import *
air='白帆机场 T1'
violet='#75578D'
def benches(s,x,y,n):
 for i in range(n):
  u=x+i*.72
  for t in (.14,.52):s.box(u+t,y,.05,.48,navy)
  s.box(u,y+.45,.66,.4,'#507A87',ink,.4)
  s.line(u,y+.56,u+.66,y+.56,aqua,.54)
def metroend(s,x,z):
 s.box(x-1.47,z-1.21,2.94,.46,navy)
 for f in (-1,1):
  s.box(x+f*.61-.039,z-.757,.078,.18,zinc)
  s.dot(x+f*.61,z-.387,.217,blueblack)
 s.box(x-1.281,z-.27,2.562,.27,ink)
 s.shape([(x-1.34,z-.09),(x-1.34,z+2.26),(x-1.09,z+2.58),(x+1.09,z+2.58),(x+1.34,z+2.26),(x+1.34,z-.09)],pearl,navy,.65)
 s.box(x-1.34,z,2.68,.484,violet)
 s.box(x-1.15,z+.91,2.3,1.44,blueblack)
 s.box(x-.073,z+.91,.146,1.44,pearl)
 for f in (-1,1):s.dot(x+f*.924,z+.68,.09,sun,clay,.43)
def terminalcut():
 mast('出发厅两端的车门','白帆机场站    A02    站前车道至站台','白帆机场 T1')
 wash(M,115,CW,283)
 s=Section(197,336,8.43)
 s.line(-18.2,0,85,0,ink,1.1)
 s.box(-15.63,4.49,15.63,.31,ink)
 s.box(-15.67,8.26,15.67,.26,zinc,ink)
 for a in [-14.89,-4.46]:s.box(a,0,.27,8.27,navy)
 for y in (0,4.8):
  # 站前车道上所见的巴士
  s.box(-11.24,y+.3,2.52,2.74,'#EEDFBC',navy)
  s.box(-11.15,y+1.14,2.33,1.61,navy);s.box(-11.24,y+.56,2.52,.369,green)
  s.box(-10.74,y+2.44,1.48,.19,buff)
  for u in [-11.16,-9.05]:s.box(u,y+.04,.31,.35,blueblack)
  s.person(-5.64,y,clay,1.04)
  if not y:s.person(-2.89,y,navy)
  h=5.34 if y else 4.52
  s.glazing(0,y,68,h,2.01,'#D4E9E5',zinc)
  for a in [0,7.51,17.5,26.4,37,47.5,57.55,67.86]:
   s.box(a,y,.233,h,navy)
   s.box(a-.37,y+h-.25,.95,.22,blueblack)
  s.box(0,y-.25,68,.25,blueblack)
  for i in range(8):s.box(.39+i*8.5,y+h-.49,7.71,.106,sun)
  for x in (2.4,14.55,24.44,34.6,40.5,56.2,63.5):
   s.person(x,y,clay if x in(14.55,40.5)else pine,.98,x<30)
  if y:
   for x in (8,42.2):
    for j in range(3):
     u=x+j*1.92
     s.box(u,y,1.74,1,bone,navy);s.box(u-.08,y+.93,1.9,.17,oak)
     s.box(u+.33,y+1.15,.74,.46,ink)
     s.box(u+.17,y+2.43,1.38,.69,indigo)
   benches(s,50,y,7)
   s.box(67.81,y+2.84,.32,1.45,violet)
  else:
   for x in [42.51,52]:
    s.box(x,y,7.68,.81,navy);s.box(x,y+.77,7.68,.11,sun)
    for i in range(4):s.box(x+.56+1.74*i,y+.87,.82,.528,oak if i%2 else pine,navy)
   benches(s,6,y,7);benches(s,27,y,4)
 s.stair(28.64,0,4.38,2.4);s.stair(33.02,2.4,4.38,2.4)
 s.box(20.07,0,2.97,9.82,'#F1E9D3',navy)
 for y in [0,4.8]:
  s.box(20.3,y,2.5,2.42,bluegray,navy);s.line(21.52,y,21.52,y+2.42,ink,.62)
  s.box(20.82,y+2.7,1.52,.35,ink)
 for u in range(6):
  s.box(1.26+u*10.8,12.115,7.27,.378,navy)
  for j in range(7):s.box(1.404+u*10.8+j,12.498,.953,.106,indigo)
 s.box(-4,10.26,72,1.89,'#CEDDDC',zinc)
 for a in range(2,68,8):
  s.line(a,8.76,a-2.07,10.74,navy,1.12);s.line(a,8.76,a+2.07,10.74,navy,1.12)
 s.box(-4,10.31,72,.52,green)
 for x in (68,78.36):
  s.box(x,4.459,5.19,.341,navy)
  s.box(x+2.37,0,.465,4.48,navy)
  s.person(x+1.68,4.8,oak,.93)
  s.rail(x+.1,4.8,4.7,.91,1.63)
 s.box(72.9,3.45,5.76,.25,navy)
 s.box(75.59,0,.415,3.52,muted)
 for x in (74.43,77.12):metroend(s,x,4.8)
 for u,y,t,dx in [(-10,8.45,'出发层车道',3),(11,11.93,'值机柜台',0),(31.2,11.93,'公共楼梯',0),(51.6,11.93,'出发大厅',0),(73.8,7.63,'机场快线',0)]:
  s.tag(u,y,-(s.xy(u,y)[1]-161),t,pine,dx,11.9)
 for u,t in [(-9,'到达层车道'),(10,'接机区'),(21.55,'电梯'),(51,'行李转盘')]:s.tag(u,.12,36,t,ink)
 photo('h_platform_to_departure',M,418,309,193)
 P.txt('同一层进出站',379,451,18,ink,'display')
 body('机场快线从帆影码头驶来，停在航站楼东北端。站台边那道玻璃门就是出发厅的入口，跨过门槛，眼前是两组值机柜台。大厅另一头，巴士停在架高的车道上。\n搭飞机抵达白帆岛，先到一楼提取行李。要坐机场快线回城，就从接机区上二楼，往紫色站牌的方向走。去巴士站则留在一楼，出门就在雨篷下。',379,486,537,611,13.75,22.5)
def gatesection():
 mast('从候机厅到舱门','航站楼短向剖面    01 与 02 号廊桥',air)
 wash(M,115,CW,281)
 s=Section(116,337,11.68)
 roof=lambda z:10.55+1.48*sin((z+5)*pi/26)**2+.41*sin(z*.088)
 s.line(-6.22,0,68.56,0,ink,1.04)
 s.glazing(0,0,42,4.48,1.75,'#CDDFDF',zinc);s.glazing(0,4.8,42,5.49,1.75,'#D7E8E2',zinc)
 for z in [0,4,20,38,41.9]:s.box(z,0,.22,10.28,navy)
 for h in [0,4.8]:s.box(0,h-.24,42,.24,blueblack)
 for z in range(43):
  s.line(z,10.24,z,roof(z)-.28,zinc,.52)
 for z in [-2,44]:s.line(0 if z<0 else 42,8.76,z,roof(z)-.19,navy,1.63)
 for j in range(-4,46):
  a,b=roof(j),roof(j+1)
  c=sky if j in [7,8,9,32,33,34] else navy
  s.shape([(j,a-.32),(j,a+.04),(j+1,b+.04),(j+1,b-.32)],c)
  s.box(j-.04,a,.076,.165,zinc)
 for v in [18.03,20.85]:
  s.box(v-.059,roof(v),.118,12.14-roof(v),zinc,navy,.5)
 s.line(18.03,roof(18.03),20.85,12.13,zinc,.76)
 s.box(17.69,12.115,3.61,.38,navy)
 for z in (3,14,19,27,39):
  for h in (0,4.8):
   s.line(z,h+4.25,z,h+3.88,zinc,.71)
   s.box(z-.61,h+3.79,1.22,.1,sun)
 for z,h in [(11,0),(17,0),(26,0),(9,4.8),(26,4.8),(34,4.8)]:benches(s,z-2.1,h,5)
 for z,h in [(4.8,0),(13.6,0),(30.5,0),(26,4.8),(37.34,4.8),(18,4.8)]:s.person(z,h,pine if z<30 else clay)
 for z in [19.48,21.59,23.7]:
  s.box(z,4.8,.46,2.29,blueblack);s.box(z-1.42,6.82,1.89,.34,green)
 def deck(z):return 4.8-1.58*min(1,max(0,(z-42)/16.9))
 s.box(50.16,0,.58,3.87,muted);s.box(49.68,.04,1.54,.36,zinc)
 for j in range(14):
  a=42+16.9*j/14;b=42+16.9*(j+1)/14
  s.shape([(a,deck(a)),(b,deck(b)),(b,deck(b)+2.67),(a,deck(a)+2.67)],glass,zinc,.6)
  s.line(a,deck(a)+1,b,deck(b)+1,navy,.54)
 for a,b in ((42,58.9),(58.9,61.8)):
  s.line(a,deck(a)+2.72,b,deck(b)+2.72,navy,2.63);s.line(a,deck(a)-.117,b,deck(b)-.117,blueblack,2.97)
 s.glazing(58.9,3.22,2.96,2.69,1.48)
 for z in (45,54.5,55.61):s.person(z,deck(z),clay if z>55 else navy,.95)
 s.dim(0,42,-2.77,'航站楼进深  42 米',ink,11.65);s.dim(42,60.5,-2.77,'至转角  18.5 米',ink,11.65)
 for z,t in [(8.5,'北侧采光带'),(33.5,'候机厅上方的天窗')]:
  s.tag(z,roof(z),-(s.xy(z,roof(z))[1]-149),t,green)
 s.tag(50.45,deck(50.45)+2.72,-77,'玻璃廊桥',pine)
 s.tag(60.5,5.89,-50,'转向舱门',pine)
 for j,(title,words)in enumerate([('屋檐下的两道光','顺着登机口的方向望去，航站楼的屋顶先升起，越过安检区略微下沉，到了候机厅再升起来。两道三米宽的采光带恰好开在两处高点。'),('临近登机口','两座登机口相隔三十二米。01 号朝向海陵航班的停机位，02 号通往星沙航班。坐在窗边，隔着一排栏杆可以望见两座廊桥。'),('最后一个转弯','走出候机厅，廊桥顺着缓坡下降约一米六，到转角处恢复水平。拐过直角弯，机身就在眼前。这一小段路从头到尾都有顶盖。')]):
  x=M+j*299
  P.txt(title,x,448,17.5,ink,'display')
  body(words,x,486,270,611,13.65,22.95)

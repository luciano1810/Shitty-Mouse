"""白帆机场、客轮与工业岸线。"""
from folio import *
from editions import dome
from airside import terminalcut,gatesection
from seaside import catamaran,cranes,shells
T=D['site']['terminal'];sea=read('sea');runway=D['site']['runway']
air='白帆机场 T1';vessel='潮声号';outer='白帆核电站';works='南港二期工地'
def shore(n):return 'final_'+n
def flightmap():
 mast('与海堤平行的跑道','机场总图   白帆岛东南岸',air)
 xy,r=base(M,116,487,489,(1161,458,1694,995),style='simple',track=['A','R'],scale=True)
 plot=lambda uv:xy(*ageo(*uv))
 P.path([plot(p)for p in runway['apronSurface']],'#CFD2C3','#999F93',.7)
 for n in runway['links']:
  a,b=runway['a'];u,v=runway['ux'],runway['uz']
  P.line(*xy(a+u*n,b+v*n),*xy(a+u*n-89*v,b+v*n+89*u),'#96A398',2.8)
 P.path([plot(p)for p in rectpoly(0,0,68,42)],green,pearl,.9)
 for n in (18.5,50.5):
  P.poly([plot(p)for p in ((n-6,42),(n-6,60.5),(n,60.5))],green,2.3)
  P.line(*plot((n,56)),*plot((n,84)),pearl,3)
  P.line(*plot((n-10,67)),*plot((n+10,67)),pearl,2)
 for a,b,label,c in [(1638,571,'21',ink),(1412,951,'03',ink),(1376,537,'机场快线',rc['A']),(1246,626,'帆影码头站',green),(1403,596,'T1',green),(1496,652,'停机坪',ink),(1571,781,'跑道',muted),(1350,672,'接送区',ink)]:P.label(label,*xy(a,b),c)
 x=563
 photo((shore('run'),dict(pos=(.5,.56))),x,116,354,215)
 caption('从跑道西南端望向白帆岛，海在右手边。',x,352,353)
 body('白帆岛的南端伸进海里，机场就坐落在这块狭长的平地上。顺着海堤，一条跑道从西南斜伸向东北。两端的数字分别是 03 和 21。',x,402,353,490,13.9,23.3)
 body('向内陆看，平行滑行道与跑道之间有两条联络道。再往里，机坪沿着航站楼铺开。机场快线从西北方拐进来，尽头便是二楼出发大厅。',x,520,353,607,13.9,23.3)
def t1doors():
 mast('哪一层下车','机场巴士与站前广场',air)
 x,y,w,h=M,116,527,396
 xy,r=base(x,y,w,h,(1329,530,1483,665),style='simple',track=['A'],scale=False,station=False,shade=True)
 plot=lambda p:xy(*ageo(*p))
 for f in T['facilities']:
  P.path([plot(p) for p in rectpoly(f['u']-f['w']/2,f['v']-f['d']/2,f['w'],f['d'])],brass,pearl,.8)
 P.path([plot(p)for p in rectpoly(0,0,68,42)],forest,pearl,1.1)
 P.label('T1',*plot((34,21)),pearl,forest,14.3)
 for n in [12.5,44.5]:P.poly([plot((n,42)),plot((n,60)),plot((n+6,60))],forest,4.2)
 points=[(ageo(f['u'],f['v']),f['name']) for f in T['facilities']]
 points.extend([(T['platform'],'机场快线站台'),((1400.07,640.94),'二楼出发层车站'),((1385.58,631.31),'一楼到达层车站')])
 pins(xy,points,x,y,w,h,bronze,9.15);P.north(x+w-22,y+27)
 listing([label for _,label in points],M,544,527,2,24,11.85)
 photo(shore('transfer'),604,116,313,185)
 caption('沿站前广场依次排开的三座小楼。',604,322,313,10.65)
 body('从新湾城东出发，X1 直达二楼出发层。从望潮街站坐 10 路来，也在这里下车。两条线随后沿匝道下到一楼，接上走出到达大厅的旅客。\n09 路只停一楼。从帆影汇坐来，去二楼办值机，可以进门换乘电梯。大厅侧门外另有一排小楼，寄存行李、调度巴士的地方都在这里。',604,370,312,607,13.9,23.4)
def terminalplan(i,pts):
 def draw(x,y,w,h):
  p=F['terminal'][i].copy()
  p['grid']=p['grid'][:42];p['h']=42
  p['rooms']=[v for v in p['rooms']if v['y']<42]
  p['objs']=[v for v in p['objs']if v['y']<p['y0']+42]
  def over(xy,r,wxy):
   coremark(*xy(37,31),r*3,r*5,False)
   if i:
    for a in [12.5,44.5]:
     P.line(*xy(a-1.5,42),*xy(a+1.5,42),green,2.6)
     P.poly([xy(a,42),xy(a,44.1)],green,1.02)
     P.path([xy(a-0.53,43.7),xy(a,44.44),xy(a+.53,43.7)],green)
   else:
    for a in [15.5,27.5]:
     P.rect(*xy(42,a-2.5),17*r,5*r,'#697D7B',ink,.62)
     P.rect(*xy(43.1,a-1.44),14.8*r,2.88*r,'#DAE1D6',ink,.52)
  showplan(x,y,w,h,p,north=False,features=pts,loc=(0,0,68,42),over=over)
  P.txt('朝向停机坪',x+w-13,y+h-9,10.6,muted,'bold','right',tracking=.7)
 return draw
def terminal():
 feature('terminal',air,'白帆岛   空港大道',('east_airport',dict(pos=(.5,.535))),'从跑道望向航站楼。弯曲的接送车道接入西南侧入口。','在白帆岛的尽头，去机场的旅客和出海的船只在同一段岸边道别。','从海上看，机场和码头隔着一片水。岸线在这里转了个向，航站楼也跟着转过去，玻璃长墙正对停机坪。两座廊桥从二楼并排伸出来，接到机舱左侧。\n车站和接送车道分居大楼两头。坐地铁来，车门一开就是值机大厅所在的二楼。',where='白帆岛',ht=435)
 add('t1map',air+' · 机场总图',flightmap,2)
 add('doorsT1',air+' · 接送车道与巴士',t1doors,2)
 add('t1rail',air+' · 出发厅两端的车门',terminalcut,2)
 pts=[('出发层车道入口',1.8,20),('两组值机柜台',12,7),('公共楼梯与电梯',26.5,9),('机场快线',66,18.5),('安检通道',30.5,21),('候机区餐饮',26.5,32.5),('01 号登机口',12.5,39.5),('02 号登机口',44.5,39.5),('到达旅客下楼处',38.5,33.5),('贵宾休息室',60.5,35)]
 floorplate('t1depart',air,'隔着玻璃望见停机坪','二楼   出发大厅与候机厅',None,'h_check_in','值机大厅的两组柜台各有三个窗口。','从站台和车道进来的旅客在大厅相遇。电梯和楼梯就设在两组值机柜台之间。托运完行李，转身便能看见通往候机厅的安检通道。\n临窗的一带摆满了长椅。两座登机口中间留出一间小餐厅，靠近车站的那一头是贵宾休息室。',pts,vis=terminalplan(1,pts))
 pts=[('到达层车道入口',2,20.5),('机场巴士与租车',11.5,2.5),('问讯台',14.5,13.5),('接机等候区',23.5,21),('公共楼梯与电梯',26.5,9),('行李提取厅入口',38.5,33.5),('01 号行李转盘',50,15.5),('02 号行李转盘',50,27.5)]
 floorplate('t1arrive',air,'接机的人在长椅那头','一楼   到达大厅',None,shore('luggage2'),'行李提取厅。两条转盘平行摆放，一侧留有放推车的空地。','旅客从廊桥进来，在两座登机口之间下楼。楼梯通向行李提取厅，沿着两座转盘之间的过道往外走，就能望见接机区的长椅。\n巴士和租车柜台靠近侧门。去新城的旅客可直接在一楼门外搭乘 X1，回到海湾中央站。',pts,vis=terminalplan(0,pts))
 add('t1section',air+' · 从候机厅到舱门',gatesection,2)
 pair('t1airside','靠窗的两座登机口','候机厅与廊桥',[(shore('depart'),'窗边的两排蓝椅','候机厅的座位顺着玻璃幕墙排成几组，靠近登机口的两排面对面摆放。天花板上的白色灯带从安检口一直延伸到窗前。'),('pier_jetway','从塔台看向候机厅','塔台旁边，两座玻璃廊桥从候机厅向机坪伸出。屋顶中央一条天窗，一直铺到候机厅的另一头。越过航站楼，还能看见帆影汇露台上撑起的彩伞。')],air,height=293)
def passage():
 mast('绕过白帆岛的南端','帆影码头至外海',vessel)
 x,y,w,h=M,116,476,492
 xy,r=base(x,y,w,h,(1090,-40,1984,1064),style='dark',track=False,buildings=False,road=False,scale=False)
 points=[xy(*p)for p in sea['nav']['route']]
 P.poly(points,paper,2.85);P.poly(points,'#E5914D',1.6)
 for u,v in [points[0],points[-1]]:P.dot(u,v,4.3,bronze,white,1.3)
 for a,b,t in [(1232,638,'帆影码头'),(1458,688,'白帆机场'),(1757,737,'机场东岸'),(1671,342,'东岬'),(1794,49,'外海'),(1336,371,'白帆岛')]:P.label(t,*xy(a,b),white,deep,10.65)
 P.north(x+w-21,y+28,pearl)
 P.line(x+21,y+h-19,x+21+200*r,y+h-19,pearl,.87);P.txt('200 m',x+21,y+h-25,10,pearl,'med')
 x=551
 photo('v_vessel-wake',x,116,366,213)
 caption('离开港池，船舷下的白浪在海面上渐渐散开。',x,352,365)
 body('外海在帆影码头的东北方，船却先朝南去。岸边是机场，跑道沿堤岸一直伸到水边。要等跑道尽头也落在船后，航向才渐渐转到东北。\n经过白帆岛东岸，航路又向外海绕了一道弯。绕到小岛东侧，再调头向西，栈桥就出现在船舷边。岛上只有这一个码头，搭船回城也在这里。',x,400,364,609,13.95,23.45)
def decks():
 mast('两间客舱和一层露天甲板','潮声号   甲板平面')
 ship=sea['vessel'];d=ship['deck'];P.rect(M,116,505,489,calm)
 for i,y in enumerate((167,423)):
  P.txt(('主甲板    客舱','上层    观景甲板')[i],M+21,y-17,13,green,'bold',tracking=.65)
  xy,r,_=axis_map(M+20,y,465,135,(-12.8,-3.6,12.8,3.6))
  w=d['skyEnd' if i else 'end'];v=d['skyEdge'if i else 'edge']
  P.rect(*xy(-w,-v),2*w*r,2*v*r,pearl,ink,.87)
  if not i:
   for a,b in ship['salons']:P.rect(*xy(a,-1.92),(b-a)*r,3.84*r,'#F2E3C7')
   P.rect(*xy(-1.31,3.27),2.62*r,2.88*r,'#93AEB1',ink,.54)
   for j in range(9):P.line(*xy(-1.31,3.49+j*.298),*xy(1.31,3.49+j*.298),white,.55)
   P.label('登船口',*xy(3.18,5),ink,calm,10.6)
  for a,b,c,e,hh,wall in ship['upper' if i else 'lower']:
   if not wall and (b-a)<.47 and (e-c)<.92:continue
   P.rect(*xy(a,c),(b-a)*r,(e-c)*r,'#436161'if wall else '#C5D6CD')
  for bank in ship['benches']:
   if bank['level']!=i:continue
   q=bank['w']/bank['n']
   for j in range(bank['n']):P.rect(*xy(bank['u']-bank['w']*.5+j*q+.03,bank['v']-.305),r*(q-.06),r*.61,green,pearl,.56)
  P.rect(*xy(1.18,-3.42),5.19*r,1.39*r,'#E4B677')
  P.label('坡道',*xy(3.775,-2.725),ink,'#E4B677',10.7)
  if not i:
   for u,t in [(-9.34,'驾驶室'),(-4,'前舱'),(4.43,'后舱')]:P.label(t,*xy(u,0),ink,pearl,10.8)
  else:P.label('观景甲板',*xy(0,0),green,pearl,13.5)
 P.line(M+21,375,526,375,'#A1BDB5',.62)
 for i,(pic,t)in enumerate([('v_vessel-aisle','前舱有两张四人长椅，后舱宽一些，可以坐十人。舷窗下的椅子两两相对，中间空出一条走道。'),('v_vessel-upper','横穿过厅，从船舷旁的坡道上去，三张四人长椅围着观景甲板。坐在遮阳篷下，正好看见船尾的浪。')]):
  y=116+255*i
  photo(pic,581,y,336,157)
  body(t,581,y+184,335,y+233,13.38,21.35)

def islemap():
 mast('栈桥尽头的沙滩','外海   南岸与岛心')
 x,y,w,h=M,116,447,489
 xy,r=base(x,y,w,h,(1730,-8,1896,174),style='gallery',station=False,scale=False)
 def height(x,z):
  return .03+sum(a*max(0,1-((x-u)/b)**2-((z-v)/d)**2)**2 for u,v,b,d,a in [(1810,75,40,43,14.8),(1828,85,29,32,4.1),(1796,96,21,22,2.1)])
 levels={(a,b):height(a,b)for a in range(1766,1861)for b in range(31,123)}
 for n in range(2,17,2):
  edges={}
  for (i,j),hi in levels.items():
   if j==122 or i==1860:continue
   p=[(i,j),(i+1,j),(i+1,j+1),(i,j+1),(i,j)];z=[levels[a]for a in p];points=[]
   for a,b,u,v in zip(p,p[1:],z,z[1:]):
    if (u<n)!=(v<n):
     m=(n-u)/(v-u);points.append(tuple(round(q,3)for q in xy(a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m)))
   if len(points)==2:
    a,b=points;edges.setdefault(a,[]).append(b);edges.setdefault(b,[]).append(a)
  while edges:
   first=next(iter(edges));row=[first];now=first
   while now in edges:
    dest=edges.pop(now);now=next((u for u in dest if u in edges),first)
    if now==first:break
    row.append(now)
   if len(row)>2:P.path(row,mix('#C7DFC0','#70A681',n/17),green,.62)
 P.rect(*xy(1810.5,134),7*r,11*r,earth,ink,.65)
 for q in range(1,11):P.line(*xy(1810.5,134+q),*xy(1817.5,134+q),paper,.52)
 P.label('外海栈桥',*xy(1834,143),ink,pearl);P.label('主丘',*xy(1811,77),ink,pearl)
 P.label('沙滩',*xy(1788,126),green,pearl)
 P.north(x+w-22,y+27)
 P.rect(x+14,y+h-41,25*r+30,30,pearl);P.rule(x+29,y+h-17,25*r,'25 m')
 P.txt('等高距 2 米',x+w-17,y+h-20,10.7,green,'sans','right')
 x=524
 photo(shore('wharf'),x,116,393,239)
 caption('外海的南岸，木栈桥正对着山坡。',x,377,391)
 body('从船上看，整个小岛像一座刚刚浮出海面的山丘。临水只有一圈窄窄的沙滩，南边略宽，木栈桥便搭在这一头。\n从栈桥上岸，坡度很缓，越往里石头越多。最高处偏西，东南侧又隆起一片低坡。回头看，海湾里的高楼早已远去，只剩木栈桥和靠岸的客轮。',x,423,389,605,14.2,23.4)
def seaway():
 feature('seaway',vessel,'帆影码头   外海客轮',('print_ship2',dict(pos=(.5,.51))),'潮声号停靠在帆影汇南面。青绿色的篷顶从岸上也能看见。','出海的路从商场里开始。走过一楼南门，脚下的石材变成了木板。','栈桥的尽头是一座带顶篷的候船亭。透过细长的立柱，可以看见潮声号的两排舷窗。船靠定后，跳板从两间客舱之间落下来。\n潮声号是一艘双体客轮。上层向两端各退了一截，空出一片露天甲板。夏天想吹海风，沿着舷窗往船尾走就好。',where='帆影码头',ht=438)
 add('catamaran','潮声号 · 两道船身，一片甲板',catamaran,2)
 add('ferry','潮声号 · 外海航线',passage,2)
 add('deck','潮声号 · 上下层甲板',decks,2)
 add('offshore','外海 · 南岸与岛心',islemap,2)
def buildingframe():
 mast('五层楼的侧影','南港二期   建筑剖面')
 P.rect(M,116,487,469,calm)
 xy,r,_=axis_map(M+12,128,462,424,(-1.8,-2,21.75,18.5))
 pt=lambda a,b:xy(a,16-b)
 for j in range(5):
  y=j*3.2;rows=[10,6,3,0,0][j]
  for xx in [.38,5.45,10.57,15.65]:P.rect(*pt(xx-.23,y+3.2),r*.46,r*3.2,'#7F9C97')
  for i in range(rows):
   for col in range(7):
    if j==0 and 4<=i<9 and col in (2,3,4):continue
    if i>rows-3 and col>i%3+3:continue
    P.rect(*pt(.7+col*.598+.3*(i%2),y+(i+1)*.254),r*.573,r*.23,'#BB774F')
  P.rect(*pt(0,y+3.2),16*r,r*.2,ocean)
  for i in range(2):
   for a in range(10):
    u=11.6+(.296*a if not i else 2.96-.296*(a+1))
    P.rect(*pt(u,y+i*1.6+(a+1)*.16),r*.30,r*.161,bronze)
  P.line(*pt(14.56,y+1.6),*pt(15.58,y+1.6),bronze,1.75)
  P.txt(['二楼','三楼','四楼','五楼','屋面'][j],*pt(17.1,y+3.08),11.95,ink,'bold')
 P.line(*pt(-1.25,0),*pt(16.9,0),ink,2);P.txt('一楼',*pt(17.1,-.07),11.95,ink,'bold')
 P.txt('混凝土框架',M+22,562,11.4,green,'bold');P.txt('墙体与楼梯',M+132,562,11.4,bronze,'bold')
 caption('沿楼梯展开的剖面。每层高 3.2 米，左侧画出已经砌好的部分墙体。',M,607,485)
 photo(shore('industry'),563,116,354,225)
 caption('从港池上方看工地。塔吊在楼体东侧。',563,363,352)
 body('工地占据了半岛尽头的一角。沿海面排开的四根柱子托住楼板，楼梯在每层中间折回一次。越往上，海面透过柱间的空隙露得越多。\n底层的砖墙已经砌到了窗楣，二、三楼只砌了几排。顶上两层还看不到墙，绿色防护网外，脚手架的斜杆一道道交叉过去。',563,410,351,608,13.86,23.35)
def industry():
 feature('yard',works,'南港工业区   西港施工便道',('pier_yardfront',dict(pos=(.5,.53))),'塔吊下方的五层楼架。西港施工便道沿着岸线通往南港。','南港的西边有一条伸进海里的窄路，路到尽头，一架黄色塔吊高高地探出海面。','从西岸往南看，最容易认出的是吊臂，远看像在海天之间横着画了一笔。沿着这条黄线往下，才看见绿色网布围着的几层楼板。\n西港施工便道把半岛和城区连了起来。临水一侧留作堆场，靠北一侧已经立起五层高的混凝土框架。',where='南港工业区',ht=438)
 add('cranes','南港二期 · 沿着吊臂看南港',cranes,2)
 add('yardsection','南港二期 · 五层楼的侧影',buildingframe,2)
 feature('plant',outer,'白帆北   白帆电厂路',('spire_twin2',dict(pos=(.5,.458))),'白帆岛北岸。冷却塔和圆顶建筑分别靠近北面、东面的海岸。','白帆岛北端没有成排的高楼。两座带红环的白塔，隔着风帆湾就能看到。','从北岸书屋往东，街道经过学校和诊所。再往前，房屋越发低矮，白帆电厂路在尽头朝大海拐去。\n在这里，白帆核电站的轮廓几乎占满了视野。白塔下方是一圈细密的斜撑，旁边两座圆顶更低，腰间各有一道蓝色横带。',where='白帆北',ht=435)
 add('shells','白帆核电站 · 白帆北的海上路标',shells,2)
 pair('whitetowers','塔脚的斜撑与穹顶的竖肋','白帆核电站   海岸景观',[('album_foreland','塔脚的三角形','从北面的海上看，两座冷却塔一前一后。远看贴着地面的一圈黑边，到近处才分得出是一排斜撑。两根一组，撑起塔身下缘，透过一连串的三角形，能看见里面的阴影。'),(dome,'东岸的白色圆顶','转到东岸，最先映入眼帘的是两座白色圆顶。圆顶下的筒身上有一圈很细的竖肋。再往后，蓝色的檐口依次铺过白色平屋顶，与前面一对弧线相接。')],outer,height=308)
def horizonsea():
 chapter('horizonsea','海港与机场','By sea and air','在帆影汇，往楼上走是开往机场的列车，往楼下走是去外海的客轮。两条路沿着同一段海堤分开，一条止于跑道，另一条绕到了白帆岛背后。',('final_planks',dict(pos=(.5,.51))),forest,'帆影码头。玻璃雨棚尽头，客轮在栈桥边停靠。',style=1)
 terminal();seaway();industry()

"""公共汽车线路与路线图"""
from streets import *
from transportart import buslifeart,dataline
allruns=defaultdict(list);fromstop=defaultdict(list)
for a in read('lanes'):
 allruns[a['id']].append(a)
 for st in a['calls']:
  if a['id']not in fromstop[st['name']]:fromstop[st['name']].append(a['id'])
bcols={a['id']:a['color']for a in G['lines']}
bcols['C2']='#AB552A'
def busname(k):return routes[k]['name'].replace(' · ','  ')
def busno(k,x,y,n=19):
 P.txt(k,x,y,n,bcols[k],'demi',w=54)
def net():
 mast('潮湾公交线网','十六条线路   机场与跨海交通')
 xy,r=base(M,112,CW,367,(-64,-33,1555,954),style='mono',scale=False,buildings=False)
 P.clip(M,112,CW,367)
 for i,rs in allruns.items():
  pp=vertices([p[:2]for p in rs[0]['pts']],.8)
  routepath(xy,pp,bcols[i],1.61,[4,3] if i in ('C1','C2')else None,0)
 for _,x,z,*a in B['stops']:P.dot(*xy(x,z),1.56,white,ink,.53)
 P.restore()
 for a in [('old',-39,22,'海角'),('west',-12,29,'西关'),('central',-21,-26,'新湾城'),('banyan',-41,-15,'榕荫里'),('mirror',45,20,'镜湖'),('docks',43,22,'东埠港'),('sail-west',-22,-28,'白帆西'),('sail',50,-3,'白帆站'),('marina',-42,-12,'帆影汇'),('白帆机场 T1',48,26,'白帆机场'),('tide',19,36,'望潮街'),('village',-22,29,'鹭湾'),('harbor',-39,18,'南港')]:placard(xy,*a,n=10.9)
 P.north(R-26,143)
 for j,k in enumerate(routes):
  x=M+j//4*225;y=511+j%4*29
  val=busname(k)
  P.txt(k,x,y,13.2,bcols[k],'demi')
  P.txt(val,x+33,y,12.3,ink,'sans',w=138)
  P.txt(str(P.p('bus'+k)),x+193,y,11.4,bcols[k],'med','right')
  P.link('bus'+k,x-1,y-17,198,24)
def route_num(k):
 ids={'01':([0,3,9],'沿港城大道横穿主城，车窗外先是露天市集，继而是会展西街的高楼。到东埠港站，换海湾线或 08 路都能去白帆岛。'),
 '02':([0,4,7,13],'从榕荫里去镜湖，球赛观众在足球场南广场下车，听音乐会则可坐到镜湖站。去东湾站要选开往东埠北的一程，回程从渡轮路直接到镜湖站。'),
 '03':([0,2,7,10],'海角站开出的小巴先往北，再绕到西关里，最后沿石梯街回到老城。去骑楼和湾心里坐前半程，去花市巷则从西关里上车更近。'),
 '04':([0,3,6,13],'从骑楼街市出发，往钟楼东街方向先到新城北站。想逛夜市，选经榕树街的反向车，第二站就是夜市。'),
 '05':([0,5,7,10],'去清岬警察局，过桥就在青岬桥南下车。再坐一站到鹭湾，可换乘 06 路去渔村西岸。'),
 '06':([0,5,9,12],'在鹭湾站想看西岸，选经青岬桥南到码头巷的车。赶去望潮街，就乘反向车，经渔人街和清岬中段少绕一段路。'),
 '07':([0,4,7,9],'同样一段跨海路，来回景色大不相同。去程绕经白帆站，回程从帆影汇直接上双岛大桥。'),
 '08':([0,2,5,15],'在白帆西站要看清下一站。往岛西路的车去白帆北，往船厂大街的车过桥回主城。'),
 '09':([0,3,5,7],'剧场散场，搭这班车经过码头就到航站楼一层。下车后，乘电梯上楼办理值机。'),
 '10':([0,1,3],'望潮街上车，过了双岛大桥就停在二楼出发厅外。返程在一楼到达厅上车。'),
 '11':([0,4,7,11],'从骑楼广场到鱼行街，路边小店鳞次栉比。到了星河广场，街景渐渐开阔。在新湾城北下车，沿光华路南行即到北门。'),
 '12':([0,5,10,14],'12 路沿会展西街南行。经过足球场、镜湖站，先到中央医院，再到规划展览馆，最后沿湖折回。'),
 '13':([0,5,8,12],'从时代广场去电视塔，选下一站是金廊商业体的小巴。反向车先到星河广场和金融街西，适合直接去镜湖西岸。') }
 v,prose=ids[k]
 a=allruns[k][0];calls=a['calls']
 def draw(x,y,w,h):
  pts=vertices([p[:2]for p in a['pts']],.42);ext=extent(pts);pad=max(21,(ext[2]-ext[0])*.069)
  xy,s=base(x,y,w,h,pads(ext,pad),style='mono',scale=False,buildings=True)
  P.clip(x,y,w,h)
  routepath(xy,pts,bcols[k],2.38,rim=1.67)
  for st in calls:P.dot(*xy(*st['pt']),2.2,pearl,bcols[k],1.02)
  P.restore()
  pins(xy,[(calls[i]['pt'],calls[i]['name'])for i in v],x,y,w,h,bcols[k],8.48)
 return draw,prose,v
def twobuses(a,b,t):
 def page():
  long=a in ('01','11');dd=a in ('03','11','05')
  mast(t,'公交   '+a+'、'+b+('     双向环线可按相反顺序乘坐' if dd else '     按停靠顺序排列'))
  for j,k in enumerate([a,b]):
   draw,prose,sig=route_num(k);calls=allruns[k][0]['calls']
   col=bcols[k];dirs='双向环行' if len(allruns[k])==2 else '循环'
   pins_=str(len(calls))+' 站   '+dirs
   if long:
    x=M+449*j
    busno(k,x,139,23.1);P.txt(busname(k),x+49,138,18.7,ink,'display')
    P.txt(pins_,x+423,139,11.5,col,'sans','right')
    draw(x,157,425,212)
    dataline(x,398,421,calls,sig,col,5,13.55,22.45)
    P.line(x,502,x+425,502,line,.71)
    body(prose,x,539,421,612,13.75,22.1)
   else:
    y=119+j*265;left=(a in ('03','07'))or j==0
    gx=M if left else 502;x=488 if left else M
    if j:P.line(M,y-19,R,y-19,line,.8)
    draw(gx,y,415,227)
    busno(k,x,y+20,22.8);P.txt(busname(k),x+45,y+20,18.1,ink,'display')
    P.txt(pins_,x+421,y+18,11.6,col,'sans','right')
    dataline(x,y+57,425,calls,sig,col,4,13.25,21.86)
    P.line(x,y+139,x+423,y+139,line,.64)
    body(prose,x,y+168,425,y+227,13.65,22.34)
 add('bus'+a,t,page,1);P.alias['bus'+b]='bus'+a
def busarea():
 mast('新湾城的四个下车点','海湾中央站周边')
 x,y,w,h=M,120,497,486
 xy,r=base(x,y,w,h,(518,102,712,296),style='simple',track=False,scale=False,shade=True)
 P.clip(x,y,w,h)
 for name in ['榕树街','会展大道','会展西街','新城南街','光华路','金融街']:
  t=next(q for q in D['roads']if q['name']==name)
  routepath(xy,t['_xy'],'#F8F5EC',r*t['width'],rim=1.3,ed='#789B94')
 P.path([xy(*p)for p in C['bay']],'#44847E',pearl,2)
 for ll in rail:
  if ll['code'] in ('R','B'):
   P.poly([xy(*p[:2])for p in ll['_xy']],mix(rc[ll['code']],paper,.12),1.28,[3.5,2.9])
   for m in ll['stops']:
    if m['hubId']=='central':P.dot(*xy(m['x'],m['z']),3.7,pearl,rc[ll['code']],1.8)
 P.restore()
 P.label('新湾城',*xy(621.1,225.1),white,green,13.1)
 for c,t,q in [('R','海湾线',238),('B','中央线',352)]:
  P.line(q,592,q+20,592,rc[c],1.55,[3,2]);P.txt(t,q+26,596,11.2,ink,'bold');P.link('rail'+c,q-7,577,91,26)
 P.link('newBay',*xy(597,209),105,62)
 for n,pid,rel in [('北门',160,203),('南门',197,239)]:
  a,b=xy(619.46,rel);P.line(a-10,b,a+10,b,gold,3.5)
  P.txt(n,a,b+(-6 if rel==203 else 15),10.4,ink,'bold','center')
 for pt,label in [((566,134.5),'榕树街'),((686,173),'会展大道'),((545,179),'会展西街'),((654,272.5),'新城南街'),((606,170),'光华路'),((553,227),'金融街')]:
  P.label(label,*xy(*pt),muted,pearl,10.4)
 choose=[('11',160,168,'新湾城北'),('X1',65,76,'新湾城东'),('13',197,211,'新湾城南'),('12',179,188,'新湾城西')]
 for j,(code,p1,p2,label)in enumerate(choose):
  p=[B['stops'][n-1][1:3]for n in (p1,p2)]
  for v in p:P.dot(*xy(*v),5.8,bcols[code],pearl,1.12)
  u,v=xy(*p[0]);a,b=[(12,-33),(15,-23),(-14,32),(24,-31)][j]
  P.line(u,v,u+a,v+b,ink,.7);P.label(label,u+a,v+b,bcols[code],pearl,11.25)
 P.north(x+w-22,y+29)
 for j,(nm,lines,s)in enumerate([('新湾城北','11    C1    C2','11 路从骑楼街市驶来，停在榕树街上。沿光华路往南走，前方的广场正对北门。'),('新湾城东','04    X1    C1    C2','会展大道上，去机场的 X1 与经东埠港的 C1 共用站台。去老城乘 C2，要到路对面候车。'),('新湾城南','13','沿新城南街下车，折到光华路向北走。南门临近书市、车库一侧的楼梯。'),('新湾城西','12','站牌在会展西街。循金融街往东走，途中经过办公楼和商铺，街道尽头就是商场西翼。')]):
  xx=575;yy=145+j*122
  P.txt(nm,xx,yy,17.7,ink,'display')
  ex=R
  for key in reversed(lines.split()):
   a=P.txt(key,ex,yy,12.35,bcols[key],'demi','right');P.link('bus'+key,ex-a-5,yy-18,a+10,25);ex-=a+16
  body(s,xx,yy+32,340,yy+88,13.3,21.6,muted)
  if j<3:P.line(xx,yy+99,R,yy+99,line,.65)
def around():
 def view():
  mast('环行海湾','中心环线   C1、C2')
  x,y,w,h=M,116,549,324
  xy,r=base(x,y,w,h,(-93,-34,1515,905),style='mono',buildings=True,scale=False)
  t=allruns['C1'][0];path=[p[:2]for p in t['pts']];routepath(xy,vertices(path,.54),bcols['C1'],2.8)
  for v in t['calls']:P.dot(*xy(*v['pt']),3.75,white,bcols['C1'],1.26)
  for j,(st,dx,dy)in enumerate([(0,0,-30),(1,21,-24),(3,0,25),(6,41,2),(7,9,-24),(9,-36,17),(10,-48,11),(13,34,20)]):
   q=t['calls'][st];placard(xy,q['pt'],dx,dy,q['name'],n=10.35)
  P.north(x+w-17,y+28)
  P.txt('顺时针',M,477,16.8,ink,'display');P.txt('C1',M+77,477,16.6,bcols['C1'],'demi')
  P.txt('逆时针',328,477,16.8,ink,'display');P.txt('C2',405,477,16.6,bcols['C2'],'demi')
  body('从新湾城东先去东埠港，经过白帆岛和清岬岛，往南港、老城方向回到市中心。',M,511,247,612,13.55,22.7)
  body('在新湾城东的另一侧候车，沿站表倒序乘坐。先去骑楼街市和老城，再经南港过桥，往鹭湾看海。',328,511,252,612,13.55,22.7)
  x=631
  P.txt('沿途十七站',x,137,16.8,P.bcol,'display')
  for j,t in enumerate(t['calls']):
   y=171+26.37*j
   if j!=16:P.line(x+5,y-4,x+5,y+22.5,indigo,1.6)
   P.dot(x+5,y-4,3.2,pearl,indigo,.92)
   P.txt(t['name'],x+23,y,12.25,ink)
   transfers=[s for s in fromstop[t['name']]if s[0]!='C']
   P.txt('  '.join(transfers),R,y,10.88,muted,'med','right',w=146)
  P.txt('C1 站序    /    同名站换乘',R,138,11.2,muted,'sans','right')
 add('busC1','中心环线',view);P.alias['busC2']='busC1'
def express():
 def view():
  mast('从市中心直达机场','机场直达线   X1')
  x,y,w,h=M,117,CW,325
  xy,r=base(x,y,w,h,(176,96,1521,898),style='mono',buildings=True,scale=False)
  t=allruns['X1'][0];a,b,c=t['calls'];pts=[v[:2]for v in t['pts']]
  i=min(range(len(pts)),key=lambda j:hypot(pts[j][0]-c['pt'][0],pts[j][1]-c['pt'][1]))
  j=min(range(len(pts)),key=lambda j:hypot(pts[j][0]-a['pt'][0],pts[j][1]-a['pt'][1]))
  if j:pts=pts[j:]+pts[:j];i=(i-j)%len(pts)
  P.clip(x,y,w,h)
  for v,cc in [(pts[:i+1],accent),(pts[i:]+pts[:1],green)]:routepath(xy,vertices(v,.62),cc,2.9)
  P.restore()
  for s,dx,dy,txt in [(a,-32,-19,'新湾城东'),(b,33,-25,'T1 出发层'),(c,34,27,'T1 到达层')]:
   placard(xy,s['pt'],dx,dy,txt,n=11.2);P.dot(*xy(*s['pt']),4.44,ink,white,1.08)
  for i,r in enumerate(D['bridges']):
   p=[mid(u,v)for u,v in zip(*r['axis'])]
   placard(xy,p,[-5,-35,-38][i],[-24,20,-19][i],r['name'],n=10.8)
  P.north(R-22,144)
  for j,(col,name,t)in enumerate([(accent,'去程    新湾城东至出发层','上车后向南，经青岬大桥和双岛大桥抵达航站楼二层。车子一路开到出发厅外，中途不停。从这里再沿专用匝道下到到达层。'),(green,'回程    到达层至新湾城东','提取行李后留在一层，出门找 X1。回城的车走白帆大桥，直接从东埠港进入主城，不经过清岬岛。')]):
   xx=M+j*450;P.line(xx,477,xx+23,477,col,2.8)
   P.txt(name,xx+34,483,17.1,ink,'display')
   body(t,xx,520,412,610,14,23.8)
 add('busX1','机场直达线',view)
def coaches():
 chapter('buses','公共汽车','By bus','去老城，可以坐穿过花市巷的小巴。想看海，就在新湾城东搭一趟中心环线。顺时针先到东埠港，逆时针先去骑楼街市。坐完一圈，三座跨海桥都在窗外。',(road('bus_05_P086_0'),dict(pos=(.5,.70))),indigo,'南港站旁，公交车驶过桥下的路口。',0)
 add('busatlas','全市公交线网',net)
 buslifeart(road('bus_10_P153_3'))
 add('busarea','新湾城的四个下车点',busarea)
 around()
 for a,b,t in [('01','02','从城西到东埠港'),('03','04','老城与夜市'),('11','13','沿榕树街逛商场'),('05','06','鹭湾渔村与湿地'),('07','08','从两岸去白帆岛'),('09','10','往返航站楼')]:twobuses(a,b,t)
 def civicline():
  mast('沿会展西街到镜湖','12 路   会展西街线')
  draw,prose,sig=route_num('12');draw(M,116,392,328)
  busno('12',M,486,24)
  P.txt('全程二十二站',M+51,485,15,ink,'display')
  dataline(M,518,399,allruns['12'][0]['calls'],sig,bcols['12'],5,13.1,21.48)
  photo('spire_station2',468,116,449,243)
  caption('镜湖站外的公交站。02 路与 12 路在这里停靠。',468,382,447)
  body([prose,'看球有两处方便的下车点。去东厅可在镜湖足球场站下车。想和同伴在主入口碰面，选足球场南广场站。'],468,428,446,561,14.1,23.35)
  P.line(468,581,R,581,line,.7)
  linkline('jplaza','足球场南广场',468,608,202)
  linkline('southshore','医院与展览馆',713,608,204)
 add('bus12','会展西街线',civicline)
 express()

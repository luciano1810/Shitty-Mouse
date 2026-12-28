"""地铁导览。线路关系图与海岸走向图采用不同的制图比例。"""
from coaches import *
from editions import railprofile
from transportart import platform_pair
from corridors import bluewater
def arch(n):return 'arch_'+n
railinfo=[
 ('海湾线','两次跨过海峡',railprofile,'从海角站的地下到西关站的高架桥。图中按实际里程排列，纵向放大。','在海角站上车，最初的一段路在地下。出了花市巷，列车升上街面，从湾心里的钟楼后驶过。到东埠港，车窗外的楼房忽然让开，跨海的第一段开始了。\n沿白帆岛由北往南，列车经过剧场区和帆影码头。最后一次过海走的是双岛大桥。晴天时，从这一段能同时看见清岬岛的酒店和白帆岛的客运栈桥。',['老城横街','湾心里，换南北线','新湾城，换中央线','港区与水产街','岛西，转 08、09 路','剧场街与会展片区','帆影汇，换机场快线','换南北线、中央线']),
 ('南北线','从骑楼街市到渔村',road('gdrive'),'南港一带，高架轨道从厂房和仓库之间穿过。','从骑楼站南行，第二站便是西关早市。车窗外正对着湾心里的茶园。列车离开钟楼，越过港城大道和榕荫里的校园，接下来这一片长屋顶便是南港。\n南港到鹭湾之间，青岬大桥的红拱一度高过车顶。列车在岛上转向东，终点望潮街与海湾线共用上层站台。',['换中央线','湾心里，换海湾线','转 02 路往镜湖','车辆厂与港区','渔村，转 06 路','换海湾线、中央线']),
 ('中央线','从镜湖到海峡南岸',bluewater,'东湾站与望潮街站之间，中央线从海峡下穿过。','骑楼站出发，列车过了新城北便转向南。上班的人在海湾中央站出站，楼上就是新城的办公区。带着球票或音乐会门票的人再坐一站，就到镜湖。\n从东湾到望潮街，列车平稳地穿过海底隧道。到站后上楼，能换乘两条沿海的高架线。去芦湾湿地可以再坐一站，到青岬站换 06 路。',['换南北线','转 04、12 路','新湾城，换海湾线','足球场与音乐厅','渡轮路一带','换海湾线、南北线','青岬站北转 06 路']),
 ('机场快线','从码头到航站楼','h_harbour_a_platform','帆影码头站的机场快线站台，另一端通往白帆机场。','帆影码头和机场之间，只有一站路。机场快线从帆影码头站的高处出发，沿弯道缓缓下行。到白帆机场时，站台恰好与二楼出发厅齐平。\n从机场出发，在行李提取厅外乘电梯上二楼即可搭车。到帆影码头后，去主城或清岬岛换海湾线。若要乘船去外海，进帆影汇，下到首层往南走，栈桥就在玻璃门外。',['帆影汇，换海湾线','二层直通出发厅'])]
nodemap={
'old':(94,260,0,-26,'center'),'west':(237,260,-19,-20,'right'),'central':(452,260,19,-20,'left'),'docks':(620,260,0,-26,'center'),'sail-west':(773,260,0,-26,'center'),'sail':(821,329,22,5,'left'),'marina':(821,423,-21,-15,'right'),'tide':(571,491,-21,-18,'right'),
'market':(237,156,-20,5,'right'),'banyan':(237,335,23,5,'left'),'harbor':(237,421,-20,5,'right'),'village':(357,491,0,-23,'center'),
'north':(452,156,22,5,'left'),'mirror':(452,346,-20,5,'right'),'bay':(571,395,22,4,'left'),'cape':(571,544,22,5,'left'),'airport':(877,541,-19,5,'right')}
sviews={'market':'railcross','west':'wanxinli','central':'newBay','marina':'marina','mirror':'mirrorlink','airport':'terminal','tide':'railcross'}
def chart():
 mast('潮湾地铁','四条线路   十七座车站')
 paths_={'R':['old','west','central','docks','sail-west',(821,308),'sail','marina',(753,491),'tide'],
 'G':['market','west','banyan','harbor',(307,491),'village','tide'],
 'B':['market','north','central','mirror',(501,395),'bay','tide','cape'],
 'A':['marina',(877,479),'airport']}
 for ch in ['B','G','R','A']:
  coords=[nodemap[a][:2]if isinstance(a,str)else a for a in paths_[ch]]
  P.poly(coords,paper,10.5);P.poly(coords,rc[ch],6.1)
 for k,(x,y,dx,dy,al)in nodemap.items():
  hub=hubs[k];ju=len(hub['lines'])>1
  P.dot(x,y,8.45 if ju else 5.75,pearl,ink if ju else rc[cd[hub['lines'][0]]],2.26 if ju else 2.2)
  if ju:P.dot(x,y,2.57,ink)
  u=x+dx;v=y+dy
  width=P.txt(hub['name'],u,v,13.45,ink,'bold' if ju else'sans',al)
  front=u if al=='left' else u-width if al=='right'else u-width/2
  dest=sviews.get(k,'rail'+cd[hub['lines'][0]])
  P.link(dest,front-4,v-18,width+8,26)
  P.link(dest,x-10,y-10,20,20)
 for j,l in enumerate(rail):
  xx=M+j*223;cc=rc[l['code']]
  P.line(xx,582,xx+202,582,cc,2.6)
  P.txt(l['code'],xx,611,16.45,cc,'demi');P.txt(l['name'],xx+27,610,13.8,ink,'bold')
  P.txt(str(len(l['stops']))+' 站',xx+199,610,11.7,muted,'sans','right')
  P.link('rail'+l['code'],xx,575,209,47)
 P.txt('线路示意图',M,547,10.6,soft)
 P.dot(M+97,543,5.44,pearl,ink,1.33);P.dot(M+97,543,1.71)
 P.txt('换乘站',M+112,547,10.6,soft)
def perline(i):
 l=rail[i];k=l['code'];info=railinfo[i];name,title,pic,cap,essay,marks=info
 def view():
  mast(name+'　'+title,'地铁   '+k)
  x=615;yy=153;col=rc[k];n=len(l['stops']);dy=min(61,(554-yy)/(n-1))
  photo(pic,M,117,534,252)
  caption(cap,M,390,528)
  body(essay,M,438,528,612,14,23.15,pad=11)
  P.line(x+9,yy-6,x+9,yy-6+dy*(n-1),col,3.05)
  for j,(s,t)in enumerate(zip(l['stops'],marks)):
   Y=yy+j*dy;ju=len(hubs[s['hubId']]['lines'])>1
   P.dot(x+9,Y-6,6.65 if ju else 4.47,pearl,ink if ju else col,1.55)
   if ju:P.dot(x+9,Y-6,2.15)
   P.txt(s['code'],x+31,Y-1,12,col,'demi')
   P.txt(s['name'],x+77,Y,14.4,ink,'bold')
   P.txt(t,x+77,Y+21,11.78,muted,'sans',w=221)
   dest=sviews.get(s['hubId'],'area'+str({'old':1,'docks':8,'sail-west':9,'sail':10,'banyan':5,'harbor':7,'village':12,'north':4,'bay':8,'cape':13}.get(s['hubId'],4)))
   P.link(dest,x,Y-21,288,53)
  if k=='A':
   platform_pair(x+7,292,294,183)
   body('从海湾线换乘机场快线，循紫色标志上楼。两座站台之间相差约四米。',x+8,504,285,608,13.8,23.75)
  if k=='G':
   P.line(x+3,516,R,516,line,.7);body('西关的两座站台相差十二米。南北线在下，海湾线在上。',x+7,553,288,611,13.2,22.2,muted)
  if k=='B':linkline('mirrorlink','镜湖站双馆步行图',x+6,606,292,col)
 add('rail'+k,name+' · '+title,view)
def cross():
 mast('五座换乘站','车站与街区')
 for j,(name,k,codes,marks)in enumerate([
 ('骑楼站','market','G01  B01','两条线路都从这里始发。南北线经西关、南港去鹭湾，中央线从地下向东走，先到新城北。'),
 ('西关站','west','G02  R02','两条高架线在钟楼旁交叉。湾心里四楼通南北线站厅，五楼接海湾线。'),
 ('海湾中央站','central','R03  B03','海湾线在新湾城上方，中央线在地下。站内换乘可乘直梯，出站去商场再按楼层选入口。'),
 ('帆影码头站','marina','R07  A01','从海湾线换乘机场快线要上楼。去客运码头则往下走，穿过帆影汇首层大厅。'),
 ('望潮街站','tide','R08  G06  B06','海湾线与南北线在上层共用站台。回主城可经白帆岛，也可经南港。去镜湖请下到中央线。')]):
  y=119+j*101;u,v=position(k)
  xy,r=base(M,y,179,90,(u-76,v-37,u+76,v+37),style='mono',track=True,scale=False,station=False)
  for l in rail:
   for s in l['stops']:
    if s['hubId']==k:P.dot(*xy(s['x'],s['z']),3.79,pearl,ink,1.11)
  x=246
  P.txt(name,x,y+32,18.3,ink,'display',w=190)
  for m,d in enumerate(codes.split()):P.txt(d,x+43*m,y+62,12.15,rc[d[0]],'demi')
  P.line(413,y+4,413,y+83,line,.63)
  body(marks,446,y+30,457,y+84,13.75,22.93)
  P.link({'market':'area3','tide':'area14'}.get(k,sviews[k]),M,y,CW,89)
def trains():
 chapter('trains','地铁沿线','The metro','从海角到望潮街，海湾线两次跨海。去清岬岛，也可以坐南北线从渔村一侧上岛，或乘中央线从海底穿过。白帆岛南端还有一条只停两站的机场快线。','crossbay_curve6',indigo,'白帆西站以东，海湾线转向南，穿过白帆中心的街巷。')
 add('railmap','地铁线路图',chart)
 add('railcross','五座换乘站',cross)
 for i in range(4):perline(i)

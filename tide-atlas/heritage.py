"""老城的公共空间。地图只标公园、广场、商场和公共交通。"""
from folio import *
from miniature import shell
from arcadestudies import landing
def nhood(k):return 'neighbour_'+k
def oldeye(k):return 'park_'+k
def storediagram(k):
 def show(x,y,w,h):
  v=O['shops'][k];a=v['b'];i,j=a['ix0'],a['iy0']
  b=a['ix1']-i+1;t=a['iy1']-j+1
  objects=[[o['kind'],o['x']-i,o['y']-j,o['w'],o['h']]for o in v['inside']if o.get('floor',0)==0]
  doors=[(6,10),(20,24)]if b>15 else [(4,8)]
  shell(x,y,w,h,b,t,objects,doors)
 return show
def oldparks():
 mast('五处小公园，两座街心广场','步行地图   海角站至关前路')
 x=M;y=119;w=478;h=483
 xy,r=base(x,y,w,h,(-14,-8,114,109),style='mono',track=False,scale=False,buildings=False,shade=False)
 P.clip(x,y,w,h)
 for b in D['roads']:
  if hit(b['_bbox'],(-14,-12,114,109)):
   P.poly([xy(*v)for v in b['_xy']],pearl,r*max(2.9,min(b['width'],4)))
 nx=O['city']['blocksX'];ny=O['city']['blocksY']
 greens=[(2,0),(1,1),(3,2),(0,3),(2,4)];squares=[(3,1),(1,3)];stores=[(0,1),(3,4)]
 for j,(v,z) in enumerate(ny):
  for i,(a,b) in enumerate(nx):
   u,t=xy(a,v);w0=(b-a+1)*r;h0=(z-v+1)*r
   if (i,j)in greens:
    P.rect(u,t,w0,h0,'#B2D2AA')
    P.line(u+w0*.5,t,u+w0*.5,t+h0,'#EDF0D4',r*1.45)
    P.line(u,t+h0*.5,u+w0,t+h0*.5,'#EDF0D4',r*1.45)
    for f,m in [(.25,.24),(.73,.74),(.15,.64),(.7,.26)]:
     P.dot(u+w0*f,t+h0*m,4.9,'#75A581',paper,.81)
     P.dot(u+w0*f-1,t+h0*m-1,2.63,'#99BA8E')
   elif (i,j)in squares:
    P.rect(u,t,w0,h0,'#F0D6A4')
    for k in range(7):P.line(u+3,t+h0*(k+1)/8,u+w0-3,t+h0*(k+1)/8,'#F7E6CE',.67)
   elif (i,j)in stores:
    P.rect(u+2,t+2,w0-4,h0-6,green)
    P.link('mall'if i==0 else 'oldstore',u,t,w0,h0)
   else:P.rect(u+1,t+1,w0-2,h0-2,'#D6D8CC')
 for z,name in zip([2.5,23.5,40.5,57.5,74.5,91.5],['北门横街','茶楼街','钟楼街','绸缎街','油坊街','南门街']):
  u,v=xy(104,z);P.label(name,u,v,ink,pearl,9.28)
 for u,name in [(2.5,'城西路'),(39.5,'石梯街'),(58.5,'街市路'),(77.5,'粮仓街'),(96.5,'关前路')]:
  X,Z=xy(u,103.6);P.label(name,X,Z,muted,pearl,9.37)
 for v,s in [((21,32),'老城商场'),((87,82),'超市')]:
  u,t=xy(*v);P.txt(s,u,t+4,11.4,paper,'bold','center')
 for q in rail:
  if q['code']=='R':P.poly([xy(*v)for v in q['_xy']],rc['R'],1.7)
 P.dot(*xy(*position('old')),4.3,pearl,rc['R'],2.2)
 u,v=xy(4.5,31.66);P.label('海角站',u-17,v+21,rc['R'],pearl,9.6)
 P.restore()
 P.north(x+20,y+23)
 tx=557
 photo((oldeye('northpark2'),dict(pos=(.5,0))),tx,119,360,189)
 caption('街心公园。两条短路在树影下相交。',tx,329,360)
 body('海角站东侧，六条横街从海边一直伸到关前路。街道间距很短，过一条马路就能从小公园走进商场，拐个弯又是下一处空地。\n最宽的公园在西边，长边与绸缎街平行。它东面的广场延续了这段开阔的街景。另一处广场在钟楼街一头，与茶楼街之间的小路相通。',tx,373,356,546,14.2,23.56,pad=10)
 for i,(n,c)in enumerate([('公园','#96BE92'),('广场','#E7C383'),('商场与超市',green),('海湾线',rc['R'])]):
  xx=tx+[0,75,151,268][i]
  if i<3:P.rect(xx,582,11,11,c)
  else:P.line(xx,587,xx+12,587,c,2)
  P.txt(n,xx+17,592,11.64,muted,'sans')
def heritage():
 chapter('heritage','老城街巷','Streets of the old quarter','海角站外，六条横街伸向城东。树下有长凳，路边支起绿白相间的遮阳篷。石梯街那头，鸽子正围着一座小喷泉打转。','clean_all',bronze,'老城区西北角。红瓦沿着海岸排开，绿地散在街坊之间。',1)
 add('oldgrid','老城的公园和广场',oldparks)
 pair('crosstown','树荫下的午后','公园与广场',[(oldeye('westpark'),'绸缎街西段','海角站往南，经过商场，在下一条横街口就能看见一片草地。公园占了整段街角，长椅朝向树荫里的小路。沿着两排花箱往前走，前方的钟楼会从树梢上探出头来。'),(oldeye('square2'),'喷泉边的长凳','公园东面有一座小广场，广场中央是圆形喷泉。过了街就从草地走到石板上，天热时，树下的长凳和喷泉旁的一小片阴凉，都是歇脚的好地方。')],lev=1,height=302)
 P.register('mall','老城商场','老城区 · 海角站东')
 horizon('mall','老城商场','海角站东   钟楼街北侧',('east_mall2',dict(pos=(.5,.6))),'钟楼街北侧。商场的深檐下，橙色长椅朝着街面。',['从海角站步行到钟楼街，先会看见一排长椅。商场的屋檐伸出来，恰好为椅子遮住了太阳。到了傍晚，拎着菜篮的人常在这里坐上一会儿。','商场临街的一面足有三十米长，进深却只有十米。东西两头各开了一扇宽门，隔着一条马路，便能从门口望见北墙边的长排冷柜。'],lev=1,ht=312)
 pair('oldmallhall','长屋里的小夹层','老城商场   扶梯与首层',[(landing,'扶梯尽头','老城商场的扶梯很短，升高两米多就到头了。顶端只有一方小平台，进深还不到两米。站在栏杆边，货架的顶面恰好在脚下，两头的柜台一览无余。'),(storediagram('0,1'),'穿过商场','六张收银台靠南墙一字排开，每对柜台之间都留有过道。人流从两扇门进来，沿着货架转一圈，最后又汇到街边的这排柜台前。')],height=297)
 P.register('oldstore','老城超市','老城区 · 南门街与关前路')
 pair('oldstore','南门街上的老城超市','关前路口',[('folio_shops','街边的小店','从关前路转进横街，街角停着几辆车。车位中间留出一扇大门，手推车就靠在门边。抬眼越过收银台，已经能看到店里最深处那排冷柜。'),('print_cross3','往钟楼去','出门沿关前路向北，下个路口就是油坊街。循着绿色的屋顶往东走，钟楼下的拱廊会越来越近。两条高架线在湾心里的屋顶间交会。')],lev=1,height=313)

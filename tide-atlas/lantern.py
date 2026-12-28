"""中央电视塔。塔身立面、导览剖面与塔楼各层的实测平面。"""
import cutaways as cuts
from folio import *
from editions import arcglass
from trains import arch,road
def rise(n):return 'rise_'+n
TV='中央电视塔'
def bandpoints(x,y,r,a,b,s,t,n=46):
 return [(x+q*r*cos(v),y+q*r*sin(v))for q,ran in ((s,range(n+1)),(t,range(n,-1,-1)))for v in [a+(b-a)*j/n for j in ran]]
def profile(x,y,r):
 # Projection along the local north axis.
 guide=[(0,9.8,-.010),(5.4,9.74,-.013),(11.4,9.56,-.059),(15.8,9.2,-.116),(30,7.06,-.142),(50,5.3,-.046),(69,4.61,-.011),(88,4.42,0),(108,4.82,.062),(119,6,.176),(129,8.33,.232),(136.4,9.21,.028),(136.82,9.22,.014)]
 def rad(h):
  if h>=136.82:return 9.22
  for (v,a,u),(w,b,t)in zip(guide,guide[1:]):
   if v<=h<=w:
    q=w-v;d=(b-a)/q;s=(h-v)/q
    return a+q*s*(u+s*(3*d-2*u-t+s*(u+t-2*d)))
 upper=lambda h:.65+3.67*max(0,1-(h-149.27)/20)**2
 yy=lambda t:y-t*r
 def body_(s,t,a,b,color,rad=rad,l=None):
  pair=[(v,rad(v)*r)for i in range(148)for v in [s+(t-s)*i/147]]
  P.path([(x+u*a,yy(v))for v,u in pair]+[(x+u*b,yy(v))for v,u in pair[::-1]],color,l,.62)
 def rectangle(b,t,w,c):P.rect(x-r*w,yy(t),2*r*w,r*(t-b),c)
 for lo,hi,fn in [(0,136.82,rad),(149.27,169.27,upper)]:
  body_(lo,hi,-1,1,'#96B4B0',fn,ink)
  for f,g,col in [(-.97,.4,'#DBE5DF'),(-.65,.1,'#FBFCF1'),(.32,.76,'#BBD2CA'),(.83,.97,'#61888B')]:body_(lo,hi,f,g,col,fn)
 for a,b in [(.15,5.02),(5.4,11.04),(11.4,15.44),(136.84,140.98),(141.6,145.52)]:
  v=rad((a+b)/2);rectangle(a,b,v,'#507881')
  for i in range(24):
   l=x+v*r*cos(i*pi/24);u=x+v*r*cos((i+1)*pi/24)
   P.rect(u+.12,yy(b-.25),l-u-.24,(b-a-.5)*r,'#375B62'if i<=8 else '#7EA2A5'if i>16 else '#91B4B4',deep,.22)
 for v in [136.82,141.42,146.06]:rectangle(v-.28,v+.22,9.52,brass if v==141.42 else deep)
 rectangle(146,149.34,4.3,ink)
 for i in range(12):
  u=x+7.8*r*cos(i*pi/11);P.line(u,yy(146),u,yy(146.9),ink,.35)
 P.line(x-7.8*r,yy(146.94),x+7.8*r,yy(146.94),ink,.42)
 for h in [149.36,149.66,152,155,158,161,164,167,169.24]:rectangle(h,h+.11,upper(h)+.04,muted)
 for k,t,z in [(169.27,177,.65),(177,186,.48),(186,193,.33),(193,199,.17)]:rectangle(k,t,z,ink)
 P.dot(x,yy(199),1.5,lacquer)
def tvsection():
 mast('剧院巷上空的两圈灯火','南立面与登塔导览',TV)
 P.rect(M,117,380,490,'#E3EDE6');baseY=585;sc=2.24;cx=209
 P.line(69,baseY,235,baseY,muted,.75)
 rows=[(199,'天线尖',0),(146,'露天观景台',-17),(141.5,'云端茶座',0),(137,'环景廊',17),(11.4,'剪辑室',-27),(5.4,'新闻演播厅',-14),(.13,'接待大厅',-2)]
 profile(cx,baseY,sc)
 for j,(h,t,offset)in enumerate(rows):
  y=baseY-h*sc;u=cx+(2 if j==0 else 21.4)
  P.poly([(u+3,y),(245,y+offset),(262,y+offset)],muted,.66);P.dot(u+2,y,1.63,bronze)
  P.txt(t,269,y+offset+3.78,11.45,ink,'bold')
  P.txt(fmt(h)+' m' if h>1 else '街面',402,y+offset+3.78,11.4,green,'med' if h>1 else 'sans','right')
  if j:P.link('tvF'+str(7-j),259,y+offset-11,148,24)
 for z in [50,100,150,199]:
  v=baseY-z*sc
  P.line(83,v,94,v,muted,.5);P.line(94,v,145,v,line,.52,[3,2]);P.txt(fmt(z),78,v+3,10,muted,'med','right')
 P.line(92,baseY,92,baseY-199*sc,muted,.45)
 P.txt('m',69,baseY-6,10.2,soft,'med')
 photo('line_tower6',458,117,459,236)
 caption('观景廊和茶座上下相邻，外面各有一圈通高的玻璃窗。',458,375,457)
 body('剧院巷的塔门离人行道只有几步。塔座呈椭圆形，三层玻璃墙之间，只露出两道细窄的银边。再往上，银色塔身慢慢收细，到离地八十八米处，直径已不足九米。\n观光电梯从三楼的剪辑室外出发，再停靠时，门外就是俯瞰全城的环景廊。从那里向上，茶座和露天平台各高四米半。平台正中是天线座，再往上五十三米，才到那盏红色的塔灯。',458,417,457,607,14,23.5)
def tvplan(i,pts):
 p=F['tvTower'][i]
 def draw(x,y,w,h):
  a,b=C['tvtower']['radii'][i];s=min((w-55)/(a*2),(h-55)/(b*2))
  X=x+w/2;Y=y+h/2
  xy=lambda u,v:(X+(u-10)*s,Y+(v-11)*s)
  P.rect(x,y,w,h,'#E4EDE7')
  P.ellipse(X+3,Y+4,a*s,b*s,'#C3D4CE')
  P.ellipse(X,Y,a*s,b*s,slab,ink,1.29)
  if i!=5:
   P.ellipse(X,Y,(a-.19)*s,(b-.19)*s,None,'#77A79F',.76)
  for n in range(60 if i==5 else 48):
   t=n*pi/(30 if i==5 else 24);c=cos(t);d=sin(t)
   P.line(X+c*a*s,Y+d*b*s,X+c*(a-.34)*s,Y+d*(b-.34)*s,wall,.57)
  def br(r1,r2,s0,s1,c,edge=None):P.path(bandpoints(X,Y,s,s0*pi/180,s1*pi/180,r1,r2),c,edge,.54)
  if i==0:
   br(5.65,6.08,0,360,'#E9DDBF')
   br(4.3,5.35,-100,-32,'#D9AE72',brass)
   P.line(X+a*s,Y-1.35*s,X+a*s,Y+1.02*s,slab,3)
   P.path([(X+a*s+3,Y),(X+a*s+16,Y-5),(X+a*s+16,Y+5)],lacquer)
  if i==1:
   t=C['tvtower']['stage']
   P.ellipse(*xy(t['x']-717,t['z']-185),s*t['rx'],s*t['rz'],'#ECDCBF',brass,.78)
   P.line(*xy(10,.61),*xy(10,7.48),'#51879A',1.2)
  if i==3:
   br(5.28,5.38,0,360,brass)
   for j in range(120):
    t=j*pi/60
    P.line(X+s*5.38*cos(t),Y+s*5.38*sin(t),X+s*(5.46+.22*(j%15==0))*cos(t),Y+s*(5.46+.22*(j%15==0))*sin(t),brass,.48)
   for j in range(5):br(6,8.45,27+j*9,36+j*9,'#BAE0E2'if j%2 else '#ADD2D9',sky)
   for t in (10,99,239):
    r=t*pi/180
    P.dot(X+7.85*s*cos(r),Y+7.85*s*sin(r),s*.24,bronze,ink,.45)
  if i==4:br(5.05,5.15,0,360,brass)
  for t in p['fittings']:
   q=t['type'];dx=t.get('w',0);dz=t.get('d',0)
   if q=='core' or t.get('low',0)>1.88 or (i==0 and q=='reception') or (i==3 and q in ['table','city']):continue
   u,v=xy(t['x']-717,t['z']-185)
   if t.get('round')or q in ['plant','post','pedestal']:
    P.ellipse(u,v,dx*s/2,dz*s/2,'#97BE90'if q=='plant'else earth,wall,.4);continue
   theta=t.get('yaw',0)
   if theta:
    P.c.saveState();P.c.translate(u,H-v);P.c.rotate(math.degrees(theta));P.c.translate(-u,-H+v)
   objectshape(q,u-dx*s/2,v-dz*s/2,dx*s,dz*s,.43)
   if theta:P.c.restoreState()
  if i==3:
   u,v=xy(2.96,11);P.dot(u,v,1.22*s,'#D4E4D2',brass,1.21)
   for j in range(4):P.line(u-1.2*s,v+(j-1.5)*s*.38,u+1.2*s,v+(j-1.5)*s*.38,green,.4)
  P.rect(X-3*s,Y-3*s,6*s,6*s,wall,ink,.77)
  coremark(*xy(7,12),3*s,2*s,True);coremark(*xy(10,8),3*s,6*s,False)
  for j,(_,u,v)in enumerate(pts):P.marker(j+1,*xy(u,v),8.6)
  P.north(x+w-21,y+28);P.rule(x+17,y+h-12,s*3,'3 m')
 return draw
def tpage(i,t,pic,cap,text,marks):
 p=F['tvTower'][i];tag='一楼   临街大厅' if i==0 else ['一楼','二楼','三楼','四楼','五楼','六楼'][i]+'   '+fmt(p['floorY'])+' 米'
 if i in [0,3,5]:
  floorplate('tvF'+str(i+1),TV,t,tag,p,pic,cap,text,marks,vis=tvplan(i,marks))
  return
 def circle():
  mast(t,tag,TV)
  a,b=(M,561) if i!=2 else (436,M)
  photo(pic,a,116,481,278)
  caption(cap,a,416,481)
  body(text,a,461,477,612,14.01,23.27,pad=10)
  tvplan(i,marks)(b,116,356,334)
  listing(marks,b,487,362,2,26.2,11.84)
  P.line(b,579,b+356,579,line,.71)
  linkline('tvsection','中央电视塔剖面',b,605,356,indigo)
 add('tvF'+str(i+1),TV+' · '+t,circle,2)


def tower():
 P.register('tvTower',TV,'海湾新城 · 剧院巷')
 def opener():
  P.exempt=True
  photo('pier_beacon',0,0,488,H)
  P.txt('海湾新城     剧院巷',532,66,12.1,bronze,'bold',tracking=1.14)
  headline(TV,530,135,371,41)
  body('电梯里，四楼的按钮旁边标着一个让人意外的数字。',533,190,354,248,18.8,32,muted,'song')
  P.txt('137',530,324,70,deep,'light')
  P.txt('米',664,323,21,green,'display')
  P.line(533,354,910,354,line,.71)
  body('登中央电视塔，最好从剧院巷东面的街口走来。离得近，眼前只剩一座圆角玻璃楼，退远一些才能望到高处的两圈窗。\n塔下的三层楼里，新闻从采编室送进演播厅，摄像机拍下的影像在楼上剪辑、归档。再上一层，隔着一百多米高的塔身，就是全城视野最开阔的地方。',533,396,368,583,14.4,24.8,pad=13.6)
  linkline('tvsection','登塔导览',533,633,370,bronze)
  P.txt(str(P.num),910,661,10.5,ink,'demi','right');P.link('buildindex',523,30,365,114)
 add('tvTower',TV,opener)
 add('tvsection',TV+' · 剧院巷上空的两圈灯火',tvsection,2)
 add('tvdoor','中央电视塔 · 演播厅上下',cuts.towerbase,2)
 tpage(0,'摄像机前的圆形展台','spire_west','西侧的影像档案。每台摄像机各占一座浅色展台。','接待台的对面，三台带着长镜头的摄像机同向排开，机身架在细细的三脚架上。这里是潮湾影像档案在街面上的一处小展厅。\n地面嵌着几道同心圆弧，跟着铜线走，可以绕回东门。西窗两端各摆着一张弧形长凳，正好用来等人。',[('东门',18.7,10.5),('接待台',12.45,7),('电梯厅',8.5,14.65),('影像档案',2.55,11)])
 tpage(1,'演播厅的两面',arch('mixer'),'导播台。隔着玻璃可以直接看到演播区的摄像机。','二楼北面，一道玻璃把导播室和新闻演播厅分开。演播桌的背后立着灯墙，桌前两台摄像机分别对着主播。隔壁的导播员既能看监视器，也能直接看见棚内的情形。\n电梯厅朝南，编辑部在门外。东西两边分别留有小桌，供同事商议选题。',[('演播厅',13.65,5.46),('摄像机',13,2.6),('直播导播室',6.4,4.59),('新闻编辑部',10,18.56),('茶水间',3.64,15.4),('录音间',17.28,11.8)])
 pair('tvteam','晚间新闻开场前','二楼   新闻中心',[('spire_studio','演播桌前的机位','「潮湾晚报」的演播桌背后，橙色的落日映着深蓝色的城市剪影。两台摄像机一前一后，分别对着弧形桌后的两个座位。'),(arch('news'),'窗边的编辑部','走到演播厅背面，玻璃窗沿塔座转了半圈。编辑们的工作台排在南窗下，座位靠里，电脑与资料夹靠窗。朝南的光线几乎能照到电梯口。')],TV,height=287)
 tpage(2,'母带架之间的剪辑室',arch('edit'),'三楼的窗边。剪辑台后方的高柜用来存放母带。','三楼一共有四组剪辑台，每组三个席位，坐下来面对窗户，转过身就是环绕楼梯的走廊。南北两面留下的整段墙边都用来存放影像资料。\n这里是塔座的最高一层。上面的塔身渐渐收细，直到电梯再度开门，眼前才重新出现一整圈玻璃。',[('北侧资料柜',10,2.7),('东侧剪辑台',16.22,7.3),('南侧资料柜',10,19.35),('西侧剪辑台',3.75,15)])
 tpage(3,'玻璃步道的弧线','line_glass7','沿东南面的栏杆，可以看见脚下的海湾。','环景廊的地面有一圈铜制刻度，正北方向标着一道红线。站在西窗先看沙盘，再走到东南面，脚下的石色地板会换成透明玻璃。\n这段步道占圆周的八分之一，从内沿到外沿宽约两米半。要是想从容地辨认远处的岛屿，窗边还有三架望远镜。',[('城市沙盘',2.96,11),('玻璃步道',14.83,16.38),('东侧望远镜',17.73,12.35),('南侧望远镜',8.76,18.75),('西北侧望远镜',5.99,4.29),('临窗长凳',15.5,5.8)])
 add('tvtable','中央电视塔 · 玻璃廊、茶座与露天平台',cuts.towerhead,2)
 tpage(4,'六张临窗小桌','line_teaC','傍晚的云端茶座。临窗的两人桌上方垂着吊灯。','五楼只有十二个座位。六张双人桌沿窗错开，橙色和深青色的椅子各围一张小圆桌，彼此之间用绿植隔开。西面的茶吧靠近塔心，把最好的窗景留给了茶客。\n早上八点四十五分，茶座先于环景廊开门。晚上九点露天平台关闭之后，这里还可以再坐一小时。',[('茶吧',5.5,11),('北窗',11.95,4.1),('东窗',16.22,9.3),('南窗',10.24,18.1)])
 tpage(5,'绕天线走一圈',detail('deck'),'平台外沿的金属栏杆。木长凳顺着圆弧摆放。','走到六楼，头顶第一次没有了屋檐。天线座居中，四张弧形长凳环绕着它。沿金属栏杆走完一圈，约有四十九米。\n这里比环景廊再高九米。晴天朝东南望，能看到白帆机场伸向海面的跑道。西侧是塔楼最密集的海湾新城。',[('天线座',10,10.8),('东南长凳',14.23,14.95),('西南长凳',5.6,14.1),('北侧栏杆',10,3.82)])
 horizon('tvcoast','从电视塔望向白帆岛','六楼   东南眺望','pier_balcony','白帆大桥的另一端，白帆之门在右，航海中心在左。机场的跑道沿岛岸伸向远海。',['从塔上望过去，白帆大桥正好指向两座高楼中间。桥头的白帆之门最近，南北两翼一高一低，楼顶的两片白边像一对张开的帆。','顺着剧场街往东看，航海中心的弧窗朝着港湾。再往远处，笔直的跑道沿着岸线伸向岛的另一头。'],TV,ht=338)
 add('tvwest','中央电视塔 · 站在一百四十六米高处',sightlines,2)

def sightlines():
 mast('站在一百四十六米高处','六楼   露天平台','中央电视塔')
 photo('pier_exchangeview',533,116,384,245)
 caption('西南方的环贸中心。越过塔尖，西岸的海面被夕阳照亮。',533,383,382)
 body('从西侧栏杆向左看，环贸中心的塔尖几乎与眼睛齐平。塔尖离街面约一百四十七米，比脚下的平台只高出一米。再往西北看，老城里还有一座绿顶的钟楼。',533,427,380,538,14.1,23.2)
 body('转向南面，音乐厅和足球场分列镜湖两岸。顺着水面望向城外，远处的海峡又宽了起来。',533,551,380,616,14.1,23)
 x=M;y=116;u=269;v=351;r=157
 P.rect(x,y,460,462,'#E5EEE9')
 def pt(a,l):
  return u+l*math.sin(a*pi/180),v-l*math.cos(a*pi/180)
 P.dot(u,v,r+15,pearl,'#A7C2BC',.84)
 for a in [0,90,180,270]:P.line(u,v,*pt(a,r+5),line,.73)
 for l in [r*.32,r*.63,r]:
  P.dot(u,v,l,None,'#A6BFB7',.61)
 for i in range(180):
  a=2*i
  P.line(*pt(a,r-(6 if i%5==0 else 2.4)),*pt(a,r+2),green if i%5==0 else '#A1B6B2',.74)
 for a,t in [(0,'北'),(90,'东'),(180,'南'),(270,'西')]:
  X,Y=pt(a,r+33);P.txt(t,X,Y+4,12.19,indigo,'bold','center')
 origin=bw(byname[TV])
 for n,k,l in [('曙光塔','high曙光塔',92),('白帆之门','high白帆之门',97),('城市音乐厅','musicHall',91),('镜湖足球场','stadium',116),('环贸中心','high环贸中心',100),('湾心里','wanxinli',105),('南湾酒店','high南湾酒店',105)]:
  a,b=bw(byname[n]);angle=math.degrees(math.atan2(a-origin[0],origin[1]-b))%360
  c=green if n not in ['环贸中心','白帆之门']else bronze
  P.line(u,v,*pt(angle,r-9),c,.91)
  P.dot(*pt(angle,r-9),2.55,c)
  xx,yy=pt(angle,l)
  P.rect(xx-32.7,yy-16,65.4,32,pearl)
  P.txt(n,xx,yy-1,11.84,ink,'bold','center')
  P.txt(str(round(angle))+'°',xx,yy+12,10.9,c,'demi','center')
  P.link(k,xx-34,yy-16,68,34)
 P.dot(u,v,18,deep,brass,1.25);P.dot(u,v,5.1,paper)
 P.path([(u,v-15),(u-3.2,v-6),(u+3.2,v-6)],gold)
 caption('以塔心为原点，正北为 0°，方位角按顺时针方向标注。',x,607,460)

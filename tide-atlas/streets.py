"""街道、道路立交、桥梁与跨海通道。"""
from folio import *
from editions import bridgeplate,supports
from corridors import viaduct
def road(n):return 'road_'+n
def routepath(xy,pts,c,width=2,dash=None,rim=1.8,ed=pearl):
 q=[xy(*p[:2])for p in pts]
 if rim:P.poly(q,ed,width+rim)
 P.poly(q,c,width,dash)
def placard(xy,pt,dx,dy,t,cc=ink,n=10.7,reopen=None):
 a,b=xy(*position(pt))
 if dx or dy:P.line(a,b,a+dx,b+dy,ink,.66);P.dot(a,b,2.4,ink,white,.52)
 P.label(t,a+dx,b+dy,cc,pearl,n)
 if reopen:
  w=size(t,'bold',n)+14;P.link(reopen,a+dx-w/2,b+dy-11,w,23)
def flow(x0,y0,x1,y1,col=green,ww=1.5,h=4):
 a=math.atan2(y1-y0,x1-x0);P.line(x0,y0,x1-math.cos(a)*2,y1-math.sin(a)*2,col,ww)
 P.path([(x1,y1)]+[(x1-h*1.92*cos(a+t*.51),y1-h*1.92*sin(a+t*.51))for t in [-1,1]],col)
def roadchart():
 mast('从主城到两座岛','干道与高架')
 x,y,w,h=M,115,CW,405
 xy,r=base(x,y,w,h,(-78,-15,1584,943),style='mono',buildings=False,scale=False)
 P.clip(x,y,w,h)
 for u in D['roads']:
  if u['class']=='arterial':routepath(xy,u['_xy'],'#74A6A3',1.37,rim=1.1)
 for u in D['highways']:
  if u['kind']=='deck':routepath(xy,u['_xy'],'#AC5029',2.07,rim=1.46)
 for u in D['highways']:
  if u['kind']=='ramp':routepath(xy,u['_xy'],'#B86E40',.97,rim=0)
 P.restore()
 a=[((37,41),0,0,'老城'),('新湾城',26,-22,'海湾新城'),('docks',-28,-35,'东埠港'),('mirror',3,-34,'镜湖'),((130,570),-19,34,'南港'),('village',-37,27,'鹭湾'),((1311,151),0,0,'白帆北'),('sail',-5,-33,'白帆中心'),('帆影汇',-9,34,'帆影码头'),('白帆机场 T1',30,-15,'白帆机场'),('tide',-33,27,'望潮街')]
 for v,dx,dy,label in a:placard(xy,v,dx,dy,label,n=11)
 for i,(m,offset)in enumerate(zip(D['bridges'],[(-10,-25),(-38,15),(-31,-21)])):
  placard(xy,tuple(map(lambda p:sum(p)*.5,zip(*m['axis']))),*offset,m['name'],bronze,11.4,'bridge'+str(i+1))
 P.north(R-25,139)
 for i,(c,t)in enumerate([('#74A6A3','地面干道'),('#AC5029','高架与跨海桥')]):
  px=M+144*i;P.line(px,548,px+27,548,c,2.5);P.txt(t,px+38,552,11.8,ink,'sans')
 body('港城大道横穿主城。往东过白帆大桥，沿岛上高速往南，再经双岛大桥和青岬大桥回到南港，正好绕内海一周。',M,586,CW,618,13.6,22,muted)
def junctions():
 mast('九处立交的转弯方式','主城与两岛')
 for i,d in enumerate(D['junctions']):
  x=M+i%3*296;y=115+i//3*169
  ex=pads((d['x']-48,d['z'],d['x']+48,d['z']),46)
  base(x,y,282,118,ex,highway=True,style='simple',scale=False)
  nm={'partial-cloverleaf':'部分苜蓿叶式','diamond':'菱形','terminal':'航站楼接线','directional':'定向式'}[d['type']]
  P.txt(d['name'].replace(' · ','与'),x,y+141,13.6,ink,'bold',w=180)
  P.txt(nm,x+280,y+141,11.75,muted,'sans','right',w=94)
def bridge_list():
 def drawing():
  mast('三座桥的侧影','海湾桥梁   立面示意')
  for i,b in enumerate(D['bridges']):
   y=237+i*153;x=M;c=[green,bronze,indigo][i];u=x+179;r=2.35;ww=b['length']*r
   P.txt(b['name'],x,y-70,19.3,ink,'display')
   P.txt(['斜拉桥','拱桥','连续梁桥'][i],x,y-42,12.6,c,'bold',tracking=1.1)
   P.txt('连同引道约 %d 米'%round(b['length']),x,y-16,11.85,muted)
   P.link('bridge'+str(i+1),x,y-101,173,112)
   P.line(u-6,y+1,R-8,y+1,'#699C9F',.9)
   for j in range(14):
    a=u-4+j*49;P.line(a,y+5,a+17,y+5,'#9EBDB6',.6)
   for f in [0,1]:
    end=u+f*ww;side=(1 if f else -1)
    P.path([(end-side*32,y-3),(end-side*24,y-14),(end+side*8,y-14),(end+side*8,y-3)],'#CDC2A5')
   deck=y-16
   for k in supports(i,b):
    s=u+ww*k
    P.rect(s-1.7,deck,3.4,16,'#668589')
    P.rect(s-4.5,deck+2,9,2.4,'#668589')
   P.rect(u,deck+9,ww,2.8,'#416570');P.rect(u,deck,ww,3.5,c)
   P.line(u,deck-6,u+ww,deck-6,ink,1.1)
   for j in range(1,round(ww/42)):
    s=u+ww*j/round(ww/42);P.line(s,deck,s,deck-5.6,ink,1.26)
   if i==0:
    for t in [.355,.645]:
     a=u+t*ww
     for sign in [-1,1]:
      rng=.295 if sign*(t-.5)>0 else .132
      for z in range(1,10):
       P.line(a,deck-r*(14.3+8.5*z/9),a+sign*rng*ww*z/9,deck,green,.64)
     P.rect(a-1.65,deck-23.3*r,3.3,23.3*r,ink)
     P.dot(a,deck-23.5*r,1.55,accent)
   if i==1:
    l,r1=u+.238*ww,u+.762*ww
    pt=lambda j:(l+(r1-l)*j,deck+r*(.53-19.8*sin(pi*j)))
    P.poly([pt(j/84)for j in range(85)],accent,3.7)
    for j in range(1,14):
     a,h=pt(j/14);P.line(a,h,a,deck,accent,.83)
   if i==2:
    for j in range(12):
     a=u+j*35+155;P.line(a,deck-7,a,deck-10,ink,.55)
   for j in range(4):
    s=u+(.26+i*.12)*ww+j*11.9
    P.rect(s,deck-10.7,11.1,4.1,pearl,ink,.42);P.rect(s,deck-9.6,11.1,1.6,rc[cd[b['railLine']]])
   start,end=[('东埠港','白帆西'),('南港','鹭湾'),('望潮街','帆影码头')][i]
   for xx,lab,align in [(u,start,'left'),(u+ww,end,'right')]:P.txt(lab,xx,y+25,10.9,soft,'sans',align)
  caption('三图横向比例相同。桥面和轨道的高度略作夸张，便于分辨。',M,614,CW)
 add('spans','三座桥的侧影',drawing)
 rows=[
 ('东埠港与白帆岛',bridgeplate(0),'folio_landfall','两座桥塔从桥面升起，顶部向内收。斜拉索由低到高散开，靠岸的一束较长，桥心一侧的索较短，两座塔之间便留出了一段开阔的水景。','从东埠港站坐海湾线，出了港区就上桥。向北看，主城岸线向远处伸去。列车一靠近白帆西站，岛上的密集街屋便遮住水面。','08 路、两条中心环线和回城的机场直达车走下层。上层接港城高架与白帆高速。'),
 ('南港与鹭湾',bridgeplate(1),'folio_redarch','青岬大桥从南港向东南伸去，红色拱肋从两边缓缓抬升，在海峡上画出一道弧。细长的吊杆把拱与桥面连在一起，颜色与对岸的红瓦屋顶相应。','南北线过了南港站，紧接着便是这段海景。靠近南岸，能望见环海公路顺着水边转弯，列车则在渔村东面的鹭湾站停靠。','05 路和中心环线从下层进村。去机场的 X1 经上层越过海峡，往东接环岬高速。'),
 ('望潮街与帆影码头',bridgeplate(2),'pier_twoisles','从望潮街看，往白帆岛的桥几乎贴着地平线伸展开来。桥墩之间，一对对蓝色斜撑连着上下两层桥面。这座外形最平缓的桥，恰好也是三座桥里最长的一座。','海湾线在帆影码头与望潮街之间第二次跨海。从岛南的商场和栈桥出发，下一站就是清岬岛东岸的旅店与剧院。','07 路和中心环线走下层。前往机场的 10 路和 X1 从上层驶向送机匝道。')]
 for i,info in enumerate(rows):
  b=D['bridges'][i];nm=b['name']
  def view(i=i,info=info,b=b,nm=nm):
   loc,im,other,a,t,m=info
   mast(nm,loc)
   photo(im,M,115,551,276)
   photo(other,606,115,311,276)
   x=M;y=418
   ll=localmap(pads(extent(b['axis']),18),track=[cd[b['railLine']]],high=True,style='simple',scale=False)
   xy,sc=ll(x,y,268,159)
   for q in b['axis']:P.dot(*xy(*q),3.42,ink,white,.83)
   P.txt(['海湾线    东埠港至白帆西','南北线    南港至鹭湾','海湾线    望潮街至帆影码头'][i],x,601,11.9,muted,'sans')
   body([a,t],339,436,329,611,13.6,22.6,pad=11.2)
   P.line(692,424,692,600,line,.59)
   P.txt('过桥的公交车',712,442,15.8,bronze,'display',w=202)
   body(m,712,478,201,611,13.4,22,muted)
  add('bridge'+str(i+1),nm,view,2)
def streets():
 chapter('roads','街道与跨海桥','Streets and bridges','从城西的横街转上港城大道，车窗外的店面渐渐换成成排的办公楼。路到东埠港，沿码头抬高，与海湾线并肩越过白帆大桥。',('pier_threeports',dict(pos=(1,.5))),bronze,'从白帆岛回望东埠港，桥塔的影子落在海峡里。',1)
 add('roadmap','主干道与高架路网',roadchart)
 pair('streets','老城的路口','石梯街与花市巷',[
 ('spire_road3','石梯街与花市巷','石梯街从老城商场东头穿过几条横街，在花市巷口只有三米宽。两边店面几乎伸手可及，脚下却有一整列地铁从西向东驶过。'),
 (viaduct,'列车驶出老城','海湾线出了海角站，先向南，再转向东。从花市巷往东看，先从护栏边露出来的是车顶。等整列车驶出地面，前方已经是西关站的高架桥。')],lev=1,height=293)
 def spine():
  mast('横穿主城的三条路','东西向道路   由北向南依次排列')
  rows=[('榕树街','文具店、书店和商场散在路两旁。11 路沿街经过骑楼广场、鱼行街和星河广场，再往东开到新湾城北。',green),('港城大道','西关里和东埠港之间的长街。港城高架在主城中段与大道相伴，地面的公交沿途停靠市集、办公区与车站。',bronze),('南港大道','西段连接厂区，向东经过学校和住宅，到了镜湖一带，与图书馆、档案馆和医院附近的街巷相接。',indigo)]
  x,y,w,h=M,116,CW,300
  xy,r=base(x,y,w,h,(-15,27,1034,623),style='mono',scale=False,buildings=True)
  for j,(name,t,c)in enumerate(rows):
   u=next(t for t in D['roads']if t['name']==name)
   routepath(xy,u['_xy'],c,2.7)
   tx=x+302*j;P.line(tx,453,tx+23,453,c,2.8);P.txt(name,tx+35,459,18.5,ink,'display')
   P.txt(str(round(u['length']))+' m',tx+264,457,13,c,'med','right')
   body(t,tx,495,264,594,13.65,23.2,muted)
  for a,b,n in [(70,79,'老城'),(317,78,'骑楼街市'),(651,198,'海湾新城'),(172,422,'西关里'),(721,426,'镜湖'),(156,582,'南港'),(951,292,'东埠港')]:
   P.label(n,*xy(a,b),n=10.6)
  P.north(R-23,144);P.rule(x+16,y+h-15,r*100,'100 m')
  linkline('southbound','纵贯主城的三条街',M,612,255,bronze)
 add('arteries','横穿主城的三条路',spine)
 add('southbound','纵贯主城的三条街',nsroutes)
 add('ringroads','环湖西路与环湖东路',ringroads)
 horizon('fly','东埠立交','港城高架与东岸高架',road('east'),'东埠港西侧。直行车道跨过路口，转弯的匝道在桥旁围出弧形的空地。',[
 '从海湾新城去白帆岛，先到东埠立交。东西向的港城高架直指跨海桥头，东岸高架从北边来，在这里折向镜湖和南港。','桥墩之间的地面街道保留了通向码头的路口。坐 01 路去东埠港，沿途能看见匝道一次次从头顶盘旋过去。'],lev=1,ht=320)
 add('junctions','九处立交',junctions,2)
 bridge_list()


def nsroutes():
 mast('纵贯主城的三条街','从西到东   中街、新城大街与东埠大道')
 x=M;y=114;w=554;h=421
 xy,r=base(x,y,w,h,(0,-8,993,625),style='mono',scale=False,buildings=True,station=False)
 names=['中街','新城大街','东埠大道'];cols=[green,bronze,indigo]
 d={b['name']:b for b in D['roads']}
 P.clip(x,y,w,h)
 for n in ['榕树街','港城大道','南港大道']:
  routepath(xy,d[n]['_xy'],soft,1.12,[3,2],.97)
 for n,c in zip(names,cols):
  u=d[n];routepath(xy,u['_xy'],c,3.03)
  for pt in [u['_xy'][0],u['_xy'][-1]]:P.dot(*xy(*pt),3.66,pearl,c,1.56)
 for n,a,b in [('榕树街',319,134.5),('港城大道',350,330),('南港大道',368,536)]:
  P.label(n,*xy(a,b),ink,pearl,10.29)
 for n,a,b in [('老城',92,42),('骑楼街市',344,66),('西关里',133,413),('南港',139,562),('海湾新城',670,104),('镜湖',717,438),('东埠港',931,218)]:
  P.label(n,*xy(a,b),ink,paper,10.83)
 for j,(k,n,a,b,dx,dy) in enumerate([('wanxinli','湾心里',216,96,-35,-1),('bus03','书院路',212.9,250,32,-5),('bus01','新城大街站',490,334.9,48,17),('railB','新城北站',521.79,25.5,46,7),('bus02','水产街',862,268,-32,0),('fly','东埠立交',866,330,-44,13),('railG','榕荫里站',228,432,38,1)]):
  placard(xy,(a,b),dx,dy,n,cols[[0,0,1,1,2,2,0][j]],10.15,k)
 P.restore()
 P.north(x+w-22,y+33);P.rule(x+14,y+h-14,r*100,'100 m')
 for j,n in enumerate(names):
  u=xy([216,522,866][j],0)[0];c=cols[j]
  P.line(u-10,y+21,u+10,y+21,c,2.68);P.txt(n,u,y+40,11.45,c,'bold','center')
 for j,(s,key)in enumerate([('在油坊街附近，中街从湾心里的拱门下穿过。03 路沿街停靠西关站、榕树街和书院路，到中街口向西转。沿中街继续南行，过了榕荫里，便是南港的厂房。','wanxinli'),('从北岸出发，新城大街先向东南斜行，到了纱厂路口，转为笔直的南北走向。01 路在港城大道路口停靠。再往南，街道又转向东南，越过南港大道才到尽头。','bus01'),('东埠大道沿港区西侧向南直下。坐 02 路从新港路到水产街，沿途能看见成排仓库。过了东埠立交，路的尽头正好与南港大道的东端相接。','bus02')]):
  u=630;v=138+j*168
  P.line(u,v-6,u+21,v-6,cols[j],3)
  P.txt(names[j],u+34,v,17.89,ink,'display')
  P.txt(str(round(d[names[j]]['length']))+' m',R,v-1,13.03,cols[j],'med','right')
  body(s,u,v+31,286,v+143,13.5,21.8)
  P.link(key,u,v-22,284,31)
 P.line(x,557,x+26,557,soft,1.02,[3,2]);P.txt('东西向道路',x+35,561,11.12,muted,'sans')
 P.dot(x+168,557,3.42,pearl,indigo,1.25);P.txt('街道起讫点',x+180,561,11.12,muted,'sans')
 linkline('arteries','横穿主城的三条路',M,607,256,bronze)
def ringroads():
 mast('镜湖两岸的南行路','从港城大道到南港大道')
 x=M;y=114;w=520;h=392
 xy,r=base(x,y,w,h,(536,299,923,596),style='gallery',track=False,station=False,shade=True,scale=False)
 roads={m['name']:m for m in D['roads']}
 P.clip(x,y,w,h)
 for n in ['港城大道','南港大道']:
  routepath(xy,roads[n]['_xy'],soft,1.55,None,.6)
 cols=[green,bronze]
 for i,n in enumerate(['环湖西路','环湖东路']):
  v=roads[n]['_xy'];routepath(xy,v,cols[i],3.08)
  for pt in (v[0],v[-1]):
   a,b=xy(*pt)
   if y+5<b<y+h-5:P.dot(a,b,3.64,pearl,cols[i],1.58)
 for k,c in [('stadium',green),('musicHall',bronze),('hospitalWest',indigo),('hospital',indigo),('museum',indigo),('bld-civic-park-124',bronze)]:
  p=F[k][0]
  a=[xy(*v)for v in p['contour']]if 'contour'in p else [xy(*t)for t in rectpoly(p['x0'],p['y0'],p['w'],p['h'])]
  P.path(a,mix(c,paper,.57),c,.85)
 for a,b,n in [(712,330,'港城大道'),(635,536,'南港大道'),(675,488.5,'南湾大道')]:P.label(n,*xy(a,b),ink,pearl,10.66)
 for k,t,a,b,dx,dy in [('stadium','镜湖足球场',606,440,-13,-39),('musicHall','城市音乐厅',773,402,-3,-27),('railB','镜湖站',740.87,493.49,2,20),('planning','规划展览馆',712,524,-47,-10),('jplaza','桂园街',603,461,-46,-12),('museum','自然博物馆',638.5,570.45,41,-4),('hospital','中央医院',728,556,35,7),('jplaza','南广场',605,478,-32,10)]:
  placard(xy,(a,b),dx,dy,t,ink,10.55,k)
 P.txt('镜    湖',*xy(716,445),13.6,green,'display','center')
 for k in ['12']:
  for a in next(q['calls']for q in read('lanes')if q['id']==k):
   if a['name']in ['镜湖足球场','环湖东路','足球场南广场']:P.dot(*xy(*a['pt']),4.56,paper,indigo,1.87)
 P.restore();P.north(x+w-17,y+25);P.rule(x+12,y+h-14,r*50,'50 m')
 P.dot(M+5,535,3.7,paper,indigo,1.47);P.txt('12 路沿湖停靠站选录',M+18,539,11.3,muted)
 linkline('mirrorlink','从镜湖站步行去两座场馆',x,601,277,green)
 for j,(n,st,essay,k)in enumerate([('环湖西路','球场下的车道','西岸的白色大檐一直伸到马路上方，12 路公交从足球场东看台下穿过。去看球，可在南湾大道的足球场南广场站下车，穿过广场，隔着桂园街就是球场南门。','stadium'),('环湖东路','沿东岸转弯','从音乐厅东侧绕过湖湾，环湖东路折向西南。到南湾大道右转，便是镜湖站。若再往南一个街口，沿南港大道向西走，路北是规划展览馆，路南是中央医院。','musicHall')]):
  u=600;v=150+253*j
  P.line(u,v-7,u+26,v-7,cols[j],3)
  P.txt(n,u+38,v,19.53,ink,'display')
  P.txt(str(round(roads[n]['length']))+' m',R,v-2,12.8,cols[j],'med','right')
  P.txt(st,u,v+42,14.5,cols[j],'bold',tracking=.73)
  body(essay,u,v+75,309,v+196,14,23.3)
  P.link(k,u,v-21,318,77)
 P.line(600,348,R,348,line,.76)

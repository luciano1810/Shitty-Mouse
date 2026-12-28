"""两条步行路线。"""
from folio import *
def turnpoints(xy,choices,tint):
 for i,(s,t,dx,dz,dest)in enumerate(choices):
  a,b=xy(*s)
  P.line(a,b,a+dx,b+dz,ink,.77);P.dot(a,b,3.85,tint,pearl,1.05)
  P.label(t,a+dx,b+dz,ink,pearl,10.8)
  if dest:P.link(dest,a+dx-36,b+dz-11,72,22)
def trace(xy,points,col):
 path=[xy(*p[:2])for p in points]
 P.poly(path,pearl,6.05);P.poly(path,col,3.28)
 for u,v in [path[0],path[-1]]:P.dot(u,v,6.1,pearl,col,2.18)
def walkplate(k,tag,title,pic,draw,legs,color,reverse=False):
 def page():
  mast(title,tag)
  x=M+298 if reverse else M
  photo(pic,M if reverse else 641,117,276,279)
  draw(x,117,576,279)
  for i,(head,essay,dst)in enumerate(legs):
   x=M+300*i
   P.line(x,429,x+274,429,line,.72)
   P.txt('0'+str(i+1),x,465,13.8,color,'demi')
   P.txt(head,x+31,465,17.5,ink,'display',w=237,tracking=.44)
   P.link(dst,x-2,432,280,48)
   body(essay,x,499,274,607,13.58,22.4)
 add(k,title,page,0 if not reverse else 1)
def oldtrail(x,y,w,h):
 xy,r=base(x,y,w,h,(-24,-7,233,117),style='simple',scale=False,track=False,shade=True)
 nx=O['city']['blocksX'];ny=O['city']['blocksY']
 for i,j in [(2,0),(1,1),(3,2),(0,3),(2,4),(3,1),(1,3),(0,1),(3,4)]:
  a,b=nx[i];v,z=ny[j];sq=(i,j)in ((3,1),(1,3));shops=(i,j) in ((0,1),(3,4))
  P.rect(*xy(a,v),(b-a+1)*r,(z-v+1)*r,forest if shops else '#E6C897'if sq else '#A6C799')
  if not shops and not sq:
   for u,o in [(.2,.65),(.43,.66),(.83,.27),(.18,.28)]:P.dot(*xy(a+(b-a)*u,v+(z-v)*o),2.4,green,pearl,.48)
 P.path([xy(*p)for p in bpoly(bkey['wanxinli'])],green,pearl,1)
 v=next(t['pts']for t in D['roads']if t['name']=='油坊街')
 trail=[(-9,30),(-9,40.5),(39.5,40.5),(39.5,57.5),(39.5,74.5)]+[p for p in v if p[0]<203]+[(203,76.8),(203,79)]
 trace(xy,trail,bronze)
 turnpoints(xy,[((-9,30),'海角站',9,-33,'railR'),((23,39.8),'老城商场',1,-55,'mall'),((39.5,66),'街心公园',-34,58,'oldgrid'),((48.5,65),'喷泉广场',55,-38,'crosstown'),((97,74.5),'关前路',0,43,None),((150,75.7),'油坊街',1,-31,'wstreet'),((203,79),'湾心里',-2,49,'wanxinli')],bronze)
 P.north(x+w-21,y+28)
def laketrail(x,y,w,h):
 xy,r=base(x,y,w,h,(549,355,829,491),style='simple',scale=False,track=False,shade=True)
 for k in ['stadium','musicHall','parkingWing']:
  P.path([xy(*pt)for pt in bpoly(bkey[k])],forest if k!='parkingWing' else '#9FB4A6',pearl,.72)
 for a,b,c,d in read('jh')['plaza']['spans']:P.rect(*xy(a,b),c*r,d*r,'#DDC89D')
 P.dot(*xy(605,472),8*r,pearl,brass,.86);P.dot(*xy(605,472),4.5*r,None,brass,.91)
 points=lambda name:next(s['pts']for s in D['roads']if s['name']==name)
 trail=[(605,472),(605,461.12),(633.93,464.6)]+[p for p in reversed(points('环湖西路'))if 397<p[1]<464]+[p for p in points('榕荫路')if 623<p[0]<773]+[(773.5,381.77),(773.5,391)]
 trace(xy,trail,green)
 turnpoints(xy,[((605,472),'南广场',-60,-4,'stadium'),((603,440),'镜湖足球场',-17,-56,'stadium'),((621,463),'桂园街',51,34,None),((636.1,437),'环湖西路',58,-31,'parkingWing'),((704,376),'榕荫路',-1,42,None),((773.5,391),'城市音乐厅',38,42,'musicHall')],green)
 P.txt('镜      湖',*xy(733,447),16.75,forest,'display','center')
 P.north(x+w-21,y+28)
def walks():
 P.chapter('walks','两条散步路线','Two city walks','从海角到西关，沿镜湖西岸和北岸漫步。',bronze)
 walkplate('walks','老城   海角站至西关站','沿横街去喝早茶',('park_square',dict(pos=(.51,.5))),oldtrail,[('商场门前','从海角站出来，往东拐进钟楼街。老城商场的两扇大门朝街开着。走到第二扇门，前面那条向南的小路就是石梯街。','mall'),('在喷泉边歇脚','沿石梯街往南走，过了绸缎街，右手边是一片草地。左边的石板广场有座小喷泉。走到两片树荫的尽头，向东转上油坊街。','oldgrid'),('钟楼下的早市','过了关前路，街巷逐渐宽起来。远处有一座绿顶钟楼，下面是湾心里的拱廊。穿过早市上三楼，到「一盅两件」找个临窗的位子喝茶。','wanxinli')],bronze)
 walkplate('lakewalk','镜湖   南广场至城市音乐厅','从球场走到音乐厅',('field_nightl',dict(pos=(.52,.5))),laketrail,[('桂园街两侧','从南广场的圆形拼花出发，隔街就是足球场的南门。面向球场，沿桂园街往右走，到了环湖西路，停车楼就在路口对面。','stadium'),('沿着球场向北','沿环湖西路向北走，左手是球场，右手是停车楼和东厅。路从看台下穿过，逐渐向西弯。走到榕荫路口，向东转。','parkingWing'),('临湖的金色屋顶','过了会展大道，街道开始向南偏。先看见几段金色的曲线，走近才能读到檐下的字。音乐厅正门就在路边，另一侧的南门通向湖岸。','musicHall')],green,True)

"""公共建筑剖视图。视点沿街道、中庭或观众席选择，楼层链接回到各处详图。"""
from folio import *
def westcut(items):
 mast('钟楼下的六层街市','西关站    油坊街一侧剖视','湾心里')
 photo('cut_west',M,116,564,564/1.224)
 for j,(key,name,tx) in enumerate(items[::-1]):
  x=632;y=118+j*79
  P.line(x,y,R,y,line,.69)
  P.txt(str(6-j)+'F',x,y+24,13.6,green,'demi')
  P.txt(name,x+36,y+24,16.3,ink,'display')
  P.txt(str(P.p(key)),R,y+24,12,green,'demi','right')
  body(tx,x,y+47,R-x,y+69,12.16,18.6,col=muted)
  P.link(key,x,y+1,R-x,72)
 body('从骑楼下抬头，钟楼立在街角。到了四楼，茶园旁的路一直铺到对街。',M,609,570,615,13.5,22)
 linkline('xiguanInterchange','西关站的两条高架线',632,609,285)
def clockcut():
 mast('从街角到钟盘背后','油坊街    钟楼剖视','湾心里')
 photo('spire_clock2',M,115,351,376)
 photo('cut_clock',414,115,503,376,fit='contain',bg='#F0F2E9')
 P.txt('油坊街上',M,525,18.5,ink,'display')
 body('沿着骑楼走，最先看见的是钟盘。等到能看清金色边框下的拱窗，街角茶园的树冠也探出了栏杆。',M,554,351,615,13.6,22)
 P.txt('钟楼里',414,525,18.5,ink,'display')
 body('屋檐下，大小齿轮沿着横梁排开。钟盘背后留出一条窄窄的检修道，人从左侧的直梯上来，经过走时机芯，再走到铜钟下方。',414,554,497,615,13.65,22)
def towerbase():
 mast('演播厅上下','剧院巷    塔座剖视','中央电视塔')
 photo('cut_foot',M,112,568,568/1.14)
 x=641
 for j,(n,name,text) in enumerate([
  (3,'剪辑室','三楼的工作台向着窗。剪辑室和楼下的演播厅只隔着一层楼板，成排的母带架沿着过道铺开。'),
  (2,'新闻演播厅','二楼层高接近六米，足以在主播席后竖起整面布景。灯架悬在上方，镜头朝向主播席，另一侧是导播台。'),
  (1,'剧院巷的门厅','从东门进来，木柜台顺着塔心弯成一道弧。蓝色竖条墙围住电梯和楼梯，墙外是环形展厅。')]):
  y=114+168*j
  P.line(x,y,R,y,line,.65)
  P.txt(str(n)+'F',x,y+30,13.6,green,'demi')
  P.txt(name,x+35,y+30,18.2,ink,'display')
  P.txt(str(P.p('tvF'+str(n))),R,y+30,12,green,'demi','right')
  P.link('tvF'+str(n),x,y+1,R-x,40)
  body(text,x,y+61,R-x,y+151,13.7,22.6)
def towerhead():
 mast('玻璃廊、茶座与露天平台','塔顶剖视    离地一百三十七米至一百四十六米','中央电视塔')
 x=386
 photo('cut_tower',x,113,R-x,(R-x)/1.105)
 for j,(level,name,desc)in enumerate([
  ('146 m','风里的长凳','走出电梯，天线座两侧各有一条路，绕过半圈就能会合。长凳贴着栏杆弯成一道弧，朝外坐，海峡就在脚下。'),
  ('141.5 m','云端茶座','再往下一层，天线座旁是书架和吧台。靠窗的六张小桌围成一圈，茶客坐在窗边，身后的人仍能绕塔走动。'),
  ('137 m','环景廊','电梯门外有一座城市沙盘。沿着沙盘上的桥找到白帆岛，再抬头看窗外，海峡两岸的楼群便有了方位。')]):
  y=115+164*j
  P.line(M,y,x-28,y,line,.68)
  P.txt(level,M,y+29,13.1,green,'demi')
  P.txt(name,M+71,y+29,18,ink,'display')
  k='tvF'+str(6-j);P.txt(str(P.p(k)),x-28,y+29,12,green,'demi','right')
  P.link(k,M,y+1,x-28-M,40)
  body(desc,M,y+61,x-31-M,y+149,13.8,23)
def musiccut():
 mast('舞台上方的金色屋脊','观众厅横剖视    朝向管风琴','城市音乐厅')
 w=713
 P.rect(M,110,CW,w/1.74,'#F0F2E9')
 photo('cut_music',(W-w)/2,110,w,w/1.74)
 for x,t,tx in [(M,'从门厅上楼','临湖的长窗照亮了一楼的休息厅。观众沿两侧的楼梯上楼，转过池座后的走道，才见到舞台尽头整排金色的琴管。'),(495,'包厢下的过道','二楼池座上方一直敞到屋顶。三楼的包厢分列两侧，深红色的栏板一间接着一间，悬在池座两边的过道上。')]:
  P.txt(t,x,549,17.8,ink,'display')
  body(tx,x,575,421,622,13.55,21.75)
def fossilcut():
 mast('从鲸腹到穹顶','从北门望向海滨    展厅剖视','潮湾自然博物馆')
 w=770
 P.rect(M,112,CW,w/1.965,'#F0F2E9')
 photo('cut_museum',(W-w)/2,112,w,w/1.965)
 for x,t,s,k in [(M,'悬鲸下的大厅','从北门进来，鲸头在左，尾鳍向右翘起。鲸腹下方留着一条宽路，穿过玻璃门就到了海滨步道。','museum1'),(344,'两层楼高的展厅','二楼的展台托起整副骨架。三楼的楼板沿骨架让开一圈，走到回廊边，便能平视头骨。','museum3'),(645,'天窗下的温室','四楼的花池就在展厅顶上。天窗在中央隆起，阳光越过树冠，落在温室两边的茶座上。','museum4')]:
  P.txt(t,x,534,17.6,ink,'display')
  P.txt(str(P.p(k)),x+272,534,12,green,'demi','right')
  P.link(k,x,509,273,33)
  body(s,x,561,272,624,13.42,20.4)
def modelhall(rows):
 mast('四层展厅，四座沙盘','从南门向北看    展览馆剖视','规划展览馆')
 photo('cut_civic',M,113,487,487/.979)
 x=559
 for j,(title,t)in enumerate(rows[::-1]):
  y=114+126*j;k='planning'+str(4-j)
  P.line(x,y,R,y,line,.68)
  P.txt(str(4-j)+'F',x,y+30,14,green,'demi')
  P.txt(title,x+39,y+30,18.7,ink,'display')
  P.txt(str(P.p(k)),R,y+30,12,green,'demi','right')
  P.link(k,x,y+1,R-x,42)
  body(t,x,y+62,R-x,y+111,13.85,22.5)
def wards(plan):
 mast('病房朝南，护士站朝北','东楼    六至九楼与屋顶停机坪','中央医院')
 photo('cut_ward',M,114,548,548/1.205)
 x=615
 plan(x,114,302,208)
 P.txt('六至八楼的病房平面',x,343,11.6,muted,'sans')
 P.line(x,361,R,361,line,.65)
 for j,(title,t)in enumerate([('南窗前的两张床','从东楼的电梯出来，护士站在北面。走廊南侧并排三间双人病房，两张床之间留出一条走向海景窗的通道。'),('九楼的陪护座','顶层的窗开在同样的位置，床移到了窗前正中。门边空出一块地方，安放了一张供家属休息的长凳。')]):
  y=391+127*j
  P.txt(title,x,y,17.8,ink,'display')
  body(t,x,y+29,R-x,y+102,13.45,22.5)
 linkline('helipad','屋顶的直升机坪',M,605,540,green,muted,12.3)
def watchcut():
 mast('从街边车库到海防露台','朝向南廊的剖视图','清岬警察局')
 photo('cut_police',M,113,655,655/1.65)
 x=720
 for i,(label,key) in enumerate([('海防值班室与露台','policeWatch'),('交班室与调度厅','policeUpper'),('案卷室与物证库','policeUpper'),('车库与服务大厅','policeDesk')]):
  y=170+i*98
  P.line(x,y-23,R,y-23,line,.7)
  P.txt(str(4-i)+'F',x,y+2,13.5,green,'demi')
  P.txt(label,x+34,y+2,14.8,ink,'display')
  P.link(key,x,y-23,R-x,43)
 for x,t in [(M,'西侧车库的楼上是物证保管室，再上一层是交班简报室。楼梯和电梯靠着北墙，把这几间房串在一起。'),(494,'东面三楼的调度席朝着一整面海图。再上一层，外墙往里收了近八米，留下的露台正好能眺望海峡对岸。')]:
  P.line(x,531,x+423,531,line,.68)
  body(t,x,562,423,617,13.8,22.6)

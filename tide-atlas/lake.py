"""镜湖的公共场馆、看台与湖岸步道。"""
import cutaways as cuts
from fieldnotes import *
from lakeside import musicfront,stadiumcut,underground
from editions import seats
def linkmap():
 mast('去看球，还是听一场音乐会','镜湖站   中央线')
 x=M;y=117;w=573;h=387
 xy,r=base(x,y,w,h,(561,365,815,532),style='gallery',track=['B'],shade=True)
 P.clip(x,y,w,h)
 P.path([xy(*v)for v in fb['outline']],'#B3C4B7',ink,.75)
 P.path([xy(*v)for v in fb['bowl']],'#92B88A',pearl,.6)
 ang=roof['angle']
 def pitch(a,b):return xy(609.5+cos(ang)*a+sin(ang)*b,442.5+cos(ang)*b-sin(ang)*a)
 P.path([pitch(*v)for v in rectpoly(-22,-12,44,24)],None,pearl,.53)
 P.line(*pitch(0,-12),*pitch(0,12),pearl,.5);P.dot(*pitch(0,0),3*r,None,pearl,.6)
 for n,c in [('music',bronze),('stadium',green)]:
  coords=[xy(*v)for v in J['branches'][n]['route']]
  P.poly(coords,white,5.38);P.poly(coords,c,2.89,[5,2.6])
  for pt in [coords[0],coords[-1]]:P.dot(*pt,3.3,c,pearl,.86)
 for (X,Z),t in [((607,410),'镜湖足球场'),((599,481),'南广场'),((783,381),'城市音乐厅'),((756,510),'镜湖站'),((670,478),'体育场口'),((774,434),'音乐厅口'),((648,466),'停车楼')]:
  n=10.5 if t!='停车楼'else 9.7
  col=green if t=='体育场口'else bronze if t=='音乐厅口'else ink;P.label(t,*xy(X,Z),col,pearl,n)
 P.txt('镜     湖',*xy(701,444),13,green,'display','center')
 P.restore()
 for i,(key,n,t,v) in enumerate([('stadium','体育场口','乘直梯到三楼东厅，进看台环廊。',green),('musicHall','音乐厅口','到一楼街面，向东步行到音乐厅。',bronze)]):
  xx=M+293*i;P.line(xx,536,xx+31,536,v,2.7,[5,2]);P.txt(n,xx+41,541,14,v,'bold')
  body(t,xx,572,272,600,12.28,20.2,muted)
  P.link(key,xx,524,275,71)
 underground()
def plaza():
 mast('南广场的足球与圆环','桂园街',ball)
 x=M;y=117;w=523;h=340
 xy,r=base(x,y,w,h,(571,441,639,487),style='mono',scale=False,buildings=False,station=False)
 P.clip(x,y,w,h)
 P.path([xy(*p)for p in arena['lower']],'#BCCFC2',wall,.82)
 for a,b,dx,dy in J['plaza']['spans']:P.rect(*xy(a,b),dx*r+.14,dy*r+.17,'#ECD8B5')
 for xx,zz,col in [(605.5,456,green),(589.5,454,bronze)]:
  P.line(*xy(xx,zz),*xy(xx,475),col,1.6,[4,2])
  P.dot(*xy(xx,zz),3.5,col,paper,1)
 u,v=xy(605.5,475)
 for rad,c in [(5.9,pearl),(4.8,'#D9AF7B'),(4.4,'#F7E7CB')]:P.dot(u,v,rad*r,c)
 P.dot(u,v,r*.8,green)
 for X,Z,t in [(605.5,451,'观众南门'),(589.5,451,'球队入口'),(588.65,470,'足球雕塑'),(620,474.8,'咖啡与点心'),(605.5,462,'桂园街')]:P.label(t,*xy(X,Z),ink,pearl,10.6)
 P.restore();P.north(x+20,y+24);P.rule(x+21,y+h-11,r*10,'10 m')
 photo(sport('plaza_west'),589,117,328,169)
 caption('大足球坐落在广场西边，旁边是木廊。',589,306,327)
 photo(sport('plaza_rest'),589,330,328,168)
 caption('小吃摊和咖啡座设在广场另一头。',589,519,327)
 body('从桂园街过来，脚下这块铺地一头宽，一头窄，跟着斜街慢慢展开。站在正中的圆形拼花上，抬头看见的就是足球场南门。入口排在同一面墙上，隔街望去，队员从西边进场，观众从中间进场。',M,502,523,607,13.89,23.1)
 linkline('stadium1','南门票厅',589,591,328)
def juniorpitch(xy,r,wxy):
 s=F['stadium'][0]['practiceCourt'];x=s['x'];z=s['z'];dx=s['w'];dz=s['d']
 P.rect(*wxy(x-s['clearW']/2,z-s['clearD']/2),s['clearW']*r,s['clearD']*r,'#B1CDA5')
 for i in range(8):P.rect(*wxy(x-dx/2,z-dz/2+i*dz/8),dx*r,dz*r/8+.11,['#619264','#76A272'][i%2])
 P.rect(*wxy(x-dx/2,z-dz/2),dx*r,dz*r,None,pearl,1.1);P.line(*wxy(x-dx/2,z),*wxy(x+dx/2,z),pearl,.73)
 P.dot(*wxy(x,z),1.75*r,None,pearl,.78)
 for side in [-1,1]:
  P.rect(*wxy(x-1.5,z+dz*side/2-(.98 if side==-1 else 0)),3*r,.98*r,None,ink,.82)
def tracks(xy,r,wxy):
 for i in range(4):P.rect(*wxy(587,436+i),40*r,r,'#38958D'if i%2==0 else '#438E90',pearl,.7)
 for xx in [588,626]:P.line(*wxy(xx,436),*wxy(xx,440),paper,1.45)
def steps():
 def broad(xy,r,wxy):
  for i,g in enumerate(arena['expressFlights']):
   drawnflight(g,wxy,[green,green,bronze][i])
 def fp0(i,k,title,tag,im,cap,text,marks,**args):
  p=F['stadium'][i]
  floorplate('stadium'+str(i)if not k else k,ball,title,tag,p,im,cap,text,placesof(p,marks),**args)
 fp0(1,None,'从两座大楼梯之间进场','一楼   南门票厅',sport('broadcast'),'正对南门的综合服务台。','把广场留在身后，迎面是一座蓝色的服务台。看台分在左右两边，西侧大梯去 A、D 区，东侧去 B、C 区。两座梯都直达三楼。\n离开场还有一阵，可以先去西北角的球队商店。沿着北侧看完队史展，走到会员服务台，东边的等候区就不远了。',[('观众南门',26.5,35),('南厅西梯',21.5,28),('南厅东梯',31.5,28),'团体取票','参观集合','球队商店','队史长廊','东门等候区'],over=broad)
 pair('jhour','开球前的一小时','首层   球迷服务',[('print_tix','取票和集合','经南门入内，先往西走，售票处就在球队入口与南厅西梯之间。团体取票和参观集合分在两处。预约参观球场的团体，在西面靠近客梯的地方集合。'),('print_history2','顺着北廊看队史','绕过球队商店，队史展沿着北墙铺开。展柜对面留出几排座位，从这里折回大梯，或继续向东去找失物招领，都不用走出屋檐。')],ball,height=300)
 fp0(3,None,'在东厅认准四个看台','三楼   观众环廊','print_walk2','东厅天窗下，指示牌标出了通往镜湖站的方向。','由地铁站上来，先到东厅。B、C 两区就在这一侧。去 A、D 两区，则沿横廊一直走到西边，再分别转向北面和南面。\n饮品站和餐吧设在内侧，转角外面是看台的楼梯。中场休息时，家庭服务在南边，急救站靠东厅。',[(g['name'],g['entry'][0]-579,g['entry'][1]-420)for g in arena['gates']]+['东厅','饮品站','家庭服务','急救站'],over=leaguepaths)
 pair('jpassage','从东厅到看台入口','三楼   环廊',[(sport('lobby'),'西看台和东看台','远看四处入口几乎相同，近看每块牌子上的字母都不同。先按东西方向认出一侧看台，再按南北方向找入口，楼梯顶上便能看见球场的绿草。'),(sport('corner_gate'),'看台转角','楼梯在看台背后转了个角度，最后一段斜着插进座席。走出楼梯，眼前只有两排低座。回头看，两旁高一些的座位将视线引向中线和角旗。')],ball,height=302)
 add('stadium4','镜湖足球场 · 四楼座位图',stands,2)
 add('jsection','镜湖足球场 · 西北看台剖面',terracepage,2)
 horizon('westgoal','西球门后的三扇门','四楼   比赛场地',('clean_field3',dict(pos=(.5,.456))),'中门通向参观路线。面对球员通道，右手是主队入口，左手是客队入口。',['从东看台望过去，西檐下的记分牌悬在球门正上方。牌子下面有三扇门，主队从北门出场，客队从南门出场。中间一扇留给参观团，地上有一道金色引导线。','开球前，镜湖队和南港队分从两侧走来，先在球门旁露面。坐在西看台的观众离通道最近。要看清球员列队入场的全貌，东看台正对这三扇门。'],ball,ht=333)
 pair('jmatch','五人制的周末','四楼   赛场两端',[(series('fieldday'),'从东北角看全场','正式比赛在离街面十一米多高的草坪上举行。场地长四十四米，宽二十四米。坐在转角位置，既能看到门前的防守，也能看清对侧沿边线发起的进攻。'),('east_score3','东球门后的六排座席','球网后面，绿椅和橙椅隔着一段短梯。左边的 B4 和右边的 C4 各有八十四席。从第一排看门前扑救，球就在眼前。坐到第六排，目光能越过横梁，一直望见对面的记分牌。')],ball,height=290)
 add('canopy','镜湖足球场 · 东厅上方的天窗',roofpage,2)
 fp0(0,None,'街面以下的青训球场','地下一层   青训中心',sport('practice'),'青训馆的草地四周围着护网，球门设在短边。','地下一层也有一块绿茵场。长十九米，宽十三米多，刚好够一组小队员练习传接球。队员从两条边线进场。\n西侧是战术教室和休息区，东侧是器材借还、理疗与热身区。平日来训练，从西梯或客梯下楼就能到。',[('练习场',28,19),'战术教室','替补休息区','器材借还',('理疗室',46,18.5),'力量热身区'],over=juniorpitch)
 fp0(2,None,'四条并肩的跑道','二楼   体能训练馆',sport('training'),'折返跑道沿训练馆中部展开。','站在二楼，头顶是通向看台的环廊，脚下是比赛日最忙的售票大厅。南门的两座大梯都从这里穿过，直接通往三楼。\n训练馆自己有西侧楼梯和客梯。跑道北面设有氧和康复区，南面从西到东排开力量、体测和拉伸场地。',['临窗有氧区','运动康复','折返跑道','自由力量','体测与补给','团体拉伸','训练更衣',('西侧客梯',3.6,19.8)],over=tracks)
 pair('squad','球员来到球场的路','一楼至三楼   球队入口',[(sport('team_hall'),'球队专梯','广场上有两道线，一道对准南门，另一道指向西面十六米外的球队入口。球员在里面报到，沿专梯上到三楼，走内侧通道前往更衣室。'),('print_guest2','球门后的更衣室','主队用北边一间，客队在南边。两间更衣室之间是裁判室和队医室。球员换好球衣，从房间另一头出门，各有一道短梯直抵西球门后。')],ball,height=300)
def ballpark():
 feature('stadium',ball,'镜湖西岸   桂园街',('pier_stadiumplaza',dict(pos=(.5,.58))),'镜湖足球场西南面。主入口隔着桂园街，正对铺有圆形拼花的南广场。','在镜湖，比赛要上四楼看。球场下方，十二路公共汽车正沿环湖西路穿过。','从南广场望过去，白色的檐口弯弯绕绕，一直伸到街道对面。草坪藏得很高，站在广场上只看得到一排彩色竖条和球场的名字。\n沿着南门的宽梯登上三楼，再从看台一角上去，眼前忽然敞亮。四周是彩色座席，正中是整块露天草坪，越过雨篷，远处还能看到新城的塔楼。','镜湖西岸 · 五人制足球场',ht=435)
 add('jplaza','镜湖足球场 · 南广场',plaza,2)
 pair('jhroad','一条穿过球场的街','环湖西路',[(sport('underpass'),'在屋檐下过街','环湖西路从足球场东侧穿过。一边是赛场，另一边是从镜湖站上来的大厅。车道没有在楼下中断，两旁的人行道也一直延伸到有日光的地方。'),(sport('plaza_shelter'),'沿桂园街进场','乘公交车在足球场南广场下车，沿着广场北边的人行道走，立面中央的大门很好找。骑车来，可以把车停到靠近木廊的一边，再到大足球旁边等人。')],ball,height=302)
 steps()
def lake():
 chapter('mirrorlake','镜湖两岸','Around Mirror Lake','西边的白色大檐下是足球场，北边起伏的金色屋顶属于音乐厅。两处场馆共用一座地铁站。下午去看球，傍晚沿着水边走，正好赶上音乐厅开场。','pier_parkdistrict',green,'镜湖西岸的足球场与北岸的音乐厅。',1)
 add('mirrorlink','镜湖站与两座场馆',linkmap)
 ballpark()
 garages()
 music()


def garages():
 feature('parkingWing',garage,'环湖西路   球场东翼',('east_deck4',dict(pos=(.5,.579))),'白色挑檐下的停车楼。深青色护栏之间留有连续的通风口。','开车到镜湖西岸，认准环湖西路东侧的 P 字牌。看球的近路在停车楼三层。','停车楼在球场的东南角。由街面望去，三层深色护栏和上面的玻璃窗很不一样。玻璃窗里已经是球场东翼的一部分。\n一楼西面是临街入口，楼梯靠近门口，客梯在另一头。停好车，上到 P3，朝北就能走进球场的东厅。散场后顺原路回来，不必到楼下过马路。','镜湖西岸 · 观众停车',ht=437)
 p=F['parkingWing'][2]
 def ramp(xy,r,wxy):
  P.line(*xy(13,0),*xy(16,0),paper,3.8)
  P.poly([xy(16,8),xy(14.5,8),xy(14.5,.22)],bronze,2.55)
  P.path([xy(14.5,-.61),xy(14.15,.21),xy(14.85,.21)],bronze)
 floorplate('p3gate',garage,'上三楼，平走到东厅','P3   步行出口',p,'print_side2','侧门上方的一行字，标出散场后返回停车楼的方向。','停车楼的前三层都在南北两边停车，中央留出车道。客梯开在东面，由此往北，门外就是东厅。两边的地面一样高，离街面六米四。\n从这里去 B、C 看台，可以沿东侧走廊分别往北和往南。要去 A、D 看台，走横廊到另一头。', [('西梯',2,7),('客梯',16,6),('东厅入口',14.45,1.16),('中央车道',9,9.5)],over=ramp)
 add('parkarrive','镜湖足球场 · 球场与停车楼展开剖面',stadiumcut,2)
def dresscircle():
 mast('舞台前的七排红椅','二楼池座与三楼包厢',concert)
 x=M;y=116;w=559;h=432
 P.rect(x,y,w,h,'#EBEEE6')
 xy,r,_=axis_map(x+14,y+12,w-28,h-29,(760.3,391.8,785.7,411.69))
 def rect(u,v,du,dv,c,e=None,lw=.65):P.rect(*xy(u,v),du*r,dv*r,c,e,lw)
 rect(763.97,393,18.06,17.85,paper,ink,.91)
 rect(764,393.1,18,5.55,'#EDCE99',brass,.85)
 for j in range(19):P.line(*xy(764.1,393.22+j*.282),*xy(781.9,393.22+j*.282),'#DAC091',.37)
 for lo,end in [(764.05,765.75),(771.65,774.35),(780.25,781.95)]:
  for i in range(5):rect(lo,398.65+i*.22,end-lo,.22,'#F2E3C9',brass,.42)
 P.txt('舞 台',*xy(773,396.18),18.89,ink,'display','center',tracking=2.55)
 P.txt('西 池 座',*xy(768.7,410.21),12.56,ink,'bold','center')
 P.txt('东 池 座',*xy(777.35,410.21),12.56,ink,'bold','center')
 for j in range(7):
  z=400.06+1.16*j;rect(764.04,z,17.92,1.16,'#F1EBDF'if j%2==0 else '#E8E2D6')
  P.txt(str(j+1),*xy(773,z+.86),10.38,muted,'demi','center')
 for i in [0,1]:
  u=763.82 if i==0 else 782.18
  for j in range(3):
   rect(u-.87,398.98+3*j,1.74,2.96,'#D1E8D9',green,.72)
  a,b=xy(u,398.2);P.txt(['西包厢','东包厢'][i],a,b,10.6,green,'bold','center')
 for i in [1,2]:
  for seat in F['musicHall'][i]['musicSeats']:
   u,v=xy(seat['x'],seat['z']);p=P.c;p.saveState();p.translate(u,H-v);p.rotate(math.degrees(seat['ang']));p.translate(-u,-H+v)
   P.rect(u-r*.23,v-r*.247,.46*r,.47*r,lacquer if i==1 else green,paper,.67);P.line(u-r*.18,v+r*.132,u+r*.18,v+r*.132,paper,.54)
   p.restoreState()
 caption('二楼池座面向舞台，三楼的六间包厢沿两侧展开。中央通道内的数字为排号。',x,572,w,10.8)
 P.txt('164',624,183,67,ink,'light')
 P.txt('席',760,182,16.1,green,'bold')
 for k,(t,c,n,s) in enumerate([('二楼池座',lacquer,140,'七排，每排二十席'),('三楼包厢',green,24,'六间，每间四席')]):
  a=224+61*k
  P.line(625,a-10,917,a-10,line,.65);P.rect(625,a+2,6,13,c)
  P.txt(t,642,a+14,13.25,ink,'bold');P.txt(str(n)+' 席',916,a+14,13.25,c,'bold','right')
  P.txt(s,642,a+35,11.5,muted)
 body('从二楼进场，一条红毯从最后一排通到舞台前。过道左右各有十个座位。坐在中间，视线正对着乐队身后的管风琴。\n上到三楼，东西两边各有三间包厢。靠北的包厢离台口最近，从这里侧望舞台，前后两排乐手的间距也看得清楚。',625,391,292,557,13.81,23.1,pad=12.6)
 linkline('music3','三楼包厢',625,607,291)
def waterside():
 mast('散场后去湖边','南门   坐阶与浅池',concert)
 photo(detail('entrance'),M,117,457,267)
 caption('五道水柱从浅池中升起。沿池畔向西望，能看见球场的白色屋檐。',M,405,462)
 x=524;y=117;w=393;h=267;P.rect(x,y,w,h,'#B9D6D1')
 xy,r,_=axis_map(x,y,w,h,(756,404,790,425))
 P.clip(x,y,w,h)
 P.rect(*xy(753,397),45*r,24*r,'#E5D8BA');P.rect(*xy(758,398),30*r,14*r,'#9DBBAD',wall,.75)
 P.line(*xy(772,412),*xy(774,412),green,4)
 for j in range(3):
  w1=4.18+.31*j;z=415.545+1.13*j;cx=763.69
  for side in [-1,1]:P.rect(*xy(cx+side*(.77+w1*.5)-w1*.5,z),r*w1,r*1.13,mix('#B67945',pearl,.09+j*.15),pearl,.55)
  for i in [0,1]:P.rect(*xy(cx-.77,z+i*.565),r*1.54,r*.565,'#B08A67',white,.55)
 xx,yy=xy(782.24-10.91/2,416.52-5.43/2)
 P.c.setStrokeColor(HexColor('#C9AF7A'));P.c.setFillColor(HexColor('#73B5BA'));P.c.setLineWidth(r*.26)
 P.c.roundRect(xx,H-yy-r*5.43,10.91*r,5.43*r,1.26*r,stroke=1,fill=1)
 for k in range(5):P.dot(*xy(779.17+k*1.55,416.39+.33*cos(k*1.7)),3.26,paper,green,.65)
 for u,v,t in [(773,409.87,'音乐厅南门'),(763.7,413.7,'临湖坐阶'),(782.2,412.9,'浅池'),(773,423.15,'镜   湖')]:P.label(t,*xy(u,v),ink,pearl,10.47)
 P.restore();P.north(x+w-18,y+24)
 caption('音乐厅以南，木阶与浅池分居出口两侧。',x,405,w)
 body('从休息厅推门出来，正好望向湖心。西面三层木坐阶朝向湖水，上面窄、下面宽，中央留出六级台阶。坐在高处，还能越过步道上的行人望见对岸。',M,463,420,589,14.15,24.16)
 body('门东的浅池长约十一米，边角收成圆弧。池边两排树之间，有路沿湖向西。若要回到镜湖站，过了坐阶，绕到音乐厅西侧就是车站入口。',M+453,463,421,589,14.15,24.16)
def music():
 feature('musicHall',concert,'镜湖北岸   榕荫路',('pier_theatrefront',dict(pos=(.5,.555))),'临湖的一面。三道弧顶高低起伏，下方是通往湖滨步道的南门。','看见湖面上有一片金色的倒影，就到音乐厅了。北门临街，南门开在水边。','远看是三道波浪，走近了，才看清一根根细长的金色竖条。它们从玻璃窗前一直伸到屋顶，随着屋脊一同起伏。首层把这圈竖条让给了落地窗。\n音乐厅有四个方向的门。从镜湖站来，西门最近。从榕荫路来，正对着票厅。南门外是一片面向水边的木坐阶。东门口另有一座小公园。','镜湖北岸 · 交响乐厅',ht=421)
 add('golden','城市音乐厅 · 临湖的三片金色屋顶',musicfront,2)
 add('musiccut','城市音乐厅 · 舞台上方的金色屋脊',cuts.musiccut,2)
 p=F['musicHall'][0]
 floorplate('music1',concert,'一楼的四扇门','一楼   票厅和休息厅',p,detail('foyer'),'临水的休息厅。长凳和花盆之间，留出一条去南门的路。','从北门进来，票务在西，寄存在东。厅里有条十字形的走廊，一端连湖，一端通街，两侧分别接地铁站和小公园。\n楼梯在东北角，客梯在西北角。开场前不急着上楼，可以在朝南的大窗前坐一会儿，从这里望得见沿湖步道。',[('北门',15.5,.6),('票务',8,4),('寄存',22,4),('西门往镜湖站',.6,10),('东门往小公园',29.4,10),('湖景休息厅',15,16)])
 add('music2','城市音乐厅 · 池座与包厢',dresscircle,2)
 horizon('maestro','从后排望向舞台','二楼   交响乐厅',detail('side'),'舞台后方的金色管风琴。深红色帷幕从两侧垂下。',['走到最后一排，舞台仍然很近。红色座椅分列在过道两侧，从后面望去，正中的通道恰好接上舞台前最宽的一段台阶。','舞台后墙上一组高低不同的金色音管，从正中向两旁散开。上方的拱肋一道接着一道，从乐手头顶延伸到最后几排听众的上方。'],concert,ht=334)
 pair('music3','包厢里的侧面风景','三楼   东西两翼',[(detail('loge'),'侧面的座位','从侧面看舞台，乐手之间的前后距离变得很清楚。每间包厢只有四个座位，座椅顺着栏杆排成一列，略微转向舞台。座位下方就是池座两旁的过道。'),(seats,'七排池座','从舞台往后，池座一排比一排高。头排与末排的座面相差约六十二厘米。中间的过道把每排二十个座位分成两组，抬头可见两边包厢前的栏杆。')],concert,height=303)
 add('musicshore','城市音乐厅 · 门外的湖岸',waterside,2)

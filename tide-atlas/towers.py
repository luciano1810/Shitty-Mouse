"""九座高楼。街面、立面、楼层与局部剖视共用同一套建筑数据。"""
from folio import *
nine=read('nine')
sequence=('exchange','dawn','galaxy','iron','civic','bay','gate','marine','moon')
tags={'exchange':'塔冠与退台','dawn':'玻璃折窗','galaxy':'环形花园','iron':'露台与楼板','civic':'空中庭院','bay':'弧形阳台','gate':'双层连廊','marine':'海景调度厅','moon':'临海水台'}
def name(k):return nine[k]['name']
def place(k):return districtNames[byname[name(k)]['district']]
def mainkey(k):return 'high'+name(k)
def innerkey(k):return 'inside_'+k
def rec(k,j):return nine[k]['levels'][j-1]
def xheight(v):return ('%g'%v).rstrip('.')
def fig(k,x,y,h,style='rise'):
 r=nine[k][style]['ratio']
 photo(style+'_'+k,x,y,r*h,h)
 return r*h
def chart():
 mast('海湾与两座岛上的高楼','入口一侧的立面    同一比例','潮湾市九座地标')
 w=825;left=(W-w)/2;v=105;r=w/295.435065;bottom=v+w/3.9+r*73.48
 P.rect(M,v,CW,w/1.95,'#F0F2E9')
 photo('nine_front',left,v,w,w/1.95)
 P.line(M+9,bottom,R-9,bottom,muted,.65)
 for i,k in enumerate(sequence):
  b=nine[k];x=W/2+r*(i*31.7-126.52612);top=bottom-b['top']*r
  if k!='exchange':
   P.txt(xheight(b['roof'])+' m',x,top-12,11.7,indigo,'demi','center')
  else:
   P.txt('126 m',x+60,top+8,11.7,indigo,'demi','center')
   P.poly([(x+38,top+6),(x+24,top+6),(x+17,bottom-126*r)],indigo,.6)
  co=indigo if i<6 else green if i<8 else bronze
  P.txt(name(k),x,549,12.9,ink,'bold','center')
  P.txt(str(len(b['levels']))+' 层',x,569,11.1,muted,'sans','center')
  P.txt(str(P.p(mainkey(k))),x,590,12.25,co,'demi','center')
  P.link(mainkey(k),x-42,max(106,top-25),84,598-max(106,top-25))
 P.txt('图中标注屋面离街面的高度。左起六座在海湾新城，接着两座在白帆岛，最右是清岬岛的揽月湾酒店。',M,617,11.65,muted,'sans')
 linkline('buildindex','地标索引',808,617,109,indigo,muted,11.5)

# 每一组以街角或屋顶的特写配合整体透视，右页选取关键楼层。
homes={
'exchange':('lantern','从会展西街认出环贸中心',
 '从会展西街走到路口，先能看清西门两侧浅灰色的石柱。门后的大堂里，展示沙盘放在另一端。穿过等候区走向沙盘，电梯就在半途。\n塔楼越往上越窄。立面的金属竖线一路越过屋面，在四角折成一层层翼板。傍晚，翼板内侧的灯亮起来，从镜湖南岸也能认出这座塔。',
 '塔尖离街面约 147 米，几乎与中央电视塔的露天平台齐平。'),
'dawn':('roomfold','艺术街上方的一道折痕',
 '沿艺术街向东走，曙光塔的两面玻璃轮流映出海面和街区。把它们分开的银色竖棱，从楼座上方一路斜穿到东侧高檐。\n正门朝北。抬头看，玻璃上的折角离门越来越远。在十五层，这道折窗刚好围出一处安静的角落，放得下一张书桌。',
 '北面的折角从三楼往上逐层东移，到屋顶时已移过十米。'),
'galaxy':('ribbon','银色竖肋背后的花园',
 '从纱厂路的北门进来，沿弧窗经过等候席，就到了摆着海湾沙盘的前厅。玻璃从这里开始转弯，一直绕到另一侧。\n楼上的椭圆形楼板一层比一层多转一点，中间的楼梯和电梯却始终对齐。到了十七层，窗子忽然向内退了两米，树冠从两道银色竖肋之间探出来。',
 '十七层。木平台绕着茶室转了一圈，外面仍有一重银色竖肋。'),
'iron':('bark','榕树街的三重树影',
 '站在榕树街对面，看楼角最容易看出铁港大厦的层次。四段办公楼交替向东、向西探出，每到一处交接，青铜色的窗框便停下来，让出一排树。\n这三排树各有一座露台。透过树隙能看见几根深色方柱，柱子后面的房间，比上下两层都小了一圈。',
 '楼角的花槽沿两侧栏杆转弯，窗框从上一层重新起头。'),
'civic':('publicgarden','金穗街上的一扇大窗',
 '从金穗街的西门进市政塔，问讯台、自助填表台和办事窗口都在一楼。等候席旁摆着一座规划沙盘，来访者可以先找找自己住的街区。\n转到街对面再看，浅色石柱间开着一扇几乎有五层楼高的窗。窗里有树，有长凳，楼上几层的窗座也朝着这座庭院。',
 '西侧庭院的外沿与石柱齐平，背后是规划和公共服务部门的窗户。'),
'bay':('pool','会展大道转角的白色阳台',
 '从会展大道看，南湾酒店的每一道白色檐口都绕过圆角，朝海面转去。阳台的外沿时而向前探，时而往后收，最宽的地方容得下树池。\n酒店东门通向前台和海景会客厅。再往高处看，顶上最后一道白边围住了露天水池。水池靠北，木廊在另一侧。',
 '木廊在东南角，二十一道木格栅把影子投在廊下的地面上。'),
'gate':('seabridge','从两翼之间望向海峡',
 '白帆环岛路从酒店东门前经过。沿街走到两翼正中，视线能穿过开口，一直望到海峡。再向前几步，两道白色楼边就合在了一起。\n酒店最下面四层连成一座楼。五层起，客房分到南北两翼，中间的空隙逐渐变宽。到了十九层，玻璃连廊才又把两边接起来。',
 '两道弧形白边之间，十九层和二十层各有一圈通长的玻璃窗。'),
'marine':('marineglass','一面转向港湾的长窗',
 '航海中心就在白帆岛东岸。沿白帆环岛路从西门进来，门厅里可以查船期，墙边有票务室和港务咨询室。穿过大厅，海图旁是等候席。\n朝海的窗转过一个大弯，横向窗带顺着弧面一层层叠起。每隔六层，玻璃便向里退一步，在海风吹来的一面让出一座花园。',
 '沿着窗带往两端看，白色翼墙顺着楼身向北抬起。'),
'moon':('moonwater','望潮街的层层露台',
 '出了望潮街站往东走，先看见隔着树影的一排木格栅，再走几步，才能看全揽月湾酒店。最宽的一层露台伸到环海公路上方，水面从石檐下露出窄窄一线。\n北门里面是礼宾台和大堂吧，阅读角在会客厅旁。入夜后，望潮剧院的观众从这条街经过，抬头就能看见檐下透出的灯光。',
 '四层的水台沿北面铺开，落地窗外还留着一条走道。')}
def intro(k):
 b=nine[k];pic,heading,essay,cap=homes[k]
 street=b['street']+'   '+{'E':'东门','N':'北门','W':'西门','S':'南门'}[b['dir']]
 reverse=k in ['dawn','iron','bay','marine']
 stamp=k in ['exchange','civic','gate']
 if stamp:
  P.exempt=True
  h=H
  w=h*b['rise']['ratio']
  fig(k,0,0,h)
  x=w+35;right=R;ww=right-x
  P.txt(place(k)+'     '+street,x,49,12.1,green,'bold',tracking=1.32)
  P.txt(name(k),x-1,108,39.7,ink,'display',tracking=1.8)
  top=137;hh=197
  linkline('highline','九座高楼',x,649,138,green,muted,11.7)
  linkline(innerkey(k),'建筑剖视',R-200,649,136,green,muted,11.7)
  P.txt(str(P.num),R,650,13.4,ink,'demi','right')
  P.link('buildindex',x,19,ww,42)
 else:
  mast(name(k),street,place(k),k='highline')
  h=502;w=h*b['rise']['ratio']
  xx=R-w if reverse else M
  fig(k,xx,111,h)
  x=M if reverse else xx+w+31
  ww=CW-w-31;right=x+ww
  top=111;hh=211 if k!='moon'else 201
 # 图像的细节是与立面相对的街景或局部特写。
 if k=='moon':hh=195
 if k=='civic':hh=211
 photo('pier_'+pic,x,top,ww,hh,pos=(.5,{'exchange':.24,'civic':.81,'moon':.59,'galaxy':.54}.get(k,.5)))
 # 特写用独立的短图注，避免遮住立面。
 caption(cap,x,top+hh+19,ww,11.05)
 by=top+hh+(72 if ww<420 else 64)
 P.txt(heading,x,by,19.9,ink,'display',w=ww,tracking=.25)
 lower=578 if stamp else 569
 body(essay,x,by+31,ww,lower-15,13.75,22.24,pad=8.3)
 P.line(x,lower,right,lower,line,.71)
 tag={'exchange':'塔尖 146.96 m','dawn':'高檐约 104 m','galaxy':'花园 17F','iron':'露台 9F、15F、22F','civic':'庭院 15F 至 19F','bay':'客房 4F 至 32F','gate':'连廊 19F、20F','marine':'观景厅 20F','moon':'水台 4F'}[k]
 P.txt(str(len(b['levels']))+' 层',x,lower+30,14,indigo,'bold')
 P.txt('屋面 '+xheight(b['roof'])+' m',x+ww*.225,lower+30,13.2,ink,'sans',w=ww*.31)
 P.txt(tag,right,lower+30,12.55,muted,'sans','right',w=ww*.444)
 if not stamp:P.link(innerkey(k),x,lower-3,ww,46)

def strip(k,js,x,y,w,h,labels=None):
 """正北向上；同一行统一比例，同一栋楼的投影原点不作移动。"""
 records=[rec(k,j) for j in js]
 cell=w/len(js);u=min((cell-13)/26,(h-32)/26)
 for t,(j,p)in enumerate(zip(js,records)):
  cx=x+(t+.5)*cell;cz=y+(h-25)*.5
  proj=lambda a,b:(cx+a*u,cz+b*u)
  for loop in p['decks']:P.path([proj(*v)for v in loop],'#E5C190',brass,.67)
  for q,loop in enumerate(p['outlines']):
   P.path([proj(*v)for v in loop],('#D4E3DF' if q!=2 else '#F0BF76'),green,.78)
  for m in p['cores']:
   a=pi*m['a']/180;c=cos(a);s=sin(a)
   points=[proj(m['x']+c*xx-s*zz,m['z']+s*xx+c*zz) for xx,zz in rectpoly(-m['w']/2,-m['d']/2,m['w'],m['d'])]
   P.path(points,indigo)
  if k=='dawn':
   pt=p['outlines'][0][1];P.dot(*proj(*pt),3.55,bronze,pearl,.8)
  if k=='iron':
   for a in [-1,1]:
    for c in [-1,1]:P.dot(*proj(a*7.2,c*7.57),1.62,bronze)
  if k=='moon'and j==4:
   P.path([proj(*p)for p in rectpoly(-9.94,-8.575,10.56,2.37)],'#449DA3')
  if labels:P.txt(labels[t],cx,y+h-5,11.25,muted,'sans','center',w=cell-5)
  else:P.txt(str(j)+'F',cx,y+h-5,11.8,indigo,'demi','center')
def points(k,spots,x,y,w):
 cam=nine[k]['open'];ox,oy,oz=cam['origin'];a,b,c=cam['axis'];u=hypot(a,c)
 dx,dz=c/u,-a/u
 uvx,uvy,uvz=b*dz,c*dx-a*dz,-b*dx
 for i,(vx,vy,vz)in enumerate(spots):
  xx=vx-ox;zz=vz-oz;yy=vy-oy;scale=w/cam['span']
  P.marker(i+1,x+.5*w+scale*(dx*xx+dz*zz),y+w*.5/cam['ratio']-scale*(uvx*xx+uvy*yy+uvz*zz),9.7,bronze)
def shoot(k,x,y,w):
 photo('open_'+k,x,y,w,w/nine[k]['open']['ratio'])
def labels(ll,x,y,w):
 for i,(title,desc) in enumerate(ll):
  yy=y+i*70.3
  P.marker(i+1,x+9.8,yy-4.3,9.65,bronze)
  P.txt(title,x+33,yy,15.54,ink,'bold',w=w-33)
  body(desc,x+33,yy+22,w-33,yy+43.5,12.29,18.5,col=muted)
def indexlink(k,x,y,w):
 linkline(mainkey(k),name(k)+'外观',x,y,w,indigo,muted,11.5)
def exchange():
 k='exchange';mast('在塔冠下看海湾','三十七至四十层    从会展西街一侧剖开',name(k),k=mainkey(k))
 shoot(k,M,114,574)
 x=645
 for j,(no,title,text)in enumerate([
  (40,'屋顶平台','离街面 122.8 米。长椅面向窗外，望远镜朝向远处的楼群。抬头便是塔冠的底部。'),
  (39,'设备层','楼梯在这里继续向上，旁边成排的空调机组和独立的值班室占去大半层。'),
  (38,'数据机房','机柜排成一道道窄巷。值班室单独隔开，从门外不必穿过机房便能走到电梯。'),
  (37,'合规审查部','这是最高一层办公室。听证室与面谈室各有独立的门，审查组和法务组在同层办公。')]):
  y=116+120*j
  P.line(x,y,R,y,line,.7)
  P.txt(str(no)+'F',x,y+26,12.9,indigo,'demi')
  P.txt(title,x+46,y+26,17.1,ink,'display')
  body(text,x,y+51,R-x,y+112,13.47,19.87)
 caption('二十八至三十七层，层高都是三米。再往上，楼层间距恢复到三米二。',M,604,580,11.7)
def dawn():
 k='dawn';mast('窗边多出一张书桌','十五层    会议室与折窗',name(k),k=mainkey(k))
 w=569;shoot(k,M,113,w)
 # 读书台靠北，等候厅在南；剖视时北面朝读者。
 points(k,[(.1,.92,-9.53),(-3.69,.79,-5.32),(4.63,.87,-5.39),(-3.61,.85,5.63)],M,113,w)
 x=637
 labels([('折窗读书台','沿北窗最深的转角摆放，离会议桌还有一条过道。'),('运营例会室','长桌靠近西北面，落座后能从一侧的长窗望向艺术街。'),('分组讨论室','隔着中间的走道，几张小桌可以分别围坐。'),('会前等候厅','窗前留出沙发和茶几，旁边就是会务工作间。')],x,135,R-x)
 P.line(x,411,R,411,line,.66)
 strip(k,[3,15,28],x-5,424,R-x+9,130)
 caption('从三楼到顶楼，北窗的折角逐渐向东偏移。褐点标出折角的位置，深蓝色为楼梯和电梯。',x,579,R-x,11.55)
 body('十五层的北窗前，例会室和讨论室各占一边。开会前想安静读几页材料，沿着两间屋子之间的走道向北走，就到了一张临窗的桌子。',M,584,w,615,13.38,21.2)
def galaxy():
 k='galaxy';mast('穿过茶室，绕楼一周','十六至十八层    花园与外廊',name(k),k=mainkey(k))
 w=619;shoot(k,M,116,w)
 x=689
 P.txt('向内退的窗',x,141,18.7,ink,'display')
 body('从十六层的方案室上来，窗外忽然多了一圈木地板。十七层的点心厨房在北边，南边是花园茶室，读书的角落留在西侧。',x,175,R-x,305,13.8,22.5)
 P.line(x,328,R,328,line,.6)
 P.txt('沿着外廊',x,363,18.7,ink,'display')
 body('上面一层的档案室又向外伸出，恰好替下面的步道遮了阳。站在栏杆边，透过竖肋的缝隙还能俯瞰纱厂路。',x,396,R-x,506,13.7,21.7)
 P.line(M,523,R,523,line,.68)
 strip(k,[4,17,26],M,528,303,97)
 body('四楼、十七楼和二十六楼的长边朝向各不相同。楼板在转，电梯的位置始终没动。中间图上的浅褐色一圈，就是十七楼的花园。',372,558,536,613,13.78,22.5)
def iron():
 k='iron';mast('树梢上方又是一层办公室','八至十层    楼角的露台',name(k),k=mainkey(k))
 w=613;shoot(k,304,113,w)
 x=M
 P.txt('九楼的转弯处',x,140,19,ink,'display')
 body('八楼的办公室偏西，十楼则向东挪了一截。夹在中间的九楼，最外面的一圈留给了露台。\n从会议室出来，向西就是树荫。沿栏杆绕到南边，头顶的楼檐逐渐退开，阳光能一直照到花槽底下。',x,177,231,410,13.8,22.6)
 linkline('bus11','榕树街沿线的车站',x,488,225,green,muted,11.6)
 P.line(M,523,R,523,line,.7)
 strip(k,[9,15,22],M,528,308,97)
 body('浅褐色的露台顺着下一层的外墙伸出。从榕树街望去，九楼和二十二楼的树冠都在西侧。十五楼的那一排长在东侧。',372,557,531,615,13.7,22.4)
def civic():
 k='civic';mast('十五层的庭院，十九层的窗','十五至十九层    金穗街一侧',name(k),k=mainkey(k))
 w=599;shoot(k,M,114,w)
 x=668
 for j,(n,title,t)in enumerate([
  (19,'公共服务部','工单组与服务组的窗座，正对着树梢上方的开口。'),
  (18,'档案室','个案档案室旁有编目室，窗边另留一排座位。'),
  (17,'共享餐厅','备餐间在一边，靠庭院的一面安放了餐桌和窗座。'),
  (16,'城市规划部','规划组与测绘组之间有取阅台，来回经过都能看见庭院。'),
  (15,'庭院与协调室','树就种在这一层。会前等候厅隔着过道望向协调室。')]):
  y=115+j*99.8;P.line(x,y,R,y,line,.68)
  P.txt(str(n)+'F',x,y+26,12.9,green,'demi');P.txt(title,x+45,y+26,16.7,ink,'display')
  body(t,x,y+51,R-x,y+89,13.43,19.5)
 caption('五层楼高的开口面向西边的金穗街。庭院西侧只留了几根浅色石柱。',M,599,w,11.8)
def bay():
 k='bay';mast('窗子是直的，阳台却在转弯','二十二至二十四层    由海面向南看',name(k),k=mainkey(k))
 w=618;shoot(k,M,114,w)
 x=688
 P.txt('隔壁的阳台',x,140,18.5,ink,'display')
 body('同一层的客房并排开向北面，房间之间伸出几片木隔板。退到窗前看，隔壁的树冠刚好越过隔板。',x,173,R-x,307,13.7,22.7)
 P.line(x,319,R,319,line,.6)
 P.txt('上下两层',x,353,18.5,ink,'display')
 body('二十三楼开始，三米便是一层。两排窗之间的距离缩短了，阳台外沿的曲线仍一层层向旁边移动。',x,386,R-x,510,13.7,22.3)
 P.line(M,527,R,527,line,.67)
 x=M+2
 for j,level in enumerate([22,23,24]):
  s=rec(k,level)['decks'][0]
  ps=[(x+187+14.6*a,544+j*27+(b+9)*4.1)for a,b in s if b< -6.95]
  ps.sort()
  P.poly(ps,[indigo,bronze,green][j],1.72)
  P.txt(str(level)+'F',x+382,550+27*j,11.4,muted,'demi')
 body('左图沿北侧截取三条阳台边线。靠海最深的一湾，在这一层的窗下，到了楼上就偏到了另一间客房。',478,559,437,618,13.65,21.4)
def gate():
 k='gate';mast('楼上的书架，楼下的茶座','十九、二十层    从白帆环岛路望向海峡',name(k),k=mainkey(k))
 w=608;shoot(k,309,112,w)
 x=M
 P.txt('在十九楼会合',x,141,18.4,ink,'display')
 body('朋友分住两翼，约喝茶时不必都回到大堂。南北两边各有电梯，到了十九楼，往中间走就会在茶座碰面。',x,172,233,310,13.67,22.5)
 P.line(x,321,277,321,line,.65)
 P.txt('再上一层',x,354,18.4,ink,'display')
 body('连廊里摆着一排书架。翻书的长椅背靠两侧客房，中间留出一条通往另一翼的路。两层楼的窗外都是同一片海。',x,386,233,507,13.6,22.3)
 P.line(M,526,R,526,line,.7)
 strip(k,[5,19,24],M,531,336,95)
 body('五楼开始，南、北两翼各有自己的梯厅。十九楼这道连廊宽十一米，二十楼仍然相通。南翼到二十三楼结束，二十四楼的客房全在北翼。',391,556,524,615,13.61,22.15)
def marine():
 k='marine';mast('弧窗前的船期调度厅','二层    窗外是东南水面',name(k),k=mainkey(k))
 w=575;shoot(k,M,115,w)
 x=648
 spots=[(.65,1.05,6.53),(5.57,.81,-.68),(-5.91,1,.71),(-2.5,.81,-6.9)]
 points(k,spots,M,115,w)
 labels([('三组调度席','顺着弧窗转向，分头望向港池和进出港的航道。'),('船期海图','大桌放在东面，摊开的海图可以从几边一起看。'),('通信台','面向调度厅，离西侧交班等候席只有几步。'),('值班室','北窗下的独立房间，与临海一侧的调度席相隔一座梯厅。')],x,138,R-x)
 P.line(x,420,R,420,line,.69)
 P.txt('向上六层',x,454,18.5,ink,'display')
 body('沿海的这面弧窗，到了八楼和十四楼，窗前又是调度席。夹在其间的五楼、十一楼，以及更高的十七楼，都有面海的花园。',x,487,R-x,606,13.7,22.7)
 caption('二楼南侧。三组桌椅朝向窗外，船期海图在右手边。',M,619,w,11.33)
def moon():
 k='moon';mast('水面映出北窗的木格栅','四层    望潮街一侧的露台',name(k),k=mainkey(k))
 w=554;shoot(k,M,113,w)
 x=625
 P.txt('四间朝海的客房',x,143,18.7,ink,'display')
 body('从梯厅出来，茶房在身后，四间客房朝北排开。最西侧的两间窗外是一方浅水，水面跟着檐口转过一个小角。',x,175,R-x,284,13.7,22.65)
 P.line(x,308,R,308,line,.69)
 P.txt('逐层后退的客房',x,342,18.7,ink,'display')
 body('朝海的房间越往上越少。七楼还排得下三间，十楼只剩两间套房。楼上每收进一截，楼下就多一片能摆茶桌的地方。',x,375,R-x,504,13.7,22.65)
 P.line(M,528,R,528,line,.66)
 strip(k,[4,7,10,13],M,531,384,95)
 body('四楼、七楼、十楼和十三楼的外墙依次往南、往东退。浅褐色的露台大多留在北边和西边，朝南的一边几乎没动。',455,557,460,617,13.64,22)
interiors={t.__name__:t for t in (exchange,dawn,galaxy,iron,civic,bay,gate,marine,moon)}
def hills():
 add('highline','海湾与两座岛上的高楼',chart)
 for k in sequence:
  P.register(mainkey(k),name(k),place(k)+' · '+nine[k]['street'])
  add(mainkey(k),name(k),lambda k=k:intro(k))
  add(innerkey(k),name(k)+' · '+tags[k]+'剖视',interiors[k],2)

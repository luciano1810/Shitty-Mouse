"""Print the Jinghu concept atlas from the game survey and the viewer's orthographic plates."""
from pathlib import Path
import math, json
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
root=Path(__file__).resolve().parents[3]
folder=root/'output/pdf'
folder.mkdir(exist_ok=True,parents=True)
shots=root/'output/playwright/jinghu'
d=json.loads((root/'docs/jinghu/survey.json').read_text())
for name,f,index in [('cn','STHeiti Light.ttc',1),('bd','STHeiti Medium.ttc',1),('song','Supplemental/Songti.ttc',0),('num','Avenir Next.ttc',0),('latin','Avenir Next.ttc',2)]:
    fm.registerFont(TTFont(name,'/System/Library/Fonts/'+f,subfontIndex=index))
W,H=1360,850
pdf=Canvas(str(folder/'镜湖足球场_概念设计.pdf'),pagesize=(W,H),pageCompression=1)
pdf.setTitle('镜湖足球场   |   建筑与轨道接驳概念设计');pdf.setAuthor('潮湾市   /   城市设计研究')
paper='#f7f5ed';ink='#103c40';teal='#147568';faint='#d1dbd2';muted='#526965';warm='#cc4c23';gold='#f6ac59';grey='#e8ece3';lake='#86c8c2';rail='#19679e';bus='#704799';white='#fffefa'
def rect(x,y,w,h,c,r=0):
    pdf.setFillColor(HexColor(c));pdf.roundRect(x,H-y-h,w,h,r,stroke=0,fill=1)
def ln(x,y,u,v,c=faint,w=1,dash=[]):
    pdf.setStrokeColor(HexColor(c));pdf.setDash(dash);pdf.setLineWidth(w);pdf.line(x,H-y,u,H-v);pdf.setDash([])
def circle(x,y,r,c):
    pdf.setFillColor(HexColor(c));pdf.circle(x,H-y,r,fill=1,stroke=0)
def tx(s,x,y,size=16,c=ink,f='cn',a='l'):
    pdf.setFillColor(HexColor(c));pdf.setFont(f,size)
    {'l':pdf.drawString,'r':pdf.drawRightString,'m':pdf.drawCentredString}[a](x,H-y,str(s))
def para(s,x,y,w,size=16,col=muted,step=1.64):
    cur=''
    for ch in s:
        if ch=='\n' or (fm.stringWidth(cur+ch,'cn',size)>w and ch not in '、，。）》：；”'):
            tx(cur,x,y,size,col);y+=size*step;cur=''
        if ch!='\n':cur+=ch
    tx(cur,x,y,size,col)
    return y+size*step
def image(key,x,y,w,h,focus=.5,scale=1):
    # All plates use the same orthographic sensor.
    sw=max(w,h*1900/1210)*scale;sh=sw*1210/1900
    pdf.saveState();path=pdf.beginPath();path.rect(x,H-y-h,w,h);pdf.clipPath(path,stroke=0)
    pdf.drawImage(str(shots/(key+'.png')),x+(w-sw)/2,H-y-h+(h-sh)*(1-focus),width=sw,height=sh)
    pdf.restoreState()
def head(n,tag,title,meta):
    rect(0,0,W,H,paper);rect(46,33,20,5,warm);rect(46,42,20,3,ink)
    tx('镜湖足球场',78,46,15,ink,'bd');tx('JINGHU    /    '+tag,196,46,13,teal,'num')
    tx(f'JH     /     {n:02}     —     11',1314,46,14,ink,'num','r');ln(46,63,1314,63)
    tx(title,46,118,37,ink,'bd');tx(meta,1314,115,15,muted,'cn','r')
def end(note='潮湾市游戏世界   ·   建筑概念，未接入游戏'):
    ln(46,797,1314,797);tx(note,46,824,12,muted);tx('DESIGN STUDY     /     01',1314,824,11,teal,'num','r');pdf.showPage()
def item(i,title,body,x,y,w,size=16):
    ln(x,y,x+w,y);tx(i,x,y+29,15,warm,'num');tx(title,x+39,y+30,20,ink,'bd')
    return para(body,x,y+61,w-3,size)
def lab(x,y,s,bg=ink,sz=13,fg=white):
    w=fm.stringWidth(s,'bd',sz)+19;rect(x-w/2,y-sz*.72-4,w,sz+11,bg,3);tx(s,x,y+sz*.39,sz,fg,'bd','m')
def pin(x,y,i,c=warm,r=13):
    circle(x,y,r+2,white);circle(x,y,r,c);tx(i,x,y+4.8,13,white,'num','m')
def fact(x,y,n,s):
    tx(n,x,y,33,ink,'num');tx(s,x,y+27,15,muted,'cn')
def path(points,color,w=1,fill=False,dash=[]):
    p=pdf.beginPath();p.moveTo(points[0][0],H-points[0][1])
    for x,y in points[1:]:p.lineTo(x,H-y)
    pdf.setLineWidth(w);pdf.setLineJoin(1);pdf.setLineCap(1);pdf.setDash(dash);pdf.setStrokeColor(HexColor(color));pdf.setFillColor(HexColor(color))
    if fill:p.close()
    pdf.drawPath(p,stroke=not fill,fill=fill);pdf.setDash([])
def arrow(x,y,u,v,color=warm,w=3):
    ln(x,y,u,v,color,w);a=math.atan2(v-y,u-x)
    path([(u,v),(u-11*math.cos(a-.46),v-11*math.sin(a-.46)),(u-11*math.cos(a+.46),v-11*math.sin(a+.46))],color,fill=True)
def north(x,y):
    path([(x,y-18),(x+8,y+7),(x,y+2),(x-8,y+7)],ink,fill=True)
    tx('N',x,y+25,13,ink,'num','m')
def frame(x,y,w,h,x0,z0,k,route=False):
    def xy(a,b):return x+(a-x0)*k,y+(b-z0)*k
    def poly(src,c,w=1,fill=False,dash=[]):path([xy(*v) for v in src],c,w,fill,dash)
    pdf.saveState();p=pdf.beginPath();p.rect(x,H-y-h,w,h);pdf.clipPath(p,stroke=0)
    rect(x,y,w,h,'#e8e7d8')
    for kind,a,b,c,e in d['gardens']:
        if kind in ['tennis','playground','opencinema','pocketpark']:rect(*xy(a,b),c*k,e*k,'#b7cca6')
    for color,inc in [('#cfcebd',3.2),('#fffdf6',0)]:
        for name,width,points in d['roads']:poly(points,color,k*(width+inc))
    for name,width,points in d['roads']:
        if name=='环湖西路':poly(points,bus,2.6)
    for name,a,b,c,e,t,key in d['buildings']:
        hit=key in ['bld-civic-park-128','bld-civic-park-130','infill-0368','infill-0393','infill-0470']
        rect(*xy(a+.08,b+.08),(c-.16)*k,(e-.16)*k,'#c5c6b7' if not hit or route else '#e8b599')
    poly(d['lake'],lake,fill=True)
    poly(d['blue'],'#d6e1e5',1.8*k)
    poly(d['blue'],rail,3.1,dash=[7,5])
    for a,b in d['bus']:circle(*xy(a,b),6,white);circle(*xy(a,b),4,bus)
    a,b,c,e=d['bounds']
    if not route:poly([[a,b],[c,b],[c,e],[a,e],[a,b]],teal,3.3)
    if route:
        rect(*xy(587,420.5),72*k,34*k,ink,6*k)
        rect(*xy(591,424.5),64*k,26*k,'#2f8875',3*k)
        rect(*xy(600,426.5),46*k,22*k,'#72ac86')
        ln(*xy(623,426.5),*xy(623,448.5),white,1)
        rect(*xy(734.87,485.68),12*k,15.67*k,'#4a91ad',2)
        rect(*xy(739.5,501.2),2.9*k,5.78*k,rail)
        poly(d['passage'],white,4.4*k+3);poly(d['passage'],'#f19254',4.4*k);poly(d['passage'],warm,2.1)
        for i,(a,b) in enumerate(d['passage']):
            circle(*xy(a,b),4 if i in [0,8] else 2.8,white)
    pdf.restoreState()
    return xy
def scale(x,y,k,n=10):
    rect(x-9,y-19,n*k+18,37,white,3);ln(x,y,x+n*k,y,ink,3);ln(x,y,x+n*k/2,y,teal,3)
    tx('0',x,y-5,10,ink,'num');tx(str(n)+' m',x+n*k,y-5,10,ink,'num','r')
# 01
rect(0,0,W,H,ink);image('home',0,0,W,635,.36)
rect(0,628,W,222,ink);rect(50,662,46,6,gold)
tx('镜湖足球场',46,752,68,white,'bd');tx('J I N G H U     F O O T B A L L     G R O U N D',51,802,15,'#a9d8c9','num')
tx('一条街穿过球场',699,709,36,white,'song')
tx('首层西侧训练，东侧到达。沿着看台下的环廊，',700,753,19,'#d6ede2')
tx('两边观众可以在车流上方相遇。',700,786,19,'#d6ede2')
tx('概念设计     /     01',1306,681,14,gold,'bd','r');tx('潮湾市    ·    镜湖西岸',1306,802,14,white,'cn','r')
pdf.showPage()
# 02
head(2,'SITE SURVEY','绿框内有一条路、两座车库和一段隧道','现状测绘    /    北向上    /    世界坐标，米')
xy=frame(46,152,841,568,574,405,8.26)
for a,b,s in [(591.6,429,'街屋 368'),(594.5,446.2,'公园地下车库'),(619,446.2,'城市体育馆'),(619.5,423,'街屋 470'),(645,420.5,'街屋 393'),(649,465,'公共停车楼'),(604,470.8,'音乐厅')]:lab(*xy(a,b),s,ink,12)
lab(*xy(668.8,438.8),'镜湖',teal);lab(*xy(633.7,410),'环湖西路',bus,12)
lab(*xy(651.5,435),'12 路双向站',bus,12);lab(*xy(611,461),'桂园街','#606858',12)
lab(*xy(625,454.9),'B 线地下区间',rail,11);lab(*xy(597.6,416.8),'用户圈地',teal,12)
scale(66,691,8.26);north(854,187)
fact(921,191,'75.6 × 38.6','圈地近似长宽  /  米');fact(1141,191,'2,916','近似面积  /  平方米')
item('01','先分清两条线','紫线是沿环湖西路行驶的 12 路公交。蓝虚线是中央线隧道，圈内没有地铁站台。B04 镜湖站在东南侧。',921,246,393)
item('02','五栋建筑纳入更新','旧体育馆、公园地下车库和三处街屋让出地面。原有体育功能并入主馆。北侧两栋街屋跨框，整栋调整需另行协调。',921,405,393)
item('03','东南角收进停车楼之前','新外墙止于 Z 454.3 附近，保留从 Z 455 起的公共停车楼。窄缝不作人行通道。东门朝湖，主入口放在西南侧。',921,572,393)
tx('橙色为拟置换建筑，绿线为手绘框配准范围。图中长度按城市生成器的米制坐标计算。',46,755,15,muted)
end('配准依据    12 路城市体育馆与音乐厅站位、现有馆舍边线。绿框四边受截图线宽影响，按约数表达。')
# 03
head(3,'ARCHITECTURE','把训练馆、门厅和看台收进同一圈外墙','从湖岸望向主场    /    单体与分层')
image('east',46,149,774,470);image('split',839,149,475,470)
for i,x,t,desc in [('01',46,'底层落地','街面玻璃围合训练馆和到达厅，门洞只在入口和穿行道路处分开。'),('02',476,'中层连通','两翼在同一层合拢。竖向肋条跨过环廊外缘，继续托起上部看台。'),('03',906,'屋檐随看台起伏','端看台九排，边看台四排。顶篷随排数升降，在场地中央留开口。')]:item(i,t,desc,x,645,397,15.5)
end('分层图从下往上依次为首层、观众环廊、比赛层、看台及折板雨篷。拆解间距仅用于读图。')

# 04-06 | Register all orthographic plans from the viewer frustum.
def plan(key):
    x,y,w,h=46,150,882,538
    image(key,x,y,w,h)
    k=w/(79*.66*1900/1210)
    north(891,185);scale(68,658,k)
    return lambda a,b:(x+w/2+k*a,y+h/2+k*b)
def sub(i,t,desc,y):
    item(i,t,desc,960,y,354,15.4)
def bottom(note):
    ln(46,710,928,710);para(note,46,740,877,15.5)
head(4,'GROUND FLOOR','下层就是体育场的主馆','首层平面    /    +0.13 m    /    保留原路')
g=plan('ground')
for x,z,n in [(-6,0,'1'),(-29.5,-7,'2'),(-29.5,7,'3'),(-20.63,-4.3,'4'),(24,-4,'4'),(13.4,6,'5'),(30,6.9,'6'),(27.7,11.7,'7')]:pin(*g(x,z),n,teal if n in ('4','7') else warm)
lab(*g(-21,19.3),'南门主入口',ink);lab(*g(31.2,-12.2),'东厅',ink);lab(*g(12.8,-19.9),'环湖西路',bus)
sub('01','练球馆与健身区','首层中西部保留体育馆的日常用途。13.4 × 19 米技术训练场有防护网和两座小球门，靠街一侧设跑步机与单车。',156)
sub('02','两队更衣  /  03  康复与战术','更衣室、理疗床和战术桌沿西侧布置。门朝向队员走廊，训练的人不需要穿过观众售票区。',314)
sub('04','东西梯厅  /  05  原路通行','南门和西门进主馆。临湖一侧进东厅。两侧观众均可上楼换区，跨街人流留在环廊。12 路仍在原双站上下客。',469)
sub('06','地铁到达  /  07  观众直梯','地铁楼梯和公共直梯先到东厅。向西接票务和观众楼梯，向南转进东南直梯。',631)
bottom('图中上方为北。训练场和比赛场是同一座场馆里的两块不同用场。日常训练直接从地面进入，比赛日只在前往看台的入口验票。')
end()
head(5,'PUBLIC CONCOURSE','跨街的这一层，同时服务两边看台','观众环廊平面    /    +6.40 m')
g=plan('concourse')
for x,z,n in [(-11,5,'1'),(5.6,-5,'2'),(14.2,10.08,'3'),(-10,-13,'4'),(10,-13,'4'),(-20.6,-5,'5'),(23.8,-4,'5'),(27.7,11.9,'6')]:pin(*g(x,z),n,teal if n in ['5','6'] else warm)
for s in [-1,1]:
    for j,z in enumerate([-8,0,8]):lab(*g(s*32.3,z),('E' if s>0 else 'W')+str(j+1),ink,11)
arrow(*g(-19.4,0),*g(20,0),warm,3.1)
lab(*g(0,-1.65),'公共横廊',warm,12)
sub('01','朝南的球迷街','主队商店、热饮简餐和咨询台沿同一侧开窗。排队空间放在窗口一侧，中央保留连续的东西向通道。',156)
sub('02','队务和医疗','北侧安排赛前更衣和医疗。队员由西梯进入，赛前使用中部登场口。开赛后再开放给观众。',311)
sub('03','放映区  /  04  洗手间','原露天影院的放映活动移至环廊东南角。长凳朝屏幕布置，洗手间分设在北侧两端。',469)
sub('05','梯厅  /  06  直梯','两端共六组登场梯，上行 4.80 米。东南直梯在本层和比赛层均开门，验票放在梯前。',628)
bottom('蓝绿标记表示竖向交通，橙色箭头表示从西厅到东厅的公共通路。非比赛日，商店、放映和健身功能可单独开放。')
end()
head(6,'SEATING BOWL','场地沿东西向铺开，端看台加深','比赛层平面    /    +11.20 m    /    不设跑道')
g=plan('plan')
lab(*g(0,-19.68),'北侧 352 席，含主席席 72',ink);lab(*g(0,19.73),'南侧 364 席',ink)
lab(*g(-29.3,-19.68),'西端 288',teal,12);lab(*g(29.3,-19.68),'东端 276',teal,12)
for s in [-1,1]:
    for z in [-8,0,8]:arrow(*g(s*30.25,z),*g(s*26.75,z),warm,2.3)
pin(*g(27.75,11.85),'E',teal)
fact(959,190,'1,384','模型逐排计数  /  观众席');fact(1189,190,'14','技术席，另计')
sub('01','46 × 22 米的小场足球','绿框南北进深约 38.6 米。扣掉停车楼边界、看台和周边缓冲，场地按游戏内小场赛制设计。',254)
sub('02','端部九排，长边四排','两端合计 564 席，两侧长边共 716 席，弧角补足 104 席。端部白色座椅拼出球场缩写，西侧大屏朝场内。',416)
sub('03','入口落在座席之间','每端三条登场通道，另有两处看台踏步。东南角为直梯退让，以场边平层进入，保留轮椅观赛区的调席余量。',594)
bottom('两边线至看台前缘各约 2.2 米，球门线后约 3.5 米。座席行距 0.80 米，逐排上升 0.40 米。净容量需待视线、无障碍与疏散排座复核。')
end('本图表达游戏用小场比赛与观众席比例，不作为标准十一人制场地或许可容量。')
# 07
head(7,'ROAD SECTION','让路穿过建筑，原线位一米也不挪','东西向剖切    /    环湖西路断面')
image('cut',46,151,815,374,.40);image('gate',879,151,435,240,.63)
tx('南侧路口，面向来车方向',881,420,17,ink,'bd')
para('拱口跟随弯道。车道保持双向通行，路面到门头下缘的模型净高约 5.29 米。公交候车牌嵌在门楣上方。',881,452,415,15.4)
ln(46,548,1314,548)
for x,v,t in [(46,'+11.20','比赛场坪'),(259,'+6.40','连续环廊'),(477,'+0.13','首层大厅'),(688,'4.50','双向车道宽'),(896,'9.40','沿道路法线的预留宽'),(1120,'21.80','上部桁架轴距')]:fact(x,597,v,t)
para('两边各保留约 1.42 米原人行道，墙面再向外让。北口斜交，图上呈东西向约 10 米的开口。双向公交站间距、线路走向、路缘和周边交叉口沿用现状。',46,675,598,16)
para('隧道上方的街墙由转换梁承托。上部主轴位于 X 621.45 与 643.25。为让出室内练球馆，中间两榀的地面西支点退至 X 606.64，须另行复核转换受力。',695,675,607,16)
end('设计标高与净高是概念模型几何值。地面无柱段最长约 36.61 米，不能用上层桁架轴距代替地面支点间距。')
# 08
head(8,'METRO CONNECTION','镜湖站增开球场口，沿湖南岸步行到场','B04 中央线    /    站厅外新增通道约 104 米')
xy=frame(46,151,904,573,571,402,4.68,True)
for a,b,s,c in [(622.8,437.3,'镜湖足球场',ink),(708,435.5,'镜   湖',teal),(651.4,479.2,'中央线  B',rail),(694,500.1,'南湾大道',muted),(620.6,412.8,'12 路公交',bus),(701,456.6,'新建地下通道',warm),(737.9,479.05,'镜湖站  B04',rail),(732.6,513,'原南口',ink),(662.3,436.3,'球场口',warm)]:lab(*xy(a,b),s,c,13)
for k,i in enumerate([0,2,4,8]):pin(*xy(*d['passage'][i]),str(k+1),warm,11)
scale(69,696,4.68,20);north(907,183)
sub('01','站厅开口','从非付费区的西端开门，先沿北站台上方接出，再穿过站盒北墙。两组进出站闸和原南口原位保留。',152)
sub('02','绕开南岸街屋','通道先转向西北，在街屋北侧进入沿岸带。全程按站厅标高 −10.95 米平接，净宽 4.40 米。',307)
sub('03','夹在湖岸和楼基之间','按游戏地块平面量算，通道净边至湖岸最少约 3.3 米，至停车楼地块约 2.6 米。未计结构外墙和基础外扩。',456)
sub('04','在东厅上行','终点在 X 653、Z 445。公共直梯和楼梯通往地面。地铁服务不依赖比赛开场，也不需穿过球场验票线。',622)
tx('蓝虚线为既有地铁，紫线为既有公交，橙色为新增步行通道。站内距离与垂直交通另计。',46,758,15,muted)
end('从西端开口至东厅下方的中心线折长 104.03 米。按 1.2 米每秒估算，单走平段约 87 秒。')
# 09
head(9,'ARRIVAL SEQUENCE','出站后先到公共门厅，再选择看台入口','轨道、地铁公共区、场馆验票区分别管理')
image('station',46,151,614,354,.57);image('entry',681,151,633,354,.45)
lab(145,180,'01   镜湖站西端',rail,15);lab(788,180,'02   球场东厅',teal,15)
m=[('−15.845','侧式站台'),('−10.95','闸外站厅'),('104 m','滨湖通道'),('+0.13','公共东厅'),('+6.40','观众环廊'),('+11.20','场边通道')]
for i,(v,t) in enumerate(m):
    x=57+i*219
    tx(v,x,566,26,rail if i<2 else warm if i==2 else ink,'num');tx(t,x,600,17,ink,'bd')
    if i<5:arrow(x+126,563,x+183,563,muted,1.5)
ln(46,633,1314,633)
for x,t,s in [(46,'平峰到达','训练者和附近居民出站后，能直接走向东侧湖岸。去西馆的人从环廊过街，不在路口横穿。'),(484,'轮椅及婴儿车','出闸后沿平通道到地铁公共直梯，南向出门到东厅。转至东南观众直梯，门朝西打开，避开阶梯。'),(921,'散场与闭馆','散场时分流到西南主入口、湖岸出口及地铁通道。闭馆后封闭观众梯前，保留球场口至街面的公共路径。')]:
    tx(t,x,670,19,ink,'bd');para(s,x,703,387,15.3)
end('无台阶路径从出闸后的公共站厅起算。既有站台换层设施沿用游戏现状。')

# 10
head(10,'MATCH DAY','一块全天在用的场地','游戏内容提案    /    时段仅供关卡设计')
image('night',46,149,754,433,.45)
image('arena',817,149,497,266,.5)
tx('日常经营',822,452,20,ink,'bd')
para('上午开放社区训练，下午有校队合练。晚上可能是联赛，也可能是环廊放映。赛前才摆出快闪摊、围栏与安检桌。地铁客流照常去湖边。',822,486,470,16)
for x,i,t,desc in [(46,'01','训练馆散球','碰翻器材车，足球从防护网的门口滚向接待台。教练停下绕桩练习，队员追球，工作人员收拾散落器材。'),(479,'02','中场补给','简餐档备好下一轮饮料。撞翻推车后，清洁员划出湿滑区，排队人群转去另一侧窗口。'),(910,'03','赛后放映','碰倒放映架会让画面歪向侧墙。管理员检查支架，散场球迷转头围观。恢复后继续播放比赛回顾。')]:
    item(i,t,desc,x,610,395,15.5)
end('上述日程、角色反应、道具联动和定损均为玩法设计。模型表现一个比赛瞬间，未更改游戏运行逻辑。')
# 11 | road overlay
head(11,'ALIGNMENT REGISTER','道路原线与新馆轮廓叠合','尺寸追溯    /    设计边界与待复核项')
x,y,w,h=46,149,708,440
image('master',x,y,w,h)
k=w/(111*.66*1900/1210)
def pt(x0,z0):return x+w/2+(x0-623)*k,y+h/2+(z0-437.5)*k
pdf.saveState();p=pdf.beginPath();p.rect(x,H-y-h,w,h);pdf.clipPath(p,stroke=0)
for name,width,points in d['roads']:
    proj=[pt(*v) for v in points]
    path(proj,white,3.4);path(proj,bus if name=='环湖西路' else ink,1.95,dash=[5,4] if name!='环湖西路' else [])
a,b,c,e=d['bounds'];path([pt(*v) for v in [(a,b),(c,b),(c,e),(a,e),(a,b)]],teal,2,dash=[6,4])
for a,b in d['bus']:circle(*pt(a,b),6,white);circle(*pt(a,b),3.8,bus)
pdf.restoreState()
for a,b,s in [(634,413,'环湖西路'),(590,411.7,'榕荫路'),(607,465,'桂园街'),(652,463.2,'公共停车楼')]:lab(*pt(a,b),s,bus if a==634 else ink,12)
north(718,187);scale(68,562,k)
tx('橙色通道放样点',794,177,23,ink,'bd');tx('X  /  Z     m',1311,177,14,teal,'num','r')
for i,((a,b),desc) in enumerate(zip(d['passage'],['站厅西口','转向站盒北墙','街屋北缘','湖南岸','停车楼东侧','临湖折点','接近东厅','转向正北','球场口梯厅'])):
    yy=202+i*42;ln(795,yy,1314,yy)
    tx(f'{i+1:02}',796,yy+27,14,warm,'num');tx(desc,847,yy+27,16,ink,'bd')
    tx(f'{a:.3f}',1161,yy+27,16,ink,'latin','r');tx(f'{b:.3f}',1310,yy+27,16,ink,'latin','r')
tx('原路中心线直接叠加，绿虚线为圈地。紫色圆点为公交候车位。',46,617,14,muted)
ln(46,643,1314,643)
for x0,t,b in [(46,'不改变路网','保留环湖西路、榕荫路、桂园街和全部邻接路口。入口接人行道，不新增车行支路。既有公交线路与双向站位不变。'),(479,'功能置换的代价','原公园地下车库不再单独保留。停车缺口和街屋安置需另行落实。儿童游乐场、喷泉及小公园的迁建点也尚未确定。'),(910,'后续复核','核查地下通道防水、站盒开洞、隧道保护与桩位。核对转换结构挠度、道路视距、排烟和观众疏散，再确定可开放容量。')]:
    tx(t,x0,679,19,ink,'bd');para(b,x0,711,393,15.1)
end('底图与标高来自本项目城市生成器、地契和中央线断面。折点保留三位小数供建模复用，非现场测量精度。')
pdf.save()

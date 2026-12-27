"""Compose the landscape design book from the original game and the offline model."""
from pathlib import Path
import json
import shutil
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

root=Path(__file__).resolve().parents[3]
src=root/'output/playwright/hospital'
out=root/'docs/hospital'
data=json.loads((out/'survey.json').read_text())
for key in ('home','night','gate','garden','hall','coast','split','city','day','site','room','old'):
    shutil.copy2(src/(key+'.png'),out/(key+'.png'))
for key,font,face in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('L','Avenir Next',0),('D','Avenir Next',2)]:
    pdfmetrics.registerFont(TTFont(key,'/System/Library/Fonts/'+font+'.ttc',subfontIndex=face))
W,H=1320,900
ink='#103c41'
soft='#446668'
paper='#fcfbf5'
rule='#ccd8d1'
teal='#077974'
red='#c5412c'
white='#ffffff'
foam='#b2e1d5'
c=Canvas(str(out/'中央医院_原址设计.pdf'),pagesize=(W,H),pageCompression=1)
c.setTitle('潮湾市中央医院 | 镜湖南岸原址改建')
c.setAuthor('Shitty Mouse / 潮湾市')
def box(x,y,w,h,col):
    c.setFillColor(HexColor(col));c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def t(s,x,y,n=18,font='C',col=ink,anchor='left'):
    c.setFillColor(HexColor(col));c.setFont(font,n)
    {'left':c.drawString,'right':c.drawRightString,'center':c.drawCentredString}[anchor](x,H-y,s)
def block(s,x,y,w,n=18,lead=30,col=soft):
    line=''
    for ch in s:
        if ch=='\n' or (pdfmetrics.stringWidth(line+ch,'C',n)>w and ch not in '，。、！）”'):
            t(line,x,y,n,'C',col)
            line='';y+=lead
            if ch=='\n':continue
        line+=ch
    t(line,x,y,n,'C',col)
def art(key,x,y,w,h,focus=.5):
    path=out/(key.split('/')[-1]+'.png') if key.startswith('original/') else src/(key+'.png')
    img=ImageReader(str(path))
    iw,ih=img.getSize()
    r=max(w/iw,h/ih)
    c.saveState()
    shape=c.beginPath();shape.rect(x,H-y-h,w,h);c.clipPath(shape,stroke=0)
    c.drawImage(img,x+(w-iw*r)/2,H-y-h+(h-ih*r)*(1-focus),iw*r,ih*r)
    c.restoreState()
def title(page,s,en,dark=False):
    c.bookmarkPage(str(page));c.addOutlineEntry(s,str(page))
    a,b=(white,foam) if dark else (ink,teal)
    box(0,0,W,H,ink if dark else paper)
    t('潮湾市   /   镜湖   /   中央医院',54,48,15,'B',b)
    t(en,1266,47,14,'D',b,'right')
    box(54,66,1212,.8,'#4c7473' if dark else rule)
    t(s,52,123,38,'B',a)
    box(54,841,1212,.8,'#4c7473' if dark else rule)
    t('SHITTY MOUSE     /     JINGHU CENTRAL HOSPITAL',54,873,12,'D',b)
    t('游戏建筑概念方案',660,874,13,'C',b,'center')
    t('%02d   /   09'%page,1266,874,14,'D',b,'right')
def small(key,x,y,w,h,s,caption):
    art(key,x,y,w,h)
    t(s,x,y+h+33,21,'B')
    t(caption,x,y+h+61,16,'C',soft)
def bullet(x,y,no,s):
    t(no,x,y,16,'D',teal);t(s,x+42,y,21,'B')
def marker(x,y,s):
    c.setFillColor(HexColor(ink));c.circle(x,H-y,15,fill=1,stroke=0)
    t(s,x,y+5.4,14,'D',white,'center')

# 01
c.bookmarkPage('1');c.addOutlineEntry('中央医院','1')
box(0,0,W,H,ink)
art('home',0,0,879,H)
box(919,54,48,48,teal);box(936.5,62,13,32,white);box(927,72,32,12,white)
t('TIDE BAY CITY     /     JINGHU',985,84,15,'D',foam)
t('中央医院',916,253,71,'B',white)
t('镜湖南岸原址改建',920,312,29,'C',foam)
box(921,359,351,1,'#527e7b')
block('从高架上看，竖向院牌标出住院楼。走到桥下，青绿和珊瑚红的雨棚分别指向门诊与急诊。',922,411,346,21,33,white)
block('西翼屋顶的花园和东楼的输液厅在同一层。从两栋楼之间穿过去，就能到海边。',922,548,346,21,33,white)
for i,(v,label) in enumerate([('966 m²','用地合计'),('9 F','主楼'),('38.2 m','屋面标高')]):
    x=921+[0,147,246][i]
    t(v,x,741,26,'D',white);t(label,x,772,15,'C',foam)
t('建筑概念设计     /     潮湾市',922,853,15,'C',foam)
c.showPage()

# 02
title(2,'全市 11 处医疗设施，综合医院在镜湖','01    /    CITY SURVEY')
art('city',54,160,720,441)
t('游戏现状',55,652,22,'B')
block('在全市 1,162 条建筑记录中，按用途找到 1 座综合医院、1 座急救中心和 9 处社区医疗设施。地图圆点对应原楼中心，编号沿引线错开。',55,690,685,18,29)
block('本次改建选中 07 中央医院。08 市急救中心继续在原址承担独立的急救功能。',55,775,696,18,29)
for x,s in [(809,'编号'),(869,'名称'),(1060,'片区'),(1192,'原层数')]:t(s,x,186,15,'B',soft)
box(803,200,463,1,rule)
for j,r in enumerate(data['care']):
    y=236+j*53
    if j==6:box(803,y-31,463,49,teal)
    color=white if j==6 else ink
    t('%02d'%(j+1),815,y,16,'D',foam if j==6 else teal)
    t(r['name'],869,y,18,'B' if j in (6,7) else 'C',color)
    t(r['district'],1060,y,17,'C',color)
    t(str(len(r['floors']))+' F',1231,y,16,'D',color,'right')
    box(803,y+20,463,.66,rule)
c.showPage()

# 03
title(3,'把西邻的展览馆纳入院区，留下去海边的巷子','02    /    TWO PARCELS')
art('site',54,156,766,624)
for x,y,s in [(514,492,'A'),(329,472,'B'),(411,555,'C'),(525,290,'D'),(232,509,'E')]:marker(x,y,s)
t('北向朝上。橙线是原地块边界，海岸和道路取自游戏城市数据。',54,815,16,'C',soft)
for j,(no,s,detail) in enumerate([
    ('A','中央医院  ·  东楼','原地块 24 × 26 米，面积 624 平方米。主入口仍在南港大道一侧。'),
    ('B','规划展览馆  ·  西翼','原地块 18 × 19 米，面积 342 平方米。保留独立北门，把两层城市展厅集中到首层。'),
    ('C','两米宽的地面通道','两翼在二、三层设室内连廊。连廊底部距地约 5 米，连廊屋顶通向四层花园。'),
    ('D','南港大道和高架','12 路中央医院站位于道路北侧，下一站是规划展览馆。两站均保留。'),
    ('E','镜湖街屋 260','西侧街屋的咖啡店、火锅店和东侧球场均保留。院区向南衔接滨海步道。')]):
    y=188+132*j
    marker(863,y-7,no);t(s,895,y,21,'B')
    block(detail,895,y+35,365,17,26)
c.showPage()

# 04
title(4,'桥上看院牌，桥下看雨棚','03    /    NORTH ENTRANCE')
small('original/current',54,155,387,239,'原中央医院','实机截图。五层方楼，屋面高 16 米。')
small('original/north',466,155,387,239,'原北门','实机截图。推床就在高架下的人行道上。')
small('original/emergency',879,155,387,239,'市急救中心','实机截图。四层楼，屋顶同样标有 H。')
art('gate',54,486,690,332)
t('新方案的北立面',779,536,25,'B')
block('二层横牌朝着高架，九层楼身上的竖牌供远处辨认。图中隐藏了高架，方便查看桥下的门头。',779,584,460,19,31)
block('门诊沿用原北门坐标（727.5，542.5）。西边另开急诊入口。两个雨棚采用不同颜色，地面的导向线一直延伸到室内。',779,706,461,19,31)
c.showPage()

# 05
title(5,'首层各自进出，二至四层互通','04    /    SECTION')
art('split',54,152,445,664)
for x,s in [(548,'楼层'),(631,'标高（米）'),(770,'东楼'),(1054,'西翼')]:t(s,x,187,15,'B',soft)
rows=[('RF','38.20','停机坪、屋面用房',''),('9F','34.00','单人病房',''),('8F','30.00','双人病房',''),('7F','26.00','双人病房',''),('6F','22.00','双人病房',''),('5F','18.00','休息厅、环形露台',''),('4F','13.80','日间治疗、输液、观察','露天康复花园'),('3F','9.60','检验、阅片、超声','影像检查'),('2F','5.40','门诊、分诊、候诊','专科门诊'),('1F','0.14','挂号、急诊、药房','城市规划展厅')]
for j,(num,ht,e,w) in enumerate(rows):
    y=227+j*47
    if j in (6,7,8):box(540,y-28,726,47,'#e2f0e9')
    box(540,y-28,726,.65,rule)
    t(num,550,y,16,'D',teal);t(ht,655,y,17,'L',ink)
    t(e,770,y,18);t(w,1054,y,18)
box(540,677,726,1,rule)
block('浅绿色标出可以在两翼之间通行的楼层。主楼屋面标高 38.20 米，计入风向袋支杆顶灯后最高约 41.53 米。',548,734,697,18,29)
t('左图按层拉开，层间距离仅用于展示。',548,809,15,'C',soft)
c.showPage()

# 06
title(6,'挂号厅与城市展厅，各自面向街道','05    /    GROUND FLOOR')
small('hall',54,156,595,370,'东楼  /  挂号大厅','双环灯下是导诊台。候诊区在东侧，取药窗口在大厅后方。')
small('gallery',672,156,594,370,'西翼  /  规划展览馆','沙盘用主城、白帆岛与清岬岛的实际轮廓搭建，红点标出医院。')
art('lobby',54,621,409,195)
bullet(493,672,'01','门诊与展览互不穿行')
block('来医院的角色沿青绿色地线走到导诊台。看展的市民从西翼原来的北门进出，仍可独立参观城市沙盘。',493,711,723,18,28)
t('分层图从北向南看，左侧为东楼。',493,804,15,'C',soft)
c.showPage()

# 07
title(7,'检查走连廊，散步走屋顶','06    /    THE CONNECTION')
art('bridge',54,156,707,411)
t('四层平面  /  左侧输液厅，右侧为康复花园',54,602,20,'B')
block('二层连通两翼门诊，三层从检验科通往影像区。两层玻璃连廊的顶面与四层地板齐平，出门就能走到花园的训练扶手旁。',54,649,676,19,31)
block('廊架下的两排长椅彼此相对。种植池围出休息区，外围浅绿色步道绕回连桥。',54,758,676,19,31)
art('ct',790,156,476,282)
t('三层西翼  /  环形扫描设备',790,470,17,'B')
art('garden',790,495,476,285)
t('四层西翼  /  训练扶手和遮阳廊架',790,814,17,'B')
c.showPage()

# 08
title(8,'向海的病房和夜间院牌','07    /    THE WATERFRONT',True)
art('night',54,156,724,621)
t('夜间效果  /  门诊横牌、住院楼竖牌和停机坪轮廓灯',54,814,17,'C',foam)
art('room',803,156,463,240)
t('六层  /  双人病房',803,430,19,'B',white)
art('coast',803,461,463,321)
t('南立面  /  五层露台和海边步道',803,814,19,'B',white)
c.showPage()

# 09
title(9,'两处原有奇遇，留在熟悉的位置','08    /    PLAY')
small('bed',54,155,593,318,'北门  /  一脚踢飞空推床','沿原来的人行道滑出约 12 米，停在两栋楼之间。')
small('chase',672,155,594,318,'挂号大厅  /  晕针壮汉','小鼠窜过脚边，壮汉绕柱逃跑，护士追在后面。')
box(54,585,1212,1,rule)
bullet(56,645,'01','在离线模型里试一试')
block('打开 index.html，选择「奇遇」。按 E 或点按钮播放，点「复位」可以重新触发。切换到「院区」可以对照新旧建筑、切换昼夜和隐藏高架。',56,692,548,18,30)
bullet(674,645,'02','设计范围')
block('本图册展示独立的游戏建筑方案。周边街屋按地契简化，车辆、行人和帆船用于示意比例。奇遇仅演示路线，正式游戏的地契、碰撞、角色和任务没有改变。',674,692,568,18,30)
c.showPage()
c.save()

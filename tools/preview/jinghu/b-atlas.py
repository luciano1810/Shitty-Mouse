"""北岸迁建方案图册。渲染图由 east/index.html 的 clean 视图输出。"""
from io import BytesIO
from pathlib import Path
from pypdf import PdfReader,PdfWriter,Transformation
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

root=Path(__file__).resolve().parents[3]
source=root/'output/playwright/jinghu-east'
out=root/'docs/jinghu/east'
for key,name,i in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('A','Avenir Next',0),('D','Avenir Next',2)]:
    fm.registerFont(TTFont(key,'/System/Library/Fonts/'+name+'.ttc',subfontIndex=i))
W,H=1640,1170
paper='#f7f5ed'
ink='#123b3e'
grey='#4c665f'
line='#c1d0c7'
teal='#007168'
burnt='#c04e20'
book=PdfWriter()
def rect(x,y,w,h,c):
    canvas.setFillColor(HexColor(c))
    canvas.rect(x,H-y-h,w,h,stroke=0,fill=1)
def txt(t,x,y,size=18,c=ink,f='C',right=False):
    canvas.setFont(f,size)
    canvas.setFillColor(HexColor(c))
    (canvas.drawRightString if right else canvas.drawString)(x,H-y,t)
def begin():
    global canvas,buf
    buf=BytesIO()
    canvas=Canvas(buf,pagesize=(W,H),pageCompression=1)
    rect(0,0,W,H,paper)
def finish(title):
    canvas.showPage()
    canvas.save()
    book.add_page(PdfReader(buf).pages[0])
    book.add_outline_item(title=title,page_number=len(book.pages)-1)
def insert(name,title):
    begin()
    canvas.showPage()
    canvas.save()
    page=book.add_page(PdfReader(buf).pages[0])
    item=PdfReader(str(out/(name+'.pdf'))).pages[0]
    w,h=float(item.mediabox.width),float(item.mediabox.height)
    scale=min(W/w,H/h)
    page.merge_transformed_page(item,Transformation().scale(scale,scale).translate((W-w*scale)/2,(H-h*scale)/2))
    book.add_outline_item(title=title,page_number=len(book.pages)-1)
def pic(name,x,y,w,h=None):
    # Center crop via PDF clipping, so all image pixels remain in the source.
    if h is None:h=w*1180/1820
    scale=max(w/1820,h/1180)
    a,b=1820*scale,1180*scale
    canvas.saveState()
    clip=canvas.beginPath()
    clip.rect(x,H-y-h,w,h)
    canvas.clipPath(clip,stroke=0)
    canvas.drawImage(str(source/(name+'.png')),x+(w-a)/2,H-y-(h+b)/2,a,b)
    canvas.restoreState()
def header(n,en,title,note):
    begin()
    rect(46,29,26,6,burnt)
    rect(46,39,26,4,teal)
    txt('镜湖双馆',84,44,18,ink,'B')
    txt('JINGHU    /    '+en,193,44,14,teal,'D')
    txt('B 案     /     北岸迁建研究',1594,44,16,grey,'B',True)
    rect(46,62,1548,1,line)
    txt(title,46,117,38,ink,'B')
    txt(note,1594,114,18,grey,'C',True)
    rect(46,1109,1548,1,line)
    txt('潮湾市     /     游戏场地概念方案      ·      位置与长度按地图测算，尚未接入游戏',46,1142,16,grey)
    txt('JINGHU     /     '+str(n).zfill(2),1594,1142,15,teal,'D',True)
def block(x,y,num,title,lines):
    txt(num,x,y,17,burnt,'D')
    txt(title,x+39,y,24,ink,'B')
    for i,t in enumerate(lines):txt(t,x,y+44+i*32,19,grey)
def pair(n,en,title,note,a,b,left,right,memo):
    header(n,en,title,note)
    for i,(f,caption,lines) in enumerate([a,b]):
        x=46+786*i
        pic(f,x,147,762)
        block(x,693,['A','B'][i],caption,lines)
    rect(46,862,1548,1,line)
    for i,parts in enumerate([left,right]):
        x=46+786*i
        txt(parts[0],x,930,31,teal,'B')
        txt(parts[1],x,974,19,grey)
    rect(46,1021,1548,56,'#e6ede3')
    txt(memo,66,1057,18,ink)
    finish(title)
header(1,'NORTH SHORE','城市音乐厅，移到镜湖北岸','新馆临湖，原址留给足球场南广场')
pic('home',46,146,1090,752)
x=1173
block(x,198,'01','选址',['北接榕荫路，南临镜湖。','避开弯道和西侧网球场，','在原广场与台阶上建新馆。'])
rect(x,355,421,1,line)
block(x,410,'02','空间',['北门进厅，南门通湖。','三片铜色屋面向湖面抬起，','两侧留出坐阶、浅池和树荫。'])
rect(x,567,421,1,line)
block(x,622,'03','演出',['舞台在北端，座席朝北。','铜管、指挥台与前排观众组成','第四章的演出场景。'])
txt('研究范围按截图与道路、湖岸配准。',x,864,16,grey)
for i,(a,b) in enumerate([('46 × 36 m','截图绿框约'),('30 × 20 m','新馆外轮廓'),('200 席','池座与包厢合计'),('323 m²','旧馆释放的建筑占地')]):
    x=46+i*397
    rect(x,952,354,2,line)
    txt(a,x,1016,36,ink,'B')
    txt(b,x,1061,20,grey)
finish('北岸新馆')
insert('plan','双馆总平面与地铁出入口')
pair(3,'ARRIVAL','穿过门厅，走到湖边','北接街道   /   南临镜湖',
     ('entry','从榕荫路抵达',['从北门进入，左侧寄存、右侧购票。穿过门厅可直达湖边。','西北角客梯、东北角双跑楼梯分居两侧，开口面向公共通道。']),
     ('night','散场后的湖岸',['南门正对湖面，坐阶和喷水浅池分置两侧，留出中间通道。','儿童活动场移到东侧。两条横向小径接东西侧门。']),
     ('约 14 米','从新馆南侧外缘到水岸，原湖滨步道贯通。'),
     ('约 88 米','从镜湖站闸外沿音乐厅专用通道，到达西门外的梯厅。'),
     '榕荫路从绿框东北角切过。建筑向西收，前场随人行道退界，沿用现状路网。')
insert('concert','旧馆现状核查')
pair(5,'AUDITORIUM','同一个舞台，所有座位都朝向演出','二层池座   /   三层包厢',
     ('seats','二层观众厅',['中央过道从后排通向台前，两侧设平地通道。北侧舞台抬高 0.54 米。','指挥台和低音大号落在红毯上，六把大提琴分列两翼。']),
     ('boxes','三层楼座',['三层位于 +6.40 米。两侧各三间开放包厢，每间四席。','南端横廊绕过观众厅挑空，连通两侧交通核。']),
     ('176 席','8 排池座，每排 22 席。前排 5 名剧情观众计入池座。'),
     ('24 席','两翼包厢合计 24 席，前排和包厢均朝向舞台。'),
     '迁建时沿用 bld-civic-park-123，迁移首层导览、二楼剧情锚点和互动范围。三楼原放映厅改为包厢。')
pair(6,'SOUTH PLAZA','旧馆地块成为球场南广场','上抬范围只为保留原街道',
     ('stadium','从东南看足球场',['看台外轮廓 60 × 40 米，四角半径 13 米，长轴向北偏转约 7.1°。','按游戏尺度安排 44 × 28 米小场，场坪位于 +11.20 米。']),
     ('plaza','南门对面的集散空间',['旧馆原址留空，局部铺地延伸至两侧空地。树池、饮品摊和围巾摊靠边。','新增斑马线对准南门。观众过桂园街进场，车行线位保持原样。']),
     ('323 平方米','原音乐厅地契 19 × 17 米。铺地延伸范围与原地契不同。'),
     ('10.66 米','广场中央的圆形铺装直径，中心留空供人群集散。'),
     '原「音乐厅」公交站仍在南湾大道上。建议更名为「体育场南广场」，保留既有 02 路和 12 路站位。')
pair(7,'CONNECTIONS','停车、换乘与湖边运动','东厅是两条进场路线的交会处',
     ('bridge','停车层与东厅共用三层大厅',['揭去连续屋盖，屋内可见橙色引导带、赛事服务台和休息区。','停车区北门直通东厅，从这里向西走到观众环廊，全程没有高差。']),
     ('park','练习场和口袋公园迁至西岸',['橙色练习场移到原网球场南侧，游戏内尺寸 12 × 9 米。','东厅外的公园约 69 平方米。两条小径穿过树荫，通向湖岸。']),
     ('+6.40 米','三层共享大厅的地面标高，橙色步行引导带宽 3 米。'),
     ('110 米','从 B04 站厅闸外经拟建地下通道到东厅，未计厅内换层。'),
     '升车平台和地下通道属于提案。停车楼、网球场和口袋公园会使用球场原斜框外的土地。')
header(8,'SECTION STUDIES','路网不动，闸外分别通向两馆','镜湖站既有南口保留')
pic('road',46,153,762)
pic('metro',832,153,762)
block(46,702,'A','原路与球场投影',['绿虚线标出最初斜框，青色标出球场与东翼。紫线为环湖西路，','两个圆点为原公交站位。首层向内收，保留桂园街和环湖西路。'])
block(832,702,'B','两个新出口',['青绿色为北行音乐厅通道，橙色为西行体育场通道。','蓝色为中央线轨道，原南口、站台及闸机保留原位。'])
rect(46,847,1548,1,line)
block(46,907,'C','接入游戏前的核对项',['将新馆南北门、楼层、剧情导览和第四章互动锚点一起迁移，核对第五章前往镜湖站的路线。','体育场范围内还涉及原体育馆、公园地下车库和三栋街屋。需复核地籍替换、地下结构、通行碰撞和人员寻路。','停车楼原西口保留，屋面由原看台向东延伸，通风设备收在四层。'])
finish('原路与地铁')
pair(9,'MIRROR STATION','镜湖站新增音乐厅口','北岸西门   /   从闸外步行到达',
     ('station','站厅北侧分流',['从原有闸机出来，向北进入青绿色通道，向西去体育场。','原南口继续通往南湾大道。两条通道各自接入闸外区域。']),
     ('north','网球场和西门之间',['楼梯和电梯在北岸共用到达平台。出口朝东，与音乐厅西门衔接。','从西门可进入首层公共通道，前往票务、寄存或上楼。']),
     ('约 88 米','从站厅北墙到楼梯平台，按路线折点计长，不含上下楼。'),
     ('3.60 米','通道主段净宽。上岸后末段收至 2.40 米，接入梯厅。'),
     '穿湖段长约 40 米，通道地坪按站厅标高 −10.95 米示意。游戏中缺少湖床高程，覆土厚度和防水均未验证。')
book.add_metadata({'/Title':'镜湖双馆 · 城市音乐厅北岸迁建与足球场南广场','/Author':'潮湾市 / 镜湖片区'})
book.write(str(out/'镜湖双馆_北岸迁建方案.pdf'))
